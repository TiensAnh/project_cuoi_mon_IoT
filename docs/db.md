# Thiết kế schema DB

Cập nhật: 2026-12-02

Lưu ý: khi dự án chạy thật, file migration SQL trong `backend/` là chuẩn. File này mô tả ý định thiết kế và phải khớp với migration.

## Quy ước chung
- Hệ quản trị: SQLite (file local, bật `PRAGMA foreign_keys = ON` và `PRAGMA journal_mode = WAL`).
- Tên bảng và cột: `snake_case`.
- Thời gian: lưu chuẩn ISO-8601 UTC dạng `TEXT` (ví dụ `2026-12-02T07:30:00.000Z`).
- Boolean: lưu dạng `INTEGER` (`0` = false, `1` = true).

## Các bảng

### `devices`
- Mục đích: Lưu trạng thái mới nhất và cấu hình hiện tại của từng thiết bị ESP32.
- Cột chính:
  - `id` (`TEXT PRIMARY KEY`): mã thiết bị (mặc định `esp32-01`).
  - `name` (`TEXT NOT NULL`): tên hiển thị thiết bị.
  - `mode` (`TEXT NOT NULL DEFAULT 'AUTO'`): `'AUTO'` hoặc `'MANUAL'`.
  - `dry_threshold` (`INTEGER NOT NULL DEFAULT 2900`): ngưỡng khô để bật bơm (0–4095).
  - `wet_threshold` (`INTEGER NOT NULL DEFAULT 1500`): ngưỡng ướt để tắt bơm (0–4095).
  - `max_run_sec` (`INTEGER NOT NULL DEFAULT 15`): thời gian bơm chạy liên tục tối đa (giây).
  - `cooldown_sec` (`INTEGER NOT NULL DEFAULT 60`): thời gian nghỉ bắt buộc sau khi tự ngắt an toàn (giây).
  - `is_online` (`INTEGER NOT NULL DEFAULT 0`): trạng thái kết nối MQTT (`1` = online, `0` = offline).
  - `pump_on` (`INTEGER NOT NULL DEFAULT 0`): trạng thái bơm hiện tại (`1` = bật, `0` = tắt).
  - `last_moisture_raw` (`INTEGER`): giá trị ADC cảm biến gần nhất.
  - `last_moisture_pct` (`INTEGER`): phần trăm độ ẩm gần nhất (0–100).
  - `last_seen_at` (`TEXT`): thời điểm nhận gói tin gần nhất.
  - `updated_at` (`TEXT NOT NULL`): thời điểm cập nhật bản ghi gần nhất.
- Quan hệ: 1-nhiều với `telemetry_logs` và `pump_events`.

### `telemetry_logs`
- Mục đích: Lưu lịch sử đo độ ẩm theo thời gian để vẽ biểu đồ.
- Cột chính:
  - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
  - `device_id` (`TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE`)
  - `moisture_raw` (`INTEGER NOT NULL`): giá trị ADC cảm biến (0–4095).
  - `moisture_pct` (`INTEGER NOT NULL`): phần trăm độ ẩm (0–100).
  - `pump_on` (`INTEGER NOT NULL DEFAULT 0`): trạng thái bơm tại thời điểm đo.
  - `recorded_at` (`TEXT NOT NULL`): thời điểm ghi nhận.
- Quan hệ: thuộc về `devices(id)`.

### `pump_events`
- Mục đích: Lưu nhật ký bật/tắt bơm và sự kiện cảnh báo tự ngắt an toàn.
- Cột chính:
  - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
  - `device_id` (`TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE`)
  - `event_type` (`TEXT NOT NULL`): `'pump_on'`, `'pump_off'`, hoặc `'safety_cutoff'`.
  - `trigger_source` (`TEXT NOT NULL`): `'auto'`, `'manual'`, hoặc `'safety_timeout'`.
  - `moisture_raw` (`INTEGER`): giá trị độ ẩm tại thời điểm xảy ra sự kiện.
  - `duration_sec` (`INTEGER`): thời lượng bơm đã chạy (ghi khi tắt hoặc tự ngắt).
  - `message` (`TEXT`): mô tả ngắn sự kiện/cảnh báo.
  - `created_at` (`TEXT NOT NULL`): thời điểm xảy ra sự kiện.
- Quan hệ: thuộc về `devices(id)`.

## Ràng buộc / index đặc biệt
- `CHECK (mode IN ('AUTO', 'MANUAL'))` trên `devices.mode`.
- `CHECK (wet_threshold < dry_threshold)` trên `devices`.
- `INDEX idx_telemetry_device_time ON telemetry_logs(device_id, recorded_at DESC)` để truy vấn biểu đồ theo khung giờ nhanh.
- `INDEX idx_pump_events_device_time ON pump_events(device_id, created_at DESC)` để lấy nhật ký mới nhất nhanh.
