/* ================================================================================================
   kiem_chat_noi_bo.js — bo tu kiem v10.25 (CHAT NOI BO THOI GIAN THUC).

   Chay:  node backend\utils\kiem_chat_noi_bo.js        (KHONG can CSDL)

   Muc kiem:
     1. Bien dich 4 file moi/sua + doc duoc migration.
     2. chatBus CHAY THAT trong vm: them/bo ket noi, gui dung nguoi, tra ve ai khong online,
        tran ket noi, nhip tim.
     3. routes/chat.js — require THAT, kiem cac route bat buoc + cac ham thuan (khoaCap, tomTat).
     4. AN TOAN: file dinh kem KHONG di qua /uploads cong khai; danh sach TRANG duoi file;
        moi route co requireAuth; duong dan file duoc kiem khuon.
     5. migration_v913 — du 3 bang, co khoa cap UNIQUE, co index, KHONG khoa ngoai ve Users.
     6. Frontend chat.js — escapeHtml TRUOC khi gan the; khung khong che bang du lieu; co badge.
     7. server.js da gan /api/chat va BOC try/catch (chat hong khong duoc keo sap phan mem).
     8. ?v= da bump.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const canhGac = setTimeout(() => {
  console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI');
  process.exit(1);
}, 20000);
canhGac.unref && canhGac.unref();

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const boComment = (s) => s.replace(/image\/\*/g, 'image/').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

console.log('\n=== 1. BIEN DICH ===');
[['backend', 'utils', 'chatBus.js'], ['backend', 'routes', 'chat.js'],
 ['backend', 'server.js'], ['frontend', 'js', 'chat.js']].forEach(p => {
  const s = doc(...p);
  const ten = p.join('/');
  if (!s) { sai++; console.log('  ❌ ' + ten + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: ten }); dat++; console.log('  ✓ ' + ten); }
  catch (e) { sai++; console.log('  ❌ ' + ten + ' VO CU PHAP: ' + e.message); }
});
const mig = doc('database', 'migration_v913.sql');
kiem('doc duoc migration_v913.sql', mig.length > 1000, mig.length);

console.log('\n=== 2. chatBus — CHAY THAT ===');
let bus = null;
try { bus = require('./chatBus'); dat++; console.log('  ✓ require duoc utils/chatBus.js'); }
catch (e) { sai++; console.log('  ❌ require chatBus that bai: ' + e.message); }

