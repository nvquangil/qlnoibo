/* ================================================================================================
   canhDonDat.js — v10.41. CANH BẢNG ĐƠN KHÁCH ĐẶT HÀNG, ĐỔI LÀ BÁO QUA SSE 'don-dat-doi'.

   Nguyen 30/11: "khi đặt hàng hay xóa ở Đơn khách đặt hàng đều cập nhật sang Zalo bán hàng luôn.
   Luôn luôn đồng bộ đơn đặt. Khi hoàn thành đơn đặt sang PBH thì ở Zalo không còn hiện ở Đơn chờ
   xuất của khách."

   VÌ SAO CANH CSDL chứ không gọi "báo đổi" ở từng chỗ ghi:
     DonKhachDatHang được ghi từ ÍT NHẤT BỐN file — routes/khohang.js (đặt, sửa, xác nhận, đổi trạng
     thái, xoá), routes/banhang.js (lưu phiếu BH đánh dấu 'Đã xuất hàng' + PhieuBHID; sửa/xoá phiếu
     trả đơn về 'Chờ xử lý'), routes/public.js (khách tự đặt / sửa / huỷ trên web), routes/dms.js
     (đơn đi tuyến). Mười mấy chỗ, toàn đường ghi của bán hàng thật — chen một dòng "báo đổi" vào
     mỗi chỗ là mười mấy cơ hội làm hỏng phiếu bán hàng chỉ để có thông báo, và chỗ nào quên là
     màn Zalo lại "vẫn như cũ" (bài học "đổi nghĩa cột ⇒ grep tên bảng, sửa mọi màn").
     Canh ở CSDL thì MỘT chỗ, không đụng file nào ở trên, chỗ ghi mới sau này (hay sửa tay bằng SQL)
     cũng được bắt. Đánh đổi: trễ tối đa NHIP_MS (5 giây) và một câu COUNT/CHECKSUM nhẹ mỗi 5 giây
     — CHỈ khi có người đang mở phần mềm (có kết nối SSE), không ai online thì không chạy.

   DẤU VẾT = COUNT + SUM(DonID) + MAX(DonID) + CHECKSUM_AGG(CHECKSUM(các cột màn Zalo nhìn)) trên ĐÚNG
   tập đơn mà GET /api/banhang/donchoxuat trả về (Chờ xác nhận / Chờ xử lý, chưa có phiếu). Đơn mới
   → COUNT/SUM đổi; sửa số lượng/màu → CHECKSUM đổi; huỷ / xoá / lên phiếu → rời tập → COUNT/SUM đổi;
   xoá phiếu → đơn quay lại tập. CHECKSUM_AGG một mình có thể trùng (XOR), nên mới kèm COUNT + SUM.

   Sự kiện 'don-dat-doi' gửi cho MỌI người đang online (bus.danhSachOnline) — phía trình duyệt chỉ
   màn nào quan tâm mới tải lại (module.zalo.js: đơn chờ xuất + khả dụng từng màu). Không mang dữ liệu
   đơn trong sự kiện — ai cần thì gọi API có phân quyền như bình thường.
   ================================================================================================ */
'use strict';
const { getPool } = require('../db');
const bus = require('./chatBus');

const NHIP_MS = 5000;
let hen = null;
let dauCu = null;        // dấu vết lần trước; null = chưa có mốc (lần đầu KHÔNG báo)
let dangChay = false;
let dieuKien = null;     // WHERE của tập đơn chờ — dựng một lần (dò cột PhieuBHID)
let loiLienTiep = 0;

async function dungDieuKien(pool) {
  if (dieuKien) return dieuKien;
  const c = (await pool.request().query(`SELECT COL_LENGTH('DonKhachDatHang', 'PhieuBHID') AS p`)).recordset[0];
  dieuKien = `TrangThai IN (N'Chờ xác nhận', N'Chờ xử lý')` + (c && c.p != null ? ' AND PhieuBHID IS NULL' : '');
  return dieuKien;
}

async function dauVet(pool) {
  const dk = await dungDieuKien(pool);
  const r = (await pool.request().query(`
    SELECT COUNT(*) AS n,
           ISNULL(SUM(CAST(DonID AS BIGINT)), 0) AS s,
           ISNULL(MAX(DonID), 0) AS mx,
           ISNULL(CHECKSUM_AGG(CHECKSUM(DonID, TrangThai, MaHangID, MauSacID, SoLuongDat, DonVi, TenKhach)), 0) AS ck
    FROM DonKhachDatHang WHERE ${dk}`)).recordset[0];
  /* BIGINT về từ mssql là CHUỖI — ghép chuỗi là đủ để so bằng, không cần Number(). */
  return [r.n, r.s, r.mx, r.ck].join('|');
}

async function motNhip() {
  if (dangChay) return;
  if (!bus.danhSachOnline().length) return;          // không ai mở phần mềm → không hỏi CSDL
  dangChay = true;
  try {
    const pool = await getPool();
    const moi = await dauVet(pool);
    if (dauCu !== null && moi !== dauCu) {
      bus.guiToi(bus.danhSachOnline(), 'don-dat-doi', { luc: Date.now() });
    }
    dauCu = moi;
    loiLienTiep = 0;
  } catch (e) {
    /* Lỗi CSDL (mất kết nối, bảng chưa có…) chỉ ghi log thưa — không được làm sập tiến trình. */
    loiLienTiep++;
    if (loiLienTiep === 1 || loiLienTiep % 60 === 0) console.error('[canh-don-dat] ' + (e && e.message));
  } finally { dangChay = false; }
}

function batDau() {
  if (hen) return hen;
  hen = setInterval(() => { motNhip(); }, NHIP_MS);
  if (hen.unref) hen.unref();                        // không giữ tiến trình sống chỉ vì bộ canh
  return hen;
}
function dung() { if (hen) { clearInterval(hen); hen = null; } }

module.exports = { batDau, dung, NHIP_MS, __kiem: { dauVet, motNhip, dungDieuKien, dauCuHienTai: () => dauCu } };
