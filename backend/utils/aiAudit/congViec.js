/* ================================================================================================
   aiAudit/congViec.js — v10.61. CHẠY MỘT LẦN RÀ SOÁT / HỎI-ĐÁP Ở NỀN, GHI VÀO AIAuditReports.

   Vì sao chạy nền: AI trả lời mất 20–120 giây; `apiFetch` của màn hình cắt ở 30 giây (common.js).
   Chờ trong request là màn hình báo "máy chủ không phản hồi" đúng lúc AI sắp xong, và pm2 restart
   giữa chừng là mất luôn. Nên:
     1. Tạo dòng AIAuditReports với TrangThai = 'dang_chay', TRẢ NGAY ReportID.
     2. Chạy gom dữ liệu → gọi AI (song song nếu 'cahai') → UPDATE dòng đó.
     3. Màn hình poll GET /api/ai-audit/reports/:id mỗi 3 giây.

   Chặn chi phí: tối đa TOI_DA_SONG_SONG lần chạy cùng lúc trong tiến trình; lần thứ ba phải chờ.
   Hỏi-đáp: tự chọn phạm vi theo từ khoá trong câu hỏi, gom với số dòng ít hơn (20) — gửi cả gói
   toàn diện cho một câu "tồn vải còn bao nhiêu" là phí.
   ================================================================================================ */
'use strict';
const { sql } = require('../../db');
const gomDuLieu = require('./gomDuLieu');
const nhaCungCap = require('./nhaCungCap');
const loiNhac = require('./loiNhac');
const cauHinh = require('./cauHinh');

const TOI_DA_SONG_SONG = 2;
let dangChay = 0;

/* Từ khoá → phạm vi, cho hỏi-đáp. Không khớp gì ⇒ toàn bộ (với số dòng nhỏ). */
const TU_KHOA = [
  ['vai', /\bvải\b|\bvai\b|cây vải|kg vải|kho vải/i],
  ['kho', /tồn kho|ton kho|thành phẩm|thanh pham|mã hàng|ma hang|hàng hoá|hang hoa|nhập kho|nhap kho|luân chuyển|luan chuyen|tồn\b|\bton\b/i],
  ['banhang', /doanh (thu|số|so)|bán hàng|ban hang|khách|khach|npp|nhà phân phối|nha phan phoi|tỉnh|tinh|shop|mặt hàng bán|ban chay/i],
  ['congno', /công nợ|cong no|phải thu|phai thu|phải trả|phai tra|\bnợ\b|\bno\b|thu tiền|thu tien/i],
  ['sanxuat', /sản xuất|san xuat|lệnh|lenh|tiến độ|tien do|quá hạn|qua han|giao hàng|giao hang|công đoạn|cong doan/i],
  ['nhansu', /nhân (sự|viên)|nhan (su|vien)|chấm công|cham cong|tăng ca|tang ca|phép|phep|nghỉ|nghi\b|bộ phận|bo phan|công nhân|cong nhan/i],
  /* v10.65: câu "bộ phận May ai lương cao nhất" phải kéo theo CẢ nhân sự lẫn lương. */
  ['luong', /lương|luong|thu nhập|thu nhap|thực lĩnh|thuc linh|phụ cấp|phu cap|thưởng|thuong\b|tạm ứng|tam ung|thuế tncn|thue tncn|bảo hiểm|bao hiem|quỹ lương|quy luong|payroll|trả công|tra cong/i]
];
function doanPhamVi(cauHoi) {
  const s = String(cauHoi || '');
  const ra = TU_KHOA.filter(([, re]) => re.test(s)).map(([k]) => k);
  return ra.length ? ra : gomDuLieu.PHAM_VI_HOP_LE.slice();
}

async function taoDong(pool, o) {
  const r = await pool.request()
    .input('loai', sql.VarChar(20), o.loai).input('pv', sql.VarChar(200), o.phamVi.join(','))
    .input('ncc', sql.VarChar(20), o.nhaCungCap).input('mg', sql.VarChar(80), o.modelGemini || null)
    .input('mo', sql.VarChar(80), o.modelOpenAI || null).input('ch', sql.NVarChar(2000), o.cauHoi || null)
    .input('u', sql.Int, o.userId || null)
    .query(`INSERT INTO AIAuditReports (Loai, PhamVi, NhaCungCap, ModelGemini, ModelOpenAI, CauHoi, NguoiChayID)
            OUTPUT INSERTED.ReportID VALUES (@loai, @pv, @ncc, @mg, @mo, @ch, @u)`);
  return Number(r.recordset[0].ReportID);
}

