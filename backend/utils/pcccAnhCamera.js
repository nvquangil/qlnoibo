/* ================================================================================================
   pcccAnhCamera.js  (v10.90)  —  LẤY ẢNH JPEG TỪ CAMERA QUA HTTP (digest auth)

   Nguyen 13/12/2026 chốt phương án **B**: *"đổi từ worker sang pm2 để không phải chạy thêm dịch vụ"*
   ⇒ bỏ tiến trình Python, giám sát chạy ngay trong Node.

   🔴 VÌ SAO LÀ ẢNH JPEG CHỨ KHÔNG PHẢI RTSP: Node **không giải mã được H.264**. Máy chủ không có
   ffmpeg, không có opencv (xem CLAUDE.md §7). Nhưng camera Hikvision/EZVIZ còn một đường thứ hai:
   endpoint ảnh tĩnh JPEG qua HTTP — và JPEG thì `sharp` (ĐÃ có trong package.json) đọc được.
   2,5 ảnh/giây là quá đủ để bắt cháy; đổi lại bỏ được toàn bộ Python + venv + ODBC driver.

   🔴 KHÔNG ĐOÁN MỘT ĐƯỜNG DẪN. Hikvision và EZVIZ chung firmware nhưng khác đường dẫn tuỳ đời máy.
   Lần đầu với mỗi camera: **dò lần lượt** các mẫu trong `pcccQuetMang.mauAnh()`, mẫu nào trả về
   JPEG thật (kiểm 2 byte đầu FF D8) thì NHỚ cho camera đó. Dò lại khi khởi động lại — vài giây một
   lần cho mỗi camera, không cần cột mới trong CSDL (CLAUDE.md §7).

   Tài khoản lấy từ chính `CameraPCCC.RtspUrl` (`rtsp://user:pass@ip:554/...`) — một chỗ khai, không
   bắt người dùng nhập mật khẩu hai lần.

   EZVIZ: user thường là `admin`, mật khẩu là MÃ XÁC MINH trên tem máy, và phải bật RTSP trong app
   trước. Model khoá cloud hoàn toàn thì không dò ra mẫu nào — hàm này trả lỗi nói rõ, màn hình hiện
   "camera không hỗ trợ ảnh HTTP", KHÔNG để người dùng tưởng là mất mạng.
   ================================================================================================ */
const quet = require('./pcccQuetMang');

const HET_GIO_MS = 5000;
const CONG_HTTP_MAC_DINH = 80;

/* Nhớ đường dẫn đã dò được, theo CameraId. Chỉ nằm trong RAM: mất khi restart thì dò lại, rẻ hơn
   nhiều so với đẻ một cột CSDL cho một thứ tự suy ra được. */
const daBiet = new Map();   // id -> { duongDan, cong, luc }

function laJpeg(buf) {
  return Buffer.isBuffer(buf) && buf.length > 1024 && buf[0] === 0xFF && buf[1] === 0xD8;
}

/* Một lần gọi HTTP có digest/basic auth. Node `fetch` KHÔNG tự làm digest nên phải đi hai nhịp:
   nhịp 1 nhận 401 + WWW-Authenticate, nhịp 2 gửi kèm Authorization. */
async function goiHttp(url, user, pass, msHetGio) {
  const u = new URL(url);
  const uri = u.pathname + (u.search || '');
  const lan1 = await fetch(url, { signal: AbortSignal.timeout(msHetGio || HET_GIO_MS), redirect: 'follow' });
  if (lan1.status !== 401) return lan1;
  const w = lan1.headers.get('www-authenticate') || '';
  if (!w || !user) return lan1;
  /* Đọc hết thân của lần 1 rồi mới đi tiếp — bỏ dở thân là kết nối treo trong pool của undici. */
  try { await lan1.arrayBuffer(); } catch (e) { /* bỏ qua */ }
  const auth = quet.chuoiAuth(w, quet.dauDigest(w), user, pass, 'GET', uri);
  return fetch(url, { headers: { Authorization: auth }, signal: AbortSignal.timeout(msHetGio || HET_GIO_MS), redirect: 'follow' });
}

