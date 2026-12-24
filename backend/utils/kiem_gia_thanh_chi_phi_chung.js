/* ================================================================================================
   KIEM CHUNG v7.89 — GIA THANH SAN PHAM
   ------------------------------------------------------------------------------------------------
   Nguyen (2 yeu cau, cung mot man hinh):
     (1) "hien tai dang tinh chung gia tong so luong xong moi chia ra thanh gia thanh 1 san pham
          nhung chi phi chung dang de cong vao gia tong so luong. Thay doi thanh gia thanh = gia
          1 san pham + chi phi chung"
     (2) "Cot ma hang doi thanh ma rap va hien thi ma rap. Cot tong SL lay so luong theo tong so
          luong so cat theo vai chinh"

         Truoc:  gia thanh 1 SP = (chi phi san xuat + chi phi chung) / SL
         Nay:    gia thanh 1 SP = (chi phi san xuat / SL) + chi phi chung

   ⚠️ BON CHO DE SAI:
     1. Dong TONG CHI PHI phai van bang GIA THANH x SL. Doi cong thuc mot ve ma quen ve kia la tren
        cung mot bang co hai con so khong cong ra duoc nhau — nguoi doc mat tin ca bang.
     2. SL = 0 thi khong nhan duoc chi phi chung -> khong duoc de tong nhay lung tung, va gia thanh
        van phai la null nhu cu.
     3. Cot "Tong SL" lay SO CAT vai chinh; chua ghi so cat thi PHAI noi ro, KHONG duoc lui ve
        TongSoLuong khai o Ra lenh SX (lui am tham la nguoi doc tuong da cat xong du so do).
     4. Ma rap phai lay tu util maRapTheoDon (ban duy nhat tu v7.67, gop ca nguon "Ghi tien do"),
        khong doc thang DonHangChiTietSoDo.

   Chay:  NODE_PATH=/tmp/tsd/node_modules node utils/kiem_gia_thanh_chi_phi_chung.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m, them) => (dk ? OK(m) : NO(m + (them ? '  -> ' + them : '')));
const bang = (thuc, mong, m) => kiem(JSON.stringify(thuc) === JSON.stringify(mong),
  `${m}  [duoc: ${JSON.stringify(thuc)}]`);

const sQlsx = doc('routes/qlsx.js');
const sFe = doc('../frontend/js/module.qlsx.js');
const sIndex = doc('../frontend/index.html');
const { JSDOM } = require('jsdom');

function catKhoi(s, moc, mo, dong) {
  const i = s.indexOf(moc);
  if (i < 0) return '';
  let d = 0;
  for (let k = s.indexOf(mo, i); k < s.length; k++) {
    if (s[k] === mo) d++;
    else if (s[k] === dong) { d--; if (!d) return s.slice(i, k + 1); }
  }
  return '';
}
const boGhiChu = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/* ================================================================================================
   1. CHAY THAT tinhGiaThanh()
   ------------------------------------------------------------------------------------------------
   Cat nguyen than ham ra chay voi pool gia + cac ham phu duoc thay the. Khong mo phong lai phep
   tinh trong test: mo phong lai la test dung mot cong thuc, code dung cong thuc khac, ca hai deu
   "dat" ma san pham van sai.
   ================================================================================================ */
console.log('\n=== 1. Chay that tinhGiaThanh() ===');
const than = catKhoi(sQlsx, 'async function tinhGiaThanh(pool, order) {', '{', '}');
kiem(!!than, 'cat duoc tinhGiaThanh');

/* Pool gia: nhan dien tung cau SQL theo dau hieu roi tra so lieu dung san.
   v8.95: nhan them tuy chon — `rieng` (dong ChiPhiChungDonHang), `macDinh` (dong ChiPhiChungMacDinh),
   `thuTuConTro` (ThuTu cua cong doan con tro dang dung). Mac dinh giu dung hanh vi test v7.89. */
function taoPool(sl, o) {
  o = o || {};
  const rieng = o.rieng !== undefined ? o.rieng : [{ ID: 1, TenChiPhi: 'Điện nước', SoTien: 2000, GhiChu: '' }];
  const macDinh = o.macDinh || [];
  return {
    request: () => ({
      _in: {},
      input(k, t, v) { this._in[k] = v; return this; },
      async query(q) {
        const s = String(q);
        if (/COL_LENGTH/.test(s)) return { recordset: [{ c: 1 }] };
        if (/FROM TienDoCatChiTietCay cay/.test(s)) {
          /* 1 cay vai: 10 kg x 30.000 = 300.000 */
          return { recordset: [{ CayID: 1, MaCay: 'C1', MaVai: 'V1', TenLoaiVai: 'Cotton', TenMau: 'Đỏ',
            DonGiaNhap: 30000, KgMetDaDung: 10, TongLop: 5, KgDaXuatChoDon: 10 }] };
        }
        if (/FROM ChiPhiChungDonHang/.test(s)) return { recordset: rieng };
        if (/FROM ChiPhiChungMacDinh/.test(s)) return { recordset: macDinh };
        if (/MaCongDoan IN \('KN','CAT','QC'\)/.test(s)) {
          return { recordset: [{ StageID: 91, MaCongDoan: 'KN', ThuTu: 90 }, { StageID: 92, MaCongDoan: 'CAT', ThuTu: 20 },
                               { StageID: 93, MaCongDoan: 'QC', ThuTu: 75 }] };
        }
        if (/SELECT ThuTu FROM CongDoanSanXuat WHERE StageID = @s/.test(s)) {
          return { recordset: o.thuTuConTro != null ? [{ ThuTu: o.thuTuConTro }] : [] };
        }
        if (/PhieuNhapKhoHangChiTiet/.test(s)) return { recordset: [{ SL: sl }] };
        return { recordset: [] };
      }
    })
  };
}
/* `getStageActualQty` gia: tra theo StageID — 93 = QC, 91 = KN. */
const lamF = (qcLuyKe, knLuyKe, coBang) => new Function('sql', 'coCotQLSX', 'coBangQLSX', 'getStageActualQty', 'getTongSLCatForOrder',
  'getMaRapCuaDon', 'getDonViTinhCuaDon',
  `${than}\nreturn tinhGiaThanh;`)(
    { Int: 'Int', NVarChar: (n) => 'NVarChar', Decimal: () => 'Decimal' },
    async () => true, async () => coBang !== false,
    async (p, id, stageId) => (stageId === 93 ? (qcLuyKe || 0) : (stageId === 91 ? (knLuyKe || 0) : 0)),
    async () => 0, async () => 'R1', async () => 'Cái');
const F = lamF(0, 0, true);

