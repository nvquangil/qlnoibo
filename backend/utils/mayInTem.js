/* ================================================================================================
   mayInTem.js — v11.63. MỘT đường tới MÁY IN TEM (TSPL / ZPL) cho cả phần mềm.

   Tách từ routes/khovai.js (v5.45: tem cây vải in qua máy in mạng) để Tem nhãn sản phẩm dùng chung
   (CLAUDE.md §0.2): một dòng cấu hình CauHinh 'MAY_IN_TEM', một hàm gửi, một hàm thử kết nối.
   Nguyen 30/12/2026: *"Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này"* — phần mềm
   anh tham khảo in TRỰC TIẾP (khổ tem + DPI → lệnh máy in), không qua driver. Đường này là cái đó.

   Hai cách tới máy in:
     · TCP raw cổng 9100 — máy in có cổng mạng / hộp print-server (cách sẵn có từ v5.45).
     · (v11.63) Máy in CHIA SẺ Windows `\\TENMAY\TenShare` — máy in cắm USB vào một máy trong mạng,
       bật Share: máy chủ ghi file lệnh rồi `copy /b` vào share. Không thư viện native (máy LIVE
       không thử được module native — xem lưu nhớ).
   ================================================================================================ */
'use strict';
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { sql } = require('../db');

const PRINTER_KEY = 'MAY_IN_TEM';
const PRINTER_DEFAULT = Object.freeze({ ip: '', port: 9100, kho: 'doc', loaiLenh: 'TSPL', dpi: 203, enabled: false, xoay180: false, duongChiaSe: '', dichDocMm: 0 });

function laBool(v) { return typeof v === 'string' ? ['true', 'on', '1'].includes(v.trim().toLowerCase()) : !!v; }
/* \\TENMAY\TenShare (UNC) hoặc cổng LPT1 / COM1 đã ánh xạ. */
function duongChiaSeHopLe(s) { return /^\\\\[^\\\/:*?"<>|]+\\[^\\\/:*?"<>|]+$/.test(s) || /^(LPT|COM)\d$/i.test(s); }

/* Chuẩn hoá cấu hình. `cu` = bản đang lưu: trường nào bản gửi lên KHÔNG có thì GIỮ của bản cũ —
   hộp Kho vải (không có ô xoay180 / chia sẻ) lưu xong không được xoá hai ô của hộp Tem nhãn. */
function chuanCauHinh(vao, cu) {
  const v = vao || {}, c = Object.assign({}, PRINTER_DEFAULT, cu || {});
  const co = (k) => v[k] !== undefined && v[k] !== null;
  const chiaSe = co('duongChiaSe') ? String(v.duongChiaSe).trim().slice(0, 200) : String(c.duongChiaSe || '');
  if (chiaSe && !duongChiaSeHopLe(chiaSe)) throw new Error('Đường máy in chia sẻ phải dạng \\\\TENMAY\\TenShare (hoặc LPT1).');
  return {
    ip: co('ip') ? String(v.ip).trim() : String(c.ip || ''),
    port: co('port') ? (Number(v.port) || 9100) : (Number(c.port) || 9100),
    kho: co('kho') ? (v.kho === 'ngang' ? 'ngang' : 'doc') : (c.kho === 'ngang' ? 'ngang' : 'doc'),
    loaiLenh: co('loaiLenh') ? (['TSPL', 'ZPL'].includes(v.loaiLenh) ? v.loaiLenh : 'TSPL') : (c.loaiLenh === 'ZPL' ? 'ZPL' : 'TSPL'),
    dpi: co('dpi') ? (Number(v.dpi) === 300 ? 300 : 203) : (Number(c.dpi) === 300 ? 300 : 203),
    enabled: co('enabled') ? laBool(v.enabled) : !!c.enabled,
    xoay180: co('xoay180') ? laBool(v.xoay180) : !!c.xoay180,
    /* v11.68: dịch cả tem lên (âm) / xuống (dương) theo mm, kẹp ±10 — chỉnh tinh đầu tem khi cuộn liền không có mốc (ZPL ^LT, TSPL SHIFT). */
    dichDocMm: Math.max(-10, Math.min(10, Math.round((co('dichDocMm') ? Number(v.dichDocMm) || 0 : Number(c.dichDocMm) || 0) * 10) / 10)),
    duongChiaSe: chiaSe
  };
}

async function getPrinterConfig(pool) {
  const row = (await pool.request().input('k', sql.NVarChar, PRINTER_KEY).query('SELECT GiaTri FROM CauHinh WHERE Khoa=@k')).recordset[0];
  let cfg = Object.assign({}, PRINTER_DEFAULT);
  if (row && row.GiaTri) { try { cfg = Object.assign(cfg, JSON.parse(row.GiaTri)); } catch (e) { /* giữ mặc định */ } }
  return cfg;
}
async function luuCauHinh(pool, cfg) {
  const val = JSON.stringify(cfg);
  const exist = (await pool.request().input('k', sql.NVarChar, PRINTER_KEY).query('SELECT 1 AS x FROM CauHinh WHERE Khoa=@k')).recordset[0];
  if (exist) await pool.request().input('k', sql.NVarChar, PRINTER_KEY).input('v', sql.NVarChar, val).query('UPDATE CauHinh SET GiaTri=@v, UpdatedAt=SYSDATETIME() WHERE Khoa=@k');
  else await pool.request().input('k', sql.NVarChar, PRINTER_KEY).input('v', sql.NVarChar, val).query('INSERT INTO CauHinh (Khoa, GiaTri, UpdatedAt) VALUES (@k, @v, SYSDATETIME())');
  return cfg;
}
function moTa(cfg) {
  const c = cfg || {};
  return (c.ip ? c.ip + ':' + (c.port || 9100) : (c.duongChiaSe || 'chưa khai máy in')) + ' · ' + (c.loaiLenh || 'TSPL') + ' ' + (c.dpi || 203) + ' dpi';
}

