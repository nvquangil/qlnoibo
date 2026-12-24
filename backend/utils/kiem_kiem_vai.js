/* ================================================================================================
   kiem_kiem_vai.js  (v11.48)  —  KIEM VAI BANG CAMERA: phat hien bat thuong tren nen vai + AI + lich su

   Chay:  node backend\utils\kiem_kiem_vai.js     (KHONG can SQL, KHONG can camera, KHONG can onnxruntime)
   Kiem TINH (doc ma) + CHAY THAT: bo phat hien tren anh tong hop (sharp khong can — anh xam tao bang PRNG),
   chuan hoa cau hinh, doc JSON cua AI, ghep anh vao tham so Gemini/OpenAI.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

/* CLAUDE.md §2: doc HET file o DAU. */
const sPT = doc('utils/kiemVaiPhanTich.js');
const sW = doc('utils/kiemVai.worker.js');
const sGS = doc('utils/kiemVaiGiamSat.js');
const sAI = doc('utils/kiemVaiAI.js');
const sCH = doc('utils/kiemVaiCauHinh.js');
const sRoute = doc('routes/kiemvai.js');
const sNCC = doc('utils/aiAudit/nhaCungCap.js');
const sYolo = doc('utils/pcccYolo.js');
const sPG = doc('utils/pcccGiamSat.js');
const sPR = doc('routes/pccc.js');
const sServer = doc('server.js');
const sFe = doc('../frontend/js/module.kiemvai.js');
const sKV = doc('../frontend/js/module.khovai.js');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');
const sMig = doc('../database/migration_v940.sql');
const sGit = doc('../.gitignore');
const sKiemMig = doc('utils/kiem_cot_migration.js');
const sBat = doc('../COPY_LEN_MAY_CHU.bat') + (fs.existsSync(path.join(G, '..', 'DA_CHEP.txt')) ? doc('../DA_CHEP.txt') : '');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m, them) => (dk ? OK(m) : NO(m + (them ? '  -> ' + them : '')));

console.log('=== 1. Nap thu module Node (syntax + require) ===');
for (const f of ['utils/kiemVaiCauHinh.js', 'utils/kiemVaiPhanTich.js', 'utils/kiemVaiAI.js', 'utils/kiemVaiGiamSat.js', 'routes/kiemvai.js']) {
  try { require(path.join(G, f)); OK('require ' + f); } catch (e) { NO('require ' + f + ': ' + e.message); }
}
kiem(/require\('worker_threads'\)/.test(sW) && !/require\('\.\.\/db'\)/.test(sW) && !/mssql/.test(sW), 'kiemVai.worker: luong phu, KHONG dung SQL');

console.log('\n=== 2. migration_v940 ===');
kiem(/COL_LENGTH\('dbo\.CameraPCCC', 'MucDich'\) IS NULL/.test(sMig) && /ADD MucDich VARCHAR\(10\) NULL/.test(sMig), 'CameraPCCC.MucDich co gac COL_LENGTH (dung chung bang camera, khong de bang thu hai)');
kiem(/OBJECT_ID\('dbo\.PhienKiemVai', 'U'\) IS NULL/.test(sMig) && /OBJECT_ID\('dbo\.VaiLoi', 'U'\) IS NULL/.test(sMig), 'PhienKiemVai + VaiLoi co gac OBJECT_ID');
kiem(/CHECK \(LoaiLoi IN \('RUT_SOI', 'SOC', 'BAN', 'LO', 'KHAC'\)\)/.test(sMig) && /PHash\s+CHAR\(16\)/.test(sMig) && /AIKetLuan/.test(sMig) && /LaLoiThat\s+BIT\s+NULL/.test(sMig), 'VaiLoi: loai co CHECK, PHash, AIKetLuan, xac nhan nguoi');
kiem(/MaChucNang = N'kiemvai'/.test(sMig) && /Khoa = N'KIEMVAI'/.test(sMig), 'ChucNang KHOVAI/kiemvai + CauHinh KIEMVAI');
kiem(!/\/\*/.test(sMig) && /migration_v930\.sql TRUOC/.test(sMig), 'file SQL chi chu thich --, doi v930 chay truoc');

