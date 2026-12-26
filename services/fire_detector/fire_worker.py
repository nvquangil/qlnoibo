# -*- coding: utf-8 -*-
r"""
fire_worker.py  (QLNoiBo v10.88)  —  WORKER AI PHÁT HIỆN CHÁY / KHÓI QUA CAMERA RTSP

Nguyen 13/12/2026. Chạy song song với Node bằng PM2 (xem ecosystem.config.js ở gốc dự án).

LUỒNG
  1. Đọc backend\.env (CÙNG file với Node — không có file cấu hình thứ hai, CLAUDE.md §0.2).
  2. Mỗi PCCC_RELOAD_SEC (300s) đọc CameraPCCC WHERE TrangThai = 1 → mở/đóng luồng theo diff,
     KHÔNG cần khởi động lại worker.
  3. Mỗi camera một luồng (thread): đọc RTSP liên tục để không dồn buffer, nhưng chỉ SUY LUẬN ở
     ~PCCC_FPS (2.5) khung/giây. Một model YOLO dùng chung, khoá (lock) khi suy luận — CPU cũng
     chỉ chạy được một lần một lúc.
  4. Lọc báo giả (bắt buộc):
       · bỏ hộp có TÂM nằm trong IgnoreZones (tỷ lệ 0..1 — không phụ thuộc độ phân giải)
       · cùng một loại (FIRE/SMOKE) phải xuất hiện PCCC_CONSECUTIVE (4) khung LIÊN TIẾP
       · sau khi báo, camera đó im PCCC_COOLDOWN (60) giây
  5. Báo: vẽ khung đỏ + nhãn, ghi backend\pccc_alerts\alert_<cam>_<ts>.jpg, POST webhook Node
     kèm header x-internal-key. Node trả 202 ngay; kênh Telegram/Zalo do Node lo.
  6. Phụ: snapshot snap_<cam>.jpg mỗi PCCC_SNAPSHOT_SEC (30s) để màn hình vẽ vùng loại trừ;
     nhịp tim _worker.json mỗi 15s để màn hình biết worker sống hay chết.

🔴 KHÔNG CÓ MODEL KÈM SẴN. ultralytics không có model cháy/khói chính thức. Anh đặt file .pt
   (đã huấn luyện lớp fire/smoke) vào services\fire_detector\models\fire_smoke.pt hoặc trỏ PCCC_MODEL.
   Tên lớp của model khác nhau tuỳ nguồn → PCCC_FIRE_CLASSES / PCCC_SMOKE_CLASSES để ánh xạ.
   Không có model ⇒ worker DỪNG và nói rõ, không chạy mù.

IR BAN ĐÊM: khung hồng ngoại là ảnh xám. Worker luôn đưa về 3 kênh BGR trước khi suy luận; chất
lượng phát hiện ban đêm phụ thuộc model có được huấn luyện bằng ảnh IR hay không — không có phép
màu nào ở mức mã. Ngưỡng NguongTinCay đặt riêng từng camera để chỉnh.

OPENVINO (CPU Intel): PCCC_OPENVINO=1 → lần đầu export sang <model>_openvino_model\, các lần sau
nạp thẳng thư mục đó. Có GPU NVIDIA thì để 0 và cài torch bản CUDA.
"""
import os
import sys
import json
import time
import signal
import threading
import logging
from datetime import datetime
from pathlib import Path

# ---------------------------------------------------------------------------------------------
# v11.43 (23/12/2026): TU v10.90 FILE NAY KHONG CON CAN - giam sat chay NGAY TRONG Node (pm2 app
# qlnoibo, backend/utils/pcccGiamSat.js). Day chi la DUONG LUI khi onnxruntime-node khong cai duoc.
# Vap that: Nguyen bam chay thu, cua so "thoat luon" (import cv2 nem ModuleNotFoundError vi chua
# setup.cmd) ma khong doc duoc gi. Nay: khong co PCCC_WORKER_NGOAI=1 thi noi ro roi thoat (ma 0);
# thieu thu vien thi noi ten thu vien + setup.cmd; chay tu cua so (TTY) thi cho Enter de chu khong
# bien mat. Chi dung ASCII trong print: cmd.exe bang ma khac la vo chu.
# ---------------------------------------------------------------------------------------------
def _cho_enter_neu_cua_so():
    try:
        if sys.stdin is not None and sys.stdin.isatty():
            input('\nNhan Enter de dong... ')
    except Exception:
        pass