if (bus) {
  /* Gia lap `res` cua Express: chi can writeHead/write/end/on. */
  function resGia() {
    const r = {
      daGhi: [], daDong: false, hd: {},
      writeHead(code, h) { r.ma = code; r.hd = h || {}; return r; },
      write(s) { if (r.daDong) throw new Error('ghi sau khi dong'); r.daGhi.push(String(s)); return true; },
      end() { r.daDong = true; if (r._close) r._close(); },
      on(ev, fn) { if (ev === 'close') r._close = fn; }
    };
    return r;
  }

  const r1 = resGia(), r2 = resGia(), r3 = resGia();
  let doiOnline = [];
  const dong1 = bus.themKetNoi(101, r1, (uid, on) => doiOnline.push([uid, on]));
  kiem('mo ket noi -> tra ve Content-Type cua SSE',
    /text\/event-stream/.test(String(r1.hd['Content-Type'] || '')), r1.hd['Content-Type']);
  kiem('🔴 tat dem cua proxy (thieu la tin nhan bi giu lai, "chi hien khi minh gui tin sau")',
    String(r1.hd['X-Accel-Buffering'] || '') === 'no');
  kiem('bao trinh duyet tu noi lai (retry:)', r1.daGhi.join('').indexOf('retry:') >= 0);
  kiem('nguoi dau tien vao -> bao VUA ONLINE dung mot lan',
    doiOnline.length === 1 && doiOnline[0][0] === 101 && doiOnline[0][1] === true, doiOnline);
  kiem('dangOnline(101) = true', bus.dangOnline(101) === true);
  kiem('dangOnline(999) = false (chua ai mo)', bus.dangOnline(999) === false);

  doiOnline = [];
  bus.themKetNoi(101, r2, (uid, on) => doiOnline.push([uid, on]));
  kiem('🔴 tab THU HAI cua cung mot nguoi KHONG bao online lai (khong nhay cham xanh 2 lan)',
    doiOnline.length === 0, doiOnline);

  bus.themKetNoi(202, r3, () => {});
  const truoc1 = r1.daGhi.length, truoc3 = r3.daGhi.length;
  const kq = bus.guiToi([101, 202, 777], 'tin-moi', { id: 5, noiDung: 'xin chao' });
  kiem('gui toi dung nguoi dang online', kq.daGui.sort().join(',') === '101,202', kq.daGui);
  kiem('🔴 tra ve ai KHONG online de con day Web Push', kq.khongOnline.join(',') === '777', kq.khongOnline);
  kiem('goi SSE dung khuon "event: <kieu>\\ndata: <json>"',
    /event: tin-moi\ndata: \{"id":5/.test(r3.daGhi.slice(truoc3).join('')));
  kiem('ca HAI tab cua cung mot nguoi deu nhan duoc',
    r1.daGhi.length > truoc1 && r2.daGhi.join('').indexOf('tin-moi') >= 0);

  /* Tran ket noi: mo du 6 tab roi mo them -> tab CU NHAT bi dong, KHONG tu choi tab moi. */
  const them = [];
  for (let i = 0; i < 8; i++) { const r = resGia(); them.push(r); bus.themKetNoi(303, r, () => {}); }
  const tk = bus.thongKe();
  kiem('🔴 co TRAN ket noi cho moi nguoi (mot may treo vong lap khong lam can ket noi ca cong ty)',
    tk.tranKetNoi > 0 && tk.tranKetNoi <= 20, tk.tranKetNoi);
  kiem('vuot tran -> dong tab CU NHAT, tab moi nhat van song',
    them[0].daDong === true && them[them.length - 1].daDong === false,
    { cu: them[0].daDong, moi: them[them.length - 1].daDong });

  doiOnline = [];
  dong1();
  kiem('dong 1 trong 2 tab -> VAN con online (chua bao offline)', bus.dangOnline(101) === true);
  r2.end();
  kiem('dong NOT tab cuoi -> moi bao offline', bus.dangOnline(101) === false);

  kiem('danhSachOnline tra ve mang so', Array.isArray(bus.danhSachOnline()));
  kiem('guiToi voi danh sach rong khong no', (() => {
    try { const k = bus.guiToi([], 'x', {}); return Array.isArray(k.daGui) && Array.isArray(k.khongOnline); }
    catch (e) { return false; }
  })());
  kiem('userId khong hop le -> nem loi ro rang', (() => {
    try { bus.themKetNoi(0, resGia(), () => {}); return false; } catch (e) { return /userId/.test(e.message); }
  })());
}

/* 🔴 Khai o ĐÂY, TRUOC muc 3 — khong phai o muc 4 nhu truoc.
   `const` co TDZ: dung bien o tren cho khai bao la ReferenceError "Cannot access before
   initialization", va bo kiem SAP GIUA CHUNG, nhung muc sau khong bao gio duoc chay. Da tra gia:
   them mot assertion dung rcSach vao muc 3 lam ca bo kiem chet tu do tro di (27/11). */
const rc = doc('backend', 'routes', 'chat.js');
const rcSach = boComment(rc);

console.log('\n=== 3. routes/chat.js — REQUIRE THAT ===');
let rt = null;
try { rt = require('../routes/chat'); dat++; console.log('  ✓ require duoc routes/chat.js'); }
catch (e) { sai++; console.log('  ❌ require routes/chat.js that bai: ' + e.message); }

if (rt) {
  const duong = (rt.stack || []).filter(l => l.route).map(l =>
    Object.keys(l.route.methods)[0].toUpperCase() + ' ' + l.route.path);
  const co = (m) => duong.some(d => d === m);
  [['GET /rooms', 'danh sach phong'], ['GET /unread', 'badge do'], ['GET /danhba', 'tim nguoi de chat'],
   ['POST /rooms/private', 'mo chat 1-1'], ['POST /rooms/group', 'tao nhom'],
   ['GET /rooms/:id/messages', 'doc tin'], ['POST /rooms/:id/messages', 'gui tin'],
   ['POST /rooms/:id/read', 'danh dau da xem'], ['POST /rooms/:id/typing', 'dang go'],
   ['POST /upload', 'dinh kem'], ['GET /file/:ten', 'xem file'], ['GET /stream', 'duong truyen SSE'],
   ['DELETE /messages/:id', 'thu hoi tin'], ['DELETE /messages/:id/han', 'xoa han tin']
  ].forEach(([m, ten]) => kiem(`co route ${m} (${ten})`, co(m), duong));
/* 🔴 Luat route literal TRUOC :param (v5.59) — '/messages/:id/han' phai khai truoc '/messages/:id'. */
kiem('🔴 route /messages/:id/han khai TRUOC /messages/:id',
  rcSach.indexOf("'/messages/:id/han'") > 0
  && rcSach.indexOf("'/messages/:id/han'") < rcSach.indexOf("'/messages/:id'"),
  { han: rcSach.indexOf("'/messages/:id/han'"), thuong: rcSach.indexOf("'/messages/:id'") });

  const kt = rt.__kiemThu || {};
  kiem('🔴 khoaCap(a,b) == khoaCap(b,a) — hai chieu ra CUNG mot phong 1-1',
    typeof kt.khoaCap === 'function' && kt.khoaCap(7, 23) === kt.khoaCap(23, 7),
    typeof kt.khoaCap === 'function' ? [kt.khoaCap(7, 23), kt.khoaCap(23, 7)] : 'khong export');
  kiem('khoaCap dung id NHO truoc', typeof kt.khoaCap === 'function' && kt.khoaCap(23, 7) === 'u7-u23',
    typeof kt.khoaCap === 'function' ? kt.khoaCap(23, 7) : '');
  kiem('khoaCap cua hai cap KHAC nhau thi KHAC nhau',
    typeof kt.khoaCap === 'function' && kt.khoaCap(1, 2) !== kt.khoaCap(1, 3));
  kiem('tomTat cat dung do dai va them dau …',
    typeof kt.tomTat === 'function' && kt.tomTat('a'.repeat(50), 10).length === 10
    && kt.tomTat('a'.repeat(50), 10).endsWith('…'));
  kiem('tomTat giu nguyen chuoi ngan', typeof kt.tomTat === 'function' && kt.tomTat('xin chao', 50) === 'xin chao');
  kiem('tomTat chiu duoc null/undefined',
    typeof kt.tomTat === 'function' && kt.tomTat(null, 10) === '' && kt.tomTat(undefined, 10) === '');
  kiem('co tran do dai mot tin nhan', Number(kt.DAI_TOI_DA) > 0 && Number(kt.DAI_TOI_DA) <= 20000, kt.DAI_TOI_DA);
  kiem('co tran kich thuoc file dinh kem', Number(kt.GIOI_HAN_FILE) > 0, kt.GIOI_HAN_FILE);
  kiem('tat duoc bang CHAT_BAT=0 trong .env', (() => {
    if (typeof kt.batChat !== 'function') return false;
    const cu = process.env.CHAT_BAT;
    process.env.CHAT_BAT = '0'; const tat = kt.batChat();
    process.env.CHAT_BAT = '1'; const bat = kt.batChat();
    if (cu === undefined) delete process.env.CHAT_BAT; else process.env.CHAT_BAT = cu;
    return tat === false && bat === true;
  })());
}

console.log('\n=== 4. AN TOAN ===');
/* 🔴 Thu muc /uploads cua phan mem la CONG KHAI, khong can dang nhap (server.js:174). Anh hang loi,
   phieu kho ma nam trong do thi ai co link cung xem duoc. */
kiem('🔴 file dinh kem KHONG ghi vao thu muc /uploads goc (cong khai)',
  /uploads['"]\s*,\s*['"]chat/.test(rcSach) && !/join\(__dirname, '\.\.', 'uploads'\)\s*;/.test(rcSach));
kiem('🔴 xem file phai DANG NHAP va phai LA THANH VIEN phong chua file do',
  /router\.get\('\/file\/:ten', requireAuth/.test(rcSach)
  && /JOIN ChatMembers tv ON tv\.RoomID = m\.RoomID AND tv\.UserID = @u/.test(rcSach));
kiem('ten file duoc kiem KHUON (chan .. va dau /)',
  /\^\[A-Za-z0-9\._-\]\+\$/.test(rcSach) && /includes\('\.\.'\)/.test(rcSach));
kiem('🔴 duong dan file trong tin nhan phai do CHINH route chat sinh ra (khong cho tro tuy y)',
  /\^\\\/api\\\/chat\\\/file\\\//.test(rcSach) || /\/\^\\\/api\\\/chat/.test(rcSach));
kiem('danh sach TRANG duoi file (khong phai danh sach den)',
  /DUOI_CHO_PHEP\s*=\s*new Set/.test(rcSach));
kiem('⛔ KHONG nhan .html / .svg (mo ra la chay script duoi ten mien cua phan mem)',
  !/'\.html'/.test(rcSach) && !/'\.svg'/.test(rcSach));
kiem('gui file tra ve Content-Type theo DUOI + nosniff',
  /KIEU_THEO_DUOI\[duoi\]/.test(rcSach) && /X-Content-Type-Options/.test(rcSach));
kiem('file chat la RIENG TU -> Cache-Control private', /Cache-Control', 'private/.test(rcSach));
/* Moi route phai co requireAuth — dem so route va so lan xuat hien requireAuth. */
const soRoute = (rcSach.match(/router\.(get|post|put|delete)\(/g) || []).length;
const soAuth = (rcSach.match(/requireAuth/g) || []).length - 1;   // tru 1 lan require o dau file
kiem('🔴 MOI route deu co requireAuth', soAuth >= soRoute, { soRoute, soAuth });
kiem('🔴 moi thao tac trong phong deu qua laThanhVien() (khong tin RoomID client gui len)',
  (rcSach.match(/laThanhVien\(pool,/g) || []).length >= 6);
kiem('bao loi push KHONG lam hong viec gui tin (nuot loi)',
  /push\.guiPush\([\s\S]{0,200}\.catch\(/.test(rcSach));
kiem('co boc bat loi async cap router (route loi khong lam SAP tien trinh)',
  /out\.catch\(next\)/.test(rcSach));
kiem('gui tin dung GIAO DICH (tin + TinCuoi + LastRead cung mot lan)',
  /new sql\.Transaction\(pool\)/.test(rcSach) && /tx\.commit\(\)/.test(rcSach) && /tx\.rollback\(\)/.test(rcSach));
kiem('🔴 tao phong 1-1 dung luc: dung UNIQUE bat trung (2601/2627) roi DUNG phong cua nguoi kia',
  /2601/.test(rcSach) && /2627/.test(rcSach));

console.log('\n=== 5. migration_v913 ===');
['ChatRooms', 'ChatMembers', 'ChatMessages'].forEach(b =>
  kiem(`tao bang ${b}`, new RegExp("CREATE TABLE dbo\\." + b + "\\b").test(mig)));
kiem('🔴 KhoaCap UNIQUE — hai nguoi bam cung luc khong tao ra HAI phong 1-1',
  /CREATE UNIQUE INDEX UX_ChatRooms_KhoaCap/.test(mig));
kiem('CHECK RoomType chi nhan PRIVATE/GROUP', /CHECK \(RoomType IN \('PRIVATE', 'GROUP'\)\)/.test(mig));
kiem('ChatMembers khoa chinh (RoomID, UserID) — khong the them trung nguoi',
  /PRIMARY KEY \(RoomID, UserID\)/.test(mig));
kiem('co index cho truy van nong (tin moi nhat cua mot phong)',
  /IX_ChatMessages_Room ON dbo\.ChatMessages\(RoomID, MessageID DESC\)/.test(mig));
kiem('co index tra phong theo nguoi dung', /IX_ChatMembers_User/.test(mig));
kiem('xoa phong -> don sach thanh vien va tin nhan (CASCADE tu ChatRooms)',
  (mig.match(/REFERENCES dbo\.ChatRooms\(RoomID\) ON DELETE CASCADE/g) || []).length === 2);
/* 🔴 Them khoa ngoai ve Users se CHAN viec xoa tai khoan dang chay duoc (PushSubscription da cascade
   ve Users) — mot tinh nang moi di lam hong mot tinh nang cu. */
kiem('🔴 KHONG khoa ngoai ve Users (khong chan duoc viec xoa tai khoan dang chay duoc)',
  !/REFERENCES (dbo\.)?Users\(/.test(mig));
kiem('chay lai nhieu lan khong hong (IF OBJECT_ID ... IS NULL)',
  (mig.match(/IF OBJECT_ID\('dbo\.Chat/g) || []).length === 3);
kiem('thu hoi tin = danh dau DaXoa, KHONG xoa dong', /DaXoa\s+BIT NOT NULL/.test(mig));
kiem('co cot LastReadMessageID de dem chua doc', /LastReadMessageID INT NULL/.test(mig));
kiem('co RefType + RefCode cho the #MaDon/#MaHang',
  /RefType\s+VARCHAR\(20\) NULL/.test(mig) && /RefCode\s+NVARCHAR\(50\) NULL/.test(mig));

console.log('\n=== 6. FRONTEND chat.js ===');
const fe = doc('frontend', 'js', 'chat.js');
const feSach = boComment(fe);
/* 🔴 v10.30 (Nguyen: "xóa #madon để gắn link") — tinh nang gan the #Ma DA GO. Noi dung tin chi qua
   escapeHtml. Chong XSS van nguyen, chi bot phan dung the. */
kiem('🔴 noi dung tin qua escapeHtml', /escapeHtml\(m\.noiDung\)/.test(feSach));
kiem('⛔ KHONG con tinh nang gan the #Ma (ganThe/moThe/.chat-the)',
  !/function ganThe/.test(feSach) && !/function moThe/.test(feSach) && !/chat-the/.test(fe));
kiem('⛔ KHONG con gui refType/refCode khi gui tin', !/refType: the/.test(feSach));
/* v10.30 — cac yeu cau giao dien moi. */
kiem('🔴 tran 10 cua so; het cho thi TU THU GON thay vi dong mat',
  /SO_CUA_SO_TOI_DA = 10/.test(feSach) && /RONG_THU/.test(feSach));
kiem('🔴 UU TIEN cua so DANG GO o lai (khong dong/thu mat chu dang viet)',
  /function dangGoDo/.test(feSach) && /cuaSo\.find\(c => !dangGoDo\(c\)\)/.test(feSach));
kiem('🔴 tin moi TU BAT cua so, nhung KHONG cuop con tro (tuDong)',
  /moCuaSo\(\{ roomId: Number\(m\.roomId\)[\s\S]{0,160}, true\)/.test(feSach));
kiem('🔴 bam vao nguoi -> con tro nhay vao o chat (chi tren may tinh)',
  /function vaoOChat/.test(feSach) && /if \(laDienThoai\(\)\) return;/.test(feSach));
kiem('🔴 khong co Notification/https thi VAN bao duoc: dai noi TRONG TRANG',
  /function baoTinMoi/.test(feSach) && /function baoTrongTrang/.test(feSach) && /chat-bao-noi/.test(fe));
kiem('⛔ KHONG nhet thang chuoi nguoi dung vao innerHTML o o tin nhan',
  !/innerHTML\s*=\s*m\.noiDung/.test(feSach) && !/innerHTML\s*=\s*tin\.noiDung/.test(feSach));
kiem('ten nguoi gui / ten file / ten phong deu qua escapeHtml',
  /escapeHtml\(m\.tenNguoiGui\)/.test(feSach) && /escapeHtml\(m\.tenFile/.test(feSach));
/* ⚠️ 27/11 — BA assertion duoi day tung GHIM ten class CSS cu (`.chat-khung`) va duong dan cu
   (`/danhba?q=`). v10.29 doi sang nhieu cua so (`.chat-hop` + `.chat-db` + `.chat-cs`) va loc danh
   ba o CLIENT, nen ca ba do OAN — san pham khong sai. Nay kiem HANH VI (co khung noi khong de bang
   du lieu, dien thoai chiem ca man, co o tim + tao nhom) chu khong so tung ky tu CSS.
   🔴 Chung chi lo ra bay gio vi bo kiem truoc do SAP tai muc 3 (TDZ) — muc 6 CHUA BAO GIO chay. */
kiem('🔴 tren MAY TINH khung chat NOI de goc (position:fixed), KHONG day bang du lieu',
  /\.chat-hop\{position:fixed/.test(fe) && /\.chat-db\{width:/.test(fe) && /\.chat-cs\{width:/.test(fe));
kiem('tren DIEN THOAI mo ra ca man',
  /@media \(max-width:700px\)/.test(fe) && /\.chat-hop\{right:0 !important;left:0;bottom:0;top:0/.test(fe));
kiem('co badge do dem tin chua doc', /chat-badge/.test(fe) && /function datBadge/.test(feSach));
kiem('co tim nhanh nhan vien + tao nhom',
  /id="chatOTim"/.test(fe) && /\/api\/chat\/danhba/.test(feSach) && /\/api\/chat\/rooms\/group/.test(feSach));
kiem('co dinh kem tep', /\/api\/chat\/upload/.test(feSach));
kiem('co bao "dang go" va CO HAN CHE tan suat (khong ban lien tuc moi phim)',
  /\/typing/.test(feSach) && /goCuoi/.test(feSach) && /2500/.test(feSach));
kiem('co danh dau da xem', /\/read/.test(feSach));
/* 🔴 v10.31 — TRANG THAI DA XEM / CHUA XEM (Nguyen 27/11). */
kiem('🔴 backend tra MOC DOC cua TUNG nguoi khac (docCua), khong phai mot so gop',
  /docCua/.test(rcSach) && /LastReadMessageID, 0\) AS LastRead/.test(rcSach));
kiem('🔴 su kien da-xem phat lai MOC THAT trong CSDL (client co the gui 0 = "doc het")',
  /SELECT ISNULL\(LastReadMessageID, 0\) AS M FROM ChatMembers/.test(rcSach)
  && /messageId: \(moc && moc\.M\) \|\| 0/.test(rcSach));
kiem('🔴 frontend ve dong "Da gui" / "Da xem" duoi tin CUOI cua minh',
  /function veDongDaXem/.test(feSach) && /✓ Đã gửi/.test(fe) && /✓✓ Đã xem/.test(fe));
kiem('nhom thi dem SO NGUOI da xem (n\\/N)', /daXem\.length \+ '\/' \+ tong/.test(feSach));
kiem('nhan su kien da-xem -> cap nhat moc roi ve lai',
  /addEventListener\('da-xem'/.test(feSach) && /c\.docCua/.test(feSach));
/* 🔴 v10.32 — keo bong bong di khap man hinh (Nguyen 27/11). */
kiem('🔴 nut chat KEO duoc + NHO cho dat (localStorage)',
  /function ganKeoNut/.test(feSach) && /KHOA_VITRI/.test(feSach) && /pointermove/.test(feSach));
kiem('🔴 phan biet KEO voi BAM bang quang duong (bam hoi re tay van mo duoc)',
  /< 5\) return;/.test(feSach) && /else batTatDanhBa\(\);/.test(feSach));
kiem('🔴 vi tri luu lai duoc KEP trong man hinh (doi do phan giai khong lam mat nut)',
  /Math\.min\(Math\.max\(4, v\.x\)/.test(feSach) && /window\.innerWidth - w - 4/.test(feSach));
kiem('🔴 khung danh ba + cua so NEO THEO NUT (nut sang trai thi khung mo sang phai)',
  /function neoTheoNut/.test(feSach) && /neo\.phai/.test(feSach) && /neo\.duoi/.test(feSach));
/* 🔴 v10.28 — SSE phai TU writeHead. flushHeaders() truoc do la gui header MAC DINH (text/html)
   ⇒ writeHead sau do nem ERR_HTTP_HEADERS_SENT ⇒ chet toan bo phan thoi gian thuc. */
kiem('🔴 ⛔ KHONG goi res.flushHeaders() truoc themKetNoi (giet SSE)',
  !/flushHeaders\(\)/.test(rcSach));
kiem('🔴 duong truyen hong thi BAO ra man hinh (khong im lang)',
  /daSanSang/.test(feSach) && /Chưa nối được máy chủ/.test(fe));
/* v10.28 — hai muc go tin. */
kiem('🔴 co menu go tin voi CA HAI muc: thu hoi va xoa han',
  /moMenuGoTin/.test(feSach) && /data-l="thu"/.test(fe) && /data-l="han"/.test(fe));
/* 🔴 v10.29 — nut go tin phai NHIN THAY DUOC. v10.28 de dau "⋯" xam nhat lan vao dong gio, Nguyen
   bao "chua thay lua chon xoa, thu hoi". Nay nut co CHU + co vien, va them 2 loi tat quen tay. */
kiem('🔴 nut go tin CO CHU (khong phai dau cham lu lan vao dong gio)', /⋮ Gỡ/.test(fe));
kiem('🔴 them loi tat: nhap dup VA bam giu vao bong bong cua minh',
  /addEventListener\('dblclick'/.test(feSach) && /pointerdown/.test(feSach) && /500\)/.test(feSach));
/* 🔴 v10.29 — GIO LECH +7. SYSDATETIME() ghi gio MAY CHU (gio VN, khong mui gio); driver tedious
   (useUTC mac dinh) dung Date voi gia tri nam o phan UTC; res.json() serialize ra '...Z' ⇒ trinh
   duyet o VN cong them 7 tieng ⇒ tin gui 00:15 hien 07:15. Chua o NGUON: tra chuoi KHONG co 'Z'. */
kiem('🔴 backend tra gio KHONG co Z (ham gioMayChu doc bang getUTC*)',
  /function gioMayChu/.test(rcSach) && /getUTCHours\(\)/.test(rcSach));
kiem('🔴 ⛔ KHONG dung toISOString (them Z lai) va KHONG cong/tru 7 bang tay',
  !/toISOString/.test(rcSach) && !/\+ 7 \* 60/.test(rcSach) && !/setHours\([^)]*\+ 7/.test(rcSach));
kiem('ap gioMayChu cho CA 3 cho: doc tin, gui tin, tin cuoi cua phong',
  (rcSach.match(/gioMayChu\(/g) || []).length >= 4);
kiem('frontend con LUOI AN TOAN: cat Z neu lot chuoi cu', /replace\(\/Z\$\/, ''\)/.test(feSach));
kiem('🔴 XOA HAN phai XAC NHAN (viec khong dao nguoc)',
  /l === 'han' && !confirm\(/.test(feSach));
kiem('xoa han -> don file tren dia khi KHONG con tin nao dung',
  /conDung\.recordset\.length/.test(rcSach) && /unlink/.test(rcSach));
kiem('xoa han -> TINH LAI TinCuoiID cua phong (khong tro vao khoang khong)',
  /UPDATE ChatRooms[\s\S]{0,200}SET TinCuoiID  = \(SELECT MAX\(MessageID\)/.test(rcSach));
kiem('chan doan /trangthai noi ro push da cau hinh chua + may nay da dang ky chua',
  /push\.dangBat\(\)/.test(rcSach) && /thietBiDaDangKyCuaToi/.test(rcSach));
kiem('🔴 KHONG tu viet vong lap noi lai SSE (EventSource tu noi — tu viet de thanh bao yeu cau)',
  !/setInterval\([\s\S]{0,80}new EventSource/.test(feSach) && /es\.onerror/.test(feSach));
/* ⚠️ Assertion cu viet `/login\.html\|catalogue\.html/` — regex do tim chuoi `login.html|catalogue.html`
   (dau cham THAT), trong khi file nguon co `login\.html|catalogue\.html` (co dau \ truoc cham, vi do
   la mot regex literal trong ma nguon). Sai tu dau, va chi lo ra khi muc 6 duoc chay lan dau.
   ⇒ Tim CHUOI THUONG bang indexOf cho chac, khoi phai escape hai tang. */
kiem('trang dang nhap / catalogue KHONG dung chat',
  feSach.indexOf('login\\.html|catalogue\\.html') >= 0);
/* openModal (common.js:554) TU boc <div class="modal"><div class="modal-body"> — boc them lan nua
   la modal long modal, vo bo cuc. */
kiem('openModal duoc goi dung cach (KHONG tu boc them div.modal)',
  !/openModal\(\s*`?<div class="modal"/.test(feSach));
kiem('bam thong bao day -> mo thang phong (#chat/<id>)', feSach.indexOf('#chat') >= 0);

console.log('\n=== 7. server.js ===');
const sv = doc('backend', 'server.js');
const svSach = boComment(sv);
kiem('da gan /api/chat', /app\.use\('\/api\/chat'/.test(svSach));
kiem('🔴 BOC try/catch khi nap routes/chat (chat hong KHONG duoc keo sap phan mem)',
  /try \{[\s\S]{0,120}app\.use\('\/api\/chat'[\s\S]{0,200}\} catch \(e\) \{/.test(svSach));
/* 🔴 v10.27 — nap hong ma chi console.error thi nguoi dung chi thay "Cannot GET /api/chat/unread",
   mot cau KHONG noi duoc nguyen nhan. Phai tra 503 kem LY DO THAT. */
kiem('🔴 nap hong -> VAN gan /api/chat, tra 503 KEM LY DO (khong de "Cannot GET" tron)',
  /catch \(e\) \{[\s\S]{0,600}app\.use\('\/api\/chat', \(req, res\) => res\.status\(503\)/.test(svSach));
kiem('ly do bao kem chi ro phai copy DU hai file + pm2 restart',
  /chatBus\.js/.test(sv) && /pm2 restart/.test(sv));
kiem('/uploads VAN cong khai nhu cu (khong lo tay doi)', /app\.use\('\/uploads', express\.static/.test(svSach));

console.log('\n=== 8. ?v= da bump ===');
const idx = doc('frontend', 'index.html');
kiem('index.html co nap chat.js', /chat\.js\?v=/.test(idx));
const vChat = (idx.match(/chat\.js\?v=([\d.]+)/) || [])[1];
kiem('chat.js ?v >= 10.32', Number(vChat) >= 10.32, vChat);
kiem('common.js ?v >= 10.30 (sua cau bao HTTPS cho tro dung dia chi)',
  Number((idx.match(/common\.js\?v=([\d.]+)/) || [])[1]) >= 10.30, (idx.match(/common\.js\?v=([\d.]+)/) || [])[1]);
/* 🔴 v10.27 — BẪY ĐÃ TRẢ GIÁ TRÊN MÁY THẬT: app.js tính "dấu vân phiên bản" (tập các ?v=) bằng
   querySelectorAll NGAY LÚC NÓ CHẠY. Script dong bo chan parser ⇒ moi the <script> dung SAU app.js
   luc do CHUA vao DOM ⇒ dau van cua trang dang chay THIEU file do, con index.html tai ve de so thi
   CO DU ⇒ hai ben khong bao gio khop ⇒ bao "co ban cap nhat moi" + tai lai VO TAN. */
kiem('🔴 chat.js nap TRUOC app.js (sau app.js la tai lai VO TAN — xem §47.4c)',
  idx.indexOf('chat.js?v=') < idx.indexOf('app.js?v='),
  { viTriChat: idx.indexOf('chat.js?v='), viTriApp: idx.indexOf('app.js?v=') });
/* 🔴 v10.26 — chat KHONG duoc im lang khi hong: chua chay migration / chua pm2 restart thi nut VAN
   hien va noi thang ket o dau. Im lang = nguoi dung chi biet "chua thay chat", khong co manh moi. */
kiem('🔴 hong thi VAN dung nut + noi ly do (khong im lang return tron)',
  /loiKhoiDong/.test(feSach) && /migration_v913/.test(feSach) && /pm2 restart/.test(feSach));
kiem('CHAT_BAT=0 (co y tat) thi KHONG dung nut', /if \(dem && dem\.tat\) return;/.test(feSach));
kiem('chat.js nap SAU common.js (dung apiGet/toast/escapeHtml/openModal)',
  idx.indexOf('common.js?v=') < idx.indexOf('chat.js?v='));

clearTimeout(canhGac);
console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
