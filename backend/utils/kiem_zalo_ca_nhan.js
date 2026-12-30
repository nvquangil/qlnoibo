/* ================================================================================================
   kiem_zalo_ca_nhan.js — bo tu kiem v10.36 (ZALO CA NHAN CHO SALE).

   Chay:  cd /d D:\QLSX  &&  node backend\utils\kiem_zalo_ca_nhan.js        (KHONG can CSDL, KHONG can zca-js)

   Kiem HANH VI truoc (require that + goi ham that voi du lieu gia), so chuoi sau cung.
   KHONG cham CSDL: cac ham co getPool() khong duoc goi o day (ket noi SQL treo la "xanh gia").
   Chuoi co `/*` trong code (route wildcard) => dung boCommentJs (bai hoc 27/11), khong dung regex.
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
/* Kiem ASYNC phai dang ky o day: toi luc in KET QUA ma chua xong = SAI (khong de "treo = xanh gia"). */
const dangCho = new Set();
function choKiem(ten, p) { dangCho.add(ten); return p.finally(() => dangCho.delete(ten)); }
/* Bo comment NHAN BIET CHUOI — chuoi chua `/*` (route '/m/*', glob) khong bi an mat (bay 27/11). */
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

/* ===== doc het file o DAU (bai hoc TDZ 27/11) ===== */
const uZ = doc('backend', 'utils', 'zaloCaNhan.js');
const rZ = doc('backend', 'routes', 'zalocanhan.js');
const fZ = doc('frontend', 'js', 'module.zalo.js');
const fCom = doc('frontend', 'js', 'common.js');   // v11.63: napHtml2Canvas chuyển sang common.js
const fChat = doc('frontend', 'js', 'chat.js');
const fKho = doc('frontend', 'js', 'module.khohang.js');
const rKho = doc('backend', 'routes', 'khohang.js');
const sv = doc('backend', 'server.js');
const mig = doc('database', 'migration_v914.sql');
const idx = doc('frontend', 'index.html');
const mHtml = doc('frontend', 'm.html');
const uZS = boCommentJs(uZ), rZS = boCommentJs(rZ), fZS = boCommentJs(fZ), svS = boCommentJs(sv), fKhoS = boCommentJs(fKho), rKhoS = boCommentJs(rKho);

console.log('\n=== 1. FILE + BIEN DICH ===');
kiem('co backend/utils/zaloCaNhan.js', uZ.length > 2000, uZ.length);
kiem('co backend/routes/zalocanhan.js', rZ.length > 2000, rZ.length);
kiem('co frontend/js/module.zalo.js', fZ.length > 5000, fZ.length);
kiem('co database/migration_v914.sql', mig.length > 1000, mig.length);
for (const [ten, src] of [['zaloCaNhan.js', uZ], ['zalocanhan.js', rZ], ['module.zalo.js', fZ], ['module.nhaplai.js', doc('frontend', 'js', 'module.nhaplai.js')]]) {
  try { new vm.Script(src, { filename: ten }); dat++; console.log('  ✓ ' + ten + ' bien dich duoc'); }
  catch (e) { sai++; console.log('  ❌ ' + ten + ' VO CU PHAP: ' + e.message); }
}

