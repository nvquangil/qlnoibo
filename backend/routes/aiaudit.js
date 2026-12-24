/* ================================================================================================
   routes/aiaudit.js — v10.61. TRỢ LÝ AI RÀ SOÁT & BÁO CÁO DỮ LIỆU (Gemini + ChatGPT).
   Nguyen 5/12/2026.

   🔴 File này KHÔNG có công thức, KHÔNG có SQL nghiệp vụ. Chỉ: kiểm quyền → gọi utils/aiAudit → trả JSON.

   QUYỀN:
     · xem / chạy / hỏi : BAOCAO view + chức năng BAOCAO/aiaudit (migration_v925 đặt MacDinhCho = 0
                          ⇒ ẨN mặc định, Admin cấp tay cho Giám đốc). Admin luôn qua.
     · đổi cấu hình / khoá API / xoá báo cáo : CHỈ ADMIN (`chiAdmin`). Khoá API là bí mật hạ tầng.

   ĐƯỜNG:
     GET    /cauhinh                 cấu hình (khoá đã CHE), SDK đã cài chưa, migration đã chạy chưa
     PUT    /cauhinh                 (admin) đổi nhà cung cấp / model / khoá
     GET    /xemtruoc-dulieu         gói dữ liệu SẼ GỬI — để Giám đốc xem chính xác thứ rời khỏi công ty
     POST   /full-scan               bắt đầu rà soát toàn diện (chạy nền) → { reportId }
     POST   /ask                     bắt đầu hỏi-đáp (chạy nền) → { reportId }
     GET    /reports                 lịch sử
     GET    /reports/:id             một báo cáo (poll trạng thái); ?dulieu=1 kèm gói đã gửi
     GET    /reports/:id/excel       xuất Excel (exceljs — thư viện đã có trong package.json)
     DELETE /reports/:id             (admin)
   PDF: màn hình dùng `printHtml` của common.js (một đường in cho cả phần mềm), không có route PDF riêng.
   ================================================================================================ */
'use strict';
const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const cauHinh = require('../utils/aiAudit/cauHinh');
const congViec = require('../utils/aiAudit/congViec');
const gomDuLieu = require('../utils/aiAudit/gomDuLieu');
const nhaCungCap = require('../utils/aiAudit/nhaCungCap');

const router = express.Router();
const XEM = [requireAuth, requirePermission('BAOCAO', 'view'), requireChucNang('BAOCAO', 'aiaudit')];
function chiAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.isAdmin) return next();
  return res.status(403).json({ success: false, message: 'Chỉ Admin mới được đổi cấu hình AI / khoá API.' });
}
const ah = (fn) => (req, res) => fn(req, res).catch(e => {
  console.error('[ai-audit]', e);
  res.status(400).json({ success: false, message: e.message });
});
const uid = (req) => req.session.user.userId || req.session.user.UserID || null;

/* ================================================================================================
   v10.63 — BONG BÓNG CHO *MỌI* NGƯỜI DÙNG (Nguyen 5/12/2026: "để mặc định các user đều có bong
   bóng trợ lý AI để sử dụng").

   🔴 ĐÂY LÀ QUYẾT ĐỊNH VỀ LỘ DỮ LIỆU, KHÔNG PHẢI CHỈ LÀ BẬT MỘT NÚT.
   Trợ lý đọc được tồn kho, doanh số, công nợ, lương. Mở nút cho tất cả mà KHÔNG chặn gì thì một
   thợ may hỏi "doanh số tháng này bao nhiêu" là ra ngay. Nên:

     · Nút  : mọi người đã đăng nhập đều có (đúng ý anh).
     · Dữ liệu: CHỈ những phạm vi mà chính người đó ĐÃ có quyền xem ở phân hệ tương ứng.
       Không cấp quyền mới cho ai — chỉ mượn lại quyền sẵn có. Ai có `BAOCAO view` (Giám đốc)
       thì vẫn hỏi được tất cả như cũ.
     · Không có phạm vi nào ⇒ bong bóng vẫn hiện nhưng nói thẳng "tài khoản chưa có dữ liệu nào
       để hỏi", không trả lời bừa.

   Muốn mở toang cho tất cả (ai cũng hỏi được mọi thứ): đổi `QUYEN_PHAM_VI` thành `{}` — nhưng
   tôi KHÔNG khuyên, vì lương và công nợ nằm trong đó.
   ================================================================================================ */
