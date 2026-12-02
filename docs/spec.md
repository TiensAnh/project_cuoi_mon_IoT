# Đặc tả tổng dự án (Spec)

Cập nhật: 2026-12-02

## 1. Mục tiêu và đối tượng sử dụng
- Dự án giải quyết bài toán gì: Xây dựng hệ thống tưới nước tự động IoT dựa trên ESP32 kết nối MQTT Broker, kèm Backend (Node.js + SQLite) và Web Dashboard (React) để giám sát độ ẩm đất realtime, điều khiển bơm từ xa, cấu hình ngưỡng tưới và xem lịch sử tưới.
- Người dùng / vai trò chính: Người vận hành hệ thống tưới / sinh viên demo đồ án cuối môn IoT (không phân quyền phức tạp ở bản v1).

## 2. Phạm vi tổng thể
- Các tính năng / nhóm chức năng cốt lõi (Làm):
  - Đọc cảm biến độ ẩm đất (GPIO 34) và điều khiển relay bơm nước (GPIO 26) trên ESP32.
  - Giao tiếp 2 chiều qua MQTT Broker (HiveMQ Cloud, TLS) kèm trạng thái Online/Offline (MQTT LWT).
  - Tự động tưới theo 2 ngưỡng (hysteresis: `dryThreshold`, `wetThreshold`), hỗ trợ chuyển chế độ `AUTO` / `MANUAL`.
  - Cơ chế an toàn bơm: giới hạn thời gian chạy tối đa (`maxRunSec`, mặc định 15s) và thời gian nghỉ (`cooldownSec`, mặc định 60s) sau khi tự ngắt; lưu cấu hình vào flash (`Preferences`) để mất mạng/mất điện vẫn hoạt động an toàn.
  - Web Dashboard realtime (Socket.IO): hiển thị độ ẩm (raw & %), trạng thái bơm, trạng thái thiết bị, nút bật/tắt bơm, form chỉnh cấu hình, biểu đồ lịch sử độ ẩm (1h / 6h / 24h) và bảng nhật ký tưới/cảnh báo.
- Ngoài phạm vi (Không làm ở giai đoạn hiện tại):
  - Đăng nhập / phân quyền nhiều người dùng (Auth/RBAC).
  - Hẹn giờ tưới theo lịch cố định (Cron/Schedule).
  - Quản lý đa thiết bị phức tạp trên giao diện (schema DB và MQTT topic vẫn thiết kế theo `deviceId` để sẵn sàng mở rộng).

## 3. Quy tắc nghiệp vụ và ràng buộc chung
- Quy tắc cốt lõi toàn hệ thống:
  - Cảm biến độ ẩm đất đọc giá trị ADC (0–4095): giá trị càng cao đất càng khô (`dryThreshold > wetThreshold`).
  - Trong chế độ `AUTO`: bật bơm khi `moistureRaw >= dryThreshold` và không đang trong thời gian nghỉ (`cooldown`); tắt bơm khi `moistureRaw <= wetThreshold`.
  - Trong chế độ `MANUAL`: bật/tắt bơm theo lệnh từ web, không bị logic tự động ghi đè.
  - Ở cả hai chế độ `AUTO` và `MANUAL`, nếu bơm chạy liên tục đạt `maxRunSec` thì ESP32 tự ngắt ngay lập tức (`safety_cutoff`), bật thời gian nghỉ `cooldownSec` và gửi sự kiện cảnh báo lên MQTT.
  - Khi mất Wi-Fi hoặc mất MQTT, ESP32 tự thử kết nối lại theo kiểu non-blocking, vẫn duy trì logic tưới và ngắt an toàn cục bộ.
- Ràng buộc phi chức năng:
  - Không lưu mật khẩu Wi-Fi, tài khoản MQTT hoặc khóa bí mật trong Git (`secrets.h` và `.env` phải nằm trong `.gitignore`).
  - Backend validate toàn bộ dữ liệu đầu vào trước khi lưu DB hoặc publish MQTT.

## 4. Công nghệ và kiến trúc
- Firmware: ESP32 (Arduino C++), `WiFi.h`, `WiFiClientSecure.h`, `PubSubClient`, `ArduinoJson`, `Preferences`.
- MQTT Broker: HiveMQ Cloud (TLS port 8883, có thể đổi sang Mosquitto local qua cấu hình).
- Backend: Node.js, TypeScript, Express, `mqtt`, Socket.IO.
- Cơ sở dữ liệu: SQLite (`node:sqlite` tích hợp sẵn trong Node.js).
- Frontend: React, Vite, TypeScript, Tailwind CSS, Recharts, `socket.io-client`.
- Luồng kiến trúc: `ESP32` ⇄ `MQTT Broker` ⇄ `Backend (Express + MQTT + Socket.IO + SQLite)` ⇄ `Frontend (React)`.

### Giao thức MQTT Topics
Tiền tố theo mã thiết bị (mặc định `esp32-01`):
- `tuoi/<deviceId>/telemetry` (ESP32 → BE, định kỳ 2–5s): `{ "moistureRaw": 2400, "moisturePercent": 42, "pumpOn": false, "mode": "AUTO", "uptimeSec": 120 }`
- `tuoi/<deviceId>/status` (ESP32 → BE, Retained + LWT): `"online"` hoặc `"offline"`
- `tuoi/<deviceId>/event` (ESP32 → BE): `{ "eventType": "pump_on" | "pump_off" | "safety_cutoff", "triggerSource": "auto" | "manual" | "safety_timeout", "moistureRaw": 2950, "durationSec": 15, "message": "..." }`
- `tuoi/<deviceId>/cmd/pump` (BE → ESP32): `{ "action": "ON" | "OFF" }`
- `tuoi/<deviceId>/cmd/config` (BE → ESP32, Retained): `{ "mode": "AUTO" | "MANUAL", "dryThreshold": 2900, "wetThreshold": 1500, "maxRunSec": 15, "cooldownSec": 60 }`

## 5. Cấu trúc thư mục
```text
smart-irrigation/
  firmware/        # Mã nguồn ESP32 MQTT (sketch .ino và secrets.h.example)
  backend/         # API Express, MQTT bridge, Socket.IO và SQLite
  frontend/        # Web Dashboard React + Vite + Tailwind + Recharts
  docs/            # Đặc tả (spec.md), thiết kế DB (db.md) và tiến độ (progress/)
```

## 6. Lệnh chạy
- Cài đặt: `npm install` trong `backend/` và `frontend/`
- Chạy dev: `npm run dev` trong `backend/` và `frontend/`
- Lint / Typecheck: `npm run typecheck` trong `backend/` và `frontend/`
- Build: `npm run build` trong `backend/` và `frontend/`
- Chạy migration: tự động chạy khi khởi động `backend/` (SQLite)

## 7. Quy ước chung của dự án
- Mã nguồn rõ ràng từng bước, tách logic nghiệp vụ khỏi route/component.
- Mọi secret đi qua biến môi trường (`.env`) hoặc `secrets.h` (kèm file `.example` trong repo).
