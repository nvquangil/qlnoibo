/* ================================================================================================
   TEM NHAN (v10.47) — THIET KE & IN TEM NHAN kieu BarTender.

   Nguyen 2/12/2026. Diem vao in tem = MOT LENH SAN XUAT; mau lay tu danh sach mau cua lenh (dung
   ham cua man Ghi san luong); BO size; ma hang chua co ma vach thi sinh EAN-13 theo dai GS1.

   🔴 KHONG co cong thuc nao trong file nay — moi luat nam o `utils/temNhan.js`. File nay chi:
      kiem quyen -> goi ham -> tra JSON. Them cong thuc o day la bat dau co hai ban tinh song song.

   QUYEN: phan he QLSX, chuc nang 'temnhan' (migration_v921 them dong ChucNang).
     · xem mau tem / du lieu lenh / cau hinh GS1 : QLSX view
     · luu mau tem, sinh ma vach                 : QLSX edit
   ================================================================================================ */
const express = require('express');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const T = require('../utils/temNhan');
const TT = require('../utils/thongTinSanPham');   // v10.49: nam truong thong tin san pham cua lenh

const router = express.Router();

/* Luoi an toan cho handler async (Express 4 khong tu bat loi trong async — nut "im lang" la do day). */
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const XEM = [requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'temnhan')];
const SUA = [requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'temnhan')];
const uid = (req) => (req.session && req.session.user ? req.session.user.userId : null);

/* ---------------- MAU TEM ---------------- */

/* Danh sach mau + danh muc nguon du lieu cho trinh thiet ke. Bang rong thi `danhSachMau` tu dung
   mau mac dinh (MAU_MAC_DINH) — khong seed bang SQL de khoi co hai ban phai giu dong bo. */
router.get('/mau', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const ds = await T.danhSachMau(pool, uid(req));
  res.json({ success: true, data: { mau: ds, nguon: T.NGUON_DU_LIEU, loaiKhoi: T.LOAI_KHOI } });
}));

/* Luu mau (them moi khi khong co :id). Tra ve canh bao cua bo chuan hoa — khoi tran khung, chu tinh
   de trong... — de trinh thiet ke hien ra thay vi nuot im lang. */
router.post('/mau', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await T.luuMau(pool, req.body, null, uid(req));
  res.json({ success: true, data: kq });
}));
router.put('/mau/:id', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await T.luuMau(pool, req.body, req.params.id, uid(req));
  res.json({ success: true, data: kq });
}));
/* Xoa = NGUNG DUNG, khong DELETE: mau da in ra hang nghin con tem, xoa han thi khong con tra lai
   duoc bo cuc da dung (va LaMacDinh co the dang tro toi no). */
router.delete('/mau/:id', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const id = parseInt(req.params.id, 10);
  if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thieu ma mau tem.' });
  const r = await pool.request().input('id', sql.Int, id)
    .query(`UPDATE LabelTemplates SET NgungDung = 1, LaMacDinh = 0, UpdatedAt = SYSDATETIME()
             WHERE MauTemID = @id AND NgungDung = 0`);
  if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Mau tem khong con hoac da ngung dung.' });
  res.json({ success: true, data: { mauTemID: id } });
}));

/* ---------------- DU LIEU IN THEO LENH SAN XUAT ---------------- */

/* v10.48 — DANH SACH LENH de CHON (co o tim, co cot "da in"). Nhe hon han /api/qlsx/orders.
   🔴 v10.47 tung co them route `/tra-lenh` (tra ma lenh go tay). Da BO HAN cung luc bo o go ma:
   go sai mot ky tu la in tem cua san pham khac. Khong de lai ma chet. */
router.get('/lenh', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const ds = await T.danhSachLenhInTem(pool, { tim: req.query.tim, soDong: req.query.soDong });
  res.json({ success: true, data: ds });
}));

/* v10.48 — danh dau DA IN. Dau vet, KHONG khoa: in lai bao nhieu lan cung duoc, chi cong them. */
router.post('/lenh/:id/da-in', SUA, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.danhDauDaInTem(pool, req.params.id, uid(req)) });
}));

