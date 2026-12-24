# Worker AI PCCC — cài đặt trên máy chủ Windows 10

> **v10.90 (13/12/2026) trở đi: KHÔNG cần Python nữa.** Giám sát chạy ngay trong Node (`backend\utils\pcccGiamSat.js`, luồng phụ):
> `cd backend && npm install onnxruntime-node` + model **`.onnx`** + `.env` (`PCCC_MODEL`, `PCCC_TEN_LOP`). Hướng dẫn mới: `docs/TRIEN_KHAI_v936_v940.md` §88.6 và §116.
> Phần dưới đây là ĐƯỜNG LÙI (worker Python ngoài) — chỉ dùng khi onnxruntime-node không cài được trên máy chủ.

## 1. Cần có trước

| Thứ | Vì sao |
|---|---|
| **Python 3.10 – 3.12** (64-bit) | ultralytics / torch chưa ổn định trên 3.13 |
| **ODBC Driver 17 (hoặc 18) for SQL Server** | `pyodbc` kết nối SQL Server. Máy đang có Driver 13 (thấy ở lỗi sqlcmd hôm 11/12) — **cài thêm 17**, hoặc đặt `PCCC_ODBC_DRIVER=ODBC Driver 13 for SQL Server` trong `.env` nếu không cài được |
| **Model `.pt` cháy/khói** | ultralytics **không** có model PCCC chính thức. Đặt file vào `services\fire_detector\models\fire_smoke.pt` (hoặc trỏ `PCCC_MODEL`). Tên lớp tuỳ nguồn — khai ở `PCCC_FIRE_CLASSES` / `PCCC_SMOKE_CLASSES` |
| Camera có **sub-stream** | Dùng link RTSP sub-stream (độ phân giải thấp) — đủ cho phát hiện, nhẹ CPU gấp nhiều lần |

## 2. Cài — một lệnh

```
cd D:\QLSX\services\fire_detector
setup.cmd
```

(bấm đôi `setup.cmd` cũng được). Nó kiểm bản Python, tạo `.venv`, cài thư viện, rồi liệt kê các ODBC Driver đang có để anh biết điền `PCCC_ODBC_DRIVER` thế nào.

🔴 **PM2 không làm thay được bước này** — PM2 chỉ *chạy* `python.exe`, không tạo được venv và không cài được thư viện.

Thêm vào `D:\QLSX\backend\.env` (Nguyen gõ thẳng, không dán vào chat — CLAUDE.md §3):

```
PCCC_INTERNAL_KEY=<chuỗi ngẫu nhiên ≥ 32 ký tự>
TELEGRAM_BOT_TOKEN=<token bot>
TELEGRAM_PCCC_GROUP_ID=<id nhóm, dạng -100xxxxxxxxxx>
PCCC_MODEL=services/fire_detector/models/fire_smoke.pt
PCCC_OPENVINO=1
# tuỳ chọn:
# PCCC_FIRE_CLASSES=fire,flame      PCCC_SMOKE_CLASSES=smoke
# PCCC_FPS=2.5  PCCC_CONSECUTIVE=4  PCCC_COOLDOWN=60  PCCC_SNAPSHOT_SEC=30  PCCC_RELOAD_SEC=300
# PCCC_ODBC_DRIVER=ODBC Driver 17 for SQL Server
```

Worker đọc `DB_SERVER / DB_DATABASE / DB_USER / DB_PASSWORD` **cùng file `.env` với Node** — không có cấu hình CSDL thứ hai.

## 3. Chạy thử tay — **KHÔNG BẮT BUỘC**

Từ v10.88a worker **không tự thoát** khi thiếu điều kiện: nó sống, ghi lý do vào nhịp tim, thử lại mỗi 30 s, và **màn PCCC › Camera hiện thẳng dòng lý do đó** (thiếu model, sai ODBC, thiếu khoá…). Sửa xong worker tự nhận, **không cần `pm2 restart`**.

Nên anh đi thẳng PM2 ở mục 4 được. Chỉ chạy tay khi muốn xem log cuộn trực tiếp:

```
cd D:\QLSX
services\fire_detector\.venv\Scripts\python services\fire_detector\fire_worker.py
```

## 4. Chạy bằng PM2 (cùng app Node)

```
cd D:\QLSX
pm2 start ecosystem.config.js
pm2 save
```

`ecosystem.config.js` ở gốc dự án chạy **cả hai** tiến trình: `qlnoibo` (Node) và `pccc-worker` (Python). Node phải `exec_mode: fork`, 1 instance — chat SSE và phiên Zalo sống trong RAM một tiến trình (ghi rõ ở `chatBus.js`).

## 5. Dấu hiệu sống

- `backend\pccc_alerts\_worker.json` cập nhật mỗi 15 s → màn PCCC hiện **● worker đang chạy**.
- `backend\pccc_alerts\snap_<id>.jpg` mỗi 30 s cho camera đang bật → dùng để vẽ vùng loại trừ.
- Log: `pm2 logs pccc-worker`.

## 6. Giảm báo giả — làm theo thứ tự

1. Vẽ **vùng loại trừ** trên ảnh snapshot (bàn là hơi nước, cửa sổ nắng, đèn) ở màn PCCC › Camera.
2. Tăng **ngưỡng tin cậy** riêng camera hay báo giả (0.65 → 0.75).
3. Mỗi báo giả: bấm **"Báo giả"** ở Lịch sử — dữ liệu đó để sau này huấn luyện lại model.
4. Vẫn giả nhiều ⇒ cần model khác hoặc huấn luyện thêm bằng chính ảnh xưởng mình — không chỉnh ở mức mã được nữa.
