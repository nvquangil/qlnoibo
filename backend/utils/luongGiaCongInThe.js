/* ================================================================================================
   LUONG / CHI PHI GIA CONG NGOAI + IN THEU  —  MOT BAN CONG THUC DUY NHAT              v7.53
   ------------------------------------------------------------------------------------------------
   Truoc v7.53 hai cau SQL nay nam trong routes/payroll.js. Nay CONG NO NHA GIA CONG (routes/congno.js)
   cung phai dung dung con so do: neu viet ban thu hai thi Bang luong va So cong no se ra HAI CON SO
   cho CUNG MOT viec, va khong ai biet ben nao dung (bai hoc v6.47).

   ⚠️ MOC GHI NHAN = SO LUONG NHAN (SoLuongNhan), nguoi dung da chot: tien chi phat sinh khi hang DA
   NHAN VE. Phan da giao ma chua nhan KHONG tinh tien.

   GIA CONG : SoLuongNhan x don gia HANG MUC
              (DonHangHangMucGiaCong.DonGia cua don, fallback HangMucGiaCong.DonGiaMacDinh)
   IN THEU  : SoLuongNhan x don gia in theu
              · dong DA chon hang muc  -> don gia CUA dung hang muc do (khop theo TEN)
              · dong de TRONG (du lieu cu) -> TONG don gia in theu cua don
              · chon hang muc nhung hang muc bi xoa/doi ten -> don gia 0 + co ThieuDonGia = 1
                (CO Y khong lay tong thay the: lay tong luc do se ra mot so SAI ma khong ai biet)

   ⚠️ OUTER APPLY ... TOP 1 / MIN(TenPhieu) la de xu ly "NHIEU BAN CO TEN" (v5.56): mot don co the co
   nhieu ban don gia; LEFT JOIN thang se nhan moi ban thanh mot dong luong => TIEN GAP N LAN.

   ------------------------------------------------------------------------------------------------
   ⚠️ v8.61 — MOC KY = THANG GHI TIEN DO QC. Nguyen chot 2026-10-01:
     "Lenh qua QC. QC ghi nhan o thang nao thi tinh tien thang do. Vi du hang giao thang 8 nhung
      QC ghi tien do T9 thi luong tinh vao thang 9." + "Dieu kien QC ap cho ca GC/in theu."

   TRUOC v8.61 loc theo ct.CreatedAt / it.CreatedAt (ngay TAO dong GIAO) — vua sai moc (tien phat
   sinh luc NHAN hang chu khong phai luc giao), vua lam bang luong thang DA CHOT tu doi khi ai do
   nhap SoLuongNhan muon.

   HAI THAY DOI, deu CO Y:
     1. Loc ky theo qc.NgayQC thay vi CreatedAt.
     2. CROSS APPLY + HAVING COUNT(*) > 0 (v9.02) -> lenh CHUA qua QC bi loai khoi KET QUA, KE CA
        khi khong truyen ky. Tuc SO CONG NO NHA GIA CONG cung chi tinh lenh da qua QC.
        ⚠️ Tu v8.61 toi truoc v9.02 dieu nay KHONG DUNG voi nhanh cong no (xem ghi chu o
        APPLY_NGAY_QC): cong no van cong lenh chua QC. v9.02 moi that su loai — so cong no giam dung
        phan do. Neu cong no can tinh ca lenh chua qua QC thi them co rieng cho nhanh cong no (OUTER
        APPLY), dung sua mot cau roi quen cau kia.

   MIN(NgayGhiNhan) = lan ghi QC DAU TIEN, CO Y khong dung MAX (xem ly do o payroll.js v8.61).
   Khop CA MaCongDoan LAN TenCongDoan vi MaCongDoan la DU LIEU nguoi dung go duoc (bai hoc 'nhatchi'
   o v8.50, lam v8.30/v8.33 khong bao gio chay).
   ================================================================================================ */

/* v10.86a — luat "dot nhap kho nao duoc tinh". Tach ra util vi gio co BA noi doc no, noi thu ba la
   TIEN (xem khoi ghi chu v10.86a o loadGiaCong). */
const khoNhapHieuLuc = require('./khoNhapHieuLuc');