/* Tra du lieu tem cua MOT lenh + danh sach mau de nhap so tem. Kem `canhBao` noi ro thieu gi
   (chua khai ma SP / ten tem / thanh phan / gia / chua co the kho) — khong de nguoi dung in ra
   roi moi phat hien tem trong. */
router.get('/lenh/:id', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const d = await T.duLieuTemTuLenh(pool, req.params.id);
  res.json({ success: true, data: d });
}));

/* ---------------- v10.57: IN TEM TU MA HANG CO SAN TRONG THE KHO ----------------
   Nguyen 5/12: *"them in tu ma hang co san trong the kho ... vi trong kho hang hoa co nhung ma can
   dan lai tem hoac thay doi thong tin"*.
   QUYEN: van la QLSX/temnhan (viec IN TEM), chi DOC the kho — khong sua gi cua kho. */
router.get('/mahang', XEM, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.danhSachMaHangInTem(pool, { tim: req.query.tim, soDong: req.query.soDong }) });
}));
router.get('/mahang/:id', XEM, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.duLieuTemTuMaHang(pool, req.params.id) });
}));
/* Tach mot chuoi dai size ("2-7" / "2,3,4") thanh tung size. 🔴 Goi lai `utils/daiSize.js` — KHONG
   de man hinh tu tach: hai ban tach la hai man in ra hai danh sach size khac nhau (v10.54). */
router.get('/tachsize', XEM, ah(async (req, res) => {
  const t = require('../utils/daiSize').tachDaiThanhSize(req.query.dai, req.query.heSo);
  res.json({ success: true, data: t });
}));

/* ---------------- THONG TIN SAN PHAM CUA LENH (v10.49) ----------------
   Nguyen 3/12: *"tach khoi hop Don gia cong doan may ... hoac dua vao luon chuc nang tem nhan"*
   ⇒ dat o DAY: man Tem nhan da list lenh SX san, va nam truong nay CHINH LA du lieu cua tem.
   Moi luat nam o `utils/thongTinSanPham.js` — route chi kiem quyen roi goi ham. */
router.get('/ttsp', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const d = await TT.danhSachLenhTTSP(pool, { tim: req.query.tim, soDong: req.query.soDong, chuaKhai: req.query.chuaKhai === '1' });
  res.json({ success: true, data: d });
}));
router.put('/ttsp/:id', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await TT.ghiThongTinSP(pool, req.params.id, req.body);
  if (kq.loi) return res.status(400).json({ success: false, message: kq.loi });
  res.json({ success: true, data: { canhBao: kq.canhBao } });
}));

/* ---------------- DANH SACH MAU CUA LENH (v10.52) ----------------
   Nguyen 3/12: *"Thong tin san pham them truong nhap ten mau: co the them mau. Ghi san luong khi
   chon lenh sx se chon mau theo tu list ten mau o thong tin san pham de tai anh len."*
   🔴 KHONG viet cau SQL o day — dung dung `utils/anhMauLenh.js`, cung ham ma man Ghi san luong va
   Phieu nhap kho dang doc. Mot nghiep vu mot luong: khai mau o day thi hai man kia hien ra ngay. */