(async () => {
  const order = { DonHangID: 1, MaDH: 'DH01', TenSanPham: 'Áo', TongSoLuong: 999 };

  /* Chi phi san xuat = 300.000 (vai) — cac nhom khac tra rong. Chi phi chung = 2.000 / 1 SP. */
  let d = await F(taoPool(100), order);
  console.log('\n  --- SL = 100, chi phi SX = 300.000, chi phi chung = 2.000/SP ---');
  bang(d.tong.sanXuat, 300000, 'chi phi san xuat KHONG gom chi phi chung');
  bang(d.tong.chiPhiChung, 2000, 'chi phi chung = tien cho 1 SP (nguyen so da khai)');
  bang(d.tong.chiPhiChungCaLenh, undefined,
    '⚠️ v7.89.1: BO `chiPhiChungCaLenh` — chinh con so do dat canh dong gia thanh lam nguoi doc '
    + 'tuong chi phi chung bi cong hai lan');
  bang(d.giaThanh1SP, 5000,
    '⚠️ gia thanh = 300.000/100 + 2.000 = 5.000 (KHONG phai (300.000+2.000)/100 = 3.020)');
  bang(d.tong.tongCong, 500000, 'TONG CHI PHI CA LENH = 5.000 x 100');
  bang(d.tong.tongCong, d.giaThanh1SP * d.slDungTinh,
    '⚠️ v7.89.1: TONG duoc DUNG TU gia thanh -> phep nhan in tren man hinh dung TUNG DONG');

  console.log('\n  --- Doi chieu voi cong thuc CU (de thay ro da doi) ---');
  const cu = (300000 + 2000) / 100;
  kiem(d.giaThanh1SP !== cu, `khac han cong thuc cu (cu se ra ${cu})`);

  console.log('\n  --- SL = 0: khong nhan duoc chi phi chung ---');
  d = await F(taoPool(0), order);
  bang(d.slDungTinh, 0, 'khong co SL nhap kho lan SL cat -> 0');
  bang(d.giaThanh1SP, null, 'gia thanh de NULL nhu cu, khong chia cho 0');
  bang(d.tong.tongCong, 300000, 'tong chi phi chi con phan san xuat (chua nhan duoc chi phi chung)');
  bang(d.tong.chiPhiChungCaLenh, undefined, 'khong con truong chiPhiChungCaLenh');

  console.log('\n  --- Chi phi chung = 0 thi ket qua y nhu truoc khi doi ---');
  const F2 = lamF(0, 0, true);
  const poolKhongCPC = taoPool(100, { rieng: [], macDinh: [] });
  const d0 = await F2(poolKhongCPC, order);
  bang(d0.giaThanh1SP, 3000, 'khong khai chi phi chung -> 300.000/100 = 3.000 (y nhu cu)');

  /* ============================================================================================
     1b. v8.95 — MAU SO QC + CHI PHI CHUNG MAC DINH (chay ham that, khong mo phong)
     Nguyen 2026-10-22: lay SL QC de tinh gia thanh; chot khi QC xong; chi phi chung cai dat chung.
     Chot: QC chi lam mau so khi lenh DA ROI QC; rieng thang chung (co rieng > 0 thi bo chung).
     ============================================================================================ */
  console.log('\n=== 1b. v8.95: mau so QC, QC chua xong, KN, chi phi chung mac dinh ===');
  const MD = [{ ID: 1, TenChiPhi: 'Quản lý', SoTien: 500, GhiChu: '' }, { ID: 2, TenChiPhi: 'Điện', SoTien: 300, GhiChu: '' }];

  console.log('\n  --- QC DA XONG (con tro ThuTu 80 > QC 75), QC luy ke 120, phieu NK 100 ---');
  let dq = await lamF(120, 0, true)(taoPool(100, { thuTuConTro: 80 }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dq.qcXong, true, 'qcXong = true');
  bang(dq.slDungTinh, 120, 'mau so = SL QC (120), KHONG phai phieu nhap kho (100)');
  bang(dq.donViSLDungTinh, 'Cái', 'QC xong -> don vi Cai (giaVonLenhSX duoc ghi)');
  bang(dq.giaThanh1SP, 4500, '300.000/120 + 2.000 = 4.500');

  console.log('\n  --- QC CHUA XONG (con tro ThuTu 75 = dang o QC), QC luy ke 30, phieu NK 100 ---');
  dq = await lamF(30, 0, true)(taoPool(100, { thuTuConTro: 75 }), Object.assign({}, order, { CongDoanHienTaiID: 5, TrangThai: 'Đang sản xuất' }));
  bang(dq.qcXong, false, 'qcXong = false');
  bang(dq.slDungTinh, 100, 'QC chua xong -> KHONG chia cho 30 (gap 3 lan); lui ve phieu nhap kho 100');
  bang(dq.donViSLDungTinh, 'Cái', 'phieu nhap kho van la mau so tin duoc (v8.90)');
  kiem(/QC chưa xong/.test(dq.nguonSL), 'nguonSL noi ro QC chua xong', dq.nguonSL);

  console.log('\n  --- Lenh cu: khong QC, khong phieu NK, chi co luy ke KN 100 ---');
  dq = await lamF(0, 100, true)(taoPool(0, { thuTuConTro: 90 }), Object.assign({}, order, { CongDoanHienTaiID: 5, TrangThai: 'Đang sản xuất' }));
  bang(dq.slDungTinh, 100, 'mau so = luy ke KN');
  bang(dq.donViSLDungTinh, null,
    '🔴 KN KHONG duoc "Cái" — ban v8.90 do chu "phiếu" trong cau "chua co phieu nhap kho" nen KN lot qua, gia von ghi voi mau so KN');

  console.log('\n  --- Lenh HOAN THANH (con tro NULL), QC luy ke 200 ---');
  dq = await lamF(200, 0, true)(taoPool(0, {}), Object.assign({}, order, { CongDoanHienTaiID: null, TrangThai: 'Hoàn thành' }));
  bang(dq.qcXong, true, 'Hoan thanh => qcXong');
  bang(dq.slDungTinh, 200, 'mau so = QC');

  console.log('\n  --- Chi phi chung: lenh KHONG khai rieng -> dung MAC DINH ---');
  dq = await lamF(120, 0, true)(taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MD }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dq.nguonChiPhiChung, 'chung', 'nguon = chung');
  bang(dq.tong.chiPhiChung, 800, 'tong chi phi chung = 500 + 300 (mac dinh)');
  bang(dq.giaThanh1SP, 3300, '300.000/120 + 800 = 3.300');
  bang((dq.chiPhiChung || []).every(x => x.MacDinh === true), true, 'tung dong duoc danh dau MacDinh');

  console.log('\n  --- Chi phi chung: lenh CO khai rieng -> rieng thang, BO chung (khong cong) ---');
  dq = await lamF(120, 0, true)(taoPool(100, { thuTuConTro: 80, macDinh: MD }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dq.nguonChiPhiChung, 'rieng', 'nguon = rieng');
  bang(dq.tong.chiPhiChung, 2000, 'chi lay rieng 2.000 — KHONG cong them 800 mac dinh');

  console.log('\n  --- Chi phi chung: rieng chi co dong TEN, tien 0 -> coi nhu CHUA khai, dung mac dinh ---');
  dq = await lamF(120, 0, true)(taoPool(100, { thuTuConTro: 80, rieng: [{ ID: 9, TenChiPhi: 'x', SoTien: 0, GhiChu: '' }], macDinh: MD }),
    Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dq.nguonChiPhiChung, 'chung', '🔴 dong rieng 0 dong khong duoc bo bo chung (ra soat cheo bat duoc)');
  bang(dq.tong.chiPhiChung, 800, 'van dung 800 mac dinh');

  console.log('\n  --- Chua chay migration_v882 (khong co bang mac dinh) ---');
  dq = await lamF(120, 0, false)(taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MD }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dq.nguonChiPhiChung, 'khong', 'khong co bang -> khong dung mac dinh, khong loi');
  bang(dq.tong.chiPhiChung, 0, 'chi phi chung = 0');

  /* ============================================================================================
     1c. v10.72 — CHI PHI CHUNG THEO DON VI TINH CUA LENH (Nguyen 7/12/2026)
     "Dong goi: Bo 2k, cai 1k. CFC bo 6k, cai 3k" + "khai DVT vao chi dinh lenh SX".
     Nguon don vi = DonHangSanXuat.DonViTinh (migration_v928) — PHAI la cot tren LENH vi gia thanh
     chot luc ROI QC, truoc khi co the kho.
     BON cho de sai, kiem bang CHAY THAT:
       1. Lenh khong khai don vi -> phai la 'Cái' (hanh vi cu) chu khong phai bo het chi phi chung.
       2. Dong de TRONG don vi -> ap cho MOI lenh (toan bo du lieu khai truoc v10.72 la the).
       3. Lay NHAM dong cua don vi khac -> tien gap doi / mot nua.
       4. Khong bao so dong bi bo -> nguoi xem tuong mat khoan.
     ============================================================================================ */
  console.log('\n=== 1c. v10.72 — chi phi chung theo DON VI TINH cua lenh ===');
  const MD72 = [
    { ID: 1, TenChiPhi: 'Đóng gói', SoTien: 2000, GhiChu: '', DonViTinh: 'Bộ', NhomChiPhi: '' },
    { ID: 2, TenChiPhi: 'Đóng gói', SoTien: 1000, GhiChu: '', DonViTinh: 'Cái', NhomChiPhi: '' },
    { ID: 3, TenChiPhi: 'CFC', SoTien: 6000, GhiChu: '', DonViTinh: 'Bộ', NhomChiPhi: 'CFC' },
    { ID: 4, TenChiPhi: 'CFC', SoTien: 3000, GhiChu: '', DonViTinh: 'Cái', NhomChiPhi: 'CFC' },
    { ID: 5, TenChiPhi: 'Điện nước', SoTien: 500, GhiChu: '', DonViTinh: '', NhomChiPhi: '' }
  ];
  const chayDV = async (dv) => lamF(120, 0, true)(
    taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MD72 }),
    Object.assign({}, order, { CongDoanHienTaiID: 5, DonViTinh: dv }));

  let dv = await chayDV('Bộ');
  bang(dv.donViTinhLenh, 'Bộ', 'lenh khai "Bộ" -> donViTinhLenh = Bộ');
  bang(dv.tong.chiPhiChung, 8500, '🔴 Bộ: 2.000 + 6.000 + 500 (dong trong don vi) = 8.500');
  bang(dv.soDongChungKhacDonVi, 2, 'bao ro da bo 2 dong cua don vi khac');

  dv = await chayDV('Cái');
  bang(dv.tong.chiPhiChung, 4500, '🔴 Cái: 1.000 + 3.000 + 500 = 4.500 (KHONG lan sang dong Bộ)');

  dv = await chayDV('');
  bang(dv.donViTinhLenh, 'Cái', '🔴 lenh CHUA khai don vi -> coi la Cái (hanh vi cu, lenh cu khong doi so)');
  bang(dv.tong.chiPhiChung, 4500, 'va lay dung bo cua Cái');

  dv = await chayDV(' bộ ');
  bang(dv.tong.chiPhiChung, 8500, 'so sanh bo hoa/thuong + khoang trang thua: " bộ " = "Bộ"');

  /* ============================================================================================
     🔴 v10.84 — PHEP KIEM NGUOC cho ca v10.83 da go bo.
     Nguyen: *"bo cung quy vao cai"*, *"doi voi lenh cu deu la cai het"*. Nen DU Cau truc vai co
     ghi gi thi don vi loc chi phi chung VAN chi doc o cua LENH. Chay THAT voi getDonViTinhCuaDon
     tra 'Bộ' ma o cua lenh trong => phai ra 'Cái', KHONG duoc an theo Cau truc vai.
     ============================================================================================ */
  console.log('\n  --- v10.84: Cau truc vai ghi "Bộ" cung KHONG duoc lam doi don vi cua lenh ---');
  const lamFdv = (dvCauTrucVai) => new Function('sql', 'coCotQLSX', 'coBangQLSX', 'getStageActualQty', 'getTongSLCatForOrder',
    'getMaRapCuaDon', 'getDonViTinhCuaDon',
    `${than}\nreturn tinhGiaThanh;`)(
      { Int: 'Int', NVarChar: () => 'NVarChar', Decimal: () => 'Decimal' },
      async () => true, async () => true,
      async (p, id, stageId) => (stageId === 93 ? 120 : 0),
      async () => 0, async () => 'R1', async () => dvCauTrucVai);
  let dvCu = await lamFdv('Bộ')(taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MD72 }),
    Object.assign({}, order, { CongDoanHienTaiID: 5, DonViTinh: '' }));
  bang(dvCu.tong.chiPhiChung, 4500, '🔴 o cua lenh TRONG => Cái, KHONG an theo "Bộ" cua Cau truc vai');
  bang(dvCu.chuaKhaiDonViTinh, true, 'co bao ra la lenh nay chua khai DVT');

  dvCu = await lamFdv('Cái')(taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MD72 }),
    Object.assign({}, order, { CongDoanHienTaiID: 5, DonViTinh: 'Bộ' }));
  bang(dvCu.tong.chiPhiChung, 8500, 'o cua lenh khai "Bộ" => lay bo cua Bộ');
  bang(dvCu.chuaKhaiDonViTinh, false, 'da khai thi khong bao nua');

  console.log('\n  --- Du lieu CU (moi dong deu trong don vi) KHONG duoc doi mot dong nao ---');
  const MDcu = [{ ID: 1, TenChiPhi: 'Điện nước', SoTien: 800, GhiChu: '' }];
  for (const d2 of ['', 'Bộ', 'Cái']) {
    const r = await chayDVCu(d2);
    bang(r.tong.chiPhiChung, 800, `don vi "${d2 || '(trong)'}" van ra 800 — migration khong lam lech lenh nao`);
  }
  async function chayDVCu(d2) {
    return lamF(120, 0, true)(taoPool(100, { thuTuConTro: 80, rieng: [], macDinh: MDcu }),
      Object.assign({}, order, { CongDoanHienTaiID: 5, DonViTinh: d2 }));
  }

  /* ============================================================================================
     2. NGUON GIA VON van dung ham nay -> gia von tu dong theo cong thuc moi khi bam "Nap tu lenh SX"
     ============================================================================================ */
  console.log('\n=== 2. Giá vốn vẫn dùng chung một hàm ===');
  kiem(/const \{ tinhGiaThanh, getOrderByMaDH \} = require\('\.\/qlsx'\)/.test(doc('routes/baocao.js')),
    'Nạp giá vốn từ lệnh SX dùng LẠI tinhGiaThanh (1 nguồn sự thật, không chép công thức)');

  /* ============================================================================================
     3. DANH SACH GIA THANH: Ma rap + Tong SL so cat vai chinh
     ============================================================================================ */
  console.log('\n=== 3. Danh sách giá thành: 2 cột mới ===');
  const rtList = catKhoi(sQlsx, "router.get('/giathanh', requireAuth", '{', '}');
  kiem(/const mrMap = await maRapTheoDon\(pool\)/.test(rtList),
    'mã rập lấy từ util maRapTheoDon (bản duy nhất từ v7.67), lấy 1 lần cho cả danh sách');
  kiem(/getTongSLCatForOrder\(pool, r\.DonHangID\)/.test(rtList),
    'tổng SL lấy từ getTongSLCatForOrder — hàm đã lọc đúng màu VẢI CHÍNH');
  kiem(!/KieuVai/.test(boGhiChu(rtList)),
    '⚠️ KHÔNG viết lại phép lọc màu chính ở đây (hai luật khác nhau là hai màn ra hai số)');
  kiem(/for \(let i = 0; i < rows\.length; i \+= LO\)/.test(rtList) && /Promise\.all/.test(rtList),
    'chạy theo LÔ song song, không 300 lượt nối đuôi');
  kiem(/catch \(e\) \{ r\.TongSLCatChinh = null; \}/.test(rtList),
    'lỗi một lệnh không làm hỏng cả danh sách');

  console.log('\n  --- Frontend: chạy thật renderGiaThanh ---');
  const dom = new JSDOM('<body><div class="content"><div id="qBody"></div></div></body>',
    { runScripts: 'outside-only' });
  const w = dom.window;
  const DL = { '/api/qlsx/giathanh': { data: [
    { DonHangID: 1, MaDH: 'DH01', TenSanPham: 'Áo thu', MaSanPham: 'AO01', MaRap: 'R-123',
      TongSoLuong: 999, TongSLCatChinh: 480, SoChiPhiChung: 2,
      TrangThai: 'Hoàn thành', TenCongDoan: 'Nhập kho', MaCongDoan: 'NHAPKHO', TenNhaGiaCong: null },
    { DonHangID: 2, MaDH: 'DH02', TenSanPham: 'Áo đông', MaSanPham: 'AO02', MaRap: '',
      TongSoLuong: 500, TongSLCatChinh: 0, SoChiPhiChung: 0,
      TrangThai: 'Đang sản xuất', TenCongDoan: 'May', MaCongDoan: 'MAY', TenNhaGiaCong: 'Nhà A' }
  ] } };
  Object.assign(w, {
    apiGet: async (u) => DL[u] || { data: [] }, apiPost: async () => ({}), apiPut: async () => ({}),
    apiDelete: async () => ({}), escapeHtml: (s) => String(s == null ? '' : s),
    fmtNumber: (n) => Number(n || 0).toLocaleString('vi-VN'), fmtDate: (x) => String(x || ''),
    fmtQuyDoi: (n) => String(n), toast: () => {}, searchBoxHtml: () => '<input id="s">',
    wireTableSearch: () => {}, openModal: () => w.document.createElement('div'), closeModal: () => {},
    printHtml: () => {}, homNayISO: () => '2026-09-08', uploadFile: async () => '', anhNho: (x) => x,
    enhanceInputs: () => {}, taiFile: () => {}, choAnhTai: async () => {},
    docSoTienBangChu: () => ''
  });
  /* v7.93: cot Trang thai dung CHINH statusWithStage cua common.js — cat ban THAT ra chay, khong
     stub, khong go lai: stub kieu (t)=>String(t) se cho qua ca truong hop mat cong doan/nha gia
     cong ma van bao xanh. */
  const sCommonGT = doc('../frontend/js/common.js');
  const nguonSWS = catKhoi(sCommonGT, 'function statusWithStage(', '{', '}');
  kiem(!!nguonSWS, 'cat duoc statusWithStage() that tu common.js');
  w.eval(nguonSWS + '\nwindow.statusWithStage = statusWithStage;');
  const sTest = sFe.replace('return { render, getTabs, printLenhSanXuat };',
    'return { render, getTabs, printLenhSanXuat, __t: { renderGiaThanh, buildGiaThanhBody } };');
  w.eval(sTest);
  const T = w.ModuleQLSX.__t;
  await T.renderGiaThanh({ canEdit: true });
  const t3 = w.document.getElementById('qBody').querySelector('table');
  const dauCot = [...t3.querySelectorAll('thead th')].map(th => th.textContent.trim());
  kiem(dauCot.includes('Mã rập'), 'cột đổi tên thành "Mã rập"', dauCot.join(' | '));
  kiem(!dauCot.includes('Mã hàng'), 'không còn cột "Mã hàng"');
  kiem(dauCot.some(x => x.indexOf('sổ cắt') >= 0), 'tiêu đề nói rõ Tổng SL lấy từ SỔ CẮT — vải chính');
  const soO = (tr) => [...tr.children].reduce((s, c) => s + (parseInt(c.getAttribute('colspan'), 10) || 1), 0);
  const hang = [...t3.querySelectorAll('tbody tr')];
  bang(hang.map(soO), hang.map(() => dauCot.length), `mọi hàng đủ ${dauCot.length} ô`);
  const iMR = dauCot.indexOf('Mã rập');
  bang(hang[0].children[iMR].textContent.trim(), 'R-123', 'hiện đúng MÃ RẬP, không phải mã hàng');
  kiem(hang[0].children[iMR].textContent.indexOf('AO01') < 0, 'không còn hiện mã hàng AO01');
  const iSL = dauCot.findIndex(x => x.indexOf('Tổng SL') >= 0);
  bang(hang[0].children[iSL].textContent.trim(), '480', 'hiện SL sổ cắt (480), không phải 999 khai ở lệnh');
  kiem(hang[1].children[iSL].textContent.includes('chưa ghi sổ cắt'),
    '⚠️ chưa ghi sổ cắt -> nói rõ, KHÔNG lùi về 500 khai ở Ra lệnh SX');

  console.log('\n  --- v7.93: cột TRẠNG THÁI ---');
  const iTT = dauCot.indexOf('Trạng thái');
  kiem(iTT >= 0, 'có cột "Trạng thái"', dauCot.join(' | '));
  bang(hang[0].children[iTT].textContent.trim(), 'Hoàn thành', 'lệnh xong -> "Hoàn thành"');
  kiem(/badge ok/.test(hang[0].children[iTT].innerHTML), 'dùng badge xanh của statusWithStage');
  /* ⚠️ Hai màn cùng một lệnh phải nói GIỐNG NHAU — Danh sách lệnh SX hiện kèm công đoạn và nhà
     gia công, màn Giá thành mà chỉ hiện "Đang sản xuất" trống trơn là hai màn mâu thuẫn nhau. */
  bang(hang[1].children[iTT].textContent.trim(), 'Đang sản xuất - May (Nhà A)',
    '⚠️ đang chạy -> kèm CÔNG ĐOẠN + NHÀ GIA CÔNG, y hệt Danh sách lệnh SX');
  kiem(/statusWithStage\(o\.TrangThai, o\.TenCongDoan, o\.TenNhaGiaCong, o\.MaCongDoan\)/.test(sFe),
    'gọi statusWithStage đủ 4 tham số (thiếu là mất phần công đoạn)');
  /* Backend phải TRẢ 3 trường đó, không thì frontend gọi đủ tham số cũng vô nghĩa. */
  kiem(/c\.TenCongDoan, c\.MaCongDoan, ncc1\.TenNha AS TenNhaGiaCong/.test(rtList),
    'GET /giathanh trả TenCongDoan + MaCongDoan + TenNhaGiaCong');
  kiem(/LEFT JOIN CongDoanSanXuat c ON c\.StageID = d\.CongDoanHienTaiID/.test(rtList)
    && /LEFT JOIN NhaGiaCong ncc1 ON ncc1\.NhaGiaCongID = d\.NhaGiaCongID/.test(rtList),
    'JOIN chép đúng của GET /orders (LEFT JOIN — lệnh chưa có công đoạn vẫn phải ra)');
  kiem(/d\.TrangThai/.test(rtList), 'GET /giathanh trả TrangThai');

  console.log('\n  --- Bảng bóc tách: nói rõ chi phí chung là của 1 SP ---');
  const html = T.buildGiaThanhBody({
    order: { MaDH: 'DH01', TenSanPham: 'Áo thu' },
    vai: [], phuKien: [], giaCong: [], mayNhaLam: [], inThe: [], boPhanCat: [], chiPhiChung: [],
    tong: { vai: 300000, phuKien: 0, giaCong: 0, mayNhaLam: 0, inThe: 0, boPhanCat: 0,
      chiPhiChung: 2000, sanXuat: 300000, tongCong: 500000 },
    slDungTinh: 100, nguonSL: 'SL nhập kho', giaThanh1SP: 5000
  });
  kiem(/khai cho <b>1 sản phẩm<\/b>/.test(html), 'ghi rõ chi phí chung khai cho 1 SẢN PHẨM');
  kiem(/CHI PHÍ SẢN XUẤT/.test(html), 'có dòng CHI PHÍ SẢN XUẤT tách riêng');
  kiem(/300.000 ÷ 100 \+ 2.000/.test(html), 'viết rõ phép tính giá thành ngay trên bảng');
  kiem(/TỔNG CHI PHÍ CẢ LỆNH[\s\S]{0,140}= 5.000 × 100/.test(html),
    '⚠️ v7.89.1: TỔNG viết là "giá thành × SL" — suy ra từ dòng ngay trên');
  /* ⚠️ Chính chỗ Nguyen báo lỗi: chi phí chung KHÔNG được hiện thêm một lần đã nhân SL. */
  kiem(!/× 100 = 200.000/.test(html),
    '⚠️ KHÔNG còn dòng "chi phí chung × SL" cạnh mục 7 (đó là chỗ đọc ra thành cộng hai lần)');
  /* Thứ tự đọc: giá thành phải đứng TRƯỚC tổng, để mỗi dòng suy ra từ dòng ngay trên. */
  kiem(html.indexOf('GIÁ THÀNH 1 SẢN PHẨM') < html.indexOf('TỔNG CHI PHÍ CẢ LỆNH'),
    'GIÁ THÀNH đứng TRƯỚC TỔNG (tổng là hệ quả, không phải nguồn)');

  console.log('\n=== 4. Bump ?v= ===');
  const v = (sIndex.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1];
  kiem(v && parseFloat(v) >= 7.93, 'index.html: module.qlsx.js?v= >= 7.93', String(v));
  const sM = doc('../frontend/m.html');
  const vM = (sM.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1];
  kiem(!!v && v === vM, '🔴 module.qlsx.js CUNG ?v= o ca index.html va m.html', v + ' / ' + vM);

  /* ============================================================================================
     5. v10.72 — DON VI TINH CUA LENH + CHI PHI CHUNG THEO DON VI (kiem tinh, ngoai phan chay that)
     ============================================================================================ */
  console.log('\n=== 5. v10.72 — DVT cua lenh + chi phi chung theo don vi ===');
  const sMig72 = doc('../database/migration_v928.sql');
  kiem(/ALTER TABLE dbo\.DonHangSanXuat ADD DonViTinh NVARCHAR\(30\) NULL/.test(sMig72),
    'migration_v928: them DonHangSanXuat.DonViTinh');
  kiem(/ALTER TABLE dbo\.ChiPhiChungMacDinh ADD DonViTinh NVARCHAR\(30\) NULL/.test(sMig72)
    && /ADD NhomChiPhi NVARCHAR\(100\) NULL/.test(sMig72),
    'migration_v928: ChiPhiChungMacDinh + DonViTinh + NhomChiPhi');
  kiem((sMig72.match(/IF COL_LENGTH\('dbo\.\w+', '\w+'\) IS NULL/g) || []).length >= 4 && /-d QLNoiBo/.test(sMig72),
    'gac COL_LENGTH cho moi cot + ghi ro -d QLNoiBo');
  kiem(/KHONG BACKFILL/i.test(sMig72) && !/UPDATE dbo\.ChiPhiChungMacDinh SET DonViTinh/i.test(sMig72),
    '🔴 KHONG backfill — moi dong cu de trong don vi = van ap cho moi lenh, khong lenh nao doi so');
  kiem(!/CREATE TABLE/i.test(sMig72), 'KHONG de bang moi (dung lai 2 bang chi phi chung da co)');

  kiem(/const donViLenh = \(coCotDVTLenh \? String\(order\.DonViTinh \|\| ''\)\.trim\(\) : ''\) \|\| 'Cái';/.test(sQlsx),
    "🔴 chua khai / chua chay migration -> 'Cái' (hanh vi cu)");
  /* 🔴 PHEP KIEM NGUOC (v10.84) — v10.83 da THU cho cho nay lui ve getDonViTinhCuaDon() roi GO BO:
     Nguyen xac nhan *"bo cung quy vao cai"*, *"lenh cu deu la cai het"* => DonHangChiTietVai.DonViTinh
     KHONG phai don vi Bo/Cai cua thanh pham. Lui ve no vua vo dung vua nguy (gap 'Kg'/'Met' la chi phi
     chung ve 0). Khoa lai de dung ai lam lai. */
  kiem(!/const donViLenh = dvtCotLenh \|\| dvtKhaiORaLenh;/.test(sQlsx)
    && !/donViTinhNguon:/.test(sQlsx),
    '🔴 KHONG lui ve getDonViTinhCuaDon cho don vi loc chi phi chung (da thu o v10.83 va go bo)');
  kiem(/chuaKhaiDonViTinh: coCotDVTLenh && !String\(order\.DonViTinh \|\| ''\)\.trim\(\),/.test(sQlsx),
    'thay vao do: BAO RA lenh chua khai DVT de nguoi dung biet dang bi coi la Cái');
  kiem(/const hop = tatCa\.filter\(r => !khoaDV\(r\.DonViTinh\) \|\| khoaDV\(r\.DonViTinh\) === dvLenh\);/.test(sQlsx),
    '🔴 dong TRONG don vi ap cho MOI lenh; dong co don vi chi ap cho lenh cung don vi');
  kiem(/donViTinhLenh: donViLenh, coCotDonViTinhLenh: coCotDVTLenh, soDongChungKhacDonVi/.test(sQlsx),
    'tra ve don vi + so dong bi bo de man hinh noi ro');
  kiem(/async function ghiDonViTinhLenh\(pool, donHangId, donViTinh\)/.test(sQlsx)
    && /if \(donViTinh === undefined\) return undefined;/.test(sQlsx)
    && /UPDATE DonHangSanXuat SET DonViTinh = @dv WHERE DonHangID = @id/.test(sQlsx),
    '🔴 ghi DVT bang cau UPDATE RIENG — chua chay migration thi chi mat o do, LENH VAN RA DUOC');
  kiem((sQlsx.match(/await ghiDonViTinhLenh\(pool, (donHangId|order\.DonHangID), req\.body\.donViTinh\);/g) || []).length === 2,
    'ca POST /orders lan PUT /orders deu ghi DVT');
  kiem(/Máy chủ chưa có cột ChiPhiChungMacDinh\.DonViTinh[\s\S]{0,200}migration_v928\.sql/.test(sQlsx),
    'luu don vi ma chua co cot -> 503 kem ten file, KHONG am tham nuot');

  const fq72 = sFe;   // module.qlsx.js — da doc o dau file (CLAUDE.md §2: doc het file o DAU)
  kiem(/function oDonViTinhLenhHtml\(id, chon\)/.test(fq72) && /dm && dm\.donViTinh/.test(fq72),
    "🔴 o chon DVT lay tu DANH MUC (dm.donViTinh), khong go cung 'Bộ'/'Cái'");
  kiem(/oDonViTinhLenhHtml\('inpDonViTinh', null\)/.test(fq72)
    && /oDonViTinhLenhHtml\('inpDonViTinhEdit', detail\.DonViTinh\)/.test(fq72),
    'o DVT co o CA form Ra lenh lan form Sua');
  kiem((fq72.match(/donViTinh: \((modal\.querySelector\('#inpDonViTinhEdit'\)|document\.getElementById\('inpDonViTinh'\)) \|\| \{\}\)\.value \|\| '',/g) || []).length === 2,
    'ca hai form deu gui donViTinh len');
  kiem(/donViTinh: \(r\.querySelector\('\.cpc-dv'\) \|\| \{\}\)\.value \|\| ''/.test(fq72)
    && /nhomChiPhi: \(r\.querySelector\('\.cpc-nhom'\) \|\| \{\}\)\.value \|\| null/.test(fq72),
    'form chi phi chung doc them Don vi + Nhom');
  kiem(/const items = docChiPhiChungTuForm\(modal\);/.test(fq72),
    '🔴 form RIENG dung CHUNG docChiPhiChungTuForm (khong con ban chep tay quen cot Nhom)');

  /* ============================================================================================
     6. v10.74 — DVT BAT BUOC + QC tach Ao/Quan khi la BO
     (phan "Ghi san luong khong lay mau tu vai" da chuyen sang MUC 7 — xem v10.75)
     ============================================================================================ */
  console.log('\n=== 6. v10.74 — DVT bat buoc · QC tach bo ===');
  kiem(/<select id="\$\{id\}" name="donViTinh" required>/.test(fq72)
    && /<option value="" disabled \$\{dv \? '' : 'selected'\}>-- Chọn đơn vị tính --<\/option>/.test(fq72),
    '🔴 o DVT: required + lua chon trong bi disabled (khong con "(mac dinh)" de quen)');
  kiem(/function docDonViTinhLenh\(root, id\)/.test(fq72)
    && (fq72.match(/const dvt(Edit|Moi) = docDonViTinhLenh\(/g) || []).length === 2
    && (fq72.match(/if \(!dvt(Edit|Moi)\) return;/g) || []).length === 2,
    'CA HAI form chan truoc khi gui, kem toast noi ro');
  kiem(/e\.thieuDonViTinh = true;/.test(sQlsx) && /Chưa chọn Đơn vị tính của lệnh — bắt buộc\./.test(sQlsx),
    'may chu cung chan (khong chi dua vao man hinh)');
  kiem(/if \(donViTinh === undefined\) return undefined;[\s\S]{0,400}if \(!String\(donViTinh \|\| ''\)\.trim\(\)\)/.test(sQlsx),
    '🔴 client CU khong gui (undefined) thi KHONG chan oan — chi chan khi co gui ma de trong');

  kiem(/const CAU_PHAN_BO = \['Áo', 'Quần'\];/.test(fq72) && /const TEN_DVT_BO = 'bộ';/.test(fq72),
    'cau phan cua bo khai MOT cho (Ao truoc = chuan dem bo)');
  kiem(/const laLenhBo = \(\) => String\(detail\.DonViTinh \|\| ''\)\.trim\(\)\.toLowerCase\(\) === TEN_DVT_BO;/.test(fq72),
    'so khop DVT bo hoa\\/thuong — CUNG luat voi backend');
  kiem(/const tachBo = stageCode === 'QC' && laLenhBo\(\);/.test(fq72),
    '🔴 CHI cong doan QC va CHI khi la Bo — Dong goi \\/ Kho nhap giu nguyen');
  kiem(/class="\$\{i === 0 \? 'mau-qty' : 'mau-qty-phu'\}"/.test(fq72),
    '🔴 o CHUAN (Ao) giu class .mau-qty => chanVuotSoCat + o "Da ghi\\/Con lai" chay khong sua gi');
  kiem(/if \(ds && ds\.length\) m\.phu = ds;/.test(fq72) && /tenMauPhu: i\.dataset\.cauphan \|\| null/.test(fq72),
    'gui cau phan qua chiTietMau[].phu — duong backend DA CO (von dung cho Cat), khong migration');
  kiem(/if \(Array\.isArray\(m\.phu\)\)[\s\S]{0,300}INSERT INTO TienDoChiTietMauPhu/.test(sQlsx),
    'backend van ghi m.phu nhu cu — KHONG gac rieng cong doan Cat (nen QC dung lai duoc)');

  /* ============================================================================================
     7. v10.75 — TEN MAU BAT BUOC DAT TAY, KHONG LAY TU VAI (MOI MAN, khong con tham so)

     🔴 Muc 6 cu (v10.74) kiem tham so `chiKhaiRieng`. Nguyen chot ngay sau do: *"Ten mau bat buoc
     dat tay khong lay tu vai"* — tham so bi BO han, nen cac phep kiem cu thanh SAI. CLAUDE.md §2:
     bo kiem luon do thi khong ai doc nua => sua ngay, va doi thanh phep kiem NGUOC (bao dam nhanh
     lay mau tu vai da BIEN MAT), chu khong xoa di.
     ============================================================================================ */
  console.log('\n=== 7. v10.75 — mau chi lay tu DonHangAnhMau (khai tay) ===');
  const sAM = doc('utils/anhMauLenh.js');
  const sTem = doc('routes/temnhan.js');
  kiem(/async function anhMauCuaLenh\(pool, donHangId\) \{/.test(sAM) && !/chiKhaiRieng/.test(sAM),
    '🔴 anhMauCuaLenh tro lai HAI tham so — tham so chiKhaiRieng cua v10.74 da bo han');
  kiem(/FROM \(\s*\n\s*SELECT MauSacID FROM DonHangAnhMau WHERE DonHangID = @id\s*\n\s*\) m/.test(sAM)
    && !/UNION/.test(sAM),
    '🔴 MOT NGUON duy nhat: DonHangAnhMau. Khong con UNION voi DonHangChiTietVai (Kieu Chinh)');
  kiem(/if \(!co\) return \[\];/.test(sAM),
    'chua chay migration_v918 thi tra RONG — KHONG lang le roi ve mau vai');
  kiem((sQlsx.match(/anhMauLenh\.anhMauCuaLenh\(pool, id\)/g) || []).length === 2
    && !/anhMauCuaLenh\(pool, id, true\)/.test(sQlsx),
    'CA HAI route Ghi san luong (GET + PUT) goi 2 tham so — khong con co true');

  /* Lenh CU mo ra se TRONG => phai co duong dien mot luot, nguoi dung CO Y bam. */
  kiem(/async function chepMauTuVai\(pool, donHangId, userId\)/.test(sAM)
    && /const kq = await themMauChoLenh\(pool, id, ten, userId\);/.test(sAM),
    '🔴 chepMauTuVai DUNG LAI themMauChoLenh — moi chot v918\\/v924, trung ten, do dai ten giu nguyen');
  kiem(/chepMauTuVai,/.test(sAM.slice(sAM.lastIndexOf('module.exports'))),
    'chepMauTuVai co trong module.exports (thieu dong nay la route 500)');
  kiem(/router\.post\('\/ttsp\/:id\/mau\/chep-tu-vai', SUA,/.test(sTem)
    && /AM\.chepMauTuVai\(pool, req\.params\.id, uid\(req\)\)/.test(sTem),
    'route POST \\/ttsp\\/:id\\/mau\\/chep-tu-vai gac quyen SUA');
  const fTem = doc('../frontend/js/module.temnhan.js');
  kiem(/id="tmChep"/.test(fTem) && /\/mau\/chep-tu-vai/.test(fTem)
    && /m\.querySelector\('#tmChep'\)\.addEventListener\('click', chep\);/.test(fTem),
    'nut "Chep mau tu vai" co mat + gan su kien (khong phai nut chet)');
  kiem(/const bChep = m\.querySelector\('#tmChep'\); if \(bChep\) bChep\.disabled = true;/.test(fTem),
    'chua chay migration thi KHOA luon nut chep (khong de nem loi SQL tieng Anh)');
  kiem(!/🔒/.test(fTem.slice(fTem.indexOf('async function moHopMau'), fTem.indexOf('async function luuTTSP'))),
    '🔴 bo o khoa 🔒 o cot cuoi — tu v10.75 mau nao cung go duoc (khong con mau "tu vai" bat go)');

  /* ============================================================================================
     7b. v10.78 — *"Khi vao mau thi de trang tu them tay"* (Nguyen 7/12/2026)

     Lenh CU da lo ghi ten CAY VAI vao DonHangAnhMau (truoc v10.75 man Ghi san luong liet ke ca mau
     suy tu vai, bam Luu la ghi xuong that). Khong backfill ngam, khong cau DELETE hang loat —
     cho NGUOI DUNG mot nut don o CA HAI man dung chung danh sach do.
     ============================================================================================ */
  console.log('\n=== 7b. v10.78 — nut "Xoa het mau" o ca hai man ===');
  kiem(/id="slfXoaHetMau"/.test(fq72) && /anhMau = \[\]; anhMauDaDoi = true; veAnhMau\(\);/.test(fq72),
    '🔴 Ghi san luong: nut xoa het CHI xoa tren form (bam Luu moi ghi) — huy la khong mat gi');
  kiem(/apiPut\(`\/api\/qlsx\/donhang\/\$\{lenhChon\.DonHangID\}\/anhmau`, \{ rows \}\)/.test(fq72),
    'van ghi qua PUT /donhang/:id/anhmau san co — khong de ra duong xoa hang loat moi');
  kiem(/id="tmXoaHet"/.test(fTem) && /apiDelete\(API \+ '\/ttsp\/' \+ donHangID \+ '\/mau\/' \+ x\.MauSacID\)/.test(fTem),
    '🔴 Tem nhan: xoa het dung LAI route DELETE tung mau (khong viet route xoa hang loat — §0.2)');
  kiem(/const bXoa = m\.querySelector\('#tmXoaHet'\); if \(bXoa\) bXoa\.disabled = true;/.test(fTem),
    'chua chay migration thi khoa luon nut xoa het');
  /* ⚠️ KHONG kiem phu dinh theo nguyen van cau cu: ghi chu trong ma CO trich lai cau do de giai
     thich vi sao bo ⇒ kiem tran la do oan (da vap dung bay nay o muc 7). Kiem CAU MOI thay vi vang
     mat cau cu, va kiem rang title khong con re nhanh theo `x.nguon`. */
  kiem(/title="Gỡ hẳn MÀU này khỏi lệnh \(gỡ xong KHÔNG tự hiện lại\)"/.test(fq72)
    && !/slf-am-bomau" title="Gỡ hẳn MÀU này khỏi lệnh\$\{/.test(fq72),
    '🔴 title nut "✕ màu" noi dung su that: go xong KHONG tu hien lai (tu v10.75)');
  kiem(/để trắng/.test(fq72) && /🧹 Xoá hết màu/.test(fq72),
    'cau huong dan tren form noi ro: chua khai thi DE TRANG, go tay');

  /* ============================================================================================
     8. v10.76 — HAI MAU SO: so cat mau chinh (dong CHINH) vs QC/nhap kho (gia von)

     Nguyen 7/12/2026: *"Gia thanh se tinh lay so luong tu tong cong mau chinh de tinh, con phan
     cap nhat cua QC chi la can cu theo doi"* + *"loi vai hay loi in thi van phai tinh vao chi phi
     cho ca lo hang do, so luong o QC chi de can cu tinh luong cho may, gia cong"*.

     🔴 PHEP KIEM QUAN TRONG NHAT o day la phep kiem NGUOC: `giaThanh1SP`, `slDungTinh`,
     `donViSLDungTinh` PHAI GIU NGUYEN NGHIA CU — ba truong do la dau vao GHI DU LIEU THAT
     (giaVonLenhSX.js -> GiaVonHangHoa, chotGiaThanh -> GiaThanhChot, baocao.js -> lai/lo).
     Nguyen chot "gia von VAN theo nhap kho/QC", nen doi mot trong ba la sai tien tren kho.
     ============================================================================================ */
  console.log('\n=== 8. v10.76 — gia thanh chia SO CAT, gia von van chia QC/nhap kho ===');
  /* Giong `lamF` nhung getTongSLCatForOrder tra so that thay vi 0. */
  const lamFCat = (qcLuyKe, slCatGia) => new Function('sql', 'coCotQLSX', 'coBangQLSX', 'getStageActualQty', 'getTongSLCatForOrder',
    'getMaRapCuaDon', 'getDonViTinhCuaDon',
    `${than}\nreturn tinhGiaThanh;`)(
      { Int: 'Int', NVarChar: () => 'NVarChar', Decimal: () => 'Decimal' },
      async () => true, async () => true,
      async (p, id, stageId) => (stageId === 93 ? (qcLuyKe || 0) : 0),
      async () => slCatGia, async () => 'R1', async () => 'Bộ');

  console.log('\n  --- So cat 125, QC da xong 100, chi phi SX 300.000, chung 2.000/SP ---');
  let dc = await lamFCat(100, 125)(taoPool(0, { thuTuConTro: 80 }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dc.slCat, 125, 'slCat = tong so cat mau chinh');
  bang(dc.giaThanhCat1SP, 4400, '🔴 dong CHINH = 300.000/125 + 2.000 = 4.400 (chia SO CAT)');
  bang(dc.tongCongCat, 550000, 'TONG theo dong chinh = 4.400 x 125');
  bang(dc.slHaoHut, 25, 'hao hut = 125 - 100');
  bang(dc.tyLeHaoHut, 20, 'ti le hao hut = 20%');
  /* ↓ ba dong nay la LAN CAN CUA TIEN — doi la gia von tren kho sai */
  bang(dc.slDungTinh, 100, '🔴 slDungTinh GIU NGUYEN = SL QC (mau so GIA VON), khong bi doi sang so cat');
  bang(dc.giaThanh1SP, 5000, '🔴 giaThanh1SP GIU NGUYEN = 300.000/100 + 2.000 = 5.000 (so nap vao gia von)');
  bang(dc.donViSLDungTinh, 'Cái', '🔴 co cho phep ghi gia von GIU NGUYEN');
  kiem(dc.giaThanhCat1SP < dc.giaThanh1SP,
    '🔴 chia so cat LUON THAP HON chia hang dat khi co hao hut — da noi ro voi Nguyen, co y giu');

  console.log('\n  --- Lenh CHUA ghi so cat (slCat = 0) -> lui ve cach hien CU ---');
  dc = await lamFCat(100, 0)(taoPool(0, { thuTuConTro: 80 }), Object.assign({}, order, { CongDoanHienTaiID: 5 }));
  bang(dc.giaThanhCat1SP, null, 'khong co so cat => null => man hinh lui ve dong cu (khong NaN)');
  bang(dc.tongCongCat, null, 'tongCongCat null');
  bang(dc.slHaoHut, null, 'khong so sanh duoc => null, man hinh khong hien dong chenh lech');
  bang(dc.giaThanh1SP, 5000, 'duong gia von van chay binh thuong');

  console.log('\n  --- Mau so gia von KHONG tin duoc (luy ke KN) -> khong tinh hao hut ---');
  const lamFCatKN = (knLuyKe, slCatGia) => new Function('sql', 'coCotQLSX', 'coBangQLSX', 'getStageActualQty', 'getTongSLCatForOrder',
    'getMaRapCuaDon', 'getDonViTinhCuaDon',
    `${than}\nreturn tinhGiaThanh;`)(
      { Int: 'Int', NVarChar: () => 'NVarChar', Decimal: () => 'Decimal' },
      async () => true, async () => true,
      async (p, id, stageId) => (stageId === 91 ? (knLuyKe || 0) : 0),
      async () => slCatGia, async () => 'R1', async () => 'Cái');
  dc = await lamFCatKN(100, 125)(taoPool(0, { thuTuConTro: 90 }), Object.assign({}, order, { CongDoanHienTaiID: 5, TrangThai: 'Đang sản xuất' }));
  bang(dc.donViSLDungTinh, null, 'luy ke KN khong duoc tin (y nhu v8.90)');
  bang(dc.slHaoHut, null, '🔴 mau so khong tin duoc thi KHONG dua ra con so hao hut (khong doan mo)');
  bang(dc.giaThanhCat1SP, 4400, 'dong chinh van tinh duoc tu so cat');

  /* Man hinh: dong chinh phai chia `slChinh`, va PHAI con dong doi chieu. */
  kiem(/const coCat = d\.giaThanhCat1SP != null;/.test(fq72)
    && /const slChinh = coCat \? Number\(d\.slCat\) : Number\(d\.slDungTinh\);/.test(fq72),
    '🔴 man hinh lui ve cach cu khi may chu chua copy qlsx.js moi HOAC lenh chua ghi so cat');
  kiem(/Giá vốn nhập kho<\/b> — để đối chiếu/.test(fq72) && /Đây là số nạp vào Giá vốn hàng hoá/.test(fq72),
    '🔴 van con dong "Gia von nhap kho" — bo di la co nguoi lay so chia so cat di bao gia');
  kiem(!/giaThanhCat1SP/.test(doc('utils/giaVonLenhSX.js')),
    '🔴 giaVonLenhSX.js KHONG dung giaThanhCat1SP — gia von van chia QC/nhap kho nhu cu');
  kiem(!/giaThanhCat1SP/.test(doc('routes/baocao.js')),
    '🔴 bao cao lai/lo KHONG dung giaThanhCat1SP — lai/lo phai theo gia von hang ban');

  /* ============================================================================================
     9. v10.84 — GAN DON VI TINH HANG LOAT CHO LENH CU
     Nguyen 11/12/2026: *"lam cai chon hoac can cu theo ten lenh. bo = bo. ao, quan = cai."*
     ============================================================================================ */
  console.log('\n=== 9. v10.84 — gan DVT hang loat cho lenh cu ===');
  /* CHAY THAT ham goi y (khong chi doc chuoi): bang bo dau viet tay, lech mot ky tu la goi y sai
     am tham. Cat tu `const CHU_CO_DAU` den moc chu thich ngay sau ham. */
  const iGoiY1 = sQlsx.indexOf('const CHU_CO_DAU');
  const iGoiY2 = sQlsx.indexOf('/* Danh sách lệnh để gán.');
  kiem(iGoiY1 > 0 && iGoiY2 > iGoiY1, 'tim thay khoi goiYDonViTinhTuTen trong qlsx.js');
  if (iGoiY1 > 0 && iGoiY2 > iGoiY1) {
    const khoiGoiY = sQlsx.slice(iGoiY1, iGoiY2);
    const [coDau, khongDau] = new Function(`${khoiGoiY}\nreturn [CHU_CO_DAU, CHU_KHONG_DAU];`)();
    bang(coDau.length, khongDau.length,
      '🔴 bang bo dau CAN DOI (lech la goi y cam lang sai, khong ai thay)');
    const goiY = new Function(`${khoiGoiY}\nreturn goiYDonViTinhTuTen;`)();
    bang(goiY('Bộ thể thao nam'), 'Bộ', 'ten bat dau "Bộ" -> Bộ');
    bang(goiY('BO QUAN AO TRE EM'), 'Bộ', 'go khong dau / in hoa van ra Bộ');
    bang(goiY('Áo khoác dù 2 lớp'), 'Cái', '"Áo..." -> Cái');
    bang(goiY('Quần âu nam'), 'Cái', '"Quần..." -> Cái');
    bang(goiY('Váy liền thân'), 'Cái', '"Váy..." -> Cái');
    bang(goiY('Bodysuit cotton'), '', '🔴 "Bodysuit" KHONG bi doan thanh Bộ (chi khop tron tu)');
    bang(goiY('Set 2 món mùa hè'), '', '🔴 ten la -> de TRONG cho nguoi dung chon, khong doan bua');
    bang(goiY(''), '', 'ten rong -> rong');
  }
  kiem(/router\.get\('\/donvitinh-hangloat', requireAuth, requirePermission\('QLSX', 'view'\), requireChucNang\('QLSX', 'orders'\)/.test(sQlsx),
    'GET /donvitinh-hangloat: cung cong gac voi danh sach lenh SX');
  kiem(/router\.post\('\/donvitinh-hangloat', requireAuth, requirePermission\('QLSX', 'edit'\), requireChucNang\('QLSX', 'orders'\)/.test(sQlsx),
    '🔴 POST doi quyen EDIT (doi DVT la doi chi phi chung cua lenh)');
  kiem(/return res\.json\(\{ success: true, data: \{ coCot: false, dsDonVi: \[\], rows: \[\] \} \}\);/.test(sQlsx),
    '🔴 chua chay migration_v928 -> tra coCot:false, KHONG nem loi "Invalid column name"');
  kiem(/SELECT TenDonVi FROM DanhMucDonViTinh ORDER BY TenDonVi/.test(sQlsx.slice(iGoiY2)),
    'danh sach don vi lay tu DANH MUC, khong go cung trong ma');
  kiem((sQlsx.match(/UPDATE DonHangSanXuat SET DonViTinh = @dv WHERE DonHangID = @id/g) || []).length === 1,
    '🔴 CHI MOT cau UPDATE DVT trong ca file — ghi hang loat di qua ghiDonViTinhLenh (CLAUDE.md §0.2)');
  kiem(/await ghiDonViTinhLenh\(pool, id, dv\);/.test(sQlsx),
    'vong lap goi dung ham ghi san co');
  kiem(/if \(!\(id > 0\) \|\| !dv\) continue;/.test(sQlsx),
    '🔴 dong chua chon don vi thi BO QUA, khong ghi rong de len gia tri dang co');
  kiem(/try \{ hangDoiGiaVon\.danhDau\(id\); \} catch \(e\) \{/.test(sQlsx),
    '🔴 moi lenh vua doi DVT deu vao hang doi nap lai gia von (middleware v10.77 khong bat duoc body {items})');
  kiem(/TOP 500/.test(sQlsx.slice(iGoiY2)) && /parseInt\(it && it\.donHangId, 10\)/.test(sQlsx),
    'chan so dong doc + so dong ghi (khong de mot cu bam quet ca bang)');

  kiem(/async function moGanDonViTinhHangLoat\(sauKhiLuu\)/.test(fq72),
    'man hinh: co ham mo hop gan DVT hang loat');
  kiem(/perm\.canEdit \? '<button class="btn small secondary" id="btnDVTHangLoat"/.test(fq72)
    && /if \(nutDVT\) nutDVT\.addEventListener\('click', \(\) => moGanDonViTinhHangLoat\(null\)\);/.test(fq72),
    'nut nam o thanh cong cu danh sach lenh SX, chi hien voi nguoi co quyen sua');
  /* 🔴 PHEP KIEM NGUOC — day la cho de bi "cai tien" thanh tu dong dien + tu luu. */
  const khoiGoiYFe = fq72.slice(fq72.indexOf("m.querySelector('#dvtGoiY')"), fq72.indexOf("m.querySelector('#dvtBoChon')"));
  kiem(khoiGoiYFe.length > 50 && !/apiPost/.test(khoiGoiYFe),
    '🔴 nut "Dien goi y" CHI DIEN VAO O CHON — khong tu goi API ghi (xem v10.83 da go bo)');
  kiem(/if \(!chon\.length\) \{ alert\('Chưa có dòng nào vừa được tích vừa chọn đơn vị tính\.'\); return; \}/.test(fq72)
    && /if \(!confirm\(`Ghi đơn vị tính cho \$\{chon\.length\} lệnh\?/.test(fq72),
    '🔴 phai TICH + CHON + XAC NHAN moi ghi');
  kiem(/Ctrl \+ bấm nút 🔄 Nạp lại giá vốn ngay/.test(fq72),
    'luu xong co nhac duong chay lai gia von ngay (khong phai cho hang doi)');
  kiem(/sqlcmd -S \. -d QLNoiBo -i database\\\\migration_v928\.sql/.test(fq72),
    'chua chay migration thi bao ro ten file + cau lenh, khong de man hinh trong');

  console.log('\n================================================================');
  console.log(`KET QUA: ${dat} dat / ${truot} truot`);
  process.exit(truot ? 1 : 0);
})().catch(e => { console.error('LOI TEST: ' + e.stack); process.exit(1); });