/* Khoi CROSS APPLY lay ngay QC cua don, dung CHUNG cho moi bang luong theo lenh. `bd` la alias cua
   bang co cot DonHangID (ct gia cong, it in theu, td tien do cho la/dong goi + so cat + khoan may).

   🔴 v9.02 — HAVING COUNT(*) > 0 LA CAI LAM NEN CONG "CHUA QC THI LOAI". Ra soat chéo 2026-10-24 chi ra:
   MIN() khong GROUP BY LUON tra ve DUNG MOT dong (NULL khi khong co QC), nen CROSS APPLY mot minh
   KHONG loai dong nao — ghi chu v8.61 "CROSS APPLY -> lenh chua QC bi loai" la SAI. Tu v8.61 toi
   v9.02 cac bang luong chi thoat nho WHERE YEAR(qc.NgayQC)=@n (NULL -> false); con SO CONG NO NHA GIA
   CONG goi khong truyen ky thi KHONG co WHERE do -> van cong ca lenh chua QC (Ngay = NULL).
   HAVING COUNT(*) > 0 tren mot nhom duy nhat: khong co dong QC -> khong co nhom -> CROSS APPLY loai
   dong ngoai. Ap cho MOI noi goi — ke ca cong no nha gia cong (so cong no se GIAM dung phan lenh
   chua QC; da noi ro voi Nguyen trong PRD_v902). */
const APPLY_NGAY_QC = (bd) => `
    CROSS APPLY (SELECT MIN(q.NgayGhiNhan) AS NgayQC
                   FROM TienDoSanXuat q
                   JOIN CongDoanSanXuat c2 ON c2.StageID = q.StageID
                  WHERE q.DonHangID = ${bd}.DonHangID
                    AND (UPPER(LTRIM(RTRIM(ISNULL(c2.MaCongDoan, N'')))) = N'QC'
                         OR UPPER(LTRIM(RTRIM(ISNULL(c2.TenCongDoan, N'')))) = N'QC')
                 HAVING COUNT(*) > 0) qc`;

/* v9.18 — ban OUTER cua khoi tren, CHI DE HIEN THI cot NgayQC (quy cat: Nguyen 2026-11-04 bo cho QC,
   nhung cot Ngay QC tren man van huu ich de biet lenh da QC chua — trong = chua QC).
   🔴 KHONG BAO GIO dung lam GATE: OUTER APPLY + MIN() khong GROUP BY luon tra DUNG MOT dong
   (NgayQC NULL khi chua co QC) nen KHONG loai dong nao — chinh la cai bay CROSS APPLY cua v8.61;
   o day la CHU DICH vi dong chua QC VAN PHAI hien. Gate that van la APPLY_NGAY_QC ben tren. */
const OUTER_APPLY_NGAY_QC = (bd) => `
    OUTER APPLY (SELECT MIN(q.NgayGhiNhan) AS NgayQC
                   FROM TienDoSanXuat q
                   JOIN CongDoanSanXuat c2 ON c2.StageID = q.StageID
                  WHERE q.DonHangID = ${bd}.DonHangID
                    AND (UPPER(LTRIM(RTRIM(ISNULL(c2.MaCongDoan, N'')))) = N'QC'
                         OR UPPER(LTRIM(RTRIM(ISNULL(c2.TenCongDoan, N'')))) = N'QC')) qc`;

/* v9.02 — NGAY KY cua mot dong ghi cong doan = ngay MUON HON giua ngay ghi cong doan va ngay QC dau.
   Nguyen chot 2026-10-24 (ra soat "tat ca cac lenh SX khi QC ghi nhan moi tinh luong"):
   "Thang muon hon giua ngay ghi va ngay QC dau". Ly do: tien KHONG BAO GIO roi vao thang da chot —
     · cong doan TRUOC QC (cat, may, gia cong): ngay QC muon hon -> ky = thang QC (y het v8.61);
     · cong doan SAU QC (dong goi): ngay ghi muon hon -> ky = thang ghi (dong goi T11 cua lenh QC T10
       tinh T11, khong bi day nguoc ve T10 da tra).
   Dung cho Khoan may, La/Dong goi, Trai vai cat (payroll.js). Gia cong/in theu van loc thang theo
   qc.NgayQC (dieuKienKy): dong giao/nhan KHONG co cot ngay nhan rieng (SoLuongNhan ghi de), nen khong
   co "ngay ghi" de so — thang QC la moc duy nhat co that. `cot` = cot ngay ghi cong doan (vd
   'td.NgayGhiNhan'), phai co qc da APPLY. */
