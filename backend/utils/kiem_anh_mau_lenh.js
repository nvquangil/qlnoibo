/* ================================================================================================
   kiem_anh_mau_lenh.js — bo tu kiem v10.44 (ANH THEO MAU CUA LENH · MA/TEN SP O DON GIA CONG DOAN MAY ·
   NHAP KHO / THE KHO TU NHAY THEO LENH).

   Chay:  cd /d D:\QLSX  &&  node backend\utils\kiem_anh_mau_lenh.js        (KHONG can CSDL)

   Kiem HANH VI truoc: require that utils/anhMauLenh.js, goi ham that voi POOL GIA (ghi lai cau SQL + tra
   recordset dung dang), so chuoi sau cung. KHONG cham CSDL. Canh gac 20 giay; kiem async dang ky choKiem.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const canhGac = setTimeout(() => { console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI'); process.exit(1); }, 20000);
canhGac.unref && canhGac.unref();

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const dangCho = new Set();
function choKiem(ten, p) { dangCho.add(ten); return p.finally(() => dangCho.delete(ten)); }
function boCommentJs(s) {
  let r = '', i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c; r += c; i++;
      while (i < n) { if (s[i] === '\\') { r += s[i] + (s[i + 1] || ''); i += 2; continue; } r += s[i]; if (s[i] === q) { i++; break; } i++; }
      continue;
    }
    if (c === '/' && s[i + 1] === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    r += c; i++;
  }
  return r;
}

/* ===== doc het file o DAU (TDZ) ===== */
const uAM = doc('backend', 'utils', 'anhMauLenh.js');
const uAL = doc('backend', 'utils', 'anhLenhSX.js');
const rQ = doc('backend', 'routes', 'qlsx.js');
const rNK = doc('backend', 'routes', 'nhapkho.js');
const rKH = doc('backend', 'routes', 'khohang.js');
const rTL = doc('backend', 'routes', 'tailieukythuat.js');
const fQ = doc('frontend', 'js', 'module.qlsx.js');
const fNK = doc('frontend', 'js', 'module.nhapkho.js');
const fKH = doc('frontend', 'js', 'module.khohang.js');
const fTL = doc('frontend', 'js', 'module.tailieukythuat.js');
const mig = doc('database', 'migration_v918.sql');
const idx = doc('frontend', 'index.html');
const mHtml = doc('frontend', 'm.html');
const rQS = boCommentJs(rQ), rNKS = boCommentJs(rNK), rKHS = boCommentJs(rKH), rTLS = boCommentJs(rTL), uAMS = boCommentJs(uAM);

console.log('\n=== 1. FILE + BIEN DICH ===');
kiem('co backend/utils/anhMauLenh.js', uAM.length > 2000, uAM.length);
kiem('co database/migration_v918.sql', mig.length > 800, mig.length);
for (const [ten, src] of [['anhMauLenh.js', uAM], ['anhLenhSX.js', uAL], ['qlsx.js', rQ], ['nhapkho.js', rNK], ['khohang.js', rKH], ['tailieukythuat.js', rTL], ['module.qlsx.js', fQ], ['module.nhapkho.js', fNK], ['module.khohang.js', fKH], ['module.tailieukythuat.js', fTL]]) {
  try { new vm.Script(src.replace(new RegExp(String.fromCharCode(0), 'g'), ''), { filename: ten }); dat++; console.log('  ✓ ' + ten + ' bien dich duoc'); }
  catch (e) { sai++; console.log('  ❌ ' + ten + ' VO CU PHAP: ' + e.message); }
}

