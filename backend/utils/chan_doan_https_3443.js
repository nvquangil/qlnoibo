/* ================================================================================================
   chan_doan_https_3443.js — CHẨN ĐOÁN "điện thoại / máy tính bảng không vào được bằng cổng 3443"
   (Nguyen 26/11/2026, ngay sau đợt deploy v10.09 → v10.15).

   CHẠY TRÊN CHÍNH MÁY CHỦ (D:\QLSX\backend):   node utils\chan_doan_https_3443.js

   ⛔ CHỈ ĐỌC. Không sửa .env, không sửa chứng chỉ, không đụng pm2, không mở cổng. Chạy bao nhiêu
   lần cũng được. Tên file KHÔNG bắt đầu bằng `kiem_` là cố ý — đây là công cụ chẩn đoán cầm tay,
   không phải phép kiểm, nên `kiem_tat_ca.js` không được tự chạy nó.

   🔴 VÌ SAO CẦN SCRIPT NÀY THAY VÌ ĐOÁN: "không vào được 3443" có ÍT NHẤT SÁU nguyên nhân khác hẳn
   nhau, mà triệu chứng trên điện thoại thì giống y như nhau ("không kết nối được"):
     1. Tiến trình chết hẳn (lỗi cú pháp file vừa copy) ⇒ KHÔNG cổng nào sống, kể cả 3000.
     2. `.env` không khai chứng chỉ ⇒ server CHỈ chạy HTTP, cổng 3443 không hề tồn tại.
     3. Khai rồi nhưng file .pfx/.pem không đọc được, hoặc SAI MẬT KHẨU .pfx ⇒ server vẫn sống
        (HTTP chạy) nhưng HTTPS im lặng không bật — đúng kiểu "máy bàn vẫn dùng được".
     4. Cổng 3443 BỊ CHIẾM (tiến trình cũ chưa nhả sau pm2 restart) ⇒ cùng hiện tượng như (3).
     5. Chứng chỉ HẾT HẠN ⇒ vào được nhưng trình duyệt chặn (điện thoại hay báo cụt lủn).
     6. Mạng: máy chủ ĐỔI IP (DHCP), máy khác mạng/Wi-Fi khách, hoặc Windows Firewall chặn 3443.
   Script đi lần lượt sáu khả năng đó và in ra KẾT LUẬN + việc cần làm.
   ================================================================================================ */
'use strict';
const path = require('path');
const fs = require('fs');
const net = require('net');
const tls = require('tls');
const https = require('https');
const os = require('os');

/* Nạp .env của CHÍNH backend, không phụ thuộc đang đứng ở thư mục nào (bài học kiem_cot_migration). */
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const PORT = Number(process.env.HTTPS_PORT || 3443);
const PFX = process.env.SSL_PFX_PATH || '';
const CERT = process.env.SSL_CERT_PATH || '';
const KEY = process.env.SSL_KEY_PATH || '';
const MAT_KHAU = process.env.SSL_PFX_PASS || '';

const viec = [];                      // việc cần làm, in ở cuối
const them = (s) => { if (viec.indexOf(s) === -1) viec.push(s); };
const ngay = (d) => { try { return new Date(d).toLocaleString('vi-VN'); } catch (e) { return String(d); } };

console.log('\n==================================================================');
console.log(' CHAN DOAN HTTPS CONG ' + PORT + '   (' + new Date().toLocaleString('vi-VN') + ')');
console.log('==================================================================');

/* ---------------- 1. .env đã khai chứng chỉ chưa ---------------- */
console.log('\n--- 1. Cau hinh trong backend\\.env ---');
console.log('  HTTPS_PORT    : ' + PORT + (process.env.HTTPS_PORT ? '' : '   (khong khai -> mac dinh 3443)'));
console.log('  SSL_PFX_PATH  : ' + (PFX || '(trong)'));
console.log('  SSL_CERT_PATH : ' + (CERT || '(trong)'));
console.log('  SSL_KEY_PATH  : ' + (KEY || '(trong)'));
/* ⛔ KHÔNG in mật khẩu .pfx ra màn hình/log — chỉ nói CÓ hay KHÔNG. */
console.log('  SSL_PFX_PASS  : ' + (MAT_KHAU ? '(da khai, khong in ra)' : '(trong)'));