const bieuThucNgayKy = (cot) => `CASE WHEN qc.NgayQC > ${cot} THEN qc.NgayQC ELSE ${cot} END`;

/* Dieu kien loc ky dung chung cho ca hai cau.
   🔴 v10.86a: tham so DAU nay truoc day bi BO QUA (`_cotCu`), cau luon hardcode `qc.NgayQC`. Nay no
   that su duoc dung: lenh giao gia cong tron goi khong co ngay QC, moc ky la NGAY NHAP KHO CUOI.
   Khong truyen gi ⇒ van la `qc.NgayQC` ⇒ nhanh in theu va nhanh cu KHONG doi mot ky tu. */
function dieuKienKy(bieuThucNgay, ky) {
  const nam = ky && ky.nam ? parseInt(ky.nam, 10) : null;
  const thang = ky && ky.thang ? parseInt(ky.thang, 10) : null;
  if (!nam || !thang) return '';
  const ng = bieuThucNgay || 'qc.NgayQC';
  return ` AND YEAR(${ng})=@n AND MONTH(${ng})=@t`;
}
function themThamSoKy(rq, sql, ky) {
  if (ky && ky.nam && ky.thang) {
    rq.input('n', sql.Int, parseInt(ky.nam, 10)).input('t', sql.Int, parseInt(ky.thang, 10));
  }
  return rq;
}

/* ================================================================================================
   🔴 v10.86a — TIỀN GIA CÔNG CỦA LỆNH GIAO GIA CÔNG TRỌN GÓI TÍNH THEO **SL NHẬP KHO**

   Nguyen 11/12/2026: *"nếu chọn giao gia công thì lương gia công ở lệnh này sẽ lấy SL nhập kho để
   tính. đơn giá vẫn ở bảng đơn giá gia công, vì giao cả cuộn vải nên chưa biết số lượng chính xác
   bao nhiêu, tính tiền gia công theo số lượng nhập kho."*

   HAI chỗ chặn, không phải một — bỏ sót chỗ nào cũng ra 0 đồng:
     1. `ThanhTien = ct.SoLuongNhan × DonGia`, và `WHERE SoLuongNhan > 0`. `SoLuongNhan` chỉ nhập ở
        công đoạn **Nhận gia công**, mà lệnh này bỏ qua NGC ⇒ không bao giờ có số.
     2. `APPLY_NGAY_QC` là **CROSS APPLY + HAVING COUNT(*) > 0** ⇒ lệnh **chưa qua QC bị loại khỏi
        kết quả**, cả bảng lương lẫn công nợ nhà gia công. Lệnh này không có QC ⇒ biến mất hẳn.

   CÁCH CHIA (Nguyen chốt "1a"): lệnh chỉ có **một** dòng giao gia công ⇒ dòng đó lấy **trọn** SL
   nhập kho. Nhiều dòng (nhiều nhà / nhiều hạng mục) ⇒ **chia theo tỷ lệ SL giao** của từng dòng.
   Tổng SL giao = 0 mà có nhiều dòng ⇒ **không chia bừa**, trả 0 và dòng bị loại — thà thiếu tiền và
   thấy ngay còn hơn chia sai âm thầm.
   ⚠️ Làm tròn 2 số: tổng các dòng đã chia có thể lệch vài đồng so với SL nhập kho × đơn giá.

   KỲ LƯƠNG (Nguyen chốt "2e"): không có ngày QC ⇒ lấy **ngày nhập kho CUỐI CÙNG** của lệnh. Tiền
   dồn một cục vào tháng lệnh nhập xong, không rải theo từng đợt.

   🔴 Lệnh CẮT Ở NHÀ (`CatONha <> 0`, mặc định, và mọi lệnh cũ) đi đúng nhánh CŨ, từng ký tự:
   `SoLuongNhan × DonGia`, lọc theo `qc.NgayQC`, chưa QC thì bị loại. Không một lệnh nào đổi số.
   ================================================================================================ */
/* Có cột DonHangSanXuat.CatONha chưa (migration_v929). Chưa có ⇒ mọi lệnh coi như cắt ở nhà. */
async function coCotCatONha(pool) {
  const r = await pool.request().query("SELECT COL_LENGTH('DonHangSanXuat', 'CatONha') AS c");
  return (r.recordset[0] || {}).c != null;
}