const QUYEN_PHAM_VI = {
  kho: 'KHOHANG',       // tồn kho hàng hoá
  vai: 'KHOVAI',        // tồn vải
  banhang: 'KHOHANG',   // phiếu bán hàng nằm dưới quyền KHOHANG (routes/banhang.js)
  congno: 'CONGNO',
  sanxuat: 'QLSX',
  nhansu: 'PAYROLL',    // chấm công / phép — chặt nhất
  luong: 'PAYROLL'      // v10.65: bảng lương — cùng quyền với nhân sự, chặt nhất
};

function coQuyenXem(user, moduleCode) {
  if (!user) return false;
  if (user.isAdmin) return true;
  const p = user.permissions && user.permissions[moduleCode];
  return !!(p && p.canView);
}

/* Phạm vi người này được phép hỏi. BAOCAO view = xem tất (đường của Giám đốc, giữ nguyên). */
function phamViChoNguoi(user) {
  if (!user) return [];
  if (user.isAdmin || coQuyenXem(user, 'BAOCAO')) return gomDuLieu.PHAM_VI_HOP_LE.slice();
  return gomDuLieu.PHAM_VI_HOP_LE.filter(pv => coQuyenXem(user, QUYEN_PHAM_VI[pv]));
}

/* Giao phạm vi người dùng CHỌN với phạm vi người đó ĐƯỢC PHÉP. Rỗng ⇒ ném lỗi nói rõ. */
function locPhamVi(user, pvYeuCau) {
  const duoc = phamViChoNguoi(user);
  if (!duoc.length) {
    throw new Error('Tài khoản của anh/chị chưa được xem phân hệ nào có số liệu để hỏi'
      + ' (kho hàng, kho vải, công nợ, sản xuất, nhân sự). Nhờ Admin cấp quyền xem phân hệ tương ứng.');
  }
  const s = String(pvYeuCau || '').trim().toLowerCase();
  if (!s || s === 'auto' || s === 'all' || s === 'toanbo') return { phamVi: duoc.join(','), duoc, tuDong: s === 'auto' };
  const chon = s.split(',').map(x => x.trim()).filter(x => duoc.indexOf(x) >= 0);
  return { phamVi: (chon.length ? chon : duoc).join(','), duoc, tuDong: false };
}

/* Người dùng thường chỉ đọc được báo cáo CỦA CHÍNH MÌNH; có BAOCAO/aiaudit thì đọc được tất. */
function coQuyenXemHet(req) {
  const u = req.session && req.session.user;
  if (!u) return false;
  if (u.isAdmin) return true;
  if (!coQuyenXem(u, 'BAOCAO')) return false;
  const cn = u.chucNangPerm && u.chucNangPerm['BAOCAO:aiaudit'];
  return cn ? !!cn.canView : true;
}

/* Chưa chạy migration_v925 thì nói ngay, không để từng route ném lỗi "Invalid object name". */
let _coBang = false;
async function coBangBaoCao(pool) {
  if (_coBang) return true;
  try { const r = (await pool.request().query("SELECT OBJECT_ID('dbo.AIAuditReports','U') AS o")).recordset[0]; _coBang = !!(r && r.o != null); } catch (e) { _coBang = false; }
  return _coBang;
}
const LOI_MIG = 'Chưa chạy database\\migration_v925.sql trên máy chủ — chạy: sqlcmd -S . -E -d QLNoiBo -i database\\migration_v925.sql rồi thử lại (không cần restart).';

