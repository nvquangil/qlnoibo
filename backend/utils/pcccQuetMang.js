/* ================================================================================================
   pcccQuetMang.js  (v10.90)  —  QUÉT CAMERA TRONG MẠNG NỘI BỘ + THỬ LINK RTSP THẬT

   Nguyen 13/12/2026: *"camera có thể quét trong mạng nội bộ để thêm hoặc kết nối với đầu ghi trong
   mạng nội bộ"*.

   🔴 KHÔNG THÊM THƯ VIỆN NÀO. Dùng `dgram` (UDP multicast), `net` (TCP), `crypto` (digest auth) —
   đều có sẵn trong Node. Dự án không có axios/ffmpeg/onvif (CLAUDE.md §7).

   BA VIỆC, ĐỪNG LẪN:

     1. QUÉT  (quetMang)   → ra DANH SÁCH ĐỊA CHỈ IP có vẻ là camera/đầu ghi.
        · ONVIF WS-Discovery: bắn SOAP Probe tới 239.255.255.250:3702, thiết bị tự trả lời kèm
          tên hãng/model. Đây là cách CHUẨN; camera tắt ONVIF thì không thấy.
        · Quét cổng 554 (RTSP) cả dải /24: lưới vét, bắt được cả thiết bị tắt ONVIF.
        🔴 Quét KHÔNG ra được link RTSP — link cần TÀI KHOẢN và mẫu đường dẫn riêng từng hãng.

     2. SINH LINK (mauRtsp) → từ (hãng, IP, user, pass, kênh) dựng link theo mẫu của hãng.

     3. THỬ THẬT (thuRtsp) → mở TCP tới cổng 554, gửi OPTIONS rồi DESCRIBE kèm digest auth.
        RTSP là giao thức CHỮ trên TCP (gần giống HTTP) nên Node đọc được, KHÔNG cần ffmpeg.
        Phân biệt được: đúng/sai mật khẩu (401), sai kênh (404), không mở cổng, hết giờ.

   🔴 CHỈ QUÉT DẢI RIÊNG (RFC1918: 10.x · 172.16–31.x · 192.168.x). Cho quét dải tuỳ ý là biến máy
   chủ công ty thành công cụ dò quét Internet — và đó là việc không ai muốn giải thích với ai.
   ================================================================================================ */
const dgram = require('dgram');
const net = require('net');
const os = require('os');
const crypto = require('crypto');

const CONG_RTSP = 554;
const HET_GIO_TCP = 700;        // mỗi host khi quét cổng
const HET_GIO_RTSP = 6000;      // khi thử link thật (đầu ghi chậm hơn camera lẻ)
const SONG_SONG = 48;           // số kết nối cùng lúc khi quét /24

/* ------------------------------------------------------------------ dải mạng riêng */
function laDaiRieng(ip) {
  const p = String(ip || '').split('.').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  if (p[0] === 10) return true;
  if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
  if (p[0] === 192 && p[1] === 168) return true;
  return false;
}

/* Các dải /24 mà CHÍNH máy chủ đang nằm trong — mặc định để quét, và cũng là hàng rào. */
function daiCuaMayChu() {
  const ra = [];
  const ifs = os.networkInterfaces();
  for (const ten of Object.keys(ifs)) {
    for (const a of (ifs[ten] || [])) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (!laDaiRieng(a.address)) continue;
      const base = a.address.split('.').slice(0, 3).join('.');
      if (!ra.find(x => x.dai === base)) ra.push({ dai: base, ipMayChu: a.address, card: ten });
    }
  }
  return ra;
}

/* ------------------------------------------------------------------ 1a. ONVIF WS-Discovery */
const SOAP_PROBE = (uuid) => `<?xml version="1.0" encoding="UTF-8"?>
<e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope"
 xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing"
 xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery"
 xmlns:dn="http://www.onvif.org/ver10/network/wsdl">
 <e:Header>
  <w:MessageID>uuid:${uuid}</w:MessageID>
  <w:To e:mustUnderstand="true">urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>
  <w:Action e:mustUnderstand="true">http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action>
 </e:Header>
 <e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body>
</e:Envelope>`;

