/* ================================================================================================
   RÀ SOÁT + ĐIỀU CHỈNH CÁC CÔNG ĐOẠN SAU CẮT ĐÃ GHI VƯỢT SỔ CẮT                            v10.08
   ------------------------------------------------------------------------------------------------
   Nguyen 24/11/2026: *"Viết câu lệnh rà soát lại các lệnh mà có công đoạn nhập số lượng lớn hơn sổ
   cắt, điều chỉnh về theo số lượng sổ cắt. Nhất là công đoạn QC để tính lương."*

   Gate v10.08 chỉ chặn từ nay trở đi. Số đã ghi vượt TRƯỚC ĐÓ vẫn nằm trong CSDL — CLI này đi dọn.

   Chạy TRONG thư mục backend:

     node utils/ra_soat_vuot_so_cat.js                 -> XEM TRƯỚC, KHÔNG ghi gì (mặc định)
     node utils/ra_soat_vuot_so_cat.js --qc            -> chỉ công đoạn QC (ăn vào lương)
     node utils/ra_soat_vuot_so_cat.js --lenh DH2609111
     node utils/ra_soat_vuot_so_cat.js --chi-tiet      -> in từng dòng màu/dải + từng đợt sẽ sửa
     node utils/ra_soat_vuot_so_cat.js --ghi           -> 🔴 GHI THẬT (backup + transaction)

   ============================ NGUYÊN TẮC AN TOÀN ============================
   1) KHÔNG có `--ghi` thì TUYỆT ĐỐI không đụng vào CSDL.
   2) Đo bằng ĐÚNG mấy hàm của phần mềm (`routes/qlsx.js` → `__raSoat`) + bộ tính trần
      `utils/tranSauCat.js`. KHÔNG viết lại công thức sổ cắt bằng SQL: lọc cây chính, hệ số từng bàn,
      quy tắc "đợt nào đang được tính" đã sai 3 lần khi bị chép tay.
   3) CHỈ GIẢM, không bao giờ tăng. Cắt phần thừa từ ĐỢT MỚI NHẤT lùi dần — đợt mới nhất là lần gõ
      thừa gần nhất, giữ lịch sử cũ nguyên vẹn. Không chia tỉ lệ (chia tỉ lệ là sửa cả những đợt đúng).
   4) ⛔ LỆNH TÁCH **MẪU** (biến thể cùng dải, cắt CHUNG một bàn): CHỈ LIỆT KÊ, KHÔNG tự sửa. Trần là
      của CẢ MÀU dùng chung giữa các mẫu, nên cắt bớt mẫu nào là quyết định nghiệp vụ, máy không đoán.
   5) Trước khi ghi: lưu giá trị cũ ra backend/backup/ (1 .json + 1 .sql hoàn tác).
   6) Toàn bộ ghi trong MỘT transaction — lỗi giữa chừng rollback sạch.

   🔴 ẢNH HƯỞNG (đọc trước khi dùng --ghi):
     · QC: "SL hoàn thành" của lệnh giảm ⇒ **giá thành / đơn giá công đoạn theo lệnh và lương khoán
       đọc theo số này sẽ đổi**. Đó chính là lý do Nguyen muốn dọn — nhưng tháng lương ĐÃ CHỐT thì
       con số in ra trước đó không tự sửa theo. Rà xong nên đối chiếu lại bảng lương các tháng liên quan.
     · Đóng gói / Kho nhập: đổi số liệu báo cáo sản lượng. (Kho nhập của QLSX KHÔNG ghi tồn kho —
       tồn kho đi đường Phiếu nhập kho hàng hoá, xem ghi chú v6.91 — nên tồn kho KHÔNG bị đụng.)
     · May: đổi SL luỹ kế công đoạn May; lương khoán may tính theo `PhanCongMay` (bảng khác) nên
       KHÔNG bị CLI này đụng tới.
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const { sql, getPool } = require('../db');
const tranSauCat = require('./tranSauCat');
/* Lấy đúng bộ hàm đo của phần mềm. require routes/qlsx.js chỉ dựng router (không mở cổng). */
const qlsx = require('../routes/qlsx');
const RS = qlsx.__raSoat;

const so = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const fmt = (n) => Math.round(so(n)).toLocaleString('vi-VN');

function docThamSo() {
  const args = process.argv.slice(2);
  const ts = { ghi: false, chiTiet: false, chiQC: false, lenh: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--ghi') ts.ghi = true;
    else if (a === '--chi-tiet') ts.chiTiet = true;
    else if (a === '--qc') ts.chiQC = true;
    else if (a === '--lenh') ts.lenh = args[++i];
    else if (a.startsWith('--')) console.log('Bo qua tuy chon la: ' + a);
  }
  return ts;
}