/* v10.63: MỌI người đã đăng nhập đều đọc được cấu hình (để bong bóng biết nên hiện gì).
   Dữ liệu trả về không có khoá API — `choManHinh` đã che sẵn. `phamVi` là phạm vi CỦA RIÊNG
   người này, `xemHet` cho biết có được vào tab Rà soát AI đầy đủ không. */
router.get('/cauhinh', requireAuth, ah(async (req, res) => {
  const pool = await getPool();
  const u = req.session.user;
  const ch = await cauHinh.choManHinh(pool);
  const duoc = phamViChoNguoi(u);
  res.json({ success: true, data: Object.assign(ch, {
    sdk: nhaCungCap.daCaiSDK(), coBang: await coBangBaoCao(pool), laAdmin: !!u.isAdmin,
    phamVi: duoc, phamViTatCa: gomDuLieu.PHAM_VI_HOP_LE, xemHet: coQuyenXemHet(req),
    timeoutGiay: Math.round(nhaCungCap.TIMEOUT_MS / 1000)
  }) });
}));

router.put('/cauhinh', requireAuth, chiAdmin, ah(async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  await cauHinh.luu(pool, {
    nhaCungCap: b.nhaCungCap, geminiModel: b.geminiModel, openaiModel: b.openaiModel,
    geminiKey: b.geminiKey, openaiKey: b.openaiKey, soDongToiDa: b.soDongToiDa,
    ngayGoc: b.ngayGoc, soNgaySoSanh: b.soNgaySoSanh      // v10.64: mốc thời gian đặt được
  });
  res.json({ success: true, data: await cauHinh.choManHinh(pool) });
}));

/* ------------------------------------------------------------------------------------------------
   DANH SÁCH MODEL — TỰ CẬP NHẬT TỪ API (v10.61a, Nguyen 5/12/2026: "để tự cập nhật các gói của
   Gemini và chatGPT theo API").

   Hỏi thẳng nhà cung cấp `GET /v1beta/models` (Gemini) và `GET /v1/models` (OpenAI) nên không bao
   giờ lạc hậu. CHỈ ADMIN: dùng khoá API của công ty, và chỉ mở ở màn Cấu hình.
   Nhớ 10 phút để không gọi lại mỗi lần mở hộp. `?moi=1` để ép tra lại.
   Gọi hỏng (hết khoá / mất mạng / Node cũ) ⇒ KHÔNG lỗi màn hình: trả danh sách gợi ý tĩnh kèm
   `loi` để màn hình ghi một dòng vàng. Luật §0.1: thiếu thứ phụ thì lùi, không chết.
   ------------------------------------------------------------------------------------------------ */
const NHO_MODEL_MS = 10 * 60 * 1000;
const _nhoModel = {};   // { gemini: {luc, ds}, openai: {...} }

router.get('/models', requireAuth, chiAdmin, ah(async (req, res) => {
  const ncc = req.query.ncc === 'openai' ? 'openai' : 'gemini';
  const epMoi = String(req.query.moi || '') === '1';
  const tinh = ncc === 'gemini' ? cauHinh.MODEL_GEMINI : cauHinh.MODEL_OPENAI;
  const n = _nhoModel[ncc];
  if (!epMoi && n && (Date.now() - n.luc) < NHO_MODEL_MS) {
    return res.json({ success: true, data: { ncc, ds: n.ds, nguon: 'nho', loi: null } });
  }
  const pool = await getPool();
  const k = await cauHinh.khoaThat(pool);
  try {
    const r = await nhaCungCap.dsModel(ncc, ncc === 'gemini' ? k.gemini : k.openai);
    _nhoModel[ncc] = { luc: Date.now(), ds: r.ds };
    res.json({ success: true, data: { ncc, ds: r.ds, nguon: 'api', loi: null } });
  } catch (e) {
    res.json({ success: true, data: { ncc, ds: tinh.map(id => ({ id, ten: '', vao: null, ra: null })), nguon: 'goiy', loi: e.message } });
  }
}));