console.log('\n=== 2. utils/anhMauLenh.js — HANH VI voi pool gia ===');
/* Pool gia: .request().input(...).input(...).query(sql) — ghi cau SQL, tra recordset theo ham `traLoi(sql, inputs)`. */
function poolGia(traLoi) {
  const daChay = [];
  const pool = { request: () => {
    const inputs = {};
    const rq = { input: (k, t, v) => { inputs[k] = v === undefined ? t : v; return rq; }, query: async (q) => { daChay.push({ q, inputs: Object.assign({}, inputs) }); return traLoi(q, inputs) || { recordset: [], rowsAffected: [0] }; } };
    return rq;
  } };
  return { pool, daChay };
}
let AM = null, AL = null;
try { AL = require('./anhLenhSX'); AM = require('./anhMauLenh'); dat++; console.log('  ✓ require duoc (khong can CSDL)'); }
catch (e) { sai++; console.log('  ❌ require SAP: ' + e.message); }
if (AM && AL) {
  kiem('🔴 export ĐỦ 6 hàm (ba route gọi qua require(...).<ten> — thiếu một là NÉM ĐỒNG BỘ, .catch() khong do)', ['coBang', 'coCotTenHoaDonSP', 'anhMauCuaLenh', 'luuAnhMauLenh', 'goiYTheKhoTuLenh', 'timHoacTaoMau'].every(k => typeof AM[k] === 'function'));
  /* v10.44b: nhánh CHƯA CÓ CỘT TenHoaDonSP phải chạy TRƯỚC mọi thứ (cờ _coTenHDSP nhớ true là không quay lại được). */
  const pChuaCot = poolGia((q) => {
    if (/COL_LENGTH\('dbo\.DonHangSanXuat', 'TenHoaDonSP'\)/.test(q)) return { recordset: [{ c: null }] };
    if (/COL_LENGTH\('TheKhoHangHoa', 'TenHoaDon'\)/.test(q)) return { recordset: [{ co: 0 }] };
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: null }] };
    if (/FROM DonHangSanXuat WHERE DonHangID = @id/.test(q)) return { recordset: [{ DonHangID: 1, MaDH: 'DH1', TenSanPham: 'Áo', TenSanPhamTem: null, MaSanPham: null, AnhSanPham: null }] };
    return { recordset: [] };
  });
  choKiem('goiYTheKhoTuLenh chua chay v918', AM.goiYTheKhoTuLenh(pChuaCot.pool, 1).then(g => {
    kiem('🔴 CHƯA chạy v918/v690: câu SELECT lệnh KHÔNG chọn cột TenHoaDonSP, câu thẻ kho dùng CAST(NULL…) AS TenHoaDon ⇒ không Msg 207',
      pChuaCot.daChay.some(x => /FROM DonHangSanXuat WHERE DonHangID = @id/.test(x.q) && !/TenHoaDonSP/.test(x.q))
      && pChuaCot.daChay.some(x => /FROM TheKhoHangHoa/.test(x.q) && /CAST\(NULL AS NVARCHAR\(255\)\) AS TenHoaDon/.test(x.q)));
    kiem('chưa có cột => tenHoaDon / tenHoaDonSP = null, các ô khác vẫn chạy', g && g.tenHoaDon === null && g.tenHoaDonSP === null, g && g.tenHoaDon);
  }).catch(e => kiem('goiYTheKhoTuLenh (chua co cot) nem loi', false, e.message)));
  kiem('anhLenhSX export datCoAnhMau; COT_ANH_LENH CHUA co bac DonHangAnhMau khi chua bat co', typeof AL.datCoAnhMau === 'function' && !/DonHangAnhMau/.test(AL.COT_ANH_LENH('d')));

  /* 2a. coBang: chua co bang => false, SQL cu khong doi; co bang => true va COT_ANH_LENH them bac anh mau */
  /* TUAN TU: "chua co" roi moi "co" — co bang nho o module-level, chay song song la ket qua phu thuoc thu tu microtask. */
  const p0 = poolGia((q) => /OBJECT_ID\('dbo\.DonHangAnhMau'/.test(q) ? { recordset: [{ id: null }] } : null);
  const p1 = poolGia((q) => /OBJECT_ID\('dbo\.DonHangAnhMau'/.test(q) ? { recordset: [{ id: 123 }] } : null);
  const sauCoBang = AM.coBang(p0.pool).then(co => {
    kiem('🔴 chua chay v918 => coBang=false, KHONG nho (lan sau hoi lai)', co === false);
    kiem('chua co bang => COT_ANH_LENH y nhu cu (khong tham chieu DonHangAnhMau => khong Msg 208)', !/DonHangAnhMau/.test(AL.COT_ANH_LENH('d')));
    return AM.coBang(p0.pool);
  }).then(co2 => {
    kiem('chua co bang => lan hoi sau van hoi lai CSDL (khong nho false)', co2 === false && p0.daChay.length === 2, p0.daChay.length);
    return AM.coBang(p1.pool);
  }).then(co => {
    const cot = AL.COT_ANH_LENH('d');
    kiem('🔴 da co bang => coBang=true va COT_ANH_LENH co bac "(SELECT TOP 1 am.LinkAnh FROM DonHangAnhMau …)" GIUA the kho va AnhSanPham — LONG ISNULL (ISNULL chi nhan 2 doi so)',
      co === true && /ORDER BY h\.MaHangID DESC\), ISNULL\(\(SELECT TOP 1 am\.LinkAnh FROM DonHangAnhMau am WHERE am\.DonHangID = d\.DonHangID ORDER BY am\.ThuTu, am\.ID\), d\.AnhSanPham\)\) AS Anh/.test(cot));
    /* HANH VI: dem doi so cua MOI ISNULL( trong cot — khong duoc co ISNULL ba doi so (Msg 174). Dem dau phay o tang 0 ben trong moi ISNULL. */
    const demDoiSo = (s, tu) => { let sau = 0, n = 1; for (let i = tu; i < s.length; i++) { const c = s[i]; if (c === '(') sau++; else if (c === ')') { if (sau === 0) return n; sau--; } else if (c === ',' && sau === 0) n++; } return n; };
    let okIsnull = true, idx = -1;
    while ((idx = cot.indexOf('ISNULL(', idx + 1)) >= 0) { if (demDoiSo(cot, idx + 'ISNULL('.length) !== 2) okIsnull = false; }
    kiem('🔴 moi ISNULL( trong COT_ANH_LENH dung 2 doi so (dem bang cach quet ngoac)', okIsnull);
    return AM.coBang(p1.pool);
  }).then(() => kiem('da co bang => NHO, khong hoi lai CSDL', p1.daChay.length === 1, p1.daChay.length));
  choKiem('coBang', sauCoBang.catch(e => kiem('coBang nem loi', false, e.message)));

  /* 2b. anhMauCuaLenh: HOP hai nguon, uu tien anh lenh, roi anh vai; thu tu */
  const p2 = poolGia((q) => {
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: 1 }] };
    if (/FROM MauSac ms/.test(q) || /JOIN MauSac ms/.test(q)) return { recordset: [
      { MauSacID: 5, TenMau: 'Đỏ', AnhLenh: '/uploads/lenh9_mau5_1.jpg', ThuTuLenh: 0, AnhVai: '/uploads/vai_do.jpg' },
      { MauSacID: 7, TenMau: 'Xanh', AnhLenh: null, ThuTuLenh: null, AnhVai: '/uploads/vai_xanh.jpg' },
      { MauSacID: 9, TenMau: 'Trắng', AnhLenh: null, ThuTuLenh: null, AnhVai: null }] };
    return null;
  });
  choKiem('anhMauCuaLenh', sauCoBang.then(() => AM.anhMauCuaLenh(p2.pool, '9')).then(ds => {
    const sqlMau = (p2.daChay.find(x => /JOIN MauSac ms/.test(x.q)) || {}).q || '';
    kiem('🔴 SQL hop hai nguon: DonHangAnhMau UNION dong vai Chinh (Kieu = N\'Chính\'), OUTER APPLY anh vai, LEFT JOIN anh lenh',
      /SELECT MauSacID FROM DonHangAnhMau WHERE DonHangID = @id UNION/.test(sqlMau) && /ct\.Kieu = N'Chính' AND ct\.MauSacID IS NOT NULL/.test(sqlMau) && /OUTER APPLY/.test(sqlMau) && /LEFT JOIN DonHangAnhMau a ON a\.DonHangID = @id AND a\.MauSacID = m\.MauSacID/.test(sqlMau));
    kiem('🔴 uu tien anh LENH (DonHangAnhMau) hon anh VAI; mau khong anh van liet ke (LinkAnh null, Nguon null)',
      ds.length === 3 && ds[0].MauSacID === 5 && ds[0].LinkAnh === '/uploads/lenh9_mau5_1.jpg' && ds[0].Nguon === 'lenh'
      && ds[1].LinkAnh === '/uploads/vai_xanh.jpg' && ds[1].Nguon === 'vai' && ds[2].LinkAnh === null && ds[2].Nguon === null, ds);
    kiem('MauSacID ve la SO (Number), ThuTu co gia tri', ds.every(x => typeof x.MauSacID === 'number' && typeof x.ThuTu === 'number'));
  }).catch(e => kiem('anhMauCuaLenh nem loi', false, e.message)));
  choKiem('anhMauCuaLenh id xau', AM.anhMauCuaLenh(p2.pool, 'abc').then(ds => kiem('id khong hop le => [] (khong dong CSDL)', Array.isArray(ds) && ds.length === 0)));

  /* 2c. luuAnhMauLenh: kiem tra duong dan, mau lap, upsert + xoa mau bo anh; tenMau moi => tao mau */
  const p3 = poolGia((q, inp) => {
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: 1 }] };
    if (/SELECT MauSacID FROM MauSac WHERE TenMau = @t/.test(q)) return { recordset: inp.t === 'Hồng phấn' ? [] : [{ MauSacID: 77 }] };
    if (/FROM MauSac WHERE MaMau = @m/.test(q)) return { recordset: [] };
    if (/INSERT INTO MauSac/.test(q)) return { recordset: [{ MauSacID: 88 }] };
    if (/^DELETE FROM DonHangAnhMau/.test(q.trim())) return { recordset: [], rowsAffected: [2] };
    return { recordset: [], rowsAffected: [1] };
  });
  choKiem('luuAnhMauLenh', sauCoBang.then(() => AM.luuAnhMauLenh(p3.pool, 9, [
    { mauSacId: 5, linkAnh: '/uploads/lenh9_mau5_1.jpg' },
    { mauSacId: null, tenMau: 'Hồng phấn', linkAnh: '/uploads/lenh9_mau_2.jpg' },
    { mauSacId: 7, linkAnh: '' }   // bo anh => khong ghi, va bi xoa boi NOT IN
  ], 3)).then(kq => {
    const up = p3.daChay.filter(x => /UPDATE DonHangAnhMau SET LinkAnh = @a/.test(x.q));
    const del = p3.daChay.find(x => /^DELETE FROM DonHangAnhMau/.test(x.q.trim()));
    kiem('🔴 upsert "UPDATE … IF @@ROWCOUNT = 0 INSERT" cho TUNG dong co anh (2 dong), ThuTu 0,1, NguoiTaoID = user', up.length === 2 && up.every(x => /IF @@ROWCOUNT = 0 INSERT INTO DonHangAnhMau/.test(x.q)) && up[0].inputs.t === 0 && up[1].inputs.t === 1 && up[0].inputs.u === 3);
    kiem('🔴 ten mau MOI ("Hồng phấn") => tao MauSac (MaMau = chinh ten), dung ID moi 88', p3.daChay.some(x => /INSERT INTO MauSac/.test(x.q) && x.inputs.MaMau === 'Hồng phấn') && up[1].inputs.m === 88);
    kiem('🔴 xoa mau KHONG con anh: DELETE … WHERE DonHangID = @d AND MauSacID NOT IN (@g0,@g1) — chi bang DonHangAnhMau, KHONG dong vai', !!del && /AND MauSacID NOT IN \(@g0,@g1\)/.test(del.q) && !p3.daChay.some(x => /DELETE FROM DonHangChiTietVai/.test(x.q)));
    kiem('tra ve soMau = 2, soXoa = 2 (rowsAffected)', kq.soMau === 2 && kq.soXoa === 2, kq);
  }).catch(e => kiem('luuAnhMauLenh nem loi', false, e.message)));
  /* Cac truong hop LOI dung POOL RIENG — dung chung p3 thi dong hop le truoc khi nem van day UPDATE vao p3.daChay, lam sai dem o tren (ra chéo 1/12). */
  const poolLoi = () => poolGia((q) => /OBJECT_ID/.test(q) ? { recordset: [{ id: 1 }] } : { recordset: [], rowsAffected: [1] }).pool;
  choKiem('luuAnhMauLenh duong dan xau', sauCoBang.then(() => AM.luuAnhMauLenh(poolLoi(), 9, [{ mauSacId: 5, linkAnh: 'https://evil.com/x.jpg' }], 3)).then(() => kiem('duong dan ngoai /uploads/ phai bi tu choi', false), e => kiem('duong dan ngoai /uploads/ => tu choi', /không hợp lệ/.test(e.message))));
  choKiem('luuAnhMauLenh mau lap', sauCoBang.then(() => AM.luuAnhMauLenh(poolLoi(), 9, [{ mauSacId: 5, linkAnh: '/uploads/a.jpg' }, { mauSacId: 5, linkAnh: '/uploads/b.jpg' }], 3)).then(() => kiem('mau lap phai bi tu choi', false), e => kiem('cung mot mau hai anh => tu choi', /lặp/.test(e.message))));
  choKiem('luuAnhMauLenh thieu ten', sauCoBang.then(() => AM.luuAnhMauLenh(poolLoi(), 9, [{ mauSacId: null, tenMau: '  ', linkAnh: '/uploads/a.jpg' }], 3)).then(() => kiem('anh khong co mau phai bi tu choi', false), e => kiem('anh chua chon mau => tu choi', /chưa chọn màu/.test(e.message))));
  /* Nhanh CHUA CO BANG cua anhMauCuaLenh khong chay duoc o day (co bang nho module-level) — kiem NGUON: ORDER BY khong co hang so. */
  kiem('🔴 anhMauCuaLenh nhanh chua co v918: ORDER BY chi "ms.TenMau" (khong CASE hang / so 0 => Msg 108/408); dong vai SELECT DISTINCT', /ORDER BY \$\{co \? 'CASE WHEN a\.LinkAnh IS NOT NULL THEN 0 ELSE 1 END, a\.ThuTu, ' : ''\}ms\.TenMau`\);/.test(uAM) && /SELECT DISTINCT ct\.MauSacID FROM DonHangChiTietVai ct WHERE ct\.DonHangID = @id AND ct\.Kieu = N'Chính'/.test(uAM));
  /* bang chua co: coBang da nho TRUE (module-level) sau p1 — kiem thong diep bang cach doc nguon */
  kiem('chua chay v918 => luuAnhMauLenh noi ro "migration_v918" (doc nguon, co bang nho module-level nen khong goi that)', uAM.indexOf('Chưa chạy database\\\\migration_v918.sql') > 0);

  /* 2d. goiYTheKhoTuLenh: ma = MaSanPham, ten = TenSanPhamTem || TenSanPham, anh the kho uu tien, dau tien = anh dai dien */
  const p4 = poolGia((q, inp) => {
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: 1 }] };
    if (/COL_LENGTH\('dbo\.DonHangSanXuat', 'TenHoaDonSP'\)/.test(q)) return { recordset: [{ c: 255 }] };
    if (/COL_LENGTH\('TheKhoHangHoa', 'TenHoaDon'\)/.test(q)) return { recordset: [{ co: 1 }] };
    if (/FROM DonHangSanXuat WHERE DonHangID = @id/.test(q)) return { recordset: [{ DonHangID: 9, MaDH: 'DH2612001', TenSanPham: 'Áo khoác nỉ L1', TenSanPhamTem: 'Áo khoác nỉ bé trai', MaSanPham: 'bb1234', AnhSanPham: '/uploads/lenh.jpg', TenHoaDonSP: 'Áo khoác trẻ em (VAT)' }] };
    if (/FROM TheKhoHangHoa WHERE MaHang = @m/.test(q)) return { recordset: inp.m === 'BB1234' ? [{ MaHangID: 41, MaHang: 'BB1234', TenHang: 'Áo khoác nỉ BB (tên thẻ kho)', AnhDaiDien: null, LoaiRi: 6, DonViCoBan: 'Cái', DonViQuyDoi: 'Ri', TenHoaDon: null }] : [] };
    if (/FROM TheKhoChiTietMau WHERE MaHangID = @h/.test(q)) return { recordset: [{ MauSacID: 5, LinkAnh: '/uploads/thekho_do.jpg' }] };
    if (/JOIN MauSac ms/.test(q)) return { recordset: [
      { MauSacID: 5, TenMau: 'Đỏ', AnhLenh: '/uploads/lenh9_mau5.jpg', ThuTuLenh: 0, AnhVai: null },
      { MauSacID: 7, TenMau: 'Xanh', AnhLenh: '/uploads/lenh9_mau7.jpg', ThuTuLenh: 1, AnhVai: null }] };
    return null;
  });
  choKiem('goiYTheKhoTuLenh', sauCoBang.then(() => AM.goiYTheKhoTuLenh(p4.pool, 9)).then(g => {
    kiem('🔴 ma hang = MaSanPham VIET HOA (BB1234), the kho da co => maHangId 41 + daCoTheKho + ten/DVT cua the kho', g.maHang === 'BB1234' && g.maHangId === 41 && g.daCoTheKho === true && g.tenHang === 'Áo khoác nỉ BB (tên thẻ kho)' && g.loaiRi === 6 && g.donViCoBan === 'Cái', g);
    kiem('🔴 anh mau: THE KHO uu tien (Đỏ = anh the kho), chua co thi anh lenh (Xanh); anh dai dien = anh mau dau tien khi the kho chua co anh', g.mau.length === 2 && g.mau[0].LinkAnh === '/uploads/thekho_do.jpg' && g.mau[0].NguonAnh === 'thekho' && g.mau[1].LinkAnh === '/uploads/lenh9_mau7.jpg' && g.anhDaiDien === '/uploads/thekho_do.jpg', g.mau);
    kiem('tenSanPhamTem / tenSanPham / maSanPham tra kem (man hinh noi ro nguon)', g.tenSanPhamTem === 'Áo khoác nỉ bé trai' && g.tenSanPham === 'Áo khoác nỉ L1');
    kiem('🔴 v10.44b: tenHoaDon (VAT) — the kho CHUA khai (NULL) => lay cua LENH (TenHoaDonSP)', g.tenHoaDon === 'Áo khoác trẻ em (VAT)' && g.tenHoaDonSP === 'Áo khoác trẻ em (VAT)', g.tenHoaDon);
  }).catch(e => kiem('goiYTheKhoTuLenh nem loi', false, e.message)));
  const p5 = poolGia((q) => {
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: 1 }] };
    if (/COL_LENGTH\('dbo\.DonHangSanXuat', 'TenHoaDonSP'\)/.test(q)) return { recordset: [{ c: 255 }] };
    if (/COL_LENGTH\('TheKhoHangHoa', 'TenHoaDon'\)/.test(q)) return { recordset: [{ co: 1 }] };
    if (/FROM DonHangSanXuat WHERE DonHangID = @id/.test(q)) return { recordset: [{ DonHangID: 10, MaDH: 'DH2612002', TenSanPham: 'Quần nỉ', TenSanPhamTem: null, MaSanPham: null, AnhSanPham: null, TenHoaDonSP: null }] };
    if (/FROM TheKhoHangHoa WHERE DonHangID = @id/.test(q)) return { recordset: [] };
    if (/JOIN MauSac ms/.test(q)) return { recordset: [] };
    return null;
  });
  choKiem('goiYTheKhoTuLenh chua co ma', sauCoBang.then(() => AM.goiYTheKhoTuLenh(p5.pool, 10)).then(g => {
    kiem('lenh CHUA co MaSanPham => maHang null (man bao "dat o Don gia cong doan may"), ten = TenSanPham, khong tra MaHang theo MaHang rong', g.maHang === null && g.maHangId === null && g.tenHang === 'Quần nỉ' && !p5.daChay.some(x => /WHERE MaHang = @m/.test(x.q)));
  }).catch(e => kiem('goiYTheKhoTuLenh (chua ma) nem loi', false, e.message)));
  choKiem('goiYTheKhoTuLenh khong co lenh', AM.goiYTheKhoTuLenh(poolGia((q) => /OBJECT_ID|COL_LENGTH/.test(q) ? { recordset: [{ id: 1, c: 255, co: 1 }] } : { recordset: [] }).pool, 99).then(g => kiem('lenh khong ton tai => null (route tra 404)', g === null)));
  /* v10.44b: the kho DA khai ten hoa don => GIU cua the kho (luat v6.99 "phieu nhap khong sua ma da co"). */
  const p6 = poolGia((q, inp) => {
    if (/OBJECT_ID/.test(q)) return { recordset: [{ id: 1 }] };
    if (/COL_LENGTH\('dbo\.DonHangSanXuat', 'TenHoaDonSP'\)/.test(q)) return { recordset: [{ c: 255 }] };
    if (/COL_LENGTH\('TheKhoHangHoa', 'TenHoaDon'\)/.test(q)) return { recordset: [{ co: 1 }] };
    if (/FROM DonHangSanXuat WHERE DonHangID = @id/.test(q)) return { recordset: [{ DonHangID: 11, MaDH: 'DH2612003', TenSanPham: 'Áo', TenSanPhamTem: null, MaSanPham: 'BB9', AnhSanPham: null, TenHoaDonSP: 'Tên VAT của LỆNH' }] };
    if (/FROM TheKhoHangHoa WHERE MaHang = @m/.test(q)) return { recordset: [{ MaHangID: 7, MaHang: 'BB9', TenHang: 'Áo BB9', AnhDaiDien: null, LoaiRi: 1, DonViCoBan: 'Cái', DonViQuyDoi: 'Ri', TenHoaDon: 'Tên VAT của THẺ KHO' }] };
    if (/JOIN MauSac ms/.test(q)) return { recordset: [] };
    return null;
  });
  choKiem('goiYTheKhoTuLenh ten VAT the kho thang', sauCoBang.then(() => AM.goiYTheKhoTuLenh(p6.pool, 11)).then(g => {
    kiem('🔴 the kho DA co TenHoaDon => tra cua THE KHO (khong de lenh ghi de ma dang dung)', g.tenHoaDon === 'Tên VAT của THẺ KHO' && g.tenHoaDonSP === 'Tên VAT của LỆNH', g.tenHoaDon);
    kiem('cau SELECT the kho CO chon cot TenHoaDon khi da chay migration_v690', p6.daChay.some(x => /FROM TheKhoHangHoa WHERE MaHang = @m/.test(x.q) && /, TenHoaDon FROM/.test(x.q)));
  }).catch(e => kiem('goiYTheKhoTuLenh (VAT the kho) nem loi', false, e.message)));
}

console.log('\n=== 3. routes ===');
kiem('🔴 qlsx.js: GET + PUT /donhang/:id/anhmau duoi QLSX + chuc nang sanluong; PUT goi luuAnhMauLenh voi userId phien', /router\.get\('\/donhang\/:id\/anhmau', requireAuth, requirePermission\('QLSX', 'view'\), requireChucNang\('QLSX', 'sanluong'\)/.test(rQS) && /router\.put\('\/donhang\/:id\/anhmau', requireAuth, requirePermission\('QLSX', 'create'\), requireChucNang\('QLSX', 'sanluong'\)/.test(rQS) && /anhMauLenh\.luuAnhMauLenh\(pool, id, \(req\.body \|\| \{\}\)\.rows, req\.session\.user\.userId\)/.test(rQS));
kiem('qlsx.js: GET /sanluong goi anhMauLenh.coBang(pool) truoc khi dung COT_ANH_SAN_LUONG (bat bac anh mau khi da co v918)', /await anhMauLenh\.coBang\(pool\);/.test(rQS) && rQS.indexOf('await anhMauLenh.coBang(pool);') < rQS.indexOf("COT_ANH_SAN_LUONG('d')"));
kiem('🔴 nhapkho.js: GET /donhang/:id/goiy duoi KHOHANG + chuc nang nhapkho (CN), goi goiYTheKhoTuLenh, 404 khi khong co lenh', /router\.get\('\/donhang\/:id\/goiy', requireAuth, requirePermission\('KHOHANG', 'view'\), requireChucNang\('KHOHANG', CN\)/.test(rNKS) && /goiYTheKhoTuLenh\(pool, req\.params\.id\)/.test(rNKS) && /status\(404\)/.test(rNKS.slice(rNKS.indexOf("'/donhang/:id/goiy'"), rNKS.indexOf("'/donhang/:id/goiy'") + 800)));
kiem('nhapkho.js: timHoacTaoMaHang / chuanDong KHONG doi (luong tao ma moi nhu cu)', /async function timHoacTaoMaHang\(pool, tran, d, loai\)/.test(rNKS) && /const ma = String\(d\.maHang \|\| ''\)\.trim\(\)\.toUpperCase\(\);/.test(rNKS));
kiem('🔴 khohang.js goiy: ma = MaSanPham (khi co) thay vi sinh tu ma rap; ten = TenSanPhamTem || TenSanPham; + tenHoaDonGoiY (VAT); mau kem LinkAnh tu anhMauCuaLenh, loi thi lui ve mau khong anh', /SELECT DonHangID, MaDH, TenSanPham, TenSanPhamTem, MaSanPham, \$\{coHDSP \? 'TenHoaDonSP'/.test(rKHS) && /if \(maSP\) maHangGoiY = maSP;/.test(rKHS) && /anhMauCuaLenh\(pool, donHangId\)/.test(rKHS) && /tenHangGoiY: String\(donHang\.TenSanPhamTem \|\| ''\)\.trim\(\) \|\| donHang\.TenSanPham/.test(rKHS) && /tenHoaDonGoiY: donHang\.TenHoaDonSP \|\| null/.test(rKHS));
kiem('🔴 tailieukythuat.js: getOrderBasic + TenSanPhamTem + TenHoaDonSP (CoTenHoaDonSP cho man hinh); POST dongiamay ghi BA o CHI KHI client gui (!== undefined), rong = NULL, trung lenh khac = canhBao KHONG chan',
  /SELECT DonHangID, MaDH, MaSanPham, TenSanPham, TenSanPhamTem, AnhSanPham,/.test(rTLS) && /AS CoTenHoaDonSP/.test(rTLS)
  && /const coGui = b\.maSanPham !== undefined \|\| b\.tenSanPhamTem !== undefined \|\| b\.tenHoaDon !== undefined;/.test(rTLS)   // v10.44c: đã dời vào hàm dùng chung
  && /canhBao = `Mã sản phẩm/.test(rTL) && /res\.json\(\{ success: true, canhBao \}\)/.test(rTLS) && !/hai lệnh chung một mã thẻ kho sẽ cộng tồn vào nhau\. Dùng mã khác/.test(rTL)
  && /UPDATE DonHangSanXuat SET \$\{maSP !== undefined \? 'MaSanPham = @m, ' : ''\}\$\{tenTem !== undefined \? 'TenSanPhamTem = @t, ' : ''\}\$\{tenHD !== undefined \? 'TenHoaDonSP = @hd, ' : ''\}UpdatedAt = SYSDATETIME\(\) WHERE DonHangID = @id/.test(rTL));
