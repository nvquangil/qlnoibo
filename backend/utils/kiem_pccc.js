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
kiem(/res\.status\(202\)\.json\(\{ success: true, data: \{ id: ins\.Id \} \}\);/.test(sRoute) && /setImmediate\(\(\) => \{\s*thongBao\.phatTatCa/.test(sRoute), '🔴 tra 202 cho worker TRUOC, phat kenh SAU (Telegram co the mat 20s)');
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
kiem(/def trong_vung_loai_tru\(hop, zones, w, h\)/.test(sPy) && /cx = \(\(hop\[0\] \+ hop\[2\]\) \/ 2\) \/ w/.test(sPy), 'bo hop co TAM trong IgnoreZones (ty le)');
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
kiem(/function tienXuLy\(buf, kich\)/.test(sYolo) && /background: \{ r: 114, g: 114, b: 114 \}/.test(sYolo)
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
kiem(/cv\.addEventListener\('mousedown', batDau\)/.test(sFe) && /zones\.push\(\[x1, y1, x2, y2\]/.test(sFe) && /cv\.addEventListener\('touchstart', batDau/.test(sFe), 'keo chuot/cham tren snapshot de ve vung, luu ty le 0..1');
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
  && /cauhinh\/goithu/.test(sFe) && /confirm\('Gọi thử tới/.test(sFe) && /coiBaoDong: body\.querySelector\('#chCoi'\)\.checked, goi \}/.test(sFe),
  'man Kenh bao: muc Goi dien (bat, nha, so, mau, ma, im) + Goi thu co hoi lai + Luu gui goi');
kiem(/PCCC_GOI_API_KEY=/.test(sEnvMau) && /PCCC_GOI_SECRET=/.test(sEnvMau), '.env.example co PCCC_GOI_API_KEY / SECRET');
kiem(sBat.indexOf('set DS=!DS! backend\\utils\\pcccGoiDien.js\r\n') >= 0, '.bat co pcccGoiDien.js');

console.log('\n=== 16. v11.51 — gio canh bao: Telegram bao 16:37 khi camera 09:37 (mssql doc DATETIME2 nhu UTC, lech +7h) ===');
kiem(/ThoiGianPhatHien: new Date\(\) \}/.test(sGs) && !/ThoiGianPhatHien: ins\.ThoiGianPhatHien/.test(sGs), 'pcccGiamSat: gio canh bao = new Date() cua Node, KHONG lay Date tu mssql');
kiem(/ThoiGianPhatHien: new Date\(\) \}/.test(sRoute) && !/ThoiGianPhatHien: ins\.ThoiGianPhatHien/.test(sRoute), 'routes/pccc /alert: nhu tren');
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
      ketThuc();
    }
  })();
} catch (e) { NO('chay that goi dien: ' + e.message); ketThuc(); }

/* v11.46: muc 14 co phep kiem BAT DONG BO (fetch gia) => tong ket do muc 14 goi khi xong, khong in som roi exit. */
function ketThuc() {
  console.log('\n================================================================');
  console.log(`KET QUA: ${dat} dat / ${truot} truot`);
  process.exit(truot ? 1 : 0);
}
