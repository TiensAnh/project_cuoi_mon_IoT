// Đọc và kiểm tra cấu hình biến môi trường cho backend
import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

// Kiểu cấu hình môi trường của ứng dụng
export interface AppEnv {
  port: number;
  corsOrigin: string;
  sqlitePath: string;
  mqttUrl: string;
  mqttUsername: string;
  mqttPassword: string;
  mqttTopicPrefix: string;
  defaultDeviceId: string;
}

// Chuyển chuỗi cổng sang số nguyên hợp lệ, dùng giá trị mặc định nếu không hợp lệ
function parsePort(rawPort: string | undefined, fallback: number): number {
  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }
  return parsed;
}

// Tạo đối tượng cấu hình môi trường dùng chung toàn backend
export function loadEnv(): AppEnv {
  const rawSqlitePath = process.env.SQLITE_PATH || "./data/irrigation.db";
  const resolvedSqlitePath = path.resolve(process.cwd(), rawSqlitePath);

  return {
    port: parsePort(process.env.PORT, 4000),
    corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
    sqlitePath: resolvedSqlitePath,
    mqttUrl: (process.env.MQTT_URL || "").trim(),
    mqttUsername: (process.env.MQTT_USERNAME || "").trim(),
    mqttPassword: process.env.MQTT_PASSWORD || "",
    mqttTopicPrefix: (process.env.MQTT_TOPIC_PREFIX || "tuoi").trim(),
    defaultDeviceId: (process.env.DEFAULT_DEVICE_ID || "esp32-01").trim(),
  };
}