def _bat_worker_ngoai():
    """PCCC_WORKER_NGOAI=1 trong moi truong HOAC trong backend/.env (doc tay, vi dotenv co the chua cai)."""
    if os.environ.get('PCCC_WORKER_NGOAI', '').strip() == '1':
        return True
    try:
        env_path = Path(__file__).resolve().parents[2] / 'backend' / '.env'
        for dong in env_path.read_text(encoding='utf-8', errors='ignore').splitlines():
            d = dong.strip()
            if d.startswith('PCCC_WORKER_NGOAI='):
                return d.split('=', 1)[1].strip().strip('"').strip("'") == '1'
    except Exception:
        pass
    return False


if not _bat_worker_ngoai():
    print('=' * 78)
    print('fire_worker.py: TU v10.90 KHONG CAN CHAY FILE NAY.')
    print('Giam sat chay/khoi chay NGAY TRONG Node (pm2 app qlnoibo). Xem man PCCC > Camera: "Dang giam sat".')
    print('File nay chi la DUONG LUI khi onnxruntime-node khong cai duoc tren may chu. Muon dung that:')
    print('  1) cd services\\fire_detector  &&  setup.cmd      (Python 3.10-3.12, tao .venv, cai thu vien)')
    print('  2) them PCCC_WORKER_NGOAI=1 vao backend\\.env     (hoac set PCCC_WORKER_NGOAI=1 truoc khi chay)')
    print('  3) .venv\\Scripts\\python fire_worker.py          (hoac pm2 start ecosystem.config.js neu da them app)')
    print('=' * 78)
    _cho_enter_neu_cua_so()
    sys.exit(0)

try:
    import cv2
    import numpy as np
    import pyodbc
    import requests
    from dotenv import load_dotenv
except ImportError as _loi_import:
    print('fire_worker.py: THIEU THU VIEN PYTHON (%s).' % _loi_import)
    print('  Chua chay setup.cmd, hoac dang chay bang python ngoai .venv.')
    print('  Chay:  cd services\\fire_detector  &&  setup.cmd   roi   .venv\\Scripts\\python fire_worker.py')
    _cho_enter_neu_cua_so()
    sys.exit(1)

# ------------------------------------------------------------------ đường dẫn & cấu hình
GOC = Path(__file__).resolve().parents[2]                  # ...\QLNoiBo
BACKEND = GOC / 'backend'
THU_MUC_ANH = BACKEND / 'pccc_alerts'                      # KHÔNG phải uploads\ (công khai)
load_dotenv(BACKEND / '.env')

def env(k, mac_dinh=None):
    v = os.getenv(k)
    return mac_dinh if v is None or str(v).strip() == '' else str(v).strip()

PORT            = env('PORT', '3000')
WEBHOOK_URL     = env('PCCC_WEBHOOK_URL', f'http://127.0.0.1:{PORT}/api/pccc/alert')
INTERNAL_KEY    = env('PCCC_INTERNAL_KEY', '')
MODEL_PATH      = Path(env('PCCC_MODEL', str(Path(__file__).parent / 'models' / 'fire_smoke.pt')))
OPENVINO        = env('PCCC_OPENVINO', '0') == '1'
IMGSZ           = int(env('PCCC_IMGSZ', '640'))
FPS             = float(env('PCCC_FPS', '2.5'))
CONSECUTIVE     = int(env('PCCC_CONSECUTIVE', '4'))
COOLDOWN_SECONDS= int(env('PCCC_COOLDOWN', '60'))
SNAPSHOT_SEC    = int(env('PCCC_SNAPSHOT_SEC', '30'))
RELOAD_SEC      = int(env('PCCC_RELOAD_SEC', '300'))
HEARTBEAT_SEC   = 15
FIRE_CLASSES    = {s.strip().lower() for s in env('PCCC_FIRE_CLASSES', 'fire,flame,lua').split(',') if s.strip()}
SMOKE_CLASSES   = {s.strip().lower() for s in env('PCCC_SMOKE_CLASSES', 'smoke,khoi').split(',') if s.strip()}
ODBC_DRIVER     = env('PCCC_ODBC_DRIVER', 'ODBC Driver 17 for SQL Server')