async function capNhat(pool, id, v) {
  const rq = pool.request().input('id', sql.Int, id)
    .input('tt', sql.VarChar(20), v.trangThai)
    .input('kg', sql.NVarChar(sql.MAX), v.ketQuaGemini == null ? null : String(v.ketQuaGemini))
    .input('ko', sql.NVarChar(sql.MAX), v.ketQuaOpenAI == null ? null : String(v.ketQuaOpenAI))
    .input('dc', sql.NVarChar(sql.MAX), v.doiChieu == null ? null : String(v.doiChieu))
    .input('lg', sql.NVarChar(1000), v.loiGemini == null ? null : String(v.loiGemini).slice(0, 1000))
    .input('lo', sql.NVarChar(1000), v.loiOpenAI == null ? null : String(v.loiOpenAI).slice(0, 1000))
    .input('dl', sql.NVarChar(sql.MAX), v.duLieuGui == null ? null : String(v.duLieuGui))
    .input('skt', sql.Int, v.soKyTuGui == null ? null : Number(v.soKyTuGui))
    .input('tg', sql.Int, v.tokenGemini == null ? null : Number(v.tokenGemini))
    .input('to', sql.Int, v.tokenOpenAI == null ? null : Number(v.tokenOpenAI))
    .input('msg', sql.Int, v.msGemini == null ? null : Number(v.msGemini))
    .input('mso', sql.Int, v.msOpenAI == null ? null : Number(v.msOpenAI));
  await rq.query(`UPDATE AIAuditReports SET TrangThai = @tt, KetQuaGemini = @kg, KetQuaOpenAI = @ko, DoiChieu = @dc,
                    LoiGemini = @lg, LoiOpenAI = @lo, DuLieuGui = @dl, SoKyTuGui = @skt,
                    TokenGemini = @tg, TokenOpenAI = @to, MsGemini = @msg, MsOpenAI = @mso,
                    XongLuc = CASE WHEN @tt IN ('xong', 'loi') THEN SYSDATETIME() ELSE XongLuc END
                  WHERE ReportID = @id`);
}

