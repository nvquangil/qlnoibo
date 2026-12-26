/* ================================================================================================
   kiem_pccc.js  (v10.88)  —  PCCC: GIAM SAT & CANH BAO CHAY/KHOI QUA CAMERA IP

   Chay:  node backend\utils\kiem_pccc.js
   Kiem TINH (doc ma) + nap thu module Node (require) — KHONG can SQL, KHONG can Python.
   v11.41 (23/12/2026): 5 phep kiem PHU DINH theo nguyen van (CLAUDE.md §2) do oan tu v10.90 — doi thanh phep kiem
   CU PHAP; them muc 11: bo file v10.90 phai co trong COPY_LEN_MAY_CHU.bat (phat hien may chu van chay v10.88).
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

/* CLAUDE.md §2: doc HET file o DAU. */
const sRoute = doc('routes/pccc.js');
const sTB = doc('utils/pcccThongBao.js');
const sCH = doc('utils/pcccCauHinh.js');
const sServer = doc('server.js');
const sFe = doc('../frontend/js/module.pccc.js');
const sApp = doc('../frontend/js/app.js');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');
const sMig = doc('../database/migration_v930.sql');
const sPy = doc('../services/fire_detector/fire_worker.py');
const sReq = doc('../services/fire_detector/requirements.txt');
const sEco = doc('../ecosystem.config.js');
const sSetup = doc('../services/fire_detector/setup.cmd');
const sEnvMau = doc('.env.example');
const sGit = doc('../.gitignore');
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const sBat = doc('../COPY_LEN_MAY_CHU.bat') + (fs.existsSync(path.join(G, '..', 'DA_CHEP.txt')) ? doc('../DA_CHEP.txt') : '');
const sKiemMig = doc('utils/kiem_cot_migration.js');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m, them) => (dk ? OK(m) : NO(m + (them ? '  -> ' + them : '')));

console.log('=== 1. Nap thu module Node (syntax + require) ===');
/* 🔴 KHONG require 'routes/pccc.js' o day roi require lai o muc 8b — Node cache module, lan hai
   khong chay lai. Gom het vao muc 1 cho du. */
for (const f of ['utils/pcccCauHinh.js', 'utils/pcccThongBao.js', 'utils/pcccQuetMang.js',
                 'utils/pcccAnhCamera.js', 'utils/pcccYolo.js', 'utils/pcccGiamSat.js', 'utils/pcccGoiDien.js', 'routes/pccc.js']) {
  try { require(path.join(G, f)); OK('require ' + f); } catch (e) { NO('require ' + f + ': ' + e.message); }
}