# RTSP qua TCP ổn định hơn UDP (mất gói → khung xám/hỏng → báo giả).
os.environ.setdefault('OPENCV_FFMPEG_CAPTURE_OPTIONS', 'rtsp_transport;tcp|stimeout;5000000')

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(threadName)s] %(levelname)s %(message)s', stream=sys.stdout)
log = logging.getLogger('pccc')

DUNG = threading.Event()

# ------------------------------------------------------------------ SQL Server
def ket_noi_sql():
    """Đọc ĐÚNG các biến mà backend/db.js đọc: DB_SERVER (có thể là host\\instance), DB_PORT (chỉ khi
    không phải named instance), DB_NAME (db.js đọc DB_NAME — .env.example lại ghi DB_DATABASE, nhận cả
    hai), DB_USER/DB_PASSWORD (trống = Windows auth), DB_ENCRYPT, DB_TRUST_CERT."""
    server = env('DB_SERVER', 'localhost')
    port = env('DB_PORT')
    if port and '\\' not in server:
        server = f'{server},{port}'
    db = env('DB_NAME') or env('DB_DATABASE') or 'QLNoiBo'
    user = env('DB_USER')
    pwd = env('DB_PASSWORD', '')
    encrypt = 'yes' if env('DB_ENCRYPT', 'false').lower() == 'true' else 'no'
    trust = 'no' if env('DB_TRUST_CERT', 'true').lower() == 'false' else 'yes'
    phan = f'DRIVER={{{ODBC_DRIVER}}};SERVER={server};DATABASE={db};Encrypt={encrypt};TrustServerCertificate={trust};'
    phan += f'UID={user};PWD={pwd};' if user else 'Trusted_Connection=yes;'
    return pyodbc.connect(phan, timeout=10)

def doc_cameras():
    """Trả dict {Id: {...}} các camera đang bật. Lỗi SQL → trả None (giữ danh sách cũ, không tắt gì)."""
    try:
        cn = ket_noi_sql()
        cur = cn.cursor()
        cur.execute('SELECT Id, TenCamera, RtspUrl, KhuVuc, IgnoreZones, NguongTinCay FROM CameraPCCC WHERE TrangThai = 1')
        ds = {}
        for r in cur.fetchall():
            zones = []
            try:
                raw = json.loads(r.IgnoreZones) if r.IgnoreZones else []
                zones = [tuple(float(x) for x in b) for b in raw if isinstance(b, (list, tuple)) and len(b) == 4]
            except Exception:
                zones = []
            ds[int(r.Id)] = {'id': int(r.Id), 'ten': r.TenCamera, 'rtsp': r.RtspUrl, 'khuVuc': r.KhuVuc or '',
                             'zones': zones, 'nguong': float(r.NguongTinCay or 0.65)}
        cn.close()
        return ds
    except Exception as e:
        log.error('SQL: %s', e)
        return None

# ------------------------------------------------------------------ model
_model = None
_model_lock = threading.Lock()

def nap_model():
    global _model
    from ultralytics import YOLO
    if OPENVINO:
        ov_dir = MODEL_PATH.with_name(MODEL_PATH.stem + '_openvino_model')
        if not ov_dir.exists():
            log.info('OpenVINO: export %s -> %s (chỉ lần đầu)', MODEL_PATH.name, ov_dir.name)
            YOLO(str(MODEL_PATH)).export(format='openvino', imgsz=IMGSZ, half=False)
        _model = YOLO(str(ov_dir), task='detect')
    else:
        _model = YOLO(str(MODEL_PATH))
    ten_lop = {str(v).lower() for v in _model.names.values()}
    if not (ten_lop & FIRE_CLASSES) and not (ten_lop & SMOKE_CLASSES):
        _model = None
        raise ValueError(f'Model có các lớp {sorted(ten_lop)} nhưng KHÔNG lớp nào khớp '
                         f'PCCC_FIRE_CLASSES={sorted(FIRE_CLASSES)} / PCCC_SMOKE_CLASSES={sorted(SMOKE_CLASSES)}. '
                         f'Sửa hai biến đó trong backend\\.env cho khớp tên lớp của model.')
    log.info('Model: %s · lớp: %s · OpenVINO=%s · imgsz=%d', MODEL_PATH.name, sorted(ten_lop), OPENVINO, IMGSZ)