console.log('\n=== 3. Bo phat hien tren nen vai — CHAY THAT voi anh tong hop ===');
try {
  const PT = require(path.join(G, 'utils/kiemVaiPhanTich.js'));
  const cot = 16, hang = 12, W = 320, H = 240;
  const moHinh = PT.taoMoHinh({ cot, hang, alpha: 0.05, khungHoc: 20, nguongZ: 3.5 });
  let r;
  for (let i = 1; i <= 20; i++) r = moHinh.capNhat(PT.anhThu(W, H, 1000 + i));
  kiem(r.hocXong && r.soKhung === 20 && r.oBatThuong.length === 0, 'hoc nen 20 khung xong, chua bao gi');
  const sach = moHinh.capNhat(PT.anhThu(W, H, 777));
  kiem(sach.oBatThuong.length === 0 && !sach.boQua, 'khung sach sau khi hoc => 0 o bat thuong');
  /* Dom ban toi 40x40 px o giua */
  const dom = moHinh.capNhat(PT.anhThu(W, H, 778, [{ x: 100, y: 80, w: 40, h: 40, mau: 60 }]));
  const kDom = PT.gomKhoi(dom.oBatThuong, cot, hang);
  const plDom = kDom.length ? PT.phanLoai(kDom[0], 'doc', 3.5) : null;
  kiem(kDom.length >= 1 && plDom && plDom.loai === 'BAN' && plDom.doTinCay >= 0.5, 'dom toi 40x40 => 1 khoi, loai BAN, tin cay >= 0.5: ' + JSON.stringify(plDom));
  const hopDom = kDom.length ? PT.hopPixel(kDom[0], cot, hang, W, H) : null;
  kiem(hopDom && hopDom[0] <= 100 && hopDom[2] >= 140 && hopDom[1] <= 80 && hopDom[3] >= 120, 'hop pixel bao trum dom: ' + JSON.stringify(hopDom));
  /* Khung sach ngay sau dom: nen KHONG bi dom keo theo */
  const sach2 = moHinh.capNhat(PT.anhThu(W, H, 779));
  kiem(sach2.oBatThuong.length === 0, 'khung sach sau dom => khong bao (o bat thuong khong duoc hoc vao nen)');
  /* Vet manh doc 2 px, dai 200 px => RUT_SOI (huong vai doc) */
  const soi = moHinh.capNhat(PT.anhThu(W, H, 780, [{ x: 200, y: 20, w: 2, h: 200, mau: 30 }]));
  const kSoi = PT.gomKhoi(soi.oBatThuong, cot, hang);
  const plSoi = kSoi.length ? PT.phanLoai(kSoi[0], 'doc', 3.5) : null;
  kiem(plSoi && plSoi.loai === 'RUT_SOI', 'vet manh doc 2px x 200px => RUT_SOI: ' + JSON.stringify(plSoi));
  /* Dai ngang 30 px cao, het chieu rong, hoi toi => SOC */
  const soc = moHinh.capNhat(PT.anhThu(W, H, 781, [{ x: 0, y: 100, w: 320, h: 30, mau: 110 }]));
  const kSoc = PT.gomKhoi(soc.oBatThuong, cot, hang);
  const plSoc = kSoc.length ? PT.phanLoai(kSoc[0], 'doc', 3.5) : null;
  kiem(plSoc && plSoc.loai === 'SOC', 'dai ngang 30px het chieu rong => SOC: ' + JSON.stringify(plSoc));
  /* Ca khung doi han (vai dung / bi che) => boQua, khong bao */
  const doi = moHinh.capNhat(PT.anhThu(W, H, 782, [{ x: 0, y: 0, w: 320, h: 240, mau: 50 }]));
  kiem(doi.boQua === 'khung_doi' && doi.oBatThuong.length === 0, 'ca khung doi han => boQua khung_doi, khong bao');
  const sach3 = moHinh.capNhat(PT.anhThu(W, H, 783));
  kiem(sach3.oBatThuong.length === 0, 'khung sach sau khung doi => van sach (khung doi khong hoc vao nen)');
  /* aHash / hamming */
  const a1 = PT.anhThu(W, H, 5, [{ x: 100, y: 80, w: 40, h: 40, mau: 60 }]), a2 = PT.anhThu(W, H, 6, [{ x: 100, y: 80, w: 40, h: 40, mau: 60 }]);
  const h1 = PT.aHash(a1, [90, 70, 150, 130]), h2 = PT.aHash(a2, [90, 70, 150, 130]), h3 = PT.aHash(PT.anhThu(W, H, 7, [{ x: 200, y: 20, w: 2, h: 200, mau: 30 }]), [190, 10, 212, 230]);
  kiem(/^[0-9a-f]{16}$/.test(h1) && PT.hamming(h1, h1) === 0 && PT.hamming(h1, h2) <= 12 && PT.hamming(h1, h3) > PT.hamming(h1, h2), 'aHash 16 hex; cung loi => gan (' + PT.hamming(h1, h2) + '), khac loi => xa (' + PT.hamming(h1, h3) + ')');
  const ty = PT.hopTyLe([100, 80, 140, 120], W, H), nguoc = PT.hopTuTyLe(ty, W, H);
  kiem(ty[0] === 0.3125 && ty[2] === 0.125 && nguoc[0] === 100 && nguoc[2] === 140, 'hopTyLe <-> hopTuTyLe khu hoi: ' + JSON.stringify(ty));
  moHinh.datLai();
  kiem(moHinh.trangThai().soKhung === 0 && !moHinh.trangThai().hocXong, 'datLai => hoc lai tu dau');
} catch (e) { NO('chay that kiemVaiPhanTich: ' + e.message); }

