-- Khởi tạo schema SQLite cho hệ thống tưới tự động MQTT
PRAGMA foreign_keys = ON;

-- Bảng lưu trạng thái mới nhất và cấu hình hiện tại của từng thiết bị ESP32
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'AUTO' CHECK (mode IN ('AUTO', 'MANUAL')),
  dry_threshold INTEGER NOT NULL DEFAULT 2900,
  wet_threshold INTEGER NOT NULL DEFAULT 1500,
  max_run_sec INTEGER NOT NULL DEFAULT 15,
  cooldown_sec INTEGER NOT NULL DEFAULT 60,
  is_online INTEGER NOT NULL DEFAULT 0 CHECK (is_online IN (0, 1)),
  pump_on INTEGER NOT NULL DEFAULT 0 CHECK (pump_on IN (0, 1)),
  last_moisture_raw INTEGER,
  last_moisture_pct INTEGER,
  last_seen_at TEXT,
  updated_at TEXT NOT NULL,
  CHECK (wet_threshold < dry_threshold)
);

-- Bảng lưu lịch sử đo độ ẩm theo thời gian để vẽ biểu đồ
CREATE TABLE IF NOT EXISTS telemetry_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  moisture_raw INTEGER NOT NULL,
  moisture_pct INTEGER NOT NULL,
  pump_on INTEGER NOT NULL DEFAULT 0 CHECK (pump_on IN (0, 1)),
  recorded_at TEXT NOT NULL
);

-- Bảng lưu nhật ký bật/tắt bơm và cảnh báo tự ngắt an toàn
CREATE TABLE IF NOT EXISTS pump_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('pump_on', 'pump_off', 'safety_cutoff')),
  trigger_source TEXT NOT NULL CHECK (trigger_source IN ('auto', 'manual', 'safety_timeout')),
  moisture_raw INTEGER,
  duration_sec INTEGER,
  message TEXT,
  created_at TEXT NOT NULL
);

-- Index phục vụ truy vấn biểu đồ độ ẩm và nhật ký bơm theo thời gian
CREATE INDEX IF NOT EXISTS idx_telemetry_device_time
  ON telemetry_logs(device_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_pump_events_device_time
  ON pump_events(device_id, created_at DESC);