def loai_cua(ten_lop):
    t = str(ten_lop).lower()
    if t in FIRE_CLASSES: return 'FIRE'
    if t in SMOKE_CLASSES: return 'SMOKE'
    return None

def suy_luan(frame, nguong):
    """Trả [(loai, conf, (x1,y1,x2,y2))] — toạ độ pixel."""
    with _model_lock:
        kq = _model.predict(frame, imgsz=IMGSZ, conf=nguong, verbose=False)
    ra = []
    for r in kq:
        if r.boxes is None: continue
        for b in r.boxes:
            loai = loai_cua(_model.names[int(b.cls[0])])
            if not loai: continue
            x1, y1, x2, y2 = (float(v) for v in b.xyxy[0].tolist())
            ra.append((loai, float(b.conf[0]), (x1, y1, x2, y2)))
    return ra

def trong_vung_loai_tru(hop, zones, w, h, loai=None):
    # v11.61: z[4] (tuy chon) = lop bi bo ('SMOKE' | 'FIRE') - cung luat voi pcccGiamSat.worker.js trongVungLoaiTru
    cx = ((hop[0] + hop[2]) / 2) / w
    cy = ((hop[1] + hop[3]) / 2) / h
    return any((len(z) < 5 or z[4] == loai) and z[0] <= cx <= z[2] and z[1] <= cy <= z[3] for z in zones)