async function thuMot(host, cong, duongDan, user, pass, msHetGio) {
  const url = `http://${host}:${cong}${duongDan}`;
  try {
    const r = await goiHttp(url, user, pass, msHetGio);
    if (r.status === 401) return { ok: false, ma: 401, thongBao: 'Sai tài khoản hoặc mật khẩu.' };
    if (!r.ok) return { ok: false, ma: r.status, thongBao: 'HTTP ' + r.status };
    const buf = Buffer.from(await r.arrayBuffer());
    if (!laJpeg(buf)) return { ok: false, ma: r.status, thongBao: 'Trả về không phải ảnh JPEG (' + (r.headers.get('content-type') || 'không rõ kiểu') + ').' };
    return { ok: true, ma: 200, buf, duongDan, cong };
  } catch (e) {
    const ten = (e && e.name) === 'TimeoutError' ? 'Hết giờ' : ((e && e.cause && e.cause.code) || (e && e.message) || 'lỗi');
    return { ok: false, ma: 0, thongBao: String(ten) };
  }
}

/* Thông tin kết nối rút từ RtspUrl của camera. */
function thongTin(cam) {
  const t = quet.tachUrl(cam.RtspUrl);
  return { host: t.host, user: t.user, pass: t.pass };
}

/* Lấy MỘT ảnh. Lần đầu dò mẫu; các lần sau dùng mẫu đã nhớ (mẫu hỏng thì tự dò lại).
   `cam` cần: Id, RtspUrl, (tuỳ chọn) Hang, CongHttp. */
async function layAnh(cam, opt) {
  const o = opt || {};
  const ms = o.msHetGio || HET_GIO_MS;
  let tt;
  try { tt = thongTin(cam); } catch (e) { return { ok: false, thongBao: 'RtspUrl không đọc được: ' + e.message }; }
  const congMD = parseInt(o.congHttp, 10) || CONG_HTTP_MAC_DINH;

  const nho = daBiet.get(cam.Id);
  if (nho && !o.doLai) {
    const r = await thuMot(tt.host, nho.cong, nho.duongDan, tt.user, tt.pass, ms);
    if (r.ok) return r;
    daBiet.delete(cam.Id);   // camera đổi firmware / đổi cấu hình ⇒ dò lại từ đầu
  }

  /* Số kênh suy từ chính RtspUrl — đầu ghi Hikvision kênh 3 thì ảnh là /ISAPI/.../302/picture. */
  const kenh = o.kenh || quet.kenhTuRtsp(cam.RtspUrl);
  const mau = quet.mauAnh(o.hang || cam.Hang || 'hikvision', kenh);
  const congs = [...new Set([congMD, 80, 8080])];
  const loi = [];
  for (const cong of congs) {
    for (const d of mau) {
      const r = await thuMot(tt.host, cong, d, tt.user, tt.pass, ms);
      if (r.ok) { daBiet.set(cam.Id, { duongDan: d, cong, luc: Date.now() }); return r; }
      /* 401 = đúng đường dẫn nhưng sai mật khẩu ⇒ dò tiếp cũng vô ích, báo ngay. */
      if (r.ma === 401) return { ok: false, ma: 401, thongBao: `Sai tài khoản/mật khẩu camera (thử ${cong}${d}). Với EZVIZ: user admin, mật khẩu là MÃ XÁC MINH trên tem máy.` };
      loi.push(`${cong}${d} → ${r.thongBao}`);
    }
  }
  return {
    ok: false, ma: 0,
    thongBao: 'Không có đường dẫn ảnh nào chạy được. Camera có thể không mở HTTP/ISAPI '
      + '(EZVIZ khoá cloud thì phải bật trong app, hoặc dùng camera/đầu ghi Hikvision). Đã thử: '
      + loi.slice(0, 4).join(' · ') + (loi.length > 4 ? ` … (+${loi.length - 4})` : '')
  };
}

function duongDanDaBiet(id) { return daBiet.get(id) || null; }
function quenHet() { daBiet.clear(); }

module.exports = { layAnh, thuMot, thongTin, duongDanDaBiet, quenHet, laJpeg, HET_GIO_MS, CONG_HTTP_MAC_DINH };