const coKhai = !!PFX || !!(CERT && KEY);
if (!coKhai) {
  console.log('\n  ❌ .env KHONG khai chung chi ⇒ server CHI chay HTTP, cong ' + PORT + ' KHONG he ton tai.');
  them('Khai SSL_PFX_PATH (+ SSL_PFX_PASS) hoac SSL_CERT_PATH + SSL_KEY_PATH trong backend\\.env roi pm2 restart qlnoibo.');
  them('🔴 Neu truoc day VAO DUOC 3443 ma gio .env trong: nhieu kha nang file .env tren D:\\QLSX bi GHI DE khi copy. Khoi phuc lai .env cu.');
} else {
  /* ---------------- 2. File chứng chỉ có đọc được không ---------------- */
  console.log('\n--- 2. File chung chi ---');
  const dsFile = PFX ? [['PFX', PFX]] : [['CERT', CERT], ['KEY', KEY]];
  let docDuoc = true;
  dsFile.forEach(([ten, p]) => {
    try {
      const st = fs.statSync(p);
      fs.readFileSync(p);
      console.log(`  ✓ ${ten}: doc duoc (${st.size} byte, sua lan cuoi ${ngay(st.mtime)})`);
    } catch (e) {
      docDuoc = false;
      console.log(`  ❌ ${ten}: KHONG doc duoc — ${e.message}`);
    }
  });
  if (!docDuoc) them('Sua lai duong dan chung chi trong .env (hoac cap quyen doc cho file do) roi pm2 restart.');

  /* ---------------- 3. Mật khẩu .pfx có đúng không ----------------
     `https.createServer` NÉM LỖI NGAY khi sai mật khẩu — thử ở đây (KHÔNG listen) là biết, thay vì
     phải mò trong log pm2. */
  if (docDuoc && PFX) {
    console.log('\n--- 3. Mat khau .pfx ---');
    try {
      https.createServer({ pfx: fs.readFileSync(PFX), passphrase: MAT_KHAU });
      console.log('  ✓ Mo duoc chung chi .pfx bang mat khau dang khai.');
    } catch (e) {
      console.log('  ❌ KHONG mo duoc .pfx: ' + e.message);
      console.log('     (thuong la SAI SSL_PFX_PASS, hoac file .pfx hong)');
      them('Sua SSL_PFX_PASS trong backend\\.env (go TRUC TIEP tren may chu, dung gui qua chat) roi pm2 restart.');
    }
  }
}

/* ---------------- 4. Có ai đang nghe ở cổng 3443 không ---------------- */
console.log('\n--- 4. Cong ' + PORT + ' tren chinh may chu ---');
function thuKetNoi() {
  return new Promise((ok) => {
    const s = tls.connect({ host: '127.0.0.1', port: PORT, rejectUnauthorized: false, servername: 'localhost' }, () => {
      const c = s.getPeerCertificate();
      ok({ song: true, cert: c });
      s.destroy();
    });
    s.setTimeout(4000, () => { s.destroy(); ok({ song: false, loi: 'TIMEOUT' }); });
    s.on('error', (e) => ok({ song: false, loi: e.code || e.message }));
  });
}
function thuChiemCong() {
  return new Promise((ok) => {
    const sv = net.createServer();
    sv.once('error', (e) => ok(e.code || e.message));
    sv.once('listening', () => sv.close(() => ok('TRONG')));
    sv.listen(PORT, '0.0.0.0');
  });
}