console.log('\n=== 2. migration_v930 ===');
kiem(/CREATE TABLE dbo\.CameraPCCC/.test(sMig) && /CREATE TABLE dbo\.CanhBaoChay/.test(sMig), 'hai bang CameraPCCC + CanhBaoChay');
kiem(/IgnoreZones\s+NVARCHAR\(MAX\)/.test(sMig) && /NguongTinCay\s+FLOAT\s+NOT NULL CONSTRAINT \w+ DEFAULT 0\.65/.test(sMig), 'IgnoreZones NVARCHAR(MAX), NguongTinCay FLOAT DEFAULT 0.65');
kiem(/CHECK \(LoaiCanhBao IN \('FIRE', 'SMOKE'\)\)/.test(sMig), "LoaiCanhBao chi FIRE|SMOKE");
kiem(/FOREIGN KEY \(CameraId\) REFERENCES dbo\.CameraPCCC\(Id\)/.test(sMig), 'FK CanhBaoChay.CameraId');
kiem(/IF OBJECT_ID\('dbo\.CameraPCCC', 'U'\) IS NULL/.test(sMig) && /IF OBJECT_ID\('dbo\.CanhBaoChay', 'U'\) IS NULL/.test(sMig), 'gac OBJECT_ID — chay lai an toan');
kiem(/VALUES \(N'PCCC', N'PCCC — Giám sát cháy\/khói', 95\)/.test(sMig) && /\('PCCC', 'camera',/.test(sMig) && /\('PCCC', 'lichsu',/.test(sMig) && /\('PCCC', 'cauhinh',/.test(sMig), 'Module PCCC + 3 ChucNang (key = tab)');
kiem(/Khoa = N'PCCC'/.test(sMig) && !/CREATE TABLE dbo\.CauHinhPCCC/.test(sMig), '🔴 cau hinh o bang CauHinh san co, KHONG de bang moi (§0.2)');
kiem(/-d QLNoiBo/.test(sMig), 'ghi ro -d QLNoiBo');

console.log('\n=== 3. Webhook noi bo ===');
kiem(/router\.post\('\/alert', express\.json/.test(sRoute) && !/router\.post\('\/alert', requireAuth/.test(sRoute), 'POST /alert KHONG qua requireAuth (worker khong co phien)');
kiem(/crypto\.timingSafeEqual\(a, b\)/.test(sRoute) && /mong\.length < 16\) return false/.test(sRoute), '🔴 so khoa bang timingSafeEqual; khoa < 16 ky tu = DONG webhook');
/* v11.54: route ghi qua gs.ghiCanhBao va phat qua gs.phatSauKhiGhi (phep kiem v10.88 doi theo — §5). */
kiem(/res\.status\(202\)\.json\(\{ success: true, data: \{ id: cb\.Id \} \}\);/.test(sRoute) && /setImmediate\(\(\) => \{ gs\.phatSauKhiGhi\(pool, cb\)/.test(sRoute), '🔴 tra 202 cho worker TRUOC, phat kenh SAU (Telegram co the mat 20s) — v11.54 qua gs.phatSauKhiGhi');
kiem(/\['FIRE', 'SMOKE'\]\.includes\(loai\)/.test(sRoute) && /doTinCay >= 0 && doTinCay <= 1/.test(sRoute), 'kiem loai + do tin cay');
kiem(/path\.basename\(String\(b\.tenFile\)\)/.test(sRoute), 'ten file chi lay basename (chan ../)');

console.log('\n=== 4. Bon kenh bao, doc lap ===');
kiem(/const bus = require\('\.\/chatBus'\)/.test(sTB) && /bus\.guiToi\(tatCa, 'pccc_emergency'/.test(sTB), "🔴 SSE qua chatBus san co, su kien 'pccc_emergency' (du an KHONG co socket.io)");
kiem(/webpush\.guiPush\(pool, r\.khongOnline/.test(sTB), 'Web Push dung dung danh sach khongOnline — khong gui trung nguoi da nhan SSE');
kiem(/SELECT UserID FROM Users WHERE ISNULL\(IsActive, 1\) = 1/.test(sTB), 'canh bao chay phat cho MOI nguoi active, khong loc quyen module');
kiem(/api\.telegram\.org\/bot\$\{token\}\/sendPhoto/.test(sTB) && /new FormData\(\)/.test(sTB) && /new Blob\(\[anh\.buffer\]/.test(sTB), 'Telegram sendPhoto multipart bang fetch/FormData/Blob cua Node 18 — khong them thu vien');
kiem(/AbortSignal\.timeout\(TELEGRAM_HET_GIO_MS\)/.test(sTB), 'Telegram co het gio (fetch Node khong tu het gio)');
kiem(/Zc\.guiTin\(ch\.zaloNguoiGuiUserId, t\.threadId, t\.laNhom, noiDung,/.test(sTB), 'Zalo dung LAI zaloCaNhan.guiTin(uid, threadId, laNhom, noiDung, dinhKem)');
/* v11.46: tung la "bon kenh" — nay NAM (them goi dien). Doi phep kiem theo (§5), khong xoa. */
kiem(/Promise\.all\(\[\s*phatTrongApp\(pool, cb\),\s*guiTelegram\(cb\),\s*guiZalo\(pool, cb\),\s*goiDien\(cb, ch\)\s*\]\)/.test(sTB), '🔴 NAM kenh chay song song (v11.46 + goi dien), kenh nao hong khong chan kenh khac');
kiem(!/throw /.test(sTB.replace(/\/\*[\s\S]*?\*\//g, '')), '🔴 pcccThongBao KHONG throw — canh bao chay khong duoc chet vi mot kenh');

console.log('\n=== 5. Anh hien truong KHONG cong khai (CLAUDE.md §3) ===');
kiem(/THU_MUC_ANH = path\.join\(__dirname, '\.\.', 'pccc_alerts'\)/.test(sTB) && !/'uploads'/.test(sTB), "🔴 anh o backend\\pccc_alerts, KHONG duoi uploads/");
kiem(/router\.get\('\/alerts\/:id\/anh', requireAuth/.test(sRoute), 'anh phuc vu qua route co dang nhap');
kiem(/THU_MUC_ANH = BACKEND \/ 'pccc_alerts'/.test(sPy), 'worker ghi vao dung thu muc do');
kiem(/backend\/pccc_alerts\//.test(sGit) && /services\/fire_detector\/models\//.test(sGit), '.gitignore chan anh xuong + model');
kiem(/\/\^\[A-Za-z0-9_\.-\]\+\\\.\(jpe\?g\|png\)\$\/i\.test\(ten\)/.test(sTB), 'docAnh chi nhan ten file an toan');

console.log('\n=== 6. CRUD camera + snapshot ===');
kiem(/function chuanZones\(v\)/.test(sRoute) && /b\[0\] < b\[2\] && b\[1\] < b\[3\]/.test(sRoute) && /n >= 0 && n <= 1/.test(sRoute), 'IgnoreZones: hop ty le 0..1, x1<x2, y1<y2');
kiem(/\^rtsps\?:\\\/\\\//i.test(sRoute), 'RtspUrl phai rtsp://');
kiem(/Camera đã có \$\{n\} cảnh báo — không xoá được/.test(sRoute), 'camera co lich su thi KHONG xoa (bang chung)');
kiem(/router\.get\('\/cameras\/:id\/snapshot'/.test(sRoute) && /x-snapshot-age/.test(sRoute) && !/spawn\(\s*['"]ffmpeg|exec\(\s*['"]ffmpeg|require\(['"][^'"]*ffmpeg/i.test(sRoute), 'snapshot = file chup + tuoi anh; Node KHONG goi ffmpeg (kiem CU PHAP spawn/exec/require — chu "ffmpeg" trong ghi chu la hop le)');
kiem(/requireChucNang\('PCCC', 'camera'\)/.test(sRoute) && /requireChucNang\('PCCC', 'lichsu'\)/.test(sRoute) && /requireChucNang\('PCCC', 'cauhinh'\)/.test(sRoute), 'ba chuc nang gate dung ten');
kiem(/router\.put\('\/alerts\/:id\/confirm', requireAuth,/.test(sRoute) && /LaChayThat = @that/.test(sRoute), 'xac nhan: chay that / bao gia, moi nguoi dang nhap deu xac nhan duoc');
kiem(/bus\.guiToi\(bus\.danhSachOnline\(\), 'pccc_da_xac_nhan'/.test(sRoute), 'xac nhan xong bao moi may tat popup');

console.log('\n=== 7. server.js mount fail-soft ===');
kiem(/app\.use\('\/api\/pccc', require\('\.\/routes\/pccc'\)\);/.test(sServer) && /\[pccc\] KHONG nap duoc routes\/pccc\.js/.test(sServer), 'mount /api/pccc trong try/catch — hong thi phan mem van chay');

/* ⚠️ v10.90: worker Python KHONG con la duong chinh (giam sat chay trong Node, xem muc 6c).
   Giu bo kiem nay vi file van con lam DUONG LUI cho camera khong co anh HTTP. */
console.log('\n=== 8. Worker Python — DUONG LUI (kiem tinh) ===');
kiem(/load_dotenv\(BACKEND \/ '\.env'\)/.test(sPy), '🔴 doc CHUNG backend\\.env voi Node (khong co cau hinh thu hai)');
kiem(/WHERE TrangThai = 1/.test(sPy) && /RELOAD_SEC\s*= int\(env\('PCCC_RELOAD_SEC', '300'\)\)/.test(sPy), 'doc camera TrangThai=1, nap lai moi 300s');
kiem(/CONSECUTIVE\s*= int\(env\('PCCC_CONSECUTIVE', '4'\)\)/.test(sPy) && /COOLDOWN_SECONDS\s*= int\(env\('PCCC_COOLDOWN', '60'\)\)/.test(sPy) && /FPS\s*= float\(env\('PCCC_FPS', '2\.5'\)\)/.test(sPy), '4 khung lien tiep · cooldown 60s · 2.5 fps (dung yeu cau)');
kiem(/def trong_vung_loai_tru\(hop, zones, w, h, loai=None\)/.test(sPy) && /cx = \(\(hop\[0\] \+ hop\[2\]\) \/ 2\) \/ w/.test(sPy), 'bo hop co TAM trong IgnoreZones (ty le) — v11.61 them loai');
kiem(/if frame\.ndim == 2:/.test(sPy) && /COLOR_GRAY2BGR/.test(sPy), 'khung IR xam -> 3 kenh');
kiem(/rtsp_transport;tcp/.test(sPy) && /cap\.grab\(\)/.test(sPy) && /cap\.retrieve\(\)/.test(sPy), 'RTSP qua TCP, grab() lien tuc / retrieve() khi toi luot — khong don buffer');
kiem(/format='openvino'/.test(sPy) && /OPENVINO\s*= env\('PCCC_OPENVINO', '0'\) == '1'/.test(sPy), 'OpenVINO tuy chon (export lan dau)');
/* 🔴 v10.88a — Nguyen 13/12: *"khong can chay worker duoc khong, chay luon pm2"*.
   Duoi PM2, `SystemExit` = restart lap = loi chon trong log. Phai GIU tien trinh song + ghi ly do
   vao nhip tim de man PCCC noi ro. PHEP KIEM NGUOC khoa lai de khong ai "don dep" thanh exit. */
kiem(/def thu_san_sang\(\)/.test(sPy) && /CHO_LAI_GIAY = 30/.test(sPy),
  'co cong gac cau hinh + thu lai moi 30s');
kiem(!/^[ \t]*raise SystemExit/m.test(sPy),
  '🔴 KHONG con DONG MA raise SystemExit (ghi chu trich lai cau do la hop le) — thoat la PM2 restart lap, nguoi dung khong biet vi sao');
kiem(/ghi_nhip_tim\(\{\}, san_sang=False, loi=thieu\)/.test(sPy)
  && /def ghi_nhip_tim\(luong, san_sang=True, loi=None\)/.test(sPy),
  '🔴 ly do thieu dieu kien ghi vao nhip tim => hien THANG tren man PCCC, khong phai doc pm2 logs');
kiem(/len\(INTERNAL_KEY\) < 16/.test(sPy) && /MODEL_PATH\.exists\(\)/.test(sPy) && /ket_noi_sql\(\)\.close\(\)/.test(sPy),
  'cong gac kiem du 3 thu: khoa, model, ket noi SQL');
kiem(/if thieu != daBao:/.test(sPy), 'khong spam log cung mot dong moi 30 giay');
kiem((sPy.match(/signal\.signal\(signal\.SIGINT/g) || []).length === 1,
  'chi gan signal handler MOT lan (vong cho va vong chinh dung chung)');
kiem(/sanSang: j\.sanSang !== false/.test(sRoute) && /dangChay: tuoi < 90/.test(sRoute),
  'route tra BA trang thai: khong chay / song-nhung-chua-san-sang / dang giam sat');
kiem(/w\.sanSang === false/.test(sFe) && /CHƯA giám sát được/.test(sFe)
  && /tự nhận trong 30 giây/.test(sFe),
  '🔴 man hinh hien DUNG LY DO + noi ro khong can pm2 restart');
kiem(/setlocal/.test(sSetup) && /python -m venv \.venv/.test(sSetup) && /pip\.exe" install -r requirements\.txt/.test(sSetup)
  && /pyodbc;d=\[x for x in pyodbc\.drivers\(\)/.test(sSetup),
  'setup.cmd: venv + pip install + kiem ODBC trong MOT lenh (PM2 khong lam thay duoc)');
kiem(/headers=\{'x-internal-key': INTERNAL_KEY\}/.test(sPy) && /r\.status_code in \(200, 202\)/.test(sPy), 'webhook gui x-internal-key, chap nhan 202');
kiem(/snap_\{self\.cam\['id'\]\}\.jpg/.test(sPy) && /_worker\.json/.test(sPy) && /os\.replace\(/.test(sPy), 'snapshot + nhip tim, ghi atomic (tmp -> replace)');
kiem(/_model_lock/.test(sPy), 'mot model dung chung, khoa khi suy luan');
kiem(/^ultralytics>=/m.test(sReq) && /^opencv-python-headless>=/m.test(sReq) && /^pyodbc>=/m.test(sReq) && /^python-dotenv>=/m.test(sReq), 'requirements: ultralytics, opencv-headless, pyodbc, dotenv');

console.log('\n=== 8b. v10.90 — giam sat TRONG Node, bo tien trinh Python ===');
const sGs = doc('utils/pcccGiamSat.js');
const sGsW = doc('utils/pcccGiamSat.worker.js');
const sYolo = doc('utils/pcccYolo.js');
const sAnhCam = doc('utils/pcccAnhCamera.js');
const sQuet = doc('utils/pcccQuetMang.js');
const sPkg = doc('package.json');
/* 🔴 Day la DUNG cau Nguyen hoi: "khong phai chay them dich vu nua". */
kiem(/name: 'qlnoibo'/.test(sEco) && !/name: 'pccc-worker'/.test(sEco),
  "🔴 ecosystem CHI con 1 app 'qlnoibo' — khong con app Python");
kiem(/new Worker\(path\.join\(__dirname, 'pcccGiamSat\.worker\.js'\), \{ workerData: duLieu \}\)/.test(sGs),
  '🔴 suy luan o LUONG PHU (worker_threads) — khong treo chat SSE / Zalo / bang luong o luong chinh');
kiem(/require\('\.\/utils\/pcccGiamSat'\)\.batDau\(\)/.test(sServer) && /tPccc\.unref/.test(sServer),
  'server.js bat giam sat sau 8s, co unref');
kiem(!/require\('\.\.\/db'\)/.test(sGsW) && !/require\(['"]mssql['"]\)/.test(sGsW) && /m\.kieu === 'camera'/.test(sGsW),
  '🔴 luong phu KHONG dung SQL — luong chinh day danh sach camera sang (nho vay bo duoc pyodbc/ODBC)');
kiem(/function thieuGi\(\)/.test(sGs) && /THU_LAI_MS = 30 \* 1000/.test(sGs) && /henThuLaiSau\(THU_LAI_MS\)/.test(sGs),
  '🔴 thieu onnxruntime/model => KHONG sap, ghi ly do + thu lai moi 30s');
kiem(/\.unref\(\)/.test(sGs) && /Math\.min\(treDungLai \* 2, 60000\)/.test(sGs),
  'hen gio co unref; luong phu chet thi dung lai gian dan (khong quay vong dien)');
kiem(/try \{ ort = require\('onnxruntime-node'\); \}/.test(sYolo) && /npm install onnxruntime-node/.test(sYolo),
  '🔴 onnxruntime-node NAP LUOI — chua cai thi bao ly do, khong sap server (khuon zca-js/web-push)');
kiem(!/onnxruntime-node/.test(sPkg),
  '🔴 CO Y khong them onnxruntime-node vao package.json (npm install cua nguoi khac khong keo them ~300MB)');
kiem(/intraOpNumThreads/.test(sYolo), 'ghim so luong ONNX — khong an het loi cua SQL Server');
kiem(/function tienXuLy\(buf, kich, kichCao\)/.test(sYolo) && /background: \{ r: 114, g: 114, b: 114 \}/.test(sYolo)
  && /function nms\(ds, nguongIou\)/.test(sYolo),
  'tu viet letterbox (dem xam 114) + NMS — phan ultralytics lam ho ben Python');
kiem(/f\[2 \* n \+ i\] = data\[i \* 3 \+ 2\] \/ 255;/.test(sYolo), 'xep NCHW float 0..1 dung thu tu kenh');
kiem(/const x1 = \(cx - w \/ 2 - bd\.dx\) \/ bd\.ty/.test(sYolo),
  '🔴 tra toa do ve ANH GOC (bo dem xam roi chia he so) — sai cho nay la khung do ve lech VA vung loai tru mat tac dung');
kiem(/require\('sharp'\)/.test(sYolo), 'dung sharp (DA co san trong package.json), khong them thu vien anh');
kiem(/trongVungLoaiTru\(d\.hop, cam\.IgnoreZones/.test(sGsW) && /muc\.lienTiep\[loai\] \+ 1 : 0/.test(sGsW)
  && /bayGio < \(muc\.coolTo \|\| 0\)/.test(sGsW),
  'luong phu giu DUNG ba luat loc: vung loai tru · khung lien tiep · cooldown');

console.log('\n=== 8c. v10.90 — anh HTTP, quet mang, them tu dau ghi ===');
kiem(/function goiHttp\(url, user, pass, msHetGio\)/.test(sAnhCam) && /quet\.chuoiAuth\(w, quet\.dauDigest\(w\)/.test(sAnhCam),
  '🔴 digest auth dung LAI ban trong pcccQuetMang — MOT ban cai dat digest ca du an (§0.2)');
kiem(/buf\[0\] === 0xFF && buf\[1\] === 0xD8/.test(sAnhCam),
  'kiem 2 byte dau JPEG — camera tra trang HTML loi cung bi bat');
kiem(/daBiet\.set\(cam\.Id, \{ duongDan: d, cong, luc: Date\.now\(\) \}\)/.test(sAnhCam) && /daBiet\.delete\(cam\.Id\)/.test(sAnhCam),
  '🔴 DO nhieu mau roi NHO theo camera; mau hong thi do lai (Hikvision/EZVIZ khac duong dan tuy doi may)');
kiem(/if \(r\.ma === 401\) return/.test(sAnhCam), 'gap 401 thi dung do ngay — do tiep vo ich');
kiem(/function kenhTuRtsp\(url\)/.test(sQuet) && /Math\.floor\(parseInt\(hik\[1\], 10\) \/ 100\)/.test(sQuet),
  '🔴 so kenh SUY tu RtspUrl (/Streaming/Channels/302 -> kenh 3) — khong hoi nguoi dung lan hai');
kiem(/function laDaiRieng\(ip\)/.test(sQuet) && /p\[0\] === 192 && p\[1\] === 168/.test(sQuet)
  && /Chỉ quét được dải nội bộ/.test(sRoute),
  '🔴 CHI quet dai RFC1918 — chan ca o util lan o route');
kiem(/239\.255\.255\.250/.test(sQuet) && /sk\.addMembership\('239\.255\.255\.250', d\.ipMayChu\)/.test(sQuet),
  'ONVIF WS-Discovery, vao nhom multicast tren TUNG card mang');
kiem(/function thuRtsp\(url, msHetGio\)/.test(sQuet) && /\$\{method\} \$\{t\.uri\} RTSP\/1\.0/.test(sQuet) && /gui\('DESCRIBE'/.test(sQuet) && /OPTIONS/.test(sQuet),
  '🔴 thu RTSP THAT bang net+crypto (OPTIONS/DESCRIBE + digest) — khong can ffmpeg');
kiem(/Sai tài khoản hoặc mật khẩu camera \/ đầu ghi\./.test(sQuet) && /SAI ĐƯỜNG DẪN/.test(sQuet),
  'phan biet duoc sai mat khau (401) vs sai kenh (404)');
kiem(/router\.post\('\/cameras\/daughi'/.test(sRoute) && /quet\.thuNhieuKenh\(ds, 6000\)/.test(sRoute)
  && /kq\.filter\(x => x\.ok \|\| b\.luuCaKenhHong\)/.test(sRoute),
  '🔴 them tu dau ghi: THU tung kenh roi CHI luu kenh co luong');
kiem(/SELECT TOP 1 Id FROM CameraPCCC WHERE RtspUrl = @u/.test(sRoute),
  'chong trung: them lai dau ghi khong de ra camera trung link');
kiem(/function lamTuoiGiamSat\(\)/.test(sRoute) && (sRoute.match(/lamTuoiGiamSat\(\);/g) || []).length >= 4,
  'them/sua/bat-tat/xoa camera deu day danh sach moi sang giam sat NGAY');
kiem(/const gs = require\('\.\.\/utils\/pcccGiamSat'\)\.trangThai\(\);/.test(sRoute) && /trongNode: false/.test(sRoute),
  'trang thai doc tu RAM; VAN giu duong lui doc file cho ai chay worker ngoai');
kiem(/moFormDauGhi/.test(sFe) && /moQuetMang/.test(sFe) && /#pcThu/.test(sFe),
  'man hinh co 3 duong: them tu dau ghi, quet mang, thu ket noi');
kiem(/Ảnh HTTP \(bộ nhận dạng dùng cái này\)/.test(sFe),
  '🔴 man hinh noi RO anh HTTP moi la thu bo nhan dang dung — khong co thi camera do khong giam sat duoc');
kiem(/PCCC_MODEL=services\/fire_detector\/models\/fire_smoke\.onnx/.test(sEnvMau)
  && /npm install onnxruntime-node/.test(sEnvMau),
  '.env.example: model .onnx + cau lenh cai onnxruntime-node');

console.log('\n=== 9. Giao dien ===');
kiem(/window\.ModulePCCC = \(function \(\)/.test(sFe) && /return \{ render, getTabs, hienCanhBao/.test(sFe), 'module xuat render + getTabs');
kiem(/\{ key: 'camera'/.test(sFe) && /\{ key: 'lichsu'/.test(sFe) && /\{ key: 'cauhinh'/.test(sFe), 'key tab = MaChucNang');
kiem(/window\.ChatNoiBo\.nghe\('pccc_emergency'/.test(sFe) && !/new EventSource\(/.test(sFe) && !/\bio\(\s*['"]|require\(['"]socket\.io|\.connect\(['"]http/.test(sFe), '🔴 nghe qua ChatNoiBo.nghe — KHONG mo EventSource thu hai, KHONG socket.io (kiem cu phap; "moAudio(" tung lam /io\\(/ do oan)');
kiem(/id = '__pcccAlert'/.test(sFe) && /z-index:99999/.test(sFe) && /rgba\(160,0,0,\.96\)/.test(sFe), 'popup do toan man, tren moi thu');
kiem(/createOscillator\(\)/.test(sFe) && /\['click', 'keydown', 'touchstart'\]\.forEach\(ev => document\.addEventListener\(ev, moAudio, \{ once: true/.test(sFe), 'coi bang WebAudio (khong file), mo AudioContext o cu bam dau tien');
kiem(/#pcccBatCoi/.test(sFe) && /🔊 Bật còi/.test(sFe), 'bi chan autoplay thi hien nut Bat coi');
kiem(/apiGet\('\/api\/pccc\/alerts\/moi'\)/.test(sFe), 'nguoi vao muon van thay canh bao chua xac nhan');
kiem(/cv\.addEventListener\('mousedown', batDau\)/.test(sFe) && /zones\.push\(\[\.\.\.\[x1, y1, x2, y2\]\.map\(v => Math\.round\(v \* 10000\) \/ 10000\), \.\.\.\(lopMoi \? \[lopMoi\] : \[\]\)\]\)/.test(sFe) && /cv\.addEventListener\('touchstart', batDau/.test(sFe), 'keo chuot/cham tren snapshot de ve vung, luu ty le 0..1 (v11.61: push [...4 so, lop?])');
kiem(/\{ code: 'PCCC', label: 'PCCC — Giám sát cháy', icon: '🚒', mod: window\.ModulePCCC \}/.test(sApp), 'app.js co muc PCCC');
const vPc = (sIndex.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1], vPcM = (sM.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1];
kiem(!!vPc && vPc === vPcM, '🔴 module.pccc.js CUNG ?v= o index.html va m.html', vPc + ' / ' + vPcM);
kiem(sIndex.indexOf('module.pccc.js') < sIndex.indexOf('/js/app.js') && sM.indexOf('module.pccc.js') < sM.indexOf('/js/app.js'), '🔴 module.pccc.js dung TRUOC app.js o ca hai trang');
const vApp = (sIndex.match(/\/js\/app\.js\?v=([\d.]+)/) || [])[1], vAppM = (sM.match(/\/js\/app\.js\?v=([\d.]+)/) || [])[1];
kiem(!!vApp && vApp === vAppM && parseFloat(vApp) >= 10.88, 'app.js bump ?v= cung so o ca hai trang', vApp + ' / ' + vAppM);

console.log('\n=== 10. PM2 + .env mau ===');
kiem(/exec_mode: 'fork',\s*instances: 1/.test(sEco.split("name: 'qlnoibo'")[1] || ''), "🔴 qlnoibo fork + 1 instance (chatBus / Zalo song trong RAM mot tien trinh)");
kiem(/kill_timeout: 8000/.test(sEco), 'cho luong phu vai giay de dung YOLO dang chay do');
kiem(/PCCC_INTERNAL_KEY=/.test(sEnvMau) && /TELEGRAM_BOT_TOKEN=/.test(sEnvMau) && /TELEGRAM_PCCC_GROUP_ID=/.test(sEnvMau) && /PCCC_MODEL=/.test(sEnvMau), '.env.example co du bien moi');

console.log('\n=== 11. v11.41 — bo v10.90 phai SANG MAY CHU qua .bat + ?v= + ten lop theo chi so ===');
/* 23/12/2026: may chu van chay module.pccc.js v10.88 (32.904 byte, khong co pcDauGhi/pcQuet) va routes v10.88
   (POST /api/pccc/cameras/daughi tra 404) du HTML ghi ?v=10.90: bo file v10.90 giao 13/12 bang danh sach tay,
   KHONG co dong nao trong COPY_LEN_MAY_CHU.bat (sinh 16/12) => chua bao gio sang. Phep kiem nay chan tai dien. */
for (const f of ['backend\\routes\\pccc.js', 'backend\\utils\\pcccGiamSat.js', 'backend\\utils\\pcccGiamSat.worker.js',
                 'backend\\utils\\pcccYolo.js', 'backend\\utils\\pcccAnhCamera.js', 'backend\\utils\\pcccQuetMang.js',
                 'backend\\utils\\pcccThongBao.js', 'backend\\utils\\pcccCauHinh.js', 'backend\\utils\\kiem_pccc.js',
                 'frontend\\js\\module.pccc.js', 'database\\migration_v930.sql', 'ecosystem.config.js',
                 'services\\fire_detector\\fire_worker.py', 'services\\fire_detector\\requirements.txt',
                 'services\\fire_detector\\setup.cmd', '.gitignore']) {
  kiem(sBat.indexOf('set DS=!DS! ' + f + '\r\n') >= 0, '.bat co dong: ' + f);
}
kiem(/for %%K in \([^)]*kiem_pccc\.js[^)]*\) do \(/.test(sBat), '.bat chay kiem_pccc.js trong vong bo kiem');
const vIdx = (sIndex.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1], vM = (sM.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1];
kiem(!!vIdx && vIdx === vM, 'index.html + m.html cung ?v= cho module.pccc.js (' + vIdx + ' / ' + vM + ')');
kiem(vIdx !== '10.90' && vIdx !== '10.88', '?v= da bump khoi 10.90 (may chu dang cache ban v10.88 duoi dung the 10.90)');
kiem(/tenLopLui: tachDs\(env\('PCCC_TEN_LOP', ''\)\)\.length \? tachDs\(env\('PCCC_TEN_LOP', ''\)\)/.test(sGs),
  'pcccGiamSat: PCCC_TEN_LOP = ten lop THEO CHI SO cua model (model D-Fire: 0=smoke, 1=fire), trong thi nhu cu');
kiem(/# PCCC_TEN_LOP=smoke,fire/.test(sEnvMau), '.env.example co PCCC_TEN_LOP');
kiem(/migration_v930[^\n]*'CameraPCCC', 'RtspUrl'/.test(sKiemMig) && /migration_v930[^\n]*'CanhBaoChay', 'LoaiCanhBao'/.test(sKiemMig),
  'kiem_cot_migration.js biet migration_v930 (kiem tren may chu bang MOT lenh)');
/* v11.42 — vap that 23/12: .env may chu khai PCCC_MODEL=...fire_smoke.pt (README v10.88), file dat vao la .onnx => bao "khong thay model". */
kiem(sGs.includes("if (/\\.pt$/i.test(m) && !fs.existsSync(m))") && sGs.includes("m.replace(/\\.pt$/i, '.onnx')"),
  'v11.42: PCCC_MODEL tro .pt KHONG co ma co .onnx cung ten canh do => dung .onnx luon');
kiem(/PCCC_MODEL đang trỏ file \.pt/.test(sGs) && /PCCC_MODEL phải là file \.onnx/.test(sGs) && sGs.includes("if (!/\\.onnx$/i.test(m))"),
  'v11.42: thieuGi noi ro .pt vs .onnx + cach sua (ke ca khi file .pt co that)');
/* v11.43 — vap that 23/12: Nguyen bam chay fire_worker.py, cua so thoat luon (import cv2 truoc moi cong gac). */
kiem(sPy.indexOf('def _bat_worker_ngoai():') >= 0 && sPy.indexOf("if not _bat_worker_ngoai():") < sPy.indexOf('    import cv2')
  && /PCCC_WORKER_NGOAI/.test(sPy) && /KHONG CAN CHAY FILE NAY/.test(sPy),
  'v11.43: fire_worker.py co cong gac PCCC_WORKER_NGOAI TRUOC import cv2 (tu v10.90 khong can worker Python)');
kiem(/except ImportError as _loi_import:/.test(sPy) && /def _cho_enter_neu_cua_so\(\):/.test(sPy) && /sys\.stdin\.isatty\(\)/.test(sPy),
  'v11.43: thieu thu vien => noi ten + setup.cmd; chay tu cua so thi cho Enter (chu khong bien mat)');
kiem(/# PCCC_WORKER_NGOAI=1/.test(sEnvMau), '.env.example co PCCC_WORKER_NGOAI');

console.log('\n=== 12. v11.44 — chon nguoi/nhom nhan tu DANH SACH hoi thoai Zalo (Nguyen: "lay threadId o dau") ===');
kiem(/id="chChon"/.test(sFe) && /async function moChonHoiThoai\(body, threads, veThreads\)/.test(sFe) && /moChonHoiThoai\(body, threads, veThreads\)\)/.test(sFe),
  'nut 📋 Chon tu hoi thoai Zalo + ham mo + da gan su kien');
kiem(/apiGet\('\/api\/zalocanhan\/hoithoai'\)/.test(sFe) && /\/api\/zalocanhan\/hoithoai\?q=/.test(sFe) && !/router\.get\('\/zalo/.test(sRoute),
  'dung lai GET /api/zalocanhan/hoithoai (300 gan nhat + ?q= tim xa hon) — KHONG de route thu hai (§0.2)');
kiem(/function locHoiThoai\(ds, q\)/.test(sFe) && /boDau\(h\.TenHienThi\)\.includes\(k\)/.test(sFe) && /inp\.addEventListener\('input', ve\)/.test(sFe) && /ganTimSong\(inp,/.test(sFe),
  'loc ky tu bat ky, bo dau, loc NGAY khi go (input) + hoi may chu khi >= 2 ky tu (ganTimSong)');
kiem(/nguoiGui !== toi/.test(sFe) && /CHÍNH BẠN/.test(sFe), 'chi chon tu hoi thoai cua CHINH MINH (zalocanhan: khong ai doc hoi thoai nguoi khac, ke ca Admin)');
kiem(!/Lấy <code>threadId<\/code>: mở hội thoại/.test(sFe) && /Chọn từ hội thoại Zalo<\/b>/.test(sFe),
  'goi y SAI (thanh dia chi / nut Thong tin) da bo khoi HTML — kiem CU PHAP cua span cu; ghi chu trich lai cau cu la hop le (§2)');
kiem(!/thiếu PCCC_INTERNAL_KEY/.test(sFe) && /không cần <code>PCCC_INTERNAL_KEY<\/code>/.test(sFe), 'dong "Webhook worker" het do oan (khong con worker Python)');
kiem(/__kiem: \{ batCoi, tatCoi, dongPopup, locHoiThoai, tenHoiThoai \}/.test(sFe), 'xuat locHoiThoai/tenHoiThoai cho bo kiem');
/* Chay THAT hai ham thuan + boDau THAT cua common.js trong vm */
try {
  const vm = require('vm');
  const sCommon = doc('../frontend/js/common.js');
  const mBoDau = sCommon.match(/function boDau\(s\) \{[\s\S]*?\n\}/);
  const mTen = sFe.match(/function tenHoiThoai\(h\) \{[^\n]*\}/);
  const mLoc = sFe.match(/function locHoiThoai\(ds, q\) \{[\s\S]*?\n  \}/);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(mBoDau[0] + '\n' + mTen[0] + '\n' + mLoc[0] + '\nthis.locHoiThoai = locHoiThoai; this.tenHoiThoai = tenHoiThoai;', ctx);
  const ds = [
    { ThreadID: '111', LaNhom: true, TenHienThi: 'Nhóm Quản lý xưởng' },
    { ThreadID: '222', LaNhom: false, TenHienThi: 'Nguyễn Văn Quân', TenZalo: 'Quan Nguyen' },
    { ThreadID: '333', LaNhom: false, TenHienThi: null, TenZalo: 'Hoài', TenKhachHang: 'Cty ABC' },
    { ThreadID: '444', LaNhom: true, TenHienThi: 'Xưởng May Tận Gốc' }
  ];
  const ids = (q) => ctx.locHoiThoai(ds, q).map(x => x.ThreadID).join(',');
  kiem(ids('') === '111,222,333,444', 'loc rong => tat ca');
  kiem(ids('quan') === '111,222', 'loc "quan" (khong dau) => "Quản lý" + "Quân" (bo dau, ky tu bat ky giua chuoi)');
  kiem(ids('VĂN QU') === '222', 'loc "VĂN QU" (hoa, co dau) => Quân');
  kiem(ids('abc') === '333' && ids('hoai') === '333', 'loc theo ten khach gan + ten Zalo goc');
  kiem(ids('44') === '444' && ids('xyz') === '', 'loc theo threadId; khong khop => rong');
  kiem(ctx.tenHoiThoai(ds[2]) === 'Hoài' && ctx.tenHoiThoai({ ThreadID: '9' }) === '9', 'tenHoiThoai: TenHienThi > TenZalo > TenKhachHang > ThreadID');
} catch (e) { NO('chay that locHoiThoai: ' + e.message); }

console.log('\n=== 13. v11.45 — Telegram PCCC khong can nhom: lui ve TELEGRAM_CHAT_ID; chu mau trong .env = trong ===');
const sTg = doc('utils/telegram.js');
kiem(/function chatIdHopLe\(v\)/.test(sTg) && /chatIdHopLe\(process\.env\.TELEGRAM_CHAT_ID\) \|\| chatIdHopLe\(process\.env\.TELEGRAM_PCCC_GROUP_ID\)/.test(sTg),
  'telegram.js: chatIdHopLe; canh bao bao mat van CHAT_ID > PCCC_GROUP_ID');
kiem(/function telegramChatIdPccc\(\)/.test(sCH) && /hopLe\(process\.env\.TELEGRAM_PCCC_GROUP_ID\) \|\| hopLe\(process\.env\.TELEGRAM_CHAT_ID\)/.test(sCH) && /telegramEnvHong/.test(sCH),
  'pcccCauHinh: id PCCC = GROUP_ID (nhom) > CHAT_ID (chat rieng); bao .env hong');
kiem(/const chatId = pcccCauHinh\.telegramChatIdPccc\(\);/.test(sTB) && !/process\.env\.TELEGRAM_PCCC_GROUP_ID/.test(sTB),
  'guiTelegram lay id qua MOT ham (khong doc .env rieng nua)');
kiem(/telegramLaNhom/.test(sFe) && /không gọi điện được/.test(sFe) && !/TELEGRAM_BOT_TOKEN<\/code> \+ <code>TELEGRAM_PCCC_GROUP_ID/.test(sFe),
  'man Kenh bao: noi ro gui toi dau (nhom / chat rieng), bao .env chu mau, noi thang bot khong goi duoc');
try {
  const tg = require(path.join(G, 'utils/telegram.js'));
  const CH = require(path.join(G, 'utils/pcccCauHinh.js'));
  kiem(tg.chatIdHopLe('<id nhóm, dạng -100xxxxxxxxxx>') === '' && tg.chatIdHopLe(' -1001234567890 ') === '-1001234567890' && tg.chatIdHopLe('1440570515') === '1440570515' && tg.chatIdHopLe('@kenh_pccc') === '@kenh_pccc' && tg.chatIdHopLe('abc') === '',
    'chatIdHopLe: chu mau / chu thuong => trong; so am, so duong, @kenh => giu');
  const envCu = { g: process.env.TELEGRAM_PCCC_GROUP_ID, c: process.env.TELEGRAM_CHAT_ID, t: process.env.TELEGRAM_BOT_TOKEN };
  try {
    process.env.TELEGRAM_BOT_TOKEN = 'TOKEN-THU';
    process.env.TELEGRAM_PCCC_GROUP_ID = '<id nhóm, dạng -100xxxxxxxxxx>'; process.env.TELEGRAM_CHAT_ID = '1440570515';
    let tt = CH.trangThaiKenh();
    kiem(CH.telegramChatIdPccc() === '1440570515' && tt.telegram === true && tt.telegramLaNhom === false && tt.telegramEnvHong === true,
      '.env nhu may chu 23/12 (GROUP_ID chu mau, CHAT_ID rieng) => PCCC gui vao chat rieng + bao env hong');
    process.env.TELEGRAM_PCCC_GROUP_ID = '-1009';
    tt = CH.trangThaiKenh();
    kiem(CH.telegramChatIdPccc() === '-1009' && tt.telegramLaNhom === true && tt.telegramEnvHong === false && tg.cauHinh().chatId === '1440570515',
      'co nhom that => PCCC vao nhom; canh bao bao mat van CHAT_ID');
    delete process.env.TELEGRAM_PCCC_GROUP_ID; delete process.env.TELEGRAM_CHAT_ID;
    tt = CH.trangThaiKenh();
    kiem(CH.telegramChatIdPccc() === '' && tt.telegram === false && tg.cauHinh().chatId === '', 'khong co gi => "chua cau hinh" (bo qua em, khong "chat not found")');
  } finally {
    for (const [k, v] of [['TELEGRAM_PCCC_GROUP_ID', envCu.g], ['TELEGRAM_CHAT_ID', envCu.c], ['TELEGRAM_BOT_TOKEN', envCu.t]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
} catch (e) { NO('chay that telegram v11.45: ' + e.message); }

console.log('\n=== 14. v11.46 — kenh 5: GOI DIEN qua eSMS / SpeedSMS (chuong reo that; bot Telegram/Zalo khong goi duoc) ===');
const sGoi = doc('utils/pcccGoiDien.js');
kiem(/MakeCallTemplate_V2/.test(sGoi) && /json\/VoiceOTP/.test(sGoi) && /index\.php\/voice\/otp/.test(sGoi) && /VariableListStr/.test(sGoi),
  'ba API: eSMS template (TTS 3 bien), eSMS VoiceOTP, SpeedSMS voice/otp');
kiem(/require\('\.\/guiOtp'\)/.test(sGoi) && /SMS_API_KEY/.test(sGoi) && /PCCC_GOI_API_KEY/.test(sGoi),
  'dung chung chuanHoaSDT + khoa SMS_API_KEY/SMS_SECRET (hoac PCCC_GOI_*) — khong de cau hinh thu hai (§0.2)');
kiem(/boQua: 'dang-im'/.test(sGoi) && /lanGoiCuoi = Date\.now\(\)/.test(sGoi) && /RequestId/.test(sGoi), 'im lang toan cuc giua hai dot goi + RequestId chong goi trung 24h');
kiem(/goi: chuanGoi\(o\.goi\)/.test(sCH) && /function chuanGoi\(g\)/.test(sCH) && /soDienThoai: so\.slice\(0, 10\)/.test(sCH) && /goi: GOI_MAC_DINH/.test(sCH),
  'pcccCauHinh: goi {bat, nhaCungCap, soDienThoai<=10, imGiay, maSo, esmsTemplateId} + mac dinh');
kiem(/goiDien\(cb, ch\)/.test(sTB) && /return \{ trongApp, telegram, zalo, goi \};/.test(sTB) && /require\('\.\/pcccGoiDien'\)/.test(sTB),
  'phatTatCa: kenh 5 song song (nap luoi), khong chan kenh khac');
kiem(/router\.post\('\/cauhinh\/goithu', \.\.\.SUA, requireChucNang\('PCCC', 'cauhinh'\)/.test(sRoute) && /boQuaIm: true/.test(sRoute), 'route goi thu rieng (quyen sua Kenh bao), bo qua khoang im');
kiem(/id="chGoiBat"/.test(sFe) && /id="chGoiSo"/.test(sFe) && /id="chGoiTpl"/.test(sFe) && /id="chGoiMa"/.test(sFe) && /id="chGoiIm"/.test(sFe) && /id="chGoiThu"/.test(sFe)
  && /cauhinh\/goithu/.test(sFe) && /confirm\('Gọi thử tới/.test(sFe) && /coiBaoDong: body\.querySelector\('#chCoi'\)\.checked, goi, hoc, ai \}/.test(sFe),
  'man Kenh bao: muc Goi dien (bat, nha, so, mau, ma, im) + Goi thu co hoi lai + Luu gui goi');
kiem(/PCCC_GOI_API_KEY=/.test(sEnvMau) && /PCCC_GOI_SECRET=/.test(sEnvMau), '.env.example co PCCC_GOI_API_KEY / SECRET');
kiem(sBat.indexOf('set DS=!DS! backend\\utils\\pcccGoiDien.js\r\n') >= 0, '.bat co pcccGoiDien.js');

console.log('\n=== 22. v11.62 — Nguyen: "so sánh ảnh nếu giống báo giả thì bỏ qua" / "bỏ vùng đó … cũng ko được" — loc CHI THEO ANH, khop mau => IM HAN ===');
kiem(!/class="btn small secondary act-vung" data-id="\$\{r\.Id\}"/.test(sFe) && !/name="pcLtLop"/.test(sFe) && !/vungloaitru\/them/.test(sFe),
  'Lich su: KHONG con nut "Loai tru vung nay" (cu phap: khong nut act-vung theo r.Id, khong radio lop, khong goi route)');
kiem(!/vungloaitru\/them'/.test(sRoute) && !/req\.body\.hop/.test(sRoute), 'route them vung tu canh bao da bo (khong con doc req.body.hop)');
kiem(/class="btn small secondary act-vung" data-id="\$\{c\.Id\}"/.test(sFe) && /function moVungLoaiTru\(c, perm\)/.test(sFe) && /id="pcLoaiVungMoi"/.test(sFe),
  'tab Camera: hop ve vung TAY (v10.90) van con, co lop (v11.61) — chi cho vat dung yen');
kiem(/Chỉ dành cho vật <b>đứng yên<\/b>/.test(sFe) && /máy so ảnh, giống thì bỏ qua/.test(sFe), 'hop ve vung noi ro: chi cho vat dung yen; bao gia thuong => bam Bao gia (so anh)');
kiem(/window\.ChatNoiBo\.nghe\('pccc_tu_loc', \(\) => \{ try \{ if \(typeof lamTuoiLichSu === 'function'\) lamTuoiLichSu\(\); \}/.test(sFe) && !/toast\(`🛈 Tự lọc cảnh báo/.test(sFe),
  '🔴 khop mau bao gia => IM HAN tren man hinh: listener pccc_tu_loc chi goi lamTuoiLichSu, khong toast');
kiem(/let lamTuoiLichSu = null;/.test(sFe) && /lamTuoiLichSu = \(\) => \{ if \(document\.body\.contains\(body\)\) taiBang\(\); \};/.test(sFe), 'Lich su dang mo thi dong "Tu loc" tu hien (lam tuoi bang), khong mo thi khong lam gi');
kiem(/sẽ BỎ QUA \(không popup, không còi, không Telegram, không gọi\)/.test(sFe) && /máy đã nhớ hình này; lần sau thấy hình giống sẽ bỏ qua/.test(sFe),
  'Bao gia: prompt + toast noi ro "nho HINH nay => lan sau giong thi bo qua, chi ghi dong Tu loc; khoi/lua trong khac van bao"');
kiem(/const q = await thongBao\.phatTuLoc\(pool, cb\);/.test(sGs) && /hashVung/.test(sGsW) && /soKhop/.test(sGsW) && /phatTatCa\(pool, cb\)/.test(sGs),
  'duong loc THEO ANH (v11.54) giu nguyen: worker hash vung => soKhop mau => phatTuLoc (SSE nhe); khong khop => phatTatCa (bao to)');
kiem(/\?v=11\.62/.test(sIndex) && /\?v=11\.62/.test(sM), 'bump ?v=11.62 ca hai trang');

console.log('\n=== 21. v11.61 — vung loai tru THEO LOP (chi bo KHOI, LUA that van bao) + AI tu dong loi phai NHIN THAY ===');
{
  const vm = require('vm');
  const mZ = sRoute.match(/function chuanZones\(v\) \{[\s\S]*?\n\}/);
  kiem(!!mZ, 'cat duoc chuanZones');
  if (mZ) {
    const ctx = vm.createContext({ Array, Number, String, Math, JSON }); vm.runInContext(mZ[0] + '\n;__z = chuanZones;', ctx);
    const z = ctx.__z([[0.1, 0.2, 0.3, 0.4], [0.1, 0.2, 0.3, 0.4, 'smoke'], [0.5, 0.5, 0.6, 0.6, 'FIRE'], [0.5, 0.5, 0.6, 0.6, 'bay'], [0.9, 0.9, 0.8, 0.8, 'SMOKE'], [0.1, 0.1, 0.2]]);
    kiem(z.length === 4 && z[0].length === 4 && z[1].length === 5 && z[1][4] === 'SMOKE' && z[2][4] === 'FIRE' && z[3].length === 4, 'chuanZones: 4 so = moi lop; nhan smoke/FIRE giu (viet hoa); nhan la => bo nhan; x1>x2 / thieu so => bo vung', JSON.stringify(z));
    kiem(JSON.stringify(ctx.__z('[[0.1,0.2,0.3,0.4,"SMOKE"]]')) === '[[0.1,0.2,0.3,0.4,"SMOKE"]]', 'chuanZones nhan chuoi JSON tu CSDL, giu nhan');
  }
  const mW = sGsW.match(/function trongVungLoaiTru\(hop, zones, W, H, loai\) \{[\s\S]*?\n\}/);
  kiem(!!mW && /zones\.some\(z => \(!z\[4\] \|\| z\[4\] === loai\) && cx >= z\[0\]/.test(sGsW) && /trongVungLoaiTru\(d\.hop, cam\.IgnoreZones, mt\.width \|\| 1, mt\.height \|\| 1, d\.loai\)/.test(sGsW),
    'worker: vung co nhan chi bo phat hien CUNG LOP; call site truyen d.loai');
  if (mW) {
    const ctx = vm.createContext({}); vm.runInContext(mW[0] + '\n;__t = trongVungLoaiTru;', ctx);
    const zones = [[0, 0, 0.5, 0.5, 'SMOKE'], [0.5, 0.5, 1, 1]];
    kiem(ctx.__t([10, 10, 30, 30], zones, 100, 100, 'SMOKE') === true && ctx.__t([10, 10, 30, 30], zones, 100, 100, 'FIRE') === false, '🔴 vung "chi KHOI": khoi trong vung bi bo, LUA trong vung VAN BAO');
    kiem(ctx.__t([60, 60, 90, 90], zones, 100, 100, 'FIRE') === true && ctx.__t([60, 60, 90, 90], zones, 100, 100, 'SMOKE') === true, 'vung khong nhan: bo ca hai lop (nhu cu)');
    kiem(ctx.__t([10, 10, 30, 30], [], 100, 100, 'FIRE') === false && ctx.__t([10, 10, 30, 30], null, 100, 100, 'FIRE') === false, 'khong vung => khong bo');
  }
}
kiem(/\(len\(z\) < 5 or z\[4\] == loai\)/.test(sPy) && /trong_vung_loai_tru\(p\[2\], self\.cam\['zones'\], w, h, p\[0\]\)/.test(sPy), 'python worker ngoai: cung luat lop (p[0] = loai)');
kiem(!/req\.body\.loai/.test(sRoute), 'v11.61 route them vung nhan loai: DA BO cung route o v11.62 — phep kiem nguoc (§5)');
kiem(!/name="pcLtLop"/.test(sFe) && !/if \(!confirm\(`Thêm vùng loại trừ/.test(sFe), 'v11.61 hop chon lop o Lich su: DA BO o v11.62 (Nguyen: bo vung la khong duoc) — phep kiem nguoc (§5)');
kiem(/id="pcLoaiVungMoi"/.test(sFe) && /\.\.\.\(lopMoi \? \[lopMoi\] : \[\]\)/.test(sFe) && /z\.slice\(0, 4\)\.map\(v => v\.toFixed\(2\)\)/.test(sFe) && /chỉ khói/.test(sFe) && /zones = \(c\.IgnoreZones \|\| \[\]\)\.map\(z => z\.slice\(\)\);/.test(sFe),
  'hop ve vung: chon lop cho vung moi, chip/canvas hien lop, vung cu giu nhan (slice())');
kiem(/async function ghiAILoi\(pool, cb, e\)/.test(sGs) && /AI lỗi \(báo như thường\): /.test(sGs) && /tt\.aiCuoi = \{ luc: new Date\(\)\.toISOString\(\)\.slice\(0, 19\), ok: false, chu \};/.test(sGs) && /UPDATE CanhBaoChay SET AIKetLuan = @ai WHERE Id = @id/.test(sGs),
  'AI tu dong loi => ghi "AI loi (bao nhu thuong): …" vao dong + tt.aiCuoi');
kiem(/tt\.aiCuoi = \{ luc: new Date\(\)\.toISOString\(\)\.slice\(0, 19\), ok: true, ms: kq\.ms, chu: kq\.chu \};/.test(sGs) && /aiCuoi: tt\.aiCuoi \|\| null,/.test(sGs), 'AI tu dong OK => tt.aiCuoi ok + ms; trangThai() tra aiCuoi');
kiem(/ai\.aiCuoi = require\('\.\.\/utils\/pcccGiamSat'\)\.trangThai\(\)\.aiCuoi \|\| null;/.test(sRoute) && /AI tự động lần gần nhất/.test(sFe) && /ka\.aiCuoi/.test(sFe) && /AI lần gần nhất/.test(sFe), 'Kenh bao + dong trang thai: AI tu dong lan gan nhat OK/LOI');
try {
  const CH = require('./pcccCauHinh');
  kiem(CH.chuan({}).ai.hetGioGiay === 25 && CH.chuan({ ai: { hetGioGiay: 999 } }).ai.hetGioGiay === 90 && CH.chuan({ ai: { hetGioGiay: 1 } }).ai.hetGioGiay === 5, 'het gio AI: mac dinh 25 s, kep 5..90');
} catch (e) { NO('chay that chuanAI hetGio: ' + e.message); }
kiem(/max="90" value="\$\{Number\(a\.hetGioGiay\)\}"/.test(sFe) && /hetGioGiay: 25, model: ''/.test(sFe), 'o cho AI: max 90, mac dinh 25');

console.log('\n=== 20. v11.60 — (a) gio ghi CSDL bi UTC (lech -7h) tu v11.54; (b) GOM lan tu loc trung; (c) nut loai tru vung tu canh bao ===');
const sMig943 = doc('../database/migration_v943.sql');
const sSuaGio = doc('../database/sua_gio_canhbao_v1160.sql');
const sCaiDat20 = doc('../database/tao_file_cai_dat.js');
const sCaiDatDD20 = doc('../database/CAI_DAT_DAY_DU.sql');
/* (a) gio: KHONG con Date nao di qua driver o cot gio */
try {
  const GS = require('./pcccGiamSat');
  kiem(typeof GS.gioChuoi === 'function' && GS.gioChuoi(new Date(2026, 11, 26, 13, 20, 16)) === '2026-12-26 13:20:16' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(GS.gioChuoi('bay')),
    'gioChuoi: Date giờ máy => "2026-12-26 13:20:16" (khong qua UTC); gia tri bay => gio hien tai');
} catch (e) { NO('chay that gioChuoi: ' + e.message); }
kiem(/\.input\('luc', sql\.VarChar\(19\), gioChuoi\(luc\)\)/.test(sGs) && /gt = '@cam, @loai, @tc, @anh, CONVERT\(DATETIME2, @luc, 120\)'/.test(sGs) && !/sql\.DateTime2/.test(sGs),
  '🔴 ghiCanhBao: gio = CHUOI + CONVERT(DATETIME2, @luc, 120); khong con sql.DateTime2 trong pcccGiamSat (v11.54 dua Date => luu lech -7h)');
kiem(!/sql\.DateTime2, (new Date|luc\b)/.test(sRoute), 'routes/pccc: khong con tham so DateTime2 nhan Date');
kiem(/CREATE TABLE dbo\.CanhBaoChay_GioCu_v1160/.test(sSuaGio) && /JOIN dbo\.CanhBaoChay_GioCu_v1160 b ON b\.Id = c\.Id/.test(sSuaGio) && /WHERE c\.ThoiGianPhatHien = b\.ThoiGianPhatHienCu;/.test(sSuaGio)
  && /ABS\(DATEDIFF\(SECOND, y\.GioTenFile, y\.ThoiGianPhatHien\)\) <= 2/.test(sSuaGio) && /DATEADD\(HOUR, 7, b\.ThoiGianPhatHienCu\)/.test(sSuaGio) && !/\/\*/.test(sSuaGio) && /-d QLNoiBo/.test(sSuaGio),
  'sua_gio_canhbao_v1160.sql: nhan dong hong = gio luu TRUNG gio UTC trong ten file; sao luu truoc; UPDATE JOIN bang sao luu; +7h chi dong con gio cu (chay lai an toan); chi chu thich --');
/* (b) gom */
try {
  const CH = require('./pcccCauHinh');
  kiem(CH.chuan({}).hoc.gomPhut === 60 && CH.chuan({ hoc: { gomPhut: 1 } }).hoc.gomPhut === 5 && CH.chuan({ hoc: { gomPhut: 99999 } }).hoc.gomPhut === 1440 && CH.chuan({ hoc: { gomPhut: 'x' } }).hoc.gomPhut === 60,
    'cau hinh hoc.gomPhut: mac dinh 60, kep 5..1440, chu => 60');
} catch (e) { NO('chay that chuanHoc gomPhut: ' + e.message); }
kiem(/const gomTuLoc = new Map\(\);/.test(sGs) && /if \(g && Date\.now\(\) - g\.luc < gomMs\) \{/.test(sGs) && /UPDATE CanhBaoChay SET TuLocSoLan = ISNULL\(TuLocSoLan, 1\) \+ 1, TuLocLanCuoi = SYSDATETIME\(\) WHERE Id = @id/.test(sGs)
  && /xoaAnh\(m\.tenFile\); xoaAnh\(m\.anhGoc\);/.test(sGs) && /return \{ gom: true, Id: g\.id/.test(sGs) && /if \(cb && cb\.gom\) return \{ gom: true \};/.test(sGs),
  'giamSat: cung camera + cung mau trong cua so => UPDATE dem + xoa 2 anh + tra gom:true => phatSauKhiGhi khong phat gi');
kiem(/gomTuLoc\.set\(key, \{ id: ins\.Id, luc: Date\.now\(\) \}\);/.test(sGs) && /worker\.postMessage\(\{ kieu: 'im', cameraId: m\.cameraId, theoId: theo, den: Date\.now\(\) \+ gomMs \}\)/.test(sGs)
  && /if \(m\.kieu === 'tulocdem'\) \{ demTuLoc\(m\); return; \}/.test(sGs) && /async function demTuLoc\(m\)/.test(sGs) && /den: 0 \}\); return; \}/.test(sGs),
  'giamSat: ghi dong dau cua cua so => nho + bao worker "im" toi het cua so; worker dem => cong vao dong do; mat dong (restart) => bao worker thoi im');
kiem(/TuLocLanCuoi = SYSDATETIME\(\)/.test(sGs) && !/TuLocLanCuoi = @/.test(sGs), 'TuLocLanCuoi ghi bang SYSDATETIME() — khong Date qua driver');
{
  const iIm = sGsW.indexOf("bao({ kieu: 'tulocdem'"), iGoc = sGsW.indexOf('tenGoc = hocGia.tenGoc(ten); ghiAtomic('), iHash = sGsW.indexOf('hash = await hocGia.hashVung(r.buf, totNhat.hop);');
  kiem(iHash > 0 && iIm > iHash && iGoc > iIm && /const im = khop \? imTheo\.get\(cam\.Id\) : null;/.test(sGsW) && /if \(im && im\.theoId === khop\.id && bayGio < im\.den\) \{/.test(sGsW),
    'worker: bam hash TRUOC, dang "im" voi mau nay => chi dem (tulocdem) va return TRUOC khi ghi anh goc / ve khung');
  kiem(/if \(m\.kieu === 'im'\) \{ if \(Number\(m\.den\) > Date\.now\(\)\) imTheo\.set\(m\.cameraId, \{ theoId: m\.theoId, den: Number\(m\.den\) \}\); else imTheo\.delete\(m\.cameraId\); return; \}/.test(sGsW),
    'worker: tin "im" (den > now) => im; den = 0 => thoi im');
  kiem(/muc\.coolTo = bayGio \+ COOLDOWN_MS; muc\.lienTiep = \{ FIRE: 0, SMOKE: 0 \}; muc\.tt\.coolTo = muc\.coolTo;/.test(sGsW), 'worker: nhanh dem van dat cooldown (khong quay dien)');
}
/* (c) route + man hinh */
kiem(!/router\.put\('\/cameras\/:id\/vungloaitru\/them'/.test(sRoute) && /function chuanZones\(v\)/.test(sRoute), 'v11.60 route them vung tu canh bao: DA BO o v11.62 (chuanZones giu cho hop ve tay) — phep kiem nguoc (§5)');
kiem(/const COT_CB_V943 = `, c\.TuLocSoLan, CONVERT\(varchar\(19\), c\.TuLocLanCuoi, 120\) AS TuLocLanCuoi`;/.test(sRoute) && /\(\(await coV943\(pool\)\) \? COT_CB_V943 : ''\)/.test(sRoute), 'lich su tra TuLocSoLan / TuLocLanCuoi (chuoi CONVERT 120) khi co cot');
kiem(/lặp \$\{fmtNumber\(r\.TuLocSoLan\)\} lần/.test(sFe) && !/act-vung" data-id="\$\{r\.Id\}"/.test(sFe) && !/pt >= 50/.test(sFe)
  && /id="chHocGom"/.test(sFe) && /gomPhut: Number\(body\.querySelector\('#chHocGom'\)\.value\)/.test(sFe) && /gom ' \+ w\.soTuLocGom \+ ' lần lọc trùng/.test(sFe),
  'v11.60 UI: lap N lan + o gomPhut + dong trang thai gom GIU; nut Loai tru vung nay o Lich su DA BO (v11.62, §5)');
kiem(['TuLocSoLan INT NULL', 'TuLocLanCuoi DATETIME2 NULL'].every(c => sMig943.indexOf('ADD ' + c) > 0) && (sMig943.match(/IF COL_LENGTH\('dbo\.CanhBaoChay', '\w+'\) IS NULL/g) || []).length === 2 && !/\/\*/.test(sMig943),
  'migration_v943: 2 cot, gac COL_LENGTH, chi --');
/* Phu dinh theo CU PHAP (bang sao luu cua script sua du lieu), KHONG theo ten file — chu thich cua migration_v943 co nhac ten file do (§2). */
kiem(/'migration_v943 \(v11\.60\)', 'CanhBaoChay', 'TuLocSoLan'/.test(sKiemMig) && /'migration_v943\.sql'/.test(sCaiDat20) && /migration_v943/.test(sCaiDatDD20) && !/CREATE TABLE dbo\.CanhBaoChay_GioCu_v1160/.test(sCaiDatDD20),
  'kiem_cot_migration biet v943; CAI_DAT_DAY_DU gop v943 nhung KHONG gop file sua du lieu mot lan (khong co bang sao luu _GioCu_v1160 trong file cai)');
['database\\migration_v943.sql', 'database\\sua_gio_canhbao_v1160.sql'].forEach(f => kiem(sBat.indexOf('set DS=!DS! ' + f + '\r\n') >= 0, '.bat co ' + f));
{
  const vI = (sIndex.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1], vM = (sM.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1];
  kiem(!!vI && vI === vM && vI !== '11.57', 'index.html + m.html cung ?v= module.pccc.js, da bump khoi 11.57 (' + vI + ')');
}

console.log('\n=== 19. v11.56 — kiem_cot_migration.js: danh sach CAN_CO phai la mang cac mang 4 chuoi (vap that: thieu dau phay => undefined => .bat khong restart) ===');
try {
  const mCC = sKiemMig.match(/const CAN_CO = (\[[\s\S]*?\n\]);/);
  const ds = new Function('return ' + mCC[1])();
  const hong = ds.map((c, i) => (Array.isArray(c) && c.length === 4 && c.every(x => typeof x === 'string' && x)) ? null : i).filter(i => i != null);
  kiem(ds.length >= 29 && hong.length === 0, 'CAN_CO: ' + ds.length + ' dong, dong nao cung la mang 4 chuoi (khong co phan tu undefined do thieu dau phay)', 'hong @ ' + hong.join(','));
  kiem(ds.some(c => c[1] === 'CameraPCCC' && c[2] === 'RtspUrl') && ds.some(c => c[1] === 'CanhBaoChay' && c[2] === 'AnhHash'), 'dong CameraPCCC.RtspUrl (tung bi nuot) va CanhBaoChay.AnhHash co mat');
  kiem(/process\.exit\(2\);\s*\n\}\s*\n/.test(sKiemMig) && /const dongHong = CAN_CO\.map/.test(sKiemMig) && /process\.exit\(2\); \}\);/.test(sKiemMig), 'tu gac hinh dang danh sach truoc khi noi CSDL; sap/hong => thoat ma 2 (khac ma 1 = thieu cot that)');
} catch (e) { NO('chay that CAN_CO: ' + e.message); }
/* sBatGoc khai o muc 15 (nam SAU muc nay trong file) — doc rieng de khong vap TDZ (CLAUDE.md §2). */
const sBat19 = doc('../COPY_LEN_MAY_CHU.bat');
kiem(/if "!MIGLOI!"=="2" \(/.test(sBat19) && /bo kiem cot bi LOI/.test(sBat19) && /goto RESTART/.test(sBat19) && /^:RESTART\r?$/m.test(sBat19) && !/migration_v931\.sql"/.test(sBat19), '.bat Buoc 4a: ma 2 (bo kiem hong) => canh bao, VAN restart; ma 1 (thieu cot) moi dung; bo goi y cung "migration_v931"');
kiem(/call pm2 restart qlnoibo/.test(sBat19) && !/pm2 restart all/.test(sBat19), '.bat chi restart qlnoibo (Nguyen 24/12: pm2 con app qltuyendung) — khong con "pm2 restart all"');

console.log('\n=== 18. v11.55 — YOLO nhan model co DAU VAO CHU NHAT co dinh (bola23 yolov8n.onnx 512x640) ===');
try {
  const Y = require('./pcccYolo');
  kiem(JSON.stringify(Y.docKichVao({ shape: [1, 3, 512, 640] })) === '{"w":640,"h":512}' && JSON.stringify(Y.docKichVao({ dimensions: [1, 3, 640, 640] })) === '{"w":640,"h":640}', 'docKichVao: doc [1,3,H,W] tu shape (ort-common) hoac dimensions (ban cu)');
  kiem(Y.docKichVao({ shape: [1, 3, 'height', 'width'] }) === null && Y.docKichVao({ shape: [1, 3, 640] }) === null && Y.docKichVao(null) === null && Y.docKichVao({ shape: [1, 3, 8, 8] }) === null, 'ky hieu / thieu / qua nho => null (theo imgsz vuong nhu truoc)');
  const lb = Y.tinhLetterbox(800, 640, 640, 512);
  kiem(lb.ty === 0.8 && lb.nw === 640 && lb.nh === 512 && lb.dx === 0 && lb.dy === 0, 'letterbox 800x640 vao 640x512: co 0.8, khong le (dung ty le)', JSON.stringify(lb));
  const lb2 = Y.tinhLetterbox(1920, 1080, 640, 512);
  kiem(Math.abs(lb2.ty - 1 / 3) < 1e-9 && lb2.nw === 640 && lb2.nh === 360 && lb2.dx === 0 && lb2.dy === 76, 'letterbox 1920x1080 vao 640x512: co 1/3, dem tren/duoi 76', JSON.stringify(lb2));
  const lb3 = Y.tinhLetterbox(1920, 1080, 640, 640);
  kiem(lb3.nh === 360 && lb3.dy === 140 && lb3.dx === 0, 'vuong 640: y het cong thuc cu (dem 140) — PCCC khong doi hanh vi', JSON.stringify(lb3));
  /* toa do tra ve anh goc: hop (cx,cy,w,h) tren khung 640x512 cua anh 1920x1080 */
  const bd = Object.assign({ W: 1920, H: 1080 }, lb2);
  /* [1, 5, 8]: 5 kenh (cx, cy, w, h, diem lop 0) x 8 hop — hop 0 la hop thu, 7 hop con lai diem 0 (bi bo). hauXuLy nhan dang chieu bang 'kenh < so hop'. */
  const out = new Float32Array(5 * 8); out[0] = 320; out[8] = 256; out[16] = 64; out[24] = 32; out[32] = 0.9;
  const ds = Y.hauXuLy(out, [1, 5, 8], 0.5, bd, 0.45);
  kiem(ds.length === 1 && Math.round(ds[0].hop[0]) === 864 && Math.round(ds[0].hop[1]) === 492 && Math.round(ds[0].hop[2]) === 1056 && Math.round(ds[0].hop[3]) === 588, 'hauXuLy voi le chu nhat: hop ve dung anh goc (bo dem doc 76 roi chia 1/3)', JSON.stringify(ds[0] && ds[0].hop.map(Math.round)));
} catch (e) { NO('chay that docKichVao/tinhLetterbox: ' + e.message); }
kiem(/kichVao = docKichVao\(s\.inputMetadata && s\.inputMetadata\[0\]\);/.test(sYolo) && /const kichW = kichVao \? kichVao\.w : \(o\.imgsz \|\| 640\), kichH = kichVao \? kichVao\.h : \(o\.imgsz \|\| 640\);/.test(sYolo) && /new ort\.Tensor\('float32', bd\.data, \[1, 3, kichH, kichW\]\)/.test(sYolo),
  'suyLuan: model khai dau vao co dinh => tensor [1,3,H,W] theo model; khong thi vuong imgsz nhu truoc');
kiem(/const raDims = ra && \(ra\.shape \|\| ra\.dimensions\);/.test(sYolo) && /\{ ty, nw, nh, dx, dy \} = tinhLetterbox\(W, H, kichW, kichH\)/.test(sYolo) && /top: dy, bottom: kichH - nh - dy, left: dx, right: kichW - nw - dx/.test(sYolo),
  'so lop doc tu shape/dimensions; letterbox chu nhat dem dung bon canh');

console.log('\n=== 17. v11.54 — HOC BAO GIA THEO HINH (khong theo cho) + AI XAC MINH truoc khi bao (Nguyen 24/12: "A+C") ===');
const sHoc = doc('utils/pcccHocGia.js');
const sAI = doc('utils/pcccAI.js');
const sMig941 = doc('../database/migration_v941.sql');
const sCaiDat = doc('../database/tao_file_cai_dat.js');
const sCaiDatDD = doc('../database/CAI_DAT_DAY_DU.sql');
const sAiCH = doc('utils/aiAudit/cauHinh.js');
const sKvAI = doc('utils/kiemVaiAI.js');
kiem(!!sHoc && !!sAI && !!sMig941, 'co pcccHocGia.js, pcccAI.js, migration_v941.sql');
/* 17a. nho bao gia — ham thuan, chay that */
try {
  const HG = require('./pcccHocGia');
  kiem(HG.chuanHash(' ABCDEF0123456789 ') === 'abcdef0123456789' && HG.chuanHash('xyz') === '' && HG.chuanHash(null) === '', 'chuanHash: 16 hex thuong, sai => rong');
  const ds = [{ id: 1, hash: '0000000000000007', cameraId: 2 }, { id: 2, hash: '0000000000000001', cameraId: 9 }, { id: 3, hash: 'ffffffffffffffff' }, { id: 4, hash: 'hong' }];
  const k = HG.soKhop('0000000000000000', ds, 10);
  kiem(!!k && k.id === 2 && k.khac === 1 && k.cameraId === 9, 'soKhop: lay mau GAN NHAT (khac 1 bit) — khong xet camera, khong xet cho', JSON.stringify(k));
  kiem(HG.soKhop('0000000000000000', ds, 0) === null && HG.soKhop('0000000000000001', ds, 0).id === 2, 'nguong 0 = chi khop y het');
  kiem(HG.soKhop('f0f0f0f0f0f0f0f0', ds, 10) === null && HG.soKhop('bay', ds, 10) === null && HG.soKhop('0000000000000000', [], 10) === null, 'khong mau nao gan (f0f0... cach moi mau >= 32 bit) / hash hong / danh sach rong => null');
  kiem(HG.soKhop('0000000000000000', ds, 99).id === 2 && HG.soKhop('0000000000000000', ds, 'x').id === 2, 'nguong kep 0..64, chu => 10');
  kiem(HG.tenGoc('alert_3_20261224093744.jpg') === 'goc_3_20261224093744.jpg' && HG.tenGoc('') === '', 'ten anh goc: alert_ => goc_');
  kiem(JSON.stringify(HG.hopTyLe([192, 108, 384, 216], 1920, 1080)) === '[0.1,0.1,0.2,0.2]' && HG.hopTyLe([1, 2, 3], 10, 10) === null, 'hopTyLe: pixel => ty le 0..1 (3 so le), hop sai => null');
} catch (e) { NO('chay that pcccHocGia: ' + e.message); }
/* 17b. AI — ham thuan, chay that */
try {
  const AI = require('./pcccAI');
  const j = AI.phanTichJson('Kết quả:\n```json\n{"coChay": false, "coKhoi": false, "tinCay": 0.92, "lyDo": "áo đỏ trên bàn"}\n```');
  kiem(j.coChay === false && j.coKhoi === false && j.tinCay === 0.92 && j.lyDo === 'áo đỏ trên bàn', 'phanTichJson: JSON trong ``` + chu thua');
  const q1 = AI.quyetDinh(j, 0.7);
  kiem(q1.loc === true && q1.chu === 'AI: không thấy lửa/khói (0.92) — áo đỏ trên bàn', 'quyetDinh: khong lua, khong khoi, chac 0.92 >= 0.7 => HA CAP', q1.chu);
  kiem(AI.quyetDinh({ coChay: true, coKhoi: false, tinCay: 0.95, lyDo: 'lửa thật' }, 0.7).loc === false && /AI: có lửa \(0\.95\)/.test(AI.quyetDinh({ coChay: true, coKhoi: false, tinCay: 0.95 }, 0.7).chu), 'AI noi CO lua => khong ha cap, chu "có lửa"');
  kiem(AI.quyetDinh({ coChay: false, coKhoi: false, tinCay: 0.6 }, 0.7).loc === false && AI.quyetDinh({ coChay: false, coKhoi: true, tinCay: 0.99 }, 0.7).loc === false && /có khói/.test(AI.quyetDinh({ coChay: false, coKhoi: true, tinCay: 0.99 }, 0.7).chu),
    '🔴 khong chac (0.6 < 0.7) hay co khoi => KHONG ha cap');
  kiem(AI.quyetDinh({ coChay: false, coKhoi: false, tinCay: 0.6 }, 0.2).loc === true && AI.quyetDinh({ coChay: false, coKhoi: false, tinCay: 0.4 }, 0.2).loc === false && AI.quyetDinh(null, 0.7).loc === false, 'nguong kep >= 0.5 (0.2 => 0.5); khong ket qua => khong ha cap');
  kiem(AI.phanTichJson('{"coChay":"true","coKhoi":0,"tinCay":"1.7"}').coChay === true && AI.phanTichJson('{"coChay":"true","coKhoi":0,"tinCay":"1.7"}').tinCay === 1 && AI.phanTichJson('{}').tinCay === 0, 'phanTichJson: chu "true" => true, tinCay kep 0..1, thieu => 0');
  let nem = false; try { AI.phanTichJson('xin lỗi tôi không thể'); } catch (e) { nem = /không trả JSON/.test(e.message); }
  kiem(nem, 'AI tra chu thuong => NEM (nguoi goi fail-open => bao to)');
  kiem(/ngang 10%–30%, dọc 20%–40%/.test(AI.cauHoi({ LoaiCanhBao: 'FIRE', DoTinCay: 0.66, TenCamera: 'Kênh 2' }, [10, 20, 30, 40])) && /LỬA với độ tin cậy 66%/.test(AI.cauHoi({ LoaiCanhBao: 'FIRE', DoTinCay: 0.66 }, null)) && /trong khung màu/.test(AI.cauHoi({}, 'khung')) && /KHÓI/.test(AI.cauHoi({ LoaiCanhBao: 'SMOKE' })),
    'cauHoi: vung theo %, loai, do tin cay, "trong khung mau" khi anh da ve khung');
  kiem(/Trả lời CHỈ bằng MỘT JSON/.test(AI.HE_THONG) && /màu đỏ, cam, vàng/.test(AI.HE_THONG) && /không chắc thì để tinCay thấp/.test(AI.HE_THONG), 'prompt he thong: ep JSON, ke ro cac thu hay nham (ao do...), khong chac thi noi khong chac');
} catch (e) { NO('chay that pcccAI: ' + e.message); }
/* 17c. cau hinh */
try {
  const CH = require('./pcccCauHinh');
  const c0 = CH.chuan({});
  kiem(c0.hoc.bat === true && c0.hoc.nguongKhac === 10 && c0.hoc.soNgay === 30 && c0.ai.bat === true && c0.ai.nguongTinCay === 0.7 && c0.ai.hetGioGiay === 25 && c0.ai.model === '', 'mac dinh: hoc bat, 10 bit, 30 ngay; AI bat, chac 0.7, 25 s (v11.61: 15 → 25) (Nguyen chap nhan gui anh ra AI)');
  const c1 = CH.chuan({ hoc: { bat: false, nguongKhac: 99, soNgay: 0 }, ai: { bat: false, nguongTinCay: 0.2, hetGioGiay: 999, model: 'gemini-2.5 flash!' } });
  kiem(c1.hoc.bat === false && c1.hoc.nguongKhac === 32 && c1.hoc.soNgay === 1 && c1.ai.bat === false && c1.ai.nguongTinCay === 0.5 && c1.ai.hetGioGiay === 90 && c1.ai.model === 'gemini-2.5flash', 'kep: bit 0..32, ngay 1..365, chac 0.5..1, gio 5..90 (v11.61), model chi ky tu an toan', JSON.stringify([c1.hoc, c1.ai]));
  kiem(!!c0.goi && Array.isArray(c0.zaloThreads) && c0.coiBaoDong === true, 'khong lam hong cau hinh cu (goi, zalo, coi)');
} catch (e) { NO('chay that pcccCauHinh v11.54: ' + e.message); }
/* 17d. worker */
kiem(/let hocGia = null;\s*\n\s*try \{ hocGia = require\('\.\/pcccHocGia'\); \}/.test(sGsW) && /m\.kieu === 'maugia'/.test(sGsW) && /hash = await hocGia\.hashVung\(r\.buf, totNhat\.hop\);/.test(sGsW) && /if \(hocBat\) khop = hocGia\.soKhop\(hash, mauGia, NGUONG_KHAC\);/.test(sGsW),
  'worker: nap pcccHocGia (thieu file => chay nhu cu), nhan mau qua tin "maugia", bam VUNG tren anh GOC r.buf (chua ve khung), so khi hoc bat');
kiem(/tenGoc = hocGia\.tenGoc\(ten\); ghiAtomic\(path\.join\(THU_MUC_ANH, tenGoc\), r\.buf\);/.test(sGsW) && /tuLocTheoId: khop \? khop\.id : null, khacBit: khop \? khop\.khac : null/.test(sGsW) && /hop: hocGia \? hocGia\.hopTyLe\(totNhat\.hop, W, H\) : null/.test(sGsW),
  'worker: ghi anh goc goc_*.jpg, bao ve luong chinh kem hash + hop ty le + tuLocTheoId (khop VAN bao ve de ghi lich su)');
kiem(!/require\('\.\.\/db'\)/.test(sGsW) && !/require\(['"]mssql['"]\)/.test(sGsW), 'worker van KHONG dung SQL (mau do luong chinh day sang)');
/* 17e. giam sat (luong chinh) */
kiem(/async function ghiCanhBao\(pool, m\)/.test(sGs) && /async function phatSauKhiGhi\(pool, cb\)/.test(sGs) && /const cb = await ghiCanhBao\(pool, m\);\s*\n\s*if \(cb\) await phatSauKhiGhi\(pool, cb\);/.test(sGs),
  'giamSat: GHI va PHAT tach hai ham, nhanCanhBao di qua ca hai');
kiem(/if \(cb\.TuLoc\) \{\s*\n\s*const q = await thongBao\.phatTuLoc\(pool, cb\);/.test(sGs) && /return \{ tuLoc: true, trongApp: q \};/.test(sGs), 'giamSat: khop mau => CHI phatTuLoc (bao nhe) roi return — khong phatTatCa');
kiem(/ch\.ai\.bat && cb\.Id > 0 && \(await coCotV941\(pool\)\)/.test(sGs) && /const kq = await pcccAI\.xacMinh\(pool, \{ buffer: anh\.buffer, mime: anh\.mime, vung \}, cb, ch\.ai\);/.test(sGs) && /if \(kq\.loc\) \{[\s\S]*?phatTuLoc\(pool, cb\)[\s\S]*?return \{ tuLoc: true, ai: kq/.test(sGs),
  'giamSat: AI bat + co cot => xacMinh; AI noi KHONG va chac => phatTuLoc + return');
/* v11.61: catch ghi them ghiAILoi (de nguoi dung thay ly do) nhung VAN roi xuong phatTatCa — phep kiem doi theo hinh dang moi (§5). */
kiem(/catch \(e\) \{\s*\n\s*console\.error\(`\[pccc\] #\$\{cb\.Id\} AI xác minh lỗi — báo như thường:`, e\.message\);\s*\n\s*await ghiAILoi\(pool, cb, e\);[^\n]*\n\s*\}\s*\n\s*\}\s*\n\s*const kq = await thongBao\.phatTatCa\(pool, cb\);/.test(sGs),
  '🔴 FAIL-OPEN: AI loi / het gio / chua khoa => catch (ghi ly do) => roi xuong phatTatCa (bao to)');
kiem(/const goc = thongBao\.docAnh\(cb\.AnhGoc\);\s*\n\s*const anh = goc \|\| thongBao\.docAnh\(cb\.DuongDanAnh\);/.test(sGs) && /\(goc \? null : 'khung'\)/.test(sGs), 'giamSat: AI xem anh GOC; khong co (worker ngoai) thi anh co khung + noi "trong khung mau"');
kiem(/NguoiXacNhan IS NOT NULL AND AnhHash IS NOT NULL AND BoMau = 0/.test(sGs) && /ThoiGianXacNhan >= DATEADD\(day, -@ngay, SYSDATETIME\(\)\)/.test(sGs) && /SELECT TOP 500 Id, CameraId, AnhHash FROM CanhBaoChay/.test(sGs),
  'mau = dong NGUOI xac nhan Bao gia (khong lay dong may tu loc), co hash, chua bo, trong N ngay, toi da 500');
kiem(/worker\.postMessage\(\{ kieu: 'maugia', ds: m\.ds, nguong: ch\.hoc \? ch\.hoc\.nguongKhac : 10, bat: tt\.hocBat \}\)/.test(sGs) && /\n  napMauGiaVaoWorker\(\);\n\}/.test(sGs) && /function lamTuoiMauGia\(\) \{ return napMauGiaVaoWorker\(\); \}/.test(sGs),
  'giamSat: day mau sang worker cung nhip 5 phut voi camera + lamTuoiMauGia cho route goi ngay');
kiem(/COL_LENGTH\('dbo\.CanhBaoChay','AnhHash'\) AS a, COL_LENGTH\('dbo\.CanhBaoChay','BoMau'\) AS b/.test(sGs) && /if \(co941\) \{/.test(sGs) && /cot \+= ', AnhHash, Hop, AnhGoc, TuLoc, TuLocTheoId'/.test(sGs) && /sql\.Char\(16\), hash/.test(sGs),
  'giamSat: do cot v941 TRUOC khi ghi (§0.1-3) — thieu thi INSERT nhu cu; hash ghi CHAR(16) sau chuan hoa');
kiem(/module\.exports = \{ batDau, dung, trangThai, lamTuoiCamera, lamTuoiMauGia, thieuGi, duongModel, ghiCanhBao, phatSauKhiGhi, dsMauGia, coCotV941, coCotV943, gioChuoi \};/.test(sGs), 'giamSat xuat ghiCanhBao / phatSauKhiGhi / dsMauGia / coCotV941 / lamTuoiMauGia (+ v11.60: coCotV943, gioChuoi)');
/* 17f. route */
kiem(/const cb = await gs\.ghiCanhBao\(pool, \{ cameraId, loai, doTinCay, tenFile, luc, hash: b\.hash, hop: b\.hop, anhGoc: b\.anhGoc \? path\.basename\(String\(b\.anhGoc\)\) : null \}\);/.test(sRoute) && !/INSERT INTO CanhBaoChay/.test(sRoute),
  'route /alert (worker ngoai): ghi qua gs.ghiCanhBao — KHONG con INSERT rieng trong route (§0.2)');
kiem(/UPDATE m SET m\.BoMau = 1 FROM CanhBaoChay m JOIN CanhBaoChay c ON c\.TuLocTheoId = m\.Id WHERE c\.Id = @id AND m\.BoMau = 0/.test(sRoute) && /if \(laThat\) \{/.test(sRoute) && /gs\.lamTuoiMauGia\(\);/.test(sRoute),
  'confirm: Chay that tren dong bi tu loc => BO mau da khop (BoMau = 1); moi xac nhan => nap lai mau ngay');
{
  const a = sRoute.indexOf("router.post('/alerts/:id/ai'");
  const than = a > 0 ? sRoute.slice(a, sRoute.indexOf('\n});', a)) : '';
  kiem(a > 0 && /\.\.\.SUA, requireChucNang\('PCCC', 'lichsu'\)/.test(than) && /UPDATE CanhBaoChay SET AIKetLuan = @ai WHERE Id = @id/.test(than) && !/TuLoc = /.test(than) && /thongBao\.docAnh\(r\.AnhGoc\)/.test(than),
    'POST /alerts/:id/ai: hoi AI tay tren anh da luu (uu tien anh goc) — chi ghi AIKetLuan, KHONG doi TuLoc / trang thai');
}
kiem(/' AND c\.TuLoc IS NULL'/.test(sRoute) && /trangThai === 'tuloc'/.test(sRoute) && /c\.TuLoc IS NOT NULL/.test(sRoute), '/alerts/moi KHONG keo dong tu loc len popup; /alerts loc duoc "tuloc"');
kiem(/const COT_CB_V941 = `, c\.TuLoc, c\.TuLocTheoId, c\.AIKetLuan, c\.AnhGoc, c\.Hop, c\.BoMau`;/.test(sRoute) && /async function cotCB\(pool\)/.test(sRoute) && /req\.query\.goc === '1'/.test(sRoute), 'cot v941 chi them khi co; ?goc=1 xem anh goc');
kiem(/\{ hoc, ai \}/.test(sRoute) && /dsMauGia\(pool, ch\)/.test(sRoute) && /pcccAI'\)\.trangThai\(pool, ch\.ai && ch\.ai\.model\)/.test(sRoute) && /lamTuoiMauGia\(\); \} catch \(e\)/.test(sRoute), 'GET /cauhinh tra so mau + AI co khoa (khong tra khoa); PUT /cauhinh xong nap lai mau');
/* 17g. thong bao */
{
  const m = sTB.match(/async function phatTuLoc\(pool, cb\) \{[\s\S]*?\n\}/);
  kiem(!!m && /'pccc_tu_loc'/.test(m[0]) && !/guiPush|fetch\(|guiTin|goiTatCa|phatTatCa/.test(m[0]), 'phatTuLoc: CHI SSE pccc_tu_loc — khong push, khong Telegram / Zalo / goi');
  kiem(/aiKetLuan: cb\.AIKetLuan \|\| null/.test(sTB) && /cb\.AIKetLuan \? `🤖 \$\{cb\.AIKetLuan\}` : null/.test(sTB) && /\]\.filter\(Boolean\)\.join\('\\n'\)/.test(sTB) && /phatTuLoc, /.test(sTB),
    'bao to: ket luan AI (khi AI noi CO chay) di kem popup + Telegram + Zalo; xuat phatTuLoc');
}
/* 17h. man hinh */
/* v11.62: v11.54 cho toast nhe; Nguyen 26/12 "giong bao gia thi bo qua" => IM HAN. Phep kiem NGUOC (§5): listener con, toast het. */
kiem(/window\.ChatNoiBo\.nghe\('pccc_tu_loc'/.test(sFe) && !/toast\(`🛈 Tự lọc cảnh báo/.test(sFe), 'man hinh: tu loc => v11.54 toast nhe, v11.62 IM HAN (khong popup, khong coi, khong toast)');
kiem(/d\.aiKetLuan \? `<div[^`]*🤖 \$\{escapeHtml\(d\.aiKetLuan\)\}/.test(sFe) && /<option value="tuloc">/.test(sFe) && /class="badge" style="background:#eceff1;color:#455a64;">Tự lọc<\/span>/.test(sFe) && /\(mẫu đã bỏ\)/.test(sFe) && /act-ai/.test(sFe) && /alerts\/\$\{b\.dataset\.id\}\/ai/.test(sFe) && /anh\?goc=1/.test(sFe) && /máy đã lọc nhầm/.test(sFe),
  'man hinh: popup co dong AI; lich su loc "Tu loc", badge Tu loc + ly do, "(mau da bo)", "may da loc nham", nut Hoi AI, link anh goc');
kiem(['chHocBat', 'chHocNguong', 'chHocNgay', 'chAiBat', 'chAiNguong', 'chAiGio', 'chAiModel'].every(id => sFe.indexOf('id="' + id + '"') > 0) && /migration_v941\.sql/.test(sFe) && /coiBaoDong: body\.querySelector\('#chCoi'\)\.checked, goi, hoc, ai \}/.test(sFe),
  'man Kenh bao: muc Hoc bao gia & AI (7 o) + nhac migration_v941 + Luu gui hoc/ai');
kiem(/nhớ ' \+ w\.soMauGia \+ ' mẫu báo giả/.test(sFe) && /soMauGia: tt\.soMauGia/.test(sGs) && /chưa chạy migration_v941/.test(sFe), 'dong trang thai giam sat: nho N mau, AI xac minh, nhac migration');
/* 17i. migration + cai dat + .bat + ?v= */
kiem(['AnhHash CHAR(16)', 'Hop NVARCHAR(100)', 'AnhGoc NVARCHAR(260)', 'TuLoc NVARCHAR(200)', 'TuLocTheoId INT', 'AIKetLuan NVARCHAR(500)', 'BoMau BIT NOT NULL CONSTRAINT DF_CanhBaoChay_BoMau DEFAULT 0'].every(c => sMig941.indexOf('ADD ' + c) > 0) && (sMig941.match(/IF COL_LENGTH\('dbo\.CanhBaoChay', '\w+'\) IS NULL/g) || []).length === 7,
  'migration_v941: 7 cot, moi cot gac COL_LENGTH (chay lai an toan)');
kiem(!/\/\*/.test(sMig941) && /-d QLNoiBo/.test(sMig941) && /RAISERROR\(N'Chua co bang CanhBaoChay/.test(sMig941), 'migration_v941: chi chu thich --, nhac -d QLNoiBo, gac bang');
kiem(/'migration_v941 \(v11\.54\)', 'CanhBaoChay', 'AnhHash'/.test(sKiemMig) && /'migration_v941 \(v11\.54\)', 'CanhBaoChay', 'BoMau'/.test(sKiemMig), 'kiem_cot_migration biet v941');
kiem(/'migration_v941\.sql'/.test(sCaiDat) && /migration_v941/.test(sCaiDatDD), 'tao_file_cai_dat BO_SUNG + CAI_DAT_DAY_DU.sql da gop v941');
kiem(/async function nhaVaModel\(pool, modelOverride\)/.test(sAiCH) && /nhaVaModel, MODEL_GEMINI/.test(sAiCH) && /aiCauHinh\.nhaVaModel\(pool, o\.modelOverride\)/.test(sKvAI) && !/const k = await aiCauHinh\.khoaThat\(pool\);/.test(sKvAI),
  'chon nha / khoa / model doi ve aiAudit/cauHinh.nhaVaModel — kiemVaiAI va pcccAI dung chung (§0.2)');
['backend\\utils\\pcccHocGia.js', 'backend\\utils\\pcccAI.js', 'database\\migration_v941.sql', 'backend\\utils\\aiAudit\\cauHinh.js', 'backend\\utils\\kiemVaiAI.js', 'database\\CAI_DAT_DAY_DU.sql', 'backend\\utils\\kiem_cot_migration.js', 'database\\tao_file_cai_dat.js', 'backend\\utils\\pcccCauHinh.js', 'backend\\utils\\pcccGiamSat.worker.js', 'backend\\utils\\pcccGiamSat.js', 'backend\\utils\\pcccThongBao.js', 'backend\\routes\\pccc.js', 'frontend\\js\\module.pccc.js']
  .forEach(f => kiem(sBat.indexOf('set DS=!DS! ' + f + '\r\n') >= 0, '.bat co ' + f));
{
  const vI = (sIndex.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1], vM = (sM.match(/module\.pccc\.js\?v=([\d.]+)/) || [])[1];
  kiem(!!vI && vI === vM && vI !== '11.46', 'index.html + m.html cung ?v= module.pccc.js, da bump khoi 11.46 (' + vI + ')');
}
/* 17j. BAT DONG BO — chay that hashVung (can sharp) va xacMinh (nhaCungCap / cauHinh gia qua require.cache). Muc 14 doi hen17 xong moi tong ket. */
const hen17 = (async () => {
  try {
    const sharp = require('sharp');
    const HG = require('./pcccHocGia');
    const PT = require('./kiemVaiPhanTich');
    const o = (w, h, r, g, b) => sharp({ create: { width: w, height: h, channels: 3, background: { r, g, b } } }).png().toBuffer();
    /* "cai ao do co soc ngang" 60x60 */
    const vat = await sharp(await o(60, 60, 200, 30, 30)).composite([{ input: await o(60, 12, 250, 250, 250), left: 0, top: 24 }]).png().toBuffer();
    const nen = async (v, left, top) => sharp(await o(320, 240, 120, 120, 120)).composite([{ input: v, left, top }]).jpeg({ quality: 90 }).toBuffer();
    const anhA = await nen(vat, 40, 30), anhB = await nen(vat, 220, 160);
    const hA = await HG.hashVung(anhA, [40, 30, 100, 90]), hB = await HG.hashVung(anhB, [220, 160, 280, 220]);
    kiem(/^[0-9a-f]{16}$/.test(hA) && PT.hamming(hA, hB) <= 4, `🔴 CHUNG MINH "theo hinh, khong theo cho": cung vat o hai cho khac nhau => hash gan nhau (khac ${PT.hamming(hA, hB)} bit)`);
    const vatKhac = await sharp(await o(60, 60, 30, 30, 200)).composite([{ input: await o(12, 60, 255, 255, 255), left: 24, top: 0 }]).png().toBuffer();
    const hC = await HG.hashVung(await nen(vatKhac, 40, 30), [40, 30, 100, 90]);
    kiem(PT.hamming(hA, hC) > 10, `vat khac (soc doc thay vi soc ngang) o CUNG cho => hash khac han (${PT.hamming(hA, hC)} bit) — khong lam dung theo cho`);
    const mau = [{ id: 12, hash: hA }];
    kiem(!!HG.soKhop(hB, mau, 10) && HG.soKhop(hB, mau, 10).id === 12 && HG.soKhop(hC, mau, 10) === null, 'soKhop voi hash that: vat cu cho moi => khop #12, vat khac => khong');
    kiem(/^[0-9a-f]{16}$/.test(await HG.hashVung(anhA, null)), 'khong co hop => bam ca anh, van ra 16 hex');
  } catch (e) { NO('chay that hashVung (can sharp): ' + e.message); }
  try {
    const AI = require('./pcccAI');
    const Module = require('module');
    const pNcc = require.resolve('./aiAudit/nhaCungCap'), pCh = require.resolve('./aiAudit/cauHinh');
    const cuNcc = require.cache[pNcc], cuCh = require.cache[pCh];
    const gia = (p, exports) => { const m = new Module(p); m.filename = p; m.loaded = true; m.exports = exports; require.cache[p] = m; return m; };
    const goiDa = [];
    const mNcc = gia(pNcc, { goi: async (ten, o) => { goiDa.push({ ten, o }); return { vanBan: '{"coChay": false, "coKhoi": false, "tinCay": 0.9, "lyDo": "cuộn vải cam"}', ms: 5, token: 1 }; } });
    gia(pCh, { nhaVaModel: async (pool, md) => ({ ten: 'gemini', apiKey: 'K', model: md || 'gemini-thu' }) });
    try {
      const kq = await AI.xacMinh(null, { buffer: Buffer.from('anh'), mime: 'image/jpeg', vung: [1, 2, 3, 4] }, { LoaiCanhBao: 'SMOKE', DoTinCay: 0.7, TenCamera: 'K2' }, { nguongTinCay: 0.7, hetGioGiay: 15, model: '' });
      kiem(kq.loc === true && kq.nha === 'gemini' && kq.model === 'gemini-thu' && goiDa.length === 1 && goiDa[0].o.anh.buffer.length === 3 && goiDa[0].o.maxOutputTokens === 512 && /KHÓI/.test(goiDa[0].o.noiDung) && goiDa[0].o.apiKey === 'K',
        'xacMinh: goi nhaCungCap.goi(ten, {model, apiKey, heThong, noiDung, anh}) => loc + nha/model/ms', JSON.stringify(kq));
      const kq2 = await AI.xacMinh(null, { buffer: Buffer.from('x') }, {}, { model: 'gpt-x', nguongTinCay: 0.95 });
      kiem(kq2.model === 'gpt-x' && kq2.loc === false, 'model rieng cua PCCC thang model AI ra soat; chac 0.9 < 0.95 => khong ha cap');
      mNcc.exports.goi = async () => { throw new Error('quota'); };
      let loiAI = ''; try { await AI.xacMinh(null, { buffer: Buffer.from('x') }, {}, {}); } catch (e) { loiAI = e.message; }
      kiem(loiAI === 'quota', 'AI loi => NEM ra (pcccGiamSat bat va bao to)');
      mNcc.exports.goi = () => new Promise(() => {});   // treo mai
      const t0 = Date.now();
      let loiGio = ''; try { await AI.xacMinh(null, { buffer: Buffer.from('x') }, {}, { hetGioGiay: 1 }); } catch (e) { loiGio = e.message; }
      kiem(/AI quá 1 giây/.test(loiGio) && Date.now() - t0 < 4000, '🔴 AI treo => het gio (1 s trong bo kiem, 5..60 s that) => nem => bao to');
      mNcc.exports.goi = async () => ({ vanBan: 'Tôi không chắc lắm' });
      let loiJ = ''; try { await AI.xacMinh(null, { buffer: Buffer.from('x') }, {}, {}); } catch (e) { loiJ = e.message; }
      kiem(/không trả JSON/.test(loiJ), 'AI tra chu khong JSON => nem => bao to');
    } finally {
      if (cuNcc) require.cache[pNcc] = cuNcc; else delete require.cache[pNcc];
      if (cuCh) require.cache[pCh] = cuCh; else delete require.cache[pCh];
    }
  } catch (e) { NO('chay that xacMinh: ' + e.message); }
})();

console.log('\n=== 16. v11.51 — gio canh bao: Telegram bao 16:37 khi camera 09:37 (mssql doc DATETIME2 nhu UTC, lech +7h) ===');
/* v11.54: ghi doi ve ghiCanhBao — gio van la Date cua Node (luc = m.luc hop le hoac new Date()), khong bao gio lay Date mssql tra ve. */
kiem(/const luc = m\.luc instanceof Date && !isNaN\(m\.luc\) \? m\.luc : new Date\(\);/.test(sGs) && /ThoiGianPhatHien: luc \}/.test(sGs) && !/ins\.ThoiGianPhatHien/.test(sGs) && !/OUTPUT INSERTED\.ThoiGianPhatHien/.test(sGs),
  'pcccGiamSat.ghiCanhBao: gio canh bao = Date cua Node (luc), KHONG OUTPUT/khong lay Date tu mssql');
kiem(/const luc = b\.luc && !isNaN\(new Date\(b\.luc\)\) \? new Date\(b\.luc\) : new Date\(\);/.test(sRoute) && !/ins\.ThoiGianPhatHien/.test(sRoute), 'routes/pccc /alert: luc = Date cua Node (b.luc hop le) roi dua vao ghiCanhBao');
kiem(/const dt = d instanceof Date \? d : new Date\(d \|\| Date\.now\(\)\);/.test(sTB) && /dt\.getHours\(\)/.test(sTB), 'dauThoiGian in GIO MAY (getHours) — dung voi Date local');
try {
  const mTB = sTB.match(/function dauThoiGian\(d\) \{[\s\S]*?\n\}/);
  const vm = require('vm'); const ctx = {}; vm.createContext(ctx);
  vm.runInContext(mTB[0] + '\nthis.dauThoiGian = dauThoiGian;', ctx);
  const d = new Date(2026, 11, 24, 9, 37, 45);
  kiem(ctx.dauThoiGian(d) === '09:37:45 24/12/2026', 'dauThoiGian(new Date 09:37:45 24/12/2026) = "09:37:45 24/12/2026"');
} catch (e) { NO('chay that dauThoiGian: ' + e.message); }

console.log('\n=== 15. v11.47 — .bat tu don danh sach sau khi chep sach + luoi an toan kiem_danh_sach_chep.js ===');
const sBatGoc = doc('../COPY_LEN_MAY_CHU.bat');
const sKds = doc('utils/kiem_danh_sach_chep.js');
kiem(/^:DON_DS\r?$/m.test(sBatGoc) && /%SystemRoot%\\System32\\findstr\.exe \/v \/b \/c:"set DS=!DS! " "%~f0" > "%BATMOI%"/.test(sBatGoc) && /%SystemRoot%\\System32\\findstr\.exe \/b \/c:"set DS=!DS! " "%~f0" >> "%DACHEP%"/.test(sBatGoc),
  '.bat: :DON_DS loc dong danh sach bang findstr.exe (duong dan day du — may co Git trong PATH), ghi DA_CHEP.txt');
kiem(/setlocal DisableDelayedExpansion\r?\n%SystemRoot%\\System32\\findstr\.exe \/b/.test(sBatGoc) && /%SystemRoot%\\System32\\find\.exe \/c \/v ""/.test(sBatGoc) && !/[^\\]findstr \//.test(sBatGoc) && !/\| find \//.test(sBatGoc),
  '.bat: tat delayed expansion truoc findstr; khong con "find"/"findstr" tran (GNU find cua Git quet ca o dia)');
kiem(/\(copy \/y "!BATMOI!" "%NGUON%\\COPY_LEN_MAY_CHU\.bat" >nul\) & \(del \/q "!BATMOI!" 2>nul\) & \(endlocal\) & \(exit \/b 0\)\r?$/m.test(sBatGoc),
  '.bat: ghi de chinh minh + exit /b trong MOT dong cuoi (an toan voi cmd)');
kiem(/if !THIEU! EQU 0 if !LOI! EQU 0 if !LECH! EQU 0 if !TONG! GTR 0 set "DON=1"/.test(sBatGoc) && /if "!DON!"=="1" goto DON_DS/.test(sBatGoc),
  '.bat: chi don khi thieu 0, loi 0, lech 0, co file');
kiem(/if !SODONG! EQU 0 \(/.test(sBatGoc) && /Danh sach TRONG/.test(sBatGoc) && /set "DSDAI=!DS:~7000!"/.test(sBatGoc),
  '.bat: danh sach trong => dung em; qua 7000 ky tu => bao (gioi han bien cmd ~8191)');
kiem(/node "%NGUON%\\backend\\utils\\kiem_danh_sach_chep\.js" "%NGUON%" "%DSTMP%" "%NGUON%\\DA_CHEP\.txt"/.test(sBatGoc) && /choice \/C YN \/N \/T 30 \/D N/.test(sBatGoc) && /if defined CHEP_KHONG_HOI/.test(sBatGoc),
  '.bat: goi luoi an toan truoc khi chep, hoi Y/N mac dinh N, CHEP_KHONG_HOI=1 de tu dong');
kiem(sBat.indexOf('set DS=!DS! backend\\utils\\kiem_danh_sach_chep.js\r\n') >= 0, 'danh sach co kiem_danh_sach_chep.js');
kiem(/mtimeMs > moc \+ 2000/.test(sKds) && /process\.exit\(main\(\)\)/.test(sKds) && /return 2;/.test(sKds) && /BO_THU_MUC = new Set\(\['node_modules', '\.git'/.test(sKds),
  'kiem_danh_sach_chep: moc = mtime DA_CHEP.txt, thoat 2 khi co file sua ma thieu, bo node_modules/.git/uploads...');
/* Chay THAT voi fetch gia: chuan hoa, eSMS OTP, khoang im, eSMS template, SpeedSMS, tat, thieu khoa, bi tu choi */
try {
  const GD = require(path.join(G, 'utils/pcccGoiDien.js'));
  const CH = require(path.join(G, 'utils/pcccCauHinh.js'));
  const g1 = CH.chuanGoi({ bat: 1, nhaCungCap: 'ESMS', soDienThoai: '0912 345 678, 0912345678; 84988123456 abc', imGiay: 5, maSo: '12', esmsTemplateId: 'TPL-9 x' });
  kiem(g1.bat === true && g1.nhaCungCap === 'esms' && g1.soDienThoai.join(',') === '84912345678,84988123456' && g1.imGiay === 60 && g1.maSo === '114' && g1.esmsTemplateId === 'TPL-9x',
    'chuanGoi: chuan hoa SDT + bo trung, im >= 60, ma sai => 114, template chi chu-so-gach');
  kiem(GD.soNoiDia('84912345678') === '0912345678' && GD.soNoiDia('abc') === '' && GD.maSoHopLe('1 1 4') === '114', 'soNoiDia / maSoHopLe');
  const nd = GD.noiDungGoi({ LoaiCanhBao: 'SMOKE', TenCamera: 'Đầu ghi — Kênh 3||x\nY', KhuVuc: null });
  kiem(nd.loai === 'khói' && nd.camera === 'Đầu ghi — Kênh 3 x Y' && nd.khuVuc === 'chưa ghi khu vực', 'noiDungGoi: bo "||" (ky tu tach bien eSMS) va xuong dong');
  const envCu = { p: process.env.SMS_PROVIDER, k: process.env.SMS_API_KEY, s: process.env.SMS_SECRET, pk: process.env.PCCC_GOI_API_KEY, ps: process.env.PCCC_GOI_SECRET };
  const fetchCu = global.fetch;
  (async () => {
    try {
      process.env.SMS_PROVIDER = 'esms'; process.env.SMS_API_KEY = 'KEY-THU'; process.env.SMS_SECRET = 'SEC-THU';
      delete process.env.PCCC_GOI_API_KEY; delete process.env.PCCC_GOI_SECRET;
      const goi = [];
      global.fetch = async (url, opt) => {
        goi.push({ url: String(url), opt: opt || {} });
        if (/esms\.vn/.test(url)) return { ok: true, status: 200, json: async () => ({ CodeResult: '100', SMSID: 'E1' }) };
        if (/speedsms/.test(url)) return { ok: true, status: 200, json: async () => ({ status: 'success', code: '00', data: { tranId: 'S1' } }) };
        return { ok: false, status: 404, json: async () => ({}) };
      };
      const cb = { Id: 77, TenCamera: 'Kênh 3', KhuVuc: 'Xưởng may 1', LoaiCanhBao: 'FIRE' };
      const chA = CH.chuan({ goi: { bat: true, soDienThoai: ['0912345678', '0988123456'], imGiay: 300, maSo: '114', esmsTemplateId: '' } });
      GD.__kiem.datLanGoiCuoi(0);
      const r1 = await GD.goiTatCa(cb, chA);
      const u1 = goi[0] && goi[0].url;
      kiem(r1.ok && r1.gui === 2 && goi.length === 2 && /voiceapi\.esms\.vn\/MainService\.svc\/json\/VoiceOTP\?/.test(u1) && /Phone=0912345678/.test(u1) && /Code=114/.test(u1) && /ApiKey=KEY-THU/.test(u1) && /SecretKey=SEC-THU/.test(u1),
        'eSMS VoiceOTP: GET voiceapi, Phone noi dia, Code=114, 2 so = 2 cuoc goi lan luot');
      const r2 = await GD.goiTatCa(cb, chA);
      kiem(r2.ok === false && r2.boQua === 'dang-im' && r2.conGiay > 0 && goi.length === 2, 'goi lai ngay => dang-im, KHONG goi them (mot dam chay nhieu camera)');
      const chB = CH.chuan({ goi: { bat: true, soDienThoai: ['0912345678'], esmsTemplateId: 'TPL1' } });
      const r3 = await GD.goiTatCa(cb, chB, { boQuaIm: true });
      const u3 = goi[2] && goi[2].url;
      kiem(r3.ok && /MakeCallTemplate_V2\?/.test(u3) && /TemplateId=TPL1/.test(u3) && /VariableListStr=ch%C3%A1y%7C%7CK%C3%AAnh\+3%7C%7CX/.test(u3) && /RequestId=pccc-77-0912345678/.test(u3),
        'eSMS template: 3 bien loai||camera||khu vuc (URL-encoded), RequestId pccc-<canh bao>-<so>');
      const chC = CH.chuan({ goi: { bat: true, nhaCungCap: 'speedsms', soDienThoai: ['0912345678'], maSo: '2468' } });
      const r4 = await GD.goiTatCa(cb, chC, { boQuaIm: true });
      const g4 = goi[3];
      kiem(r4.ok && /api\.speedsms\.vn\/index\.php\/voice\/otp$/.test(g4.url) && g4.opt.method === 'POST' && /^Basic /.test(g4.opt.headers.Authorization) && JSON.parse(g4.opt.body).to === '0912345678' && JSON.parse(g4.opt.body).content === '2468',
        'SpeedSMS: POST voice/otp, Basic token:x, to noi dia, content = ma so');
      const r5 = await GD.goiTatCa(cb, CH.chuan({ goi: { bat: false, soDienThoai: ['0912345678'] } }), { boQuaIm: true });
      kiem(r5.ok === false && r5.boQua === 'chua-cau-hinh' && goi.length === 4, 'tat => chua-cau-hinh, khong goi');
      delete process.env.SMS_API_KEY;
      const r6 = await GD.goiMot('0912345678', cb, chA, { boQuaIm: true });
      kiem(r6.ok === false && /SMS_API_KEY/.test(r6.loi || ''), 'thieu khoa => noi ro ten bien .env, khong nem');
      process.env.SMS_API_KEY = 'KEY-THU';
      global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ CodeResult: '104', ErrorMessage: 'Template not found' }) });
      const r7 = await GD.goiMot('0912345678', cb, chB, { boQuaIm: true });
      kiem(r7.ok === false && /Template not found/.test(r7.loi), 'eSMS tu choi => { ok:false, loi } (hien len man Goi thu)');
    } catch (e) { NO('chay that goi dien: ' + e.message); }
    finally {
      global.fetch = fetchCu;
      for (const [k, v] of [['SMS_PROVIDER', envCu.p], ['SMS_API_KEY', envCu.k], ['SMS_SECRET', envCu.s], ['PCCC_GOI_API_KEY', envCu.pk], ['PCCC_GOI_SECRET', envCu.ps]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
      hen17.then(ketThuc, ketThuc);   // v11.54: doi muc 17 (bat dong bo) xong moi tong ket
    }
  })();
} catch (e) { NO('chay that goi dien: ' + e.message); hen17.then(ketThuc, ketThuc); }

/* v11.46: muc 14 co phep kiem BAT DONG BO (fetch gia) => tong ket do muc 14 goi khi xong, khong in som roi exit. */
function ketThuc() {
  console.log('\n================================================================');
  console.log(`KET QUA: ${dat} dat / ${truot} truot`);
  process.exit(truot ? 1 : 0);
}