console.log('\n=== 4. Cau hinh KIEMVAI (chuan hoa) ===');
try {
  const CH = require(path.join(G, 'utils/kiemVaiCauHinh.js'));
  const c = CH.chuan({ huongVai: 'xyz', fps: 99, nguongZ: 1, khungHoc: 2, alpha: 5, lienTiep: 9, imGiay: 0, luoiCot: 1000, rongXuLy: 10, ai: { bat: 1, cheDo: 'la', moiGiay: 1, model: ' gemini-x ', locBaoGia: 'y' }, modelOnnx: '  a.onnx ' });
  kiem(c.huongVai === 'doc' && c.fps === 4 && c.nguongZ === 2 && c.khungHoc === 5 && c.alpha === 0.3 && c.lienTiep === 3 && c.imGiay === 0.5 && c.luoiCot === 48 && c.rongXuLy === 160, 'kep bien moi so: ' + JSON.stringify({ fps: c.fps, nguongZ: c.nguongZ, khungHoc: c.khungHoc, alpha: c.alpha, luoiCot: c.luoiCot }));
  kiem(c.ai.bat === true && c.ai.cheDo === 'xacnhan' && c.ai.moiGiay === 5 && c.ai.model === 'gemini-x' && c.ai.locBaoGia === true && c.modelOnnx === 'a.onnx', 'ai + modelOnnx chuan hoa');
  const md = CH.chuan({});
  kiem(md.fps === 1 && md.nguongZ === 3.5 && md.khungHoc === 20 && md.ai.bat === false && md.ai.cheDo === 'xacnhan', 'mac dinh: fps 1, z 3.5, hoc 20, AI tat');
} catch (e) { NO('chay that kiemVaiCauHinh: ' + e.message); }

