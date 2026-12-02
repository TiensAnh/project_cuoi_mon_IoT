# Hệ thống tưới nước tự động IoT (ESP32 + MQTT + Node.js + React)

Đồ án hệ thống tưới cây tự động giám sát và điều khiển từ xa theo thời gian thực qua **MQTT (HiveMQ Cloud)**, kết hợp **Backend Node.js + SQLite + Socket.IO** và **Web Dashboard React**.

## 1. Kiến trúc hệ thống

```text
ESP32 (Cảm biến độ ẩm + Relay bơm)
        ↕  MQTT over TLS (HiveMQ Cloud / Mosquitto)
Backend (Node.js + Express + TypeScript + SQLite + Socket.IO)
        ↕  REST API + WebSocket (Realtime)
Frontend (React + Vite + Tailwind CSS + Recharts)
```

### Tính năng chính
- **Giám sát realtime:** Độ ẩm đất (% và ADC raw), trạng thái máy bơm, trạng thái thiết bị Online/Offline (MQTT Last Will & Testament).
- **Điều khiển & cấu hình từ xa:** Bật/tắt bơm thủ công, chuyển chế độ `AUTO` / `MANUAL`, chỉnh ngưỡng khô/ướt và tham số an toàn (`maxRunSec`, `cooldownSec`) lưu vào flash (`Preferences`) của ESP32.
- **Bảo vệ bơm 2 lớp:** Tự động ngắt bơm khi chạy liên tục quá `maxRunSec` (mặc định `15s`) và nghỉ bắt buộc `cooldownSec` (mặc định `60s`) kèm cảnh báo realtime trên web. Mất Wi-Fi/MQTT mạch vẫn tự tưới an toàn cục bộ.
- **Lịch sử & biểu đồ:** Biểu đồ diễn biến độ ẩm theo khung `1 giờ` / `6 giờ` / `24 giờ` và bảng nhật ký bật/tắt bơm.

## 2. Cấu trúc thư mục

```text
smart-irrigation/
  firmware/esp32_mqtt_irrigation/  # Code ESP32 (.ino) và secrets.h.example
  backend/                         # API Express, MQTT bridge, SQLite, Socket.IO và script giả lập
  frontend/                        # Web Dashboard React + Vite + Tailwind + Recharts
  docs/                            # Đặc tả (spec.md), thiết kế DB (db.md) và tiến độ (progress/)
```

## 3. Sơ đồ nối chân ESP32

| Linh kiện | Chân ESP32 | Ghi chú |
|---|---|---|
| Cảm biến độ ẩm đất (AO) | `GPIO 34` | Đọc ADC 0–4095 (giá trị càng cao đất càng khô) |
| Module Relay bơm nước (IN) | `GPIO 26` | Mức `HIGH` bật bơm, mặc định `LOW` khi khởi động |

## 4. Giao thức MQTT Topics

Tiền tố mặc định `tuoi`, mã thiết bị mặc định `esp32-01`:

| Topic | Chiều | Retained | Mô tả |
|---|---|---|---|
| `tuoi/<id>/telemetry` | ESP32 → BE | Không | `{ moistureRaw, moisturePercent, pumpOn, mode, uptimeSec }` |
| `tuoi/<id>/status` | ESP32 → BE | Có (LWT) | `"online"` hoặc `"offline"` |
| `tuoi/<id>/event` | ESP32 → BE | Không | `{ eventType, triggerSource, moistureRaw, durationSec, message }` |
| `tuoi/<id>/cmd/pump` | BE → ESP32 | Không | `{ action: "ON" \| "OFF" }` |
| `tuoi/<id>/cmd/config` | BE → ESP32 | Có | `{ mode, dryThreshold, wetThreshold, maxRunSec, cooldownSec }` |

## 5. Hướng dẫn cài đặt và chạy thử

### Yêu cầu môi trường
- **Node.js >= 22.5** (khuyến nghị Node 24/25 vì dùng sẵn `node:sqlite` tích hợp).
- Tài khoản miễn phí tại [HiveMQ Cloud](https://console.hivemq.cloud/) (tạo 1 Serverless Cluster và 1 cặp Username/Password trong mục *Access Management*).

### Bước 1: Cấu hình và chạy Backend
```bash
cd backend
npm install
copy .env.example .env
```
Mở `backend/.env` và điền thông tin HiveMQ Cloud:
```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
SQLITE_PATH=./data/irrigation.db
MQTT_URL=mqtts://<cluster-id>.s1.eu.hivemq.cloud:8883
MQTT_USERNAME=<username_mqtt>
MQTT_PASSWORD=<password_mqtt>
MQTT_TOPIC_PREFIX=tuoi
DEFAULT_DEVICE_ID=esp32-01
```
Chạy Backend:
```bash
npm run dev
```

### Bước 2: Chạy Frontend
Mở terminal thứ 2:
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```
Truy cập Web Dashboard tại `http://localhost:5173`.

### Bước 3: Kiểm thử trọn luồng bằng Script giả lập ESP32 (không cần cắm mạch)
Mở terminal thứ 3 (sau khi đã cấu hình `backend/.env`):
```bash
cd backend
npm run simulate
```
- Script sẽ tự gửi độ ẩm tăng/giảm, tự động bật/tắt bơm theo ngưỡng, nhận lệnh từ Web Dashboard và gửi sự kiện nhật ký.
- Để test nhanh cảnh báo **tự ngắt an toàn (`safety_cutoff`)**, chạy:
```powershell
$env:SIM_FORCE_DRY="1"; npm run simulate
```

## 6. Nạp Firmware vào ESP32 thật
1. Mở Arduino IDE, cài board **ESP32 by Espressif Systems**.
2. Cài 2 thư viện trong Library Manager:
   - **PubSubClient** (Nick O'Leary)
   - **ArduinoJson** (Benoit Blanchon, bản v7)
3. Trong `firmware/esp32_mqtt_irrigation/`, sao chép `secrets.h.example` thành `secrets.h` và điền Wi-Fi 2.4GHz cùng thông tin HiveMQ Cloud (file `secrets.h` đã nằm trong `.gitignore`).
4. Mở `esp32_mqtt_irrigation.ino`, chọn đúng board ESP32 + cổng COM rồi bấm **Upload**.

## 7. Lệnh kiểm tra build
```bash
# Kiểm tra Backend
cd backend && npm run typecheck && npm run build

# Kiểm tra Frontend
cd frontend && npm run typecheck && npm run build
```