/* Gửi dữ liệu nhị phân tới máy in qua TCP raw. `data` = chuỗi 'binary' (mỗi ký tự một byte) hoặc Buffer. */
function sendToPrinter(ip, port, data, tuyChon) {
  const o = tuyChon || {};
  const hetGio = Math.max(3000, Number(o.hetGioMs) || 8000);
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (err) => { if (settled) return; settled = true; socket.removeAllListeners(); try { socket.destroy(); } catch (e) { /* đã đóng */ } err ? reject(err) : resolve(); };
    socket.setTimeout(hetGio);
    socket.once('timeout', () => done(new Error(`Hết thời gian kết nối máy in ${ip}:${port}. Kiểm tra: máy in đã BẬT, đúng IP/cổng (thường 9100), và MÁY CHỦ (nơi chạy phần mềm) cùng mạng LAN với máy in.`)));
    socket.once('error', (e) => done(new Error(`Không kết nối được máy in ${ip}:${port}: ${e.code || e.message}.`)));
    socket.connect(port, ip, () => {
      socket.write(Buffer.isBuffer(data) ? data : Buffer.from(data, 'binary'), (err) => {
        if (err) return done(err);
        /* v11.63: đóng TỬ TẾ (end → chờ close) để phần còn trong bộ đệm tới máy in hết rồi mới ngắt.
           Lệnh tem nhãn nhiều trang dài hàng trăm KB — destroy() ngay sau 400 ms (bản cũ) có thể mất đuôi. */
        socket.end();
        const t = setTimeout(() => done(null), 1500);
        socket.once('close', () => { clearTimeout(t); done(null); });
      });
    });
  });
}
/* Chỉ THỬ KẾT NỐI TCP (không in) để chẩn đoán mạng / IP / cổng. */
function testPrinter(ip, port) {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (err) => { if (settled) return; settled = true; socket.removeAllListeners(); try { socket.destroy(); } catch (e) { /* đã đóng */ } err ? reject(err) : resolve(); };
    socket.setTimeout(6000);
    socket.once('timeout', () => done(new Error(`Không phản hồi (timeout) từ ${ip}:${port}. Máy in có thể chưa bật, sai IP/cổng, hoặc khác mạng LAN với máy chủ.`)));
    socket.once('error', (e) => done(new Error(`Lỗi ${e.code || e.message} khi kết nối ${ip}:${port}.`)));
    socket.connect(port, ip, () => done(null));   // kết nối được TCP là OK
  });
}

/* Máy in chia sẻ Windows: ghi file lệnh tạm rồi `copy /b` vào \\TENMAY\TenShare (đúng cách in RAW
   của Windows, không cần driver hiểu nội dung). Máy chủ phải thấy được share đó bằng tài khoản
   đang chạy pm2. */
function ghiChiaSe(duong, data) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') return reject(new Error('In qua máy in chia sẻ Windows chỉ chạy khi máy chủ là Windows.'));
    if (!duongChiaSeHopLe(String(duong || ''))) return reject(new Error('Đường máy in chia sẻ không hợp lệ: ' + duong));
    const tmp = path.join(os.tmpdir(), 'qlnb_tem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.prn');
    fs.writeFile(tmp, Buffer.isBuffer(data) ? data : Buffer.from(data, 'binary'), (e) => {
      if (e) return reject(new Error('Không ghi được file lệnh in tạm: ' + e.message));
      /* cmd /d /s /c "copy /b "tmp" "share"" — windowsVerbatimArguments để cmd nhận nguyên dấu nháy. */
      execFile('cmd.exe', ['/d', '/s', '/c', '"copy /b "' + tmp + '" "' + duong + '""'],
        { windowsVerbatimArguments: true, windowsHide: true, timeout: 20000 }, (err, so, se) => {
          fs.unlink(tmp, () => { /* dọn file tạm, lỗi bỏ qua */ });
          if (err) return reject(new Error('Không gửi được tới máy in chia sẻ "' + duong + '": ' + String(se || so || err.message).trim()
            + '. Trên máy chủ mở cmd thử: copy /b <một file> ' + duong + ' — chạy được thì phần mềm chạy được.'));
          resolve();
        });
    });
  });
}

/* MỘT cửa gửi: có IP ⇒ TCP; không thì máy in chia sẻ; không có gì ⇒ nói rõ. */
function guiTheoCauHinh(cfg, data, tuyChon) {
  const c = cfg || {};
  if (c.ip) return sendToPrinter(c.ip, Number(c.port) || 9100, data, tuyChon);
  if (c.duongChiaSe) return ghiChiaSe(c.duongChiaSe, data);
  return Promise.reject(new Error('Chưa khai IP máy in (cổng mạng) hoặc đường máy in chia sẻ Windows.'));
}
/* Thử kết nối theo cấu hình: TCP thì bắt tay; chia sẻ thì gửi một dòng trống (máy in bỏ qua). */
function thuKetNoi(cfg) {
  const c = cfg || {};
  if (c.ip) return testPrinter(c.ip, Number(c.port) || 9100);
  if (c.duongChiaSe) return ghiChiaSe(c.duongChiaSe, '\r\n');
  return Promise.reject(new Error('Chưa nhập IP máy in hoặc đường máy in chia sẻ.'));
}

module.exports = { PRINTER_KEY, PRINTER_DEFAULT, laBool, duongChiaSeHopLe, chuanCauHinh, getPrinterConfig, luuCauHinh, moTa, sendToPrinter, testPrinter, ghiChiaSe, guiTheoCauHinh, thuKetNoi };