console.log('\n=== 2. utils/zaloCaNhan.js — REQUIRE THAT, goi ham that ===');
process.env.ZALO_KHONG_GHI_MAU = '1';   // v10.43: khong ghi mau tin gia vao zalo_files/mau_tin_la.jsonl khi chay bo kiem
let Zc = null;
try { Zc = require('./zaloCaNhan'); dat++; console.log('  ✓ require duoc (khong can zca-js da cai)'); }
catch (e) { sai++; console.log('  ❌ require zaloCaNhan.js SAP: ' + e.message); }
if (Zc) {
  const K = Zc.__kiem;
  /* 2a. ma hoa phien */
  const cu = process.env.ZALO_SESSION_KEY;
  delete process.env.ZALO_SESSION_KEY;
  let nem = null; try { K.maHoa({ a: 1 }); } catch (e) { nem = e; }
  kiem('🔴 KHONG co ZALO_SESSION_KEY => maHoa TU CHOI (khong luu ban ro "tam")', !!nem && /ZALO_SESSION_KEY/.test(nem.message));
  process.env.ZALO_SESSION_KEY = 'ab'.repeat(32);
  const goc = { cookie: [{ name: 'zpsid', value: 'x'.repeat(40) }], imei: 'imei-1', userAgent: 'UA' };
  let maHoa = null, giai = null;
  try { maHoa = K.maHoa(goc); giai = K.giaiMa(maHoa); } catch (e) { /* bat o duoi */ }
  kiem('ma hoa roi giai ma tra ve DUNG du lieu', !!giai && JSON.stringify(giai) === JSON.stringify(goc));
  kiem('ban ma hoa KHONG chua cookie ban ro', !!maHoa && maHoa.indexOf('x'.repeat(20)) < 0 && maHoa.indexOf('zpsid') < 0);
  let nem2 = null; try { K.giaiMa(maHoa.slice(0, -6) + 'AAAAAA'); } catch (e) { nem2 = e; }
  kiem('sua 1 byte ban ma hoa => giai ma NEM LOI (GCM co xac thuc)', !!nem2);
  process.env.ZALO_SESSION_KEY = 'khong-phai-hex';
  kiem('khoa sai dinh dang (khong phai 64 hex) => coi nhu KHONG co khoa', K.khoa() === null);
  if (cu == null) delete process.env.ZALO_SESSION_KEY; else process.env.ZALO_SESSION_KEY = cu;

  /* 2b. chuan hoa tin — dung dang UserMessage/GroupMessage cua zca-js */
  const tChu = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'm1', msgType: 'webchat', uidFrom: '111', idTo: '999', dName: 'Khach A', ts: '1764200000000', content: 'xin chao #AD26ZLONG002' } });
  kiem('tin chu: loai text, threadId, tuToi=false, ten nguoi gui, ts so', tChu.loai === 'text' && tChu.threadId === '111' && tChu.tuToi === false && tChu.tenNguoiGui === 'Khach A' && tChu.ts === 1764200000000 && tChu.noiDung === 'xin chao #AD26ZLONG002');
  const tToi = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: true, data: { msgId: 'm2', uidFrom: '999', idTo: '111', dName: 'Toi', ts: '1', content: 'ok' } });
  kiem('tin minh gui (isSelf) => tuToi=true', tToi.tuToi === true);
  const tAnh = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'm3', msgType: 'chat.photo', uidFrom: '111', ts: '2', content: { title: '', href: 'https://f49.zdn.vn/a.jpg', thumb: 'https://f49.zdn.vn/a_t.jpg' } } });
  kiem('🔴 tin anh: loai chat.photo, url=href, thumb=thumb, noi dung "[Ảnh]"', tAnh.loai === 'chat.photo' && tAnh.url === 'https://f49.zdn.vn/a.jpg' && tAnh.thumb === 'https://f49.zdn.vn/a_t.jpg' && tAnh.noiDung === '[Ảnh]');
  const tSt = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'm4', msgType: 'chat.sticker', uidFrom: '111', ts: '3', content: { id: 1, catId: 2 } } });
  kiem('sticker: noi dung "[Sticker]", khong co url', tSt.noiDung === '[Sticker]' && tSt.url === null);
  const tNhom = K.chuanHoaTin({ type: 1, threadId: 'g77', isSelf: false, data: { msgId: 'm5', uidFrom: '222', idTo: 'g77', dName: 'B', ts: '4', content: 'hi' } });
  kiem('tin nhom: laNhom=true, threadId = id nhom', tNhom.laNhom === true && tNhom.threadId === 'g77');
  const tTs = K.chuanHoaTin({ type: 0, threadId: '1', data: { content: 'x' } });
  kiem('thieu ts/msgId => ts = bay gio (>0), msgId = null, KHONG nem', tTs.ts > 0 && tTs.msgId === null);
  const tFile = K.chuanHoaTin({ type: 0, threadId: '1', data: { msgId: 'm6', msgType: 'share.file', ts: '5', content: { title: 'bao_gia.pdf', href: 'https://f.zdn.vn/bg.pdf' } } });
  kiem('tep: noi dung = ten tep, url = href', tFile.noiDung === 'bao_gia.pdf' && tFile.url === 'https://f.zdn.vn/bg.pdf');
  /* 2b'. v10.43 CUOC GOI (Nguyen 1/12, anh: "sendBubbleMessage") — ba dang co the gap, khong duoc in ten hanh dong ra man */
  const tGoi1 = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'g1', msgType: 'chat.call', uidFrom: '111', ts: '6', content: { title: 'sendBubbleMessage', description: '', action: 'sendBubbleMessage', params: '{"callType":"video","duration":95,"status":"ended"}' } } });
  kiem('🔴 cuoc goi (object, title = ten hanh dong): loai chat.call, chu "📹 Cuộc gọi video · 1:35", KHONG con "sendBubbleMessage"', tGoi1.loai === 'chat.call' && tGoi1.noiDung === '📹 Cuộc gọi video · 1:35', tGoi1.noiDung);
  const tGoi2 = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'g2', msgType: 'webchat', uidFrom: '111', ts: '7', content: 'sendBubbleMessage' } });
  kiem('cuoc goi (content CHUOI "sendBubbleMessage"): loai chat.call, chu "📞 Cuộc gọi thoại"', tGoi2.loai === 'chat.call' && tGoi2.noiDung === '📞 Cuộc gọi thoại', tGoi2.noiDung);
  const tGoi3 = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'g3', msgType: 'chat.call', uidFrom: '111', ts: '8', content: { title: 'sendBubbleMessage', action: 'sendBubbleMessage', params: JSON.stringify({ callId: 5, status: 'missed', duration: 0 }) } } });
  kiem('cuoc goi nho: "📞 Cuộc gọi thoại · nhỡ" (status missed, duration 0 => khong in 0:00)', tGoi3.noiDung === '📞 Cuộc gọi thoại · nhỡ', tGoi3.noiDung);
  const tGoi4 = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'g4', msgType: 'chat.call', uidFrom: '111', ts: '9', content: { title: 'sendBubbleMessage', action: 'sendBubbleMessage', params: '{"duration":125000,"isVideo":false}' } } });
  kiem('thoi luong mili-giay (125000) => 2:05; isVideo:false => thoai', tGoi4.noiDung === '📞 Cuộc gọi thoại · 2:05', tGoi4.noiDung);
  kiem('chu thuong co chu "sendBubbleMessage" GIUA cau thi KHONG bi coi la cuoc goi (chi khi content DUNG BANG ten do)', K.laCuocGoi('webchat', 'sendBubbleMessage loi') === false && K.laCuocGoi('webchat', ' sendBubbleMessage ') === true && K.laCuocGoi('chat.call', 'x') === true);
  kiem('lamPhangDoiTuong: params la CHUOI JSON cung duoc mo ra toi 3 tang', K.lamPhangDoiTuong({ a: 1, params: '{"b":{"c":2}}' }).some(([k, v]) => k === 'c' && v === 2));
  /* dong bo tu dien thoai: content chuoi "sendBubbleMessage" */
  const tDBGoi = K.chuanHoaTinDongBo({ uidZalo: '999', uid: 12345 }, '111', false, { msgId: '77', cliMsgId: '1', uidFrom: '111', ts: 10, msgType: 1, status: 4, content: 'sendBubbleMessage', meta: {} });
  kiem('dong bo tu dien thoai: cuoc goi => chat.call + "📞 Cuộc gọi thoại"', !!tDBGoi && tDBGoi.loai === 'chat.call' && tDBGoi.noiDung === '📞 Cuộc gọi thoại', tDBGoi && tDBGoi.noiDung);
  kiem('mau tin la ghi vao zalo_files/mau_tin_la.jsonl (toi da 5/loai, 200 dong), KHONG bao gio nem', /mau_tin_la\.jsonl/.test(uZS) && /MAU_LA_MOI_LOAI = 5, MAU_LA_TOI_DA = 200/.test(uZS) && /function ghiMauTinLa\(uid, d, lyDo\) \{\s*try \{/.test(uZS));
  kiem('xuLyTin truyen uid cho chuanHoaTin (co ghi mau); chuanHoaTinDongBo ghi mau qua p.uid', /const t = chuanHoaTin\(m, uid\);/.test(uZS) && /uid, api: null/.test(uZS));

  /* 2c. lui dan + trang thai + lay san */
  kiem('lui dan 1 → 5 → 15 → 30 phut, KHONG vuot 30', K.thoiGianLui(0) === 60000 && K.thoiGianLui(1) === 300000 && K.thoiGianLui(3) === 1800000 && K.thoiGianLui(99) === 1800000);
  const tt0 = Zc.trangThai(12345);
  kiem('trangThai(user la) => "Chưa nối", khong nem', tt0.trangThai === 'Chưa nối' && tt0.dangNoi === false);
  kiem('trangThai noi ro thu vien da cai chua + co khoa chua (de man hinh bao dung ly do)', 'thuVien' in tt0 && 'coKhoa' in tt0 && 'loiNap' in tt0);
  let nem3 = null; try { Zc.huyQR(12345); } catch (e) { nem3 = e; }
  kiem('huyQR nguoi chua co phien: khong nem', nem3 === null);
  Zc.guiTin(12345, '111', false, 'x', null).then(() => kiem('🔴 guiTin khi CHUA NOI phai bi tu choi', false), (e) => kiem('🔴 guiTin khi CHUA NOI => tu choi voi ly do ro', /Zalo chưa nối/.test(e.message)));
  Zc.timBanBe(12345, 'a').then(() => kiem('timBanBe khi chua noi phai bi tu choi', false), (e) => kiem('timBanBe khi chua noi => tu choi', /chưa nối/i.test(e.message)));
  let nem4 = null; try { Zc.trangThai(0); } catch (e) { nem4 = e; }
  kiem('userId khong hop le => nem loi (khong im lang tra rac)', !!nem4);
  const tk = Zc.thongKe();
  kiem('thongKe tra ve so phien + co thu vien/khoa', typeof tk.soPhien === 'number' && 'thuVien' in tk);
}
/* 2d. so chuoi — nhung dieu KHONG the kiem bang hanh vi ma khong co Zalo that */
kiem('🔴 selfListen: true (tin sale gui tu DIEN THOAI cung ve, khong thi chi thay nua cuoc tro chuyen)', /selfListen:\s*true/.test(uZS));
kiem('checkUpdate: false (khong goi ra npm moi lan dang nhap)', /checkUpdate:\s*false/.test(uZS));
kiem('🔴 zca-js nap LUOI trong try/catch (chua npm install thi phan mem van chay)', /require\('zca-js'\)/.test(uZS) && /MODULE_NOT_FOUND/.test(uZS));
kiem('🔴 ma 3000 (DuplicateConnection = mo Zalo Web) => "Bị đè", KHONG tranh, doi 2 phut', /code === 3000/.test(uZS) && /2 \* 60 \* 1000/.test(uZS));
kiem('ma 3003 (bi dang xuat) => "Cần quét lại", khong tu noi lai vo ich', /code === 3003/.test(uZS) && /CAN_QUET/.test(uZS));
kiem('listener.start({ retryOnClose: true })', /retryOnClose:\s*true/.test(uZS));
kiem('keo tin GAN DAY khi noi (requestOldMessages ca nguoi lan nhom)', /requestOldMessages\(LOAI_NGUOI\)/.test(uZS) && /requestOldMessages\(LOAI_NHOM\)/.test(uZS));
kiem('🔴 khoi phuc sau restart dung zalo.login({cookie, imei, userAgent}) — KHONG quet lai', /zalo\.login\(\{\s*cookie: thongTin\.cookie, imei: thongTin\.imei, userAgent: thongTin\.userAgent/.test(uZS));
kiem('khoi phuc tung nguoi cach nhau 3 giay (khong doi vao Zalo cung luc)', /3000 \* \(i \+ 1\)/.test(uZS));
kiem('🔴 NoiLuc ghi bang SYSDATETIME() cua SQL, KHONG truyen Date tu Node (bay +7 gio)', /NoiLuc = SYSDATETIME\(\)/.test(uZS) && !/input\('NoiLuc'/.test(uZS));
kiem('🔴 tep minh gui luu vao zalo_files (RIENG), KHONG vao /uploads (CONG KHAI)', /zalo_files/.test(uZS) && !/['"]\/uploads/.test(uZS));
kiem('chong trung tin theo MsgID (tin gui qua API se vong lai qua listener)', /\(@mid IS NOT NULL AND MsgID = @mid\)/.test(uZS) && /DECLARE @cu BIGINT/.test(uZS));
kiem('🔴 ten hoi thoai 1-1 lay tu tin DEN, KHONG lay dName cua tin MINH gui', /\(!t\.tuToi && !t\.laNhom\) \? t\.tenNguoiGui : null/.test(uZS));
kiem('ngat = xoa cookie da ma hoa (DuLieuMaHoa: null), giu lich su', /DuLieuMaHoa: null, TrangThai: TT\.DA_NGAT/.test(uZS));
kiem('🔴 moi handler listener boc .catch -> ghiLoi, khong de reject roi vao server.js', /L\.on\('message', \(m\) => \{ xuLyTin\(uid, m, false\)\.catch/.test(uZS) && /L\.on\('error', \(e\) => ghiLoi/.test(uZS));
kiem('day SSE qua chatBus (khong mo kenh thu hai)', /require\('\.\/chatBus'\)/.test(uZS) && /bus\.guiToi\(\[uid\], 'zalo-tin-moi'/.test(uZS));
kiem('KHONG co gui tu dong / gui hang loat (chi guiTin do nguoi bam)', !/setInterval\([^)]*guiTin/.test(uZS) && !/for \([^)]*\)\s*\{[^}]*sendMessage/.test(uZS));
/* ---- v10.37: thu hoi / xoa / bong bong / dong bo ---- */
if (Zc) {
  kiem('v10.37 export thuHoi / xoaPhiaToi / dongBoLai / tongChuaDoc / coCotV915', ['thuHoi', 'xoaPhiaToi', 'dongBoLai', 'tongChuaDoc', 'coCotV915'].every(k => typeof Zc[k] === 'function'));
  Zc.thuHoi(12345, 1).then(() => kiem('thuHoi khi chua noi phai bi tu choi', false), (e) => kiem('thuHoi khi chua noi => tu choi, khong cham CSDL', /chưa nối/i.test(e.message)));
  Zc.xoaPhiaToi(12345, 1).then(() => kiem('xoaPhiaToi khi chua noi phai bi tu choi', false), (e) => kiem('xoaPhiaToi khi chua noi => tu choi', /chưa nối/i.test(e.message)));
  const tCli = Zc.__kiem.chuanHoaTin({ type: 0, threadId: '1', data: { msgId: 'm9', cliMsgId: '1764200000123', content: 'x', ts: '1' } });
  kiem('chuanHoaTin giu cliMsgId (Zalo doi ca msgId lan cliMsgId khi thu hoi)', tCli.cliMsgId === '1764200000123');
}
kiem('🔴 thu hoi = api.undo({msgId, cliMsgId}) — CHI tin minh gui (TuToi), danh dau DaThuHoi, day SSE zalo-thu-hoi',
  /p\.api\.undo\(\{ msgId: r\.MsgID, cliMsgId: r\.CliMsgID \|\| r\.MsgID \}/.test(uZS) && /if \(!r\.TuToi\) throw/.test(uZS) && /SET DaThuHoi = 1/.test(uZS));
kiem('🔴 xoa phia toi = api.deleteMessage(..., true) (onlyMe) — danh dau DaXoa, KHONG xoa dong', /deleteMessage\(\{ data: \{ cliMsgId: r\.CliMsgID \|\| r\.MsgID, msgId: r\.MsgID/.test(uZS) && /\}, true\);/.test(uZS) && /SET DaXoa = 1/.test(uZS) && !/DELETE FROM UserZaloMessages/.test(uZS));
kiem('🔴 cliMsgId tin CHU minh gui: ghim Date.now trong phan DONG BO cua sendMessage, tra lai trong finally', /Date\.now = \(\) => cli;/.test(uZS) && /finally \{ Date\.now = goc; \}/.test(uZS));
kiem('trung tin (Zalo vong lai) => ghi BU CliMsgID / link CDN vao dong da co, khong bo di (v10.44: link NOI BO thang link CDN)', /CliMsgID = COALESCE\(CliMsgID, @cli\)/.test(uZS) && /DinhKemUrl = CASE WHEN @urlNoiBo = 1 THEN @url ELSE COALESCE\(DinhKemUrl, @url\) END/.test(uZS));
kiem('🔴 nguoi KHONG mo QLNoiBo (khongOnline) => Web Push, mo thang #KHOHANG/zalo/<thread>', /kq\.khongOnline/.test(uZS) && /url: '\/#KHOHANG\/zalo\/' \+ encodeURIComponent\(t\.threadId\)/.test(uZS) && /require\('\.\/webpush'\)/.test(uZS));
kiem('cot v915 do mot lan (COL_LENGTH), chua chay v915 van luu tin duoc', /COL_LENGTH\('UserZaloMessages','CliMsgID'\)/.test(uZS) && /coV915 \? /.test(uZS));
kiem('dong bo lai = requestOldMessages + danh ba + dien ten — ghi ro KHONG phai tu dien thoai', /async function dongBoLai/.test(uZS) && /không phải từ điện thoại/.test(uZ));
/* ---- v10.38: DONG BO TU DIEN THOAI (api.syncMessages, zca-js >= 2.4.0) ---- */
if (Zc) {
  kiem('v10.38 export dongBoTuDienThoai / trangThaiDongBo', typeof Zc.dongBoTuDienThoai === 'function' && typeof Zc.trangThaiDongBo === 'function');
  kiem('trangThaiDongBo nguoi chua co phien => {buoc: "khong"}, khong nem', Zc.trangThaiDongBo(12345).buoc === 'khong');
  Zc.dongBoTuDienThoai(12345, { soNgay: 7 }).then(() => kiem('dongBoTuDienThoai khi chua noi phai bi tu choi', false), (e) => kiem('dongBoTuDienThoai khi chua noi => tu choi', /chưa nối/i.test(e.message)));
  const C = Zc.__kiem.chuanHoaTinDongBo;
  const pG = { uidZalo: '999' };
  const s1 = C(pG, '111', false, { msgId: '5001', cliMsgId: '1764200000001', uidFrom: '111', ts: 1764200000000, msgType: 1, status: 4, content: 'khach hoi gia' });
  kiem('tin dong bo (chu, tu khach): tuToi=false, giu msgId + cliMsgId, loai text', s1 && s1.tuToi === false && s1.msgId === '5001' && s1.cliMsgId === '1764200000001' && s1.loai === 'text' && s1.noiDung === 'khach hoi gia');
  const s2 = C(pG, '111', false, { msgId: '5002', cliMsgId: '2', uidFrom: '999', ts: 1, msgType: 1, status: 3, content: 'em bao gia' });
  kiem('tin dong bo do MINH gui (uidFrom = uid minh) => tuToi=true', s2 && s2.tuToi === true);
  const s3 = C(pG, '111', false, { msgId: '0', cliMsgId: '777', uidFrom: null, ts: 1, msgType: 1, status: 3, content: 'x' });
  kiem('🔴 khong co ma toan cuc (msgId "0") => khoa "c<cliMsgId>" (nhu thu vien), nguoi gui null + status Sent => tuToi=true', s3 && s3.msgId === 'c777' && s3.tuToi === true);
  const s4 = C(pG, '111', false, { msgId: '5004', cliMsgId: '4', uidFrom: '111', ts: 1, msgType: 2, status: 4, content: '{"title":"a.jpg"}', meta: { attachs: [{ type: 'photo', title: '', href: 'https://f.zdn.vn/a.jpg', thumb: 'https://f.zdn.vn/a_t.jpg' }], mentions: [] } });
  kiem('tin dong bo co dinh kem anh (meta.attachs) => chat.photo, url/thumb', s4 && s4.loai === 'chat.photo' && s4.url === 'https://f.zdn.vn/a.jpg' && s4.thumb === 'https://f.zdn.vn/a_t.jpg' && s4.noiDung === '[Ảnh]');
  const s5 = C(pG, '111', false, { msgId: '5005', cliMsgId: '5', uidFrom: '111', ts: 1, msgType: 3, status: 4, content: '{"id":12,"catId":3}' });
  kiem('tin dong bo noi dung JSON sticker => [Sticker]', s5 && s5.loai === 'chat.sticker' && s5.noiDung === '[Sticker]');
  const s6 = C(pG, '111', false, { msgId: '0', cliMsgId: '0', uidFrom: '111', ts: 1, content: 'x' });
  kiem('khong co ca hai ma => bo qua (null), khong luu rac', s6 === null);
}
kiem('🔴 thieu syncMessages (zca-js < 2.4.0) => bao ro cach cai, khong im lang', /typeof p\.api\.syncMessages !== 'function'/.test(uZS) && /npm install zca-js@latest/.test(uZS));
kiem('ten thiet bi hien tren dien thoai = "QLNoiBo (máy chủ)", cho xac nhan 2 phut', /deviceName: 'QLNoiBo \(máy chủ\)'/.test(uZS) && /confirmTimeout: 120000/.test(uZS));
kiem('tin dong bo luu qua luuTin voi cu + imLang (khong cong chua doc, khong day tung tin)', /luuTin\(uid, t, \{ cu: true, tuListener: false, imLang: true \}\)/.test(uZS));
kiem('tien do day SSE zalo-dong-bo; moi nguoi mot luot (dangChay)', /'zalo-dong-bo'/.test(uZS) && /if \(p\.dongBo && p\.dongBo\.dangChay\) return/.test(uZS));
/* ---- v10.44: CUOC GOI theo MAU THAT (mau_tin_la.jsonl Nguyen gui 1/12) + chat.undo + biet danh + nhom khong nhan anh ---- */
if (Zc) {
  const K = Zc.__kiem;
  /* HANH VI: dung nguyen cau truc that — msgType chat.recommended, title sendBubbleMessage, action recommened.calltime|misscall, params CHUOI JSON */
  const goi = (action, params, isSelf) => K.chuanHoaTin({ type: 0, threadId: '111', isSelf: !!isSelf, data: { msgId: 'r1', msgType: 'chat.recommended', uidFrom: isSelf ? '999' : '111', ts: '1795788895323',
    content: { title: 'sendBubbleMessage', description: 'Cuộc gọi', href: '', thumb: '', childnumber: 0, action, params: JSON.stringify(params) } } });
  const c1 = goi('recommened.calltime', { callId: 492565504, duration: 14, isCaller: 1, isEnableCallback: 1, calltype: 0 }, true);
  kiem('🔴 mau that #1 (calltime, isCaller 1, 14 giay) => "📞 Cuộc gọi thoại đi · 0:14" (giay, KHONG mili-giay)', c1.loai === 'chat.call' && c1.noiDung === '📞 Cuộc gọi thoại đi · 0:14', c1.noiDung);
  const c2 = goi('recommened.calltime', { callId: 532908231, duration: 65, isCaller: 0, isEnableCallback: 1, calltype: 0 }, false);
  kiem('mau that #6 (calltime, isCaller 0, 65 giay) => "📞 Cuộc gọi thoại đến · 1:05"', c2.noiDung === '📞 Cuộc gọi thoại đến · 1:05', c2.noiDung);
  const c3 = goi('recommened.misscall', { callId: 815865358, duration: 0, reason: 2, isCaller: 0, isEnableCallback: 1, calltype: 0 }, false);
  kiem('🔴 mau that #13 (misscall, isCaller 0, reason 2) => "📞 Cuộc gọi nhỡ (không trả lời)" (nhu chu Zalo dien thoai)', c3.noiDung === '📞 Cuộc gọi nhỡ (không trả lời)', c3.noiDung);
  const c4 = goi('recommened.misscall', { callId: 815872626, duration: 0, reason: 2, isCaller: 0, isEnableCallback: 1, calltype: 1 }, false);
  kiem('mau that #14 (calltype 1) => video: "📹 Cuộc gọi video nhỡ (không trả lời)"', c4.noiDung === '📹 Cuộc gọi video nhỡ (không trả lời)', c4.noiDung);
  const c5 = goi('recommened.misscall', { callId: 815892921, duration: 0, reason: 3, isCaller: 1, isEnableCallback: 1, calltype: 0 }, true);
  kiem('mau that #15 (misscall, isCaller 1, reason 3) => "📞 Cuộc gọi thoại đi · không thành (bị từ chối)"', c5.noiDung === '📞 Cuộc gọi thoại đi · không thành (bị từ chối)', c5.noiDung);
  const c6 = goi('recommened.misscall', { callId: 497451981, duration: 0, reason: 4, isCaller: 1, isEnableCallback: 1, calltype: 0 }, true);
  kiem('mau that #4 (reason 4) => "(người gọi đã huỷ)"; ma la => in so', /\(người gọi đã huỷ\)$/.test(c6.noiDung) && /\(mã 9\)$/.test(goi('recommened.misscall', { duration: 0, reason: 9, isCaller: 1 }, true).noiDung), c6.noiDung);
  kiem('docThamSoGoi: params chuoi JSON -> object; thieu params -> null (roi ve do mem v10.43)', K.docThamSoGoi({ params: '{"duration":3,"isCaller":1}' }).duration === 3 && K.docThamSoGoi({ title: 'sendBubbleMessage' }) === null && K.docThamSoGoi('x') === null);
  kiem('MA_LY_DO_NHO: 2 khong tra loi · 3 bi tu choi · 4 nguoi goi huy (SUY RA tu 5 mau — ghi ro trong code)', K.MA_LY_DO_NHO[2] === 'không trả lời' && K.MA_LY_DO_NHO[3] === 'bị từ chối' && /SUY RA từ 5 mẫu/.test(uZ));
  /* the link chat.recommended KHONG phai cuoc goi (title la tieu de trang) */
  const lk = K.chuanHoaTin({ type: 0, threadId: '111', isSelf: false, data: { msgId: 'r2', msgType: 'chat.recommended', uidFrom: '111', ts: '2', content: { title: 'Áo khoác nỉ - Shopee', description: 'Mua ngay', href: 'https://shopee.vn/x', thumb: 'https://f.zdn.vn/t.jpg', action: 'recommened.link', params: '{}' } } });
  kiem('🔴 the link (chat.recommended, href) => loai chat.recommended, url = href, KHONG phai cuoc goi, KHONG phai thu hoi', lk.loai === 'chat.recommended' && lk.url === 'https://shopee.vn/x' && lk.noiDung === 'Áo khoác nỉ - Shopee' && !lk.laThuHoi);
  /* HANH VI: chat.undo (mau that #7) => laThuHoi, khong luu */
  const un = K.chuanHoaTin({ type: 0, threadId: '5930498952873454753', isSelf: false, data: { msgId: '8537399132504', cliMsgId: '1795830643708', msgType: 'chat.undo', uidFrom: '5930498952873454753', ts: '1795830643940', content: { globalMsgId: 8537335427599, cliMsgId: 1795829465720, deleteMsg: 0, srcId: '5930498952873454753', destId: 0 } } });
  kiem('🔴 mau that #7 chat.undo => { laThuHoi, midThuHoi = "8537335427599", cliThuHoi = "1795829465720" } — KHONG thanh tin "[chat.undo]"', un.laThuHoi === true && un.midThuHoi === '8537335427599' && un.cliThuHoi === '1795829465720' && un.threadId === '5930498952873454753');
  kiem('laThongBaoThuHoi: theo msgType HOAC theo cau truc content (globalMsgId + deleteMsg, khong title/href)', K.laThongBaoThuHoi('chat.undo', 'x') && K.laThongBaoThuHoi('', { globalMsgId: 1, deleteMsg: 0 }) && !K.laThongBaoThuHoi('webchat', 'hi') && !K.laThongBaoThuHoi('chat.recommended', { title: 'a', href: 'b' }));
  kiem('maTinBiThuHoi: globalMsgId truoc, khong co thi "c<cliMsgId>" (khoa cua tin dong bo khong ma toan cuc)', K.maTinBiThuHoi({ globalMsgId: 5, cliMsgId: 6 }) === '5' && K.maTinBiThuHoi({ globalMsgId: 0, cliMsgId: 6 }) === 'c6' && K.maTinBiThuHoi({}) === null);
  const unDB = K.chuanHoaTinDongBo({ uidZalo: '999' }, '111', false, { msgId: '8537399132504', cliMsgId: '1', uidFrom: '111', ts: 1, msgType: 'chat.undo', status: 4, content: '{"globalMsgId":8537335427599,"cliMsgId":1795829465720,"deleteMsg":0}' });
  kiem('dong bo tu dien thoai: chat.undo (content chuoi JSON) => laThuHoi + midThuHoi', !!unDB && unDB.laThuHoi === true && unDB.midThuHoi === '8537335427599');
  kiem('xuLyTin: laThuHoi => danhDauThuHoi(…) roi return, KHONG luuTin; dong bo: danh dau SAU khi luu het tin hoi thoai', /if \(t\.laThuHoi\) \{ await danhDauThuHoi\(uid, t\.midThuHoi, t\.cliThuHoi, !!cu\); return; \}/.test(uZS) && /const thuHoiSau = \[\];/.test(uZS) && /for \(const t of thuHoiSau\)/.test(uZS));
  kiem('danhDauThuHoi: khop MsgID = ma toan cuc HOAC c<cli> HOAC CliMsgID (khi co v915), chi DaThuHoi = 0, OUTPUT ID/ThreadID, day SSE zalo-thu-hoi (tru imLang)', /MsgID = 'c' \+ @cli/.test(uZS) && /OR CliMsgID = @cli/.test(uZS) && /AND DaThuHoi = 0 AND/.test(uZS) && /if \(row && !imLang\)/.test(uZS));
  /* HANH VI: biet danh tu phien gia (khong can Zalo that) */
  K.phien.set(777, { bietDanh: new Map([['55', '  Anh Bảy sỉ  ']]) });
  kiem('🔴 bietDanhCua / tenNguoiHienThi: co biet danh => biet danh (trim), khong co => ten Zalo, khong phien => ten Zalo', Zc.bietDanhCua(777, '55') === 'Anh Bảy sỉ' && Zc.tenNguoiHienThi(777, '55', 'Pham Thi Bay') === 'Anh Bảy sỉ' && Zc.tenNguoiHienThi(777, '66', 'Pham Thi Bay') === 'Pham Thi Bay' && Zc.tenNguoiHienThi(12345, '55', 'X') === 'X' && Zc.bietDanhCua(777, null) === null);
  K.phien.delete(777);
  kiem('v10.44 export coCotV917 / datNhanAnh / datPhanLoai / dongBoTen / dongBoBietDanh', ['coCotV917', 'datNhanAnh', 'datPhanLoai', 'dongBoTen', 'dongBoBietDanh'].every(k => typeof Zc[k] === 'function'));
  Zc.dongBoTen(12345).then(() => kiem('dongBoTen khi chua noi phai bi tu choi', false), (e) => kiem('dongBoTen khi chua noi => tu choi', /chưa nối/i.test(e.message)));
}
kiem('🔴 getAliasList(100, trang) doc het cac trang (toi da 50), thu vien cu khong co ham => Map rong, khong nem', /typeof p\.api\.getAliasList !== 'function'/.test(uZS) && /p\.api\.getAliasList\(100, trang\)/.test(uZS) && /if \(ds\.length < 100\) break;/.test(uZS));
kiem('🔴 dongBoBietDanh: ghi de TenHienThi hoi thoai 1-1 bang biet danh; bo biet danh => ve TenZalo; chay luc connected (+12s), dongBoLai, dong bo dien thoai, moi 6 gio; ngat thi clearInterval',
  /SET TenHienThi = @ten\$\{coV917 \? ', TenZalo = COALESCE\(TenZalo/.test(uZ) && /tenMoi = h\.TenZalo/.test(uZS) && /henDongBoBietDanh\(uid\);/.test(uZS) && /6 \* 60 \* 60e3/.test(uZS) && /if \(p\.henBietDanh\) \{ clearInterval\(p\.henBietDanh\); p\.henBietDanh = null; \}/.test(uZS));
kiem('luuTin: ten hoi thoai 1-1 = biet danh neu co (CASE WHEN @bd IS NOT NULL THEN @bd), TenZalo = COALESCE(@tenZalo, TenZalo) khi co v917', /TenHienThi = CASE WHEN @bd IS NOT NULL THEN @bd ELSE COALESCE\(TenHienThi, @ten\) END/.test(uZS) && /TenZalo = COALESCE\(@tenZalo, TenZalo\)/.test(uZS));
kiem('🔴 luuTin: trung tin tren duong API (Zalo vong lai TRUOC) => tra DONG DA CO (docTinDayDu), tren duong listener => null nhu cu', /SELECT @cu AS ID, CAST\(1 AS BIT\) AS Trung;/.test(uZS) && /OUTPUT INSERTED\.ID, CAST\(0 AS BIT\) AS Trung/.test(uZS) && /if \(o\.tuListener\) return null;/.test(uZS) && /return docTinDayDu\(pool, uid, Number\(id\), coV915\);/.test(uZS));
kiem('🔴 guiTin: chu + tep (khong phai anh) = HAI tin Zalo => luu HAI dong dung hai msgId (kq.message + kq.attachment[0])', /const haiTin = !!\(idChu && idTep && msg\);/.test(uZS) && /msgId: idChu, cliMsgId: null, loai: 'text'/.test(uZS) && /msgId: idTep \|\| idChu/.test(uZS));
kiem('luuTin doc NhanAnh cua hoi thoai (khi co v917) trong cung lo UPDATE/INSERT thread; LaBanBe dong bo tu getAllFriends theo lo 500, danh ba rong thi KHONG dong bo',
  /SELECT NhanAnh FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid;/.test(uZS) && /async function dongBoBanBe/.test(uZS) && /i \+= 500/.test(uZS) && /!p\.banBe\.length\) return;/.test(uZS));
kiem('coCotV917 chi nho khi DA co cot (chay migration xong khong phai restart)', /let _coCotV917 = false;/.test(uZS) && /if \(!_coCotV917\) \{/.test(uZS));
kiem('ghi mau cuoc goi chi khi KHONG doc duoc params hoac ma ly do la (cau truc da biet, khong rai mau nua)', /ghiMauTinLa\(uidGhiMau, d, ps \? 'cuoc-goi-ly-do-la' : 'cuoc-goi'\)/.test(uZS));

console.log('\n=== 3. routes/zalocanhan.js ===');
let R = null;
try { R = require('../routes/zalocanhan'); dat++; console.log('  ✓ require duoc'); }
catch (e) { sai++; console.log('  ❌ require SAP: ' + e.message); }
if (R && R.__kiem) {
  const h = R.__kiem.hopLeHostZalo;
  kiem('🔴 proxy anh CHI cho host Zalo: zdn.vn / zadn.vn / zalo.me', h('https://f49-zpg-r.zdn.vn/x.jpg') && h('https://s120-ava-talk.zadn.vn/a.jpg') && h('https://chat.zalo.me/x'));
  kiem('🔴 proxy TU CHOI host la, http thuong, va ten mien gia (zdn.vn.evil.com)', !h('https://evil.com/zdn.vn/x') && !h('http://f49.zdn.vn/x.jpg') && !h('https://zdn.vn.evil.com/x') && !h('not a url') && !h('https://127.0.0.1/x'));
  const d = R.__kiem.DUOI_CHO_PHEP;
  kiem('tep gui: nhan jpg/png/pdf/xlsx, TU CHOI html/exe/js', d.test('a.jpg') && d.test('b.PNG') && d.test('c.pdf') && d.test('d.xlsx') && !d.test('e.html') && !d.test('f.exe') && !d.test('g.js'));
}
const routeDong = (rZS.match(/router\.(get|post|put|delete)\(/g) || []).length;
const routeBaoVe = (rZS.match(/router\.(get|post|put|delete)\('[^']+', BAO_VE/g) || []).length;
kiem('🔴 MOI route (tru /thongke Admin) deu qua BAO_VE = requireAuth + KHOHANG + chuc nang zalo', routeDong >= 14 && routeBaoVe === routeDong - 1, { routeDong, routeBaoVe });
kiem('/thongke chi Admin', /router\.get\('\/thongke', requireAuth/.test(rZS) && /isAdmin/.test(rZS));
kiem('🔴 moi truy van deu theo req.session.user.userId (khong doc hoi thoai nguoi khac)', (rZS.match(/uidCua\(req\)/g) || []).length >= 14);
kiem('KHONG phuc vu gi tu /uploads', !/['"]\/uploads/.test(rZS));
kiem('file minh gui: path.basename + kiem ton tai (khong ../ ra ngoai)', /path\.basename\(String\(req\.params\.ten/.test(rZS) && /fs\.existsSync\(fp\)/.test(rZS));
kiem('gioi han tep 10MB, 1 tep', /fileSize: 10 \* 1024 \* 1024, files: 1/.test(rZS));
kiem('tom tat don dat dung tu CSDL (DonKhachDatHang JOIN TheKhoHangHoa JOIN MauSac), khong tin so cua trinh duyet', /FROM DonKhachDatHang o JOIN TheKhoHangHoa h ON h\.MaHangID = o\.MaHangID JOIN MauSac ms/.test(rZS));
kiem('goi y khach theo SDT (bo 84 dau, so sanh 9 so cuoi) + theo ten', /replace\(\/\^84\/, '0'\)/.test(rZS) && /slice\(-9\)/.test(rZS));
kiem('🔴 /hoithoai/moi khai TRUOC /hoithoai/:tid/* (literal truoc :param — luat v5.59)', rZS.indexOf("'/hoithoai/moi'") > 0 && rZS.indexOf("'/hoithoai/moi'") < rZS.indexOf("'/hoithoai/:tid/tin'"));
kiem('v10.37 route: /tin/:id/thuhoi · /tin/:id/xoa · /dongbo · /chuadoc', ["'/tin/:id/thuhoi'", "'/tin/:id/xoa'", "'/dongbo'", "'/chuadoc'"].every(s => rZS.indexOf(s) > 0));
kiem('v10.38 route: POST + GET /dongbo-dienthoai', (rZS.match(/'\/dongbo-dienthoai'/g) || []).length === 2 && /router\.post\('\/dongbo-dienthoai'/.test(rZS) && /router\.get\('\/dongbo-dienthoai'/.test(rZS));
/* ---- v10.44 routes ---- */
kiem('🔴 v10.44 route: PUT /hoithoai/:tid/nhananh · PUT /hoithoai/:tid/phanloai · POST /dongbo-ten (deu BAO_VE)', /router\.put\('\/hoithoai\/:tid\/nhananh', BAO_VE/.test(rZS) && /router\.put\('\/hoithoai\/:tid\/phanloai', BAO_VE/.test(rZS) && /router\.post\('\/dongbo-ten', BAO_VE/.test(rZS) && /Zc\.datNhanAnh\(uidCua\(req\), String\(req\.params\.tid\), !!req\.body\.nhanAnh\)/.test(rZS));
kiem('🔴 /hoithoai tra TenZalo / LaBanBe / PhanLoai / NhanAnh (+ v10.45: TatThongBao / DaGhim / NhanZalo / LuuTru) — chua chay migration thi NULL/0/1, man van chay; tim theo ca TenZalo',
  /t\.TenZalo, t\.LaBanBe, t\.PhanLoai, t\.NhanAnh/.test(rZS) && /CAST\(1 AS BIT\) AS NhanAnh/.test(rZS) && /OR t\.TenZalo LIKE @q/.test(rZS)
  && /t\.TatThongBao, t\.TatTBDen, t\.DaGhim, t\.NhanZalo, t\.LuuTru/.test(rZS) && /CAST\(0 AS BIT\) AS DaGhim/.test(rZS));
kiem('/hoithoai/:tid/tin: TenNguoiGui theo biet danh (tra RAM, khong doi CSDL); /hoithoai/moi luu TenZalo + LaBanBe = 1 khi co v917', /r\.TenNguoiGui = Zc\.tenNguoiHienThi\(uid, r\.NguoiGuiUID, r\.TenNguoiGui\)/.test(rZS) && /tenZalo = req\.body\.tenZalo \|\| null/.test(rZS) && /', @tz, 1'/.test(rZS));
/* ---- v10.39: gan/tao khach duoi quyen KHOHANG ---- */
let DM = null;
try { DM = require('../routes/danhmuc'); } catch (e) { /* bat o duoi */ }
kiem('🔴 danhmuc.js export KHACH_HANG_CRUD (bang KhachHang, TenKhachHang required) — MOT cau hinh dung chung',
  !!(DM && DM.KHACH_HANG_CRUD && DM.KHACH_HANG_CRUD.table === 'KhachHang' && DM.KHACH_HANG_CRUD.columns.some(c => c.name === 'TenKhachHang' && c.required)));
kiem('danhmuc.js van dung /khachhang tu CHINH hang do (khong co ban cau hinh thu hai)', /router\.use\('\/khachhang', buildCrudRouter\(KHACH_HANG_CRUD\)\)/.test(boCommentJs(doc('backend', 'routes', 'danhmuc.js'))));
kiem('🔴 zalocanhan /khachhang = CRUD cua Danh muc duoi quyen KHOHANG + chuc nang zalo, CHI GET/POST (405 cho PUT/DELETE)',
  /router\.use\('\/khachhang', requireAuth, requireChucNang\('KHOHANG', 'zalo'\)/.test(rZS) && /moduleCode: 'KHOHANG'/.test(rZS) && /req\.method === 'GET' \|\| req\.method === 'POST'/.test(rZS) && /status\(405\)/.test(rZS));
/* ---- v10.39: anh khach gui tai ve may chu ---- */
kiem('🔴 tin DEN co dinh kem => xep hang tai ve zalo_files (nhan_<ID>.<duoi>), tin MINH gui thi khong (v10.44: nhom tat nhan anh thi anh/video khong tai)', /if \(!t\.tuToi && t\.url && \/photo\|file\|video\|voice\/i\.test\(t\.loai\) && \(nhanAnh \|\| !laMedia\)\) henTaiDinhKem/.test(uZS) && /'nhan_' \+ v\.id \+ '\.'/.test(uZS));
kiem('chi tai tu host Zalo, tran 25MB, loi thi GIU link CDN, co co ZALO_LUU_DINH_KEM', /function hostZalo/.test(uZS) && /TRAN_TEP_TAI = 25 \* 1024 \* 1024/.test(uZS) && /giu link CDN/.test(uZS) && /ZALO_LUU_DINH_KEM/.test(uZS));
/* v10.96: mac dinh DOI thanh KHONG TAI anh/tep khach gui ve may chu (o dia may chu day thi MOI
   chuc nang tai anh chet cung luc). Kiem NGUYEN VAN chuoi mac dinh, vi day la mot ky tu duy nhat
   ('1' -> '0') ma doi nham thi khong ai thay: anh van hien (link CDN), chi la vai thang nua het han. */
kiem('v10.96 MAC DINH la KHONG tai dinh kem ve may chu (bat lai bang ZALO_LUU_DINH_KEM=1)',
     uZS.includes("ZALO_LUU_DINH_KEM || '0'") && !uZS.includes("ZALO_LUU_DINH_KEM || '1'"));
kiem('tai xong doi DinhKemUrl sang duong noi bo + day SSE zalo-dinh-kem', /SET DinhKemUrl = @url, DinhKemThumb = COALESCE\(@thumb, DinhKemThumb\)/.test(uZS) && /'zalo-dinh-kem'/.test(uZS));
kiem('hang doi TUAN TU (mot luc mot tep), khong ban hang loat ve Zalo', /while \(hangDoiTai\.length\)/.test(uZS) && !/Promise\.all\(hangDoiTai/.test(uZS));
kiem('danh sach tin AN tin DaXoa (khi co cot), chua co cot thi nhu cu', /AND DaXoa = 0/.test(rZS) && /CAST\(0 AS BIT\) AS DaXoa/.test(rZS));
/* ---- v10.40: NHOM cung gan duoc khach (Nguyen 30/11: "khong gui chot dat hang voi anh pbh vao nhom duoc") ---- */
kiem('🔴 /hoithoai: JOIN KhachHangZalo KHONG con loc LaNhom = 0 (nhom gan khach => co KhachHangID)', /LEFT JOIN KhachHangZalo kz ON kz\.ZaloUID = t\.ThreadID\s*\n/.test(rZS) && !/kz\.ZaloUID = t\.ThreadID AND t\.LaNhom = 0/.test(rZS));
kiem('goiykhach: nhom KHONG hoi Zalo thong tin nguoi (tid la ma nhom); goi y khach da gan voi THANH VIEN tung nhan (chi tra CSDL)',
  /if \(!laNhom\) \{ try \{ const h = await Zc\.thongTinNguoi\(uid, tid\)/.test(rZS) && /kz\.ZaloUID IN \(SELECT m\.NguoiGuiUID FROM UserZaloMessages m WHERE m\.UserID = @u AND m\.ThreadID = @tid AND m\.TuToi = 0/.test(rZS) && /QuaThanhVien: 1/.test(rZS));
kiem('/hoithoai/:tid/khach khong chan nhom (ZaloUID giu ma nhom nhu ma nguoi, khong doi bang)', !/LaNhom/.test(rZS.slice(rZS.indexOf("'/hoithoai/:tid/khach'"), rZS.indexOf("'/hoithoai/:tid/congno'"))));
/* ---- v10.66 + v10.67: nhom ma 1 user da gan khach thi MOI user thay va dung duoc (Nguyen 5/12/2026) ---- */
kiem('🔴 v10.67: dieu kien "cung nhom that" viet MOT lan (DK_CUNG_NHOM + DK_NHOM_CO_TEN), KHONG lap cau SQL',
  /const DK_CUNG_NHOM = `/.test(rZ) && /const DK_NHOM_CO_TEN = `/.test(rZ)
  && (rZS.match(/\$\{DK_CUNG_NHOM\}/g) || []).length >= 2 && (rZS.match(/\$\{DK_NHOM_CO_TEN\}/g) || []).length >= 2);
kiem('🔴 v10.67: chi suy cho NHOM (LaNhom = 1 ca hai dau) + bo khoang trang thua (LTRIM/RTRIM) — khong suy cho hoi thoai 1-1',
  /t2\.LaNhom = 1 AND t2\.ThreadID <> t\.ThreadID/.test(rZ) && /LTRIM\(RTRIM\(t2\.TenHienThi\)\) = LTRIM\(RTRIM\(t\.TenHienThi\)\)/.test(rZ) && /t\.LaNhom = 1 AND LTRIM\(RTRIM\(ISNULL\(t\.TenHienThi/.test(rZ));
kiem('🔴 v10.67: khachCuaThread() tra { KhachHangID, TenKhachHang, SuyRa } — tra thang ZaloUID TRUOC, suy sau',
  /async function khachCuaThread\(pool, tid, uid\)/.test(rZS) && /SuyRa: false/.test(rZS) && /SuyRa: true/.test(rZS));
kiem('🔴 v10.67: /congno VA dungFileCongNo DUNG CHUNG khachCuaThread — het canh danh sach co khach ma Cong no trong',
  /const kh = await khachCuaThread\(pool, tid, uidCua\(req\)\)/.test(rZS) && /async function dungFileCongNo\(pool, tid, q, uid\)/.test(rZS) && /const kh = await khachCuaThread\(pool, tid, uid\)/.test(rZS)
  && !/SELECT kh\.KhachHangID, kh\.TenKhachHang FROM KhachHangZalo kz JOIN KhachHang kh/.test(rZS));
kiem('🔴 v10.67: ca hai route tai/gui file cong no deu truyen uid vao dungFileCongNo (thieu uid = suy sai nguoi)',
  /dungFileCongNo\(await getPool\(\), String\(req\.params\.tid\), req\.query \|\| \{\}, uidCua\(req\)\)/.test(rZS) && /dungFileCongNo\(pool, tid, b, uidCua\(req\)\)/.test(rZS));
kiem('🔴 v10.67: CHI SUY LUC DOC — khachCuaThread khong INSERT/UPDATE/DELETE gi (khong backfill lén)',
  !/(INSERT|UPDATE|DELETE)/i.test(rZS.slice(rZS.indexOf('async function khachCuaThread'), rZS.indexOf("router.get('/hoithoai'"))));
kiem('v10.67: "Bo gan" chi xoa dong CUA CHINH thread nay, con suy ra tu nguoi khac thi NOI RA (canhBao + suyRa)',
  /DELETE FROM KhachHangZalo WHERE ZaloUID = @tid/.test(rZS) && /canhBao: con && con\.SuyRa/.test(rZS) && /suyRa: con && con\.SuyRa/.test(rZS));
kiem('frontend: nhan "(theo nhom cung ten)" khi khach la suy ra; bo gan ma con suy ra thi hien lai + toast canhBao',
  /KhachSuyRa \? ' <span style="opacity:\.7;font-weight:400;">\(theo nhóm cùng tên\)<\/span>' : ''/.test(fZ) && /const sr = r\.suyRa \|\| null;/.test(fZS) && /toast\(r\.canhBao \|\| 'Đã bỏ gắn\.'/.test(fZ));
/* ---- v10.43: cong no hien tai canh khach (Nguyen 1/12) — DUNG LAI so chi tiet cua congno.js, khong chep cong thuc ---- */
const rCN = doc('backend', 'routes', 'congno.js');
kiem('🔴 congno.js export soChiTietKH (mot cong thuc phai thu — bai hoc 640 trieu 19/11)', /module\.exports\.soChiTietKH = soChiTietKH;/.test(boCommentJs(rCN)));
kiem('🔴 GET /hoithoai/:tid/congno: tra khach da gan -> require luoi congno.js -> soChiTietKH(pool, ten); KHONG co SUM(TongThanhToan) tu viet', /router\.get\('\/hoithoai\/:tid\/congno', BAO_VE/.test(rZS) && /require\('\.\/congno'\)\.soChiTietKH/.test(rZS) && /await soChiTietKH\(pool, ten\)/.test(rZS) && !/SUM\(TongThanhToan\)/.test(rZS) && !/FROM PhieuBanHang/.test(rZS));
kiem('cong no: tach ban / dieu chinh / da thu / tra lai tu rows (theo Loai), lanCuoi = rows[0] (moi nhat truoc), thieu ham => 503 noi copy congno.js', /tong\('Phiếu bán hàng', 'PhatSinh'\)/.test(rZ) && /traLai: -tong\('Phiếu nhập lại', 'PhatSinh'\)/.test(rZ) && /rows\[0\]\.Ngay/.test(rZS) && /status\(503\)/.test(rZS.slice(rZS.indexOf("'/hoithoai/:tid/congno'"))));
/* ---- v10.43: file cong no (tong hop / chi tiet, den ngay) GUI THANG qua Zalo (Nguyen 1/12) ---- */
const rCNS = boCommentJs(rCN);
kiem('🔴 congno.js: fileCongNoKhach(pool, {ten, denNgay, kieu}) -> Buffer; chi tiet = sheetSoKeToan + CT PBH + Phieu thu (cung ham voi nut Xuat so); tong hop = 1 sheet + theo thang',
  /async function fileCongNoKhach\(pool, opt\)/.test(rCNS) && /module\.exports\.fileCongNoKhach = fileCongNoKhach;/.test(rCNS) && /await sheetSoKeToan\(pool, wb, tienIch, \{ loai: 'kh', ten, nccId: 0, tuNgay: '', denNgay \}\)/.test(rCNS)
  && /await sheetChiTietPBH\(pool, wb, tienIch, ten, denNgay\)/.test(rCNS) && /await sheetPhieuThu\(pool, wb, tienIch, ten, denNgay\)/.test(rCNS) && /Buffer\.from\(await wb\.xlsx\.writeBuffer\(\)\)/.test(rCNS) && /CÒN NỢ ĐẾN NGÀY/.test(rCN));
kiem('fileCongNoKhach lay so tu soChiTietKH(pool, ten, \'\', denNgay) (duCuoiKy = con no den ngay) — khong SUM tu viet', /const d = await soChiTietKH\(pool, ten, '', denNgay\);/.test(rCNS) && /denNgay \? d\.duCuoiKy : d\.conNo/.test(rCNS));
kiem('sheetChiTietPBH / sheetPhieuThu nhan them denNgay TUY CHON (khong truyen = nhu cu)', /async function sheetChiTietPBH\(pool, wb, tienIch, khach, denNgay\)/.test(rCNS) && /async function sheetPhieuThu\(pool, wb, tienIch, khach, denNgay\)/.test(rCNS) && /AND p\.NgayBan <= @den/.test(rCNS) && /t\.NgayThu <= @den/.test(rCNS));
kiem('🔴 zalocanhan: POST /hoithoai/:tid/congno/gui dung Zc.guiTin voi buffer (gui thang, khong luu /uploads); GET …/congno/excel tai ve', /router\.post\('\/hoithoai\/:tid\/congno\/gui', BAO_VE/.test(rZS) && /Zc\.guiTin\(uidCua\(req\), tid, !!th\.LaNhom, nd, \{ buffer: f\.buffer, filename: f\.tenFile/.test(rZS) && /router\.get\('\/hoithoai\/:tid\/congno\/excel', BAO_VE/.test(rZS) && /require\('\.\/congno'\)\.fileCongNoKhach/.test(rZS));
/* v10.96 — ĐỔI HÀNH VI: hộp này nay GỬI ẢNH CHỤP, không gửi file Excel nữa (Nguyen 21/12/2026).
   Phép kiểm cũ ghim `POST …/congno/gui` nên thành ĐỎ. Theo §5 (bài học v10.74→v10.75): KHÔNG xoá
   phép kiểm — đảo nó thành phép kiểm NGƯỢC, bảo đảm đường cũ đã biến mất về mặt CÚ PHÁP.
   Phần phủ định soi `fZS` (BẢN ĐÃ BỎ COMMENT), vì ghi chú trong mã có trích lại chính chữ
   "/congno/gui" để giải thích vì sao giữ route đó ở máy chủ — soi bản thô là đỏ oan (§2). */
kiem('frontend v10.96: hop Gui ANH cong no (den ngay, tong hop/chi tiet, loi nhan) -> GET …/congno/du-lieu + guiAnhTuHtml; KHONG con goi POST …/congno/gui; nut o cot phai + link o dau chat; cong no hien tai co cache 2 phut + ↻',
  /function moGuiCongNo\(\)/.test(fZ) && /function htmlCongNoKhach\(d\)/.test(fZ)
  && /\/congno\/du-lieu\?tuNgay=/.test(fZS) && /guiAnhTuHtml\(htmlCongNoKhach\(d\)/.test(fZS)   /* v11.59: URL co tuNgay truoc denNgay (phep kiem doi theo, §5) */
  && !/congno\/gui', \{ denNgay/.test(fZS)
  && /name="zlCnKieu" value="tonghop" checked/.test(fZ) && /class="btn small secondary zl-congno-gui"/.test(fZ) && /class="zl-congno-gui" style="font-size:12px;"/.test(fZ)
  && /const congNoTheoThread = new Map\(\)/.test(fZ) && /2 \* 60e3/.test(fZ) && /\/congno'\)\)\.data/.test(fZ));
/* Ảnh công nợ phải đi ĐÚNG đường ảnh phiếu bán hàng đang đi, và số phải từ ĐÚNG hàm dựng Excel —
   hai bản chép tay của một công thức TIỀN là chỗ lệch không ai thấy (§0.2). */
kiem('v10.96 backend: congno.js co tomTatCongNoKH + soLieuCongNoKhach va DEU export; fileCongNoKhach DUNG LAI tomTatCongNoKH chu khong tu tinh lai',
  /function tomTatCongNoKH\(rows, conNoDenNgay\)/.test(rCNS) && /async function soLieuCongNoKhach\(pool, opt\)/.test(rCNS)
  && /module\.exports\.soLieuCongNoKhach = soLieuCongNoKhach;/.test(rCNS)
  && /const tt = tomTatCongNoKH\(rows, conNoDenNgay\);/.test(rCNS)
  && (rCNS.split("const tongLoai = (loai, cotTien)").length - 1) === 1);   // DUNG MOT ban cong thuc, khong chep them
kiem('v10.96 backend: route GET /hoithoai/:tid/congno/du-lieu dung khachCuaThread + require luoi congno.js, thieu ham thi bao 503 NOI RO phai copy file nao',
  /router\.get\('\/hoithoai\/:tid\/congno\/du-lieu', BAO_VE/.test(rZS) && /khachCuaThread\(pool, String\(req\.params\.tid\), uidCua\(req\)\)/.test(rZS)
  && /require\('\.\/congno'\)\.soLieuCongNoKhach/.test(rZS) && /chưa có soLieuCongNoKhach/.test(rZ));
kiem('v11.05 frontend: anh cong no van di qua guiAnhTuHtml, va BANG do ModuleCongNo dung (khong con ban thu hai trong module.zalo.js)',
  fZS.indexOf('await guiAnhTuHtml(htmlCongNoKhach(d), tenFile, oChu.value.trim())') >= 0
  && fZS.indexOf('mcn.bangCongNoHtml(d, d.ten, { choAnh: true })') >= 0
  && fZ.indexOf('<th>Phát sinh</th>') < 0);

/* ---- v11.59 (Nguyen 25/12: "gui cong no cho khach them chon thoi gian tu ngay den ngay xong moi bam chup anh gui") ---- */
const fCN_ = doc('frontend', 'js', 'module.congno.js');
kiem('v11.59 backend: soLieuCongNoKhach nhan tuNgay -> soChiTietKH(pool, ten, tuNgay, denNgay) (cat ky MOT cho: catTheoKy); tra tuNgay, duDauKy that, conNo = hom nay, duCuoiKy = den ngay',
  /const tuNgay = \/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(String\(\(opt && opt\.tuNgay\) \|\| ''\)\) \? String\(opt\.tuNgay\) : '';/.test(rCNS) && /const d = await soChiTietKH\(pool, ten, tuNgay, denNgay\);/.test(rCNS)
  && /const t = tomTatCongNoKH\(rows, coKy \? d\.duCuoiKy : d\.conNo\);/.test(rCNS) && /conNo: lam2\(d\.conNo\), conNoDenNgay: t\.conNo, duDauKy: lam2\(d\.duDauKy \|\| 0\), duCuoiKy: lam2\(d\.duCuoiKy\),/.test(rCNS)
  && /ten, kieu,\s*\n\s*tuNgay, denNgay,/.test(rCNS));
kiem('v11.59 backend: route /congno/du-lieu chuyen tuNgay cua query vao soLieuCongNoKhach', /soLieuCongNoKhach\(pool, \{ ten: String\(kh\.TenKhachHang \|\| ''\)\.trim\(\), tuNgay: q\.tuNgay, denNgay: q\.denNgay, kieu: q\.kieu \}\)/.test(rZS));
kiem('v11.59 module.congno: anh "den ngay" in CON NO DEN NGAY DO (duCuoiKy), khong in con no hom nay canh bang da cat', /Còn nợ: <b style="color:#c0392b;font-size:16px;">\$\{fmtNumber\(d\.duCuoiKy != null \? d\.duCuoiKy : d\.conNo\)\}<\/b> đ`/.test(fCN_));
{
  const mK = fZ.match(/  function kyGuiCongNo\(tu, den, homNay\) \{[\s\S]*?\n  \}/);
  kiem('v11.59 frontend: ham thuan kyGuiCongNo cat duoc', !!mK);
  if (mK) {
    const vm = require('vm'); const ctx = vm.createContext({ String });
    vm.runInContext(mK[0] + '\n;__k = kyGuiCongNo;', ctx);
    const k = ctx.__k;
    const a = k('2026-12-01', '2026-12-25', '2026-12-25');
    kiem('kyGuiCongNo: tu <= den => {tu, den}', a.tu === '2026-12-01' && a.den === '2026-12-25' && !a.loi);
    kiem('kyGuiCongNo: tu trong => tu = "" (tu dau), den trong => hom nay, tu sai dinh dang => bo', k('', '', '2026-12-25').tu === '' && k('', '', '2026-12-25').den === '2026-12-25' && k('bay', '2026-12-25', '2026-12-25').tu === '');
    kiem('kyGuiCongNo: tu > den => loi; den sau hom nay => loi', /nhỏ hơn hoặc bằng/.test(k('2026-12-26', '2026-12-25', '2026-12-25').loi || '') && /sau hôm nay/.test(k('', '2026-12-26', '2026-12-25').loi || ''));
  }
}
kiem('v11.59 frontend: hop co TU NGAY + DEN NGAY + bang XEM TRUOC (#zlCnXem) + nut "Chup anh gui" KHOA toi khi co bang; doi ngay => tai lai; URL du-lieu co tuNgay & denNgay',
  /id="zlCnTu"/.test(fZ) && /id="zlCnDen"/.test(fZ) && /id="zlCnXem"/.test(fZ) && /id="zlCnGui" disabled>📸 Chụp ảnh gửi<\/button>/.test(fZ)
  && /\[oTu, oDen\]\.forEach\(o => o\.addEventListener\('change', \(\) => \{ capNhatExcel\(\); taiXem\(\); \}\)\);/.test(fZS)
  && /'\/congno\/du-lieu\?tuNgay=' \+ encodeURIComponent\(ky\.tu\) \+ '&denNgay=' \+ encodeURIComponent\(ky\.den\)/.test(fZS)
  && /oXem\.innerHTML = htmlCongNoKhach\(d\);/.test(fZS) && /d = null; bGui\.disabled = true;/.test(fZS));
{
  const a = fZS.indexOf('bGui.onclick = async () => {');
  const than = a > 0 ? fZS.slice(a, fZS.indexOf('\n    };', a)) : '';
  kiem('v11.59 frontend: GUI dung so lieu DANG XEM (trong onclick khong apiGet lai), chan khi chua co bang / da doi hoi thoai; toast noi du cuoi ky',
    a > 0 && !/apiGet\(/.test(than) && /if \(!d\) \{ toast\(/.test(than) && /if \(ht !== hThread\)/.test(than) && /fmtTien\(d\.duCuoiKy\)/.test(than) && /await guiAnhTuHtml\(htmlCongNoKhach\(d\), tenFile, oChu\.value\.trim\(\)\)/.test(than));
}
kiem('v11.59 frontend: loi nhan mac dinh theo ky (du dau ky / du cuoi ky) hoac den ngay (con no); Excel van chi "den ngay" va noi ro; khong con o zlCnNgay cu',
  /dư đầu kỳ \$\{fmtTien\(d\.duDauKy\)\} đ, dư cuối kỳ \$\{fmtTien\(d\.duCuoiKy\)\} đ/.test(fZ) && /không theo kỳ/.test(fZ) && /congno\/excel\?denNgay=/.test(fZS) && !/id="zlCnNgay"/.test(fZS));

kiem('frontend: cuoc goi ve bong bong "goi" (xam, nghieng), tin cu "sendBubbleMessage" doi luc ve; tin cuoi o danh sach cung doi', /const laGoi = \/call\/i\.test\(loai\) \|\| laChuCuocGoi\(t\.NoiDung\);/.test(fZ) && /\.zl-b\.goi\{/.test(fZ) && /chuTinCuoi\(h\.TinCuoi\)/.test(fZ));
/* ---- v10.41: canh don dat → SSE 'don-dat-doi' (Nguyen 30/11: "luon luon dong bo don dat") ---- */
let CD = null;
try { CD = require('./canhDonDat'); kiem('require duoc utils/canhDonDat.js', true); }
catch (e) { kiem('require duoc utils/canhDonDat.js', false, e.message); }
if (CD) {
  kiem('nhip 5 giay, co batDau/dung', CD.NHIP_MS === 5000 && typeof CD.batDau === 'function' && typeof CD.dung === 'function');
  /* HANH VI: pool gia — dau vet ghep COUNT|SUM|MAX|CHECKSUM, WHERE dung tap don cho cua /donchoxuat. */
  const cauDaChay = [];
  const poolGia = { request: () => ({ query: async (q) => { cauDaChay.push(q); return /COL_LENGTH/.test(q) ? { recordset: [{ p: 4 }] } : { recordset: [{ n: 3, s: '600', mx: 300, ck: -12345 }] }; } }) };
  let dv = null, loiDv = null;
  choKiem('canhDonDat.dauVet (pool gia)', CD.__kiem.dauVet(poolGia).then(v => { dv = v; }).catch(e => { loiDv = e.message; })).finally(() => {
    kiem('🔴 dauVet = "n|s|mx|ck" (BIGINT ve la CHUOI, ghep chuoi khong Number)', dv === '3|600|300|-12345', loiDv || dv);
    const sqlDau = cauDaChay.find(q => /CHECKSUM_AGG/.test(q)) || '';
    kiem('🔴 WHERE = DUNG tap don cho cua /donchoxuat (Cho xac nhan / Cho xu ly + PhieuBHID IS NULL khi co cot)', /TrangThai IN \(N'Chờ xác nhận', N'Chờ xử lý'\) AND PhieuBHID IS NULL/.test(sqlDau));
    kiem('dau vet gom COUNT + SUM(DonID) + MAX + CHECKSUM_AGG(CHECKSUM(... MaHangID, MauSacID, SoLuongDat ...)) — CHECKSUM_AGG mot minh co the trung', /COUNT\(\*\)/.test(sqlDau) && /SUM\(CAST\(DonID AS BIGINT\)\)/.test(sqlDau) && /CHECKSUM\(DonID, TrangThai, MaHangID, MauSacID, SoLuongDat, DonVi, TenKhach\)/.test(sqlDau));
  });
  /* HANH VI: khong ai online → motNhip KHONG dong vao CSDL (neu sai, getPool() treo → canh gac 20s bao SAI). */
  const bus = require('./chatBus');
  kiem('bo kiem chay rieng: khong ai online (tien de cho kiem duoi)', bus.danhSachOnline().length === 0);
  let xongNhip = false;
  choKiem('canhDonDat.motNhip (khong ai online)', CD.__kiem.motNhip().then(() => { xongNhip = true; }).catch(() => {}))
    .finally(() => kiem('🔴 khong ai online => motNhip thoat ngay, KHONG getPool()', xongNhip && CD.__kiem.dauCuHienTai() === null));
  const uCD = boCommentJs(doc('backend', 'utils', 'canhDonDat.js'));
  kiem('doi dau vet => guiToi(danhSachOnline, "don-dat-doi"); lan dau chi lay moc, khong bao', /if \(dauCu !== null && moi !== dauCu\)/.test(uCD) && /bus\.guiToi\(bus\.danhSachOnline\(\), 'don-dat-doi'/.test(uCD));
  kiem('loi CSDL chi ghi log thua, khong nem ra ngoai; setInterval unref', /loiLienTiep % 60 === 0/.test(uCD) && /hen\.unref\(\)/.test(uCD));
  kiem('khoi dong tu routes/zalocanhan.js (khong sua server.js), cho 8s, co try/catch', /require\('\.\.\/utils\/canhDonDat'\)/.test(rZS) && /canh\.batDau\(\)/.test(rZS) && /8000\)/.test(rZS));
}

console.log('\n=== 4. migration_v914.sql ===');
for (const b of ['UserZaloSessions', 'UserZaloThreads', 'UserZaloMessages', 'KhachHangZalo']) {
  kiem('tao bang ' + b + ' co gac IF OBJECT_ID', new RegExp("IF OBJECT_ID\\('dbo\\." + b + "', 'U'\\) IS NULL").test(mig));
}
kiem('ChucNang KHOHANG/zalo (MERGE, chay lai an toan)', /MERGE ChucNang AS t/.test(mig) && /\('KHOHANG', 'zalo'/.test(mig));
kiem('🔴 UNIQUE loc (UserID, MsgID) WHERE MsgID IS NOT NULL — chong trung tin', /CREATE UNIQUE INDEX UX_UserZaloMessages_Msg ON dbo\.UserZaloMessages\(UserID, MsgID\) WHERE MsgID IS NOT NULL/.test(mig));
kiem('🔴 KHONG khoa ngoai toi Users (cung ly do v913: cascade PushSubscription chan xoa tai khoan)', !/REFERENCES dbo\.Users/.test(mig) && !/REFERENCES Users\(/.test(mig));
kiem('KhachHangZalo co FK toi KhachHang ON DELETE CASCADE', /REFERENCES dbo\.KhachHang\(KhachHangID\) ON DELETE CASCADE/.test(mig));
kiem('TinCuoiLuc / ThoiGianZalo la BIGINT (ms epoch), KHONG DATETIME2 (bay +7 gio)', /TinCuoiLuc\s+BIGINT/.test(mig) && /ThoiGianZalo\s+BIGINT/.test(mig));
kiem('ghi chu ro cach cai: npm install zca-js + ZALO_SESSION_KEY', /npm install zca-js/.test(mig) && /ZALO_SESSION_KEY=/.test(mig));
const mig915 = doc('database', 'migration_v915.sql');
kiem('v10.37 migration_v915: them CliMsgID + DaXoa co gac COL_LENGTH, chan neu chua co v914',
  /IF COL_LENGTH\('dbo\.UserZaloMessages', 'CliMsgID'\) IS NULL/.test(mig915) && /ADD DaXoa BIT NOT NULL/.test(mig915) && /RAISERROR/.test(mig915));
const mig917 = doc('database', 'migration_v917.sql');
kiem('🔴 v10.44 migration_v917: UserZaloThreads + TenZalo / LaBanBe / PhanLoai / NhanAnh (DEFAULT 1), gac COL_LENGTH, chan neu chua co v914',
  ['TenZalo', 'LaBanBe', 'PhanLoai', 'NhanAnh'].every(c => new RegExp("IF COL_LENGTH\\('dbo\\.UserZaloThreads', '" + c + "'\\) IS NULL").test(mig917)) && /ADD NhanAnh BIT NOT NULL CONSTRAINT DF_UZT_NhanAnh DEFAULT 1/.test(mig917) && /RAISERROR/.test(mig917));
kiem('migration_v917 don tin "chat.undo" luu nham (DaXoa = 1), chi khi da co cot DaXoa', /UPDATE dbo\.UserZaloMessages SET DaXoa = 1 WHERE LoaiTin = 'chat\.undo'/.test(mig917) && /IF COL_LENGTH\('dbo\.UserZaloMessages', 'DaXoa'\) IS NOT NULL/.test(mig917));

console.log('\n=== 5. frontend ===');
kiem('module.zalo.js khai window.ModuleZalo co render', /window\.ModuleZalo = \(function/.test(fZ) && /return \{ render/.test(fZ));
kiem('🔴 nghe SSE qua ChatNoiBo.nghe — KHONG mo EventSource thu hai, KHONG socket.io', /ChatNoiBo\.nghe\('zalo-tin-moi'/.test(fZS) && !/new EventSource/.test(fZS) && !/socket\.io|io\(/.test(fZS));
kiem('🔴 len don = POST /api/khohang/orders voi nguonDat Zalo (route cu, mot luong)', /apiPost\('\/api\/khohang\/orders', \{/.test(fZS) && /nguonDat: 'Zalo'/.test(fZS));
kiem('🔴 KHONG tu ghi phieu ban hang (khong POST /api/banhang/phieu) — di qua moPhieuTuDon', !/apiPost\('\/api\/banhang\/phieu/.test(fZS) && /mk\.moPhieuTuDon\(kh/.test(fZS));
kiem('🔴 anh/tep tu Zalo di qua /anh?u= cua may chu (khong nhung thang link CDN)', /API \+ '\/anh\?u=' \+ encodeURIComponent\(u\)/.test(fZS) && !/https:\/\/[a-z0-9.-]*zdn\.vn/.test(fZS));
kiem('tieu de boc trong .toolbar, KHONG tu viet position:sticky', /class="toolbar zl-toolbar"/.test(fZ) && !/position:\s*sticky/.test(fZS));
kiem('tra the kho: goi y theo ma/ten + kha dung TUNG MAU = TonCai − DangGiu (don vi chinh, khong quy doi)', /function khaDungCua\(c\) \{ return \(Number\(c\.TonCai\) \|\| 0\) - \(Number\(c\.DangGiu\) \|\| 0\); \}/.test(fZ));
/* v11.53 (Nguyen 24/12: "nhan tin xac nhan bo di ko can, chi gui anh phieu ban hang khi lap phieu"): phep kiem v10.36 o day
   DAO NGUOC (CLAUDE.md §5) — khong con hop soan chu sau len don / sau lap phieu; lap phieu xong goi thang guiAnhPhieu. */
kiem('v11.53: man Zalo KHONG con goi route tom tat don, KHONG con ham soan chu, KHONG con o tich kem anh (ma JS, da bo comment)', !/\/dondat\/tomtat\?ids=/.test(fZS) && !/function soanVaGui\(/.test(fZS) && !/zlKemAnh/.test(fZS) && !/zlSoanGui/.test(fZS));
kiem('v11.53: guiDonDat ket thuc ngay sau taiDonCho/vePhai — khong soan tin (khong con chuoi "Em da len don dat so")', !/Em đã lên đơn đặt số/.test(fZS) && !/Báo khách chốt đơn đặt/.test(fZS));
kiem('v11.53: callback moPhieuTuDon goi THANG guiAnhPhieu(kq.phieuBHID) (co .catch, khong await trong callback dong bo), chan khi da doi hoi thoai / thieu ma phieu', /guiAnhPhieu\(kq\.phieuBHID\)\.catch\(/.test(fZS) && /if \(!hThread \|\| ht !== hThread\) \{ toast\(/.test(fZS) && /if \(!kq \|\| !kq\.phieuBHID\) \{ toast\(/.test(fZS) && !/Em đã lập phiếu bán hàng số/.test(fZS));
kiem('v11.53: nut doi ten "Len phieu ban hang" (khong con ">✅ Ket thuc don dat")', /id="zlKetThuc"[^>]*>🧾 Lên phiếu bán hàng<\/button>/.test(fZ) && !/>✅ Kết thúc đơn đặt/.test(fZ) && /ketThucDon\(\)\.catch/.test(fZS));
kiem('v11.53: route /dondat/tomtat van con o may chu (trinh duyet con cache module.zalo.js cu van chay duoc — §0.1-4)', /router\.get\('\/dondat\/tomtat', BAO_VE/.test(rZ));
kiem('#MaHang trong tin bam duoc (chi khi ma co that trong the kho)', /hang\.maSet\.has\(ma\.toUpperCase\(\)\)/.test(fZS));
kiem('ngay cua DATETIME2 cat chuoi, KHONG qua Date() (bay +7)', /function ngayChuoi/.test(fZS) && !/Date\.parse\(d\.ThoiGian/.test(fZS));
kiem('QR: tu doi ma khi het han, co nut Huy, canh bao khoa tai khoan + khong mo Zalo Web', /het-han/.test(fZS) && /zlQRHuy/.test(fZS) && /không mở Zalo Web/.test(fZ));
kiem('chat.js co ChatNoiBo.nghe() + gan cho ca nguoi dang ky TRUOC khi mo duong', /nghe,/.test(fChat) && /nguoiNgheNgoai\.forEach\(n => es\.addEventListener/.test(fChat));
kiem('module.khohang.js: tab zalo + uy quyen ModuleZalo + export moPhieuTuDon/moXemPhieuBanHang/htmlPhieuBanHangDayDu', /key: 'zalo'/.test(fKho) && /window\.ModuleZalo\.render\(container, user, activeTab\)/.test(fKho) && /moPhieuTuDon, moXemPhieuBanHang, htmlPhieuBanHangDayDu/.test(fKho)
  && /quyenSuaPhieuBanHang, moSuaPhieuBanHang \}/.test(fKho));   // v10.96: them 2 ham cho nut Sua phieu o so cong no
/* #MaDon = SO PHIEU BH (Nguyen 27/11). Anh phieu dung tu DUNG HTML ban in — khong co ban HTML thu hai. */
kiem('🔴 #SoPhieu (PX/PBH + so) bam duoc -> tra /phieubh/tim -> xem / gui anh', /\(\?:PX\|PBH\)\\d\{3,\}/.test(fZ) && /function moPhieuTheoSo/.test(fZS) && /\/phieubh\/tim\?so=/.test(fZS));
kiem('🔴 anh phieu dung tu htmlPhieuBanHangDayDu cua module.khohang — KHONG co HTML phieu thu hai trong module.zalo', /mk\.htmlPhieuBanHangDayDu\(h, ct\)/.test(fZS) && !/PHIẾU XUẤT KHO/.test(fZ));
/* v11.63: bo nap html2canvas chuyen sang common.js (dung chung voi Tem nhan in truc tiep) — module.zalo chi uy quyen. Phep kiem doi theo (§5). */
kiem('html2canvas nap luoi tu cdnjs o common.js (napHtml2Canvas), module.zalo uy quyen, khong unpkg/jsdelivr', /cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1/.test(fCom) && !/unpkg|jsdelivr/.test(fZ) && /window\.napHtml2Canvas\(\)/.test(fZ) && !/html2canvas\.min\.js/.test(fZ));
kiem('module.khohang.js: ban in goi htmlPhieuBanHang (mot HTML cho ca in lan anh)', /function htmlPhieuBanHang\(h, ct\)/.test(fKhoS) && /htmlPhieuBanHang\(h, ct\), \{ extraStyle: STYLE_IN_PHIEU_BH, logo: true \}/.test(fKhoS));
kiem('routes: /phieubh/tim them quyen chuc nang banhang + kiem dang so phieu', /router\.get\('\/phieubh\/tim', BAO_VE, requireChucNang\('KHOHANG', 'banhang'\)/.test(rZS) && /\^\(PX\|PBH\)\\d\{3,\}\$/.test(rZ));
/* ---- v10.37 frontend ---- */
kiem('🔴 bong bong #zlNut: chi dung khi #navMenu co link KHOHANG/zalo (quyen that), bam = bam ho link menu (app.js khong nghe hashchange)',
  /function linkTabZalo\(\) \{ return document\.querySelector\('#navMenu a\.nav-fn\[data-code="KHOHANG"\]\[data-tab="zalo"\]'\)/.test(fZS) && /if \(a\) a\.click\(\); else toast/.test(fZS) && /new MutationObserver/.test(fZS));
kiem('bong bong: badge chua doc tu /chuadoc, cong khi tin den (khong o dung cuoc chat), tru khi mo hoi thoai', /API \+ '\/chuadoc'/.test(fZS) && /tongChuaDoc \+= Number\(d\.them\)/.test(fZS) && /tongChuaDoc = Math\.max\(0, tongChuaDoc - Number\(h\.ChuaDoc\)\)/.test(fZS));
kiem('🔴 duong dan sau #KHOHANG/zalo/<thread> doc NGAY LUC NAP SCRIPT (app.js replaceState truoc render)', /let moSauKhiVao = \(function \(\) \{ const m = \(location\.hash \|\| ''\)\.match\(\/\^#KHOHANG\\\/zalo\\\/\(\[\^\/\]\+\)\//.test(fZS));
kiem('thong bao Windows khi khong nhin vao dung cuoc chat; bam = mo dung hoi thoai', /function thongBaoWindows/.test(fZS) && /new Notification\('Zalo: ' \+ ten/.test(fZS) && /n\.onclick = \(\) => \{/.test(fZS));
kiem('thu hoi / xoa: menu ⋮ tren tin, hoi lai, goi /tin/:id/thuhoi va /tin/:id/xoa; nghe zalo-xoa', /function moMenuTin/.test(fZS) && /\/thuhoi'/.test(fZS) && /\/xoa'/.test(fZS) && /confirm\(/.test(fZS) && /nghe\('zalo-xoa'/.test(fZS));
kiem('goi y ma hang: moi dong kem TUNG MAU + kha dung (Nguyen 27/11)', /zl-gy-mau/.test(fZS) && /mauCua\(h\.MaHangID\)\.map\(c => \{ const k = khaDungCua\(c\)/.test(fZS));
kiem('hop Dong bo: TU DIEN THOAI (/dongbo-dienthoai, chon so ngay, tien do) + TU MAY CHU (/dongbo)', /function moHopDongBo/.test(fZS) && /API \+ '\/dongbo-dienthoai'/.test(fZS) && /API \+ '\/dongbo'/.test(fZS) && /zlDbNgay/.test(fZS) && /QLNoiBo \(máy chủ\)/.test(fZ));
kiem('nghe zalo-dong-bo: dang mo hop thi ve tien do, khong thi toast + tai lai', /nghe\('zalo-dong-bo'/.test(fZS) && /function veTienDoDongBo/.test(fZS) && /function taiLaiSauDongBo/.test(fZS));
kiem('🔴 dau ⋮ thu hoi MAU DO, nam trong .gio (canh gio cua tin) — Nguyen 27/11', /\.zl-b \.zl-menu\{[^}]*color:#d93025/.test(fZ) && /<div class="gio">\$\{esc\(gioTin\(t\.ThoiGianZalo\)\)\}<span class="zl-menu"/.test(fZ));
/* ---- v10.39 frontend ---- */
kiem('🔴 gan khach: danh sach + tao moi qua /api/zalocanhan/khachhang (quyen KHOHANG), KHONG goi /api/danhmuc/khachhang, loi KHONG nuot',
  /apiGet\(API \+ '\/khachhang'\)/.test(fZS) && /apiPost\(API \+ '\/khachhang'/.test(fZS) && !/apiGet\('\/api\/danhmuc\/khachhang'\)/.test(fZS) && /loiDs = e\.message/.test(fZS));
kiem('tao khach: co quyen DANHMUC => form day du cua Danh muc; khong thi form gon (taoKhachNhanh); khong co quyen Them => noi ly do', /function taoKhachNhanh/.test(fZS) && /moFormKhachHang/.test(fZS) && /cần quyền Thêm ở Thẻ kho hàng hóa/.test(fZ));
kiem('nghe zalo-dinh-kem => doi link anh trong tin dang hien', /nghe\('zalo-dinh-kem'/.test(fZS) && /t\.DinhKemUrl = d\.url \|\| t\.DinhKemUrl/.test(fZS));
kiem('🔴 sauKhiLuuPhieu khai O DAU file (truoc cho dung — tranh TDZ)', fKhoS.indexOf('let sauKhiLuuPhieu') > 0 && fKhoS.indexOf('let sauKhiLuuPhieu') < fKhoS.indexOf('typeof sauKhiLuuPhieu'));
kiem('luu phieu tu Zalo: KHONG nhay tab, KHONG in; duong cu giu nguyen', /if \(typeof sauKhiLuuPhieu === 'function'\)/.test(fKhoS) && /printPhieuBanHang\(d\.header, d\.chiTiet\)/.test(fKhoS));
kiem('khohang.js POST /orders: nguonDat DANH SACH TRANG (chi Zalo) + do cot + tra donIDs', /=== 'Zalo' \? 'Zalo' : null/.test(rKhoS) && /COL_LENGTH\('DonKhachDatHang','NguonDat'\)/.test(rKhoS) && /res\.json\(\{ success: true, donIDs \}\)/.test(rKhoS));
/* ---- v10.40 frontend: nhom gan duoc khach ---- */
/* So tren fZ THO (khong bo comment): module.zalo.js long template literal nhieu tang, bo-comment co the lech trang thai —
   dieu kien duoi khong can bo comment van dung. */
kiem('🔴 ganKhach KHONG con chan nhom; link "gan khach" hien o dau cuoc chat + cot phai cho CA nhom',
  !/if \(!ht \|\| ht\.LaNhom\) return;/.test(fZ) && /async function ganKhach\(\) \{[\s\S]{0,300}?if \(!ht\) return;/.test(fZ)
  && /· <a href="#" id="zlGanKhach"/.test(fZ) && !/ht\.LaNhom \? '' : ` · <a href="#" id="zlGanKhach"/.test(fZ)
  && /\$\{ht \? `<a href="#" id="zlPhaiGan"/.test(fZ) && !/ht && !ht\.LaNhom \? `<a href="#" id="zlPhaiGan"/.test(fZ));
kiem('hop gan cho nhom: noi ro "nhom = dung mot khach"; goi y "thanh vien nhom" hien noi bat', /Nhóm gắn với <b>đúng một<\/b> khách hàng/.test(fZ) && /k\.KhopSDT \|\| k\.QuaThanhVien \? '' : 'secondary'/.test(fZ));
kiem('gui chot don / anh phieu van qua guiTin + guiTepLenHoiThoai co laNhom (nhom gui dung ThreadType.Group) — v10.44 gom mot duong gui tep', /laNhom: !!ht\.LaNhom/.test(fZ) && /fd\.append\('laNhom', hThread\.LaNhom \? '1' : ''\)/.test(fZ) && (fZ.match(/guiTepLenHoiThoai\(/g) || []).length >= 3);
/* ---- v10.41 frontend: dong bo don dat + gio theo hoi thoai + o tim ghim dau danh sach ---- */
kiem('🔴 nghe SSE don-dat-doi + visibilitychange => taiLaiDonDat (tai lai the kho + don cho roi ve cot phai, gop 400ms)',
  /nghe\('don-dat-doi', \(\) => taiLaiDonDat\(\)\)/.test(fZ) && /visibilitychange/.test(fZ) && /Promise\.all\(\[taiHang\(true\)\.catch\(\(\) => \{\}\), taiDonCho\(\)\.catch\(\(\) => \{\}\)\]\)\.then\(vePhai\)/.test(fZ));
kiem('dang go o cot phai thi KHONG ve lai (doi 3s thu lai) — khong xoa mat so dang nhap', /phai\.contains\(a\) && \/\^\(INPUT\|SELECT\|TEXTAREA\)\$\/\.test\(a\.tagName\)/.test(fZ));
kiem('🔴 gio "Don dat dang gom" theo TUNG hoi thoai (gioTheoThread, doiGio truoc khi doi ht)', /const gioTheoThread = new Map\(\)/.test(fZ) && /function doiGio\(tidMoi\)/.test(fZ) && /doiGio\(tid\);\s*\n\s*ht = h;/.test(fZ));
kiem('🔴 o tim #zlTim nam trong .zl-trai (dau cot danh sach, flex:none), KHONG con o toolbar, khong sticky',
  /<div class="zl-cot zl-trai">\s*\n\s*<div class="zl-timds"><input type="text" id="zlTim"/.test(fZ) && /\.zl-timds\{flex:none;/.test(fZ)
  && !/<input type="text" id="zlTim" placeholder="Tìm hội thoại \/ khách…" style="max-width:220px;">/.test(fZ));
kiem('tim: khop TEN / KHACH / TEN ZALO xep truoc (startsWith < includes < tin cuoi), khong tim thi giu thu tu tin moi nhat', /if \(ten\.startsWith\(q\) \|\| kh\.startsWith\(q\) \|\| tz\.startsWith\(q\)\) return 1;/.test(fZ) && /if \(chuanTen\(h\.TinCuoi\)\.includes\(q\)\) return 3;/.test(fZ) && /if \(!q\) return 0;/.test(fZ));

/* ---- v10.44 frontend ---- */
kiem('🔴 tab Ưu tiên / Khác: #zlTabs data-tab uutien|khac trong .zl-timds; phanLoaiCua: PhanLoai tay > nhom > LaBanBe (NULL = Ưu tiên, khong giau ai); dang tim thi tim ca hai',
  /<div class="zl-tabs" id="zlTabs"><button type="button" data-tab="uutien" class="chon">Ưu tiên<\/button><button type="button" data-tab="khac">Khác<\/button><\/div>/.test(fZ)
  && /function phanLoaiCua\(h\) \{\s*\n\s*if \(h\.PhanLoai === 'uutien' \|\| h\.PhanLoai === 'khac'\) return h\.PhanLoai;\s*\n\s*if \(h\.LaNhom\) return 'uutien';/.test(fZ)
  && /filter\(x => q \? x\.r > 0 : phanLoaiCua\(x\.h\) === tabDs\)/.test(fZ) && /localStorage\.getItem\('zlTabDs'\)/.test(fZ) && /try \{ localStorage\.setItem\('zlTabDs', tabDs\); \} catch/.test(fZ));
kiem('dau cuoc chat: ten Zalo goc hien nho khi khac biet danh; link chuyen Ưu tiên/Khác (PUT …/phanloai); nhom co 🖼️/🚫 nhan anh (PUT …/nhananh, hoi lai khi tat); ve lai KHONG mat chu dang go',
  /id="zlPhanLoai"/.test(fZ) && /\/phanloai', \{ phanLoai: moi \}/.test(fZ) && /id="zlNhanAnh"/.test(fZ) && /\/nhananh', \{ nhanAnh: !dangNhan \}/.test(fZ) && /if \(dangNhan && !confirm\(/.test(fZ) && /function veLaiGiuaGiuChu\(\)/.test(fZ) && /Zalo: \$\{esc\(ht\.TenZalo\)\}/.test(fZ));
/* HANH VI: lienKetHoa chay that trong vm (cat ham tu nguon, khong chep lai) */
(function () {
  const dau = fZ.indexOf('function lienKetHoa(s) {');
  const reUrl = (fZ.match(/const RE_URL = .*;/) || [''])[0], reAn = (fZ.match(/const LA_URL_AN_TOAN = .*;/) || [''])[0];
  let ham = '';
  if (dau > 0) {
    let i = fZ.indexOf('{', dau), sau = 0;
    for (; i < fZ.length; i++) { if (fZ[i] === '{') sau++; else if (fZ[i] === '}') { sau--; if (sau === 0) { ham = fZ.slice(dau, i + 1); break; } } }
  }
  let L = null, loiL = null;
  try {
    const sb = { ra: null };
    vm.runInNewContext(reUrl + '\n' + reAn + '\n' + ham + '\nra = lienKetHoa;', sb);
    L = sb.ra;
  } catch (e) { loiL = e.message; }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  kiem('cat duoc ham lienKetHoa + RE_URL + LA_URL_AN_TOAN tu module.zalo.js va chay duoc', typeof L === 'function', loiL);
  if (typeof L === 'function') {
    const a = L(esc('xem https://www.facebook.com/share/p/abc?x=1&y=2 nhé'));
    kiem('🔴 URL trong chu => <a class="url" target=_blank rel="noopener noreferrer">, & giu dang &amp; trong href (trinh duyet tu giai ma)', a === 'xem <a class="url" href="https://www.facebook.com/share/p/abc?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">https://www.facebook.com/share/p/abc?x=1&amp;y=2</a> nhé', a);
    const b = L(esc('link: https://shopee.vn/a-b_c.'));
    kiem('dau cau cuoi (.,;:!?) KHONG an vao link', b === 'link: <a class="url" href="https://shopee.vn/a-b_c" target="_blank" rel="noopener noreferrer">https://shopee.vn/a-b_c</a>.', b);
    const c = L('<a class="zl-phieu" data-so="PX26001">#PX26001</a> https://x.vn/1');
    kiem('phan da la <a> giu nguyen (khong link long link), phan con lai van link', c === '<a class="zl-phieu" data-so="PX26001">#PX26001</a> <a class="url" href="https://x.vn/1" target="_blank" rel="noopener noreferrer">https://x.vn/1</a>', c);
    kiem('chi http(s): javascript:, ftp:, www. khong link (va KHONG dung lookbehind — Safari cu sap ca file)', L(esc('javascript:alert(1) ftp://a.b www.abc.vn')) === esc('javascript:alert(1) ftp://a.b www.abc.vn') && !/\(\?<[!=]/.test(fZ.slice(fZ.indexOf('const RE_URL'), fZ.indexOf('const RE_URL') + 200)));
    kiem('chu da escape chua the <script> van chi la chu', L(esc('https://x.vn/<script>')) .indexOf('<script') < 0);
  }
})();
kiem('🔴 the link (DinhKemUrl http(s), loai khong phai anh/tep/sticker/call) ve thanh the bam duoc; anh xem truoc CHI khi host Zalo (proxy tu choi host khac)',
  /function laTheLink\(t, loai\)/.test(fZ) && /function theLinkHtml\(t\)/.test(fZ) && /<a class="lk" href="\$\{esc\(href\)\}" target="_blank" rel="noopener noreferrer"/.test(fZ) && /t\.DinhKemThumb && laHostZalo\(t\.DinhKemThumb\) \? anhZalo\(t\.DinhKemThumb\) : ''/.test(fZ) && /else if \(laTheLink\(t, loai\)\) \{/.test(fZ));
kiem('tin "chat.undo" luu nham truoc v10.44 KHONG ve; nhom tat nhan anh: anh chua tai ve => dong bam-moi-xem (khong tai qua proxy)', /if \(\/\^chat\\\.undo\$\/i\.test\(loai\)\) return '';/.test(fZ) && /if \(khongNhanAnh && !toi && chuaTaiVe\(t\.DinhKemUrl\)\)/.test(fZ) && /nhóm tắt nhận ảnh — bấm để xem/.test(fZ));
kiem('🔴 gui tep: MOT duong guiTepLenHoiThoai (📎, anh phieu BH, anh phieu nhap lai) — thay/chen tin tra ve, KHONG co tin thi tai lai 40 tin cuoi; loi noi ro; tep sai loai chan truoc',
  /async function guiTepLenHoiThoai\(f, chuKem\)/.test(fZ) && /if \(i >= 0\) tin\[i\] = kq\.data; else tin\.push\(kq\.data\);/.test(fZ) && /\/tin\?soLuong=40'\);\s*\n\s*if \(ht === hThread\) \{ tin = r\.data \|\| \[\]; conCu = !!r\.conNua; veTin\(true\); \}/.test(fZ)
  && /throw new Error\('Không gửi được tệp: ' \+ e\.message\)/.test(fZ) && /async function guiAnhTuHtml\(than, tenFile, chuKem\)/.test(fZ) && /guiAnhTuHtml\(than, 'PhieuBanHang_'/.test(fZ));
kiem('🔴 ↩️ Nhap lai hang: nut o cot phai (khi da gan khach), khoa + noi ly do neu thieu quyen nhaplai (KHONG giau); goi ModuleNhapLai.moPhieuNhapLaiTuZalo(kh, cb); cb doc /api/nhaplai/phieu/:id -> htmlPhieuNhapLaiDayDu -> guiAnhTuHtml -> tinh lai cong no',
  /function permNhapLai\(\)/.test(fZ) && /effectivePerm\(currentUser, 'KHOHANG', 'nhaplai'/.test(fZ) && /id="zlNhapLai"[^>]*\$\{pNL\.canCreate \? '' : 'disabled'\}/.test(fZ) && /chưa có quyền Thêm ở chức năng Nhập lại/.test(fZ)
  && /mn\.moPhieuNhapLaiTuZalo\(kh, async \(kq\) => \{/.test(fZ) && /apiGet\('\/api\/nhaplai\/phieu\/' \+ id\)/.test(fZ) && /mn\.htmlPhieuNhapLaiDayDu\(h, ct\)/.test(fZ) && /guiAnhTuHtml\(than, 'PhieuNhapLai_'/.test(fZ) && /congNoTheoThread\.delete\(hThread\.ThreadID\);\s*\n\s*taiCongNo\(true\);/.test(fZ));
kiem('KHONG co HTML phieu nhap lai thu hai trong module.zalo.js (than phieu lay tu module.nhaplai)', !/PHIẾU NHẬP LẠI HÀNG/.test(fZ));
const fNL = doc('frontend', 'js', 'module.nhaplai.js');   // so tren ban THO (template literal long nhau — khong bo comment)
kiem('🔴 module.nhaplai.js: openForm(suaId, tuyChon) — khachMacDinh chon san + nap phieu xuat; sauKhiLuu thay cho xemPhieu (taiBang van chay); export moPhieuNhapLaiTuZalo + htmlPhieuNhapLaiDayDu; ban in dung CUNG than',
  /async function openForm\(suaId, tuyChon\)/.test(fNL) && /else if \(tc\.khachMacDinh\) \{/.test(fNL) && /await \$\('nlfKhach'\)\.onchange\(\); \}\s*\n\s*catch/.test(fNL)
  && /if \(typeof tc\.sauKhiLuu === 'function'\) \{/.test(fNL) && /tc\.sauKhiLuu\(kq\.data\)/.test(fNL) && /window\.ModuleNhapLai = \{ render, xemPhieu, moPhieuNhapLaiTuZalo, htmlPhieuNhapLaiDayDu \};/.test(fNL)
  && /printHtml\(tieuDe, htmlPhieuNhapLaiDayDu\(h, ct\)\.than\)/.test(fNL) && /return openForm\(null, \{ khachMacDinh: tenKhach, sauKhiLuu \}\)/.test(fNL));
kiem('module.nhaplai.js: khach mac dinh khong co phieu ban => noi ro, form van mo (khong dong im lang)', /chưa có phiếu bán hàng nào còn hiệu lực — không có gì để nhập lại/.test(fNL));
kiem('danh ba: hien ten Zalo goc khi khac biet danh, /hoithoai/moi nhan tenZalo; hop Dong bo co nut dong bo ten -> POST /dongbo-ten', /data-tenzalo=/.test(fZ) && /tenZalo: el\.dataset\.tenzalo \|\| null/.test(fZ) && /id="zlDbTen"/.test(fZ) && /API \+ '\/dongbo-ten'/.test(fZ));

/* ---- v10.45: ĐỒNG BỘ TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI (Nguyen 1/12) ---- */
if (Zc) {
  const K = Zc.__kiem;
  kiem('v10.45 export coCotV919 / dongBoTrangThaiZalo', typeof Zc.coCotV919 === 'function' && typeof Zc.dongBoTrangThaiZalo === 'function');
  /* HANH VI: docMotMuc dung CHINH currentTime/systemTime cua Zalo de biet con tat hay het han — KHONG doan don vi. */
  kiem('🔴 tat thong bao CON HAN (giay): tra {id, den = ms epoch}', (() => { const m = K.docMotMuc({ id: '9', startTime: 1000, duration: 600, currentTime: 1200 }); return m && m.id === '9' && m.den === 1600000; })());
  kiem('🔴 tat thong bao HET HAN => null (khong danh dau tat nua)', K.docMotMuc({ id: '9', startTime: 1000, duration: 100, currentTime: 2000 }) === null);
  kiem('duration <= 0 / thieu => tat VINH VIEN (den = null), khong tinh het han', (() => { const a = K.docMotMuc({ id: '1', startTime: 5, duration: -1, currentTime: 99999 }), b = K.docMotMuc({ id: '2', startTime: 5, currentTime: 99999 }); return a && a.den === null && b && b.den === null; })());
  kiem('mili-giay giu nguyen, giay x1000 (msEpoch)', K.msEpoch(1796112199469) === 1796112199469 && K.msEpoch(1796112199) === 1796112199000 && K.msEpoch(0) === 0);
  kiem('docMotMuc thieu id => null (khong ghi dong rac)', K.docMotMuc({ duration: 10 }) === null && K.docMotMuc(null) === null);
  choKiem('dongBoTrangThaiZalo chua noi', Zc.dongBoTrangThaiZalo(12345)
    .then(r => kiem('dongBoTrangThaiZalo khi CHUA NOI => bo qua, KHONG nem, KHONG cham CSDL (treo = getPool, canh gac bat)', r && r.boQua === 'chưa nối', r),
          (e) => kiem('dongBoTrangThaiZalo khi chua noi khong duoc nem', false, e && e.message)));
}
kiem('🔴 MOT CHIEU: doc getMute / getPinConversations / getLabels / getArchivedChatList; TUYET DOI khong goi setMute / setPinnedConversations / updateLabels (ghi len tai khoan Zalo that)',
  /p\.api\.getMute\(\)/.test(uZS) && /p\.api\.getPinConversations\(\)/.test(uZS) && /p\.api\.getLabels\(\)/.test(uZS) && /p\.api\.getArchivedChatList\(\)/.test(uZS)
  && !/\.setMute\(/.test(uZS) && !/\.setPinnedConversations\(/.test(uZS) && !/\.updateLabels\(/.test(uZS));
kiem('moi muc MOT try/catch rieng (zca-js cu thieu ham / Zalo loi mot muc thi ba muc kia van dong bo); muc loi KHONG ghi de cot cu',
  (uZS.match(/typeof p\.api\.get\w+ !== 'function'\) throw new Error\('zca-js chưa có/g) || []).length >= 4 && /if \(!kq\.loi\.some\(x => x\.startsWith\('tắt thông báo'\)\)\)/.test(uZS) && /if \(!dat\.length\) break;/.test(uZS));
kiem('🔴 nhan "Phan loai": lat nguoc nhan -> hoi thoai, toi da 3 nhan, THEM TUNG CAI va chi nhan khi JSON <= 400 — KHONG cat chuoi JSON (cat giua object => JSON.parse o man NEM => mat sach nhan)',
  /for \(const tid of \(l && l\.conversations\) \|\| \[\]\)/.test(uZS) && /if \(ds\.length >= 3\) continue;/.test(uZS)
  && /if \(JSON\.stringify\(thu\)\.length <= 400\) nhan\.set\(k, thu\);/.test(uZS) && !/JSON\.stringify\(nhan\.get\(tid\)\)\.slice\(/.test(uZS));
kiem('🔴 ghim len DAU phai sap O MAN nua (ds bi sap lai theo ngay moi khi co tin moi / minh gui tin)', /\.sort\(\(a, b\) => \(a\.r - b\.r\) \|\| \(\(laGhim\(b\.h\) \? 1 : 0\) - \(laGhim\(a\.h\) \? 1 : 0\)\)\)/.test(fZ));
kiem('moi hoi thoai cua tab deu LUU TRU => van co link hien lai (khong ngo cut)', /soLuuTru \? 'Mọi hội thoại ở tab này đang <b>lưu trữ<\/b> trên Zalo\.'/.test(fZ) && (fZ.match(/ganLinkLuuTru\(\);/g) || []).length >= 2);
kiem('🔴 dong bo TU DONG (+20s / 6 gio) phai bao man hinh: SSE "zalo-hoithoai-doi" (zalo-trang-thai chi tai lai danh sach khi VUA NOI)', /'zalo-hoithoai-doi'/.test(uZS) && /nghe\('zalo-hoithoai-doi'/.test(fZ));
kiem('dinh ky 6 gio chay NOI TIEP (ten roi moi trang thai), khong ban song song vao Zalo', /dongBoBietDanh\(uid\)\.catch\(e => ghiLoi\(uid, 'biet-danh', e\)\)\s*\n\s*\.then\(\(\) => dongBoTrangThaiZalo\(uid\)/.test(uZS));
kiem('coV919 doc DOC LAP voi coV917 (v919 chi can v914); cau SELECT cuoi lo van chay khi chi co mot trong hai', /const coV919 = await coCotV919\(pool\);/.test(uZS) && /\$\{\(coV917 \|\| coV919\) \? `SELECT \$\{coV917 \? 'NhanAnh' : 'CAST\(1 AS BIT\) AS NhanAnh'\}/.test(uZS));
kiem('luu tru: CHI nhan dang da biet (chuoi / id / threadId / conversationId), dang la thi BO QUA + ghi mau (zca-js ghi "@TODO check type")', /it\.threadId != null \? it\.threadId : it\.conversationId/.test(uZS) && /'luu-tru-dang-la'/.test(uZS));
kiem('🔴 TatTBDen la BIGINT => route doi ve Number truoc khi tra (bay v9.46 "BIGINT ve la chuoi")', /if \(r\.TatTBDen != null\) r\.TatTBDen = Number\(r\.TatTBDen\)/.test(rZS));
kiem('🔴 hoi thoai dang TAT THONG BAO => KHONG day Web Push, van luu tin + van cong chua doc', /!t\.tuToi && !o\.cu && !dangTatTB && kq && kq\.khongOnline/.test(uZS) && /tatTB: dangTatTB/.test(uZS));
kiem('frontend: tat thong bao => khong bat thong bao Windows, van cong bong bong', /if \(!d\.tatTB\) thongBaoWindows\(d, t, dangMo\);/.test(fZ));
kiem('🔴 danh sach: ghim len DAU (ORDER BY DaGhim DESC o may chu), luu tru AN (co link hien lai), 🔕 va nhan mau hien ra',
  /ORDER BY \$\{coV919 \? 't\.DaGhim DESC, ' : ''\}t\.TinCuoiLuc DESC/.test(rZS) && /hienLuuTru \|\| !laLuuTru\(x\.h\)/.test(fZ) && /id="zlHienLuuTru"/.test(fZ) && /function tatTBHtml\(h\)/.test(fZ) && /class="zl-nhan"/.test(fZ));
kiem('mau nhan CHI nhan ma mau (#rgb) — khong nhet chuoi la vao style', /\/\^#\[0-9a-fA-F\]\{3,8\}\$\/\.test\(String\(n\.mau \|\| ''\)\)/.test(fZ));
kiem('route POST /dongbo-trangthai + nut "Dong bo ten + trang thai ngay" (gop vao /dongbo-ten)', /router\.post\('\/dongbo-trangthai', BAO_VE/.test(rZS) && /kq\.trangThai = await dongBoTrangThaiZalo\(uid\)/.test(uZS) && /Đồng bộ tên \+ trạng thái ngay/.test(fZ));
const mig919 = doc('database', 'migration_v919.sql');
kiem('🔴 migration_v919: 6 cot (TatThongBao, TatTBDen, DaGhim, NhanZalo, LuuTru, TrangThaiLuc) deu gac COL_LENGTH, chan neu chua co v914',
  ['TatThongBao', 'TatTBDen', 'DaGhim', 'NhanZalo', 'LuuTru', 'TrangThaiLuc'].every(c => new RegExp("IF COL_LENGTH\\('dbo\\.UserZaloThreads', '" + c + "'\\) IS NULL").test(mig919)) && /RAISERROR/.test(mig919));
kiem('migration_v919 ghi ro MOT CHIEU (khong ghi nguoc len Zalo)', /MỘT CHIỀU/.test(mig919));

/* ---- v10.46: anh phieu gui Zalo bi "loi cot" (Nguyen 2/12) ----
   Hop dung anh dat `table-layout:fixed` cho MOI bang (de ten hang dai xuong dong). Bang dau phieu
   dung `.phieu-form th { width:1% } + white-space:nowrap` — meo co-theo-chu CHI chay voi
   table-layout:auto; dinh fixed thi 1% la ~7px THAT va nhan bi cat con mot net.
   Kiem HANH VI: phai co luat tra rieng .phieu-form ve auto, VA phai huy luat @media 760px cua
   style.css (ho dung anh luon rong 794px, khong lien quan be rong cua so). */
kiem('🔴 anh phieu gui Zalo: bang dau phieu (.phieu-form) duoc tra ve table-layout:auto, khong dinh fixed cua bang chi tiet',
  /\.zl-anhphieu table\.phieu-form\{table-layout:auto;\}/.test(fZ) && /\.zl-anhphieu \.phieu-form th\{width:auto;white-space:nowrap;\}/.test(fZ));
kiem('anh phieu gui Zalo: huy @media 760px (display:block) trong hop dung anh — cua so hep khong duoc lam anh xep doc',
  /@media \(max-width:760px\)\{[\s\S]{0,400}?\.zl-anhphieu \.phieu-form th,\.zl-anhphieu \.phieu-form td\{display:table-cell/.test(fZ));
kiem('hop dung anh VAN giu table-layout:fixed cho bang chi tiet (ten hang dai phai xuong dong, khong keo gian bang)',
  /\.zl-anhphieu table\{[^}]*table-layout:fixed;/.test(fZ));

console.log('\n=== 6. index.html / m.html / server.js ===');
const layV = (html, f) => { const m = html.match(new RegExp('<script src="/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)"')); return m ? m[1] : null; };
for (const f of ['module.zalo.js', 'module.khohang.js', 'chat.js', 'module.nhaplai.js']) {
  const a = layV(idx, f), b = layV(mHtml, f);
  kiem('🔴 ' + f + ' co o CA index.html va m.html, CUNG ?v=', !!a && a === b, { index: a, m: b });
}
kiem('module.nhaplai.js dung TRUOC app.js (ModuleNhapLai la global, Zalo goi luc bam — thu tu voi module.zalo khong quan trong)', idx.indexOf('/js/module.nhaplai.js') < idx.indexOf('/js/app.js') && mHtml.indexOf('/js/module.nhaplai.js') < mHtml.indexOf('/js/app.js'));
kiem('🔴 module.zalo.js dung TRUOC app.js (ca hai file) — sau app.js la tai lai vo tan', idx.indexOf('/js/module.zalo.js') < idx.indexOf('/js/app.js') && mHtml.indexOf('/js/module.zalo.js') < mHtml.indexOf('/js/app.js'));
kiem('module.zalo.js dung SAU module.khohang.js (ModuleKhoHang phai co truoc)', idx.indexOf('/js/module.khohang.js') < idx.indexOf('/js/module.zalo.js'));
kiem('🔴 server.js gan /api/zalocanhan (KHONG trung /api/zalo cua OA) trong try/catch + 503 co ly do', /app\.use\('\/api\/zalocanhan', require\('\.\/routes\/zalocanhan'\)\)/.test(svS) && /app\.use\('\/api\/zalocanhan', \(req, res\) => res\.status\(503\)/.test(svS));
kiem('server.js hen khoiPhuc() sau 5 giay, boc try/catch', /require\('\.\/utils\/zaloCaNhan'\)\.khoiPhuc\(\)/.test(svS) && /5000\)/.test(svS));
kiem('/api/zalocanhan khai TRUOC app.get(\'*\')', svS.indexOf("'/api/zalocanhan'") > 0 && svS.indexOf("'/api/zalocanhan'") < svS.indexOf("app.get('*'"));

setTimeout(() => {
  clearTimeout(canhGac);
  for (const t of dangCho) kiem('ASYNC CHUA XONG sau 300ms (treo = xanh gia): ' + t, false);
  console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
  process.exit(sai ? 1 : 0);
}, 300);