thuKetNoi().then(async (kq) => {
  if (kq.song) {
    console.log('  ✓ CO server HTTPS dang nghe o cong ' + PORT + ' — tu may chu ket noi duoc.');
    const c = kq.cert || {};
    if (c.valid_to) {
      const het = new Date(c.valid_to);
      const conNgay = Math.floor((het - Date.now()) / 86400000);
      console.log('    Chung chi: ' + (c.subject && c.subject.CN ? 'CN=' + c.subject.CN + ' · ' : '')
        + 'han den ' + ngay(het) + ' (' + (conNgay >= 0 ? 'con ' + conNgay + ' ngay' : 'DA HET HAN ' + (-conNgay) + ' ngay') + ')');
      if (conNgay < 0) {
        console.log('    ❌ CHUNG CHI DA HET HAN — dien thoai se chan, bao "khong rieng tu"/"khong an toan".');
        them('🔴 Tao lai chung chi tu ky (New-SelfSignedCertificate + Export-PfxCertificate, xem HUONG_DAN_CAI_DAT.md Buoc 2.7) roi pm2 restart.');
      } else if (conNgay < 30) {
        them('Chung chi con duoi 30 ngay — nen tao lai som.');
      }
    }
    console.log('\n  ⇒ May chu KHONG phai thu pham. Van de nam o DUONG MANG tu dien thoai toi may chu:');
    them('Tren dien thoai, go DUNG dia chi https://<IP may chu>:' + PORT + ' (xem danh sach IP ben duoi) — khong phai localhost.');
    them('Dien thoai phai cung mang Wi-Fi voi may chu (khong dung Wi-Fi khach / 4G).');
    them('Mo Windows Firewall cho cong ' + PORT + ': netsh advfirewall firewall show rule name=all | findstr ' + PORT);
  } else {
    console.log('  ❌ KHONG ket noi duoc toi 127.0.0.1:' + PORT + ' (' + kq.loi + ')');
    const tt = await thuChiemCong();
    if (tt === 'TRONG') {
      console.log('  → Cong ' + PORT + ' DANG TRONG: khong co tien trinh nao nghe o day.');
      console.log('    Nghia la server dang chay nhung KHONG bat duoc HTTPS (xem muc 1–3), hoac server da chet han.');
      them('🔴 Chay: pm2 status   va   pm2 logs qlnoibo --lines 80   — tim dong "[Server] HTTPS" hoac dong loi mau do.');
      them('Neu log co SyntaxError / tien trinh restart lien tuc ⇒ file vua copy bi loi: chay node --check cho tung file backend vua thay.');
    } else if (String(tt).indexOf('EADDRINUSE') !== -1) {
      console.log('  → Cong ' + PORT + ' BI CHIEM boi mot tien trinh khac (EADDRINUSE) nhung khong bat tay TLS duoc.');
      them('🔴 Xem ai dang giu cong: netstat -ano | findstr :' + PORT + '   roi doi chieu PID trong Task Manager.');
      them('Rat thuong gap sau pm2 restart: tien trinh CU chua nha cong. Thu: pm2 stop qlnoibo, doi 10 giay, pm2 start qlnoibo.');
    } else {
      console.log('  → Khong ket luan duoc (' + tt + ').');
      them('Chay: netstat -ano | findstr :' + PORT + '   va   pm2 logs qlnoibo --lines 80');
    }
  }

  /* ---------------- 4b. Windows Firewall + profile mạng (v2, 26/11) ----------------
     🔴 Máy tính vào được mà máy tính bảng thì không ⇒ phải biết CỔNG CÓ ĐƯỢC MỞ RA NGOÀI không.
     Lưu ý quan trọng: nếu "máy tính vào được" là thử NGAY TRÊN máy chủ (localhost / chính IP của nó)
     thì gói tin KHÔNG đi qua firewall — chưa loại được firewall chút nào. Chỉ khi thử từ MỘT MÁY
     KHÁC mà vào được thì mới kết luận firewall đang mở.
     Windows chặn inbound mặc định ở profile "Public"; máy chủ đổi mạng / khởi động lại card mạng là
     profile có thể nhảy từ Private sang Public và mọi thiết bị khác mất đường vào. */
  console.log('\n--- 4b. Windows Firewall / profile mang ---');
  try {
    const { execSync } = require('child_process');
    const chay = (lenh) => { try { return String(execSync(lenh, { timeout: 12000, windowsHide: true })); } catch (e) { return ''; } };
    const prof = chay('netsh advfirewall show currentprofile');
    const ten = (prof.match(/^(.*?)\s*Profile Settings|^Hồ sơ.*$/m) || [])[0] || '';
    if (prof) {
      const batTat = /State\s+ON|Trạng thái\s+BẬT/i.test(prof) ? 'BAT' : (/State\s+OFF/i.test(prof) ? 'TAT' : 'khong ro');
      console.log('  Profile dang dung: ' + (ten.trim() || '(khong doc duoc ten)') + ' · Firewall: ' + batTat);
    } else console.log('  (khong chay duoc netsh — bo qua muc nay)');
    /* Tìm luật inbound có nhắc tới cổng 3443 / cổng HTTP 3000. */
    const luat = chay('netsh advfirewall firewall show rule name=all dir=in');
    [String(PORT), '3000'].forEach(c => {
      const co = luat.split(/\r?\n\r?\n/).some(k => new RegExp('(^|\\D)' + c + '($|\\D)').test(k) && /LocalPort|Cổng cục bộ/i.test(k));
      console.log('  Luat inbound cho cong ' + c + ': ' + (co ? 'CO' : 'KHONG THAY'));
      if (!co && c === String(PORT)) {
        them('🔴 Khong thay luat firewall cho cong ' + PORT + '. Mo bang (PowerShell quyen Admin):');
        them('   New-NetFirewallRule -DisplayName "QLNoiBo HTTPS ' + PORT + '" -Direction Inbound -Protocol TCP -LocalPort ' + PORT + ' -Action Allow -Profile Any');
      }
    });
  } catch (e) { console.log('  (bo qua: ' + e.message + ')'); }

  /* ---------------- 5. Địa chỉ để gõ trên điện thoại ---------------- */
  console.log('\n--- 5. Dia chi dien thoai can go ---');
  const ds = [];
  const iface = os.networkInterfaces();
  Object.keys(iface).forEach(ten => (iface[ten] || []).forEach(a => {
    if (a.family === 'IPv4' && !a.internal) ds.push({ ten, ip: a.address });
  }));
  if (!ds.length) console.log('  (khong tim thay card mang IPv4 nao)');
  ds.forEach(x => console.log(`  https://${x.ip}:${PORT}      [${x.ten}]`));
  if (ds.length > 1) console.log('  ⚠️ Co nhieu card mang — go dia chi cua card DANG NOI voi Wi-Fi noi bo.');
  them('Neu dia chi tren KHAC voi dia chi dien thoai dang luu ⇒ may chu da doi IP (DHCP). Dat IP tinh cho may chu.');

  console.log('\n--- VIEC CAN LAM ---');
  if (!viec.length) console.log('  (khong co)');
  viec.forEach((v, i) => console.log('  ' + (i + 1) + '. ' + v));
  console.log('\n⚠️ Dot deploy v10.09–v10.15 KHONG dung gi toi server.js, cong, hay chung chi.');
  console.log('   Neu truoc do vao duoc ma gio khong: nghi theo thu tu  (4) cong bi chiem sau restart');
  console.log('   -> (1) tien trinh chet vi file vua copy -> (6) doi IP / firewall.\n');
  process.exit(0);
}).catch(e => { console.error('Loi khi chan doan:', e); process.exit(1); });