async function loadGiaCong(pool, sql, ky) {
  const coCatONha = await coCotCatONha(pool);
  const knStage = await khoNhapHieuLuc.stageKhoNhap(pool);
  /* Thiếu cột hoặc thiếu công đoạn Kho nhập ⇒ TẮT HẲN nhánh mới: biểu thức cờ về 1 (cắt ở nhà) nên
     mọi dòng chạy đúng câu cũ. Không khoá chức năng, không ném lỗi (CLAUDE.md §0.1-4). */
  const dungNhanhMoi = coCatONha && !!knStage;
  const coCongDon = dungNhanhMoi ? await khoNhapHieuLuc.coCotCongDonKN(pool) : false;
  const cteKN = dungNhanhMoi
    ? `WITH ${khoNhapHieuLuc.cteHieuLuc(coCongDon)},${khoNhapHieuLuc.CTE_TONG},
       tgc AS (
         SELECT DonHangID, COUNT(*) AS SoDong, SUM(ISNULL(SoLuong, 0)) AS TongSLGiao
         FROM DonHangChiTietNhaGiaCong GROUP BY DonHangID
       )`
    : '';
  /* Cờ "lệnh này giao gia công trọn gói". Không có cột ⇒ hằng 0 ⇒ mọi CASE dưới đi nhánh cũ. */
  const laTronGoi = dungNhanhMoi ? `CASE WHEN ISNULL(d.CatONha, 1) = 0 THEN 1 ELSE 0 END` : `0`;
  /* SL dùng tính tiền. Giữ nguyên `ct.SoLuongNhan` cho nhánh cũ — KHÔNG đụng một ký tự. */
  const slTinhTien = dungNhanhMoi
    ? `CASE WHEN ${laTronGoi} = 1
            THEN CASE WHEN tgc.SoDong = 1 THEN ISNULL(knTong.SLNhapKho, 0)
                      WHEN ISNULL(tgc.TongSLGiao, 0) > 0
                        THEN ROUND(CAST(ISNULL(knTong.SLNhapKho, 0) AS DECIMAL(18,4))
                                   * ISNULL(ct.SoLuong, 0) / tgc.TongSLGiao, 2)
                      ELSE 0 END
            ELSE ISNULL(ct.SoLuongNhan, 0) END`
    : `ISNULL(ct.SoLuongNhan, 0)`;
  const ngayKy = dungNhanhMoi
    ? `CASE WHEN ${laTronGoi} = 1 THEN knTong.NgayNhapCuoi ELSE qc.NgayQC END`
    : `qc.NgayQC`;
  /* Cổng gác. Nhánh cũ: y hệt cặp `CROSS APPLY HAVING COUNT(*)>0` + `SoLuongNhan > 0` trước đây —
     viết lại thành điều kiện tường minh vì nhánh mới cần OUTER (lệnh trọn gói không có QC). */
  const congGac = dungNhanhMoi
    ? `(( ${laTronGoi} = 0 AND qc.NgayQC IS NOT NULL AND ISNULL(ct.SoLuongNhan, 0) > 0 )
        OR ( ${laTronGoi} = 1 AND knTong.NgayNhapCuoi IS NOT NULL AND ${slTinhTien} > 0 ))`
    : `(qc.NgayQC IS NOT NULL AND ISNULL(ct.SoLuongNhan, 0) > 0)`;
  const rq = themThamSoKy(pool.request(), sql, ky);
  if (dungNhanhMoi) rq.input('kn', sql.Int, knStage);
  return (await rq.query(`
    ${cteKN}
    SELECT ncc.NhaGiaCongID, ncc.TenNha, d.MaDH, d.TenSanPham, hm.TenHangMuc,
           ds.TenDai,                      -- v8.59: NULL khi lenh khong tach dai
           ${ngayKy} AS Ngay,              -- v8.61: ngay QC; v10.86a: lenh tron goi lay ngay nhap kho cuoi
           ${laTronGoi} AS LaGiaoTronGoi,  -- v10.86a: man hinh noi ro vi sao con so nay khong phai SL nhan
           ISNULL(ct.SoLuong,0) AS SoLuongGiao,   -- v9.52: SL GIAO (ghi o Giao gia cong GC) — chi de doi chieu, KHONG vao tien
           ${slTinhTien} AS SoLuongNhan,
           ISNULL(dhg.DonGia, hm.DonGiaMacDinh) AS DonGia,
           ${/* 🔴 ROUND CHỈ áp cho nhánh trọn gói (SL chia tỷ lệ mới có phần thập phân). Nhánh cũ giữ
                 NGUYÊN biểu thức từng ký tự — thêm ROUND vào đó là âm thầm đổi số lẻ của tiền đang
                 chạy thật, đúng thứ CLAUDE.md §5 cấm (bài học "làm tròn nghìn rò vào phiếu lương"). */''}
           ${dungNhanhMoi
             ? `CASE WHEN ${laTronGoi} = 1
                     THEN ROUND(${slTinhTien} * ISNULL(ISNULL(dhg.DonGia, hm.DonGiaMacDinh),0), 2)
                     ELSE ISNULL(ct.SoLuongNhan,0) * ISNULL(ISNULL(dhg.DonGia, hm.DonGiaMacDinh),0) END`
             : `ISNULL(ct.SoLuongNhan,0) * ISNULL(ISNULL(dhg.DonGia, hm.DonGiaMacDinh),0)`} AS ThanhTien
    FROM DonHangChiTietNhaGiaCong ct
    JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = ct.NhaGiaCongID
    JOIN DonHangSanXuat d ON d.DonHangID = ct.DonHangID
    ${dungNhanhMoi ? 'LEFT JOIN knTong ON knTong.DonHangID = ct.DonHangID\n    LEFT JOIN tgc ON tgc.DonHangID = ct.DonHangID' : ''}
    LEFT JOIN HangMucGiaCong hm ON hm.HangMucGiaCongID = ct.HangMucGiaCongID
    LEFT JOIN DonHangDaiSize ds ON ds.ID = ct.DaiSizeID
    /* ⚠️ v8.60 — DON GIA THEO DAI SIZE. Nguyen xac nhan don gia KHAC nhau giua cac dai.
       Thu tu uu tien, DUNG 3 BUOC, khong duoc doi:
         1. dong don gia khop DUNG dai cua dong giao  (x.DaiSizeID = ct.DaiSizeID)
         2. khong co -> dong don gia DaiSizeID IS NULL, nghia la "ap cho moi dai"
         3. khong co nua -> khong co gia (NULL) -> rot xuong hm.DonGiaMacDinh nhu cu
       ORDER BY dat dong khop dai LEN TRUOC (CASE ... THEN 0 ELSE 1). Bo mot chu trong ORDER BY nay
       la TOP 1 lay nham gia cua dai khac — tien sai ma khong co dau hieu gi.
       ⚠️ TUYET DOI khong lay gia cua MOT dai khac de thay the (cung tinh than voi khoi in theu
       ben duoi: "CO Y khong lay tong thay the"). */
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangHangMucGiaCong x
                 WHERE x.HangMucGiaCongID = ct.HangMucGiaCongID AND x.DonHangID = ct.DonHangID
                   AND (x.DaiSizeID = ct.DaiSizeID OR x.DaiSizeID IS NULL)
                 ORDER BY CASE WHEN x.DaiSizeID IS NOT NULL THEN 0 ELSE 1 END,
                          ISNULL(x.TenPhieu, N''), x.ID) dhg
    ${/* 🔴 v10.86a — ĐỔI TỪ `CROSS APPLY` SANG `OUTER APPLY`, và cổng gác chuyển xuống WHERE.
          BẮT BUỘC phải đổi: `CROSS APPLY … HAVING COUNT(*) > 0` loại thẳng mọi lệnh chưa qua QC, mà
          lệnh giao gia công trọn gói KHÔNG BAO GIỜ qua QC ⇒ biến mất khỏi cả bảng lương lẫn công nợ.
          Nhánh CŨ không đổi hành vi một li: `congGac` của lệnh cắt ở nhà chính là
          `qc.NgayQC IS NOT NULL AND SoLuongNhan > 0` — đúng hai điều kiện mà cặp CROSS APPLY + WHERE
          cũ áp. Máy chủ chưa chạy migration_v929 ⇒ `dungNhanhMoi = false` ⇒ câu trở về y như cũ. */''}
    ${dungNhanhMoi ? OUTER_APPLY_NGAY_QC('ct') : APPLY_NGAY_QC('ct')}
    WHERE ${congGac}${dieuKienKy(ngayKy, ky)}
    ORDER BY ncc.TenNha, d.MaDH`)).recordset;
}