const AM = require('../utils/anhMauLenh');
router.get('/ttsp/:id/mau', XEM, ah(async (req, res) => {
  const pool = await getPool();
  /* `coNull` = đã chạy migration_v924 chưa. Chưa thì màn hình KHOÁ ô thêm màu và nói rõ phải chạy
     file nào — không để người dùng bấm rồi nhận một câu lỗi SQL tiếng Anh (Nguyen gặp 4/12). */
  /* v11.79: màu vải + lý do từng nguồn — ô trống ở 🎨 Màu phải nói vì sao (DH2612248: lệnh mới, dòng vải gõ màu tự do). */
  const mv = await AM.mauVaiCuaLenhChiTiet(pool, req.params.id);
  res.json({ success: true, data: {
    mau: await AM.anhMauCuaLenh(pool, req.params.id),
    coBang: await AM.coBang(pool),
    coNull: await AM.coChoNullLinkAnh(pool),
    /* v11.77: màu vải của lệnh (sổ Cắt ∪ Kho nhập ∪ vải đã xuất ∪ chỉ định vải ∪ dòng vải Chính) cho ô "Màu vải" cạnh mỗi màu. */
    mauVai: mv.ds,
    mauVaiNguon: mv.nguon,
    coCotMauVai: await AM.coCotMauVai(pool),
    coBangMauVai: await AM.coBangMauVai(pool)   // v11.78: bảng DonHangMauVai (migration_v946) — chưa có thì khoá ô nối
  } });
}));
/* v11.77 (Nguyen 31/12): nối màu thành phẩm với màu vải. v11.78: NHIỀU màu vải — body { mauVaiIds: [...] } (rỗng = bỏ nối hết);
   vẫn nhận { mauVaiId } đơn của bản cũ. Luật + gác (mỗi màu vải một màu thành phẩm) ở utils/anhMauLenh.datMauVaiChoMau. */
router.put('/ttsp/:id/mau/:mauSacID/mau-vai', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  const kq = await AM.datMauVaiChoMau(pool, req.params.id, req.params.mauSacID, b.mauVaiIds !== undefined ? b.mauVaiIds : b.mauVaiId);
  res.json({ success: true, data: Object.assign(kq, { mau: await AM.anhMauCuaLenh(pool, req.params.id) }) });
}));
router.post('/ttsp/:id/mau', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await AM.themMauChoLenh(pool, req.params.id, (req.body || {}).tenMau, uid(req));
  res.json({ success: true, data: Object.assign(kq, { mau: await AM.anhMauCuaLenh(pool, req.params.id) }) });
}));
/* 🔴 v10.75: chép màu từ cấu trúc vải xuống danh sách khai tay — MỘT LƯỢT, do người dùng cố ý bấm.
   Cần cho lệnh CŨ: từ v10.75 màu không tự suy từ vải nữa nên danh sách của chúng trống trơn. */
router.post('/ttsp/:id/mau/chep-tu-vai', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await AM.chepMauTuVai(pool, req.params.id, uid(req));
  res.json({ success: true, data: Object.assign(kq, { mau: await AM.anhMauCuaLenh(pool, req.params.id) }) });
}));
router.delete('/ttsp/:id/mau/:mauSacID', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await AM.boMauKhoiLenh(pool, req.params.id, req.params.mauSacID);
  res.json({ success: true, data: Object.assign(kq, { mau: await AM.anhMauCuaLenh(pool, req.params.id) }) });
}));

/* ---------------- DAI MA VACH GS1 ---------------- */

router.get('/gs1', XEM, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.docCauHinhGS1(pool) });
}));
router.put('/gs1', SUA, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.luuCauHinhGS1(pool, req.body) });
}));
/* Cap ma vach cho mot ma hang the kho. Da co ma hop le thi GIU NGUYEN (tra moi:false) —
   doi ma vach cua hang da ban ra la khong gap lai duoc.
   🔴 QUYEN KHAC cac route con lai: day la GHI VAO THE KHO (TheKhoHangHoa.MaBarcode), du lieu kho,
   in len hang ban ra va khong thu hoi duoc ⇒ doi quyen KHOHANG edit, khong phai QLSX edit.
   (Ra soat 2/12: de QLSX edit thi moi nguoi lam san xuat deu ghi duoc vao danh muc kho.) */
const CAP_MA = [requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('QLSX', 'temnhan')];
router.post('/mavach/:maHangID', CAP_MA, ah(async (req, res) => {
  const pool = await getPool();
  const kq = await T.capMaVachChoMaHang(pool, req.params.maHangID);
  res.json({ success: true, data: kq });
}));

