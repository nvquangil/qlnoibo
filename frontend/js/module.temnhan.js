/* ================================================================================================
   module.temnhan.js — v10.47. THIET KE & IN TEM NHAN kieu BarTender. Tab cua phan he QLSX.

   Nguyen 2/12/2026 chot: diem vao in tem = MOT LENH SAN XUAT; ma SP / ten SP / thanh phan lay tu
   hop Don gia cong doan may (hoac Don gia giao gia cong); BO size; mau lay tu danh sach mau cua
   lenh (dung man Ghi san luong); ma hang chua co ma vach thi sinh EAN-13 theo dai GS1.

   🔴 NAM LUAT CUA FILE NAY
     1. MOT ham dung tem: `veTemHtml()`. Xem truoc, in giay, in nhiet deu goi no — khong the lech.
     2. Toa do mm, khong px. Quy doi 1 lan o PX_MM, chi dung de HIEN tren man hinh.
     3. Du lieu trong thi in CHUOI RONG hoac gia tri mac dinh cua khoi. TUYET DOI khong in "<Empty>"
        (con tem that Nguyen gui 2/12 bi dung loi do — cua BarTender, khong phai cua phan mem nay).
     4. Ma vach dung thanh SVG NGAY TRONG TRANG roi nhung chuoi SVG vao ban in. KHONG goi JsBarcode
        trong cua so in: cua so in la tai lieu khac, khong co thu vien ⇒ in ra o trong.
     5. (v10.50) MOI THU CHI PHUC VU VIEC SUA — moc keo co dan, vien chon, o vuong xanh — deu gan
        o `veCanvas()`, KHONG BAO GIO nam trong `veTemHtml()`. Dua vao do la tem in ra giay co
        tam o vuong xanh o mep.

   v10.50 (Nguyen 3/12): nut ↶ Hoan tac + Ctrl+Z · 8 moc keo co dan khoi dang chon · ten mau dat
   tu do (khung Kho tem tach rieng, khong bi ve lai khi dang go) · o tim go den dau loc den do
   (dung `ganTimSong` cua common.js, dung chung cho moi man).

   v10.51 (Nguyen 3/12): ghep /so-thu-tu-mau vao duoi ma vach · co chu tu co dan theo khung ·
   giu Ctrl chon NHIEU khoi roi keo / co dan ca nhom (moc chuyen sang KHUNG BAO, xem ganMocCoDan).

   v10.52 (Nguyen 3/12): Thong tin san pham them nut 🎨 Mau — khai danh sach mau cua lenh, dung
   chung voi Ghi san luong va Phieu nhap kho (migration_v924).

   v10.53 (Nguyen 3/12): co chu TU VUA KHUNG — do that noi dung (scrollWidth/scrollHeight) de lay
   co lon nhat con nam gon trong khung, thay cho phep nhan theo chieu cao cua v10.51; o "Co chu
   (pt)" doi ngay trong luc keo. Them: re chuot vao o Ma lenh o Thong tin san pham hien anh lenh.

   v10.54 (Nguyen 3/12): luoi "tach tem theo size" hien TUNG SIZE (2, 3, 4, 5) thay cho ten dai
   ("2-7"). Luat tach o `backend/utils/daiSize.js`; may chu chua copy file do thi lui ve moi DAI
   mot cot nhu cu (xem sizeInCuaLenh).

   v10.56 (Nguyen 4/12): ma vach gan vao MA HANG TRONG THE KHO, khong gan vao lenh. Lenh chua co
   the kho thi co nut tao ma hang ngay tai man in (goi lai POST /api/khohang/items).

   v10.57 (Nguyen 5/12): IN TEM TU MA HANG co san trong the kho (dan lai tem, sua duoc ten/thanh
   phan/size/ma vach CHO BAN IN) + tab Dai GS1 liet ke ma vach da cap kem ma hang/lenh va thu hoi
   duoc. 🔴 Hai nguon (lenh / ma hang) dung CHUNG tu `veBangMau` tro di — mot duong in duy nhat.
   🔴 EAN-13 dung 13 CHU SO — "8936241693263/1" KHONG ma hoa duoc thanh EAN-13. Mac dinh phan "/1"
   chi la CHU in duoi vach; muon quet ra phan biet mau thi khoi ma vach phai doi sang Code 128.
   ================================================================================================ */