async function loadInThe(pool, sql, ky) {
  const coHM = (await pool.request().query("SELECT COL_LENGTH('DonHangNhaInTheu','HangMucInThe') AS c")).recordset[0].c != null;
  const hmCol = coHM ? 'it.HangMucInThe' : "CAST(NULL AS NVARCHAR(200))";
  const rq = themThamSoKy(pool.request(), sql, ky);
  return (await rq.query(`
    SELECT ncc.NhaGiaCongID, ncc.TenNha, d.MaDH, d.TenSanPham,
           qc.NgayQC AS Ngay,              -- v8.61: NGAY QC, khong con la it.CreatedAt
           ${hmCol} AS HangMucInThe,
           ISNULL(it.SoLuongGiao,0) AS SoLuongGiao,   -- v9.52: SL GIAO (Giao in theu GIT) — chi de doi chieu
           ISNULL(it.SoLuongNhan,0) AS SoLuongNhan,
           CASE WHEN LTRIM(RTRIM(ISNULL(${hmCol}, N''))) <> N'' THEN ISNULL(hm.DonGia, 0)
                ELSE ISNULL(dg.TongDonGia, 0) END AS DonGia,
           ISNULL(it.SoLuongNhan,0) *
             CASE WHEN LTRIM(RTRIM(ISNULL(${hmCol}, N''))) <> N'' THEN ISNULL(hm.DonGia, 0)
                  ELSE ISNULL(dg.TongDonGia, 0) END AS ThanhTien,
           CASE WHEN LTRIM(RTRIM(ISNULL(${hmCol}, N''))) <> N'' AND hm.DonGia IS NULL THEN 1 ELSE 0 END AS ThieuDonGia
    FROM DonHangNhaInTheu it
    JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = it.NhaInID
    JOIN DonHangSanXuat d ON d.DonHangID = it.DonHangID
    OUTER APPLY (SELECT SUM(x.DonGia) AS TongDonGia FROM DonHangDonGiaInThe x
                 WHERE x.DonHangID = it.DonHangID
                   AND ISNULL(x.TenPhieu, N'') = (SELECT MIN(ISNULL(y.TenPhieu, N'')) FROM DonHangDonGiaInThe y WHERE y.DonHangID = it.DonHangID)) dg
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangDonGiaInThe x
                 WHERE x.DonHangID = it.DonHangID
                   AND LTRIM(RTRIM(ISNULL(x.Ten, N''))) = LTRIM(RTRIM(ISNULL(${hmCol}, N'')))
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) hm
    ${APPLY_NGAY_QC('it')}
    WHERE ISNULL(it.SoLuongNhan,0) > 0${dieuKienKy(null, ky)}
    ORDER BY ncc.TenNha, d.MaDH`)).recordset;
}

/* Gom theo NHA (mot nha co the lam ca gia cong va in theu — cung bang danh muc NhaGiaCong). */
function tongHopTheoNha(rows) {
  const m = {};
  (rows || []).forEach(r => {
    const k = r.NhaGiaCongID;
    if (!m[k]) m[k] = { NhaGiaCongID: k, TenNha: r.TenNha, SoLuongGiao: 0, SoLuongNhan: 0, ThanhTien: 0 };
    m[k].SoLuongGiao += Number(r.SoLuongGiao) || 0;   // v9.52: tong SL giao de doi chieu voi SL nhan
    m[k].SoLuongNhan += Number(r.SoLuongNhan) || 0;
    m[k].ThanhTien += Number(r.ThanhTien) || 0;
  });
  return Object.values(m);
}

// v9.02: export APPLY_NGAY_QC + bieuThucNgayKy de payroll.js (la/dong goi, trai vai cat) dung CHUNG
// mot cach tim ngay QC — khong chep tay khoi CROSS APPLY lan thu ba.
module.exports = { loadGiaCong, loadInThe, tongHopTheoNha, APPLY_NGAY_QC, OUTER_APPLY_NGAY_QC, bieuThucNgayKy };