/* Rút IP + tên từ ProbeMatch. Không dùng trình phân tích XML (không có thư viện) — bóc bằng regex,
   chỉ lấy đúng hai thứ cần, dữ liệu lạ thì bỏ qua chứ không vỡ. */
function docProbeMatch(xml) {
  const ra = [];
  const khoi = String(xml).split(/<[\w:]*ProbeMatch[\s>]/i).slice(1);
  for (const k of khoi) {
    const x = (k.match(/<[\w:]*XAddrs[^>]*>([\s\S]*?)<\//i) || [])[1] || '';
    const sc = (k.match(/<[\w:]*Scopes[^>]*>([\s\S]*?)<\//i) || [])[1] || '';
    const ip = (x.match(/https?:\/\/(\d{1,3}(?:\.\d{1,3}){3})/) || [])[1];
    if (!ip || !laDaiRieng(ip)) continue;
    const lay = (ten) => {
      const m = sc.match(new RegExp('onvif://www\\.onvif\\.org/' + ten + '/([^\\s<]+)', 'i'));
      return m ? decodeURIComponent(m[1]).replace(/_/g, ' ').trim() : '';
    };
    ra.push({ ip, hang: lay('name') || lay('hardware') || '', model: lay('hardware') || '', onvif: true });
  }
  return ra;
}

function quetOnvif(msCho) {
  return new Promise((giaiQuyet) => {
    const thay = new Map();
    let sk;
    try { sk = dgram.createSocket({ type: 'udp4', reuseAddr: true }); }
    catch (e) { return giaiQuyet([]); }
    const xong = () => { try { sk.close(); } catch (e) { /* đã đóng */ } giaiQuyet([...thay.values()]); };
    sk.on('error', xong);
    sk.on('message', (buf) => {
      for (const d of docProbeMatch(buf.toString('utf8'))) if (!thay.has(d.ip)) thay.set(d.ip, d);
    });
    sk.bind(() => {
      try { sk.setBroadcast(true); sk.setMulticastTTL(2); } catch (e) { /* bỏ qua */ }
      /* Máy chủ có nhiều card mạng (Wi-Fi + LAN + Hyper-V…) — phải vào nhóm multicast trên TỪNG card,
         nếu không gói chỉ đi ra card mặc định và camera ở card kia không bao giờ trả lời. */
      for (const d of daiCuaMayChu()) {
        try { sk.addMembership('239.255.255.250', d.ipMayChu); } catch (e) { /* card không hỗ trợ */ }
      }
      const goi = Buffer.from(SOAP_PROBE(crypto.randomUUID()), 'utf8');
      const ban = () => {
        try { sk.send(goi, 3702, '239.255.255.250'); } catch (e) { /* bỏ qua */ }
        for (const d of daiCuaMayChu()) { try { sk.send(goi, 3702, d.dai + '.255'); } catch (e) { /* bỏ qua */ } }
      };
      ban();
      setTimeout(ban, 600);   // bắn 2 lần: UDP mất gói là chuyện thường
      setTimeout(xong, Math.max(msCho || 3000, 1500));
    });
  });
}

/* ------------------------------------------------------------------ 1b. quét cổng 554 cả dải /24 */
function thuCong(ip, cong, ms) {
  return new Promise((giaiQuyet) => {
    const s = new net.Socket();
    let xong = false;
    const ket = (ok) => { if (xong) return; xong = true; try { s.destroy(); } catch (e) { /* */ } giaiQuyet(ok); };
    s.setTimeout(ms);
    s.once('connect', () => ket(true));
    s.once('timeout', () => ket(false));
    s.once('error', () => ket(false));
    try { s.connect(cong, ip); } catch (e) { ket(false); }
  });
}

async function quetCong554(dai, msHost) {
  const ds = [];
  const hosts = [];
  for (let i = 1; i <= 254; i++) hosts.push(dai + '.' + i);
  for (let i = 0; i < hosts.length; i += SONG_SONG) {
    const lo = hosts.slice(i, i + SONG_SONG);
    const kq = await Promise.all(lo.map(ip => thuCong(ip, CONG_RTSP, msHost || HET_GIO_TCP)));
    lo.forEach((ip, k) => { if (kq[k]) ds.push(ip); });
  }
  return ds;
}

/* Gộp hai nguồn. ONVIF cho TÊN HÃNG (quý, vì nó quyết định mẫu link); cổng 554 cho ĐỘ PHỦ. */
async function quetMang(opt) {
  const o = opt || {};
  const dsDai = (o.dai && laDaiRieng(o.dai + '.1')) ? [{ dai: o.dai }] : daiCuaMayChu();
  if (!dsDai.length) return { dai: [], thietBi: [], canhBao: 'Máy chủ không có card mạng nào thuộc dải nội bộ (10.x / 172.16–31.x / 192.168.x).' };

  const [onvif, ...theoDai] = await Promise.all([
    quetOnvif(o.msOnvif || 3000),
    ...dsDai.map(d => quetCong554(d.dai, o.msHost))
  ]);

  const map = new Map();
  for (const d of onvif) map.set(d.ip, { ip: d.ip, hang: d.hang, model: d.model, onvif: true, cong554: false });
  theoDai.flat().forEach(ip => {
    const c = map.get(ip);
    if (c) c.cong554 = true;
    else map.set(ip, { ip, hang: '', model: '', onvif: false, cong554: true });
  });
  /* Bỏ chính máy chủ khỏi kết quả — nó không phải camera. */
  const ipMinh = new Set(daiCuaMayChu().map(d => d.ipMayChu));
  const thietBi = [...map.values()].filter(d => !ipMinh.has(d.ip))
    .sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
  return { dai: dsDai.map(d => d.dai), thietBi };
}

/* ------------------------------------------------------------------ 2. mẫu link RTSP theo hãng */
/* 🔴 CHỈ ghi hai hãng tôi CHẮC CHẮN (Hikvision, Dahua — chiếm gần hết thị trường VN, mẫu này ổn
   định nhiều năm). Hãng khác KHÔNG đoán bừa: để người dùng tự dán mẫu có {ch} rồi bấm Thử.
   Đây đúng luật CLAUDE.md §7 "không khoá cứng danh sách của bên thứ ba" — và quan trọng hơn: đoán
   sai mẫu thì camera im lặng, không ai biết là do sai đường dẫn hay do model dở. */
const HANG = {
  hikvision: {
    ten: 'Hikvision (và HiLook)',
    chinh: '/Streaming/Channels/{ch}01',
    phu: '/Streaming/Channels/{ch}02',
    /* v10.90 — ẢNH JPEG QUA HTTP. Đây là đường mà bản gộp-vào-Node dùng để lấy hình (Node không
       giải mã được H.264; JPEG thì `sharp` đọc được). Dò LẦN LƯỢT, mẫu nào ra JPEG thì nhớ mẫu đó
       cho camera ấy — KHÔNG đoán một mẫu duy nhất (EZVIZ dùng chung firmware nhưng khác đường dẫn). */
    anh: ['/ISAPI/Streaming/channels/{ch}02/picture', '/ISAPI/Streaming/channels/{ch}01/picture',
          '/Streaming/channels/{ch}02/picture', '/onvif-http/snapshot?Profile_1'],
    congHttp: 80,
    ghiChu: 'Đầu ghi: kênh 1 → 101/102, kênh 2 → 201/202…'
  },
  ezviz: {
    ten: 'EZVIZ (firmware gốc Hikvision)',
    chinh: '/H.264',
    phu: '/H.264',
    anh: ['/ISAPI/Streaming/channels/102/picture', '/ISAPI/Streaming/channels/101/picture',
          '/onvif-http/snapshot?Profile_1', '/cgi-bin/snapshot.cgi'],
    congHttp: 80,
    /* 🔴 EZVIZ KHÔNG chắc như Hikvision: nhiều model khoá về app cloud, phải vào app EZVIZ bật
       "Mã hoá/RTSP" trước. Tài khoản thường là `admin`, mật khẩu là MÃ XÁC MINH in trên tem máy
       (không phải mật khẩu app). Model nào không mở ISAPI thì phương án gộp-vào-Node KHÔNG dùng
       được cho camera đó — màn hình sẽ báo rõ, đừng để tưởng là mất kết nối. */
    ghiChu: 'Bật RTSP trong app EZVIZ trước. User: admin · Mật khẩu: MÃ XÁC MINH trên tem máy.'
  },
  dahua: {
    ten: 'Dahua (và Imou, KBVision nhiều dòng)',
    chinh: '/cam/realmonitor?channel={ch}&subtype=0',
    phu: '/cam/realmonitor?channel={ch}&subtype=1',
    anh: ['/cgi-bin/snapshot.cgi?channel={ch}', '/onvif-http/snapshot?Profile_1'],
    congHttp: 80,
    ghiChu: 'subtype=1 là sub-stream (nhẹ CPU) — nên dùng cho AI.'
  },
  tuNhap: {
    ten: 'Khác — tự dán đường dẫn',
    chinh: '', phu: '', anh: [], congHttp: 80,
    ghiChu: 'Dán phần sau cổng, dùng {ch} cho số kênh. Tra "RTSP URL <hãng>" hoặc xem trong phần mềm xem camera.'
  }
};

function dsHang() {
  return Object.keys(HANG).map(k => ({ ma: k, ten: HANG[k].ten, chinh: HANG[k].chinh, phu: HANG[k].phu,
    anh: HANG[k].anh, congHttp: HANG[k].congHttp, ghiChu: HANG[k].ghiChu }));
}

/* v10.90 — SỐ KÊNH SUY THẲNG TỪ LINK RTSP đã khai, không hỏi người dùng lần hai (§0.2: một chỗ khai).
     Hikvision/đầu ghi : /Streaming/Channels/102   → kênh 1   (102 ÷ 100)
                         /Streaming/Channels/1002  → kênh 10
     Dahua             : /cam/realmonitor?channel=3&subtype=1 → kênh 3
     EZVIZ camera lẻ   : /H.264                    → kênh 1
   Không khớp mẫu nào ⇒ 1 (camera lẻ chỉ có một kênh). */
function kenhTuRtsp(url) {
  const d = (() => { try { return tachUrl(url).duong; } catch (e) { return String(url || ''); } })();
  const hik = d.match(/\/Streaming\/Channels\/(\d+)/i);
  if (hik) { const n = Math.floor(parseInt(hik[1], 10) / 100); return n > 0 ? n : 1; }
  const dah = d.match(/[?&]channel=(\d+)/i);
  if (dah) return parseInt(dah[1], 10) || 1;
  return 1;
}

/* Danh sách đường dẫn ảnh cần dò cho một camera. Không biết hãng ⇒ dò HẾT mẫu của mọi hãng
   (mất thêm vài giây MỘT LẦN cho mỗi camera, sau đó nhớ luôn). */
function mauAnh(hang, kenh) {
  const ch = String(parseInt(kenh, 10) || 1);
  const ds = (HANG[hang] && HANG[hang].anh && HANG[hang].anh.length)
    ? HANG[hang].anh
    : [...new Set(Object.values(HANG).flatMap(h => h.anh || []))];
  return ds.map(p => p.replace(/\{ch\}/gi, ch));
}

/* Dựng link. `user`/`pass` được mã hoá URL (mật khẩu camera hay có @ : / — không mã hoá là gãy link). */
function mauRtsp(o) {
  const hang = HANG[o.hang] || HANG.tuNhap;
  const duong = String((o.duongDanRieng || (o.dungPhu === false ? hang.chinh : hang.phu)) || '')
    .replace(/\{ch\}/gi, String(parseInt(o.kenh, 10) || 1));
  if (!duong.startsWith('/')) throw new Error('Đường dẫn RTSP phải bắt đầu bằng "/" (ví dụ /Streaming/Channels/102).');
  const ip = String(o.ip || '').trim();
  if (!laDaiRieng(ip)) throw new Error('IP phải thuộc dải nội bộ (10.x / 172.16–31.x / 192.168.x).');
  const cong = parseInt(o.cong, 10) || CONG_RTSP;
  const u = String(o.user || '').trim();
  const taiKhoan = u ? `${encodeURIComponent(u)}:${encodeURIComponent(String(o.pass || ''))}@` : '';
  return `rtsp://${taiKhoan}${ip}:${cong}${duong}`;
}

/* ------------------------------------------------------------------ 3. THỬ LINK RTSP THẬT */
function tachUrl(url) {
  const m = String(url).match(/^rtsps?:\/\/(?:([^:@/]*)(?::([^@/]*))?@)?([^:/?#]+)(?::(\d+))?(\/[^\s]*)?$/i);
  if (!m) throw new Error('Link RTSP không đúng dạng rtsp://[user:pass@]ip[:cổng]/đường-dẫn');
  return {
    user: m[1] ? decodeURIComponent(m[1]) : '',
    pass: m[2] ? decodeURIComponent(m[2]) : '',
    host: m[3], cong: parseInt(m[4], 10) || CONG_RTSP, duong: m[5] || '/',
    /* URI gửi trong lệnh RTSP phải BỎ tài khoản — nhiều đầu ghi từ chối nếu còn user:pass trong URI. */
    uri: `rtsp://${m[3]}:${parseInt(m[4], 10) || CONG_RTSP}${m[5] || '/'}`
  };
}

const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

function dauDigest(h) {
  const lay = (k) => (h.match(new RegExp(k + '="([^"]*)"', 'i')) || [])[1] || '';
  return { realm: lay('realm'), nonce: lay('nonce'), qop: lay('qop'), opaque: lay('opaque') };
}

function chuoiAuth(kieu, d, user, pass, method, uri) {
  if (/^basic/i.test(kieu)) return 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
  const ha1 = md5(`${user}:${d.realm}:${pass}`);
  const ha2 = md5(`${method}:${uri}`);
  if (d.qop) {
    const nc = '00000001', cnonce = crypto.randomBytes(8).toString('hex');
    const res = md5(`${ha1}:${d.nonce}:${nc}:${cnonce}:auth:${ha2}`);
    return `Digest username="${user}", realm="${d.realm}", nonce="${d.nonce}", uri="${uri}", `
      + `qop=auth, nc=${nc}, cnonce="${cnonce}", response="${res}"${d.opaque ? `, opaque="${d.opaque}"` : ''}`;
  }
  const res = md5(`${ha1}:${d.nonce}:${ha2}`);
  return `Digest username="${user}", realm="${d.realm}", nonce="${d.nonce}", uri="${uri}", response="${res}"`
    + (d.opaque ? `, opaque="${d.opaque}"` : '');
}

/* Mở MỘT kết nối, gửi OPTIONS → (nếu 401) DESCRIBE kèm auth. Trả:
     { ok, ma, thongBao, codec, doPhanGiai }
   ok = true  : DESCRIBE 200 ⇒ link đúng, mật khẩu đúng, kênh có thật, có luồng.
   401        : sai tài khoản/mật khẩu.
   404/400    : đúng máy nhưng SAI ĐƯỜNG DẪN (kênh không tồn tại / sai mẫu hãng). */
function thuRtsp(url, msHetGio) {
  return new Promise((giaiQuyet) => {
    let t;
    try { t = tachUrl(url); } catch (e) { return giaiQuyet({ ok: false, ma: 0, thongBao: e.message }); }
    const s = new net.Socket();
    let dem = 0, buf = '', giaiDoan = 'OPTIONS', dauWww = '', daXong = false;
    const ket = (kq) => { if (daXong) return; daXong = true; try { s.destroy(); } catch (e) { /* */ } giaiQuyet(kq); };
    const gui = (method, auth) => {
      dem++;
      s.write(`${method} ${t.uri} RTSP/1.0\r\nCSeq: ${dem}\r\nUser-Agent: QLNoiBo-PCCC\r\n`
        + (method === 'DESCRIBE' ? 'Accept: application/sdp\r\n' : '')
        + (auth ? `Authorization: ${auth}\r\n` : '') + '\r\n');
    };
    s.setTimeout(msHetGio || HET_GIO_RTSP);
    s.once('timeout', () => ket({ ok: false, ma: 0, thongBao: `Hết giờ sau ${(msHetGio || HET_GIO_RTSP) / 1000}s — máy không trả lời ở cổng ${t.cong}. Kiểm IP, cổng, tường lửa, hoặc camera đang tắt.` }));
    s.once('error', (e) => ket({ ok: false, ma: 0, thongBao: `Không kết nối được ${t.host}:${t.cong} — ${e.code || e.message}.` }));
    s.connect(t.cong, t.host, () => gui('OPTIONS'));
    s.on('data', (d) => {
      buf += d.toString('latin1');
      /* Chờ đủ phần đầu (kết thúc bằng dòng trống) rồi mới xử lý — TCP có thể cắt gói giữa chừng. */
      if (!/\r?\n\r?\n/.test(buf)) return;
      const ma = parseInt((buf.match(/^RTSP\/1\.\d (\d{3})/) || [])[1], 10) || 0;
      const w = (buf.match(/WWW-Authenticate:\s*([^\r\n]+)/i) || [])[1] || '';

      if (giaiDoan === 'OPTIONS') {
        dauWww = w; buf = ''; giaiDoan = 'DESCRIBE';
        if (ma === 401 && !t.user) return ket({ ok: false, ma: 401, thongBao: 'Thiết bị đòi đăng nhập nhưng link không có tài khoản. Thêm user:pass vào link.' });
        const auth = (ma === 401 && dauWww) ? chuoiAuth(dauWww, dauDigest(dauWww), t.user, t.pass, 'DESCRIBE', t.uri) : null;
        return gui('DESCRIBE', auth);
      }
      /* Một số đầu ghi trả 200 cho OPTIONS rồi mới đòi auth ở DESCRIBE — thử lại ĐÚNG MỘT lần. */
      if (ma === 401 && w && dem < 4 && t.user) {
        dauWww = w; buf = '';
        return gui('DESCRIBE', chuoiAuth(w, dauDigest(w), t.user, t.pass, 'DESCRIBE', t.uri));
      }
      if (ma === 200) {
        const sdp = buf;
        const codec = (sdp.match(/a=rtpmap:\d+\s+([A-Za-z0-9-]+)/) || [])[1] || '';
        const dpg = (sdp.match(/a=x-dimensions:\s*(\d+\s*,\s*\d+)/i) || [])[1] || '';
        return ket({ ok: true, ma: 200, codec, doPhanGiai: dpg.replace(/\s*,\s*/, 'x'), thongBao: 'Kết nối được' + (codec ? ' · ' + codec : '') + (dpg ? ' · ' + dpg.replace(/\s*,\s*/, 'x') : '') });
      }
      if (ma === 401) return ket({ ok: false, ma, thongBao: 'Sai tài khoản hoặc mật khẩu camera / đầu ghi.' });
      if (ma === 404) return ket({ ok: false, ma, thongBao: 'Đúng thiết bị nhưng SAI ĐƯỜNG DẪN — kênh không tồn tại, hoặc mẫu link không đúng hãng.' });
      if (ma === 403) return ket({ ok: false, ma, thongBao: 'Thiết bị từ chối (403) — tài khoản này có thể không được phép xem luồng.' });
      return ket({ ok: false, ma, thongBao: `Thiết bị trả mã RTSP ${ma || '(không đọc được)'}.` });
    });
  });
}

/* Thử NHIỀU kênh của một đầu ghi. Tuần tự theo lô nhỏ: đầu ghi rẻ tiền hay treo khi bị mở hàng
   chục phiên RTSP cùng lúc — chậm hơn vài giây đổi lấy kết quả tin được. */
async function thuNhieuKenh(ds, msHetGio) {
  const ra = [];
  for (let i = 0; i < ds.length; i += 4) {
    const lo = ds.slice(i, i + 4);
    const kq = await Promise.all(lo.map(x => thuRtsp(x.rtsp, msHetGio)));
    lo.forEach((x, k) => ra.push(Object.assign({}, x, kq[k])));
  }
  return ra;
}

/* Che mật khẩu trước khi đưa link ra màn hình / log. */
const cheMatKhau = (url) => String(url || '').replace(/\/\/([^:@/]*):([^@/]*)@/, '//$1:***@');

module.exports = {
  quetMang, quetOnvif, quetCong554, daiCuaMayChu, laDaiRieng,
  mauRtsp, dsHang, mauAnh, kenhTuRtsp, thuRtsp, thuNhieuKenh, tachUrl, cheMatKhau,
  /* v10.90: digest auth xuất ra cho `pcccAnhCamera.js` dùng lại cho HTTP — MỘT bản cài đặt digest
     trong cả dự án, không chép sang file thứ hai (CLAUDE.md §0.2). */
  dauDigest, chuoiAuth,
  CONG_RTSP, HET_GIO_RTSP
};