(function () {
  'use strict';
  const API = '/api/temnhan';
  const PX_MM = 96 / 25.4;          // 1mm o 96dpi. CHI de hien tren man hinh.
  const BUOC_MM = 0.5;              // keo tha bam luoi nua mi-li-met

  const TOI_THIEU_MM = 2;           // v10.50: khoi khong duoc co dan nho hon 2mm (nho hon la mat tam)
  let container = null, currentUser = null, perm = {};
  let tabCon = 'inlenh';
  /* v10.51: `dsChon` thay cho `idKhoiChon` cu — chon duoc NHIEU khoi (Ctrl), phan tu CUOI la khoi chinh. */
  let dsMau = [], nguonDL = [], mauSua = null, dsChon = [], tyLe = 4;
  let lenhDL = null, mauInID = null, soTem = {};
  let dsLenh = [], tachSize = false;   // v10.48: danh sach lenh de chon + co tach tem theo dai size
  /* v10.57: in tem theo LENH SAN XUAT hay theo MA HANG co san trong the kho ('lenh' | 'mahang').
     `sizeTuGo` = danh sach size nguoi dung tu go khi in tu ma hang (ma hang khong co dai size). */
  let nguonTem = 'lenh', sizeTuGo = [];

  /* v10.50 — NGAN XEP HOAN TAC cua trinh thiet ke. Moi phan tu la mot ban chup JSON cua `mauSua`
     TRUOC khi thay doi. Chi gan cho MOT mau dang mo: doi mau / mau moi / nhan ban / luu xong deu
     XOA ngan xep, vi hoan tac nguoc sang mot mau khac roi bam Luu la ghi de len mau khac. */
  let lichSu = [], daGanPhimTat = false;
  const LICH_SU_TOI_DA = 60;
  let timLenh = null, timTTSP = null;   // v10.50: hai o tim song (ganTimSong cua common.js)

  const esc = (s) => (window.escapeHtml ? escapeHtml(s == null ? '' : s) : String(s == null ? '' : s));
  const so = (v) => Number(v) || 0;
  const tien = (v) => (window.fmtNumber ? fmtNumber(Math.round(so(v))) : String(Math.round(so(v))));

  /* ================================================================================================
     1. MOT CONG THUC: gia tri cua mot khoi
     ============================================================================================== */
  function giaTriKhoi(k, dl) {
    if (!k.nguon) return String(k.chuTinh == null ? '' : k.chuTinh);
    const d = dl || {};
    let v = d[k.nguon];
    if (v == null || String(v).trim() === '') v = k.macDinh == null ? '' : k.macDinh;
    if (v == null || String(v).trim() === '') return '';
    if (k.dinhDang === 'tien') v = tien(v);
    return String(k.truoc || '') + String(v) + String(k.sau || '');
  }

  /* SVG ma vach EAN-13. Ma khong hop le (thieu, sai so kiem tra) thi tra khung bao DO chu khong
     nem loi — mot ma sai khong duoc lam chet ca trang xem truoc. */
  /* Moi con tem cua MOT lo deu cung mot ma vach ⇒ dung SVG MOT LAN roi dung lai chuoi. In 300 tem
     ma goi JsBarcode 300 lan la ~2MB HTML thua va iPad treo (ra soat 2/12). */
  /* ================================================================================================
     v10.98 — 🔴 ĐẬM/NGHIÊNG CỦA KHỐI KHÔNG PHẢI CHỮ CHỈ CÓ HIỆU LỰC KHI NGƯỜI DÙNG ĐÃ TỰ TÍCH.

     VÌ SAO PHẢI CÓ CỜ RIÊNG `daChonDamNghieng`: mọi khối tạo ra từ trước tới nay đều mang sẵn `dam: 1`
     (giá trị mặc định lúc tạo — xem themKhoi), trong khi ô tích CHƯA BAO GIỜ hiện cho Khung /
     Mã vạch / Hợp quy. Nếu bản này đọc thẳng `k.dam` cho mấy loại đó thì MỌI MẪU TEM CŨ đột nhiên
     viền dày gấp đôi và dãy số mã vạch thành đậm — tem in ra khác hẳn mà không ai đụng vào gì.
     Đúng luật gốc: "làm cái gì mới cũng KHÔNG được làm lỗi cái khác" (CLAUDE.md §0.1).

     Khối CHỮ giữ nguyên hành vi cũ (đọc thẳng `k.dam`/`k.nghieng`) vì ô tích của nó đã có sẵn.
     ================================================================================================ */
  function dinhDangCua(k) {
    /* 🔴 v11.01 — CỜ TÊN `daChonDamNghieng`, KHÔNG dùng lại `dinhDang`.
       v10.98 đặt cờ này tên `dinhDang` — TRÙNG với ô "Định dạng: Tiền" đã có của khối chữ.
       Hậu quả thật (Nguyen 21/12/2026 báo): chuanHoaMau() ở backend/utils/temNhan.js chuẩn hoá
       `dinhDang` về 'tien' hoặc '' ⇒ số 1 của ta thành '' lúc LƯU ⇒ tích Đậm cho dãy số mã vạch,
       lưu xong mở lại là mất tích.
       🔴 THUỘC TÍNH MỚI CỦA KHỐI PHẢI KHAI THÊM Ở chuanHoaMau() — hàm đó dựng lại từng khối theo
       DANH SÁCH TRẮNG, không khai là biến mất lúc lưu. Chính file đó có ghi chú cảnh báo. */
    const dung = (k && k.loai === 'text') || (k && k.daChonDamNghieng);
    return { dam: !!(dung && k.dam), nghieng: !!(dung && k.nghieng) };
  }

  const _cacheMV = {};
  function svgMaVach(ma, k, chuHien) {
    const khoa = String(ma || '') + '|' + String(chuHien == null ? '' : chuHien) + '|' + (k.kieuMa === 'code128' ? 'c' : 'e')
      + '|' + so(k.rong) + 'x' + so(k.cao) + '|' + (k.hienSo === 0 ? 0 : 1) + '|' + so(k.cuChuPt)
      /* 🔴 v10.98: khoa cache PHAI gom dam/nghieng. Thieu la bat Dam xong SVG cu duoc dung lai,
         nguoi dung bam ma khong thay gi doi — dung cai bay 'nut khong co gi xay ra'. */
      + '|' + (dinhDangCua(k).dam ? 'd' : '') + (dinhDangCua(k).nghieng ? 'n' : '');
    if (_cacheMV[khoa] !== undefined) return _cacheMV[khoa];
    const ra = dungSvgMaVach(ma, k, chuHien);
    _cacheMV[khoa] = ra;
    return ra;
  }
  function dungSvgMaVach(ma, k, chuHien) {
    const laC128 = k.kieuMa === 'code128';
    const s = String(ma || '').replace(/\D/g, '');
    const rong = so(k.rong) * PX_MM * 3, cao = so(k.cao) * PX_MM * 3;   // x3 cho net sac khi in
    if (!window.JsBarcode) {
      return '<div style="border:1px dashed #c0392b;color:#c0392b;font-size:9px;display:flex;'
        + 'align-items:center;justify-content:center;height:100%;">Chua nap JsBarcode</div>';
    }
    if (!laC128 && s.length !== 13) {
      return '<div style="border:1px dashed #c0392b;color:#c0392b;font-size:9px;display:flex;'
        + 'align-items:center;justify-content:center;height:100%;text-align:center;">Chưa có mã vạch EAN-13</div>';
    }
    if (laC128 && !String(ma || '').trim()) {
      return '<div style="border:1px dashed #c0392b;color:#c0392b;font-size:9px;display:flex;'
        + 'align-items:center;justify-content:center;height:100%;text-align:center;">Chưa có mã để in Code 128</div>';
    }
    const tam = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try {
      /* v10.51 — hai kiểu mã:
           · EAN-13 (mặc định, bán lẻ): vạch mã hoá ĐÚNG 13 CHỮ SỐ. Phần "/số màu" nếu có chỉ đi vào
             `text` — tức là CHỮ hiện dưới vạch, không vào vạch. Máy quét vẫn ra mã gốc.
           · Code 128: mã hoá cả chuỗi kể cả dấu "/", quét ra phân biệt được màu — nhưng KHÔNG còn
             là mã bán lẻ GS1, máy POS của siêu thị có thể không nhận. */
      const kieu = laC128 ? 'CODE128' : 'EAN13';
      const tuyChon = {
        format: kieu, width: 2, height: Math.max(20, cao * 0.72),
        displayValue: k.hienSo === 0 ? false : true,
        fontSize: Math.max(10, so(k.cuChuPt) * 2.2), margin: 0, textMargin: 1, flat: true,
        /* v10.98 — Dam/Nghieng an vao DAY SO duoi vach (JsBarcode fontOptions).
           🔴 KHONG dung toi do day/do dam cua VACH: vach doi net la may quet doc sai, ma phat hien
           sau khi in vai nghin con tem thi khong go duoc. */
        fontOptions: ((dinhDangCua(k).dam ? 'bold ' : '') + (dinhDangCua(k).nghieng ? 'italic' : '')).trim()
      };
      if (chuHien != null && String(chuHien) !== '') tuyChon.text = String(chuHien);
      window.JsBarcode(tam, laC128 ? String(ma) : s, tuyChon);
    } catch (e) {
      return '<div style="border:1px dashed #c0392b;color:#c0392b;font-size:9px;display:flex;'
        + 'align-items:center;justify-content:center;height:100%;">Mã vạch sai: ' + esc(e.message) + '</div>';
    }
    tam.setAttribute('preserveAspectRatio', 'none');
    tam.setAttribute('style', 'width:100%;height:100%;display:block;');
    void rong;
    return tam.outerHTML;
  }

  /* Dau hop quy CR + khung TQC — ve bang SVG (net sac o moi co, khong vo net nhu anh PNG). */
  function svgHopQuy(k) {
    const qc = esc(k.quyChuan || 'QCVN 01:2017/BCT');
    return '<svg viewBox="0 0 210 135" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block;">'
      + '<rect x="1" y="1" width="208" height="133" fill="none" stroke="#000" stroke-width="2"/>'
      + '<rect x="1" y="1" width="52" height="112" fill="none" stroke="#000" stroke-width="2"/>'
      + '<text x="27" y="57" font-family="Arial,sans-serif" font-size="15" font-weight="700" text-anchor="middle"'
      + ' transform="rotate(-90 27 57)">TRUNG TÂM TQC</text>'
      + '<circle cx="128" cy="55" r="44" fill="none" stroke="#000" stroke-width="13"/>'
      + '<rect x="120" y="2" width="40" height="16" fill="#fff"/>'
      + '<path d="M124 55 L176 104" stroke="#000" stroke-width="13" fill="none"/>'
      /* v10.98 — Dam/Nghieng chi ap cho DONG CHU QUY CHUAN (phan nguoi dung go). Dau CR va chu
         'TRUNG TAM TQC' giu nguyen: do la dau hop quy theo mau, khong phai chu de trang tri. */
      + '<text x="105" y="128" font-family="Arial,sans-serif" font-size="14"'
      + (dinhDangCua(k).dam ? ' font-weight="700"' : '') + (dinhDangCua(k).nghieng ? ' font-style="italic"' : '')
      + ' text-anchor="middle">' + qc + '</text>'
      + '</svg>';
  }

  /* 🔴 MOT HAM DUNG TEM — xem truoc va ban in cung goi. `dl` = du lieu mot con tem. */
  /* v11.63 — MỘT chỗ quyết định mã vạch MÃ HOÁ gì / IN CHỮ gì (trước nằm trong veTemHtml). In trực tiếp
     cần đúng luật này cho lệnh BARCODE của máy in. Chuỗi ĐEM MÃ HOÁ và chuỗi ĐEM IN RA CHỮ là hai thứ
     khác nhau khi tick "ghép số màu": EAN-13 chỉ mã hoá 13 số gốc, "/số màu" chỉ là chữ dưới vạch. */
  function noiDungMaVach(k, dl) {
    const goc = String(giaTriKhoi(k, dl) || (dl || {}).MaVach || '');
    const stt = String((dl || {}).SttMau || '');
    const ghep = (k.ghepMau && goc && stt) ? (goc + '/' + stt) : goc;
    const laC128 = k.kieuMa === 'code128';
    const maHoa = laC128 ? ghep : goc;
    const hopLe = laC128 ? !!String(ghep).trim() : goc.replace(/\D/g, '').length === 13;
    return { maHoa, chuHien: ghep, hopLe, laC128 };
  }
  function veTemHtml(mau, dl, tuyChon) {
    const o = tuyChon || {};
    const px = o.px || PX_MM;                 // ban in dung PX_MM that; xem truoc nhan ty le
    const W = so(mau.RongMm) * px, H = so(mau.CaoMm) * px;
    /* v10.51 — `o.chon` nhận MỘT id hoặc MỘT MẢNG id (chọn nhiều khối bằng Ctrl). */
    const dsChonVe = Array.isArray(o.chon) ? o.chon : (o.chon ? [o.chon] : []);
    const khoi = (mau.khoi || []).map((k) => {
      const l = so(k.x) * px, t = so(k.y) * px, w = so(k.rong) * px, h = so(k.cao) * px;
      const chung = 'position:absolute;left:' + l + 'px;top:' + t + 'px;width:' + w + 'px;height:' + h + 'px;'
        + 'box-sizing:border-box;overflow:hidden;'
        + (k.xoay ? 'transform:rotate(' + k.xoay + 'deg);transform-origin:center center;' : '');
      const chon = dsChonVe.indexOf(k.id) >= 0 ? 'outline:2px solid #1a73e8;outline-offset:-1px;' : '';
      const keo = o.keoTha ? 'cursor:move;' : '';
      const moc = o.keoTha ? ' data-khoi="' + esc(k.id) + '"' : '';
      if (k.loai === 'barcode') {
        const mv = noiDungMaVach(k, dl);
        /* v11.63 — in trực tiếp (o.maVachTrong): máy in tự vẽ vạch bằng lệnh BARCODE nên trong ẢNH khối này
           để trống; chữ ghép "/số màu" (khác chuỗi mã hoá) máy in không in được dưới vạch ⇒ vẽ chữ đó vào ảnh.
           Khối xoay hoặc mã không hợp lệ vẫn vẽ SVG như thường. */
        /* v11.65: ảnh in trực tiếp để TRỐNG khối (kể cả khối xoay, kể cả chữ ghép "/số màu") — veMaVachLenTrang vẽ
           vạch + chữ thẳng lên ảnh bằng JsBarcode với vạch hẹp = số chấm nguyên. */
        if (o.maVachTrong && mv.hopLe) return '<div style="' + chung + '"></div>';
        return '<div style="' + chung + chon + keo + '"' + moc + '>' + svgMaVach(mv.maHoa, k, mv.chuHien) + '</div>';
      }
      if (k.loai === 'hopquy') {
        /* v10.48 (Nguyen 3/12: *"ảnh dấu hợp quy tải ảnh lên"*): có ảnh thì DÙNG ẢNH, không thì vẫn
           vẽ bằng SVG như cũ. Giữ cả hai để mẫu cũ không phải khai lại ảnh mới dùng được. */
        const anhHQ = String(k.src || '');
        return '<div style="' + chung + chon + keo + '"' + moc + '>'
          + (anhHQ ? '<img src="' + esc(anhHQ) + '" style="width:100%;height:100%;object-fit:contain;">' : svgHopQuy(k))
          + '</div>';
      }
      if (k.loai === 'khung') {
        /* v10.98 — khoi Khung: Dam = vien day gap doi (khong co chu nen khong co Nghieng). */
        return '<div style="' + chung + chon + keo + 'border:' + (dinhDangCua(k).dam ? 2 : 1) + 'px solid #000;"' + moc + '></div>';
      }
      if (k.loai === 'anh') {
        const src = String(k.src || '');
        return '<div style="' + chung + chon + keo + '"' + moc + '>'
          + (src ? '<img src="' + esc(src) + '" style="width:100%;height:100%;object-fit:contain;">' : '') + '</div>';
      }
      const canMap = { trai: 'flex-start', giua: 'center', phai: 'flex-end' };
      const txt = 'display:flex;align-items:center;justify-content:' + (canMap[k.can] || 'flex-start') + ';'
        + 'text-align:' + (k.can === 'giua' ? 'center' : (k.can === 'phai' ? 'right' : 'left')) + ';'
        + 'font-family:Arial,Helvetica,sans-serif;line-height:1.12;'
        + 'font-size:' + (so(k.cuChuPt) * (px / PX_MM)) + 'pt;'
        + (k.dam ? 'font-weight:700;' : '') + (k.nghieng ? 'font-style:italic;' : '');
      return '<div style="' + chung + txt + chon + keo + '"' + moc + '><span>' + esc(giaTriKhoi(k, dl)) + '</span></div>';
    }).join('');
    const vien = mau.VienTem ? 'border:1px solid #000;' : '';
    const bo = so(mau.BoGocMm) > 0 ? 'border-radius:' + (so(mau.BoGocMm) * px) + 'px;' : '';
    /* 🔴 v11.01 — ĐEN TUYỀN, KHÔNG ĐƯỢC ĐỂ THỪA KẾ MÀU CHỮ CỦA printHtml.
       Nguyen 21/12/2026: *"mẫu tem in ra đang bị mờ không được rõ nét như in từ bartender"*.
       printHtml đặt `body{color:#111}` — gần đen nhưng KHÔNG phải đen. Máy in tem nhiệt chỉ có
       đen/trắng, nên #111 buộc trình điều khiển PHÁ NỬA TÔNG (in chấm thưa) thay vì tô đặc ⇒ chữ
       ra xám, nhoè. BarTender in #000 đặc nên nét.
       Đặt ở ĐÂY (bọc ngoài con tem) chứ không sửa printHtml: printHtml dùng chung cho MỌI bản in
       của phần mềm (phiếu thu/chi, sổ công nợ, phiếu bán hàng, HRM…) — đổi ở đó là đổi mọi tờ in
       mà không ai yêu cầu (CLAUDE.md §0.1-1). */
    return '<div class="tn-tem" style="position:relative;width:' + W + 'px;height:' + H + 'px;'
      + 'background:#fff;color:#000;overflow:hidden;' + vien + bo + '">' + khoi + '</div>';
  }

  /* ================================================================================================
     2. KHUNG MAN HINH
     ============================================================================================== */
  async function render(el, user) {
    container = el; currentUser = user;
    perm = user.isAdmin ? { canView: true, canEdit: true } : (user.permissions && user.permissions.QLSX) || {};
    container.innerHTML = '<div class="empty-hint">Đang tải mẫu tem...</div>';
    try {
      const d = (await apiGet(API + '/mau')).data;
      dsMau = d.mau || []; nguonDL = d.nguon || [];
      if (!mauInID && dsMau.length) mauInID = dsMau[0].MauTemID;
    } catch (e) {
      container.innerHTML = '<div class="empty-hint" style="text-align:left;color:#c0392b;">Lỗi: ' + esc(e.message)
        + '<br>Chưa chạy <b>database\\migration_v921.sql</b> thì chạy trước rồi <b>pm2 restart</b>.</div>';
      return;
    }
    veKhung();
  }

  function veKhung() {
    const tab = (k, nhan) => '<button type="button" class="btn small ' + (tabCon === k ? '' : 'secondary')
      + '" data-tabcon="' + k + '">' + nhan + '</button>';
    container.innerHTML = '<div class="toolbar" style="display:block;">'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">'
      + tab('inlenh', '🖨️ In tem theo lệnh') + tab('ttsp', '📝 Thông tin sản phẩm')
      + tab('thietke', '🖌️ Thiết kế mẫu tem') + tab('gs1', '⚙️ Dải mã vạch GS1')
      + '</div></div><div id="tnBody"></div>';
    container.querySelectorAll('[data-tabcon]').forEach(b => b.addEventListener('click', () => {
      /* Huỷ các lượt tìm đang bay trước khi đổi tab con — một lượt về muộn mà vẽ vào tab khác là
         vừa chớp màn hình vừa khó lần ra nguyên nhân. */
      if (timLenh) { timLenh.huy(); timLenh = null; }
      if (timTTSP) { timTTSP.huy(); timTTSP = null; }
      tabCon = b.dataset.tabcon; veKhung();
    }));
    if (tabCon === 'thietke') veThietKe();
    else if (tabCon === 'gs1') veGS1();
    else if (tabCon === 'ttsp') veTTSP();
    else veInLenh();
  }

  /* ================================================================================================
     3. IN TEM THEO LENH SAN XUAT
     ============================================================================================== */
  /* v10.48 (Nguyen 3/12: *"lệnh sản xuất list từ danh sách lệnh sx, cái nào in rồi tự đánh dấu đã in,
     vẫn có thể in lại"*): CHỌN TỪ DANH SÁCH thay vì gõ mã. Bỏ hẳn ô gõ tay — gõ sai một ký tự là in
     tem của sản phẩm khác, lỗi đó rà chéo 2/12 đã bắt một lần rồi. */
  function veInLenh() {
    const b = document.getElementById('tnBody');
    const laMH = nguonTem === 'mahang';
    const chonMau = dsMau.map(m => '<option value="' + m.MauTemID + '"' + (m.MauTemID === mauInID ? ' selected' : '') + '>'
      + esc(m.TenMau) + ' (' + m.RongMm + '×' + m.CaoMm + ' mm)</option>').join('');
    /* v10.57 (Nguyen 5/12: *"thêm in từ mã hàng có sẵn trong thẻ kho … vì trong kho hàng hoá có
       những mã cần dán lại tem hoặc thay đổi thông tin"*) — HAI NGUỒN, MỘT ĐƯỜNG IN.
       Chọn nguồn ở đây; từ `veBangMau` trở đi (nhập số tem, xem trước, in) dùng chung hoàn toàn. */
    const nut = (k, nhan, moTa) => '<button type="button" class="btn small ' + (nguonTem === k ? '' : 'secondary')
      + '" data-nguon="' + k + '" title="' + moTa + '">' + nhan + '</button>';
    b.innerHTML = '<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">'
      + '<span style="font-size:12px;color:#5f6368;">In tem theo:</span>'
      + nut('lenh', '🧾 Lệnh sản xuất', 'Hàng đang sản xuất — tem in theo lệnh, có dấu vết đã in')
      + nut('mahang', '📦 Mã hàng trong kho', 'Hàng đã nằm trong kho — dán lại tem, sửa được thông tin trước khi in')
      + '</div>'
      + '<div class="form-row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px;">'
      + '<div><label style="font-size:12px;color:#5f6368;">' + (laMH ? 'Tìm mã hàng (mã / tên / mã vạch)' : 'Tìm lệnh (mã lệnh / tên / mã SP)') + '</label>'
      + '<input id="tnTim" placeholder="Gõ đến đâu lọc đến đó — để trống = 60 ' + (laMH ? 'mã mới nhất' : 'lệnh mới nhất') + '" autocomplete="off" style="width:280px;"></div>'
      + '<div><label style="font-size:12px;color:#5f6368;">Mẫu tem</label>'
      + '<select id="tnMauIn" style="width:280px;">' + chonMau + '</select></div>'
      + (laMH ? '' : '<label style="font-size:13px;align-self:center;"><input type="checkbox" id="tnChuaIn"> Chỉ lệnh <b>chưa in tem</b></label>')
      /* v10.59 (Nguyen 5/12: *"cho khối này lên trên bảng danh sách lệnh, hàng hoá"*) — KHỐI LÀM
         VIỆC (cảnh báo + thông tin + số tem + nút In) đặt TRƯỚC bảng danh sách. Chọn xong là thấy
         ngay chỗ nhập số tem và các cảnh báo; danh sách dài vài chục dòng đẩy phần phải làm xuống
         tận đáy màn hình, mỗi lần đổi lệnh lại phải cuộn.
         🔴 Chỉ đảo THỨ TỰ hai thẻ. Không hàm nào dò theo vị trí DOM (`napDsLenh`, `veDsLenh`,
         `veDsMaHang`, `veBangMau`, `chonLenh`, `chonMaHang` đều dùng getElementById) nên đảo chỗ
         không làm hỏng gì — đã soát hết nơi gọi trước khi đổi. */
      + '</div><div id="tnKetQua" style="margin-bottom:14px;"></div>'
      + '<div id="tnDsTieuDe" style="font-size:12px;color:#5f6368;margin-bottom:4px;"></div>'
      + '<div id="tnDsLenh"></div>';
    b.querySelectorAll('[data-nguon]').forEach(x => x.addEventListener('click', () => {
      if (nguonTem === x.dataset.nguon) return;
      if (timLenh) { timLenh.huy(); timLenh = null; }
      nguonTem = x.dataset.nguon;
      /* Đổi nguồn thì BỎ hẳn thứ đang chọn: số tem đã gõ cho lệnh A không có nghĩa gì với mã hàng B. */
      lenhDL = null; soTem = {}; tachSize = false; dsLenh = [];
      veInLenh();
    }));
    document.getElementById('tnMauIn').addEventListener('change', (e) => { mauInID = Number(e.target.value); veBangMau(); });
    /* v10.50 (Nguyen 3/12: *"khi gõ lọc ra lệnh luôn ko cần enter"*) — dùng `ganTimSong` của
       common.js, KHÔNG tự viết debounce ở đây: ba cái bẫy (gọi quá nhiều, trả lời về lộn thứ tự,
       bộ gõ tiếng Việt) đã đóng sẵn ở đó một lần cho mọi màn. */
    timLenh = ganTimSong('tnTim', (gt, conMoi) => napDsLenh(gt, conMoi));
    const oChuaIn = document.getElementById('tnChuaIn');
    if (oChuaIn) oChuaIn.addEventListener('change', () => veDsLenh());
    /* Lần nạp đầu cũng đi qua `ganTimSong` để nó mang SỐ THỨ TỰ như mọi lượt khác — gọi thẳng
       `napDsLenh('')` thì lượt này không ai coi là cũ được, gõ thật nhanh lúc mới mở màn là danh
       sách rỗng ban đầu về sau và đè lên kết quả đã lọc. */
    timLenh.chayNgay();
    if (lenhDL) veBangMau();
  }

  /* `conMoi` do `ganTimSong` đưa vào: sau mỗi `await` phải hỏi lại, sai thì VỨT kết quả. Thiếu một
     chỗ hỏi là danh sách hiện ra không khớp với chữ đang gõ (xem ghi chú dài ở common.js). */
  async function napDsLenh(tim, conMoi) {
    const o = document.getElementById('tnDsLenh');
    if (!o) return;
    /* Đang có bảng rồi thì LÀM MỜ chứ đừng thay bằng dòng "Đang tải" — gõ mỗi phím mà bảng biến
       mất rồi hiện lại là màn hình nhấp nháy, không đọc được gì. */
    if (o.querySelector('table')) o.style.opacity = '0.5';
    else o.innerHTML = '<div class="empty-hint">Đang tải danh sách lệnh...</div>';
    let ds;
    try {
      /* v10.57 — MỘT hàm nạp cho cả hai nguồn, chỉ khác đường API. Viết hai hàm nạp là hai bộ bẫy
         "trả lời về lộn thứ tự" phải đóng hai lần. */
      const duong = nguonTem === 'mahang' ? '/mahang?tim=' : '/lenh?tim=';
      ds = (await apiGet(API + duong + encodeURIComponent(String(tim || '').trim()))).data || [];
    } catch (e) {
      if (conMoi && !conMoi()) return;
      o.style.opacity = '';
      o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>';
      return;
    }
    if (conMoi && !conMoi()) return;    // đã gõ tiếp ⇒ kết quả này cũ rồi
    dsLenh = ds;
    o.style.opacity = '';
    veDsLenh();
  }

  /* v10.59 — bảng danh sách nay nằm DƯỚI khối làm việc, nên phải có một dòng nói nó là gì: đang
     chọn lần đầu hay đang đổi sang thứ khác. Không có dòng này thì một bảng dài nằm cuối màn hình
     trông như phần thừa. */
  function veTieuDeDs() {
    const t = document.getElementById('tnDsTieuDe');
    if (!t) return;
    const daChon = !!(lenhDL && lenhDL.lenh);
    const laMH = nguonTem === 'mahang';
    t.innerHTML = daChon
      ? ('▾ ' + (laMH ? 'Đổi sang <b>mã hàng</b> khác' : 'Đổi sang <b>lệnh</b> khác') + ':')
      : ('▾ Chọn một ' + (laMH ? '<b>mã hàng trong kho</b>' : '<b>lệnh sản xuất</b>') + ' để in tem:');
  }

  /* 🔴 v10.81 (Nguyen 8/12/2026: *"In tem nhãn: cột mã lệnh sx, mã hàng thêm ảnh"*) — MỘT hàm vẽ ô
     ảnh nhỏ, dùng cho cả ba bảng (chọn lệnh · chọn mã hàng · Thông tin sản phẩm). Viết ba lần là ba
     kiểu ảnh khác nhau (CLAUDE.md §0.2).
     KHÔNG tự viết đường rê-chuột-phóng-to: `common.js` đã bắt ở tầng trang từ v9.47 cho mọi ảnh có
     class `thumb`, nên chỉ cần vẽ ra là rê chuột có bản to; bấm vào mở ảnh gốc. */
  function oAnhNhoHtml(url, moTa, cao) {
    const c = cao || 34;
    if (!url) return '<span style="display:inline-block;width:' + c + 'px;height:' + c + 'px;border-radius:4px;'
      + 'border:1px dashed #dce3ea;color:#c3cad2;font-size:11px;line-height:' + c + 'px;text-align:center;flex:none;">—</span>';
    return '<a href="' + esc(url) + '" target="_blank" title="' + esc(moTa || 'Ảnh — rê chuột để xem to') + '">'
      + '<img class="thumb" src="' + esc(window.anhNho ? anhNho(url, 80) : url) + '" alt="" style="width:' + c + 'px;height:' + c
      + 'px;object-fit:cover;border-radius:4px;border:1px solid #dce3ea;flex:none;"></a>';
  }
  const oAnhKemChu = (url, moTa, chuHtml) =>
    '<div style="display:flex;gap:6px;align-items:center;">' + oAnhNhoHtml(url, moTa) + '<div>' + chuHtml + '</div></div>';

  function veDsLenh() {
    const o = document.getElementById('tnDsLenh');
    if (!o) return;
    veTieuDeDs();
    if (nguonTem === 'mahang') return veDsMaHang(o);
    const chuaIn = (document.getElementById('tnChuaIn') || {}).checked;
    const hien = dsLenh.filter(x => !chuaIn || !x.TemInSoLan);
    o.innerHTML = '<table><thead><tr><th style="width:40px;"></th><th style="width:210px;">Mã lệnh</th><th>Mã SP</th>'
      + '<th>Tên sản phẩm</th><th style="width:100px;">Ngày đặt</th><th style="width:170px;">Tem</th></tr></thead><tbody>'
      + (hien.length ? hien.map(x => {
        const dangChon = lenhDL && lenhDL.lenh && Number(lenhDL.lenh.DonHangID) === Number(x.DonHangID);
        /* "Đã in" là DẤU VẾT chứ không phải khoá — vẫn bấm chọn và in lại được. */
        const nhan = x.TemInSoLan
          ? '<span style="color:#137333;">✅ đã in ' + x.TemInSoLan + ' lần' + (x.TemInLuc ? ' · ' + esc(ngayGon(x.TemInLuc)) : '') + '</span>'
          : '<span style="color:#9aa0a6;">chưa in</span>';
        return '<tr' + (dangChon ? ' style="background:#e8f0fe;"' : '') + '>'
          + '<td style="text-align:center;"><button type="button" class="btn small tn-chon" data-id="' + x.DonHangID + '">Chọn</button></td>'
          + '<td>' + oAnhKemChu(x.Anh, 'Ảnh của lệnh ' + (x.MaLenh || ''), '<b>' + esc(x.MaLenh) + '</b>') + '</td>'
          + '<td>' + esc(x.MaSP || '—') + '</td>'
          + '<td>' + esc(x.TenSP || '') + '</td><td>' + esc(ngayGon(x.NgayDat)) + '</td><td style="font-size:12px;">' + nhan + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="empty-hint">Không có lệnh nào' + (chuaIn ? ' chưa in tem' : '') + '.</td></tr>')
      + '</tbody></table>';
    o.querySelectorAll('.tn-chon').forEach(btn => btn.addEventListener('click', () => chonLenh(Number(btn.dataset.id))));
  }
  function ngayGon(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(s || '');
  }

  /* v10.57 — danh sách MÃ HÀNG trong Thẻ kho để in lại tem. Cùng ô tìm, cùng chỗ hiện, chỉ khác
     các cột: ở đây cái người dùng tìm là mã hàng / tên hàng / mã vạch. */
  function veDsMaHang(o) {
    o.innerHTML = '<table><thead><tr><th style="width:40px;"></th><th style="width:190px;">Mã hàng</th>'
      + '<th>Tên hàng</th><th style="width:160px;">Mã vạch</th><th style="width:120px;">Giá bán</th>'
      + '<th style="width:120px;">Lệnh SX</th></tr></thead><tbody>'
      + (dsLenh.length ? dsLenh.map(x => {
        const dangChon = lenhDL && lenhDL.lenh && Number(lenhDL.lenh.MaHangID) === Number(x.MaHangID) && lenhDL.lenh.TuMaHang;
        return '<tr' + (dangChon ? ' style="background:#e8f0fe;"' : '') + '>'
          + '<td style="text-align:center;"><button type="button" class="btn small tn-chonmh" data-id="' + x.MaHangID + '">Chọn</button></td>'
          + '<td>' + oAnhKemChu(x.Anh, 'Ảnh của mã hàng ' + (x.MaHang || ''), '<b>' + esc(x.MaHang) + '</b>') + '</td>'
          + '<td>' + esc(x.TenHang) + '</td>'
          + '<td style="font-family:monospace;">' + (x.MaVach ? esc(x.MaVach) : '<span style="color:#c0392b;">chưa có</span>') + '</td>'
          + '<td style="text-align:right;">' + (x.GiaBan ? tien(x.GiaBan) : '—') + '</td>'
          + '<td style="font-size:12px;color:#5f6368;">' + esc(x.MaLenh || '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="empty-hint">Không có mã hàng nào khớp.</td></tr>')
      + '</tbody></table>';
    o.querySelectorAll('.tn-chonmh').forEach(btn => btn.addEventListener('click', () => chonMaHang(Number(btn.dataset.id))));
  }

  async function chonLenh(id) {
    const kq = document.getElementById('tnKetQua');
    kq.innerHTML = '<div class="empty-hint">Đang tải lệnh...</div>';
    try {
      lenhDL = (await apiGet(API + '/lenh/' + id)).data;
      soTem = {}; tachSize = false; sizeTuGo = [];
      veDsLenh(); veBangMau();
    } catch (e) {
      kq.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>';
    }
  }

  async function chonMaHang(id) {
    const kq = document.getElementById('tnKetQua');
    kq.innerHTML = '<div class="empty-hint">Đang tải mã hàng...</div>';
    try {
      lenhDL = (await apiGet(API + '/mahang/' + id)).data;
      soTem = {}; tachSize = false; sizeTuGo = [];
      veDsLenh(); veBangMau();
    } catch (e) {
      kq.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>';
    }
  }

  function veBangMau() {
    const kq = document.getElementById('tnKetQua');
    if (!kq) return;
    if (!lenhDL) { kq.innerHTML = ''; return; }
    const L = lenhDL.lenh, ds = lenhDL.mau || [], cb = lenhDL.canhBao || [];
    const dsDai = lenhDL.daiSize || [];
    const dsSize = sizeInCuaLenh();      // v10.54: TỪNG SIZE (2, 3, 4…), không phải tên dải
    /* 🔴 v10.60 — gõ tay size thì lưới PHẢI có cột size. Ô tick "Tách tem theo size" lúc đó bị ẩn
       (gõ tay thắng), nên nếu `tachSize` lỡ về false ở một lần vẽ lại nào đó thì không còn đường
       nào bật lại — lưới mất cột size mà người dùng không hiểu vì sao. Ép ở đây là dứt điểm. */
    if (sizeTuGo.length) tachSize = true;
    const thieuMaVach = !L.MaVach;
    kq.innerHTML =
      (cb.length ? '<div style="color:#b06000;font-size:13px;margin-bottom:8px;">⚠️ ' + cb.map(esc).join('<br>⚠️ ') + '</div>' : '')
      + '<table style="margin-bottom:10px;"><tbody>'
      + '<tr><th style="width:150px;">' + (L.TuMaHang ? 'Mã hàng' : 'Lệnh') + '</th><td><b>'
      + esc(L.TuMaHang ? (L.MaSP || '—') : L.MaLenh) + '</b>'
      + (L.TuMaHang && L.MaLenh ? ' <span style="font-size:12px;color:#5f6368;">(hàng của lệnh ' + esc(L.MaLenh) + ')</span>' : '') + '</td>'
      + '<th style="width:150px;">' + (L.TuMaHang ? 'Tên trong kho' : 'Mã sản phẩm') + '</th><td><b>'
      + esc(L.TuMaHang ? (L.TenSP || '—') : (L.MaSP || '—')) + '</b></td></tr>'
      /* Ba dòng Tên / Thành phần / Giá chỉ hiện khi in theo LỆNH — in từ mã hàng thì chúng nằm ở
         khối "Sửa thông tin cho bản in này" bên dưới, in hai lần là người dùng không biết sửa ô nào. */
      + (L.TuMaHang ? '' :
        '<tr><th>Tên trên tem</th><td colspan="3">' + esc(L.TenSP || '—') + '</td></tr>'
        + '<tr><th>Thành phần</th><td>' + esc(L.ThanhPhan || '—') + '</td>'
        + '<th>Giá bán</th><td>' + (L.GiaBan ? tien(L.GiaBan) + ' đ' : '—') + '</td></tr>')
      + '<tr><th>' + (L.TuMaHang ? 'Mã vạch trong kho' : 'Mã vạch') + '</th><td>' + (L.MaVach ? '<b>' + esc(L.MaVach) + '</b>'
        : '<span style="color:#c0392b;">chưa có</span>'
          /* v10.56 (Nguyen 4/12: *"dải mã vạch đã điền cho tự sinh, nhưng nó gắn vào mã lệnh sx
             như nào"*) — mã vạch gắn vào MÃ HÀNG TRONG THẺ KHO, không gắn vào lệnh. Lệnh chưa có
             thẻ kho (tem in TRƯỚC khi nhập kho) thì trước đây không có đường nào cấp mã ⇒ thêm nút
             tạo thẻ kho ngay tại đây. */
          + (L.MaHangID
            ? ' <button type="button" class="btn small" id="tnCapMa">Sinh EAN-13 theo dải GS1</button>'
            : (L.MaSP
              ? ' <button type="button" class="btn small" id="tnTaoThe">🆕 Tạo mã hàng + cấp mã vạch</button>'
              : ' <span style="font-size:12px;color:#5f6368;">— khai <b>Mã sản phẩm</b> ở tab Thông tin sản phẩm trước</span>')))
      + '</td><th>Năm SX</th><td><input id="tnNamSX" value="' + esc(L.NamSX || '') + '" style="width:90px;"></td></tr>'
      /* v10.57 — dấu vết "đã in" nằm trên LỆNH. In từ mã hàng thì không có lệnh để ghi ⇒ bỏ dòng này. */
      + (L.TuMaHang ? '' : '<tr><th>Đã in tem</th><td colspan="3">' + (L.TemInSoLan
        ? '<b style="color:#137333;">' + L.TemInSoLan + ' lần</b>' + (L.TemInLuc ? ', lần cuối ' + esc(ngayGon(L.TemInLuc)) : '')
          + ' <span style="color:#5f6368;font-size:12px;">— in lại vẫn được, chỉ cộng thêm một lần vào dấu vết.</span>'
        : '<span style="color:#9aa0a6;">chưa in lần nào</span>') + '</td></tr>')
      + '</tbody></table>'
      /* v10.57 (Nguyen 5/12: *"có thể thay đổi được tên, thành phần, size, mã vạch"*) — khối SỬA
         CHO BẢN IN NÀY. 🔴 Sửa ở đây KHÔNG ghi vào Thẻ kho: đây là việc dán lại tem, không phải
         sửa danh mục. Muốn đổi hẳn thì vào Thẻ kho hàng hoá / Thông tin sản phẩm. */
      + (L.TuMaHang
        ? '<fieldset style="border:1px solid #e0e3e7;border-radius:8px;padding:10px;margin-bottom:10px;">'
          + '<legend style="font-weight:600;color:#1a73e8;">✏️ Sửa thông tin cho bản in này</legend>'
          + '<div style="display:flex;gap:10px;flex-wrap:wrap;">'
          + '<div style="flex:2;min-width:240px;"><label style="font-size:12px;color:#5f6368;">Tên trên tem</label>'
          + '<input id="tnSuaTen" value="' + esc(L.TenSP || '') + '" style="width:100%;"></div>'
          + '<div style="flex:2;min-width:220px;"><label style="font-size:12px;color:#5f6368;">Thành phần vải</label>'
          + '<input id="tnSuaTP" value="' + esc(L.ThanhPhan || '') + '" placeholder="95% cotton, 5% spandex" style="width:100%;"></div>'
          + '<div style="flex:1;min-width:140px;"><label style="font-size:12px;color:#5f6368;">Giá bán lẻ</label>'
          + '<input id="tnSuaGia" type="number" min="0" step="1000" value="' + (L.GiaBan == null ? '' : L.GiaBan) + '" style="width:100%;"></div>'
          + '<div style="flex:1;min-width:170px;"><label style="font-size:12px;color:#5f6368;">Mã vạch (13 số)</label>'
          + '<input id="tnSuaMaVach" value="' + esc(L.MaVach || '') + '" maxlength="13" style="width:100%;font-family:monospace;"></div>'
          /* v10.60 — ô "Size cần in" ĐÃ CHUYỂN RA NGOÀI khối này để dùng chung cho cả hai nguồn
             (xem ngay bên dưới). Để lại hai ô cùng `id="tnSuaSize"` là `getElementById` bắt nhầm ô. */
          + '</div>'
          + '<div class="empty-hint" style="text-align:left;margin-top:6px;">Sửa ở đây chỉ áp cho <b>lô tem sắp in</b> — không đổi dữ liệu trong Thẻ kho.</div>'
          + '</fieldset>'
        : '')
      /* 🔴 v10.60 (Nguyen 5/12: *"in tem theo lệnh sx cho thêm trường size cần in, có thể bỏ trống
         hoặc có"*) — Ô SIZE DÙNG CHUNG CHO CẢ HAI NGUỒN.
         Trước đây ô này chỉ có ở nhánh "mã hàng trong kho" (v10.57), còn nhánh LỆNH thì chỉ dùng
         được dải size khai sẵn trong lệnh (`DonHangDaiSize`) — lệnh chưa khai dải thì không có
         đường nào in size.
         LUẬT ƯU TIÊN, nói thẳng ra màn hình để không ai phải đoán:
           1. Gõ tay có giá trị  → dùng size gõ tay (thắng cả dải của lệnh).
           2. Để trống + lệnh có dải + tick "Tách tem theo size" → dùng dải của lệnh (như cũ).
           3. Để trống, không tick → KHÔNG in size (khối Size trên tem để rỗng). */
      + '<div style="margin:10px 0 4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">'
      + '<label style="font-size:13px;color:#5f6368;white-space:nowrap;">Size cần in</label>'
      + '<input id="tnSuaSize" value="' + esc(sizeTuGo.map(x => x.Size).join(', ')) + '"'
      + ' placeholder="2-7 hoặc 2,3,4 — để trống thì không in size" style="width:300px;">'
      + (sizeTuGo.length
        ? '<span style="font-size:12.5px;color:#137333;">→ <b>' + sizeTuGo.length + ' size:</b> '
          + sizeTuGo.map(x => esc(x.Size)).join(', ') + '</span>'
        : (dsDai.length
          ? '<span style="font-size:12.5px;color:#5f6368;">để trống thì dùng <b>dải size của lệnh</b> (tick bên dưới)</span>'
          : '<span style="font-size:12.5px;color:#5f6368;">lệnh này chưa khai dải size — gõ vào đây nếu cần in size</span>'))
      /* Cảnh báo "mẫu tem chưa có khối Size" phải đi theo Ô NÀY nữa, không chỉ đi theo ô tick: gõ
         tay thì ô tick ẩn, mà đó đúng là lúc hay quên nhất. In ra mà các chồng tem giống hệt nhau
         thì xưởng không phân biệt được size nào với size nào. */
      + ((sizeTuGo.length && !mauCoKhoiSize())
        ? '<div style="color:#b06000;font-size:12.5px;width:100%;">⚠️ Mẫu tem đang chọn <b>chưa có khối Size</b> — tem các size sẽ in ra giống hệt nhau. Vào <b>Thiết kế mẫu</b> thêm một khối chữ, chọn nguồn <b>Size</b>.</div>'
        : '')
      + '</div>'
      /* Tick "Tách tem theo size" CHỈ hiện khi còn dùng được dải của lệnh: đã gõ tay thì tick vô
         nghĩa (gõ tay thắng), để lại hai thứ cùng điều khiển một lưới là người dùng không hiểu
         cái nào đang có tác dụng. */
      + ((dsSize.length && !sizeTuGo.length) ? '<div style="margin:10px 0 4px;"><label style="font-size:13px;">'
        + '<input type="checkbox" id="tnTachSize"' + (tachSize ? ' checked' : '') + '> '
        /* v10.54 — nói CẢ HAI: lệnh có mấy dải, và tách ra những size nào. Người in nhập số tem
           theo SIZE nên phải nhìn thấy đúng danh sách size trước khi tick. */
        + '<b>Tách tem theo size</b> <span style="color:#5f6368;">(lệnh có ' + dsDai.length + ' dải: '
        + dsDai.map(x => esc(x.TenDai)).join(', ') + ' → <b>' + dsSize.length + ' size:</b> '
        + dsSize.map(x => esc(x.Size)).join(', ') + ') — bỏ tick thì tem không in size</span></label>'
        /* Tách số lượng theo size mà MẪU TEM không có khối Size thì các chồng tem in ra giống hệt
           nhau, xưởng không phân biệt được — nói ngay tại chỗ tick. */
        + (tachSize && !mauCoKhoiSize() ? '<div style="color:#b06000;font-size:12.5px;margin-top:4px;">⚠️ Mẫu tem đang chọn <b>chưa có khối Size</b> — tem các size sẽ in ra giống hệt nhau. Vào <b>Thiết kế mẫu</b> thêm một khối chữ, chọn nguồn <b>Dải size</b>.</div>' : '')
        + '</div>' : '')
      + '<h4 style="margin:10px 0 4px;">Số tem cần in theo màu' + (tachSize ? ' × size' : '') + '</h4>'
      + (ds.length ? bangSoTem(ds, dsSize) : '<div class="empty-hint">Lệnh này chưa có màu nào.</div>')
      + '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">'
      + '<button type="button" class="btn" id="tnXemTruoc">👁️ Xem trước</button>'
      + '<button type="button" class="btn secondary" id="tnIn"' + (thieuMaVach ? ' title="Chưa có mã vạch — tem sẽ in ô trống"' : ' title="In qua hộp thoại in của trình duyệt / AirPrint — khổ giấy do driver quyết"') + '>🖨️ In qua trình duyệt</button>'
      /* v11.63 — in trực tiếp máy in tem (TSPL/ZPL), không qua driver. */
      + '<button type="button" class="btn" id="tnInTruc" title="Dựng ảnh đúng DPI rồi máy chủ gửi thẳng lệnh TSPL/ZPL tới máy in tem — không qua driver / hộp thoại in">🏷️ In trực tiếp máy in tem</button>'
      + '<button type="button" class="btn small secondary" id="tnMayIn" title="Cấu hình máy in tem: IP hoặc máy in chia sẻ, DPI, loại lệnh, xoay 180°">⚙️ Máy in tem</button>'
      + '<span id="tnMayInTT" style="font-size:12px;color:#5f6368;align-self:center;"></span>'
      + '</div><div id="tnXem" style="margin-top:12px;"></div>';

    kq.querySelectorAll('.tn-sl').forEach(o => o.addEventListener('input', () => {
      soTem[o.dataset.khoa] = Math.max(0, parseInt(o.value, 10) || 0);
      /* Cột "Cộng" của lưới Màu × Size được tính lúc dựng HTML — không cập nhật ở đây thì gõ số
         xong tổng vẫn đứng yên. Chỉ sửa đúng ô tổng của dòng đó, KHÔNG vẽ lại bảng (vẽ lại là mất
         con trỏ đang gõ). */
      const tr = o.closest('tr');
      if (!tr) return;
      const oTong = tr.querySelector('td:last-child');
      if (!oTong || tr.querySelectorAll('.tn-sl').length < 2) return;
      const cong = Array.from(tr.querySelectorAll('.tn-sl')).reduce((t, x) => t + (parseInt(x.value, 10) || 0), 0);
      oTong.textContent = cong ? String(cong) : '';
    }));
    const oTS = document.getElementById('tnTachSize');
    if (oTS) oTS.addEventListener('change', () => { tachSize = oTS.checked; soTem = {}; veBangMau(); });
    /* v10.57 — ô "Size cần in" khi in từ mã hàng. Tách chuỗi bằng ĐÚNG hàm của máy chủ
       (`utils/daiSize.js` qua route /tachsize), không tự tách ở đây: hai bản tách là hai màn ra hai
       danh sách size khác nhau cho cùng một chuỗi. */
    const oSS = document.getElementById('tnSuaSize');
    if (oSS) oSS.addEventListener('change', async () => {
      const gt = String(oSS.value || '').trim();
      if (!gt) { sizeTuGo = []; soTem = {}; tachSize = false; veBangMau(); return; }
      try {
        const t = (await apiGet(API + '/tachsize?dai=' + encodeURIComponent(gt))).data || {};
        sizeTuGo = (t.sizes || []).map(s => ({ Size: s, TenDai: gt }));
        if (t.lyDo) toast(t.lyDo, 'info', 7000);
      } catch (e) { toast(e.message, 'error'); return; }
      soTem = {}; tachSize = sizeTuGo.length > 0;
      veBangMau();
    });
    const bCap = document.getElementById('tnCapMa');
    if (bCap) bCap.addEventListener('click', () => capMaVach(L.MaHangID));
    const bThe = document.getElementById('tnTaoThe');
    if (bThe) bThe.addEventListener('click', () => moHopTaoTheKho(L));
    document.getElementById('tnXemTruoc').addEventListener('click', () => xemTruoc(false));
    document.getElementById('tnIn').addEventListener('click', () => xemTruoc(true));
    document.getElementById('tnInTruc').addEventListener('click', () => { const c = layDanhSachTemDeIn(); if (c) inTrucTiep(c.mau, c.ds).catch(e => toast(e.message, 'error', 10000)); });
    document.getElementById('tnMayIn').addEventListener('click', () => moCauHinhMayIn());
    hienMayIn();
  }

  /* Bang nhap so tem. Khoa cua moi o la "mau" hoac "mau||size" — dung luon lam khoa cua `soTem`
     de khong phai giu hai cach danh so song song. */
  function khoaO(tenMau, tenSize) { return tenSize ? (tenMau + '||' + tenSize) : tenMau; }

  /* v10.54 — TỪNG SIZE của lệnh (2, 3, 4…), do máy chủ tách từ tên dải ("2-7") ở `utils/daiSize.js`.
     🔴 Máy chủ CHƯA COPY file v10.54 thì không có `sizeIn` ⇒ lùi về cách cũ: mỗi DẢI một cột. Màn
     hình vẫn chạy, chỉ là chưa tách — không để trắng lưới rồi người dùng tưởng mất dải. */
  function sizeInCuaLenh() {
    if (!lenhDL) return [];
    /* 🔴 v10.60 — SIZE GÕ TAY THẮNG, cho CẢ HAI nguồn. Người dùng vừa gõ vào ô "Size cần in" thì
       đó là ý định rõ ràng nhất, không thể để dải khai sẵn trong lệnh đè lên. */
    if (sizeTuGo.length) return sizeTuGo;
    /* Mã hàng trong kho không có dải size — gõ tay là đường duy nhất. */
    if (lenhDL.lenh && lenhDL.lenh.TuMaHang) return [];
    if (Array.isArray(lenhDL.sizeIn) && lenhDL.sizeIn.length) return lenhDL.sizeIn;
    return (lenhDL.daiSize || []).map(x => ({ Size: x.TenDai, TenDai: x.TenDai }));
  }

  function bangSoTem(ds, dsSize) {
    if (!tachSize || !dsSize.length) {
      return '<table><thead><tr><th style="width:62px;" title="Số thứ tự màu — đây chính là số ghép vào đuôi mã vạch (…/1, …/2) nếu mẫu tem có bật">STT màu</th><th>Màu</th><th style="width:130px;">Số tem</th></tr></thead><tbody>'
        + ds.map((m, i) => '<tr><td style="text-align:center;font-weight:600;">' + so(m.Stt || (i + 1)) + '</td><td>' + esc(m.TenMau) + '</td>'
          + '<td><input type="number" min="0" step="1" class="tn-sl" data-khoa="' + esc(khoaO(m.TenMau, '')) + '" value="'
          + (soTem[khoaO(m.TenMau, '')] || '') + '" style="width:110px;"></td></tr>').join('')
        + '</tbody></table>';
    }
    return '<div style="overflow:auto;"><table><thead><tr><th style="width:62px;" title="Số thứ tự màu — số ghép vào đuôi mã vạch (…/1, …/2) nếu mẫu tem có bật">STT màu</th><th>Màu</th>'
      + dsSize.map(s => '<th style="width:84px;text-align:center;"' + (s.TenDai && s.TenDai !== s.Size ? ' title="thuộc dải ' + esc(s.TenDai) + '"' : '') + '>' + esc(s.Size) + '</th>').join('')
      + '<th style="width:90px;text-align:right;">Cộng</th></tr></thead><tbody>'
      + ds.map((m, i) => {
        const cong = dsSize.reduce((t, s) => t + (Number(soTem[khoaO(m.TenMau, s.Size)]) || 0), 0);
        return '<tr><td style="text-align:center;font-weight:600;">' + so(m.Stt || (i + 1)) + '</td><td>' + esc(m.TenMau) + '</td>'
          + dsSize.map(s => '<td><input type="number" min="0" step="1" class="tn-sl" data-khoa="'
            + esc(khoaO(m.TenMau, s.Size)) + '" value="' + (soTem[khoaO(m.TenMau, s.Size)] || '')
            + '" style="width:72px;"></td>').join('')
          + '<td style="text-align:right;font-weight:600;">' + (cong || '') + '</td></tr>';
      }).join('')
      + '</tbody></table></div>';
  }

  /* ================================================================================================
     3a-bis. TẠO MÃ HÀNG (THẺ KHO) NGAY TỪ MÀN IN TEM — v10.56

     Nguyen 4/12 hỏi: *"Dải mã vạch đã điền cho tự sinh. Nhưng nó sẽ gắn vào mã lệnh sx như nào?"*

     🔴 TRẢ LỜI CƠ CHẾ: mã vạch KHÔNG gắn vào lệnh sản xuất. Nó gắn vào **mã hàng trong Thẻ kho**
     (`TheKhoHangHoa.MaBarcode`). Lệnh chỉ là đường dẫn ba chặng:
          Lệnh SX --MaSanPham--> Thẻ kho (MaHang) --MaBarcode--> mã vạch in lên tem
     Phải vậy vì mã vạch thuộc về MẶT HÀNG: lệnh tháng sau sản xuất lại cùng mã hàng phải ra ĐÚNG
     mã vạch cũ. Gắn vào lệnh là mỗi lệnh một mã khác nhau cho cùng một sản phẩm ⇒ máy quét và tồn
     kho loạn.

     Lỗ hổng trước v10.56: tem in TRƯỚC khi nhập kho, mà thẻ kho chỉ sinh ra lúc nhập kho ⇒ lúc in
     thường chưa có thẻ kho ⇒ không có `MaHangID` ⇒ nút "Sinh EAN-13" không hiện ⇒ tem in ô mã vạch
     trống. Nay tạo được thẻ kho ngay tại đây.

     🔴 GỌI LẠI `POST /api/khohang/items` — ĐÚNG đường mà tab Thẻ kho và nút "Tạo thẻ kho" ở phiếu
     nhập kho đang dùng (ghi chú v6.93 trong khohang.js: *"một đường duy nhất cho mọi lối vào"*).
     KHÔNG viết câu INSERT thứ hai: ba nơi tạo mã hàng với ba bộ mặc định khác nhau là tồn kho quy
     đổi sai mà không ai biết. Mã đã tồn tại thì route đó tự BỔ SUNG thẻ kho chứ không báo lỗi.
     ============================================================================================== */
  async function moHopTaoTheKho(L) {
    let dsDV = [];
    try { dsDV = ((await apiGet('/api/danhmuc/donvitinh')).data || []).map(x => x.TenDonVi).filter(Boolean); }
    catch (e) { dsDV = []; }     // không có quyền Danh mục ⇒ vẫn gõ tay được
    const optDV = (dsDV.length ? '<datalist id="tnDsDV">' + dsDV.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' : '');
    const o = (nhan, id, gt, kieu, chu) => '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">'
      + '<label style="width:150px;font-size:13px;color:#5f6368;">' + nhan + '</label>'
      + '<input id="' + id + '"' + (kieu ? ' type="' + kieu + '"' : '') + (dsDV.length && chu === 'dv' ? ' list="tnDsDV"' : '')
      + ' value="' + esc(gt == null ? '' : String(gt)) + '" style="flex:1;"></div>';

    const m = openModal('<h3 style="margin:0 0 4px;">🆕 Tạo mã hàng trong Thẻ kho</h3>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:10px;">Mã vạch gắn vào <b>mã hàng</b>, không gắn vào lệnh — '
      + 'nên phải có thẻ kho rồi mới cấp được EAN-13. Tạo xong phần mềm <b>cấp mã vạch luôn</b>.<br>'
      + 'Dùng đúng đường tạo mã hàng của <b>Thẻ kho hàng hoá</b>; phiếu nhập kho sau này gắn lệnh này sẽ dùng lại đúng mã đó.</div>'
      + optDV
      + o('Mã hàng', 'thMa', L.MaSP)
      + o('Tên hàng', 'thTen', L.TenSP)
      + o('Tên viết hoá đơn', 'thTenHD', L.TenHoaDon)
      + o('ĐVT chính', 'thDV', 'Cái', '', 'dv')
      + o('ĐVT quy đổi', 'thDVQD', 'Ri', '', 'dv')
      + o('1 Ri = ? Cái', 'thRi', 1, 'number')
      + o('Giá bán lẻ', 'thGia', L.GiaBan == null ? '' : L.GiaBan, 'number')
      + '<div class="empty-hint" style="text-align:left;">Tồn kho vẫn là <b>0</b> — đây chỉ là khai mã hàng. Số lượng vào kho khi lập phiếu nhập.</div>'
      + '<div class="modal-actions"><button type="button" class="btn secondary" id="thHuy">Huỷ</button>'
      + '<button type="button" class="btn" id="thOk">Tạo + cấp mã vạch</button></div>');

    m.querySelector('#thHuy').addEventListener('click', () => closeModal());
    m.querySelector('#thOk').addEventListener('click', async () => {
      const v = (id) => String((m.querySelector('#' + id) || {}).value || '').trim();
      const ma = v('thMa').toUpperCase(), ten = v('thTen');
      if (!ma || !ten) { toast('Phải có Mã hàng và Tên hàng.', 'error'); return; }
      const ri = parseInt(v('thRi'), 10) || 1;
      const nut = m.querySelector('#thOk');
      nut.disabled = true; nut.textContent = '⏳ Đang tạo…';
      try {
        const kq = (await apiPost('/api/khohang/items', {
          maHang: ma, tenHang: ten, tenHoaDon: v('thTenHD') || null,
          giaBan: Number(v('thGia')) || 0, loaiRi: Math.max(1, ri),
          donViCoBan: v('thDV') || 'Cái', donViQuyDoi: v('thDVQD') || 'Ri',
          /* Hàng của lệnh sản xuất ⇒ nguồn hàng là Nhà sản xuất, và gắn luôn lệnh vào thẻ kho
             (đúng cột `DonHangID` mà phiếu nhập kho từ lệnh vẫn ghi). */
          loaiHang: 'NhaSanXuat', donHangId: L.DonHangID
        })).data || {};
        const maHangID = kq.maHangId || kq.MaHangID || kq.id || null;
        closeModal();
        toast('Đã tạo mã hàng ' + ma + ' trong Thẻ kho.', 'success');
        if (maHangID) await capMaVach(maHangID, true);
        /* Nạp lại lệnh để lấy MaHangID + MaVach mới — không tự đoán, đọc lại từ máy chủ. */
        await chonLenh(L.DonHangID);
      } catch (e) {
        nut.disabled = false; nut.textContent = 'Tạo + cấp mã vạch';
        toast(e.message, 'error', 9000);
      }
    });
    const oMa = m.querySelector('#thMa'); if (oMa) oMa.focus();
  }

  async function capMaVach(maHangID, khongHoi) {
    /* `khongHoi` = vừa bấm "Tạo + cấp mã vạch" ở hộp tạo mã hàng — đã xác nhận một lần rồi, hỏi
       lần nữa là thừa. Mọi lối vào khác vẫn hỏi: mã đã cấp thì không đổi lại được. */
    if (!khongHoi && !confirm('Sinh mã vạch EAN-13 mới cho mã hàng này theo dải GS1 của công ty?\n\nMã đã sinh sẽ ghi vào Thẻ kho và dùng mãi về sau — không đổi lại được cho hàng đã bán ra.')) return;
    try {
      const d = (await apiPost(API + '/mavach/' + maHangID, {})).data;
      if (lenhDL && lenhDL.lenh) lenhDL.lenh.MaVach = d.ma;
      toast(d.moi ? 'Đã cấp mã vạch ' + d.ma : 'Mã hàng này đã có mã vạch ' + d.ma, 'success');
      if (!khongHoi) veBangMau();          // lối "Tạo mã hàng" tự nạp lại cả lệnh ngay sau đó
    } catch (e) { toast(e.message, 'error', 9000); }
  }

  /* Dung danh sach con tem can in: moi mau x so luong. */
  function dungDanhSachTem() {
    const L = lenhDL.lenh;
    const nam = (document.getElementById('tnNamSX') || {}).value || L.NamSX || '';
    /* v10.57 — in từ mã hàng: lấy giá trị người dùng vừa sửa cho LÔ TEM NÀY. Ô không có (in theo
       lệnh) thì rơi về giá trị của lệnh, nên một đường mã chạy cho cả hai nguồn. */
    const oSua = (id, mac) => {
      const e = document.getElementById(id);
      if (!e) return mac;
      const v = String(e.value == null ? '' : e.value).trim();
      return v === '' ? (id === 'tnSuaGia' ? null : '') : v;
    };
    const tenIn = L.TuMaHang ? oSua('tnSuaTen', L.TenSP) : L.TenSP;
    const tpIn = L.TuMaHang ? oSua('tnSuaTP', L.ThanhPhan) : L.ThanhPhan;
    const giaIn = L.TuMaHang ? (oSua('tnSuaGia', L.GiaBan) == null ? null : Number(oSua('tnSuaGia', L.GiaBan))) : L.GiaBan;
    const mvIn = L.TuMaHang ? String(oSua('tnSuaMaVach', L.MaVach) || '').replace(/\D/g, '') : L.MaVach;
    const ra = [];
    const dsSizeCo = sizeInCuaLenh();
    const dsSize = (tachSize && dsSizeCo.length) ? dsSizeCo : [{ Size: '' }];
    (lenhDL.mau || []).forEach((m, iMau) => {
      /* v10.51 — số thứ tự màu: máy chủ trả `Stt`; thiếu thì lấy đúng vị trí đang hiện trên bảng. */
      const stt = String(m.Stt || (iMau + 1));
      dsSize.forEach(s => {
        const n = Math.max(0, parseInt(soTem[khoaO(m.TenMau, s.Size)], 10) || 0);
        for (let i = 0; i < n; i++) {
          ra.push({
            MaSP: L.MaSP, TenSP: tenIn, TenHoaDon: L.TenHoaDon, TenMau: m.TenMau,
            MaVach: mvIn, GiaBan: giaIn, ThanhPhan: tpIn,
            NamSX: nam, MaLenh: L.MaLenh,
            Size: s.Size || '',    // v10.54: TỪNG size (2, 3…); không tách thì khối Size in rỗng
            SttMau: stt,
            MaVachMau: mvIn ? (mvIn + '/' + stt) : ''
          });
        }
      });
    });
    return ra;
  }

  function mauDangChon() { return dsMau.find(m => m.MauTemID === Number(mauInID)) || dsMau[0]; }
  /* Mẫu tem đang chọn có khối nào gắn nguồn "Size" không — để cảnh báo khi tách tem theo size. */
  function mauCoKhoiSize() {
    const m = mauDangChon();
    return !!(m && (m.khoi || []).some(k => k.nguon === 'Size'));
  }

  /* v11.63: mẫu + danh sách tem cần in — dùng chung cho Xem trước / In qua trình duyệt / In trực tiếp. */
  function layDanhSachTemDeIn() {
    const mau = mauDangChon();
    if (!mau) { toast('Chưa có mẫu tem nào.', 'error'); return null; }
    const ds = dungDanhSachTem();
    if (!ds.length) { toast('Chưa nhập số tem cho màu nào.', 'error'); return null; }
    /* Mỗi con tem là một khối HTML + một SVG mã vạch. 300 tem đã là vài MB đổ vào khung in —
       iPad treo ở mức cao hơn. In nhiều thì chia làm vài lần (rà chéo 2/12). */
    if (ds.length > 300) { toast('Tối đa 300 tem một lần in (đang ' + ds.length + ') — chia nhỏ ra.', 'error', 6000); return null; }
    return { mau, ds };
  }
  function xemTruoc(inLuon) {
    const c = layDanhSachTemDeIn();
    if (!c) return;
    const mau = c.mau, ds = c.ds;
    const o = document.getElementById('tnXem');
    o.innerHTML = '<div style="font-size:13px;color:#5f6368;margin-bottom:6px;">Xem trước <b>' + ds.length
      + '</b> tem — khổ ' + mau.RongMm + ' × ' + mau.CaoMm + ' mm (hiện đúng tỷ lệ thật).'
      + (() => { const k = khoTrangIn(mau); return k.donLe ? '' : ' <b>' + k.moiTrang + ' tem / trang</b> (' + k.N + ' cột × ' + k.R + ' hàng'
        + (k.huong !== 'doc' ? ', in ngang' + (k.huong === 'ngang180' ? ' 180' : '') : '') + ') — máy in nhận trang <b>' + k.rong + ' × ' + k.cao + ' mm</b>.'; })()
      + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + ds.slice(0, 12).map(d => veTemHtml(mau, d, { px: PX_MM })).join('')
      + '</div>' + (ds.length > 12 ? '<div class="empty-hint" style="text-align:left;">… và ' + (ds.length - 12) + ' tem nữa.</div>' : '');
    if (inLuon) {
      /* v11.64 (Nguyen 30/12: "in qua trình duyệt thì sao"): đường này chỉ đúng khi DRIVER + HỘP THOẠI IN khớp đúng khổ
         trang — tem tí hon / lệch / trôi đều do thiếu một trong ba điều kiện dưới. Nhắc ngay lúc bấm, vì tờ in hỏng
         mới phát hiện thì đã mất tem. Muốn khỏi phụ thuộc driver: 🏷️ In trực tiếp (v11.63). */
      const kq = khoTrangIn(mau);
      toast('🖨️ Hộp thoại in Chrome: Khổ giấy = ' + kq.rong + ' × ' + kq.cao + ' mm (khai TRƯỚC trong driver máy in: Printing preferences › Page Setup › Stock, khe ' + (kq.gD || 2) + ' mm), Margins: None, Scale: 100, bỏ Headers and footers. Thiếu một trong ba là tem tí hon / lệch. Khỏi phụ thuộc driver: dùng 🏷️ In trực tiếp máy in tem.', 'info', 15000);
      inHangLoat(mau, ds);
      /* v10.57 — dấu vết "đã in" nằm trên LỆNH. In từ mã hàng (không có lệnh) thì không hỏi, không
         ghi gì: hỏi một câu rồi không làm được gì là tệ hơn không hỏi. */
      if (!lenhDL.lenh.DonHangID) return;
      /* 🔴 HỎI LẠI rồi mới đánh dấu. Bấm In rồi HUỶ ở hộp thoại in của trình duyệt là chuyện
         thường, mà Chrome bắn `afterprint` cho cả in lẫn huỷ nên mã KHÔNG phân biệt được —
         tự đánh dấu là ghi "đã in" cho lệnh chưa có con tem nào (rà chéo 3/12).
         Chờ một nhịp cho hộp thoại in hiện ra trước, không thì hai hộp chồng nhau. */
      setTimeout(() => {
        if (confirm('Tem đã ra máy in chưa?\n\nOK = đánh dấu lệnh này "đã in".\n(Chỉ là dấu vết — in lại bao nhiêu lần cũng được.)')) danhDauDaIn();
      }, 500);
    }
  }

  /* v10.48 — in xong thì ĐÁNH DẤU trên lệnh. Chỉ là DẤU VẾT: in lại bao nhiêu lần cũng được, mỗi
     lần cộng thêm một. Ghi hỏng (chưa chạy migration_v922, mất mạng) KHÔNG được làm hỏng việc in —
     tem đã ra máy in rồi, báo một dòng nhỏ là đủ. */
  async function danhDauDaIn() {
    if (!lenhDL || !lenhDL.lenh) return;
    const id = lenhDL.lenh.DonHangID;
    try {
      const kq = (await apiPost(API + '/lenh/' + id + '/da-in', {})).data || {};
      if (kq.ghi === false) { toast(kq.lyDo || 'Chưa lưu được dấu vết đã in.', 'info', 6000); return; }
      lenhDL.lenh.TemInSoLan = kq.soLan || (Number(lenhDL.lenh.TemInSoLan) || 0) + 1;
      const d = dsLenh.find(x => Number(x.DonHangID) === Number(id));
      if (d) d.TemInSoLan = lenhDL.lenh.TemInSoLan;
      veDsLenh();
    } catch (e) { toast('Đã in nhưng chưa ghi được dấu vết: ' + e.message, 'info', 6000); }
  }

  /* 🔴 BAN IN: moi con tem mot TRANG dung bang kho tem (may in nhiet cuon + AirPrint iPad).
     margin 0 + @page size dung mm; KHONG dat tieu de cong ty (printHtml noLetterhead). */
  /* v11.33 — NHIỀU TEM MỘT HÀNG (cuộn tem 2–3 cột). Nguyen 23/12: *"Tem nhãn in ra cần 3 cái 1 hàng nhưng đang
     thành 3 cái 3 hàng"*. Bản cũ khi SoTemMotHang > 1 khai `@page{size:auto}` rồi để trình duyệt tự xếp inline-block —
     `auto` = khổ giấy của DRIVER máy in; driver khai khổ MỘT tem thì mỗi trang chỉ vừa một tem ⇒ mỗi tem một hàng,
     hai cột còn lại trắng. Nay MỘT HÀNG = MỘT TRANG IN có kích thước TƯỜNG MINH (khoTrangIn): rộng = lề trái ×2 +
     N×tem + (N−1)×khoảng cách ngang, cao = tem + lề trên ×2; từng tem đặt tuyệt đối đúng cột. Khoảng cách DỌC giữa
     các hàng do máy in nhiệt tự nhảy theo khe tem (cảm biến), không nằm trong trang. Hàng cuối thiếu tem thì ô đó trống.
     Hai hàm thuần để bộ kiểm kiem_tem_nhieu_cot.js chạy thật. */
  /* v11.37 — KHỔ TRANG IN THEO ĐÚNG KHUÔN BarTender (Nguyen 23/12, ảnh Page Setup: Page 40×90, Landscape, Rows 3 ×
     Columns 1, Template 40×30). Bản v11.33 chỉ có "N tem một hàng, trang dọc" — với cuộn mà BarTender đang khai
     "3 hàng × 1 cột, in ngang" thì trang 112×22 của ta không khớp trang 40×90 ngang của driver ⇒ driver ép co cả
     hàng vào MỘT tem (ảnh: 3 tem tí hon trong một ô). Nay trang in = lưới SoHangMotTrang hàng × SoTemMotHang cột
     (lề + khe như Page Setup), HuongTrang 'ngang' / 'ngang180' = xoay cả lưới 90° như "Landscape" / "Landscape
     180" của BarTender rồi khai @page đã hoán chiều — người dùng chép y nguyên các số trong hộp Page Setup là ra
     cùng một trang in. Hai hàm thuần, bộ kiểm kiem_tem_nhieu_cot.js chạy thật. */
  function khoTrangIn(mau) {
    const W = so(mau.RongMm), H = so(mau.CaoMm);
    const N = Math.min(10, Math.max(1, parseInt(mau.SoTemMotHang, 10) || 1));
    const R = Math.min(50, Math.max(1, parseInt(mau.SoHangMotTrang, 10) || 1));
    const lT = Math.max(0, so(mau.LeTrenMm)), lL = Math.max(0, so(mau.LeTraiMm));
    const huong = mau.HuongTrang === 'ngang' || mau.HuongTrang === 'ngang180' ? mau.HuongTrang : 'doc';
    const kieuCuon = mau.KieuCuon === 'lien' || mau.KieuCuon === 'vach' ? mau.KieuCuon : 'khe';   // v11.67: khe / tem liền / vạch đen
    /* v11.69 (Nguyen 30/12: "3 hàng/1 trang bị lệch nhau dần từ hàng 2"): tem LIỀN không có khe ⇒ các hàng trong trang cách
       nhau ĐÚNG một bước tem (Cao); ô K.cách dọc không áp dụng — áp vào là hàng 2, 3 lệch thêm một khe mỗi hàng. */
    const gN = Math.max(0, so(mau.GapNgangMm)), gD = kieuCuon === 'lien' ? 0 : Math.max(0, so(mau.GapDocMm));
    const lam = (v) => Math.round(v * 100) / 100;
    const donLe = N === 1 && R === 1 && huong === 'doc';   // một tem một trang đúng khổ tem — y như trước v11.33
    const rongDoc = lam(donLe ? W : 2 * lL + N * W + (N - 1) * gN);
    const caoDoc = lam(donLe ? H : 2 * lT + R * H + (R - 1) * gD);
    return { N, R, W, H, lT, lL, gN, gD, huong, kieuCuon, donLe, moiTrang: N * R, rongDoc, caoDoc,
      rong: huong === 'doc' ? rongDoc : caoDoc, cao: huong === 'doc' ? caoDoc : rongDoc };
  }
  /* v11.67: chữ mô tả loại cuộn cho dòng "Khổ trang in" — khớp với lệnh temTruc sinh ra. */
  function moTaCuon(k) {
    const g = (k.gapGiay != null ? k.gapGiay : k.gD) || 2;   // v11.72: khe theo chiều giấy chạy (in ngang = K.cách ngang)
    if (k.kieuCuon === 'lien') return ', tem LIỀN không khe: máy kéo đúng ' + k.cao + ' mm mỗi trang — Cao phải là bước tem đo thật (đo 10 tem chia 10)' + (k.R > 1 ? '; ' + k.R + ' hàng cách nhau đúng ' + k.H + ' mm, K.cách dọc không áp dụng' : '');
    if (k.kieuCuon === 'vach') return ', vạch đen ' + g + ' mm mặt sau (máy dò vạch)';
    return ', GAP ' + g + ' mm (máy dò khe)';
  }
  /* v11.72 (Nguyen 30/12: "tối thiểu tôi in 3 tem. 3 ô 1 hàng cần có chữ. nếu in 1 tem thì 1 ô có chữ"; "sao bạn ko tìm hiểu cấu hình của
     bartender" — BarTender của anh: Page 40 × 90, Rows 3 × Columns 1, Landscape; cuộn thật rộng ≈ 94 mm = 3 tem 30 mm nằm CẠNH NHAU, mỗi tem
     40 mm theo chiều giấy chạy, chữ chạy dọc theo giấy ⇒ Hướng Ngang):
     KHỔ MỘT LẦN KÉO GIẤY của in trực tiếp = đúng MỘT tem theo chiều giấy chạy × số tem CẠNH NHAU trên cuộn.
       · Dọc: cạnh nhau = Tem/hàng (N); ép Hàng/trang = 1 (v11.71 — hàng nằm theo chiều giấy, gộp nhiều hàng là cộng dồn sai số khe).
       · Ngang / Ngang 180: lưới xoay 90° ⇒ HÀNG của lưới nằm cạnh nhau trên cuộn ⇒ cạnh nhau = Hàng/trang (R); ép Tem/hàng = 1.
         Hàng/trang = 1 mà Tem/hàng > 1 thì lấy Tem/hàng — khi mỗi lần kéo đúng một tem, số đó không còn nghĩa nào khác (khỏi bắt đổi ô).
     v11.71 ép Hàng/trang = 1 cả khi in Ngang ⇒ gửi khổ 30 × 40 (một tem) ⇒ máy HPRT căn giữa đầu in ⇒ CHỈ Ô GIỮA cuộn có chữ, hai ô hai
     bên trống ("3 tem 3 hàng, 2 ô bên cạnh không có nội dung", "in thử 6 tem vẫn ra 1 hàng 1 ô giữa có nội dung").
     MỘT hàm cho cả inTrucTiep lẫn dòng "Khổ trang in" ở màn Thiết kế (§0.2) — số ghi trên màn là số máy in nhận. */
  function khoTrucTiep(mau) {
    const m = mau || {};
    const huong = m.HuongTrang === 'ngang' || m.HuongTrang === 'ngang180' ? m.HuongTrang : 'doc';
    const N = Math.max(1, parseInt(m.SoTemMotHang, 10) || 1), R = Math.max(1, parseInt(m.SoHangMotTrang, 10) || 1);
    const k = huong === 'doc'
      ? khoTrangIn(Object.assign({}, m, { SoHangMotTrang: 1 }))
      : khoTrangIn(Object.assign({}, m, { SoTemMotHang: 1, SoHangMotTrang: R > 1 ? R : N }));
    k.canhNhau = huong === 'doc' ? k.N : k.R;                       // số tem cạnh nhau trên cuộn (= moiTrang vì chiều kia luôn 1)
    k.oCanhNhau = huong === 'doc' || R === 1 ? 'Tem/hàng' : 'Hàng/trang';   // ô khai số đó — để dòng "Khổ trang in" nói rõ
    k.gapGiay = huong === 'doc' ? k.gD : k.gN;                      // khe giữa hai tem THEO CHIỀU GIẤY CHẠY (TSPL GAP / mô tả cuộn)
    return k;
  }
  function chiaHang(ds, N) {
    const n = Math.max(1, parseInt(N, 10) || 1), h = [];
    for (let i = 0; i < (ds || []).length; i += n) h.push(ds.slice(i, i + n));
    return h;
  }

  function inHangLoat(mau, ds) {
    const kho = khoTrangIn(mau);
    const W = kho.W, H = kho.H;
    const temCss = '.tn-tem{width:' + W + 'mm !important;height:' + H + 'mm !important;}' + '.tn-tem > div{position:absolute;}';
    let than, css;
    if (kho.donLe) {
      /* Mỗi tem một trang đúng khổ tem — y như trước v11.33. */
      than = ds.map(d => '<div class="tn-trang">' + veTemHtml(mau, d, { px: PX_MM }) + '</div>').join('');
      css = '@page{size:' + W + 'mm ' + H + 'mm;margin:0;}'
        + 'html,body{margin:0;padding:0;background:#fff;}'
        + '.tn-trang{width:' + W + 'mm;height:' + H + 'mm;page-break-after:always;break-after:page;overflow:hidden;}'
        + '.tn-trang:last-child{page-break-after:auto;break-after:auto;}' + temCss;
    } else {
      /* Mỗi trang một lưới R hàng × N cột; tem thứ k ở cột k % N, hàng ⌊k / N⌋. Lưới dựng theo chiều DỌC (đúng hộp
         Page Setup) rồi xoay cả lưới nếu in ngang — toạ độ tem không phụ thuộc hướng. rotate(-90°) quanh góc trên-trái
         đưa lưới lên trên gốc ⇒ đẩy xuống đúng bề rộng lưới (top = rongDoc); rotate(+90°) đẩy sang trái ⇒ left = caoDoc. */
      const xoay = kho.huong === 'ngang' ? 'left:0;top:' + kho.rongDoc + 'mm;transform:rotate(-90deg);transform-origin:0 0;'
        : kho.huong === 'ngang180' ? 'left:' + kho.caoDoc + 'mm;top:0;transform:rotate(90deg);transform-origin:0 0;' : 'left:0;top:0;';
      than = chiaHang(ds, kho.moiTrang).map(nhom => '<div class="tn-trang-in"><div class="tn-luoi">'
        + nhom.map((d, k) => { const vt = viTriTemMm(kho, k); return '<div class="tn-trang" style="left:' + vt.left + 'mm;top:' + vt.top + 'mm;">'
          + veTemHtml(mau, d, { px: PX_MM }) + '</div>'; }).join('')
        + '</div></div>').join('');
      css = '@page{size:' + kho.rong + 'mm ' + kho.cao + 'mm;margin:0;}'
        + 'html,body{margin:0;padding:0;background:#fff;}'
        + '.tn-trang-in{position:relative;width:' + kho.rong + 'mm;height:' + kho.cao + 'mm;overflow:hidden;page-break-after:always;break-after:page;}'
        + '.tn-trang-in:last-child{page-break-after:auto;break-after:auto;}'
        + '.tn-luoi{position:absolute;width:' + kho.rongDoc + 'mm;height:' + kho.caoDoc + 'mm;' + xoay + '}'
        + '.tn-trang{position:absolute;width:' + W + 'mm;height:' + H + 'mm;overflow:hidden;}' + temCss;
    }
    /* 🔴 CSS đi qua `extraStyle`, KHÔNG nhét thẻ <style> vào phần thân, và PHẢI có `khongSoTrang`.
       `printHtml` chia lại thân vào các khối .p-page cao cố định theo khổ A4 rồi gắn thêm dòng
       "Trang k / n" vào từng khối — trên cuộn tem 70×50mm thì vừa đẻ nhãn rác chỉ có chữ "Trang",
       vừa rót lại cả thẻ <style> như một phần tử thường (rà chéo 2/12). Tiền lệ đúng:
       module.hrm.js IN_VAN_BAN và module.khovai.js khi in tem cây vải. */
    printHtml('Tem ' + (lenhDL && lenhDL.lenh ? lenhDL.lenh.MaLenh : ''), than,
      { noLetterhead: true, khongSoTrang: true, extraStyle: css });
  }

  /* ================================================================================================
     3c. IN TRỰC TIẾP MÁY IN TEM (v11.63) — không qua driver / hộp thoại in của trình duyệt.
     Nguyen 30/12/2026: *"Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này"* (ảnh phần mềm
     thiết kế tem: khổ 1 tem, cột, hàng, lề, khoảng cách, DPI, nút IN TRỰC TIẾP, "TSC sắc nét").
     v11.33 / v11.37 chỉnh @page cho khớp khổ giấy của driver mà tem vẫn tí hon / lệch nửa tem / xoay
     ngang: trình duyệt đưa trang cho driver, driver tự co - xoay theo khổ nó đang nhớ — phần mềm không
     với tới được. Nay làm như phần mềm tham khảo: DỰNG ẢNH 1 bit đúng DPI máy in (mm × dpi / 25,4 =
     chấm) rồi máy chủ gửi thẳng lệnh TSPL / ZPL (SIZE / GAP / BITMAP / BARCODE / PRINT) tới máy in —
     cùng đường cấu hình MAY_IN_TEM của tem cây vải (Kho vải, v5.45; utils/mayInTem.js).
       · Ảnh dựng từ CHÍNH veTemHtml (luật 1 của file) bằng html2canvas (napHtml2Canvas của common.js —
         đường ảnh phiếu Zalo bán hàng), tỷ lệ = dpi / 96.
       · Mã vạch KHÔNG đi qua ảnh (vạch vẽ rồi co giãn ⇒ nét không đều, máy quét đọc kém): trong ảnh
         khối mã vạch để TRỐNG, máy in tự vẽ bằng lệnh BARCODE với vạch hẹp = số chấm nguyên (utils/
         temTruc.js). Khối xoay 90/180/270 hiếm ⇒ vẫn qua ảnh.
       · Lưới trang = khoTrangIn (cột × hàng, lề, khe) — MỘT luật cho cả in trình duyệt lẫn in trực
         tiếp. HuongTrang (chuyện của driver) không dùng ở đây; tem ra ngược thì tích "Xoay 180°" ở ⚙️.
       · Gửi theo LÔ 10 trang mỗi yêu cầu: dưới giới hạn 5 MB của express.json, có tiến độ, lỗi giữa
         chừng thì biết đã in tới trang nào.
     ============================================================================================== */
  const LO_TRANG = 10;
  /* Vị trí (mm) của tem thứ k trong lưới trang — dùng chung cho inHangLoat (trình duyệt) và htmlTrangRaster. */
  function viTriTemMm(kho, k) {
    return { left: kho.lL + (k % kho.N) * (kho.W + kho.gN), top: kho.lT + Math.floor(k / kho.N) * (kho.H + kho.gD) };
  }
  /* Ảnh RGBA → 1 bit / chấm, 1 = đen; trong suốt = trắng. W phải chia hết cho 8.
     Ngưỡng mực = độ sáng < NGUONG_MUC (160/255, KHÔNG phải 128): nét SVG mảnh (khung dấu hợp quy) và rìa chữ
     khử răng cưa chỉ phủ ~45 % một chấm ⇒ độ sáng ~140; ngưỡng 128 bỏ mất ⇒ đường thành chấm chấm (đo thật
     30/12). Máy in nhiệt in đậm một chút là đúng ý (BarTender cũng in #000 đặc). */
  const NGUONG_MUC = 160;
  function gopBit(data, W, H) {
    const rongByte = W / 8, bits = new Uint8Array(rongByte * H);
    for (let y = 0; y < H; y++) {
      const off = y * rongByte;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (data[i + 3] > 127 && (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000 < NGUONG_MUC) bits[off + (x >> 3)] |= (0x80 >> (x & 7));
      }
    }
    return { rongByte, bits };
  }
  function base64Bytes(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(s);
  }
  /* HTML một trang để chụp ảnh: lưới như inHangLoat nhưng bằng px (96 dpi) và khối mã vạch để trống. */
  function htmlTrangRaster(mau, nhom, kho) {
    return '<div style="position:relative;width:' + (kho.rongDoc * PX_MM) + 'px;height:' + (kho.caoDoc * PX_MM) + 'px;background:#fff;overflow:hidden;">'
      + nhom.map((d, k) => {
        const vt = viTriTemMm(kho, k);
        return '<div style="position:absolute;left:' + (vt.left * PX_MM) + 'px;top:' + (vt.top * PX_MM) + 'px;width:' + (kho.W * PX_MM) + 'px;height:' + (kho.H * PX_MM) + 'px;overflow:hidden;">'
          + veTemHtml(mau, d, { px: PX_MM, maVachTrong: true }) + '</div>';
      }).join('') + '</div>';
  }
  /* v11.65 — MÃ VẠCH VẼ THẲNG LÊN ẢNH bằng JsBarcode trên canvas, bề rộng vạch hẹp = số chấm NGUYÊN (không qua SVG
     co giãn): nét đều như máy in tự vẽ, xoay được cả trang (in ngang), và không phụ thuộc cú pháp BARCODE của từng
     hãng (TSPL / ZPL / HPRT giả lập). Lần 1 vẽ với width 1 để ĐO số mô-đun (cv.width), lần 2 vẽ đúng bề rộng.
     Chữ dưới vạch (kể cả chữ ghép "/số màu") cũng do JsBarcode vẽ (`text`). Trả null khi không vẽ được. */
  function veMaVachCanvas(kh, mv, dpi) {
    if (!window.JsBarcode) return null;
    const Wd = Math.round(so(kh.rong) * dpi / 25.4), Hd = Math.round(so(kh.cao) * dpi / 25.4);
    if (Wd < 8 || Hd < 8) return null;
    const hienSo = kh.hienSo !== 0;
    const chuCao = hienSo ? Math.round(dpi * 0.13) : 0;
    const caoVach = Math.max(8, Hd - chuCao - Math.round(dpi * 0.01));
    const noiDung = mv.laC128 ? String(mv.maHoa) : String(mv.maHoa).replace(/\D/g, '');
    const tuyChon = { format: mv.laC128 ? 'CODE128' : 'EAN13', width: 1, height: caoVach, displayValue: hienSo, text: String(mv.chuHien),
      font: 'Arial', fontSize: Math.max(12, Math.round(chuCao * 0.85)), textMargin: 0, margin: 0, flat: true, background: '#ffffff', lineColor: '#000000' };
    const cv = document.createElement('canvas');
    let modules = 0;
    try {
      /* Lần 1 TẮT chữ: có chữ thì canvas rộng theo chữ (13 số Arial 22 px ≈ 160 px > 95 mô-đun) ⇒ đo sai (đo thật 30/12). */
      JsBarcode(cv, noiDung, Object.assign({}, tuyChon, { displayValue: false }));   // lần 1: 1 chấm / mô-đun ⇒ cv.width = số mô-đun
      modules = cv.width;
      tuyChon.width = Math.max(1, Math.min(6, Math.floor(Wd / modules)));
      /* v11.70 (Nguyen 30/12: "mã vạch đang quá ngắn so với số ở dưới, mã vạch phải dài hơn số"): cỡ số KHÔNG được rộng hơn dãy vạch
         — chữ số Arial ≈ 0,6 em mỗi ký tự; số rộng hơn vạch thì JsBarcode nới canvas theo chữ và nhìn như vạch bị ngắn. */
      const rongVach = modules * tuyChon.width;
      tuyChon.fontSize = Math.max(10, Math.min(tuyChon.fontSize, Math.floor((rongVach - 4) / (Math.max(1, String(mv.chuHien).length) * 0.6))));
      JsBarcode(cv, noiDung, tuyChon);                   // lần 2: đúng bề rộng vạch
    } catch (e) { return null; }
    return { cv, dx: Math.max(0, Math.floor((Wd - cv.width) / 2)), narrow: tuyChon.width, modules, Wd, Hd };
  }
  /* Vẽ mọi khối mã vạch của một trang lên canvas trang (g = context, toạ độ chấm). Trả danh sách cảnh báo khối hẹp. */
  function veMaVachLenTrang(g, mau, nhom, kho, dpi) {
    const canhBao = [];
    nhom.forEach((d, k) => {
      const vt = viTriTemMm(kho, k);
      (mau.khoi || []).forEach(kh => {
        if (kh.loai !== 'barcode') return;
        const mv = noiDungMaVach(kh, d);
        if (!mv.hopLe) return;
        const r = veMaVachCanvas(kh, mv, dpi);
        if (!r) return;
        const X = Math.round((vt.left + so(kh.x)) * dpi / 25.4), Y = Math.round((vt.top + so(kh.y)) * dpi / 25.4);
        g.save();
        if (kh.xoay) {   // khối xoay: quay quanh tâm khối, như transform:rotate của veTemHtml
          g.translate(X + r.Wd / 2, Y + r.Hd / 2); g.rotate(so(kh.xoay) * Math.PI / 180); g.translate(-(X + r.Wd / 2), -(Y + r.Hd / 2));
        }
        g.drawImage(r.cv, X + r.dx, Y);
        g.restore();
        if (r.narrow < 2 && k === 0) canhBao.push('Khối mã vạch "' + (kh.id || '') + '" rộng ' + so(kh.rong) + ' mm chỉ đủ vạch 1 chấm (' + r.modules + ' mô-đun).');
        /* v11.70: nói luôn mốc rộng khối để vạch nhảy lên bậc chấm kế tiếp (vạch chỉ dài theo bậc nguyên). */
        if (k === 0 && r.narrow < 6 && (r.modules * (r.narrow + 1)) / dpi * 25.4 - so(kh.rong) < 1.5 && (r.modules * (r.narrow + 1)) / dpi * 25.4 > so(kh.rong))
          canhBao.push('Khối "' + (kh.id || '') + '": nới rộng lên ' + (Math.ceil(r.modules * (r.narrow + 1) / dpi * 25.4 * 10) / 10) + ' mm là vạch dài thêm một bậc.');
      });
    });
    return canhBao;
  }
  /* Xoay cả trang theo Hướng trang in — cùng chiều với inHangLoat (trình duyệt): 'ngang' = rotate(−90°), 'ngang180' = rotate(+90°).
     Trang xoay rộng = cao cũ (đệm lên bội của 8 — phần đệm trắng ở mép phải), cao = rộng cũ. 'doc' trả nguyên canvas. */
  function xoayTrangCanvas(c2, huong) {
    if (huong !== 'ngang' && huong !== 'ngang180') return c2;
    const Wd = c2.width, Hd = c2.height;
    const Wx = Math.ceil(Hd / 8) * 8, Hx = Wd;
    const c3 = document.createElement('canvas'); c3.width = Wx; c3.height = Hx;
    const g3 = c3.getContext('2d'); g3.fillStyle = '#fff'; g3.fillRect(0, 0, Wx, Hx);
    if (huong === 'ngang') { g3.translate(0, Hx); g3.rotate(-Math.PI / 2); }   // góc trên-trái cũ xuống góc dưới-trái: cạnh trên thành cạnh trái
    else { g3.translate(Hd, 0); g3.rotate(Math.PI / 2); }                       // cạnh trên thành cạnh phải
    g3.drawImage(c2, 0, 0);
    return c3;
  }
  /* v11.65 — màn Thiết kế: vẽ tem NHƯ LÚC RA KHỎI MÁY IN theo Hướng trang in (Nguyen: "chọn dọc, ngang thì tem cũng phải
     thay đổi theo"). Canvas sửa vẫn để dọc cho dễ kéo thả; hình này chỉ để nhìn. */
  function veXemHuong(k) {
    const o = document.getElementById('tnXemHuong');
    if (!o) return;
    if (k.huong === 'doc') { o.innerHTML = ''; return; }
    const px = PX_MM * 0.45, W = k.W * px, H = k.H * px;
    const xoay = k.huong === 'ngang' ? 'left:0;top:' + W + 'px;transform:rotate(-90deg);transform-origin:0 0;' : 'left:' + H + 'px;top:0;transform:rotate(90deg);transform-origin:0 0;';
    o.innerHTML = '<div style="font-size:11.5px;color:#5f6368;">Tem ra khỏi máy in (' + (k.huong === 'ngang' ? 'ngang, xoay −90°' : 'ngang 180, xoay +90°') + '): ' + k.H + ' × ' + k.W + ' mm</div>'
      + '<div style="position:relative;width:' + H + 'px;height:' + W + 'px;border:1px dashed #9aa0a6;overflow:hidden;background:#fff;">'
      + '<div style="position:absolute;width:' + W + 'px;height:' + H + 'px;' + xoay + '">' + veTemHtml(mauSua, DL_MAU_THU, { px: px }) + '</div></div>';
  }
  async function docCauHinhMayIn() { return (await apiGet(API + '/may-in')).data || {}; }
  async function hienMayIn() {
    const o = document.getElementById('tnMayInTT');
    if (!o) return;
    try {
      const c = await docCauHinhMayIn();
      o.innerHTML = c.enabled && (c.ip || c.duongChiaSe)
        ? 'Máy in tem: <b>' + esc(c.moTa || '') + '</b>' + (c.xoay180 ? ' · xoay 180°' : '')
        : '<span style="color:#b06000;">Chưa bật in trực tiếp — bấm ⚙️ Máy in tem.</span>';
    } catch (e) { o.textContent = ''; }
  }
  async function inTrucTiep(mau, ds) {
    const cfg = await docCauHinhMayIn();
    if (!cfg.enabled || !(cfg.ip || cfg.duongChiaSe)) { toast('Chưa cấu hình máy in tem — bấm ⚙️ Máy in tem (IP hoặc máy in chia sẻ, DPI, tích Bật).', 'error', 8000); return; }
    if (typeof window.napHtml2Canvas !== 'function') { toast('common.js chưa có napHtml2Canvas — copy common.js bản ?v=11.63 rồi Ctrl+F5.', 'error', 8000); return; }
    /* v11.72: khổ MỘT LẦN KÉO GIẤY = khoTrucTiep (một tem theo chiều giấy chạy × số tem cạnh nhau trên cuộn) — cùng hàm với dòng
       "Khổ trang in" ở màn Thiết kế. v11.71 từng ép Hàng/trang = 1 cả khi in Ngang ⇒ chỉ ô giữa cuộn có chữ. */
    const kho = khoTrucTiep(mau);
    const dpi = Number(cfg.dpi) === 300 ? 300 : 203, tyLe = dpi / 96;
    const Wd = Math.ceil(Math.round(kho.rongDoc * dpi / 25.4) / 8) * 8, Hd = Math.round(kho.caoDoc * dpi / 25.4);
    const nhom = chiaHang(ds, kho.moiTrang);
    const m = openModal('<h3 style="margin:0 0 6px;">🏷️ In trực tiếp máy in tem</h3><div id="tnTienDo" style="font-size:13px;">Đang nạp thư viện dựng ảnh…</div>');
    const tienDo = (t) => { const o = m.querySelector('#tnTienDo'); if (o) o.innerHTML = t; };
    /* Hộp đặt ở (0,0) dưới mọi thứ (z-index âm) chứ KHÔNG đẩy ra ngoài màn hình hay opacity:0 —
       html2canvas chụp phần tử ngoài khung nhìn hay ra ảnh trắng (kinh nghiệm guiAnhTuHtml, module.zalo). */
    const hop = document.createElement('div');
    hop.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;background:#fff;pointer-events:none;';
    document.body.appendChild(hop);
    let daGui = 0;
    const canhBaoHep = [];   // v11.65: khối mã vạch hẹp quá ⇒ vạch 1 chấm — nói ra sau khi in
    try {
      const h2c = await window.napHtml2Canvas();
      let lo = [];
      const guiLo = async () => {
        if (!lo.length) return;
        tienDo('Đang gửi trang ' + (daGui + 1) + '–' + (daGui + lo.length) + ' / ' + nhom.length + ' tới máy in…');
        /* v11.65: khổ gửi máy in = khổ ĐÃ xoay (kho.rong × kho.cao của khoTrangIn — in ngang thì hoán chiều); v11.72: khe = khe theo chiều giấy chạy. */
        const kq = (await apiPost(API + '/in-truc-tiep', { kho: { rongMm: kho.rong, caoMm: kho.cao, gapMm: kho.gapGiay, kieuCuon: kho.kieuCuon }, soBan: 1, trang: lo })).data || {};
        daGui += Number(kq.soTrang) || lo.length;
        lo = [];
      };
      for (let i = 0; i < nhom.length; i++) {
        tienDo('Đang dựng ảnh trang ' + (i + 1) + ' / ' + nhom.length + ' (' + Wd + ' × ' + Hd + ' chấm, ' + dpi + ' dpi)…');
        hop.innerHTML = htmlTrangRaster(mau, nhom[i], kho);
        await Promise.all(Array.from(hop.querySelectorAll('img')).map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
        const cv = await h2c(hop.firstChild, { scale: tyLe, backgroundColor: '#ffffff', useCORS: true, logging: false, scrollX: -window.scrollX, scrollY: -window.scrollY });
        /* Ép về đúng Wd × Hd (html2canvas làm tròn kích thước theo cách của nó; bề rộng phải chia hết cho 8). */
        const c2 = document.createElement('canvas'); c2.width = Wd; c2.height = Hd;
        const g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, Wd, Hd); g.drawImage(cv, 0, 0);
        /* v11.65: mã vạch vẽ thẳng lên ảnh (vạch = số chấm nguyên) rồi xoay cả trang theo Hướng trang in. */
        veMaVachLenTrang(g, mau, nhom[i], kho, dpi).forEach(c => { if (canhBaoHep.indexOf(c) < 0) canhBaoHep.push(c); });
        const cx = xoayTrangCanvas(c2, kho.huong);
        const b = gopBit(cx.getContext('2d').getImageData(0, 0, cx.width, cx.height).data, cx.width, cx.height);
        lo.push({ rongByte: b.rongByte, cao: cx.height, bits: base64Bytes(b.bits), maVach: [] });
        if (lo.length >= LO_TRANG) await guiLo();
      }
      await guiLo();
      closeModal();
      toast('Đã gửi ' + daGui + ' trang (' + ds.length + ' tem' + (kho.canhNhau > 1 ? ', ' + kho.canhNhau + ' tem cạnh nhau mỗi trang' : '') + ') tới máy in ' + (cfg.moTa || '') + (kho.huong !== 'doc' ? ' — in NGANG (xoay ' + (kho.huong === 'ngang' ? '−' : '+') + '90°), khổ ' + kho.rong + ' × ' + kho.cao + ' mm' : '') + '.', 'success', 8000);
      if (canhBaoHep.length) toast('⚠️ ' + canhBaoHep.join(' ') + ' Vạch 1 chấm (0,125 mm) máy quét dễ đọc sai — nới khối mã vạch ≥ 24 mm (vạch 2 chấm) hoặc ≥ 36 mm (3 chấm).', 'info', 15000);
      /* Lệnh đã đi thẳng ra máy in — không có nút Huỷ như hộp thoại in của trình duyệt ⇒ đánh dấu luôn. */
      if (lenhDL && lenhDL.lenh && lenhDL.lenh.DonHangID) danhDauDaIn();
    } catch (e) {
      closeModal();
      toast((daGui ? 'Đã gửi ' + daGui + ' / ' + nhom.length + ' trang rồi mới lỗi — in lại phần còn thiếu. ' : '') + e.message, 'error', 12000);
    } finally { hop.remove(); }
  }
  /* Cấu hình máy in tem — CÙNG dòng CauHinh MAY_IN_TEM với hộp "Cài đặt máy in mạng" ở Kho vải. */
  async function moCauHinhMayIn() {
    let cfg = {};
    try { cfg = await docCauHinhMayIn(); } catch (e) { toast(e.message, 'error'); return; }
    const m = openModal('<h3 style="margin:0 0 6px;">⚙️ Máy in tem (in trực tiếp)</h3>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:8px;">Lệnh in TSPL/ZPL đi THẲNG từ máy chủ tới máy in — không qua driver hay hộp thoại in. Dùng chung với tem cây vải (Kho vải).</div>'
      + '<form id="tnMiForm">'
      + '<div class="form-row"><label>IP máy in (cổng mạng)</label><input name="ip" value="' + esc(cfg.ip || '') + '" placeholder="VD: 192.168.1.50 — để trống nếu dùng máy in chia sẻ"></div>'
      + '<div class="form-row"><label>Cổng</label><input name="port" type="number" value="' + (Number(cfg.port) || 9100) + '"></div>'
      + '<div class="form-row"><label>Máy in chia sẻ Windows</label><input name="duongChiaSe" value="' + esc(cfg.duongChiaSe || '') + '" placeholder="\\\\TENMAY\\TSC — máy in cắm USB vào một máy trong mạng, bật Share" style="font-family:monospace;"></div>'
      + '<div class="form-row"><label>Loại lệnh</label><select name="loaiLenh"><option value="TSPL"' + (cfg.loaiLenh !== 'ZPL' ? ' selected' : '') + '>TSPL (TSC / Xprinter / Godex / HPRT chế độ TSPL)</option><option value="ZPL"' + (cfg.loaiLenh === 'ZPL' ? ' selected' : '') + '>ZPL (Zebra / HPRT HT330 chế độ ZPL)</option></select></div>'
      + '<div class="form-row"><label>Độ phân giải</label><select name="dpi"><option value="203"' + (String(cfg.dpi) !== '300' ? ' selected' : '') + '>203 dpi (TSC TE210 / TTP-244, HPRT HT300)</option><option value="300"' + (String(cfg.dpi) === '300' ? ' selected' : '') + '>300 dpi (HPRT HT330, TSC TE310 / TTP-344)</option></select></div>'
      + '<div class="form-row"><label style="font-weight:normal;"><input type="checkbox" name="xoay180"' + (cfg.xoay180 ? ' checked' : '') + '> Xoay 180° (tem ra ngược chiều thì tích)</label></div>'
      /* v11.68: cuộn liền không khe thì máy không có mốc đầu tem — ô này dịch cả tem lên (âm) / xuống (dương) để canh tinh. */
      + '<div class="form-row"><label>Dịch dọc (mm)</label><input name="dichDocMm" type="number" step="0.5" min="-10" max="10" value="' + (Number(cfg.dichDocMm) || 0) + '" style="width:90px;"> <span style="font-size:12px;color:#5f6368;">âm = in lên trên, dương = xuống dưới; cuộn liền không khe in lệch đều thì chỉnh ở đây</span></div>'
      + '<div class="form-row"><label style="font-weight:normal;"><input type="checkbox" name="enabled"' + (cfg.enabled ? ' checked' : '') + '> Bật in trực tiếp</label></div>'
      + '<div class="empty-hint" style="text-align:left;">Khổ trang, số cột / hàng, lề, khe lấy từ <b>Thiết kế mẫu tem › Khổ tem</b> (K.cách dọc = khe giữa hai hàng tem trên cuộn; để 0 thì dùng 2 mm). Bề rộng trang không được quá bề rộng in của máy (4 inch ≈ 104–108 mm). <b>DPI sai là tem in co nhỏ</b>: khai 203 cho máy 300 dpi thì tem chỉ còn 68 % và máy tự căn giữa phần thừa (đo thật 30/12/2026, HPRT HT330).</div>'
      + '<div class="modal-actions"><button type="button" class="btn secondary" id="tnMiDong">Đóng</button><button type="button" class="btn secondary" id="tnMiThu">🔌 Thử kết nối</button><button type="submit" class="btn">💾 Lưu</button></div></form>');
    const docForm = () => {
      const fd = new FormData(m.querySelector('#tnMiForm'));
      return { ip: fd.get('ip'), port: fd.get('port'), duongChiaSe: fd.get('duongChiaSe'), loaiLenh: fd.get('loaiLenh'), dpi: fd.get('dpi'), xoay180: fd.get('xoay180') === 'on', dichDocMm: fd.get('dichDocMm'), enabled: fd.get('enabled') === 'on' };
    };
    m.querySelector('#tnMiDong').onclick = () => closeModal();
    m.querySelector('#tnMiThu').onclick = async () => {
      try { const r = await apiPost(API + '/may-in/thu', docForm()); toast(r.message || 'Kết nối được máy in.', 'success', 7000); }
      catch (e) { toast(e.message, 'error', 10000); }
    };
    m.querySelector('#tnMiForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await apiPut(API + '/may-in', docForm()); toast('Đã lưu cấu hình máy in tem.', 'success'); closeModal(); hienMayIn(); }
      catch (e2) { toast(e2.message, 'error', 10000); }
    });
  }

  /* ================================================================================================
     3b. THONG TIN SAN PHAM CUA LENH (v10.49)
     Nguyen 3/12: *"tach khoi hop Don gia cong doan may ... hoac dua vao luon chuc nang tem nhan"*.
     Nam truong (Ma hang / Ten hang / Ten viet hoa don / Thanh phan vai / Gia ban le) chinh la du lieu
     cua tem — de ngay canh man in de khai xong la in duoc.
     🔴 LUU TUNG DONG: moi lenh mot nut Luu. Luu ca bang mot lan thi mot dong hong la khong biet dong
     nao, va nguoi dung mat het thu da go.
     ============================================================================================== */
  let ttspDS = [], ttspCoCot = {};

  async function veTTSP() {
    const b = document.getElementById('tnBody');
    b.innerHTML = '<div class="form-row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px;">'
      + '<div><label style="font-size:12px;color:#5f6368;">Tìm lệnh (mã lệnh / tên / mã SP)</label>'
      + '<input id="ttTim" placeholder="Gõ đến đâu lọc đến đó" autocomplete="off" style="width:260px;"></div>'
      + '<label style="font-size:13px;align-self:center;"><input type="checkbox" id="ttChuaKhai"> Chỉ lệnh <b>chưa khai đủ</b></label>'
      + '</div><div id="ttBang"><div class="empty-hint">Đang tải...</div></div>';
    timTTSP = ganTimSong('ttTim', (gt, conMoi) => napTTSP(conMoi));
    document.getElementById('ttChuaKhai').addEventListener('change', () => timTTSP.chayNgay());
    timTTSP.chayNgay();
  }

  async function napTTSP(conMoi) {
    const o = document.getElementById('ttBang');
    if (!o) return;
    if (o.querySelector('table')) o.style.opacity = '0.5';
    else o.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    const tim = (document.getElementById('ttTim') || {}).value || '';
    const ck = (document.getElementById('ttChuaKhai') || {}).checked ? '1' : '';
    let d;
    try {
      d = (await apiGet(API + '/ttsp?tim=' + encodeURIComponent(tim.trim()) + '&chuaKhai=' + ck)).data || {};
    } catch (e) {
      if (conMoi && !conMoi()) return;
      o.style.opacity = '';
      o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>';
      return;
    }
    if (conMoi && !conMoi()) return;
    /* 🔴 Gán vào biến dùng chung CHỈ SAU khi chắc đây là lượt mới nhất — gán trước là dòng người
       dùng đang gõ dở trong bảng bị thay bằng dữ liệu của lượt cũ. */
    ttspDS = d.rows || []; ttspCoCot = d.coCot || {};
    o.style.opacity = '';
    veBangTTSP();
  }

  function veBangTTSP() {
    const o = document.getElementById('ttBang');
    if (!o) return;
    /* Cột nào chưa chạy migration thì KHOÁ ô và nói rõ phải chạy file nào — khoá mà không nói lý do
       là "ô chết không hiểu vì sao" (bài học feedback_qlnoibo_an_nut_khong_noi_ly_do). */
    const khoa = (co, mig) => co ? '' : ' disabled title="Cần chạy ' + mig + ' mới lưu được ô này"';
    const thieu = [];
    if (ttspCoCot.TenHoaDonSP === false) thieu.push('migration_v918 (Tên viết hóa đơn)');
    if (ttspCoCot.ThanhPhanVai === false) thieu.push('migration_v921 (Thành phần vải)');
    if (ttspCoCot.GiaBanLe === false) thieu.push('migration_v923 (Giá bán lẻ)');
    o.innerHTML = (thieu.length ? '<div style="color:#c0392b;font-size:13px;margin-bottom:6px;">⚠️ Chưa chạy: <b>' + thieu.map(esc).join('</b>, <b>') + '</b> — các ô đó bị khoá.</div>' : '')
      + '<div style="overflow:auto;"><table style="font-size:13px;"><thead><tr>'
      + '<th style="width:165px;">Mã lệnh</th><th style="width:130px;">Mã hàng</th><th style="min-width:200px;">Tên hàng (nội bộ)</th>'
      + '<th style="min-width:180px;">Tên viết hóa đơn</th><th style="min-width:170px;">Thành phần vải</th>'
      + '<th style="width:120px;">Giá bán lẻ</th><th style="width:96px;">Màu</th><th style="width:80px;"></th></tr></thead><tbody>'
      + (ttspDS.length ? ttspDS.map(r => '<tr data-id="' + r.DonHangID + '">'
        /* v10.53 (Nguyen 3/12: *"di chuột vào ô cột mã lệnh hiện lên ảnh của lệnh sx đó"*) — đặt
           một ô ảnh nhỏ ngay trong ô Mã lệnh. KHÔNG tự viết đường rê-chuột-phóng-to: common.js đã
           bắt ở tầng trang từ v9.47 cho mọi ảnh nhỏ có class `thumb` / src `/uploads/` (xem §11),
           nên chỉ cần vẽ ảnh ra là rê chuột vào có ngay bản to. Bấm vào vẫn mở ảnh gốc. */
        /* v10.81: dùng CHUNG oAnhKemChu với hai bảng chọn lệnh / chọn mã hàng — ba chỗ một kiểu ảnh. */
        + '<td>' + oAnhKemChu(r.Anh, 'Ảnh của lệnh ' + (r.MaLenh || ''),
            '<b>' + esc(r.MaLenh) + '</b><div style="font-size:11px;color:#5f6368;">' + esc(r.TenLenh) + '</div>') + '</td>'
        + '<td><input class="tt-o" data-f="maSanPham" value="' + esc(r.MaSanPham) + '" maxlength="50" style="width:100%;text-transform:uppercase;"' + khoa(ttspCoCot.MaSanPham !== false, 'migration_v835') + '></td>'
        + '<td><input class="tt-o" data-f="tenSanPhamTem" value="' + esc(r.TenSanPhamTem) + '" maxlength="255" style="width:100%;"' + khoa(ttspCoCot.TenSanPhamTem !== false, 'migration_v835') + '></td>'
        + '<td><input class="tt-o" data-f="tenHoaDon" value="' + esc(r.TenHoaDonSP) + '" maxlength="255" style="width:100%;"' + khoa(ttspCoCot.TenHoaDonSP !== false, 'migration_v918') + '></td>'
        + '<td><input class="tt-o" data-f="thanhPhan" value="' + esc(r.ThanhPhanVai) + '" maxlength="255" placeholder="95% cotton, 5% spandex" style="width:100%;"' + khoa(ttspCoCot.ThanhPhanVai !== false, 'migration_v921') + '></td>'
        + '<td><input class="tt-o" data-f="giaBanLe" value="' + (r.GiaBanLe == null ? '' : r.GiaBanLe) + '" type="number" min="0" step="1000" style="width:100%;"' + khoa(ttspCoCot.GiaBanLe !== false, 'migration_v923') + '></td>'
        /* v10.52 — danh sách màu của lệnh. Mở hộp riêng chứ không nhồi vào dòng: một lệnh có thể
           chục màu, nhét hết vào ô là bảng không đọc được. */
        + '<td style="text-align:center;"><button type="button" class="btn small secondary tt-mau" title="Khai danh sách màu của lệnh — Ghi sản lượng và Phiếu nhập kho sẽ hiện ra đúng danh sách này">🎨 Màu</button></td>'
        + '<td><button type="button" class="btn small tt-luu">Lưu</button></td></tr>').join('')
        : '<tr><td colspan="8" class="empty-hint">Không có lệnh nào.</td></tr>')
      + '</tbody></table></div>'
      + '<div class="empty-hint" style="text-align:left;margin-top:6px;">Giá bán lẻ ở đây chỉ dùng khi mã hàng <b>chưa có thẻ kho</b>. '
      + 'Mã đã có thẻ kho thì tem lấy <b>giá của thẻ kho</b> (luật "thẻ kho thắng lệnh").</div>';
    o.querySelectorAll('.tt-luu').forEach(btn => btn.addEventListener('click', () => luuTTSP(btn.closest('tr'))));
    o.querySelectorAll('.tt-mau').forEach(btn => btn.addEventListener('click', () => {
      const tr = btn.closest('tr');
      const d = ttspDS.find(x => Number(x.DonHangID) === Number(tr.dataset.id)) || {};
      moHopMau(tr.dataset.id, d.MaLenh || '');
    }));
  }

  /* ================================================================================================
     3c. DANH SÁCH MÀU CỦA LỆNH (v10.52)
     Nguyen 3/12: *"Thông tin sản phẩm thêm trường nhập tên mầu: có thể thêm mầu. Ghi sản lượng khi
     chọn lệnh sx sẽ chọn mầu theo từ list tên mầu ở thông tin sản phẩm để tải ảnh lên."*

     🔴 MỘT DANH SÁCH MÀU CHO CẢ BA MÀN. Khai ở đây ⇒ Ghi sản lượng hiện ra sẵn để tải ảnh, Phiếu
     nhập kho gắn lệnh đẻ sẵn mỗi màu một dòng. Không có bảng màu thứ hai: vẫn là `DonHangAnhMau`
     (migration_v918) + `migration_v924` cho phép LinkAnh NULL để khai màu trước, ảnh sau.
     ============================================================================================== */
  async function moHopMau(donHangID, maLenh) {
    const m = openModal('<h3 style="margin:0 0 10px;">🎨 Màu của lệnh ' + esc(maLenh) + '</h3>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:8px;">Danh sách này dùng chung cho <b>Ghi sản lượng</b> '
      + '(tải ảnh từng màu) và <b>Phiếu nhập kho hàng hoá</b> (mỗi màu một dòng, chỉ nhập số lượng). '
      + 'Thứ tự ở đây cũng chính là <b>số thứ tự màu</b> in lên tem (…/1, …/2).<br>'
      + '🔴 Từ v10.75 màu <b>chỉ lấy từ danh sách này</b> — không tự suy từ vải của lệnh nữa. '
      + 'Lệnh cũ mở ra trống là bình thường: bấm <b>⤓ Chép màu từ vải</b> rồi sửa tay.</div>'
      + '<div style="display:flex;gap:6px;margin-bottom:6px;">'
      + '<input id="tmTen" placeholder="Tên màu mới (vd: Hồng phấn)" maxlength="100" style="flex:1;">'
      + '<button type="button" class="btn" id="tmThem">＋ Thêm màu</button></div>'
      /* 🔴 v10.75: màu KHÔNG còn tự suy từ vải nữa ⇒ lệnh cũ mở ra là trống. Nút này chép một lượt
         rồi sửa tay. Cố ý bấm, không tự chạy — tên cây vải khác tên màu thành phẩm. */
      + '<div style="margin-bottom:10px;"><button type="button" class="btn secondary small" id="tmChep" '
      + 'title="Lấy tên màu của các dòng vải Chính trong form Ra lệnh SX, thêm vào danh sách này">'
      + '⤓ Chép màu từ vải của lệnh xuống</button> '
      /* v10.78: lệnh CŨ còn sót tên cây vải trong danh sách (ghi xuống từ trước v10.75) — dọn một cú. */
      + '<button type="button" class="btn secondary small" id="tmXoaHet" '
      + 'title="Gỡ hết màu khỏi lệnh này để khai lại tay. Không đụng dòng vải, không đụng sản lượng đã ghi.">'
      + '🧹 Xoá hết màu</button>'
      + '<span style="font-size:11.5px;color:#5f6368;margin-left:8px;">Chép xong sửa tay thoải mái — không đụng vào dòng vải.</span></div>'
      + '<div id="tmDs"><div class="empty-hint">Đang tải...</div></div>'
      + '<div class="modal-actions"><button type="button" class="btn secondary" id="tmDong">Đóng</button></div>');
    const oDs = m.querySelector('#tmDs'), oTen = m.querySelector('#tmTen');
    let ds = [], dsVai = [], coCotMauVai = null, coBangMauVai = null, nguonVai = null;   // v11.77: màu vải + cờ cột; v11.78: cờ bảng; v11.79: lý do từng nguồn

    /* v11.79 (Nguyen 31/12, DH2612248 "cột mầu sắc vải cắt bị mờ không nối được là sao"): ô trống nói ĐÚNG vì sao theo từng nguồn máy chủ đã dò,
       và phải làm gì tiếp (xuất vải / ghi Cắt / chọn màu dòng vải từ danh mục). Lệnh không cắt ở nhà thì không cần nối. */
    /* v11.80 (Nguyen 31/12: "lệnh giao gia công đóng gói cũng nối lấy từ pxk kho vải, lấy vải chính"): KHÔNG còn nhánh "không cắt ở nhà — không cần
       nối" — lệnh đóng gói cũng nối theo vải chính trên phiếu xuất kho vải; chỉ ghi chú thêm để người dùng biết nguồn. */
    const oTrongHtml = () => {
      const n = nguonVai || {};
      const tuDo = Array.isArray(n.dongVaiTuDo) && n.dongVaiTuDo.length ? n.dongVaiTuDo.slice(0, 6).join(', ') : '';
      return '<span style="color:#8a6d3b;font-size:11.5px;line-height:1.5;">chưa có màu vải để nối — sổ Cắt: ' + (n.cat ? n.cat + ' màu' : 'chưa ghi')
        + ' · Kho nhập: ' + (n.kn ? n.kn + ' màu' : 'chưa ghi') + ' · vải chính đã xuất (PXK kho vải): ' + (n.vaiXuat || 0) + ' · chỉ định vải: ' + (n.chiDinh || 0)
        + ' · dòng vải Chính có màu danh mục: ' + (n.dongVai || 0)
        + (tuDo ? ' (gõ tự do: <i>' + esc(tuDo) + '</i> — không khớp tên màu nào trong danh mục)' : '')
        + (n.catONha === false ? ' · lệnh không cắt ở nhà — nối theo vải chính trên phiếu xuất kho vải' : '')
        + '.<br>Nối được sau khi <b>xuất vải</b> (vải chính) hoặc <b>ghi Cắt</b> cho lệnh; hoặc ở Ra lệnh SX chọn màu dòng vải <b>từ danh mục màu</b>.</span>';
    };

    /* v11.78 (Nguyen 31/12: "1 mầu nối được nhiều mầu vải cắt: chọn mầu rồi tích vào các mầu nối vào, mầu vải tích nối màu này rồi thì
       không nối vào mầu khác nữa"): ô của mỗi màu thành phẩm = dãy ô TÍCH các màu vải của lệnh; màu vải đã thuộc màu khác thì MỜ và ghi
       tên màu đang giữ; màu thành phẩm chính là một màu vải (chép từ vải) thì tích sẵn, không bỏ được ("chính nó"). */
    const vaiDaNoi = (x) => Array.isArray(x.MauVaiIDs) ? x.MauVaiIDs.map(Number) : (x.MauVaiID != null ? [Number(x.MauVaiID)] : []);
    const laChinhNo = (x) => dsVai.some(v => Number(v.MauSacID) === Number(x.MauSacID));
    const timVai = (id) => dsVai.find(v => Number(v.MauSacID) === Number(id)) || { MauSacID: Number(id), TenMau: '#' + id };
    /* Màu thành phẩm KHÁC đang giữ một màu vải (đã tích, hoặc chính nó là màu vải đó) — để làm mờ ở màu đang xét. */
    const aiGiu = (x, vaiId) => { const o = ds.find(y => Number(y.MauSacID) !== Number(x.MauSacID) && (vaiDaNoi(y).includes(Number(vaiId)) || Number(y.MauSacID) === Number(vaiId))); return o ? o.TenMau : null; };
    const oVaiHtml = (x) => {
      const da = vaiDaNoi(x);
      return '<div style="display:flex;flex-wrap:wrap;gap:2px 10px;">' + dsVai.map(v => {
        const id = Number(v.MauSacID);
        const chinhNo = laChinhNo(x) && id === Number(x.MauSacID);
        const checked = chinhNo || da.includes(id);
        const giu = checked ? null : aiGiu(x, id);
        return '<label style="font-size:12px;white-space:nowrap;cursor:pointer;' + (giu ? 'color:#9aa0a6;cursor:not-allowed;' : '') + '" title="'
          + (chinhNo ? 'Chính màu này (chép từ vải) — luôn nối' : (giu ? 'Đã nối với màu ' + esc(giu) + ' — bỏ tích ở đó trước' : 'Tích để nối màu vải này')) + '">'
          + '<input type="checkbox" class="tm-vai-tick" data-ms="' + x.MauSacID + '" data-vai="' + id + '"' + (checked ? ' checked' : '') + (chinhNo || giu ? ' disabled' : '') + '> '
          + esc(v.TenMau) + (v.tuCat ? '' : ' <span style="color:#5f6368;">(dòng vải)</span>') + (chinhNo ? ' <span style="color:#5f6368;font-size:11px;">(chính nó)</span>' : '')
          + (giu ? ' <span style="font-size:11px;">(' + esc(giu) + ')</span>' : '') + '</label>';
      }).join('') + '</div>';
    };
    const ve = () => {
      /* 🔴 v10.75: MỌI dòng ở đây đều là màu khai tay ⇒ gỡ được hết, không còn ổ khoá nào.
         Cột cuối giờ nói ẢNH lấy từ đâu (ảnh cây vải vẫn dùng làm ảnh gợi ý), không phải MÀU từ đâu.
         v11.77 (Nguyen 31/12): + cột "Màu vải (Cắt)" — ô chọn cạnh mỗi màu, nối màu thành phẩm với màu vải mà Kho nhập ghi theo,
         để phiếu nhập kho đối chiếu được TỪNG màu. Người dùng cố ý chọn, không tự đoán theo tên (§5). */
      oDs.innerHTML = '<table style="font-size:13px;"><thead><tr><th style="width:52px;">STT</th><th>Tên màu</th>'
        + '<th style="width:70px;">Ảnh</th><th style="width:150px;">Ảnh lấy từ</th>'
        + '<th style="width:190px;">Màu vải (Cắt)<div style="font-weight:400;font-size:11px;">để phiếu nhập kho đối chiếu Kho nhập</div></th>'
        + '<th style="width:60px;"></th></tr></thead><tbody>'
        + (ds.length ? ds.map((x, i) => '<tr>'
          + '<td style="text-align:center;font-weight:600;">' + (i + 1) + '</td>'
          + '<td>' + esc(x.TenMau) + '</td>'
          + '<td style="text-align:center;">' + (x.LinkAnh
            ? '<img class="thumb" src="' + esc(window.anhNho ? anhNho(x.LinkAnh, 160) : x.LinkAnh) + '" style="width:34px;height:34px;object-fit:cover;border-radius:4px;border:1px solid #e0e3e7;">'
            : '<span style="color:#bbb;">—</span>') + '</td>'
          + '<td style="font-size:11.5px;color:#5f6368;">' + (x.Nguon === 'lenh' ? 'ảnh của màu (Ghi sản lượng)'
            : (x.Nguon === 'vai' ? 'ảnh cây vải (gợi ý)' : 'chưa có ảnh'))
          + (x.CoDongVai ? ' · trùng dòng vải' : '') + '</td>'
          + '<td>' + (coBangMauVai === false
            ? '<span style="color:#b06000;font-size:11.5px;" title="Chạy database\\migration_v946.sql trên máy chủ">chưa có bảng — chạy migration_v946</span>'
            : (dsVai.length ? oVaiHtml(x) : oTrongHtml())) + '</td>'
          + '<td style="text-align:center;">'
          + '<button type="button" class="btn small secondary tm-bo" data-ms="' + x.MauSacID + '" title="Gỡ màu khỏi lệnh">✕</button>'
          + '</td></tr>').join('')
          : '<tr><td colspan="6" class="empty-hint">Lệnh chưa có màu nào — gõ tên màu rồi bấm ＋ Thêm màu, '
            + 'hoặc bấm <b>⤓ Chép màu từ vải của lệnh xuống</b>.</td></tr>')
        + '</tbody></table>';
      oDs.querySelectorAll('.tm-bo').forEach(b => b.addEventListener('click', () => boMau(b.dataset.ms)));
      oDs.querySelectorAll('.tm-vai-tick').forEach(c => c.addEventListener('change', () => {
        const x = ds.find(y => Number(y.MauSacID) === Number(c.dataset.ms)) || {};
        const id = Number(c.dataset.vai), da = vaiDaNoi(x);
        noiVai(c.dataset.ms, c.checked ? da.concat(da.includes(id) ? [] : [id]) : da.filter(v => v !== id), c);
      }));
    };
    /* v11.77/v11.78: ghi CẢ BỘ màu vải của một màu qua PUT …/mau/:ms/mau-vai { mauVaiIds } (rỗng = bỏ nối hết). Máy chủ gác: bảng chưa có /
       màu vải không thuộc lệnh / màu vải đã thuộc màu khác. */
    const noiVai = async (msId, dsVaiMoi, nut) => {
      if (nut) nut.disabled = true;
      try {
        const kq = (await apiPut(API + '/ttsp/' + donHangID + '/mau/' + msId + '/mau-vai', { mauVaiIds: dsVaiMoi })).data || {};
        ds = kq.mau || ds;
        const x = ds.find(y => Number(y.MauSacID) === Number(msId)) || {};
        const ten = (kq.mauVaiIds || dsVaiMoi || []).map(id => timVai(id).TenMau);
        toast((x.TenMau || 'Màu') + (ten.length ? ' ↔ màu vải ' + ten.join(' + ') : ': đã bỏ nối màu vải') + '. Phiếu nhập kho đối chiếu Kho nhập theo nhóm này.', 'success', 5000);
      } catch (e) { toast(e.message, 'error', 9000); }
      ve();
    };

    /* 🔴 v10.55 — CHƯA CHẠY MIGRATION thì KHOÁ ô thêm màu và nói rõ phải chạy file nào. Nguyen gặp
       thật 4/12: bấm Thêm màu khi chưa chạy v924 thì nhận nguyên câu "Cannot insert the value NULL
       into column 'LinkAnh'" — người dùng cuối không có cách nào đoán ra phải làm gì. */
    const khoaVi = (lyDo) => {
      oTen.disabled = true; m.querySelector('#tmThem').disabled = true;
      const bChep = m.querySelector('#tmChep'); if (bChep) bChep.disabled = true;   // v10.75
      const bXoa = m.querySelector('#tmXoaHet'); if (bXoa) bXoa.disabled = true;    // v10.78
      oTen.placeholder = 'Chưa dùng được';
      oDs.insertAdjacentHTML('beforebegin',
        '<div style="color:#c0392b;font-size:13px;background:#fdecea;border:1px solid #f5c6c0;border-radius:6px;padding:8px 10px;margin-bottom:8px;">⚠️ ' + lyDo + '</div>');
    };
    const nap = async () => {
      try {
        const d = (await apiGet(API + '/ttsp/' + donHangID + '/mau')).data || {};
        ds = d.mau || [];
        dsVai = d.mauVai || []; coCotMauVai = d.coCotMauVai === undefined ? null : !!d.coCotMauVai;   // v11.77
        coBangMauVai = d.coBangMauVai === undefined ? null : !!d.coBangMauVai;   // v11.78: máy chủ cũ (không có cờ) ⇒ null ⇒ vẫn vẽ ô
        nguonVai = d.mauVaiNguon || null;   // v11.79
        if (d.coBang === false) {
          oDs.innerHTML = '<div class="empty-hint" style="color:#c0392b;text-align:left;">Chưa chạy <b>database\\migration_v918.sql</b> — chưa khai màu được.</div>';
          khoaVi('Chưa chạy <b>database\\migration_v918.sql</b> (bảng DonHangAnhMau).');
          return;
        }
        ve();
        if (d.coNull === false) {
          khoaVi('Chưa chạy <b>database\\migration_v924.sql</b> trên máy chủ — chưa khai được màu khi chưa có ảnh.<br>'
            + 'Chạy: <code>sqlcmd -S . -E -d QLNoiBo -i database\\migration_v924.sql</code> rồi <b>Ctrl+F5</b>.<br>'
            + 'Danh sách màu bên dưới vẫn xem được; tạm thời khai màu bằng cách tải ảnh ở màn <b>Ghi sản lượng</b>.');
        }
      } catch (e) { oDs.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>'; }
    };

    const them = async () => {
      const ten = String(oTen.value || '').trim();
      if (!ten) { oTen.focus(); return; }
      try {
        const kq = (await apiPost(API + '/ttsp/' + donHangID + '/mau', { tenMau: ten })).data || {};
        ds = kq.mau || ds;
        oTen.value = ''; oTen.focus();
        toast(kq.daCo ? ('Màu "' + ten + '" đã có sẵn trong lệnh.') : ('Đã thêm màu "' + ten + '".'), kq.daCo ? 'info' : 'success');
        ve();
      } catch (e) { toast(e.message, 'error', 8000); }
    };
    const boMau = async (msId) => {
      const x = ds.find(y => Number(y.MauSacID) === Number(msId)) || {};
      if (!confirm('Gỡ màu "' + (x.TenMau || '') + '" khỏi lệnh này?\n\nChỉ gỡ khỏi DANH SÁCH MÀU CỦA LỆNH — không xoá màu khỏi danh mục, không đụng số sản lượng đã ghi.')) return;
      try {
        const kq = (await apiDelete(API + '/ttsp/' + donHangID + '/mau/' + msId)).data || {};
        ds = kq.mau || ds;
        toast(kq.nhan || 'Đã gỡ màu.', kq.conODongVai ? 'info' : 'success', kq.conODongVai ? 8000 : 3000);
        ve();
      } catch (e) { toast(e.message, 'error', 8000); }
    };

    /* 🔴 v10.75 — chép màu từ dòng vải xuống, MỘT LƯỢT, do người dùng bấm.
       Chỉ THÊM, không xoá/không sửa màu đang có; tên trùng thì bỏ qua (themMauChoLenh tự lo). */
    const chep = async () => {
      const b = m.querySelector('#tmChep');
      if (!confirm('Chép tên màu của các dòng vải "Chính" trong form Ra lệnh SX xuống danh sách màu của lệnh?\n\n'
        + '• Chỉ THÊM màu còn thiếu, không xoá/sửa màu đang có.\n'
        + '• Không đụng gì vào dòng vải.\n'
        + '• Tên cây vải có thể khác tên màu thành phẩm — chép xong nhớ sửa lại cho đúng.')) return;
      b.disabled = true;
      try {
        const kq = (await apiPost(API + '/ttsp/' + donHangID + '/mau/chep-tu-vai', {})).data || {};
        ds = kq.mau || ds;
        ve();
        toast(!kq.soVai ? 'Lệnh này không có dòng vải "Chính" nào có màu — không chép được gì.'
          : ('Đã chép: thêm ' + (kq.them || 0) + ' màu, ' + (kq.daCo || 0) + ' màu đã có sẵn (trên ' + kq.soVai + ' màu vải).'),
          kq.them ? 'success' : 'info', 6000);
      } catch (e) { toast(e.message, 'error', 8000); }
      b.disabled = false;
    };

    /* 🔴 v10.78 — gỡ HẾT màu của lệnh, dùng LẠI đúng route xoá từng màu (DELETE .../mau/:id) nên mọi
       luật gác giữ nguyên; không viết route xoá hàng loạt thứ hai (CLAUDE.md §0.2).
       Chạy tuần tự để nếu đứt giữa chừng thì biết đã xoá tới đâu. */
    const xoaHet = async () => {
      const b = m.querySelector('#tmXoaHet');
      if (!ds.length) { toast('Lệnh này chưa có màu nào.', 'info'); return; }
      if (!confirm('Gỡ HẾT ' + ds.length + ' màu khỏi lệnh này?\n\n'
        + '• Chỉ gỡ khỏi DANH SÁCH MÀU CỦA LỆNH — không xoá màu khỏi danh mục.\n'
        + '• KHÔNG đụng dòng vải ở Ra lệnh SX, KHÔNG đụng số sản lượng đã ghi.\n'
        + '• Ảnh đã tải theo màu sẽ mất khỏi lệnh.\n\n'
        + 'Dùng khi lệnh cũ còn sót tên cây vải; gỡ xong gõ lại tay.')) return;
      b.disabled = true;
      let xoa = 0;
      try {
        for (const x of ds.slice()) {
          const kq = (await apiDelete(API + '/ttsp/' + donHangID + '/mau/' + x.MauSacID)).data || {};
          ds = kq.mau || ds; xoa++;
        }
        ve();
        toast('Đã gỡ ' + xoa + ' màu. Gõ lại bằng ＋ Thêm màu.', 'success', 6000);
      } catch (e) { ve(); toast('Gỡ được ' + xoa + ' màu rồi dừng: ' + e.message, 'error', 9000); }
      b.disabled = false;
    };

    m.querySelector('#tmThem').addEventListener('click', them);
    m.querySelector('#tmChep').addEventListener('click', chep);
    m.querySelector('#tmXoaHet').addEventListener('click', xoaHet);
    oTen.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); them(); } });
    m.querySelector('#tmDong').addEventListener('click', () => closeModal());
    nap();
  }

  async function luuTTSP(tr) {
    if (!tr) return;
    const id = tr.dataset.id;
    const than = {};
    tr.querySelectorAll('.tt-o').forEach(o => { if (!o.disabled) than[o.dataset.f] = o.value; });
    if (than.maSanPham !== undefined) than.maSanPham = String(than.maSanPham || '').trim().toUpperCase();
    try {
      const kq = (await apiPut(API + '/ttsp/' + id, than)).data || {};
      toast('Đã lưu thông tin sản phẩm của lệnh.', 'success');
      if (kq.canhBao) toast(kq.canhBao, 'error', 9000);
      const d = ttspDS.find(x => Number(x.DonHangID) === Number(id));
      if (d) {
        d.MaSanPham = than.maSanPham || ''; d.TenSanPhamTem = than.tenSanPhamTem || '';
        d.TenHoaDonSP = than.tenHoaDon || ''; d.ThanhPhanVai = than.thanhPhan || '';
        d.GiaBanLe = String(than.giaBanLe || '').trim() === '' ? null : Number(than.giaBanLe);
      }
    } catch (e) { toast(e.message, 'error', 9000); }
  }

  /* ================================================================================================
     4. TRINH THIET KE KEO THA
     ============================================================================================== */
  const DL_MAU_THU = {
    MaSP: 'BC27CT012', TenSP: 'Bộ cộc tay bé gái mèo nơ Sweet size 2-7', TenHoaDon: 'Bộ cộc tay bé gái',
    TenMau: 'Phấn đậm', MaVach: '8936241693263', GiaBan: 163000,
    ThanhPhan: '95% cotton, 5% spandex', NamSX: '2026', MaLenh: 'DH2612001', Size: '3',
    SttMau: '1', MaVachMau: '8936241693263/1'          // v10.51
  };

  /* ------------------------------------------------------------------------------------------
     v10.50 — HOÀN TÁC (Nguyen 3/12: *"thêm nút undo trong thiết kế mẫu tem để trở lùi lại lệnh
     vừa làm"*). Ghi NHỚ TRƯỚC KHI SỬA, không ghi sau: ảnh chụp sau khi sửa thì hoàn tác chỉ lùi
     được về chính nó.
     🔴 Một THAO TÁC KÉO = MỘT bước, không phải mỗi lần nhích chuột một bước — nên `ghiNho()` của
     kéo/co dãn gọi ở lần `pointermove` ĐẦU TIÊN (xem `gan` và `batDauCoDan`), và bấm chọn khối mà
     không kéo thì không đẻ ra bước rỗng nào.
     ------------------------------------------------------------------------------------------ */
  function ghiNho() {
    if (!mauSua) return;
    let s;
    try { s = JSON.stringify(mauSua); } catch (e) { return; }
    if (lichSu.length && lichSu[lichSu.length - 1] === s) return;   // không có gì đổi
    lichSu.push(s);
    if (lichSu.length > LICH_SU_TOI_DA) lichSu.shift();
    capNhatNutHoanTac();
  }
  function xoaLichSu() { lichSu = []; capNhatNutHoanTac(); }
  function capNhatNutHoanTac() {
    const b = document.getElementById('tnHoanTac');
    if (!b) return;
    b.disabled = !lichSu.length;
    b.textContent = lichSu.length ? ('↶ Hoàn tác (' + lichSu.length + ')') : '↶ Hoàn tác';
  }
  function hoanTac() {
    if (!lichSu.length) { toast('Không còn bước nào để hoàn tác.', 'info'); return; }
    let m;
    try { m = JSON.parse(lichSu.pop()); } catch (e) { xoaLichSu(); return; }
    mauSua = m;
    donChon();
    veThietKe();
    toast(lichSu.length ? ('Đã lùi một bước — còn ' + lichSu.length + ' bước.') : 'Đã lùi về bước đầu.', 'success', 2200);
  }
  /* Ctrl+Z: gắn MỘT lần ở cấp tài liệu, tự im khi không ở trình thiết kế (dò nút `tnHoanTac`), và
     KHÔNG cướp Ctrl+Z khi con trỏ đang ở trong ô nhập — ở đó người dùng muốn hoàn tác CHỮ, việc
     của trình duyệt. */
  function ganPhimTat() {
    if (daGanPhimTat) return;
    daGanPhimTat = true;
    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || String(e.key).toLowerCase() !== 'z') return;
      if (!document.getElementById('tnHoanTac')) return;
      const t = e.target || {};
      const tn = String(t.tagName || '').toLowerCase();
      if (tn === 'input' || tn === 'textarea' || tn === 'select' || t.isContentEditable) return;
      e.preventDefault();
      hoanTac();
    });
  }

  /* Tên mẫu là UNIQUE trong CSDL (UQ_LabelTemplates_Ten). Tên tự đặt của phần mềm ("Mẫu mới",
     "(bản sao)") mà đụng tên cũ thì lần Lưu sẽ hỏng — nên tự thêm (2), (3)... ngay lúc đặt. */
  function tenChuaDung(goc) {
    const sach = (s) => String(s || '').trim().toLowerCase();
    const dung = new Set(dsMau.map(m => sach(m.TenMau)));
    let ten = String(goc || 'Mẫu tem').trim() || 'Mẫu tem';
    if (!dung.has(sach(ten))) return ten.slice(0, 150);
    for (let i = 2; i < 999; i++) {
      const t = ten + ' (' + i + ')';
      if (!dung.has(sach(t))) return t.slice(0, 150);
    }
    return (ten + ' ' + Date.now().toString().slice(-5)).slice(0, 150);
  }

  function veThietKe() {
    const b = document.getElementById('tnBody');
    if (!mauSua) mauSua = JSON.parse(JSON.stringify(dsMau[0] || { TenMau: 'Mẫu mới', RongMm: 70, CaoMm: 50, SoTemMotHang: 1, SoHangMotTrang: 1, HuongTrang: 'doc', LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 0, GapDocMm: 0, BoGocMm: 0, VienTem: 1, KieuCuon: 'khe', khoi: [] }));
    /* Mẫu CHƯA LƯU (mẫu mới / vừa nhân bản) chưa có trong danh sách — không thêm một dòng riêng
       thì ô chọn hiện tên MẪU GỐC trong khi đang sửa bản sao, rất dễ lưu đè nhầm. */
    const chuaLuu = !mauSua.MauTemID;
    const chonMau = (chuaLuu ? '<option value="" selected>• ' + esc(mauSua.TenMau || 'Mẫu mới') + ' (chưa lưu)</option>' : '')
      + dsMau.map(m => '<option value="' + m.MauTemID + '"' + (m.MauTemID === mauSua.MauTemID ? ' selected' : '') + '>' + esc(m.TenMau) + '</option>').join('');
    b.innerHTML = '<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;">'
      + '<div style="flex:1;min-width:360px;">'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:8px;">'
      + '<div><label style="font-size:12px;color:#5f6368;">Mẫu</label><select id="tnDsMau" style="width:220px;">' + chonMau + '</select></div>'
      + '<button type="button" class="btn small secondary" id="tnMauMoi">＋ Mẫu mới</button>'
      + '<button type="button" class="btn small secondary" id="tnThemText">＋ Chữ</button>'
      + '<button type="button" class="btn small secondary" id="tnThemBarcode">＋ Mã vạch</button>'
      + '<button type="button" class="btn small secondary" id="tnThemHQ">＋ Dấu hợp quy</button>'
      + '<button type="button" class="btn small secondary" id="tnThemKhung">＋ Khung</button>'
      + '<button type="button" class="btn small secondary" id="tnThemAnh">＋ Ảnh</button>'
      + '<button type="button" class="btn small secondary" id="tnNhanBan" title="Tạo một mẫu MỚI y hệt mẫu đang mở — sửa rồi lưu, mẫu gốc không đổi">⧉ Nhân bản mẫu</button>'
      + '<button type="button" class="btn small secondary" id="tnHoanTac" title="Lùi lại thao tác vừa làm (Ctrl+Z). Đổi sang mẫu khác, tạo mẫu mới, nhân bản hoặc lưu xong thì bắt đầu đếm lại từ đầu.">↶ Hoàn tác</button>'
      + '<button type="button" class="btn small" id="tnLuuMau">💾 Lưu mẫu</button>'
      + '</div>'
      + '<div style="font-size:12px;color:#5f6368;margin-bottom:4px;">Phóng to '
      + '<input type="range" id="tnTyLe" min="2" max="8" step="1" value="' + tyLe + '" style="vertical-align:middle;width:120px;">'
      + ' — bấm vào khối để chọn, kéo giữa khối để đổi chỗ, kéo <b>8 ô vuông xanh</b> ở mép để co dãn. '
      + 'Giữ <b>Ctrl</b> + bấm để chọn <b>nhiều khối</b> (kéo/co dãn cả nhóm). Bấm chỗ trống để bỏ chọn. Ctrl+Z để lùi lại.</div>'
      + '<div id="tnCanvasBoc" style="overflow:auto;padding:12px;background:#eef1f5;border-radius:8px;"></div>'
      + '</div>'
      + '<div style="width:320px;min-width:300px;"><div id="tnTTTem"></div><div id="tnTTKhoi"></div></div>'
      + '</div>';
    document.getElementById('tnDsMau').addEventListener('change', (e) => {
      const m = dsMau.find(x => x.MauTemID === Number(e.target.value));
      if (m) { mauSua = JSON.parse(JSON.stringify(m)); dsChon = []; xoaLichSu(); veThietKe(); }
    });
    document.getElementById('tnTyLe').addEventListener('input', (e) => { tyLe = Number(e.target.value) || 4; veCanvas(); });
    document.getElementById('tnMauMoi').addEventListener('click', () => {
      mauSua = { TenMau: tenChuaDung('Mẫu mới'), RongMm: 70, CaoMm: 50, SoTemMotHang: 1, SoHangMotTrang: 1, HuongTrang: 'doc', LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 0, GapDocMm: 0, BoGocMm: 3, VienTem: 1, KieuCuon: 'khe', khoi: [] };
      dsChon = []; xoaLichSu(); veThietKe();
    });
    document.getElementById('tnThemText').addEventListener('click', () => themKhoi('text'));
    document.getElementById('tnThemBarcode').addEventListener('click', () => themKhoi('barcode'));
    document.getElementById('tnThemHQ').addEventListener('click', () => themKhoi('hopquy'));
    document.getElementById('tnThemKhung').addEventListener('click', () => themKhoi('khung'));
    document.getElementById('tnThemAnh').addEventListener('click', () => themKhoi('anh'));
    /* v10.48 — "Copy mẫu tem": bỏ MauTemID để lần Lưu sau là THÊM MỚI, đổi tên cho khỏi đụng
       UQ_LabelTemplates_Ten. Mẫu gốc nguyên vẹn vì chưa Lưu gì lên nó. */
    document.getElementById('tnNhanBan').addEventListener('click', () => {
      mauSua = JSON.parse(JSON.stringify(mauSua));
      mauSua.MauTemID = null; mauSua.LaMacDinh = 0;
      mauSua.TenMau = tenChuaDung((mauSua.TenMau || 'Mẫu') + ' (bản sao)');
      /* 🔴 XOÁ ngăn xếp hoàn tác: các bước cũ là của MẪU GỐC (còn nguyên MauTemID của nó) — lùi về
         một bước cũ rồi bấm Lưu là ghi đè thẳng lên mẫu gốc, đúng thứ "Nhân bản" sinh ra để tránh. */
      xoaLichSu();
      toast('Đã nhân bản — sửa xong bấm 💾 Lưu mẫu để tạo mẫu mới.', 'success', 5000);
      veThietKe();
    });
    document.getElementById('tnHoanTac').addEventListener('click', hoanTac);
    document.getElementById('tnLuuMau').addEventListener('click', luuMau);
    ganPhimTat();
    veCanvas(); veThuocTinh(); capNhatNutHoanTac();
  }

  function themKhoi(loai) {
    ghiNho();
    const id = 'k' + Date.now().toString(36).slice(-5);
    const k = { id, loai, x: 2, y: 2, rong: loai === 'barcode' ? 38 : 30, cao: loai === 'barcode' ? 13 : 6, cuChuPt: 10, dam: 1, can: 'trai', nguon: '', chuTinh: loai === 'text' ? 'Chữ mới' : '', macDinh: '' };
    if (loai === 'barcode') k.nguon = 'MaVach';
    if (loai === 'hopquy') { k.rong = 21; k.cao = 13.5; k.quyChuan = 'QCVN 01:2017/BCT'; k.src = ''; }
    if (loai === 'anh') { k.rong = 20; k.cao = 14; k.src = ''; }
    mauSua.khoi.push(k); dsChon = [id];
    veCanvas(); veThuocTinhKhoi();
  }

  function veCanvas() {
    const boc = document.getElementById('tnCanvasBoc');
    if (!boc) return;
    donChon();
    boc.innerHTML = veTemHtml(mauSua, DL_MAU_THU, { px: PX_MM * tyLe / 2, chon: dsChon, keoTha: true });
    const tem = boc.querySelector('.tn-tem');
    if (!tem) return;
    tem.style.boxShadow = '0 2px 10px rgba(0,0,0,.18)';
    tem.querySelectorAll('[data-khoi]').forEach(el => gan(el, tem));
    /* Bấm vào chỗ trống của tem = bỏ chọn hết. */
    tem.addEventListener('pointerdown', (e) => {
      if (e.target !== tem || !dsChon.length) return;
      dsChon = []; veCanvas(); veThuocTinhKhoi();
    });
    ganMocCoDan(tem);
  }

  function bamLuoi(v) { return Math.round(so(v) / BUOC_MM) * BUOC_MM; }
  function lam1(v) { return Math.round(so(v) * 10) / 10; }          // làm tròn 0,1mm cho toạ độ dẫn xuất
  function ep(v, nho, lon) { return Math.max(nho, Math.min(lon, so(v))); }

  /* ------------------------------------------------------------------------------------------
     v10.53 — CỠ CHỮ TỰ VỪA KHUNG (Nguyen 3/12: *"khi kéo co dãn ô thì cỡ chữ (pt) cũng thay đổi
     để VỪA VỚI kích thước ô"*).

     v10.51 mới nhân cỡ chữ theo tỷ lệ CHIỀU CAO — kéo khung rộng ra thì chữ giữ nguyên, chữ đang
     bị cắt vẫn cứ bị cắt. Nay ĐO THẬT: tìm cỡ chữ lớn nhất mà nội dung còn nằm gọn trong khung,
     tính cả bề rộng (chữ xuống dòng) lẫn chiều cao.

     Cách đo: đặt thử một cỡ, đọc `scrollWidth`/`scrollHeight` của <span> bên trong, nhân hệ số
     `min(rộng/đo-rộng, cao/đo-cao)`, lặp tối đa 4 vòng. Chữ co dãn gần như tuyến tính theo cỡ nên
     2–3 vòng là hội tụ; chặn ở 4 vòng để kéo không giật (mỗi vòng là một lần trình duyệt tính lại
     bố cục, mà `pointermove` bắn ~60 lần/giây).

     🔴 ĐO TRÊN CANVAS LÀ HỢP LỆ dù canvas đang phóng to ×2–×8: cả cỡ chữ lẫn kích thước khung đều
     nhân cùng một hệ số `px/PX_MM`, nên tỷ lệ chữ/khung y hệt bản in.
     ⚠️ GIỚI HẠN: vừa với CHỮ MẪU đang hiện trên canvas (DL_MAU_THU). Tem thật có tên sản phẩm dài
     hơn thì vẫn có thể tràn — xem trước trước khi in cả lô.
     ------------------------------------------------------------------------------------------ */
  const CHU_NHO_NHAT = 3, CHU_TO_NHAT = 72;
  function coChuVuaKhung(el, k, px) {
    const goc = so(k.cuChuPt) || 9;
    if (!el || k.loai !== 'text') return goc;
    const span = el.querySelector('span');
    /* Khối chưa có chữ (nguồn dữ liệu đang trống) thì đo ra 0 ⇒ hệ số vô cực ⇒ chữ nhảy lên 72pt.
       Không đo, giữ nguyên cỡ đang có. */
    if (!span || !String(span.textContent || '').trim()) return goc;
    const W = so(k.rong) * px, H = so(k.cao) * px;
    if (!(W > 2 && H > 2)) return goc;
    const cu = el.style.fontSize;
    let pt = goc;
    for (let i = 0; i < 4; i++) {
      el.style.fontSize = (pt * (px / PX_MM)) + 'pt';
      const sw = span.scrollWidth || span.offsetWidth || 0;
      const sh = span.scrollHeight || span.offsetHeight || 0;
      if (!(sw > 0) || !(sh > 0)) break;
      const f = Math.min(W / sw, H / sh);
      if (!isFinite(f) || !(f > 0)) break;
      if (Math.abs(f - 1) < 0.02) break;                 // đã vừa, thôi
      pt = ep(pt * f, CHU_NHO_NHAT, CHU_TO_NHAT);
    }
    el.style.fontSize = cu;                              // trả lại, nơi gọi tự đặt cỡ chốt
    return Math.round(ep(pt, CHU_NHO_NHAT, CHU_TO_NHAT) * 2) / 2;
  }

  /* Ô "Cỡ chữ (pt)" ở bảng thuộc tính đổi theo NGAY trong lúc kéo — Nguyen yêu cầu thấy số đổi,
     không phải đợi buông tay mới biết. Chỉ sửa ĐÚNG ô đó, không vẽ lại cả bảng (vẽ lại giữa chừng
     là mất ô đang trỏ chuột). */
  function capNhatOCoChu(k) {
    if (!k || k.id !== idChinh()) return;
    const o = document.getElementById('kCuChu');
    if (o && document.activeElement !== o) o.value = so(k.cuChuPt);
  }

  /* Áp "tự vừa khung" cho các khối chữ đang chọn SAU khi canvas đã vẽ lại (dùng khi người dùng gõ
     thẳng số vào ô Rộng/Cao thay vì kéo — cùng một luật, không để hai đường cho ra hai kết quả). */
  function apVuaKhungSauKhiVe() {
    const boc = document.getElementById('tnCanvasBoc');
    const tem = boc && boc.querySelector('.tn-tem');
    if (!tem) return;
    const px = PX_MM * tyLe / 2;
    let doi = false;
    khoiDangChon().forEach(k => {
      if (k.loai !== 'text' || k.coChuTheoKhung === 0) return;
      const el = tem.querySelector('[data-khoi="' + k.id + '"]');
      const moi = coChuVuaKhung(el, k, px);
      if (moi !== so(k.cuChuPt)) { k.cuChuPt = moi; doi = true; }
    });
    if (doi) { veCanvas(); veThuocTinhKhoi(); }
  }

  /* ------------------------------------------------------------------------------------------
     v10.51 — CHỌN NHIỀU KHỐI (Nguyen 3/12: *"giữ Ctrl khi chọn nhiều khối để kéo dãn đồng thời"*).
     `dsChon` giữ id các khối đang chọn, PHẦN TỬ CUỐI là "khối chính" — khối mà bảng thuộc tính bên
     phải đang sửa. Giữ Ctrl (hoặc Shift / ⌘) rồi bấm để thêm/bớt một khối.
     ------------------------------------------------------------------------------------------ */
  function idChinh() { return dsChon.length ? dsChon[dsChon.length - 1] : null; }
  function dangChon(id) { return dsChon.indexOf(id) >= 0; }
  function khoiDangChon() { return (mauSua.khoi || []).filter(k => dangChon(k.id)); }
  /* Khối bị xoá / hoàn tác về trạng thái chưa có khối đó ⇒ id mồ côi phải rụng khỏi danh sách chọn. */
  function donChon() { dsChon = dsChon.filter(id => (mauSua.khoi || []).some(k => k.id === id)); }

  /* Khung bao quanh TẤT CẢ khối đang chọn (mm). Một khối thì khung = chính khối đó, nên mọi phép
     kéo co dãn dưới đây chỉ có MỘT đường mã cho cả hai trường hợp. */
  function khungChon() {
    const ds = khoiDangChon();
    if (!ds.length) return null;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    ds.forEach(k => {
      x1 = Math.min(x1, so(k.x)); y1 = Math.min(y1, so(k.y));
      x2 = Math.max(x2, so(k.x) + so(k.rong)); y2 = Math.max(y2, so(k.y) + so(k.cao));
    });
    return { x: x1, y: y1, rong: x2 - x1, cao: y2 - y1 };
  }

  /* ------------------------------------------------------------------------------------------
     v10.50 — TÁM MÓC CO DÃN trên khối ĐANG CHỌN (Nguyen 3/12: *"các khối có thể kéo co dãn kích
     thước khi click vào khối đó"*).

     🔴 Móc dựng Ở ĐÂY, KHÔNG nằm trong `veTemHtml`. `veTemHtml` là MỘT hàm dựng tem dùng chung
     cho cả xem trước lẫn BẢN IN (luật số 1 của file này) — thêm móc vào đó là tem in ra giấy có
     tám ô vuông xanh ở mép.
     🔴 Móc nằm BÊN TRONG khối (khối có overflow:hidden, để ra ngoài mép là bị cắt mất, kéo không
     được). Khối nhỏ hơn con móc thì dồn hết về góc trên-trái, vẫn kéo to ra được.
     ------------------------------------------------------------------------------------------ */
  const MOC = [
    { m: 'nw', l: 0,   t: 0,   con: 'nwse-resize' }, { m: 'n', l: 0.5, t: 0,   con: 'ns-resize' },
    { m: 'ne', l: 1,   t: 0,   con: 'nesw-resize' }, { m: 'e', l: 1,   t: 0.5, con: 'ew-resize' },
    { m: 'se', l: 1,   t: 1,   con: 'nwse-resize' }, { m: 's', l: 0.5, t: 1,   con: 'ns-resize' },
    { m: 'sw', l: 0,   t: 1,   con: 'nesw-resize' }, { m: 'w', l: 0,   t: 0.5, con: 'ew-resize' }
  ];
  const MOC_PX = 11;

  /* 🔴 v10.51 — MÓC GẮN TRÊN MỘT KHUNG PHỦ (`data-khungchon`), KHÔNG gắn vào trong từng khối nữa.
     Lý do: chọn nhiều khối thì móc phải nằm trên khung BAO QUANH cả nhóm, không nằm trong một khối
     nào cả. Chọn một khối thì khung = chính khối đó ⇒ nhìn y hệt v10.50, mà chỉ còn MỘT đường mã.
     Khung phủ `pointer-events:none` để bấm xuyên qua xuống khối bên dưới; riêng 8 con móc bật lại
     `pointer-events:auto`. */
  function datKhungChon(tem, kc, px) {
    const kh = tem.querySelector('[data-khungchon]');
    if (!kh || !kc) return;
    kh.style.left = (kc.x * px) + 'px'; kh.style.top = (kc.y * px) + 'px';
    kh.style.width = (kc.rong * px) + 'px'; kh.style.height = (kc.cao * px) + 'px';
    const w = kc.rong * px, h = kc.cao * px;
    kh.querySelectorAll('[data-moc]').forEach(d => {
      const m = MOC.find(x => x.m === d.dataset.moc);
      if (!m) return;
      d.style.left = Math.max(0, m.l * (w - MOC_PX)) + 'px';
      d.style.top = Math.max(0, m.t * (h - MOC_PX)) + 'px';
    });
  }

  function ganMocCoDan(tem) {
    if (!tem) return;
    const cu = tem.querySelector('[data-khungchon]');
    if (cu) cu.remove();
    const kc = khungChon();
    if (!kc) return;
    const px = PX_MM * tyLe / 2;
    const kh = document.createElement('div');
    kh.setAttribute('data-khungchon', '1');
    kh.style.cssText = 'position:absolute;box-sizing:border-box;pointer-events:none;z-index:8;'
      + (dsChon.length > 1 ? 'outline:1px dashed #1a73e8;outline-offset:1px;' : '');
    MOC.forEach(m => {
      const d = document.createElement('div');
      d.dataset.moc = m.m;
      d.style.cssText = 'position:absolute;width:' + MOC_PX + 'px;height:' + MOC_PX + 'px;'
        + 'background:#fff;border:2px solid #1a73e8;border-radius:2px;box-sizing:border-box;'
        + 'cursor:' + m.con + ';pointer-events:auto;touch-action:none;';
      d.addEventListener('pointerdown', (e) => batDauCoDan(e, d, tem, m.m));
      kh.appendChild(d);
    });
    tem.appendChild(kh);
    datKhungChon(tem, kc, px);
  }

  /* Kéo co dãn: tính KHUNG BAO mới trước, rồi chiếu tỷ lệ của khung xuống từng khối trong nhóm.
     Nhờ vậy khoảng cách tương đối giữa các khối giữ nguyên — kéo 5 khối không làm chúng dính vào
     nhau hay tách ra. */
  function batDauCoDan(e, moc, tem, huong) {
    /* stopPropagation: KHÔNG để sự kiện nổi lên khối, nếu không thì vừa co dãn vừa kéo dịch chỗ. */
    e.preventDefault(); e.stopPropagation();
    const px = PX_MM * tyLe / 2;
    const x0 = e.clientX, y0 = e.clientY;
    const Wt = so(mauSua.RongMm), Ht = so(mauSua.CaoMm);
    const B = khungChon();
    if (!B) return;
    const ds = khoiDangChon();
    const els = ds.map(k => tem.querySelector('[data-khoi="' + k.id + '"]'));
    /* Chụp trạng thái gốc TRƯỚC khi đụng vào — vừa để tính tỷ lệ, vừa để ghi bước hoàn tác. */
    const goc = ds.map(k => ({ x: so(k.x), y: so(k.y), rong: so(k.rong), cao: so(k.cao), cuChuPt: so(k.cuChuPt) }));
    let daGhiNho = false;
    moc.setPointerCapture(e.pointerId);
    const di = (ev) => {
      if (!daGhiNho) {
        ds.forEach((k, i) => { k.x = goc[i].x; k.y = goc[i].y; k.rong = goc[i].rong; k.cao = goc[i].cao; k.cuChuPt = goc[i].cuChuPt; });
        ghiNho();
        daGhiNho = true;
      }
      const dx = (ev.clientX - x0) / px, dy = (ev.clientY - y0) / px;
      let x = B.x, y = B.y, w = B.rong, h = B.cao;
      if (huong.indexOf('e') >= 0) w = B.rong + dx;
      if (huong.indexOf('s') >= 0) h = B.cao + dy;
      /* Mép trái/trên: kéo vào trong thì X tăng và BỀ RỘNG giảm — chặn không cho mép trái vượt qua
         mép phải (lật ngược khung). */
      if (huong.indexOf('w') >= 0) { x = Math.min(B.x + dx, B.x + B.rong - TOI_THIEU_MM); w = B.x + B.rong - x; }
      if (huong.indexOf('n') >= 0) { y = Math.min(B.y + dy, B.y + B.cao - TOI_THIEU_MM); h = B.y + B.cao - y; }
      x = Math.max(0, bamLuoi(x)); y = Math.max(0, bamLuoi(y));
      w = Math.max(TOI_THIEU_MM, bamLuoi(w)); h = Math.max(TOI_THIEU_MM, bamLuoi(h));
      /* Không cho tràn ra ngoài khổ tem: kéo mép trái thì đẩy X lại, kéo mép phải thì cắt bề rộng. */
      if (x + w > Wt) { if (huong.indexOf('w') >= 0) x = Math.max(0, Wt - w); else w = Math.max(TOI_THIEU_MM, Wt - x); }
      if (y + h > Ht) { if (huong.indexOf('n') >= 0) y = Math.max(0, Ht - h); else h = Math.max(TOI_THIEU_MM, Ht - y); }
      const fx = B.rong > 0.01 ? (w / B.rong) : 1;
      const fy = B.cao > 0.01 ? (h / B.cao) : 1;
      ds.forEach((k, i) => {
        const g = goc[i];
        k.x = lam1(x + (g.x - B.x) * fx);
        k.y = lam1(y + (g.y - B.y) * fy);
        k.rong = Math.max(0.5, lam1(g.rong * fx));
        k.cao = Math.max(0.5, lam1(g.cao * fy));
        const el = els[i];
        if (!el) return;
        el.style.left = (so(k.x) * px) + 'px'; el.style.top = (so(k.y) * px) + 'px';
        el.style.width = (so(k.rong) * px) + 'px'; el.style.height = (so(k.cao) * px) + 'px';
        /* 🔴 v10.53 (Nguyen 3/12: *"cỡ chữ (pt) cũng thay đổi để VỪA VỚI kích thước ô"*) — ĐO THẬT
           cỡ chữ lớn nhất còn nằm gọn trong khung, không nhân theo tỷ lệ như v10.51 nữa.
           Phải đặt width/height cho `el` TRƯỚC rồi mới đo: hàm đo đọc kích thước thật trên DOM. */
        if (k.loai === 'text') {
          if (k.coChuTheoKhung !== 0) { k.cuChuPt = coChuVuaKhung(el, k, px); capNhatOCoChu(k); }
          el.style.fontSize = (so(k.cuChuPt) * (px / PX_MM)) + 'pt';
        }
      });
      /* 🔴 Sửa thẳng style, KHÔNG gọi veCanvas() giữa chừng: veCanvas vẽ lại innerHTML ⇒ con móc
         đang giữ con trỏ bị xoá khỏi DOM ⇒ mất pointer capture ⇒ kéo đứt đoạn. */
      datKhungChon(tem, { x: x, y: y, rong: w, cao: h }, px);
    };
    const het = () => {
      moc.removeEventListener('pointermove', di);
      moc.removeEventListener('pointerup', het);
      moc.removeEventListener('pointercancel', het);
      /* Vẽ lại CẢ canvas sau khi buông: mã vạch phải dựng lại SVG theo khổ mới, chữ phải dàn lại. */
      veCanvas(); veThuocTinhKhoi();
    };
    moc.addEventListener('pointermove', di);
    moc.addEventListener('pointerup', het);
    moc.addEventListener('pointercancel', het);
  }

  /* Keo tha: dung Pointer Events (chuot + cam ung cung mot duong), bam luoi 0,5mm.
     v10.51: kéo MỘT khối trong nhóm = kéo CẢ NHÓM đi cùng một đoạn. */
  function gan(el, tem) {
    el.addEventListener('pointerdown', (e) => {
      const t = e.target;
      if (t && t !== el && t.dataset && t.dataset.moc) return;   // bấm trúng móc co dãn
      e.preventDefault();
      const id = el.dataset.khoi;

      /* Ctrl / ⌘ / Shift + bấm = THÊM hoặc BỚT khối khỏi nhóm chọn. Nhịp này KHÔNG kéo gì cả nên
         vẽ lại cả canvas là an toàn (và cần, để viền xanh + khung bao cập nhật). */
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        const i = dsChon.indexOf(id);
        if (i >= 0) dsChon.splice(i, 1); else dsChon.push(id);
        veCanvas(); veThuocTinhKhoi();
        return;
      }
      /* 🔴 ĐỔI KHỐI ĐANG CHỌN BẰNG TAY, không gọi veCanvas(): veCanvas vẽ lại innerHTML ⇒ chính
         `el` này bị xoá ngay trong lúc nó đang nhận pointerdown ⇒ bắt được con trỏ rồi mà không
         còn phần tử nào để kéo. (Trước v10.50 không vẽ lại gì cả nên viền xanh đứng yên ở khối
         cũ — bấm khối khác mà nhìn không thấy nó được chọn.) */
      if (!dangChon(id)) {
        tem.querySelectorAll('[data-khoi]').forEach(x => { x.style.outline = ''; x.style.outlineOffset = ''; });
        dsChon = [id];
        el.style.outline = '2px solid #1a73e8'; el.style.outlineOffset = '-1px';
        ganMocCoDan(tem);
        veThuocTinhKhoi();
      } else if (idChinh() !== id) {
        /* Đã ở trong nhóm: đưa lên làm khối chính để bảng thuộc tính sửa đúng khối vừa bấm. */
        dsChon.splice(dsChon.indexOf(id), 1); dsChon.push(id);
        veThuocTinhKhoi();
      }

      const ds = khoiDangChon();
      if (!ds.length) return;
      const els = ds.map(k => tem.querySelector('[data-khoi="' + k.id + '"]'));
      const B = khungChon();
      const goc = ds.map(k => ({ x: so(k.x), y: so(k.y) }));
      const px = PX_MM * tyLe / 2;
      const Wt = so(mauSua.RongMm), Ht = so(mauSua.CaoMm);
      const x0 = e.clientX, y0 = e.clientY;
      let daGhiNho = false;
      el.setPointerCapture(e.pointerId);
      const di = (ev) => {
        if (!daGhiNho) {
          ds.forEach((k, i) => { k.x = goc[i].x; k.y = goc[i].y; });
          ghiNho();
          daGhiNho = true;
        }
        /* Chặn theo KHUNG BAO chứ không theo từng khối: cả nhóm dừng lại cùng lúc ở mép tem, không
           khối nào bị "dồn toa" lại gần khối khác. */
        let dx = bamLuoi((ev.clientX - x0) / px), dy = bamLuoi((ev.clientY - y0) / px);
        dx = Math.max(-B.x, Math.min(Wt - (B.x + B.rong), dx));
        dy = Math.max(-B.y, Math.min(Ht - (B.y + B.cao), dy));
        ds.forEach((k, i) => {
          k.x = lam1(goc[i].x + dx); k.y = lam1(goc[i].y + dy);
          if (els[i]) { els[i].style.left = (so(k.x) * px) + 'px'; els[i].style.top = (so(k.y) * px) + 'px'; }
        });
        datKhungChon(tem, { x: B.x + dx, y: B.y + dy, rong: B.rong, cao: B.cao }, px);
      };
      const het = () => {
        el.removeEventListener('pointermove', di);
        el.removeEventListener('pointerup', het);
        el.removeEventListener('pointercancel', het);
        veThuocTinhKhoi();
      };
      el.addEventListener('pointermove', di);
      el.addEventListener('pointerup', het);
      el.addEventListener('pointercancel', het);
    });
  }

  const oSoHtml = (nhan, id, gt, buoc) => '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
    + '<label style="width:92px;font-size:12px;color:#5f6368;">' + nhan + '</label>'
    + '<input type="number" step="' + (buoc || 0.5) + '" id="' + id + '" value="' + (gt == null ? '' : gt) + '" style="width:100px;"></div>';
  const oChuHtml = (nhan, id, gt) => '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
    + '<label style="width:92px;font-size:12px;color:#5f6368;">' + nhan + '</label>'
    + '<input id="' + id + '" value="' + esc(gt || '') + '" style="flex:1;"></div>';
  const ganDoi = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('change', fn); };

  function veThuocTinh() { veThuocTinhTem(); veThuocTinhKhoi(); }

  /* 🔴 v10.50 — TÁCH LÀM HAI KHUNG. Trước đây "Khổ tem" và "Khối" nằm chung một `innerHTML`, mà
     mỗi lần kéo khối hay đổi một thuộc tính là vẽ lại CẢ hai ⇒ đang gõ dở TÊN MẪU thì chữ bay
     mất giữa chừng (đúng chuyện Nguyen gặp: *"tên mẫu đặt tên tự do"*). Nay khung Khổ tem chỉ vẽ
     lại khi mở trình thiết kế, khung Khối vẽ lại bao nhiêu lần cũng không đụng tới nó. */
  function veThuocTinhTem() {
    const o = document.getElementById('tnTTTem');
    if (!o) return;
    o.innerHTML = '<fieldset style="border:1px solid #e0e3e7;border-radius:8px;padding:10px;margin-bottom:10px;">'
      + '<legend style="font-weight:600;color:#1a73e8;">Khổ tem</legend>'
      + oChuHtml('Tên mẫu', 'tnTen', mauSua.TenMau)
      + '<div style="font-size:11.5px;color:#5f6368;margin:-2px 0 6px 98px;">Đặt tên tuỳ ý — chỉ cần khác tên các mẫu đã có.</div>'
      + oSoHtml('Rộng (mm)', 'tnRong', mauSua.RongMm) + oSoHtml('Cao (mm)', 'tnCao', mauSua.CaoMm)
      + oSoHtml('Bo góc (mm)', 'tnBoGoc', mauSua.BoGocMm)
      + oSoHtml('Tem / hàng', 'tnSoTem', mauSua.SoTemMotHang, 1)
      + oSoHtml('Hàng / trang', 'tnSoHang', mauSua.SoHangMotTrang || 1, 1)
      /* v11.33: ba số của cuộn tem nhiều cột — trước đây có trong CSDL mà không có ô để khai. */
      + oSoHtml('K.cách ngang (mm)', 'tnGapNgang', mauSua.GapNgangMm)
      + oSoHtml('K.cách dọc (mm)', 'tnGapDoc', mauSua.GapDocMm)
      + oSoHtml('Lề trái (mm)', 'tnLeTrai', mauSua.LeTraiMm)
      + oSoHtml('Lề trên (mm)', 'tnLeTren', mauSua.LeTrenMm)
      /* v11.37: hướng trang in — chép y hộp Page Setup của BarTender (Portrait / Landscape / Landscape 180). */
      + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;"><label style="width:92px;font-size:12px;color:#5f6368;">Hướng trang in</label>'
      + '<select id="tnHuong"><option value="doc"' + (mauSua.HuongTrang === 'ngang' || mauSua.HuongTrang === 'ngang180' ? '' : ' selected') + '>Dọc (Portrait)</option>'
      + '<option value="ngang"' + (mauSua.HuongTrang === 'ngang' ? ' selected' : '') + '>Ngang (Landscape)</option>'
      + '<option value="ngang180"' + (mauSua.HuongTrang === 'ngang180' ? ' selected' : '') + '>Ngang 180 (Landscape 180)</option></select></div>'
      /* v11.67 (Nguyen 30/12: "không có khe"): máy in canh đầu tem bằng gì — quyết định lệnh GAP/BLINE (TSPL) hay ^MN (ZPL). */
      + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;"><label style="width:92px;font-size:12px;color:#5f6368;">Cuộn tem</label>'
      + '<select id="tnKieuCuon"><option value="khe"' + (mauSua.KieuCuon === 'lien' || mauSua.KieuCuon === 'vach' ? '' : ' selected') + '>Có khe giữa các tem (máy dò khe)</option>'
      + '<option value="lien"' + (mauSua.KieuCuon === 'lien' ? ' selected' : '') + '>Không khe — tem liền (máy kéo đúng Cao mỗi tem)</option>'
      + '<option value="vach"' + (mauSua.KieuCuon === 'vach' ? ' selected' : '') + '>Vạch đen mặt sau liner (máy dò vạch)</option></select></div>'
      + '<div id="tnKhoTrang" style="font-size:11.5px;color:#1a73e8;margin:-2px 0 6px 98px;"></div>'
      + '<div id="tnXemHuong" style="margin:0 0 6px 98px;"></div>'
      + '<label style="font-size:12px;"><input type="checkbox" id="tnVien"' + (mauSua.VienTem ? ' checked' : '') + '> Vẽ viền ngoài</label>'
      + '</fieldset>';
    /* Tên mẫu nhận TỪNG PHÍM vào `mauSua` (gõ xong bấm thẳng 💾 Lưu cũng không mất chữ), nhưng chỉ
       ghi MỘT bước hoàn tác cho cả lần sửa — mỗi phím một bước thì nút Hoàn tác thành vô dụng. */
    const oTen = document.getElementById('tnTen');
    let tenTruoc = null;
    oTen.addEventListener('focus', () => { tenTruoc = mauSua.TenMau; });
    oTen.addEventListener('input', (e) => { mauSua.TenMau = e.target.value; });
    oTen.addEventListener('change', () => {
      if (tenTruoc != null && tenTruoc !== mauSua.TenMau) {
        const moi = mauSua.TenMau; mauSua.TenMau = tenTruoc; ghiNho(); mauSua.TenMau = moi;
      }
      tenTruoc = mauSua.TenMau;
    });
    const nho = (fn) => (e) => { ghiNho(); fn(e); };    // chụp TRƯỚC khi fn ghi giá trị mới
    ganDoi('tnRong', nho((e) => { mauSua.RongMm = so(e.target.value) || 70; veCanvas(); }));
    ganDoi('tnCao', nho((e) => { mauSua.CaoMm = so(e.target.value) || 50; veCanvas(); }));
    ganDoi('tnBoGoc', nho((e) => { mauSua.BoGocMm = so(e.target.value); veCanvas(); }));
    /* v11.33: dòng "Khổ trang in" — chính là khổ giấy phải khai ở driver máy in khi nhiều tem một hàng. */
    const capNhatKhoTrang = () => {
      const o = document.getElementById('tnKhoTrang'); if (!o) return;
      const k = khoTrangIn(mauSua);
      o.textContent = k.donLe ? 'Mỗi tem một trang in ' + k.W + ' × ' + k.H + ' mm.'
        : 'Khổ trang in: ' + k.rongDoc + ' × ' + k.caoDoc + ' mm (' + k.N + ' cột × ' + k.R + ' hàng = ' + k.moiTrang + ' tem / trang)'
          + (k.huong === 'doc' ? ' — đặt khổ giấy của máy in đúng số này.'
            : ' — in NGANG' + (k.huong === 'ngang180' ? ' 180' : '') + ': máy in nhận trang ' + k.rong + ' × ' + k.cao + ' mm (như BarTender: Page ' + k.rongDoc + ' × ' + k.caoDoc + ', Landscape, Rows ' + k.R + ' × Columns ' + k.N + ').');
      /* v11.65 (Nguyen 30/12: "khi chọn dọc, ngang thì tem cũng phải thay đổi theo"): in trực tiếp cũng xoay theo Hướng —
         SIZE là khổ ĐÃ xoay, và vẽ thêm hình tem như lúc ra khỏi máy in. */
      /* v11.72: khổ một lần kéo giấy = khoTrucTiep — CÙNG hàm inTrucTiep dùng, nên số ghi ở đây đúng là số máy in nhận. */
      const kT = khoTrucTiep(mauSua);
      o.textContent += ' · In trực tiếp máy in tem: mỗi lần kéo giấy ' + (kT.canhNhau > 1 ? kT.canhNhau + ' tem CẠNH NHAU trên cuộn (ô ' + kT.oCanhNhau + ')' : 'MỘT tem') + ', SIZE ' + kT.rong + ' × ' + kT.cao + ' mm' + moTaCuon(kT)
        + (kT.huong !== 'doc' ? ', xoay ' + (kT.huong === 'ngang' ? '−' : '+') + '90° — in ngang: số tem cạnh nhau = Hàng/trang (Hàng/trang 1 thì lấy Tem/hàng), K.cách dọc = khe giữa hai tem cạnh nhau' : '') + ' — không phụ thuộc driver.';
      veXemHuong(k);
    };
    capNhatKhoTrang();
    ganDoi('tnSoTem', nho((e) => { mauSua.SoTemMotHang = Math.max(1, parseInt(e.target.value, 10) || 1); capNhatKhoTrang(); }));
    ganDoi('tnGapNgang', nho((e) => { mauSua.GapNgangMm = Math.max(0, so(e.target.value)); capNhatKhoTrang(); }));
    ganDoi('tnLeTrai', nho((e) => { mauSua.LeTraiMm = Math.max(0, so(e.target.value)); capNhatKhoTrang(); }));
    ganDoi('tnLeTren', nho((e) => { mauSua.LeTrenMm = Math.max(0, so(e.target.value)); capNhatKhoTrang(); }));
    ganDoi('tnSoHang', nho((e) => { mauSua.SoHangMotTrang = Math.max(1, parseInt(e.target.value, 10) || 1); capNhatKhoTrang(); }));
    ganDoi('tnGapDoc', nho((e) => { mauSua.GapDocMm = Math.max(0, so(e.target.value)); capNhatKhoTrang(); }));
    ganDoi('tnHuong', nho((e) => { mauSua.HuongTrang = e.target.value; capNhatKhoTrang(); }));
    ganDoi('tnKieuCuon', nho((e) => { mauSua.KieuCuon = e.target.value; capNhatKhoTrang(); }));   // v11.67
    ganDoi('tnVien', nho((e) => { mauSua.VienTem = e.target.checked ? 1 : 0; veCanvas(); }));
  }

  function veThuocTinhKhoi() {
    const o = document.getElementById('tnTTKhoi');
    if (!o) return;
    donChon();
    const k = (mauSua.khoi || []).find(x => x.id === idChinh());
    if (!k) {
      o.innerHTML = '<div class="empty-hint" style="text-align:left;">Bấm vào một khối trên tem để sửa thuộc tính — '
        + 'khối được chọn sẽ hiện <b>8 ô vuông xanh</b> ở mép, kéo chúng để co dãn kích thước.<br><br>'
        + 'Giữ <b>Ctrl</b> rồi bấm để chọn <b>nhiều khối</b> — kéo hoặc co dãn thì cả nhóm đi cùng nhau.</div>';
      return;
    }
    /* Chọn nhiều khối: bảng thuộc tính vẫn chỉ sửa MỘT khối (khối bấm sau cùng) — nói rõ ra, không
       để người dùng tưởng mình đang sửa cả nhóm rồi ngạc nhiên vì chỉ một khối đổi. */
    o.innerHTML = (dsChon.length > 1
      ? '<div style="background:#e8f0fe;border:1px solid #c7d8f5;border-radius:6px;padding:7px 9px;margin-bottom:8px;font-size:12.5px;">'
        + '🔗 Đang chọn <b>' + dsChon.length + ' khối</b> — kéo hoặc co dãn thì <b>cả nhóm</b> đi cùng nhau.<br>'
        + 'Bảng dưới đây sửa <b>khối «' + esc(k.id) + '»</b> (khối bấm sau cùng). Ctrl + bấm để bớt khối khỏi nhóm.'
        + '</div>'
      : '')
      + khoiThuocTinhHtml(k, oSoHtml, oChuHtml);
    const bind = ganDoi;
    const doi = (thuoc, gt) => { ghiNho(); k[thuoc] = gt; veCanvas(); veThuocTinhKhoi(); };
    bind('kNguon', (e) => doi('nguon', e.target.value));
    bind('kChuTinh', (e) => doi('chuTinh', e.target.value));
    bind('kTruoc', (e) => doi('truoc', e.target.value));
    bind('kSau', (e) => doi('sau', e.target.value));
    bind('kMacDinh', (e) => doi('macDinh', e.target.value));
    bind('kDinhDang', (e) => doi('dinhDang', e.target.value));
    bind('kX', (e) => doi('x', so(e.target.value)));
    bind('kY', (e) => doi('y', so(e.target.value)));
    /* Gõ thẳng số vào Rộng/Cao cũng là ĐỔI KÍCH THƯỚC Ô ⇒ cỡ chữ phải tự vừa khung y như lúc kéo.
       Hai đường cho ra hai kết quả khác nhau là thứ người dùng không bao giờ đoán được. */
    bind('kRong', (e) => { doi('rong', so(e.target.value)); apVuaKhungSauKhiVe(); });
    bind('kCao', (e) => { doi('cao', so(e.target.value)); apVuaKhungSauKhiVe(); });
    bind('kCuChu', (e) => doi('cuChuPt', so(e.target.value)));
    bind('kCan', (e) => doi('can', e.target.value));
    /* v10.98: tich o cua khoi KHONG PHAI CHU chinh la luc khoi do CHON DUNG dinh dang moi —
       bat luon co `daChonDamNghieng`, de mau cu chua ai dung van in y nhu truoc (xem dinhDangCua). */
    const doiDinhDang = (thuoc, gt) => {
      ghiNho();
      if (k.loai !== 'text') k.daChonDamNghieng = 1;
      k[thuoc] = gt;
      veCanvas(); veThuocTinhKhoi();
    };
    bind('kDam', (e) => doiDinhDang('dam', e.target.checked ? 1 : 0));
    bind('kNghieng', (e) => doiDinhDang('nghieng', e.target.checked ? 1 : 0));
    bind('kHienSo', (e) => doi('hienSo', e.target.checked ? 1 : 0));
    bind('kQuyChuan', (e) => doi('quyChuan', e.target.value));
    /* Tải ảnh: upload NGAY khi chọn (như ảnh theo màu ở màn Ghi sản lượng v10.44) — không đợi Lưu,
       để xem được ngay trên canvas. Ảnh chỉ nằm trong JSON của mẫu, không đụng bảng nào khác. */
    const oF = document.getElementById('kAnhFile');
    if (oF) oF.addEventListener('change', async () => {
      const f = oF.files && oF.files[0];
      if (!f) return;
      try {
        toast('Đang tải ảnh lên...', 'info');
        const url = await uploadFile(f, 'tem' + (k.id || ''));
        doi('src', url);
        toast('Đã tải ảnh lên.', 'success');
      } catch (e) { toast(e.message, 'error'); }
    });
    const bAX = document.getElementById('kAnhXoa');
    if (bAX) bAX.addEventListener('click', () => doi('src', ''));
    bind('kHienSoMau', (e) => doi('ghepMau', e.target.checked ? 1 : 0));
    bind('kKieuMa', (e) => doi('kieuMa', e.target.value === 'code128' ? 'code128' : 'ean13'));
    bind('kCoChu', (e) => doi('coChuTheoKhung', e.target.checked ? 1 : 0));
    const bX = document.getElementById('kXoa');
    if (bX) bX.addEventListener('click', () => {
      /* Chọn nhiều thì xoá CẢ NHÓM — nút đã ghi rõ số khối sẽ xoá. */
      const xoa = dsChon.slice();
      ghiNho();                                   // xoá nhầm khối thì ↶ Hoàn tác lấy lại được
      mauSua.khoi = mauSua.khoi.filter(x => xoa.indexOf(x.id) === -1);
      dsChon = []; veCanvas(); veThuocTinhKhoi();
    });
  }

  /* v10.48 — ô tải ảnh cho khối Ảnh và khối Dấu hợp quy. Dùng `uploadFile` của common.js (cùng
     đường với ảnh sản phẩm: POST /api/upload, tự resize + nén) — không tự viết đường tải thứ hai. */
  function oAnhHtml(k) {
    const src = String(k.src || '');
    return '<div style="margin-top:6px;">'
      + (src ? '<div style="margin-bottom:4px;"><img src="' + esc(src) + '" style="max-width:100%;max-height:90px;border:1px solid #e0e3e7;border-radius:4px;"></div>' : '')
      + '<input type="file" id="kAnhFile" accept="image/*" style="font-size:12px;">'
      + (src ? ' <button type="button" class="btn small secondary" id="kAnhXoa">Bỏ ảnh</button>' : '')
      + '</div>';
  }

  /* ================================================================================================
     v10.98 — ĐẬM / NGHIÊNG CHO MỌI LOẠI KHỐI (Nguyen 21/12/2026: *"chỉnh sửa tem mã vạch thêm chức
     năng đậm nhạt của khối. tất cả các khối, chữ đều có đậm, nghiêng"*; anh chốt bỏ "nhạt" —
     *"chỉ là chỉnh chữ đậm hay không đậm"*).

     Trước bản này hai ô tích CHỈ hiện ở khối Chữ, tuy `k.dam` / `k.nghieng` đã có sẵn trong mẫu từ
     lâu và `bind('kDam'/'kNghieng')` đã nằm ở phần chung. Nên việc là MỞ Ô TÍCH ra cho mọi loại,
     và cho từng loại HIỂU nó theo đúng nghĩa của mình.

     🔴 CHỈ HIỆN Ô NÀO THỰC SỰ CÓ TÁC DỤNG. Vẽ ô "Nghiêng" cho khối Khung hay khối Ảnh là tích vào
     mà không có gì xảy ra — đúng cái bẫy "nút không có gì xảy ra" dự án đã trả giá. Thà nói thẳng
     một câu vì sao không có.
     ================================================================================================ */
  function dinhDangKhoiHtml(k) {
    /* Hien theo dinhDangCua chu khong theo k.dam tho: mau cu mang san dam=1 ma chua bao gio hien o
       tich — hien 'da tich' trong khi tem in ra KHONG dam la noi doi nguoi dung. */
    const dd = dinhDangCua(k);
    const oDam = '<label style="font-size:12px;margin-right:10px;"><input type="checkbox" id="kDam"'
      + (dd.dam ? ' checked' : '') + '> Đậm</label>';
    const oNghieng = '<label style="font-size:12px;"><input type="checkbox" id="kNghieng"'
      + (dd.nghieng ? ' checked' : '') + '> Nghiêng</label>';
    const ghiChu = (chu) => '<div style="font-size:11.5px;color:#5f6368;margin-top:3px;">' + chu + '</div>';

    if (k.loai === 'anh') {
      return '<div style="margin-top:8px;">' + ghiChu('Khối ảnh không có chữ nên không có <b>Đậm</b> / <b>Nghiêng</b>.') + '</div>';
    }
    if (k.loai === 'khung') {
      return '<div style="margin-top:8px;">' + oDam
        + ghiChu('Đậm = <b>viền dày gấp đôi</b>. Khung không có chữ nên không có <b>Nghiêng</b>.') + '</div>';
    }
    if (k.loai === 'barcode') {
      return '<div style="margin-top:8px;">' + oDam + oNghieng
        + ghiChu('Áp cho <b>dãy số dưới vạch</b>. 🔴 <b>Vạch luôn giữ nguyên</b> — làm vạch đậm hay mảnh đi là '
          + 'máy quét đọc sai, mà phát hiện sau khi in vài nghìn con tem thì không gỡ được.') + '</div>';
    }
    if (k.loai === 'hopquy') {
      return '<div style="margin-top:8px;">' + oDam + oNghieng
        + ghiChu('Áp cho <b>dòng chữ quy chuẩn</b>. Dấu CR và chữ "TRUNG TÂM TQC" giữ nguyên — đó là dấu hợp quy '
          + 'theo mẫu, không phải chữ để trang trí. Hợp quy dùng <b>ảnh tải lên</b> thì hai ô này không đổi gì.') + '</div>';
    }
    return '<div style="margin-top:8px;">' + oDam + oNghieng + '</div>';
  }

  function khoiThuocTinhHtml(k, oSo, oChu) {
    const nguon = nguonDL.map(n => '<option value="' + esc(n.khoa) + '"' + (k.nguon === n.khoa ? ' selected' : '') + '>' + esc(n.nhan) + '</option>').join('');
    let rieng = '';
    if (k.loai === 'text') {
      rieng = '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
        + '<label style="width:92px;font-size:12px;color:#5f6368;">Nguồn</label>'
        + '<select id="kNguon" style="flex:1;">' + nguon + '</select></div>'
        + (k.nguon ? oChu('Tiền tố', 'kTruoc', k.truoc) + oChu('Hậu tố', 'kSau', k.sau)
            + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
            + '<label style="width:92px;font-size:12px;color:#5f6368;">Định dạng</label>'
            + '<select id="kDinhDang" style="flex:1;"><option value=""' + (k.dinhDang ? '' : ' selected') + '>Chữ thường</option>'
            + '<option value="tien"' + (k.dinhDang === 'tien' ? ' selected' : '') + '>Tiền (163,000)</option></select></div>'
            + oChu('Nếu trống thì in', 'kMacDinh', k.macDinh)
          : oChu('Chữ tĩnh', 'kChuTinh', k.chuTinh))
        + oSo('Cỡ chữ (pt)', 'kCuChu', k.cuChuPt)
        + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
        + '<label style="width:92px;font-size:12px;color:#5f6368;">Căn</label>'
        + '<select id="kCan" style="flex:1;">'
        + ['trai', 'giua', 'phai'].map(c => '<option value="' + c + '"' + (k.can === c ? ' selected' : '') + '>'
          + (c === 'trai' ? 'Trái' : c === 'giua' ? 'Giữa' : 'Phải') + '</option>').join('') + '</select></div>'
        /* v10.51 — Nguyen 3/12: *"khi kéo co dãn ô cỡ chữ tự co dãn theo kích thước ô"*. */
        + '<div style="margin-top:6px;"><label style="font-size:12px;"><input type="checkbox" id="kCoChu"'
        + (k.coChuTheoKhung === 0 ? '' : ' checked') + '> Cỡ chữ <b>tự vừa khung</b> khi kéo co dãn</label>'
        + '<div style="font-size:11.5px;color:#5f6368;margin-left:18px;">Kéo khung là ô <b>Cỡ chữ (pt)</b> ở trên tự đổi theo, lấy cỡ lớn nhất mà chữ còn nằm gọn trong khung (tính cả bề rộng). '
        + 'Đo theo <b>chữ mẫu</b> đang hiện — tem thật tên dài hơn vẫn có thể tràn, nên xem trước trước khi in cả lô.</div></div>';
    } else if (k.loai === 'barcode') {
      const laC128 = k.kieuMa === 'code128';
      rieng = '<div style="font-size:12px;color:#5f6368;margin-bottom:6px;">Lấy từ <b>Mã vạch</b> của mã hàng trong Thẻ kho.</div>'
        + '<label style="font-size:12px;"><input type="checkbox" id="kHienSo"' + (k.hienSo === 0 ? '' : ' checked') + '> Hiện dãy số dưới mã</label>'
        /* v10.51 — Nguyen 3/12: *"ghép thêm mầu vào sau đuôi theo số thứ tự mầu: …3263/1, /2, /3"*. */
        + '<div style="margin-top:8px;"><label style="font-size:12px;"><input type="checkbox" id="kHienSoMau"'
        + (k.ghepMau ? ' checked' : '') + '> Ghép <b>/số thứ tự màu</b> vào đuôi (…3263<b>/1</b>)</label></div>'
        + '<div style="display:flex;gap:6px;align-items:center;margin:6px 0 4px;">'
        + '<label style="width:92px;font-size:12px;color:#5f6368;">Kiểu mã</label>'
        + '<select id="kKieuMa" style="flex:1;">'
        + '<option value="ean13"' + (laC128 ? '' : ' selected') + '>EAN-13 (bán lẻ, 13 chữ số)</option>'
        + '<option value="code128"' + (laC128 ? ' selected' : '') + '>Code 128 (mã hoá cả dấu /)</option>'
        + '</select></div>'
        /* 🔴 Nói thẳng hậu quả của từng lựa chọn NGAY TẠI CHỖ CHỌN — đây là thứ in lên hàng bán ra,
           phát hiện sai sau khi in vài nghìn con tem là không gỡ được. */
        + (k.ghepMau && !laC128
          ? '<div style="font-size:11.5px;color:#b06000;background:#fff7e6;border:1px solid #f0d9a8;border-radius:6px;padding:6px 8px;">'
            + '⚠️ Vạch vẫn mã hoá <b>mã gốc 13 số</b>; phần <b>/1</b> chỉ là CHỮ in dưới vạch. Máy quét đọc ra mã gốc — '
            + '<b>không phân biệt được màu</b>. Muốn quét ra phân biệt màu thì chọn <b>Code 128</b>.</div>'
          : '')
        + (laC128
          ? '<div style="font-size:11.5px;color:#b06000;background:#fff7e6;border:1px solid #f0d9a8;border-radius:6px;padding:6px 8px;">'
            + '⚠️ Code 128 <b>không phải mã bán lẻ GS1</b>. Quét nội bộ thì tốt, nhưng máy POS của siêu thị / sàn TMĐT '
            + 'thường chỉ nhận EAN-13. Dùng cho hàng bán ngoài thì cân nhắc.</div>'
          : '');
    } else if (k.loai === 'hopquy') {
      rieng = oChu('Quy chuẩn', 'kQuyChuan', k.quyChuan || 'QCVN 01:2017/BCT')
        + '<div style="font-size:12px;color:#5f6368;margin:6px 0 4px;">Để trống ảnh thì phần mềm <b>tự vẽ</b> dấu CR bằng SVG. '
        + 'Tải ảnh dấu hợp quy thật lên thì dùng ảnh.</div>' + oAnhHtml(k);
    } else if (k.loai === 'anh') {
      rieng = oAnhHtml(k);
    }
    return '<fieldset style="border:1px solid #e0e3e7;border-radius:8px;padding:10px;">'
      + '<legend style="font-weight:600;color:#1a73e8;">Khối: ' + esc(k.id) + ' (' + esc(k.loai) + ')</legend>'
      + oSo('X (mm)', 'kX', k.x) + oSo('Y (mm)', 'kY', k.y)
      + oSo('Rộng (mm)', 'kRong', k.rong) + oSo('Cao (mm)', 'kCao', k.cao)
      + rieng
      + dinhDangKhoiHtml(k)
      + '<div style="margin-top:8px;"><button type="button" class="btn small secondary" id="kXoa">🗑️ Xoá '
      + (dsChon.length > 1 ? (dsChon.length + ' khối đang chọn') : 'khối') + '</button></div>'
      + '</fieldset>';
  }

  async function luuMau() {
    if (!perm.canEdit && !currentUser.isAdmin) { toast('Bạn không có quyền sửa mẫu tem.', 'error'); return; }
    /* v10.50 — TÊN MẪU TỰ DO, nhưng CSDL bắt mỗi mẫu một tên (UQ_LabelTemplates_Ten). Bắt trùng
       NGAY TẠI ĐÂY và đề nghị tên thay thế, thay vì để máy chủ ném về một câu lỗi SQL tiếng Anh
       mà người dùng không biết phải làm gì. */
    mauSua.TenMau = String(mauSua.TenMau == null ? '' : mauSua.TenMau).trim();
    if (!mauSua.TenMau) {
      toast('Mẫu tem phải có tên.', 'error');
      const o = document.getElementById('tnTen'); if (o) o.focus();
      return;
    }
    const nhu = (s) => String(s || '').trim().toLowerCase();
    const dung = dsMau.find(m => nhu(m.TenMau) === nhu(mauSua.TenMau) && Number(m.MauTemID) !== Number(mauSua.MauTemID || 0));
    if (dung) {
      const goiY = tenChuaDung(mauSua.TenMau);
      if (!confirm('Đã có mẫu tem tên «' + mauSua.TenMau + '».\n\nMỗi mẫu phải một tên khác nhau.\n\n'
        + 'OK = lưu thành «' + goiY + '».\nHuỷ = quay lại tự đặt tên khác.')) {
        const o = document.getElementById('tnTen'); if (o) { o.focus(); o.select(); }
        return;
      }
      mauSua.TenMau = goiY;
      veThuocTinhTem();
    }
    try {
      const than = Object.assign({}, mauSua, { LaMacDinh: mauSua.LaMacDinh ? 1 : 0 });
      const kq = mauSua.MauTemID
        ? (await apiPut(API + '/mau/' + mauSua.MauTemID, than)).data
        : (await apiPost(API + '/mau', than)).data;
      const cb = kq.canhBao || [];
      toast('Đã lưu mẫu tem.' + (cb.length ? ' (' + cb.length + ' cảnh báo)' : ''), cb.length ? 'info' : 'success', cb.length ? 6000 : 3200);
      if (cb.length) alert('Mẫu đã lưu, nhưng:\n\n• ' + cb.join('\n• '));
      const d = (await apiGet(API + '/mau')).data;
      dsMau = d.mau || [];
      mauSua = JSON.parse(JSON.stringify(dsMau.find(m => m.MauTemID === kq.mauTemID) || dsMau[0]));
      /* Lưu xong thì ngăn xếp hoàn tác bắt đầu lại: các bước cũ có thể là của một mẫu CHƯA LƯU
         (MauTemID rỗng) — lùi về đó rồi bấm Lưu là đẻ thêm một mẫu thứ hai trùng tên. */
      xoaLichSu();
      veThietKe();
    } catch (e) { toast(e.message, 'error', 9000); }
  }

  /* ================================================================================================
     5. DAI MA VACH GS1
     ============================================================================================== */
  async function veGS1() {
    const b = document.getElementById('tnBody');
    b.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    let cf;
    try { cf = (await apiGet(API + '/gs1')).data; } catch (e) { b.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>'; return; }
    b.innerHTML = '<div style="max-width:620px;">'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:10px;">Mã vạch EAN-13 gồm <b>12 chữ số thân + 1 số kiểm tra</b> do máy tự tính. '
      + 'Tiền tố là phần công ty đã đăng ký với GS1 (mã quốc gia Việt Nam là <b>893</b>), phần còn lại là số thứ tự sản phẩm. '
      + '<b style="color:#c0392b;">Khai sai tiền tố là in mã vạch của doanh nghiệp khác lên hàng bán ra.</b></div>'
      + '<table><tbody>'
      + '<tr><th style="width:180px;">Tiền tố GS1 (6–11 số)</th><td><input id="gsTienTo" value="' + esc(cf.tienTo || '') + '" placeholder="VD: 8936241" style="width:200px;"></td></tr>'
      + '<tr><th>Số bắt đầu</th><td><input id="gsBatDau" type="number" min="1" value="' + (cf.batDau || 1) + '" style="width:140px;"></td></tr>'
      + '<tr><th>Cho phép sinh mã</th><td><label style="font-size:13px;"><input type="checkbox" id="gsBat"' + (cf.bat ? ' checked' : '') + '> Bật</label></td></tr>'
      + '</tbody></table>'
      + '<div id="gsThu" style="margin:8px 0;font-size:13px;color:#5f6368;"></div>'
      + '<button type="button" class="btn" id="gsLuu">Lưu</button></div>'
      /* v10.57 (Nguyen 5/12: *"Dải mã vạch khi mã được tạo thể hiện list ở dưới gắn với mã hàng
         nào lệnh sx nào, có thể xoá đi tạo lại được"*) */
      + '<h4 style="margin:18px 0 6px;">Mã vạch đã cấp trong dải</h4>'
      + '<div id="gsDs"><div class="empty-hint">Đang tải...</div></div>';
    const thu = () => {
      const t = String(document.getElementById('gsTienTo').value || '').replace(/\D/g, '');
      const n = Math.max(1, parseInt(document.getElementById('gsBatDau').value, 10) || 1);
      const o = document.getElementById('gsThu');
      if (t.length < 6 || t.length > 11) { o.innerHTML = '<span style="color:#c0392b;">Tiền tố phải 6–11 chữ số.</span>'; return; }
      const le = 12 - t.length;
      if (String(n).length > le) { o.innerHTML = '<span style="color:#c0392b;">Số bắt đầu quá dài so với dải còn lại (' + le + ' chữ số).</span>'; return; }
      const than = t + String(n).padStart(le, '0');
      let tong = 0;
      for (let i = 0; i < 12; i++) tong += Number(than[i]) * (i % 2 === 0 ? 1 : 3);
      o.innerHTML = 'Mã đầu tiên sẽ là: <b>' + than + ((10 - (tong % 10)) % 10) + '</b>';
    };
    ['gsTienTo', 'gsBatDau'].forEach(id => document.getElementById(id).addEventListener('input', thu));
    thu();
    document.getElementById('gsLuu').addEventListener('click', async () => {
      try {
        await apiPut(API + '/gs1', {
          tienTo: document.getElementById('gsTienTo').value,
          batDau: document.getElementById('gsBatDau').value,
          bat: document.getElementById('gsBat').checked
        });
        toast('Đã lưu dải GS1.', 'success');
        napDsMaVach();
      } catch (e) { toast(e.message, 'error'); }
    });
    napDsMaVach();
  }

  /* ------------------------------------------------------------------------------------------
     v10.57 — DANH SÁCH MÃ VẠCH ĐÃ CẤP + THU HỒI.

     🔴 "Thu hồi" = xoá mã vạch KHỎI MÃ HÀNG (`MaBarcode = NULL`). KHÔNG xoá mã hàng, không xoá
     dòng nào trong kho. Và số vừa thu hồi KHÔNG được cấp lại cho ai — số kế tiếp vẫn tính theo
     MAX của dải. Cố tình như vậy: tái dùng một số đã từng in lên tem là hai sản phẩm khác nhau
     mang cùng mã vạch trong lịch sử bán hàng, không gỡ lại được.
     ------------------------------------------------------------------------------------------ */
  async function napDsMaVach() {
    const o = document.getElementById('gsDs');
    if (!o) return;
    let d;
    try { d = (await apiGet(API + '/gs1/dsmavach')).data || {}; }
    catch (e) { o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>'; return; }
    const rows = d.rows || [];
    o.innerHTML = '<div class="empty-hint" style="text-align:left;margin-bottom:6px;">'
      + (d.tienTo ? 'Các mã bắt đầu bằng <b>' + esc(d.tienTo) + '</b> đang gắn với mã hàng trong Thẻ kho.'
        : 'Chưa khai tiền tố — đang liệt kê <b>mọi</b> mã vạch 13 số trong Thẻ kho.')
      + ' Thu hồi là <b>gỡ mã vạch khỏi mã hàng</b>, không xoá mã hàng. '
      + '<b style="color:#c0392b;">Số đã thu hồi không cấp lại cho ai</b> — cấp lại sẽ ra số mới.</div>'
      + '<div style="overflow:auto;"><table style="font-size:13px;"><thead><tr>'
      + '<th style="width:160px;">Mã vạch</th><th style="width:140px;">Mã hàng</th><th>Tên hàng</th>'
      + '<th style="width:130px;">Lệnh SX</th><th style="width:150px;"></th></tr></thead><tbody>'
      + (rows.length ? rows.map(x => '<tr>'
        + '<td style="font-family:monospace;' + (x.HopLe ? '' : 'color:#c0392b;') + '">' + esc(x.MaVach)
        + (x.HopLe ? '' : ' <span title="Sai số kiểm tra EAN-13">⚠️</span>') + '</td>'
        + '<td><b>' + esc(x.MaHang) + '</b></td><td>' + esc(x.TenHang) + '</td>'
        + '<td style="color:#5f6368;">' + esc(x.MaLenh || '—') + '</td>'
        + '<td><button type="button" class="btn small secondary gs-thu" data-id="' + x.MaHangID + '">✕ Thu hồi</button></td>'
        + '</tr>').join('')
        : '<tr><td colspan="5" class="empty-hint">Chưa cấp mã vạch nào trong dải này.</td></tr>')
      + '</tbody></table></div>';
    o.querySelectorAll('.gs-thu').forEach(b => b.addEventListener('click', () => thuHoi(b.dataset.id, rows)));
  }

  async function thuHoi(maHangID, rows) {
    const x = (rows || []).find(y => Number(y.MaHangID) === Number(maHangID)) || {};
    /* HỎI HAI LẦN, lần hai nói đúng hậu quả không gỡ được. Đây là dữ liệu đã in lên hàng bán ra. */
    if (!confirm('Thu hồi mã vạch ' + (x.MaVach || '') + ' khỏi mã hàng ' + (x.MaHang || '') + '?\n\n'
      + 'Mã hàng và tồn kho GIỮ NGUYÊN — chỉ xoá mã vạch.')) return;
    if (!confirm('⚠️ Nếu mã này ĐÃ IN LÊN TEM và hàng đã bán ra:\n\n'
      + '· tem đã dán ngoài thị trường quét ra một mã không còn gắn với mã hàng nào;\n'
      + '· số vừa thu hồi KHÔNG được cấp lại — cấp lại sẽ ra số mới.\n\nVẫn thu hồi?')) return;
    try {
      const kq = (await apiDelete(API + '/gs1/mavach/' + maHangID)).data || {};
      toast(kq.daTrong ? 'Mã hàng này vốn chưa có mã vạch.' : ('Đã thu hồi mã vạch ' + kq.ma + '.'), 'success', 5000);
      napDsMaVach();
    } catch (e) { toast(e.message, 'error', 9000); }
  }

  window.ModuleTemNhan = { render, veTemHtml, giaTriKhoi,
    /* v11.63: cho bộ kiểm / trang thử — không phải API cho màn khác. */
    __kiem: { khoTrangIn, khoTrucTiep, chiaHang, viTriTemMm, gopBit, base64Bytes, htmlTrangRaster, veMaVachCanvas, veMaVachLenTrang, xoayTrangCanvas, noiDungMaVach, inTrucTiep } };
})();