/* Xem trước gói dữ liệu — KHÔNG gọi AI, không tốn tiền. Cho Giám đốc thấy đúng thứ sẽ gửi đi. */
router.get('/xemtruoc-dulieu', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const ch = await cauHinh.doc(pool);
  const g = await gomDuLieu.gom(pool, {
    tuNgay: req.query.tuNgay, denNgay: req.query.denNgay, phamVi: req.query.phamVi,
    soDongToiDa: ch.soDongToiDa, ngayGoc: ch.ngayGoc, soNgaySoSanh: ch.soNgaySoSanh
  });
  res.json({ success: true, data: { goi: g.goi, soKyTu: g.soKyTu, phamVi: g.phamVi, ky: g.ky } });
}));

/* 🔴 v10.65 (Nguyen: "cho rà soát hết tất cả dữ liệu của công ty. Ai có quyền chức năng nào thì
   rà soát và báo cáo trong quyền hạn chức năng của mình").
   Rà soát toàn diện nay MỞ cho mọi người đã đăng nhập, nhưng phạm vi cắt theo quyền của chính họ:
   Giám đốc rà cả công ty; tổ trưởng chỉ có QLSX thì rà đúng phần sản xuất. */
router.post('/full-scan', requireAuth, ah(async (req, res) => {
  const pool = await getPool();
  if (!(await coBangBaoCao(pool))) throw new Error(LOI_MIG);
  const b = req.body || {};
  const l = locPhamVi(req.session.user, b.phamVi);
  const kq = await congViec.batDau(pool, {
    loai: 'full', phamVi: l.phamVi, phamViChoPhep: l.duoc,
    nhaCungCap: b.nhaCungCap, tuNgay: b.tuNgay, denNgay: b.denNgay, userId: uid(req)
  });
  res.json({ success: true, data: Object.assign({}, kq, { phamViDuoc: l.duoc }) });
}));

/* 🔴 v10.63: HỎI ĐÁP mở cho MỌI người đã đăng nhập (bong bóng), nhưng dữ liệu bị CẮT theo quyền
   của chính người hỏi — `locPhamVi` ném lỗi tiếng Việt nếu người đó không có phân hệ nào. */
router.post('/ask', requireAuth, ah(async (req, res) => {
  const pool = await getPool();
  if (!(await coBangBaoCao(pool))) throw new Error(LOI_MIG);
  const b = req.body || {};
  const l = locPhamVi(req.session.user, b.phamVi || (coQuyenXemHet(req) ? 'auto' : ''));
  const kq = await congViec.batDau(pool, {
    loai: 'ask', cauHoi: b.cauHoi, phamVi: l.tuDong ? 'auto' : l.phamVi, phamViChoPhep: l.duoc,
    nhaCungCap: b.nhaCungCap, tuNgay: b.tuNgay, denNgay: b.denNgay, userId: uid(req)
  });
  res.json({ success: true, data: Object.assign({}, kq, { phamViDuoc: l.duoc }) });
}));

/* Lịch sử: ai xem hết thì thấy tất; người thường chỉ thấy báo cáo CỦA MÌNH. */
router.get('/reports', requireAuth, ah(async (req, res) => {
  const pool = await getPool();
  if (!(await coBangBaoCao(pool))) return res.json({ success: true, data: [], canhBao: LOI_MIG });
  const chiCuaToi = coQuyenXemHet(req) ? null : uid(req);
  res.json({ success: true, data: await congViec.danhSach(pool, req.query.soDong, chiCuaToi) });
}));

/* Đọc báo cáo: ai có quyền xem hết thì đọc tất; người dùng thường CHỈ đọc báo cáo của CHÍNH MÌNH
   (bong bóng cần đọc lại kết quả câu mình vừa hỏi). Không được để người này đọc câu người kia. */