async function main() {
  const ts = docThamSo();
  if (!RS || typeof RS.getCatMauList !== 'function') {
    console.log('LOI: routes/qlsx.js chua export __raSoat — copy ban qlsx.js v10.08 sang roi chay lai.');
    process.exit(1);
  }
  const pool = await getPool();

  console.log('='.repeat(90));
  console.log('RA SOAT: cong doan SAU CAT ghi VUOT so cat  (' + (ts.ghi ? '*** GHI THAT ***' : 'XEM TRUOC, khong ghi gi') + ')');
  if (ts.chiQC) console.log('Pham vi: CHI cong doan QC');
  if (ts.lenh) console.log('Pham vi: CHI lenh ' + ts.lenh);
  console.log('='.repeat(90));

  const catStageId = await RS.getCatStageId(pool);
  if (!catStageId) { console.log('Khong tim thay cong doan CAT trong CongDoanSanXuat.'); process.exit(1); }
  const stages = (await pool.request().query(
    'SELECT StageID, MaCongDoan, TenCongDoan, ThuTu FROM CongDoanSanXuat ORDER BY ThuTu')).recordset;
  const thuTuCat = (stages.find(s => Number(s.StageID) === Number(catStageId)) || {}).ThuTu;
  let sauCat = stages.filter(s => Number(s.ThuTu) > Number(thuTuCat));
  if (ts.chiQC) sauCat = sauCat.filter(s => String(s.MaCongDoan).toUpperCase() === 'QC');
  if (!sauCat.length) { console.log('Khong co cong doan nao sau Cat (hoac --qc khong khop).'); process.exit(0); }
  console.log('Cong doan sau Cat se ra soat: ' + sauCat.map(s => s.MaCongDoan).join(', '));

  /* Chỉ xét lệnh ĐÃ CÓ sổ cắt — lệnh chưa cắt thì không có mốc để so (cùng luật với gate v10.08). */
  const dsLenh = (await pool.request().input('cat', sql.Int, catStageId)
    .input('lenh', sql.NVarChar(100), ts.lenh || null).query(`
      SELECT d.DonHangID, d.MaDH, d.TenSanPham
      FROM DonHangSanXuat d
      WHERE EXISTS (SELECT 1 FROM TienDoSanXuat t WHERE t.DonHangID = d.DonHangID AND t.StageID = @cat)
        AND (@lenh IS NULL OR d.MaDH = @lenh)
      ORDER BY d.DonHangID`)).recordset;
  console.log(`So lenh co so cat: ${dsLenh.length}\n`);

  const viec = [];          // { lenh, stage, dong[], sua[] }
  const boQuaTachMau = [];  // lệnh tách MẪU — chỉ liệt kê
  let daQuet = 0;

  for (const lenh of dsLenh) {
    daQuet++;
    if (daQuet % 50 === 0) process.stdout.write(`   ... da quet ${daQuet}/${dsLenh.length} lenh\r`);
    const catMauList = await RS.getCatMauList(pool, lenh.DonHangID, catStageId);
    if (!catMauList.length) continue;
    const daiList = await RS.getDaiSizeList(pool, lenh.DonHangID);
    const tachMau = tranSauCat.laTachMau(daiList);

    for (const st of sauCat) {
      const ids = await RS.effectiveTienDoIds(pool, lenh.DonHangID, st.StageID);
      if (!ids.length) continue;
      /* Đọc TỪNG BẢN GHI chi tiết (không gộp) — cần biết cắt bớt ở đợt nào. */
      const rows = (await pool.request().query(`
        SELECT ct.ID, ct.TienDoID, ct.MauSacID, ct.DaiSizeID, ct.SoLuongLuyKe, td.NgayGhiNhan
        FROM TienDoChiTietMau ct JOIN TienDoSanXuat td ON td.TienDoID = ct.TienDoID
        WHERE ct.TienDoID IN (${ids.map(Number).filter(Number.isInteger).join(',') || '0'})
        ORDER BY ct.TienDoID, ct.ID`)).recordset;
      if (!rows.length) continue;

      /* Gộp theo dòng (màu|dải) đúng như gate. Lệnh tách MẪU thì trần dùng chung cả màu ⇒ gộp theo màu. */
      const theoKhoa = new Map();
      rows.forEach(r => {
        const k = tranSauCat.khoaDong(r.MauSacID, r.DaiSizeID, tachMau);
        const ct = catMauList.find(c => String(c.MauSacID) === String(r.MauSacID));
        if (!ct) return;                                   // màu không có trong sổ cắt ⇒ bỏ qua
        const dai = daiList.find(x => String(x.ID) === String(r.DaiSizeID)) || null;
        const d = theoKhoa.get(k) || {
          khoa: k, mauSacId: r.MauSacID, tenMau: ct.TenMau || ('#' + r.MauSacID),
          tenDai: tachMau ? `(chung ${daiList.length} mẫu)` : (dai ? dai.TenDai : ''),
          tran: tranSauCat.tranCuaDong(ct, dai, daiList, tachMau), daGhi: 0, ban: []
        };
        d.daGhi += so(r.SoLuongLuyKe);
        d.ban.push(r);
        theoKhoa.set(k, d);
      });

      const dongVuot = Array.from(theoKhoa.values()).filter(d => d.daGhi > d.tran);
      if (!dongVuot.length) continue;
      if (tachMau) { boQuaTachMau.push({ lenh, st, dongVuot }); continue; }   // nguyên tắc 4

      /* Cắt phần thừa từ ĐỢT MỚI NHẤT lùi dần (nguyên tắc 3). */
      const sua = [];
      dongVuot.forEach(d => {
        let thua = d.daGhi - d.tran;
        d.ban.slice().sort((a, b) => b.TienDoID - a.TienDoID || b.ID - a.ID).forEach(r => {
          if (thua <= 0) return;
          const cu = so(r.SoLuongLuyKe);
          if (cu <= 0) return;
          const bot = Math.min(thua, cu);
          sua.push({ ID: r.ID, TienDoID: r.TienDoID, NgayGhiNhan: r.NgayGhiNhan,
                     tenMau: d.tenMau, tenDai: d.tenDai, cu, moi: cu - bot });
          thua -= bot;
        });
      });
      if (sua.length) viec.push({ lenh, st, dongVuot, sua });
    }
  }
  process.stdout.write(' '.repeat(60) + '\r');

  // ------------------------------------------------------------------ bảng xem trước
  if (!viec.length && !boQuaTachMau.length) {
    console.log('✓ Khong co lenh nao ghi vuot so cat. Khong co gi de sua.');
    process.exit(0);
  }
  if (viec.length) {
    console.log('-'.repeat(90));
    console.log('SE DIEU CHINH (giam ve dung so cat):');
    console.log('  ' + 'LENH'.padEnd(16) + 'CD'.padEnd(5) + 'DONG (mau / dai)'.padEnd(34)
      + 'DA GHI'.padStart(10) + 'SO CAT'.padStart(10) + 'GIAM'.padStart(10));
    viec.forEach(v => v.dongVuot.forEach(d => {
      console.log('  ' + String(v.lenh.MaDH).slice(0, 15).padEnd(16)
        + String(v.st.MaCongDoan).padEnd(5)
        + (d.tenMau + (d.tenDai ? ' / ' + d.tenDai : '')).slice(0, 33).padEnd(34)
        + fmt(d.daGhi).padStart(10) + fmt(d.tran).padStart(10) + ('-' + fmt(d.daGhi - d.tran)).padStart(10));
    }));
    if (ts.chiTiet) {
      console.log('\nTUNG DOT SE SUA (TienDoChiTietMau.ID):');
      viec.forEach(v => v.sua.forEach(s => {
        const ng = s.NgayGhiNhan ? new Date(s.NgayGhiNhan).toLocaleDateString('vi-VN') : '';
        console.log(`  ${v.lenh.MaDH} · ${v.st.MaCongDoan} · ${s.tenMau}${s.tenDai ? ' / ' + s.tenDai : ''}`
          + ` · dot #${s.TienDoID} (${ng}) · ID ${s.ID}: ${fmt(s.cu)} -> ${fmt(s.moi)}`);
      }));
    }
    /* Tóm tắt THEO CÔNG ĐOẠN — QC in riêng vì nó ăn vào lương. */
    const theoCD = new Map();
    viec.forEach(v => {
      const t = theoCD.get(v.st.MaCongDoan) || { soLenh: new Set(), giam: 0, soDot: 0 };
      t.soLenh.add(v.lenh.MaDH);
      t.giam += v.dongVuot.reduce((s, d) => s + (d.daGhi - d.tran), 0);
      t.soDot += v.sua.length;
      theoCD.set(v.st.MaCongDoan, t);
    });
    console.log('\n' + '-'.repeat(90));
    [...theoCD.entries()].forEach(([ma, t]) => {
      const nhan = ma === 'QC' ? '🔴 QC (AN VAO LUONG / GIA THANH)' : ma;
      console.log(`${nhan}: ${t.soLenh.size} lenh, ${t.soDot} dot, giam tong ${fmt(t.giam)} cai`);
    });
  }
  if (boQuaTachMau.length) {
    console.log('\n⛔ KHONG TU SUA — lenh tach MAU (cac mau cat CHUNG mot ban, tran dung chung):');
    boQuaTachMau.forEach(x => x.dongVuot.forEach(d =>
      console.log(`  ${x.lenh.MaDH} · ${x.st.MaCongDoan} · ${d.tenMau}: da ghi ${fmt(d.daGhi)} / so cat ${fmt(d.tran)}`)));
    console.log('  => Vao Ghi nhan tien do, sua tay cho tung mau (chia bao nhieu cho mau nao la quyet dinh nghiep vu).');
  }

  if (!ts.ghi) {
    console.log('\n' + '='.repeat(90));
    console.log('DAY CHI LA XEM TRUOC — CHUA GHI GI VAO DATABASE.');
    console.log('Doc ky bang tren (nhat la dong QC), thay dung roi thi chay lai kem  --ghi');
    console.log('Muon xem tung dot se sua:  --chi-tiet');
    process.exit(0);
  }
  if (!viec.length) { console.log('\nKhong co dong nao de ghi (chi co lenh tach MAU — phai sua tay).'); process.exit(1); }

  // ------------------------------------------------------------------ backup
  const thuMuc = path.join(__dirname, '..', 'backup');
  if (!fs.existsSync(thuMuc)) fs.mkdirSync(thuMuc, { recursive: true });
  const d = new Date();
  const dau = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    + `_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
  const fJson = path.join(thuMuc, `vuot_so_cat_truoc_khi_sua_${dau}.json`);
  const fSql = path.join(thuMuc, `hoan_tac_vuot_so_cat_${dau}.sql`);
  const tatCaSua = [];
  viec.forEach(v => v.sua.forEach(s => tatCaSua.push({
    MaDH: v.lenh.MaDH, DonHangID: v.lenh.DonHangID, CongDoan: v.st.MaCongDoan,
    ChiTietMauID: s.ID, TienDoID: s.TienDoID, TenMau: s.tenMau, TenDai: s.tenDai, SoCu: s.cu, SoMoi: s.moi
  })));
  fs.writeFileSync(fJson, JSON.stringify({ thoiGian: d.toISOString(), soDong: tatCaSua.length, dong: tatCaSua }, null, 2), 'utf8');
  fs.writeFileSync(fSql, ['-- HOAN TAC lan dieu chinh vuot so cat ' + d.toISOString(),
    '-- Chay TOAN BO file nay de tra SL ve nhu truoc.', '']
    .concat(tatCaSua.map(x => `UPDATE TienDoChiTietMau SET SoLuongLuyKe = ${Math.round(x.SoCu)} WHERE ID = ${x.ChiTietMauID};   -- ${x.MaDH} ${x.CongDoan} ${x.TenMau}`))
    .join('\n'), 'utf8');
  console.log('\nDa luu backup:');
  console.log('   ' + fJson);
  console.log('   ' + fSql + '   <- chay file nay de HOAN TAC');

  // ------------------------------------------------------------------ ghi thật
  const tran = new sql.Transaction(pool);
  await tran.begin();
  let daSua = 0;
  try {
    for (const x of tatCaSua) {
      /* `AND SoLuongLuyKe = @cu`: ai đó vừa sửa dòng này giữa lúc xem trước và lúc ghi thì BỎ QUA,
         không ghi đè số mới của họ. Số lệch sẽ được báo ở cuối. */
      const kq = await new sql.Request(tran)
        .input('id', sql.Int, x.ChiTietMauID).input('cu', sql.Int, Math.round(x.SoCu)).input('moi', sql.Int, Math.round(x.SoMoi))
        .query('UPDATE TienDoChiTietMau SET SoLuongLuyKe = @moi WHERE ID = @id AND SoLuongLuyKe = @cu');
      daSua += (kq && kq.rowsAffected && kq.rowsAffected[0]) || 0;
    }
    await tran.commit();
  } catch (err) {
    try { await tran.rollback(); } catch (e) { /* mất kết nối thì rollback cũng ném — giữ lỗi gốc */ }
    console.error('\nLOI khi ghi — DA ROLLBACK, database khong thay doi gi.');
    throw err;
  }
  console.log('\n' + '='.repeat(90));
  console.log(`XONG. Da dieu chinh ${daSua}/${tatCaSua.length} dong.`);
  if (daSua !== tatCaSua.length) console.log('⚠ Lech so voi xem truoc — co dong vua duoc nguoi khac sua trong luc do (da bo qua, khong ghi de).');
  console.log('Doi chieu: chay lai chinh CLI nay (khong --ghi) — phai bao "khong co lenh nao ghi vuot".');
  console.log('🔴 QC da doi ⇒ RA SOAT LAI GIA THANH / BANG LUONG cac thang lien quan.');
  console.log('Hoan tac neu sai: chay ' + fSql);
  process.exit(0);
}

main().catch(err => { console.error('\nLOI:', err.message); console.error(err); process.exit(1); });