kiem('🔴 v10.44b: chua chay v918 ma van go o ten VAT => 400 noi ro file migration (khong lang le bo mat o do)', /Chưa chạy database\\\\migration_v918\.sql \(cột DonHangSanXuat\.TenHoaDonSP\)/.test(rTL) && /coCotTenHoaDonSP\(pool\)/.test(rTLS));
/* ---- v10.44c: LENH DI CA HAI BEN — may noi bo (dongiamay) va thue ngoai (dongiagiacong) dung CHUNG mot ham ghi ---- */
kiem('🔴 MOT ham dung chung ghiMaTenSPVaoLenh(pool, donHangID, body); CA HAI route POST deu goi no, KHONG chep khoi lenh sang man thu hai (mot nghiep vu = mot luong)',
  /async function ghiMaTenSPVaoLenh\(pool, donHangID, body\)/.test(rTLS)
  && (rTLS.match(/await ghiMaTenSPVaoLenh\(pool, o\.DonHangID, req\.body\);/g) || []).length === 2
  && (rTLS.match(/UPDATE DonHangSanXuat SET \$\{maSP !== undefined/g) || []).length === 1);
kiem('ca hai route: loi (chua chay v918) => 400 va KHONG luu gi; canhBao (ma trung lenh khac) => van luu, tra ve cho man hinh',
  (rTLS.match(/if \(kqSP\.loi\) return res\.status\(400\)/g) || []).length === 2 && /res\.json\(\{ success: true, canhBao: kqSP\.canhBao \}\)/.test(rTLS) && /const canhBao = kqSP\.canhBao;/.test(rTLS));
kiem('dongiagiacong: ghi ma/ten SP TRUOC khi mo transaction xoa-chen dong don gia (loi thi chua dong vao bang don gia)',
  rTLS.indexOf('await ghiMaTenSPVaoLenh(pool, o.DonHangID, req.body);', rTLS.indexOf("router.post('/dongiagiacong/:maDH'")) < rTLS.indexOf('const tx = new sql.Transaction(pool);', rTLS.indexOf("router.post('/dongiagiacong/:maDH'")));
kiem('🔴 frontend: MOT khoi oMaTenSPHtml + docMaTenSP + baoLuuMaTenSP dung cho CA HAI hop (may + gia cong)',
  /function oMaTenSPHtml\(od\)/.test(fTL) && /function docMaTenSP\(modal\)/.test(fTL) && /function baoLuuMaTenSP\(kq, modal, maDH\)/.test(fTL)
  && /el\.dataset\.goc/.test(fTL) && (fTL.match(/data-goc="/g) || []).length === 3   // chỉ báo "đã ghi vào lệnh" khi NGƯỜI DÙNG sửa thật
  && (fTL.match(/\$\{oMaTenSPHtml\(/g) || []).length === 2 && (fTL.match(/docMaTenSP\(modal\);/g) || []).length === 2
  && (fTL.match(/<input name="maSanPham"/g) || []).length === 1);   // đếm CHỖ DỰNG Ô (querySelector cũng chứa name="maSanPham")
kiem('hop gia cong gui kem ba o do (Object.assign vao than cu), van giu items/ten/oldTen', /apiPost\('\/api\/tailieukythuat\/dongiagiacong\/' \+ maDH, Object\.assign\(\{ items, ten, oldTen: tenPhieu \}, spThan\)\)/.test(fTL));
kiem('tailieukythuat.js: luu DIFF dong cong doan GIU NGUYEN (UPDATE theo ID, INSERT, xoa co chan PhanCongMay)', /UPDATE DonHangDonGiaCongDoanMay\s*\n\s*SET TenCongDoan=@TenCongDoan/.test(rTLS) && /FROM PhanCongMay pc/.test(rTLS));

console.log('\n=== 4. migration_v918 ===');
kiem('🔴 CREATE TABLE DonHangAnhMau co gac OBJECT_ID, FK lenh ON DELETE CASCADE, FK MauSac, UNIQUE (DonHangID, MauSacID), LinkAnh NOT NULL',
  /IF OBJECT_ID\('dbo\.DonHangAnhMau', 'U'\) IS NULL/.test(mig) && /REFERENCES dbo\.DonHangSanXuat\(DonHangID\) ON DELETE CASCADE/.test(mig) && /REFERENCES dbo\.MauSac\(MauSacID\)/.test(mig) && /UNIQUE \(DonHangID, MauSacID\)/.test(mig) && /LinkAnh\s+NVARCHAR\(500\) NOT NULL/.test(mig));
kiem('🔴 v10.44b: + cot DonHangSanXuat.TenHoaDonSP co gac COL_LENGTH (ten KHAC "TenHoaDon" de khong trung voi TheKhoHangHoa/KhachHang)',
  /IF COL_LENGTH\('dbo\.DonHangSanXuat', 'TenHoaDonSP'\) IS NULL/.test(mig) && /ADD TenHoaDonSP NVARCHAR\(255\) NULL/.test(mig) && /CoTenHoaDonSP/.test(mig));
kiem('KHONG dung vao DonHangChiTietVai / TheKho (chi them 1 cot + tao bang moi)', !/DonHangChiTietVai/.test(mig.replace(/\/\*[\s\S]*?\*\//g, '')) && !/ALTER TABLE dbo\.TheKho/.test(mig));

console.log('\n=== 5. frontend ===');
kiem('🔴 module.qlsx.js form san luong: khoi #slfKhoiAnh (an khi chua chon lenh / lam lai ma cu), bang #slfAnhMau, nut + Them mau, dem "N mau co anh"',
  /id="slfKhoiAnh" style="display:none;"/.test(fQ) && /id="slfAnhMau"/.test(fQ) && /id="slfThemMau"/.test(fQ) && /màu có ảnh \/ \$\{anhMau\.length\} màu/.test(fQ) && /const demMauCoAnh = \(\) => anhMau\.filter\(x => x\.linkAnh\)\.length;/.test(fQ));
kiem('🔴 anh tai len NGAY khi chon (uploadFile, tien to lenh<id>_mau<id>), Luu => PUT /donhang/:id/anhmau TRUOC POST /sanluong; khong dung thi khong goi',
  /await uploadFile\(f, 'lenh' \+ \(lenhChon \? lenhChon\.DonHangID : ''\) \+ '_mau' \+ \(anhMau\[i\]\.mauSacId \|\| ''\)\)/.test(fQ) && /const kqAnh = await luuAnhMauNeuCan\(\);/.test(fQ) && fQ.indexOf('const kqAnh = await luuAnhMauNeuCan();') < fQ.indexOf("await apiPost('/api/qlsx/sanluong', payload)")
  && /if \(oLamLai\.checked \|\| !lenhChon \|\| !anhMauDaDoi \|\| !anhMauCoBang\) return null;/.test(fQ) && /apiPut\(`\/api\/qlsx\/donhang\/\$\{lenhChon\.DonHangID\}\/anhmau`, \{ rows \}\)/.test(fQ));
kiem('doi lenh => nap lai mau (GET /donhang/:id/anhmau), dang sua do thi hoi; "+ Them mau" = o go ten mau co datalist danh muc', /apiGet\(`\/api\/qlsx\/donhang\/\$\{idLenh\}\/anhmau`\)/.test(fQ) && /ảnh màu đang sửa dở \(chưa Lưu\) sẽ bỏ/.test(fQ) && /list="slfMauDS"/.test(fQ) && /id="slfMauDS"/.test(fQ));
kiem('🔴 module.tailieukythuat.js: hop Don gia cong doan may co BA o — maSanPham (viet hoa) + tenSanPhamTem + tenHoaDon (VAT), nhan GIONG Danh muc › Hang hoa, gui kem POST, hien canhBao',
  /name="maSanPham"/.test(fTL) && /name="tenSanPhamTem"/.test(fTL) && /name="tenHoaDon"/.test(fTL)
  && /<label>Mã hàng /.test(fTL) && /<label>Tên hàng \(nội bộ\) /.test(fTL) && /<label>Tên viết hóa đơn /.test(fTL)
  && /maSanPham: \(oMa\.value \|\| ''\)\.trim\(\)\.toUpperCase\(\)/.test(fTL) && /Object\.assign\(\{ rows: rows\.filter\(r => \(r\.tenCongDoan \|\| ''\)\.trim\(\)\), ten, oldTen: tenPhieu \}, spThan\)/.test(fTL)
  && /if \(oHD && !oHD\.disabled\) than\.tenHoaDon = \(oHD\.value \|\| ''\)\.trim\(\);/.test(fTL) && /if \(kq && kq\.canhBao\) toast\(kq\.canhBao, 'error', 9000\);/.test(fTL)
  && !/baoLuuMaTenSP\(kqLuu, spThan,/.test(fTL));   // truyền MODAL (so với data-goc), không truyền payload
kiem('v10.44b: chua chay v918 => o ten VAT bi KHOA va KHONG gui len (tranh ca lan luu bi tu choi)', /o\.CoTenHoaDonSP === false \? 'Cần chạy migration_v918 mới lưu được ô này'/.test(fTL) && /if \(oHD && !oHD\.disabled\)/.test(fTL));
const fDM = doc('frontend', 'js', 'module.danhmuc.js');
kiem('🔴 nhan o DONG BO voi Danh muc › Hang hoa (ba o dau), khong tu che chu khac', /label: 'Mã hàng'/.test(fDM) && /label: 'Tên hàng \(nội bộ\)'/.test(fDM) && /label: 'Tên viết hóa đơn \(trống = lấy Tên hàng\)'/.test(fDM));
kiem('🔴 module.nhapkho.js: chon lenh (chi LAP MOI) => apLenhVaoDong: GET /donhang/:id/goiy, moi mau mot dong, SL TRONG, anh mau + anh dai dien tu lenh, dong da go thi hoi',
  /if \(!sua\) apLenhVaoDong\(oD\.value\)/.test(fNK) && /async function apLenhVaoDong\(donHangId\)/.test(fNK) && /apiGet\('\/api\/nhapkho\/donhang\/' \+ encodeURIComponent\(donHangId\) \+ '\/goiy'\)/.test(fNK)
  && /anhMau: c\.LinkAnh \|\| null, soLuong: '', ghiChu: ''/.test(fNK) && /anhDaiDien: g\.anhDaiDien \|\| null/.test(fNK) && /confirm\('Thay các dòng đang nhập bằng dòng theo lệnh/.test(fNK));
kiem('module.nhapkho.js: ma da co the kho => maHangId + DVT/ty le tu dm.hang; ma moi => dong khai mo nhu cu (dvGoiY), lenh chua co ma => bao ro noi dat', /const mh = g\.maHang \? \(dm\.hang \|\| \[\]\)\.find/.test(fNK) && /donViCoBan: mh \? mh\.DonViCoBan : dvGoiY\('Cái'\)/.test(fNK) && /chưa có Mã sản phẩm \(đặt ở Tài liệu KT › Đơn giá công đoạn may\)/.test(fNK));
kiem('🔴 module.khohang.js form the kho: mau tu lenh kem LinkAnh (data-existing-anh => luu), anh dai dien goi y khi tao moi khong chon file, + dien o Ten viet hoa don tu lenh (chi khi co, khong xoa o da go)', /LinkAnh: m\.LinkAnh \|\| ''/.test(fKH) && /let anhDaiDienGoiY = null;/.test(fKH) && /anhDaiDienGoiY = r\.data\.anhDaiDienGoiY \|\| null;/.test(fKH) && /let anhDaiDien = isEdit \? \(row\.AnhDaiDien \|\| null\) : \(anhDaiDienGoiY \|\| null\);/.test(fKH) && /if \(oHD && r\.data\.tenHoaDonGoiY\) oHD\.value = r\.data\.tenHoaDonGoiY;/.test(fKH));

console.log('\n=== 6. index.html / m.html ===');
const layV = (html, f) => { const m = html.match(new RegExp('<script src="/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)"')); return m ? m[1] : null; };
for (const f of ['module.qlsx.js', 'module.nhapkho.js', 'module.khohang.js', 'module.tailieukythuat.js']) {
  const a = layV(idx, f), b = layV(mHtml, f);
  kiem('🔴 ' + f + ' co o CA index.html va m.html, CUNG ?v=', !!a && a === b, { index: a, m: b });
}

setTimeout(() => {
  clearTimeout(canhGac);
  for (const t of dangCho) kiem('ASYNC CHUA XONG sau 400ms (treo = xanh gia): ' + t, false);
  console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
  process.exit(sai ? 1 : 0);
}, 400);