/* Chạy THẬT — không await ở route. Mọi lỗi đều bắt và ghi vào dòng, không để promise rơi. */
async function chayNen(pool, id, o) {
  dangChay++;
  let duLieuGui = null, soKyTu = null;
  try {
    const ch = await cauHinh.doc(pool);
    const khoa = await cauHinh.khoaThat(pool);
    const N = o.loai === 'ask' ? Math.min(20, ch.soDongToiDa) : ch.soDongToiDa;
    /* v10.64: mốc đầu + cửa sổ so sánh lấy từ Cấu hình (Giám đốc đặt được ở ⚙️). */
    const gom = await gomDuLieu.gom(pool, {
      tuNgay: o.tuNgay, denNgay: o.denNgay, phamVi: o.phamVi.join(','), soDongToiDa: N,
      ngayGoc: ch.ngayGoc, soNgaySoSanh: ch.soNgaySoSanh
    });
    duLieuGui = gom.chuoi; soKyTu = gom.soKyTu;
    const noiDung = o.loai === 'ask'
      ? loiNhac.hoiDap(o.cauHoi, gom.chuoi, gom.phamVi, gom.ky)
      : loiNhac.raSoatToanDien(gom.chuoi, gom.phamVi, gom.ky);

    const goiMot = async (ten) => {
      try {
        const r = await nhaCungCap.goi(ten, {
          model: ten === 'gemini' ? o.modelGemini : o.modelOpenAI,
          apiKey: ten === 'gemini' ? khoa.gemini : khoa.openai,
          heThong: loiNhac.HE_THONG, noiDung
        });
        return { ok: true, vanBan: r.vanBan, token: r.token, ms: r.ms };
      } catch (e) { return { ok: false, loi: e.message }; }
    };

    /* 'cahai' = gọi SONG SONG (Promise.all), không nối tiếp: tổng thời gian = max chứ không phải tổng. */
    const can = o.nhaCungCap === 'cahai' ? ['gemini', 'openai'] : [o.nhaCungCap];
    const kq = await Promise.all(can.map(goiMot));
    const g = can.indexOf('gemini') >= 0 ? kq[can.indexOf('gemini')] : null;
    const op = can.indexOf('openai') >= 0 ? kq[can.indexOf('openai')] : null;
    const coKetQua = (g && g.ok) || (op && op.ok);
    await capNhat(pool, id, {
      trangThai: coKetQua ? 'xong' : 'loi',
      ketQuaGemini: g && g.ok ? g.vanBan : null, ketQuaOpenAI: op && op.ok ? op.vanBan : null,
      doiChieu: (g && g.ok && op && op.ok) ? loiNhac.ghepDoiChieu(g.vanBan, op.vanBan) : null,
      loiGemini: g && !g.ok ? g.loi : null, loiOpenAI: op && !op.ok ? op.loi : null,
      duLieuGui, soKyTuGui: soKyTu,
      tokenGemini: g && g.ok ? g.token : null, tokenOpenAI: op && op.ok ? op.token : null,
      msGemini: g && g.ok ? g.ms : null, msOpenAI: op && op.ok ? op.ms : null
    });
  } catch (e) {
    try { await capNhat(pool, id, { trangThai: 'loi', loiGemini: 'Lỗi gom dữ liệu: ' + e.message, duLieuGui, soKyTuGui: soKyTu }); }
    catch (e2) { console.error('[ai-audit] khong ghi duoc loi vao AIAuditReports #' + id + ':', e2.message); }
  } finally { dangChay--; }
}

/* Vào từ route: kiểm cấu hình, tạo dòng, bắn chạy nền, trả id ngay. */
async function batDau(pool, o) {
  if (dangChay >= TOI_DA_SONG_SONG) throw new Error('Đang có ' + dangChay + ' lần rà soát chạy — chờ xong rồi chạy tiếp (chặn chi phí API).');
  const ch = await cauHinh.doc(pool);
  const khoa = await cauHinh.khoaThat(pool);
  const ncc = ['gemini', 'openai', 'cahai'].indexOf(o.nhaCungCap) >= 0 ? o.nhaCungCap : ch.nhaCungCap;
  if ((ncc === 'gemini' || ncc === 'cahai') && !khoa.gemini) throw new Error('Chưa có khoá Gemini — nhập ở Cấu hình (hoặc GEMINI_API_KEY trong backend\\.env).');
  if ((ncc === 'openai' || ncc === 'cahai') && !khoa.openai) throw new Error('Chưa có khoá OpenAI — nhập ở Cấu hình (hoặc OPENAI_API_KEY trong backend\\.env).');
  const sdk = nhaCungCap.daCaiSDK();
  if ((ncc === 'gemini' || ncc === 'cahai') && !sdk.gemini) throw new Error('Máy chủ chưa cài @google/genai — trong thư mục backend chạy: npm install @google/genai openai  rồi pm2 restart.');
  if ((ncc === 'openai' || ncc === 'cahai') && !sdk.openai) throw new Error('Máy chủ chưa cài openai — trong thư mục backend chạy: npm install @google/genai openai  rồi pm2 restart.');

  const loai = o.loai === 'ask' ? 'ask' : 'full';
  const cauHoi = loai === 'ask' ? String(o.cauHoi || '').trim().slice(0, 2000) : null;
  if (loai === 'ask' && !cauHoi) throw new Error('Chưa nhập câu hỏi.');
  let phamVi = loai === 'ask' && (!o.phamVi || o.phamVi === 'auto') ? doanPhamVi(cauHoi) : gomDuLieu.chuanPhamVi(o.phamVi);
  /* 🔴 v10.63 — CẮT THEO QUYỀN. `doanPhamVi` đoán từ TỪ KHOÁ trong câu hỏi, nên một người chỉ có
     quyền Kho mà hỏi "công nợ bao nhiêu" sẽ được đoán ra phạm vi `congno`. Route đã tính sẵn
     `phamViChoPhep`; ở đây giao lại lần nữa để KHÔNG đường nào lọt. Rỗng ⇒ chặn, không gom bừa. */
  if (Array.isArray(o.phamViChoPhep)) {
    const duoc = o.phamViChoPhep;
    const giao = phamVi.filter(x => duoc.indexOf(x) >= 0);
    if (!giao.length) {
      throw new Error('Câu hỏi này cần số liệu ở phân hệ anh/chị chưa được cấp quyền xem ('
        + phamVi.join(', ') + '). Phạm vi anh/chị hỏi được: ' + (duoc.join(', ') || 'chưa có') + '.');
    }
    phamVi = giao;
  }
  const ky = gomDuLieu.chuanKy(Object.assign({}, o, { ngayGoc: ch.ngayGoc, soNgaySoSanh: ch.soNgaySoSanh }));
  const tham = {
    loai, phamVi, nhaCungCap: ncc, modelGemini: ch.geminiModel, modelOpenAI: ch.openaiModel,
    cauHoi, userId: o.userId, tuNgay: ky.tuNgay, denNgay: ky.denNgay
  };
  const id = await taoDong(pool, tham);
  setImmediate(() => { chayNen(pool, id, tham).catch(e => console.error('[ai-audit] chayNen #' + id + ':', e.message)); });
  return { reportId: id, phamVi, nhaCungCap: ncc, ky: { tuNgay: ky.tuNgay, denNgay: ky.denNgay } };
}