/* v10.57 (Nguyen 5/12: *"Dai ma vach khi ma duoc tao the hien list o duoi gan voi ma hang nao lenh
   sx nao, co the xoa di tao lai duoc"*).
   XEM danh sach: quyen XEM nhu cac route doc khac.
   THU HOI: ghi vao THE KHO ⇒ cung quyen KHOHANG edit nhu luc cap ma. */
router.get('/gs1/dsmavach', XEM, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.danhSachMaVachDaCap(pool, { soDong: req.query.soDong }) });
}));
router.delete('/gs1/mavach/:maHangID', CAP_MA, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await T.thuHoiMaVach(pool, req.params.maHangID) });
}));

/* ---------------- v11.63: IN TRỰC TIẾP MÁY IN TEM (TSPL / ZPL, không qua driver) ----------------
   Nguyen 30/12/2026: "Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này". Trình duyệt dựng
   ảnh 1 bit đúng DPI (module.temnhan.js inTrucTiep) + danh sách khối mã vạch; ở đây chỉ: kiểm quyền →
   đóng gói lệnh (utils/temTruc.js) → gửi (utils/mayInTem.js — cùng cấu hình MAY_IN_TEM với tem cây vải).
   Mỗi yêu cầu một LÔ ≤ 10 trang (trình duyệt chia), mỗi lô một kết nối tới máy in. */
const MI = require('../utils/mayInTem');
const TR = require('../utils/temTruc');
router.get('/may-in', XEM, ah(async (req, res) => {
  const cfg = await MI.getPrinterConfig(await getPool());
  res.json({ success: true, data: Object.assign({}, cfg, { moTa: MI.moTa(cfg) }) });
}));
router.put('/may-in', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const cfg = MI.chuanCauHinh(req.body, await MI.getPrinterConfig(pool));
  await MI.luuCauHinh(pool, cfg);
  res.json({ success: true, data: Object.assign({}, cfg, { moTa: MI.moTa(cfg) }) });
}));
router.post('/may-in/thu', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const cfg = MI.chuanCauHinh(req.body, await MI.getPrinterConfig(pool));
  try { await MI.thuKetNoi(cfg); } catch (e) { return res.status(400).json({ success: false, message: e.message }); }
  res.json({ success: true, message: 'Kết nối được máy in ' + MI.moTa(cfg) + '. Chưa ra tem thì xem Loại lệnh (TSPL/ZPL) và DPI.' });
}));
router.post('/in-truc-tiep', SUA, ah(async (req, res) => {
  const pool = await getPool();
  const cfg = await MI.getPrinterConfig(pool);
  if (!cfg.enabled) return res.status(400).json({ success: false, message: 'Chưa bật in trực tiếp — bấm ⚙️ Máy in tem, tích "Bật in trực tiếp".' });
  if (!cfg.ip && !cfg.duongChiaSe) return res.status(400).json({ success: false, message: 'Chưa khai IP (hoặc máy in chia sẻ) — bấm ⚙️ Máy in tem.' });
  const b = req.body || {};
  let trang, kho;
  try { trang = TR.chuanTrang(b.trang); kho = TR.chuanKho(b.kho); }
  catch (e) { return res.status(400).json({ success: false, message: e.message }); }
  if (trang.length > 10) return res.status(400).json({ success: false, message: 'Mỗi yêu cầu tối đa 10 trang (trình duyệt tự chia lô).' });
  const data = TR.dungLenh({ loaiLenh: cfg.loaiLenh, dpi: cfg.dpi, kho, xoay180: !!cfg.xoay180, dichDocMm: Number(cfg.dichDocMm) || 0, soBan: b.soBan, trang });
  try { await MI.guiTheoCauHinh(cfg, data, { hetGioMs: 30000 }); }
  catch (e) { return res.status(400).json({ success: false, message: e.message }); }
  res.json({ success: true, data: { soTrang: trang.length, soByte: data.length, mayIn: MI.moTa(cfg), loaiLenh: cfg.loaiLenh, dpi: cfg.dpi } });
}));

module.exports = router;