# ------------------------------------------------------------------ ảnh & webhook
def ghi_atomic(duong_dan, anh):
    tmp = duong_dan.with_suffix('.tmp.jpg')
    cv2.imwrite(str(tmp), anh, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
    os.replace(tmp, duong_dan)

def ve_khung(frame, phat_hien):
    anh = frame.copy()
    for loai, conf, (x1, y1, x2, y2) in phat_hien:
        mau = (0, 0, 255) if loai == 'FIRE' else (0, 140, 255)
        cv2.rectangle(anh, (int(x1), int(y1)), (int(x2), int(y2)), mau, 3)
        nhan = f'{loai} {conf*100:.0f}%'
        (tw, th), _ = cv2.getTextSize(nhan, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
        cv2.rectangle(anh, (int(x1), int(y1) - th - 10), (int(x1) + tw + 6, int(y1)), mau, -1)
        cv2.putText(anh, nhan, (int(x1) + 3, int(y1) - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    cv2.putText(anh, datetime.now().strftime('%d/%m/%Y %H:%M:%S'), (10, anh.shape[0] - 12),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
    return anh

def goi_webhook(cam, loai, conf, ten_file):
    if not INTERNAL_KEY:
        log.error('Thiếu PCCC_INTERNAL_KEY trong backend\\.env — KHÔNG gọi được webhook.')
        return False
    try:
        r = requests.post(WEBHOOK_URL, json={'cameraId': cam['id'], 'loai': loai, 'doTinCay': round(conf, 4),
                                             'tenFile': ten_file, 'luc': datetime.now().isoformat()},
                          headers={'x-internal-key': INTERNAL_KEY}, timeout=10)
        if r.status_code in (200, 202):
            log.warning('🚨 BÁO %s %s %.0f%% -> #%s', loai, cam['ten'], conf * 100, (r.json().get('data') or {}).get('id'))
            return True
        log.error('Webhook %s: %s', r.status_code, r.text[:200])
    except Exception as e:
        log.error('Webhook: %s', e)
    return False

# ------------------------------------------------------------------ luồng camera
class LuongCamera(threading.Thread):
    def __init__(self, cam):
        super().__init__(name=f"cam{cam['id']}", daemon=True)
        self.cam = cam
        self.dung = threading.Event()
        self.tt = {'ten': cam['ten'], 'ketNoi': False, 'khungDaXet': 0, 'lanCuoi': None, 'loi': None, 'coolTo': 0}

    def cap_nhat(self, cam):
        """Đổi vùng loại trừ / ngưỡng không cần mở lại luồng. Đổi RTSP thì main thread tạo luồng mới."""
        self.cam = cam

    def run(self):
        chu_ky = 1.0 / max(FPS, 0.2)
        lien_tiep = {'FIRE': 0, 'SMOKE': 0}
        snap_luc = 0.0
        while not self.dung.is_set() and not DUNG.is_set():
            cap = cv2.VideoCapture(self.cam['rtsp'], cv2.CAP_FFMPEG)
            try:
                cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            except Exception:
                pass
            if not cap.isOpened():
                self.tt.update(ketNoi=False, loi='không mở được RTSP')
                log.warning('%s: không mở được RTSP, thử lại sau 10s', self.cam['ten'])
                self.dung.wait(10); continue
            self.tt.update(ketNoi=True, loi=None)
            log.info('%s: đã kết nối', self.cam['ten'])
            lan_xet = 0.0
            hong_lien_tiep = 0
            while not self.dung.is_set() and not DUNG.is_set():
                # grab() liên tục để không dồn buffer; chỉ retrieve() khi tới lượt suy luận
                if not cap.grab():
                    hong_lien_tiep += 1
                    if hong_lien_tiep > 25:
                        self.tt.update(ketNoi=False, loi='mất luồng'); log.warning('%s: mất luồng, kết nối lại', self.cam['ten']); break
                    time.sleep(0.05); continue
                hong_lien_tiep = 0
                bay_gio = time.time()
                if bay_gio - lan_xet < chu_ky:
                    continue
                lan_xet = bay_gio
                ok, frame = cap.retrieve()
                if not ok or frame is None or frame.size == 0:
                    continue
                if frame.ndim == 2:                                  # IR xám → 3 kênh
                    frame = cv2.cvtColor(frame, cv2.COLOR_GRAY2BGR)
                h, w = frame.shape[:2]

                if bay_gio - snap_luc >= SNAPSHOT_SEC:
                    snap_luc = bay_gio
                    try: ghi_atomic(THU_MUC_ANH / f"snap_{self.cam['id']}.jpg", frame)
                    except Exception as e: log.error('%s: snapshot: %s', self.cam['ten'], e)

                try:
                    ph = [p for p in suy_luan(frame, self.cam['nguong']) if not trong_vung_loai_tru(p[2], self.cam['zones'], w, h, p[0])]
                except Exception as e:
                    self.tt['loi'] = f'suy luận: {e}'; log.error('%s: suy luận: %s', self.cam['ten'], e); continue
                self.tt['khungDaXet'] += 1
                self.tt['lanCuoi'] = datetime.now().isoformat(timespec='seconds')

                co = {'FIRE': [p for p in ph if p[0] == 'FIRE'], 'SMOKE': [p for p in ph if p[0] == 'SMOKE']}
                for loai in ('FIRE', 'SMOKE'):
                    lien_tiep[loai] = lien_tiep[loai] + 1 if co[loai] else 0
                # Ưu tiên FIRE nếu cả hai cùng đủ ngưỡng liên tiếp
                loai_bao = next((l for l in ('FIRE', 'SMOKE') if lien_tiep[l] >= CONSECUTIVE), None)
                if loai_bao and bay_gio >= self.tt['coolTo']:
                    tot_nhat = max(co[loai_bao], key=lambda p: p[1])
                    ten_file = f"alert_{self.cam['id']}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.jpg"
                    try:
                        ghi_atomic(THU_MUC_ANH / ten_file, ve_khung(frame, ph))
                    except Exception as e:
                        log.error('%s: ghi ảnh: %s', self.cam['ten'], e); ten_file = None
                    goi_webhook(self.cam, loai_bao, tot_nhat[1], ten_file)
                    self.tt['coolTo'] = bay_gio + COOLDOWN_SECONDS
                    lien_tiep = {'FIRE': 0, 'SMOKE': 0}
            cap.release()
        self.tt['ketNoi'] = False

# ------------------------------------------------------------------ main
def ghi_nhip_tim(luong, san_sang=True, loi=None):
    j = {'luc': datetime.now().isoformat(timespec='seconds'), 'pid': os.getpid(), 'model': MODEL_PATH.name,
         'openvino': OPENVINO, 'fps': FPS, 'sanSang': bool(san_sang), 'loi': loi,
         'cameras': {str(i): dict(l.tt, coolTo=None) for i, l in luong.items()}}
    tmp = THU_MUC_ANH / '_worker.tmp'
    tmp.write_text(json.dumps(j, ensure_ascii=False), encoding='utf-8')
    os.replace(tmp, THU_MUC_ANH / '_worker.json')

# ------------------------------------------------------------------ cổng gác cấu hình
CHO_LAI_GIAY = 30

def thu_san_sang():
    """Trả None nếu đủ điều kiện chạy; ngược lại trả CHUỖI LÝ DO đã thân thiện.

    🔴 CỐ Ý KHÔNG `raise SystemExit`. Dưới PM2, thoát = restart = vòng lặp 50 lần, lỗi chôn trong
    logs\\pccc-worker.err.log và màn PCCC chỉ nói "worker KHÔNG chạy" chứ không nói VÌ SAO.
    Thay vào đó giữ MỘT tiến trình sống, ghi lý do vào nhịp tim để hiện thẳng trên màn PCCC, và thử
    lại mỗi 30 giây — anh sửa .env hoặc đặt model xong là worker TỰ nhận, không phải restart."""
    if not INTERNAL_KEY or len(INTERNAL_KEY) < 16:
        return ('Thiếu PCCC_INTERNAL_KEY trong backend\\.env (phải ≥ 16 ký tự). '
                'Sinh: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"')
    if not MODEL_PATH.exists():
        return (f'Không thấy model: {MODEL_PATH}. Đặt file .pt (lớp fire/smoke) vào đó, '
                f'hoặc trỏ PCCC_MODEL trong backend\\.env. Worker không chạy mù.')
    if _model is None:
        try:
            nap_model()
        except Exception as e:
            return f'Nạp model hỏng: {e}'
    try:
        ket_noi_sql().close()
    except Exception as e:
        return (f'Không kết nối được SQL Server: {e} — kiểm DB_SERVER/DB_NAME/DB_USER trong '
                f'backend\\.env và PCCC_ODBC_DRIVER (đang dùng "{ODBC_DRIVER}").')
    return None

def main():
    THU_MUC_ANH.mkdir(parents=True, exist_ok=True)
    signal.signal(signal.SIGINT, lambda *_: DUNG.set())
    try: signal.signal(signal.SIGTERM, lambda *_: DUNG.set())
    except Exception: pass

    daBao = None
    while not DUNG.is_set():
        thieu = thu_san_sang()
        if not thieu: break
        try: ghi_nhip_tim({}, san_sang=False, loi=thieu)
        except Exception: pass
        if thieu != daBao:          # không spam log mỗi 30 giây cùng một dòng
            daBao = thieu
            log.error('CHƯA CHẠY ĐƯỢC — %s', thieu)
            log.error('Worker VẪN SỐNG và thử lại mỗi %ds; sửa xong KHÔNG cần pm2 restart. '
                      'Màn PCCC › Camera cũng hiện đúng dòng lý do này.', CHO_LAI_GIAY)
        DUNG.wait(CHO_LAI_GIAY)
    if DUNG.is_set():
        log.info('Dừng worker.')
        return
    log.info('Đủ điều kiện chạy — bắt đầu giám sát.')

    luong = {}
    lan_nap = 0.0
    lan_tim = 0.0
    while not DUNG.is_set():
        if time.time() - lan_nap >= RELOAD_SEC or not luong:
            lan_nap = time.time()
            ds = doc_cameras()
            if ds is not None:
                # tắt những camera không còn bật / đổi RTSP
                for cid in list(luong):
                    if cid not in ds or ds[cid]['rtsp'] != luong[cid].cam['rtsp']:
                        log.info('Dừng camera %s', luong[cid].cam['ten']); luong[cid].dung.set(); del luong[cid]
                # mở camera mới, cập nhật zones/ngưỡng camera cũ
                for cid, cam in ds.items():
                    if cid in luong: luong[cid].cap_nhat(cam)
                    else:
                        log.info('Mở camera %s (%s)', cam['ten'], cam['khuVuc']); luong[cid] = LuongCamera(cam); luong[cid].start()
                if not ds: log.info('Không có camera nào đang bật (TrangThai = 1).')
        if time.time() - lan_tim >= HEARTBEAT_SEC:
            lan_tim = time.time()
            try: ghi_nhip_tim(luong)
            except Exception as e: log.error('nhịp tim: %s', e)
        DUNG.wait(1)

    for l in luong.values(): l.dung.set()
    log.info('Dừng worker.')

if __name__ == '__main__':
    main()