console.log('\n=== 5. AI: doc JSON + ghep anh vao Gemini/OpenAI ===');
try {
  const AI = require(path.join(G, 'utils/kiemVaiAI.js'));
  const j = AI.phanTichJson('Đây là kết quả:\n```json\n{"coLoi": true, "loi": [{"loai": "ban", "x": 0.2, "y": 0.3, "w": 0.1, "h": 0.1, "moTa": "vết dầu"}, {"loai": "gi do", "x": 2, "y": -1, "w": 0.5, "h": 0.5}], "nhanXet": "có 2 chỗ"}\n```');
  kiem(j.coLoi === true && j.loi.length === 2 && j.loi[0].loai === 'BAN' && j.loi[0].moTa === 'vết dầu' && j.loi[1].loai === 'KHAC' && j.loi[1].x === 1 && j.loi[1].y === 0, 'JSON trong ``` + loai thuong/la + toa do ngoai bien => chuan hoa');
  const j2 = AI.phanTichJson('{"coLoi": false, "loi": [], "nhanXet": "vải đều"}');
  kiem(j2.coLoi === false && j2.loi.length === 0 && j2.nhanXet === 'vải đều', 'khong loi');
  let nem = false; try { AI.phanTichJson('xin loi toi khong the'); } catch (e) { nem = /không trả JSON/.test(e.message); }
  kiem(nem, 'AI tra chu thuong => nem loi ro');
  kiem(/Trả lời CHỈ bằng MỘT JSON/.test(AI.HE_THONG) && /RUT_SOI" \| "SOC" \| "BAN" \| "LO" \| "KHAC"/.test(AI.cauHoi({})) && /Máy đang nghi/.test(AI.cauHoi({ goiY: 'x' })), 'prompt: ep JSON, 5 loai, kem goi y cua may');
  const NCC = require(path.join(G, 'utils/aiAudit/nhaCungCap.js'));
  const anh = { buffer: Buffer.from('xyz'), mime: 'image/jpeg' };
  const g1 = NCC.ghepNoiDung({ heThong: 'H', noiDung: 'N', anh }, true);
  kiem(Array.isArray(g1) && g1[0].parts[0].text === 'N' && g1[0].parts[1].inlineData.mimeType === 'image/jpeg' && g1[0].parts[1].inlineData.data === Buffer.from('xyz').toString('base64'), 'Gemini: co anh => parts [text, inlineData base64]');
  kiem(NCC.ghepNoiDung({ heThong: 'H', noiDung: 'N' }, true) === 'N' && NCC.ghepNoiDung({ heThong: 'H', noiDung: 'N' }, false) === 'H\n\n---\n\nN', 'Gemini: khong anh => chuoi nhu cu (AI ra soat khong doi)');
  const o1 = NCC.noiDungOpenAI({ noiDung: 'N', anh });
  kiem(Array.isArray(o1) && o1[0].type === 'text' && /^data:image\/jpeg;base64,/.test(o1[1].image_url.url) && NCC.noiDungOpenAI({ noiDung: 'N' }) === 'N', 'OpenAI: co anh => [text, image_url data:]; khong anh => chuoi');
  const ts = NCC.dungThamSo({ model: 'm', heThong: 'H', noiDung: 'N', maxOutputTokens: 2048 }, true);
  kiem(ts.config.maxOutputTokens === 2048 && NCC.dungThamSo({ model: 'm', heThong: 'H', noiDung: 'N' }, true).config.maxOutputTokens === 32768, 'maxOutputTokens: truyen thi dung, khong thi 32768 nhu cu');
} catch (e) { NO('chay that AI: ' + e.message); }

console.log('\n=== 6. Luong phu + giam sat (tinh) ===');
kiem(/yolo\.suyLuan\(r\.buf, \{ imgsz: C\.imgsz \|\| 640, nguong: Number\(cam\.NguongTinCay\) \|\| 0\.5, moiLop: true \}\)/.test(sW) && /function loaiTuTen\(ten\)/.test(sW), 'worker: YOLO tuy chon voi moiLop, anh xa ten lop => loai');
kiem(/if \(o\.moiLop\) return String\(tenLop\[i\]/.test(sYolo), 'pcccYolo.suyLuan: tuy chon moiLop (PCCC khong truyen => nhu cu)');
kiem(/muc\.moHinh\.capNhat\(nho\)/.test(sW) && /PT\.gomKhoi\(kq\.oBatThuong/.test(sW) && /PT\.phanLoai\(b, C\.huongVai, C\.nguongZ\)/.test(sW) && /trongVungLoaiTru\(d\.hop, cam\.IgnoreZones/.test(sW), 'worker: mo hinh nen tung camera, gom khoi, phan loai, vung loai tru');
kiem(/ghiAtomic\(path\.join\(THU_MUC_ANH, 'goc_' \+ ten\), r\.buf\)/.test(sW) && /pHash: PT\.aHash\(nho, d\.hopNho\)/.test(sW) && /kieu: 'phathien'/.test(sW), 'worker: luu anh goc (cho AI + bo du lieu) + aHash + bao phathien');
kiem(/kieu === 'datlai'/.test(sW) && /kieu === 'cauhinh'/.test(sW) && /luoiDoi/.test(sW), 'worker: hoc lai nen, nhan cau hinh moi (luoi doi => mo hinh moi)');
/* kiem CU PHAP (§2): ghi chu trong file co chu "uploads" la hop le; cai can chan la path.join(... 'uploads' ...) */
kiem(/THU_MUC_ANH = path\.join\(__dirname, '\.\.', 'kiemvai_anh'\)/.test(sGS) && !/'uploads'/.test(sGS) && /MucDich = 'kiemvai' AND TrangThai = 1/.test(sGS), 'giamSat: anh o kiemvai_anh (khong uploads), camera MucDich kiemvai');
kiem(/INSERT INTO PhienKiemVai/.test(sGS) && /INSERT INTO VaiLoi/.test(sGS) && /UPDATE PhienKiemVai SET KetThuc = SYSDATETIME\(\)/.test(sGS) && /Đang có phiên kiểm/.test(sGS), 'giamSat: mot phien mot luc, ghi VaiLoi, dong phien');
kiem(/bayGio - tt\.aiLanCuoi < ch\.ai\.moiGiay \* 1000 \|\| tt\.aiDangHoi > 0/.test(sGS) && /ch\.ai\.locBaoGia/.test(sGS) && /henAIDinhKy/.test(sGS), 'giamSat: AI gioi han tan suat, khong chong luot, loc bao gia tuy chon, che do dinh ky');
kiem(/function timTuongTu/.test(sGS) && /PT\.hamming\(loi\.PHash, r\.PHash\)/.test(sGS) && /khoangCach <= 20/.test(sGS), 'tim loi giong: hamming <= 20 tren loi DA xac nhan');
kiem(/require\('archiver'\)/.test(sGS) && /labels\//.test(sGS) && /classes\.txt/.test(sGS) && /DaXacNhan = 1 AND LaLoiThat = 1/.test(sGS), 'xuat bo du lieu YOLO (anh + nhan) tu loi da chot that');
kiem(/ISNULL\(MucDich, 'pccc'\) <> 'kiemvai'/.test(sPG) && /COL_LENGTH\('dbo\.CameraPCCC','MucDich'\)/.test(sPG), 'pcccGiamSat: bo camera soi vai khoi vong PCCC, co gac cot');
kiem(/async function coCotMucDich\(pool\)/.test(sPR) && /ISNULL\(MucDich, 'pccc'\) <> 'kiemvai'/.test(sPR), 'routes/pccc: danh sach camera PCCC khong hien camera soi vai (gac cot)');

console.log('\n=== 7. Route /api/kiemvai + quyen ===');
kiem(/const XEM = \[requireAuth, requirePermission\('KHOVAI', 'view'\), requireChucNang\('KHOVAI', 'kiemvai'\)\]/.test(sRoute) && /const SUA = \[requireAuth, requirePermission\('KHOVAI', 'edit'\)/.test(sRoute), 'quyen: KHOVAI + chuc nang kiemvai, gan tung route');
const routes = ['/trangthai', '/cay/tim', '/phien/batdau', '/phien/dung', '/phien/hoclai', '/phien', '/cameras', '/cameras/daughi', '/cameras/:id', '/cameras/:id/trangthai', '/cameras/:id/thu', '/cameras/:id/snapshot', '/loi', '/thongke', '/loi/:id', '/loi/:id/anh', '/loi/:id/xacnhan', '/loi/:id/hoiai', '/cauhinh', '/cauhinh/thuai', '/xuat-bo-du-lieu'];
kiem(routes.every(r => sRoute.indexOf("'" + r + "'") >= 0), 'du ' + routes.length + ' route');
kiem(/quet\.mauRtsp\(/.test(sRoute) && /quet\.thuNhieuKenh\(/.test(sRoute) && /quet\.cheMatKhau\(/.test(sRoute) && /anhCam\.layAnh\(/.test(sRoute), 'dung lai pcccQuetMang (dau ghi, thu RTSP, che mat khau) + pcccAnhCamera');
kiem(/'kiemvai'\)/.test(sRoute) && /MucDich = 'kiemvai'/.test(sRoute) && !/\/uploads/.test(sRoute), 'INSERT camera voi MucDich kiemvai; khong dung /uploads');
kiem(/LoaiXacNhan = CASE WHEN @t = 1 THEN ISNULL\(@loai, LoaiLoi\) ELSE NULL END/.test(sRoute) && /DaXacNhan = 1, LaLoiThat = @t/.test(sRoute), 'xac nhan: loi that/bao gia + loai nguoi chot');
kiem(/vw_TonCayVai/.test(sRoute) && /MaCay LIKE @q OR MaVai LIKE @q OR TenLoaiVai LIKE @q OR TenMau LIKE @q/.test(sRoute), 'tim cay vai: dung lai view ton cay, LIKE nhieu cot');
kiem(/Camera đã có \$\{n\} lỗi vải ghi nhận — không xoá được/.test(sRoute), 'camera co loi thi khong xoa duoc (409)');
kiem(/app\.use\('\/api\/kiemvai', require\('\.\/routes\/kiemvai'\)\)/.test(sServer) && /\[kiemvai\] KHONG nap duoc/.test(sServer), 'server.js mount fail-soft');

console.log('\n=== 8. Giao dien ===');
kiem(/window\.ModuleKiemVai = \(function \(\)/.test(sFe) && /return \{ render, __kiem/.test(sFe), 'module xuat render');
kiem(/ganTimSong\(inp, async \(q, conMoi\)/.test(sFe) && /ganTimSong\(g\('lsQ'\)/.test(sFe), 'o tim cay + o tim lich su: go ky tu bat ky, loc ngay (ganTimSong)');
kiem(/setInterval\(async \(\) => \{/.test(sFe) && /3000\)/.test(sFe) && !/new EventSource\(/.test(sFe), 'dang kiem: hoi may chu moi 3 giay, KHONG mo EventSource thu hai');
kiem(/function bip\(soLan\)/.test(sFe) && /if \(moi\) bip\(2\)/.test(sFe), 'bip khi co loi moi');
kiem(/class="btn small kvk-that"/.test(sFe) && /class="btn small secondary kvk-gia"/.test(sFe) && /kvk-ai/.test(sFe) && /\/xacnhan', \{ laLoiThat: laThat, loai: sel \? sel\.value : null \}/.test(sFe), 'nut Loi that / Bao gia / Hoi AI ngay tren dong loi (du lieu hoc dan)');
kiem(/Lỗi giống đã xác nhận trước đó/.test(sFe) && /khoangCach/.test(sFe) && /xuat-bo-du-lieu/.test(sFe), 'chi tiet loi: so sanh loi giong + xuat bo du lieu');
kiem(/id="cmDauGhi"/.test(sFe) && /cameras\/daughi/.test(sFe) && /function moVungLoaiTru/.test(sFe) && /mousedown/.test(sFe), 'camera: them tu dau ghi + ve vung loai tru bang chuot');
kiem(/id="chAiBat"/.test(sFe) && /id="chAiCheDo"/.test(sFe) && /id="chOnnx"/.test(sFe) && /cauhinh\/thuai/.test(sFe), 'cau hinh: AI (bat, che do, model), model onnx, thu AI');
kiem(/key: 'kiemvai', label: '🔍 Kiểm vải'/.test(sKV) && /window\.ModuleKiemVai\.render\(container, user, activeTab\)/.test(sKV) && /Chưa copy frontend\\\\js\\\\module\.kiemvai\.js/.test(sKV), 'module.khovai: tab Kiem vai uy quyen sang ModuleKiemVai, thieu file thi bao');
const vI = (sIndex.match(/module\.kiemvai\.js\?v=([\d.]+)/) || [])[1], vM = (sM.match(/module\.kiemvai\.js\?v=([\d.]+)/) || [])[1];
const vKI = (sIndex.match(/module\.khovai\.js\?v=([\d.]+)/) || [])[1], vKM = (sM.match(/module\.khovai\.js\?v=([\d.]+)/) || [])[1];
// v11.51: kiemvai.js doi rieng (11.51) con khovai.js giu 11.48 => chi doi hoi MOI FILE giong nhau o hai trang, khong doi hoi hai file bang nhau
kiem(vI && vI === vM && vKI && vKI === vKM, 'index.html + m.html: module.kiemvai.js cung ?v= hai trang (' + vI + '), module.khovai.js cung ?v= hai trang (' + vKI + ')');
kiem(sIndex.indexOf('module.kiemvai.js') < sIndex.indexOf('/js/app.js') && sM.indexOf('module.kiemvai.js') < sM.indexOf('/js/app.js'), 'the script dung TRUOC app.js o ca hai trang');

console.log('\n=== 8b. v11.51 — gio: batDau/luc la Date cua Node; man hinh doi ISO Z ve gio may ===');
kiem(/batDau: new Date\(\), soKhung: 0/.test(sGS) && !/batDau: ins\.BatDau/.test(sGS), 'giamSat: batDau = new Date() (khong lay Date cua mssql — lech +7h, viTriMet am)');
try {
  const mG = sFe.match(/const gioNgan = \(s\) => \{[\s\S]*?\n  \};/);
  const vm = require('vm'); const ctx = {}; vm.createContext(ctx);
  vm.runInContext(mG[0] + '\nthis.gioNgan = gioNgan;', ctx);
  const d = new Date(2026, 11, 24, 9, 37, 45);
  kiem(ctx.gioNgan(d.toISOString()) === '12-24 09:37:45', 'gioNgan(ISO Z) => gio may: ' + ctx.gioNgan(d.toISOString()));
  kiem(ctx.gioNgan('2026-12-24 09:10:00') === '12-24 09:10:00' && ctx.gioNgan('2026-12-24T09:10:00') === '12-24 09:10:00', 'gioNgan(chuoi SQL CONVERT 120 / ISO khong Z) => cat nhu cu');
  kiem(ctx.gioNgan('') === '' && ctx.gioNgan(null) === '', 'gioNgan rong/null => rong');
} catch (e) { NO('chay that gioNgan: ' + e.message); }

console.log('\n=== 9. Deploy: .bat, .gitignore, kiem_cot_migration ===');
for (const f of ['backend\\routes\\kiemvai.js', 'backend\\utils\\kiemVaiCauHinh.js', 'backend\\utils\\kiemVaiPhanTich.js', 'backend\\utils\\kiemVai.worker.js', 'backend\\utils\\kiemVaiGiamSat.js',
  'backend\\utils\\kiemVaiAI.js', 'backend\\utils\\kiem_kiem_vai.js', 'frontend\\js\\module.kiemvai.js', 'database\\migration_v940.sql', 'backend\\utils\\aiAudit\\nhaCungCap.js', 'backend\\utils\\pcccYolo.js']) {
  kiem(sBat.indexOf('set DS=!DS! ' + f + '\r\n') >= 0, '.bat/DA_CHEP co ' + f);
}
kiem(/for %%K in \([^)]*kiem_kiem_vai\.js[^)]*\) do \(/.test(doc('../COPY_LEN_MAY_CHU.bat')), '.bat chay kiem_kiem_vai.js trong vong bo kiem');
kiem(/^backend\/kiemvai_anh\/\r?$/m.test(sGit), '.gitignore chan backend/kiemvai_anh/');
kiem(/migration_v940[^\n]*'CameraPCCC', 'MucDich'/.test(sKiemMig) && /migration_v940[^\n]*'VaiLoi', 'PHash'/.test(sKiemMig), 'kiem_cot_migration biet v940');

console.log('\n================================================================');
console.log(`KET QUA: ${dat} dat / ${truot} truot`);
process.exit(truot ? 1 : 0);