async function docBaoCao(pool, id, kemDuLieu) {
  const r = (await pool.request().input('id', sql.Int, parseInt(id, 10) || 0).query(`
    SELECT ReportID, Loai, PhamVi, NhaCungCap, ModelGemini, ModelOpenAI, CauHoi, TrangThai,
           KetQuaGemini, KetQuaOpenAI, DoiChieu, LoiGemini, LoiOpenAI, SoKyTuGui,
           TokenGemini, TokenOpenAI, MsGemini, MsOpenAI, NguoiChayID,
           CONVERT(varchar(19), BatDauLuc, 120) AS BatDauLuc, CONVERT(varchar(19), XongLuc, 120) AS XongLuc
           ${kemDuLieu ? ', DuLieuGui' : ''}
    FROM AIAuditReports WHERE ReportID = @id`)).recordset[0];
  return r || null;
}

/* v10.65: `chiCuaUserId` khác null ⇒ chỉ trả báo cáo của chính người đó (người dùng thường). */
async function danhSach(pool, soDong, chiCuaUserId) {
  const n = Math.min(200, Math.max(10, parseInt(soDong, 10) || 50));
  const u = chiCuaUserId == null ? null : (parseInt(chiCuaUserId, 10) || 0);
  return (await pool.request().input('u', sql.Int, u).query(`
    SELECT TOP (${n}) r.ReportID, r.Loai, r.PhamVi, r.NhaCungCap, r.ModelGemini, r.ModelOpenAI, r.CauHoi, r.TrangThai,
           r.SoKyTuGui, r.TokenGemini, r.TokenOpenAI, r.MsGemini, r.MsOpenAI,
           CONVERT(varchar(19), r.BatDauLuc, 120) AS BatDauLuc, CONVERT(varchar(19), r.XongLuc, 120) AS XongLuc,
           u.HoTen AS NguoiChay,
           LEFT(ISNULL(r.KetQuaGemini, r.KetQuaOpenAI), 300) AS TomTat
    FROM AIAuditReports r LEFT JOIN Users u ON u.UserID = r.NguoiChayID
    WHERE (@u IS NULL OR r.NguoiChayID = @u)
    ORDER BY r.BatDauLuc DESC`)).recordset;
}

async function xoa(pool, id) {
  const r = await pool.request().input('id', sql.Int, parseInt(id, 10) || 0).query('DELETE FROM AIAuditReports WHERE ReportID = @id');
  return (r.rowsAffected && r.rowsAffected[0]) || 0;
}

module.exports = { batDau, docBaoCao, danhSach, xoa, doanPhamVi, TOI_DA_SONG_SONG };
