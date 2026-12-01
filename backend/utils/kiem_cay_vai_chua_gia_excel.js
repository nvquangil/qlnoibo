/* ================================================================================================
   kiem_cay_vai_chua_gia_excel.js — bo tu kiem v10.06 (Nguyen 24/11/2026):
     "Ra soat cac cay vai con chua co gia tien de xuat ra excel xong cap nhat lai"

   Muc kiem (chay THAT cac ham thuan cua utils/giaCayVaiExcel.js voi du lieu gia, KHONG can CSDL):
     1. Bien dich 3 file.
     2. doCot(): tieu de file xuat do ra DUNG cot — "Gia tinh theo" va "Gia gan nhat cung ma vai"
        KHONG BAO GIO bi hieu la cot gia (hieu nham = ghi gia tham khao cho ca nghin cay).
     3. soThuc(): so kieu Viet / Anh / so that.
     4. phanLoai(): tung luat — chua dien, gia thap, ma khong co, ID lech, trung cung gia, trung khac gia,
        DA CO GIA KHONG GHI DE, tien tang cong no theo NCC, phieu Met nhan SoMet, so luong 0 -> canh bao.
     5. Vong XUAT -> DOC: taoWorkbookCayChuaGia() ghi ra buffer, docFileGia() doc lai dung so dong,
        dung ma cay / ID, cot gia trong.
     6. ghiGia() voi mssql gia: chi UPDATE DonGiaNhap, co "AND ISNULL(DonGiaNhap, 0) = 0", gop theo gia,
        commit; loi giua chung -> rollback; co file backup .json + .sql hoan tac.
     7. Route + man hinh: 4 route dung TRUOC /cay/:cayId, gac dung quyen (xem truoc = view, ghi = edit),
        nut tren tab Nhap kho, modal boc .toolbar, confirm truoc khi ghi co noi cong no, ?v= >= 10.06.
   Chay: node backend\utils\kiem_cay_vai_chua_gia_excel.js
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const boComment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const canhGac = setTimeout(() => { console.log('\n  ❌ BO KIEM TREO qua 20 s'); process.exit(1); }, 20000);

console.log('\n=== 1. BIEN DICH ===');
['backend/utils/giaCayVaiExcel.js', 'backend/routes/khovai.js', 'frontend/js/module.khovai.js'].forEach(f => {
  const s = doc(...f.split('/')); if (!s) { sai++; console.log('  ❌ ' + f + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: f }); dat++; console.log('  ✓ ' + f); } catch (e) { sai++; console.log('  ❌ ' + f + ' VO CU PHAP: ' + e.message); }
});

(async () => {
  const U = require(path.join(GOC, 'backend', 'utils', 'giaCayVaiExcel.js'));

  console.log('\n=== 2. doCot() — tieu de file xuat ===');
  const TIEU_DE_XUAT = ['ID cây', 'Mã cây', 'Mã vải', 'Loại vải', 'Màu', 'Số phiếu nhập', 'Ngày nhập', 'Nhà cung cấp',
    'Giá tính theo', 'KG nhập', 'Số mét', 'Trạng thái', 'Giá gần nhất cùng mã vải', 'Đơn giá điền vào', 'Ghi chú'];
  const c1 = U.doCot(TIEU_DE_XUAT);
  kiem('cot Ma cay = chi so 1', c1.maCay === 1, c1);
  kiem('cot ID cay = chi so 0', c1.cayId === 0, c1);
  kiem('cot gia = "Don gia dien vao" (chi so 13), KHONG phai "Gia tinh theo"(8) hay "Gia gan nhat"(12)', c1.donGia === 13, c1);
  const c2 = U.doCot(['STT', 'Mã cây', 'Đơn giá']);
  kiem('file tu lam: "Ma cay" + "Don gia" van do duoc', c2.maCay === 1 && c2.donGia === 2 && c2.cayId == null, c2);
  const c3 = U.doCot(['Mã cây', 'Giá gần nhất cùng mã vải', 'Giá tính theo']);
  kiem('file KHONG co cot gia that -> donGia null (khong vo tay cot tham khao)', c3.donGia == null, c3);
  const c4 = U.doCot(['Mã vải', 'Giá nhập']);
  kiem('file theo ma vai (khong co ma cay) -> maCay null (chuc nang nay chi nhan theo tung cay; ma loai/ma vai dung CLI v8.76)', c4.maCay == null && c4.donGia === 1, c4);

  console.log('\n=== 3. soThuc() ===');
  kiem('85000 -> 85000', U.soThuc(85000) === 85000);
  kiem('"85.000" -> 85000', U.soThuc('85.000') === 85000);
  kiem('"1,234.5" -> 1234.5', U.soThuc('1,234.5') === 1234.5);
  kiem('"1.234,5" -> 1234.5', U.soThuc('1.234,5') === 1234.5);
  kiem('"85,5" -> 85.5', U.soThuc('85,5') === 85.5);
  kiem('"" / null -> null', U.soThuc('') === null && U.soThuc(null) === null);
  kiem('"abc" -> null', U.soThuc('abc') === null);
  kiem('o cong thuc { result: 90000 } -> 90000', U.soThuc({ result: 90000 }) === 90000);

  console.log('\n=== 4. phanLoai() — tung luat ===');
  const cay = (CayID, MaCay, them) => Object.assign({ CayID, MaCay, DonGiaNhap: null, KGNhap: 20, SoMet: 0, PhieuNhapID: 7,
    NCC_ID: 3, TenNCC: 'NCC A', DonViTinhGia: 'Kg', MaVai: 'CTT4C-DO', TenLoaiVai: 'Cotton', TenMau: 'Đỏ', TrangThai: 'Nguyên cây' }, them || {});
  const map = new Map([
    ['c1', cay(1, 'C1')],
    ['c2', cay(2, 'C2', { DonGiaNhap: 70000 })],                                   // da co gia
    ['c3', cay(3, 'C3', { NCC_ID: null, TenNCC: null })],                          // khong NCC
    ['c4', cay(4, 'C4', { DonViTinhGia: 'Met', SoMet: 55, KGNhap: 0 })],          // phieu Met
    ['c5', cay(5, 'C5', { DonViTinhGia: 'Met', SoMet: 0, KGNhap: 12 })],          // Met ma khong co met -> canh bao
    ['c6', cay(6, 'C6', { NCC_ID: 9, TenNCC: 'NCC B' })],
    ['c7', cay(7, 'C7')],
    ['c8', cay(8, 'C8')],
    ['c9', cay(9, 'C9', { DonGiaNhap: 0 })]                                        // gia 0 = chua co gia
  ]);
  const d = (dong, maCay, gia, them) => Object.assign({ dong, maCay, cayId: null, gia: gia === '' ? null : gia, giaRaw: gia, giaTrong: gia === '' || gia == null }, them || {});
  const kq = U.phanLoai([
    d(2, 'C1', 85000),
    d(3, 'C2', 85000),                 // da co gia -> bo qua
    d(4, 'C3', 60000),                 // khong NCC
    d(5, 'C4', 40000),                 // Met: 55 x 40000
    d(6, 'C5', 40000),                 // Met nhung SoMet = 0 -> canh bao
    d(7, 'C6', 90000),                 // NCC B
    d(8, 'C7', ''),                    // chua dien
    d(9, 'XX', 85000),                 // khong co trong kho
    d(10, 'C8', 85000, { cayId: 999 }),// ID lech
    d(11, 'c1', 85000),                // trung C1 cung gia (khac hoa/thuong)
    d(12, 'C9', 300),                  // qua thap
    d(13, 'C6', 95000),                // trung C6 KHAC gia -> ca dong 7 va 13 deu loi
    d(14, '', 85000),                  // thieu ma
    d(15, 'C7', 'abc')                 // gia khong hop le
  ], map, { choGiaThap: false });
  const t = kq.tongHop;
  const ma = (ds) => ds.map(x => x.maCay || x.MaCay);
  kiem('se ghi dung 4 cay: C1, C3, C4, C5', t.soGhi === 4 && ['C1', 'C3', 'C4', 'C5'].every(m => kq.seGhi.some(x => x.MaCay === m)), ma(kq.seGhi));
  kiem('C2 DA CO GIA -> bo qua, KHONG ghi de', kq.boQua.some(x => x.maCay === 'C2' && x.loai === 'daCoGia') && !kq.seGhi.some(x => x.MaCay === 'C2'));
  kiem('C7 chua dien -> boQua chuaDien (khong phai loi)', kq.boQua.some(x => x.maCay === 'C7' && x.loai === 'chuaDien') && t.soChuaDien === 1);
  kiem('XX khong co trong kho -> loi', kq.loi.some(x => x.maCay === 'XX' && /Không có cây/.test(x.lyDo)));
  kiem('C8 ID lech -> loi, khong ghi', kq.loi.some(x => x.maCay === 'C8' && /không khớp/.test(x.lyDo)) && !kq.seGhi.some(x => x.MaCay === 'C8'));
  kiem('c1 trung C1 cung gia -> boQua trung, C1 chi ghi 1 lan', kq.boQua.some(x => x.dong === 11 && x.loai === 'trung') && kq.seGhi.filter(x => x.MaCay === 'C1').length === 1);
  kiem('C9 gia 300 -> loi "qua thap"', kq.loi.some(x => x.maCay === 'C9' && /quá thấp/.test(x.lyDo)));
  kiem('C6 hai dong KHAC gia -> CA HAI dong loi, khong ghi dong nao', kq.loi.filter(x => x.maCay === 'C6').length === 2 && !kq.seGhi.some(x => x.MaCay === 'C6'));
  kiem('dong thieu ma -> loi', kq.loi.some(x => x.dong === 14 && /Thiếu mã/.test(x.lyDo)));
  kiem('gia "abc" -> loi khong hop le', kq.loi.some(x => x.dong === 15 && /không hợp lệ/.test(x.lyDo)));
  const c4r = kq.seGhi.find(x => x.MaCay === 'C4');
  kiem('phieu Met: so luong = SoMet (55), don vi "m", thanh tien 2.200.000', c4r && c4r.soLuong === 55 && c4r.donVi === 'm' && c4r.thanhTien === 2200000, c4r);
  const c5r = kq.seGhi.find(x => x.MaCay === 'C5');
  kiem('phieu Met ma SoMet = 0 -> canh bao, thanh tien 0', c5r && c5r.thanhTien === 0 && /= 0/.test(c5r.canhBao) && t.soCanhBao === 1, c5r);
  /* Cong no: C1 (20 kg x 85.000 = 1.700.000, NCC A) + C4 (2.200.000, NCC A) + C5 (0, NCC A); C3 khong NCC. */
  kiem('tien tang cong no = 3.900.000 (chi cay thuoc phieu CO NCC)', t.tienTangCongNo === 3900000, t);
  kiem('theoNCC gom dung: NCC A 3 cay', t.theoNCC.length === 1 && t.theoNCC[0].TenNCC === 'NCC A' && t.theoNCC[0].soCay === 3, t.theoNCC);
  kiem('cay khong NCC: 1 cay, 1.200.000 d, KHONG cong vao cong no', t.soCayKhongNCC === 1 && t.tienKhongNCC === 1200000);
  kiem('giaCu giu de hoan tac (null)', c4r && c4r.giaCu === null);
  const kq2 = U.phanLoai([d(2, 'C9', 300)], map, { choGiaThap: true });
  kiem('tick cho phep gia thap -> C9 (gia 0 trong kho) duoc ghi 300', kq2.seGhi.length === 1 && kq2.seGhi[0].gia === 300 && kq2.seGhi[0].giaCu === 0);

  console.log('\n=== 5. Vong XUAT -> DOC ===');
  const rowsXuat = [
    { CayID: 11, MaCay: 'CTT4C-DO260811001', MaVai: 'CTT4C-DO', TenLoaiVai: 'Cotton 4 chiều', TenMau: 'Đỏ', PhieuNhapID: 12, NgayNhap: new Date(2026, 7, 11),
      NCC_ID: 3, TenNCC: 'NCC A', DonViTinhGia: 'Kg', KGNhap: 20.5, SoMet: null, TrangThai: 'Nguyên cây', KGCon: 20.5, MetCon: 0,
      GiaThamKhao: 85000, DVTThamKhao: 'Kg', NgayThamKhao: new Date(2026, 8, 1), PhieuThamKhao: 15 },
    { CayID: 12, MaCay: 'CTT4C-XANH260811002', MaVai: 'CTT4C-XANH', TenLoaiVai: 'Cotton 4 chiều', TenMau: 'Xanh', PhieuNhapID: 12, NgayNhap: new Date(2026, 7, 11),
      NCC_ID: null, TenNCC: null, DonViTinhGia: 'Met', KGNhap: 0, SoMet: 40, TrangThai: 'Hết', KGCon: 0, MetCon: 0, GiaThamKhao: null }
  ];
  const wb = U.taoWorkbookCayChuaGia(rowsXuat, { nhom: 'tatca' });
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  kiem('xuat ra duoc file .xlsx (> 2 KB)', buf.length > 2048, buf.length);
  const docLai = U.docFileGia(buf);
  kiem('doc lai: tieu de o dong 1, sheet "Cay chua gia"', docLai.dongTieuDe === 1 && docLai.sheet === 'Cay chua gia', docLai && { sheet: docLai.sheet, dongTieuDe: docLai.dongTieuDe });
  kiem('doc lai dung cot gia = "Đơn giá điền vào", cot ma = "Mã cây", co cot ID', docLai.tenCot.donGia === 'Đơn giá điền vào' && docLai.tenCot.maCay === 'Mã cây' && docLai.tenCot.cayId === 'ID cây', docLai.tenCot);
  kiem('2 dong, gia TRONG (chua dien), ma cay + ID dung', docLai.dong.length === 2 && docLai.dong.every(x => x.giaTrong)
    && docLai.dong[0].maCay === 'CTT4C-DO260811001' && docLai.dong[0].cayId === 11 && docLai.dong[1].cayId === 12 && docLai.dong[0].dong === 2, docLai.dong);
  /* Mo phong ke toan dien gia vao dong 2 roi tai len: doc lai phai ra gia. */
  const wb2 = U.taoWorkbookCayChuaGia(rowsXuat, { nhom: 'tatca' });
  wb2.getWorksheet('Cay chua gia').getRow(2).getCell('DonGia').value = 85000;
  const docLai2 = U.docFileGia(Buffer.from(await wb2.xlsx.writeBuffer()));
  kiem('dien 85000 o dong 2 -> doc ra gia 85000, dong 3 van trong', docLai2.dong[0].gia === 85000 && !docLai2.dong[0].giaTrong && docLai2.dong[1].giaTrong, docLai2.dong);
  let loiKhongBang = null;
  try { U.docFileGia(Buffer.from(await (() => { const w = new (require('exceljs')).Workbook(); const s = w.addWorksheet('X'); s.addRow(['Mã vải', 'Giá nhập']); s.addRow(['A', 1]); return w.xlsx.writeBuffer(); })())); }
  catch (e) { loiKhongBang = e; }
  kiem('file khong co cot Ma cay -> nem loi NOI RO tieu de thay trong file', loiKhongBang && loiKhongBang.khongDoDuoc && /"Mã vải"/.test(loiKhongBang.message), loiKhongBang && loiKhongBang.message);
  kiem('sheet Huong dan noi ro cong no NCC + khong ghi de', (() => {
    const hd = wb.getWorksheet('Huong dan'); let s = '';
    hd.eachRow(r => { s += String(r.getCell(1).value || '') + '\n'; });
    return /công nợ/i.test(s) && /KHÔNG bị ghi đè/.test(s);
  })());

  console.log('\n=== 6. ghiGia() voi mssql gia ===');
  const thuMucBackup = fs.mkdtempSync(path.join(os.tmpdir(), 'kiem_gia_cay_'));
  const cauDaChay = []; let daCommit = 0, daRollback = 0;
  function sqlGia(thatBai) {
    class Transaction { constructor(pool) { this.pool = pool; } async begin() { } async commit() { daCommit++; } async rollback() { daRollback++; } }
    class Request {
      constructor(t) { this.t = t; this.inputs = {}; }
      input(n, type, v) { this.inputs[n] = v; return this; }
      async query(q) { cauDaChay.push({ q, inputs: this.inputs }); if (thatBai && cauDaChay.length === 2) throw new Error('mat ket noi gia'); const n = ((q.match(/IN \(([^)]*)\)/) || ['', ''])[1]).split(',').filter(Boolean).length; return { rowsAffected: [n] }; }
    }
    return { Transaction, Request, Decimal: () => 'decimal' };
  }
  const seGhi = [
    { CayID: 1, MaCay: 'C1', gia: 85000, giaCu: null }, { CayID: 3, MaCay: 'C3', gia: 85000, giaCu: null },
    { CayID: 4, MaCay: 'C4', gia: 40000, giaCu: 0 }
  ];
  const kqGhi = await U.ghiGia({}, sqlGia(false), seGhi, { thuMucBackup, nguoiDung: 'kiem', tenFile: 'x.xlsx' });
  kiem('ghi 3 cay, khong lech', kqGhi.daGhi === 3 && kqGhi.lech === false, kqGhi);
  kiem('gop theo gia: 2 cau UPDATE (85000 cho 1,3; 40000 cho 4)', cauDaChay.length === 2 && cauDaChay.some(c => /IN \(1,3\)/.test(c.q) && c.inputs.g === 85000) && cauDaChay.some(c => /IN \(4\)/.test(c.q) && c.inputs.g === 40000), cauDaChay.map(c => c.q));
  kiem('🔴 moi cau UPDATE chi SET DonGiaNhap va co "AND ISNULL(DonGiaNhap, 0) = 0" (khong de cay vua duoc dien tay)',
    cauDaChay.every(c => /^UPDATE VaiCay SET DonGiaNhap = @g WHERE CayID IN \([\d,]+\) AND ISNULL\(DonGiaNhap, 0\) = 0$/.test(c.q.trim())));
  kiem('khong dung toi PhiVanChuyenDonGia / KGNhap / SoMet', cauDaChay.every(c => !/PhiVanChuyen|KGNhap|SoMet/.test(c.q)));
  kiem('commit 1 lan, khong rollback', daCommit === 1 && daRollback === 0);
  kiem('co backup .json + .sql hoan tac trong thu muc chi dinh', kqGhi.backup && fs.existsSync(kqGhi.backup.json) && fs.existsSync(kqGhi.backup.sql));
  const sqlHoanTac = kqGhi.backup ? fs.readFileSync(kqGhi.backup.sql, 'utf8') : '';
  kiem('SQL hoan tac: cay gia cu NULL -> SET NULL (1,3); cay gia cu 0 -> SET 0 (4)',
    /SET DonGiaNhap = NULL WHERE CayID IN \(1,3\)/.test(sqlHoanTac) && /SET DonGiaNhap = 0 WHERE CayID IN \(4\)/.test(sqlHoanTac), sqlHoanTac);
  const jsonBk = kqGhi.backup ? JSON.parse(fs.readFileSync(kqGhi.backup.json, 'utf8')) : {};
  kiem('JSON backup ghi nguoi dung, ten file, 3 cay voi gia cu/moi', jsonBk.nguoiDung === 'kiem' && jsonBk.file === 'x.xlsx' && Array.isArray(jsonBk.cay) && jsonBk.cay.length === 3 && jsonBk.cay[2].DonGiaNhapCu === 0);
  cauDaChay.length = 0; daCommit = 0; daRollback = 0;
  let nem = null;
  try { await U.ghiGia({}, sqlGia(true), seGhi, { thuMucBackup }); } catch (e) { nem = e; }
  kiem('loi giua chung -> rollback, nem loi ra (khong nuot), khong commit', nem && /mat ket noi/.test(nem.message) && daRollback === 1 && daCommit === 0);
  const kqRong = await U.ghiGia({}, sqlGia(false), [], { thuMucBackup });
  kiem('danh sach rong -> khong ghi, khong backup', kqRong.daGhi === 0 && kqRong.backup === null);
  try { fs.rmSync(thuMucBackup, { recursive: true, force: true }); } catch (e) { }

  console.log('\n=== 7. Route + man hinh ===');
  const be = doc('backend', 'routes', 'khovai.js');
  const beSach = boComment(be);
  const viTri = (re) => { const m = re.exec(beSach); return m ? m.index : -1; };
  const iDs = viTri(/router\.get\('\/cay\/chuagia',/);
  const iXls = viTri(/router\.get\('\/cay\/chuagia\/excel',/);
  const iXt = viTri(/router\.post\('\/cay\/chuagia\/xemtruoc',/);
  const iGhi = viTri(/router\.post\('\/cay\/chuagia\/ghi',/);
  const iParam = Math.min(...[/router\.put\('\/cay\/:cayId\/anh'/, /router\.get\('\/cay\/:cayId\/lichsu'/].map(viTri).filter(x => x >= 0));
  kiem('4 route co mat', iDs >= 0 && iXls >= 0 && iXt >= 0 && iGhi >= 0, { iDs, iXls, iXt, iGhi });
  kiem('4 route dung TRUOC /cay/:cayId/... (route literal truoc :param)', [iDs, iXls, iXt, iGhi].every(i => i >= 0 && i < iParam));
  const dongRoute = (i) => beSach.slice(i, beSach.indexOf('\n', beSach.indexOf('async (req, res)', i)));
  kiem('GET danh sach + excel: quyen XEM Kho vai + chuc nang Nhap kho',
    /requirePermission\('KHOVAI', 'view'\), requireChucNang\('KHOVAI', 'nhap'\)/.test(dongRoute(iDs)) && /requirePermission\('KHOVAI', 'view'\), requireChucNang\('KHOVAI', 'nhap'\)/.test(dongRoute(iXls)));
  kiem('POST xemtruoc: CHI doc -> quyen view, requireChucNang ep hanh dong \'view\' (khong de POST am tham doi quyen sua)',
    /requirePermission\('KHOVAI', 'view'\), requireChucNang\('KHOVAI', 'nhap', 'view'\)/.test(dongRoute(iXt)));
  kiem('POST ghi: quyen SUA Kho vai + chuc nang Nhap kho \'edit\'', /requirePermission\('KHOVAI', 'edit'\), requireChucNang\('KHOVAI', 'nhap', 'edit'\)/.test(dongRoute(iGhi)));
  kiem('ca hai POST nhan file qua multer bo nho (khong ghi ra dia)', /nhanFileExcelGiaCay/.test(dongRoute(iXt)) && /nhanFileExcelGiaCay/.test(dongRoute(iGhi)) && /multer\.memoryStorage\(\)/.test(beSach.slice(0, iDs)));
  const thanGhi = beSach.slice(iGhi, beSach.indexOf('\n});', iGhi));
  kiem('route ghi: khong co cay thi 400 (khong tra success rong)', /seGhi\.length\)[\s\S]*status\(400\)/.test(thanGhi));
  kiem('route ghi: co nhat ky console.log ai / bao nhieu cay / cong no tang', /console\.log\(`\[v10\.06\][\s\S]*công nợ NCC tăng/.test(thanGhi));
  kiem('route ghi goi giaCayExcel.ghiGia (khong tu viet UPDATE)', /giaCayExcel\.ghiGia\(pool, sql, kq\.seGhi/.test(thanGhi) && !/UPDATE VaiCay/.test(thanGhi));
  kiem('khovai.js KHONG tu viet lai cau UPDATE DonGiaNhap hang loat (chi o util)', !/UPDATE VaiCay SET DonGiaNhap = @g/.test(beSach));

  const fe = doc('frontend', 'js', 'module.khovai.js');
  const feSach = boComment(fe);
  kiem('tab Nhap kho co nut #kvBtnCayChuaGia', /id="kvBtnCayChuaGia"/.test(feSach));
  kiem('nut mo moCayChuaGia(perm)', /kvBtnCayChuaGia[\s\S]{0,200}moCayChuaGia\(perm\)/.test(feSach) && /async function moCayChuaGia\(perm\)/.test(feSach));
  /* Cat toi KHAI BAO HAM KE TIEP (printPhieuNhapFromData) — khong cat toi het file (bai hoc 24/11). */
  const thanModal = (feSach.match(/async function moCayChuaGia\(perm\)[\s\S]*?\n  function printPhieuNhapFromData\(/) || [''])[0];
  kiem('cat duoc than moCayChuaGia', thanModal.length > 500, thanModal.length);
  kiem('khoi tieu de + nut boc .toolbar (luat 23/11: dung yen khi cuon)', /openModal\(`\s*<div class="toolbar" style="display:block;">/.test(thanModal));
  kiem('KHONG tu viet position:sticky', !/position:\s*sticky/.test(thanModal));
  kiem('xuat Excel theo loc: href doi theo ?nhom=', /cay\/chuagia\/excel\?nhom=' \+ encodeURIComponent\(nhom\)/.test(thanModal));
  kiem('tai file -> POST xemtruoc TRUOC, chua ghi', /guiFile\('\/api\/khovai\/cay\/chuagia\/xemtruoc'\)/.test(thanModal));
  kiem('nut Ghi chi hien khi perm.canEdit, con lai noi ly do (khong an im)', /perm\.canEdit \? `<button[^`]*id="kvCgGhi"/.test(thanModal) && /cần quyền SỬA Kho vải để ghi/.test(thanModal));
  kiem('🔴 confirm() truoc khi ghi, noi ro so tien CONG NO NCC SE TANG', /confirm\(cau\)/.test(thanModal) && /CÔNG NỢ PHẢI TRẢ NHÀ CUNG CẤP SẼ TĂNG \$\{fmtTien\(t\.tienTangCongNo\)\}/.test(thanModal));
  kiem('ghi xong goi POST ghi voi CHINH file da xem truoc (fileDaChon), khong co trang thai may chu', /guiFile\('\/api\/khovai\/cay\/chuagia\/ghi'\)/.test(thanModal) && /fd\.append\('file', fileDaChon\)/.test(thanModal));
  kiem('ghi xong ve lai danh sach + tab Nhap kho (Tong tien doi)', /await taiDanhSach\(\);\s*\n\s*if \(activeTab === 'nhap'\) renderNhap\(perm\)/.test(thanModal));
  kiem('bang xem truoc hien cay da co gia KHONG ghi de + dong loi', /không ghi đè/.test(thanModal) && /Dòng lỗi \(/.test(thanModal));
  kiem('select loc tat tinh nang go-de-tim (data-nosearch)', /id="kvCgNhom" data-nosearch/.test(thanModal));
  const v = /module\.khovai\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
  kiem('index.html module.khovai.js ?v >= 10.06', !!v && parseFloat(v[1]) >= 10.06, v && v[1]);

  console.log('\n=== 8. Bat bien ke thua CLI v8.76 (utils/giaCayVaiExcel.js) ===');
  const u = boComment(doc('backend', 'utils', 'giaCayVaiExcel.js'));
  kiem('NGUONG_GIA_THAP = 10000 (cung CLI)', /const NGUONG_GIA_THAP = 10000;/.test(u) && U.NGUONG_GIA_THAP === 10000);
  kiem('dung soLuongTinhTien/nhanDonVi cua tienVaiNhap (khong tu viet luat Kg/Met)', /require\('\.\/tienVaiNhap'\)/.test(u) && /soLuongTinhTien\(cay, cay\.DonViTinhGia\)/.test(u));
  kiem('dsCayChuaGia loc ISNULL(vc.DonGiaNhap, 0) = 0 (NULL va 0 deu la chua co gia)', /WHERE ISNULL\(vc\.DonGiaNhap, 0\) = 0/.test(u));
  kiem('dsCayChuaGia dung conHangSQL cua tonVai cho loc "con ton" (KG hoac MET)', /require\('\.\/tonVai'\)/.test(u) && /conHangSQL\('t'\)/.test(u));
  kiem('layCayTheoMa dung tham so (khong noi chuoi ma cay vao SQL)', /rq\.input\('m' \+ k, sql\.NVarChar\(200\), m\)/.test(u) && !/IN \(\$\{phan\.map\(m => "'"/.test(u));

  clearTimeout(canhGac);
  console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
  process.exit(sai ? 1 : 0);
})().catch(e => { console.error('VO: ' + (e && e.stack || e)); process.exit(1); });