router.get('/reports/:id', requireAuth, ah(async (req, res) => {
  const pool = await getPool();
  if (!(await coBangBaoCao(pool))) throw new Error(LOI_MIG);
  const r = await congViec.docBaoCao(pool, req.params.id, req.query.dulieu === '1');
  if (!r) return res.status(404).json({ success: false, message: 'Không có báo cáo #' + req.params.id });
  if (!coQuyenXemHet(req) && Number(r.NguoiChayID) !== Number(uid(req))) {
    return res.status(403).json({ success: false, message: 'Báo cáo này không phải của anh/chị.' });
  }
  res.json({ success: true, data: r });
}));

router.delete('/reports/:id', requireAuth, chiAdmin, ah(async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: { daXoa: await congViec.xoa(pool, req.params.id) } });
}));

/* Excel: sheet 1 = báo cáo (mỗi dòng Markdown một ô — mở Excel vẫn đọc được), sheet 2 = gói dữ liệu
   phẳng hoá (đường dẫn.khoá → giá trị). Dùng `exceljs` đã có sẵn trong package.json (baocao.js dùng). */
router.get('/reports/:id/excel', XEM, ah(async (req, res) => {
  const pool = await getPool();
  const r = await congViec.docBaoCao(pool, req.params.id, true);
  if (!r) return res.status(404).json({ success: false, message: 'Không có báo cáo #' + req.params.id });
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  const them = (ten, vanBan) => {
    if (!vanBan) return;
    const ws = wb.addWorksheet(ten);
    ws.columns = [{ header: 'Nội dung', key: 'n', width: 140 }];
    String(vanBan).split('\n').forEach(l => ws.addRow({ n: l }));
    ws.getRow(1).font = { bold: true };
  };
  them('Gemini', r.KetQuaGemini); them('ChatGPT', r.KetQuaOpenAI); them('Doi chieu', r.DoiChieu);
  const ws = wb.addWorksheet('Thong tin');
  ws.columns = [{ header: 'Mục', key: 'k', width: 24 }, { header: 'Giá trị', key: 'v', width: 80 }];
  [['Mã báo cáo', r.ReportID], ['Loại', r.Loai], ['Phạm vi', r.PhamVi], ['Nhà cung cấp', r.NhaCungCap],
   ['Model Gemini', r.ModelGemini], ['Model OpenAI', r.ModelOpenAI], ['Câu hỏi', r.CauHoi],
   ['Bắt đầu', r.BatDauLuc], ['Xong', r.XongLuc], ['Ký tự gửi', r.SoKyTuGui],
   ['Token Gemini', r.TokenGemini], ['Token OpenAI', r.TokenOpenAI], ['Lỗi Gemini', r.LoiGemini], ['Lỗi OpenAI', r.LoiOpenAI]]
    .forEach(([k, v]) => ws.addRow({ k, v: v == null ? '' : String(v) }));
  /* Gói dữ liệu phẳng hoá — sheet này mới là thứ kế toán dùng để kiểm lại từng số AI nêu. */
  const wd = wb.addWorksheet('Du lieu da gui');
  wd.columns = [{ header: 'Đường dẫn', key: 'p', width: 60 }, { header: 'Giá trị', key: 'v', width: 60 }];
  let goi = null; try { goi = JSON.parse(r.DuLieuGui || 'null'); } catch (e) { goi = null; }
  const phang = (x, p) => {
    if (x && typeof x === 'object') Object.keys(x).forEach(k => phang(x[k], p ? p + '.' + k : k));
    else wd.addRow({ p, v: x == null ? '' : String(x) });
  };
  if (goi) phang(goi, ''); else wd.addRow({ p: '(gói dữ liệu không đọc được / đã cắt)', v: '' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="AI_RaSoat_' + r.ReportID + '.xlsx"');
  await wb.xlsx.write(res);
  res.end();
}));

module.exports = router;
