// Script giả lập thiết bị ESP32 qua MQTT để kiểm thử trọn luồng BE + DB + FE khi chưa cắm mạch thật
import dotenv from "dotenv";
import mqtt from "mqtt";

dotenv.config();

const MQTT_URL = (process.env.MQTT_URL || "").trim();
const MQTT_USERNAME = (process.env.MQTT_USERNAME || "").trim();
const MQTT_PASSWORD = process.env.MQTT_PASSWORD || "";
const TOPIC_PREFIX = (process.env.MQTT_TOPIC_PREFIX || "tuoi").trim();
const DEVICE_ID = (process.env.DEFAULT_DEVICE_ID || "esp32-01").trim();

// Bật SIM_FORCE_DRY=1 nếu muốn giữ đất khô liên tục để kiểm thử cảnh báo safety_cutoff
const FORCE_DRY_MODE = process.env.SIM_FORCE_DRY === "1";

const ADC_DRY_MAX = 3600;
const ADC_WET_MIN = 1200;

if (!MQTT_URL) {
  console.error("[SIM] Chưa cấu hình MQTT_URL trong backend/.env. Vui lòng tạo file .env trước khi chạy.");
  process.exit(1);
}

// Trạng thái giả lập giống firmware ESP32 thật
let mode: "AUTO" | "MANUAL" = "AUTO";
let dryThreshold = 2900;
let wetThreshold = 1500;
let maxRunSec = 15;
let cooldownSec = 60;

let moistureRaw = 2450;
let pumpOn = false;
let pumpStartedAtMs = 0;
let cooldownUntilMs = 0;
const startedAtMs = Date.now();

const topicTelemetry = `${TOPIC_PREFIX}/${DEVICE_ID}/telemetry`;
const topicStatus = `${TOPIC_PREFIX}/${DEVICE_ID}/status`;
const topicEvent = `${TOPIC_PREFIX}/${DEVICE_ID}/event`;
const topicCmdPump = `${TOPIC_PREFIX}/${DEVICE_ID}/cmd/pump`;
const topicCmdConfig = `${TOPIC_PREFIX}/${DEVICE_ID}/cmd/config`;

// Quy đổi giá trị ADC (cao = khô, thấp = ướt) sang phần trăm 0..100%
function rawToPercent(raw: number): number {
  const pct = Math.round(((ADC_DRY_MAX - raw) / (ADC_DRY_MAX - ADC_WET_MIN)) * 100);
  if (pct < 0) return 0;
  if (pct > 100) return 100;
  return pct;
}

const client = mqtt.connect(MQTT_URL, {
  clientId: `sim-esp32-${DEVICE_ID}-${Math.random().toString(16).slice(2, 6)}`,
  username: MQTT_USERNAME || undefined,
  password: MQTT_PASSWORD || undefined,
  clean: true,
  will: {
    topic: topicStatus,
    payload: Buffer.from("offline"),
    qos: 1,
    retain: true,
  },
});

// Gửi sự kiện bơm lên topic event
function publishEvent(
  eventType: "pump_on" | "pump_off" | "safety_cutoff",
  triggerSource: "auto" | "manual" | "safety_timeout",
  durationSec: number,
  message: string,
): void {
  const payload = JSON.stringify({
    eventType,
    triggerSource,
    moistureRaw,
    durationSec,
    message,
  });
  client.publish(topicEvent, payload, { qos: 1, retain: false });
  console.log(`[SIM] Event -> ${eventType} (${triggerSource}): ${message}`);
}

// Bật bơm giả lập
function turnPumpOn(source: "auto" | "manual", message: string): void {
  if (pumpOn) return;
  pumpOn = true;
  pumpStartedAtMs = Date.now();
  publishEvent("pump_on", source, 0, message);
}

// Tắt bơm giả lập
function turnPumpOff(
  eventType: "pump_off" | "safety_cutoff",
  source: "auto" | "manual" | "safety_timeout",
  message: string,
): void {
  if (!pumpOn) return;
  const durationSec = Math.round((Date.now() - pumpStartedAtMs) / 1000);
  pumpOn = false;
  publishEvent(eventType, source, durationSec, message);
}

// Kết nối thành công: gửi status online retained và đăng ký topic điều khiển
client.on("connect", () => {
  console.log(`[SIM] Đã kết nối MQTT broker cho thiết bị giả lập ${DEVICE_ID}.`);
  if (FORCE_DRY_MODE) {
    console.log("[SIM] Đang bật chế độ SIM_FORCE_DRY=1 để kiểm thử tự ngắt an toàn.");
  }
  client.publish(topicStatus, "online", { qos: 1, retain: true });
  client.subscribe([topicCmdPump, topicCmdConfig], { qos: 1 });
});

// Nhận lệnh bật/tắt bơm và cấu hình ngưỡng từ Web Dashboard qua Backend
client.on("message", (topic, payloadBuffer) => {
  const text = payloadBuffer.toString("utf-8");
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return;
  }

  if (topic === topicCmdPump) {
    if (data.action === "ON") {
      turnPumpOn("manual", "Bật bơm thủ công từ Web Dashboard (giả lập)");
    } else if (data.action === "OFF") {
      turnPumpOff("pump_off", "manual", "Tắt bơm thủ công từ Web Dashboard (giả lập)");
    }
    return;
  }

  if (topic === topicCmdConfig) {
    if (data.mode === "AUTO" || data.mode === "MANUAL") {
      mode = data.mode;
    }
    if (typeof data.dryThreshold === "number") dryThreshold = data.dryThreshold;
    if (typeof data.wetThreshold === "number") wetThreshold = data.wetThreshold;
    if (typeof data.maxRunSec === "number") maxRunSec = data.maxRunSec;
    if (typeof data.cooldownSec === "number") cooldownSec = data.cooldownSec;

    console.log(
      `[SIM] Đã cập nhật cấu hình: mode=${mode}, dry=${dryThreshold}, wet=${wetThreshold}, maxRun=${maxRunSec}s, cooldown=${cooldownSec}s`,
    );
  }
});

client.on("error", (err) => {
  console.error("[SIM] Lỗi MQTT:", err.message);
});

// Vòng lặp mô phỏng cảm biến và logic tưới mỗi 2 giây
const loopTimer = setInterval(() => {
  const now = Date.now();

  // Kiểm tra giới hạn an toàn thời gian chạy bơm tối đa
  if (pumpOn && now - pumpStartedAtMs >= maxRunSec * 1000) {
    cooldownUntilMs = now + cooldownSec * 1000;
    turnPumpOff(
      "safety_cutoff",
      "safety_timeout",
      `Bơm tự ngắt sau ${maxRunSec}s chạy liên tục (giả lập)`,
    );
  }

  // Mô phỏng thay đổi độ ẩm đất: bơm bật thì ẩm tăng (raw giảm), bơm tắt thì khô dần (raw tăng)
  if (FORCE_DRY_MODE) {
    moistureRaw = Math.max(dryThreshold + 120, 3100);
  } else if (pumpOn) {
    moistureRaw = Math.max(ADC_WET_MIN, moistureRaw - 260);
  } else {
    moistureRaw = Math.min(ADC_DRY_MAX, moistureRaw + 95);
  }

  // Logic tự động khi ở chế độ AUTO và không đang trong cooldown
  if (mode === "AUTO") {
    const inCooldown = now < cooldownUntilMs;
    if (!pumpOn && !inCooldown && moistureRaw >= dryThreshold) {
      turnPumpOn("auto", "Đất khô vượt ngưỡng, tự động bật bơm (giả lập)");
    } else if (pumpOn && moistureRaw <= wetThreshold) {
      turnPumpOff("pump_off", "auto", "Đất đạt độ ẩm mong muốn, tự động tắt bơm (giả lập)");
    }
  }

  const moisturePercent = rawToPercent(moistureRaw);
  const uptimeSec = Math.floor((now - startedAtMs) / 1000);

  if (client.connected) {
    client.publish(
      topicTelemetry,
      JSON.stringify({
        moistureRaw,
        moisturePercent,
        pumpOn,
        mode,
        uptimeSec,
      }),
      { qos: 0, retain: false },
    );
    console.log(
      `[SIM] Telemetry -> raw=${moistureRaw} (${moisturePercent}%) | pump=${pumpOn ? "ON" : "OFF"} | mode=${mode}`,
    );
  }
}, 2000);

// Gửi trạng thái offline sạch sẽ trước khi thoát bằng Ctrl+C
const handleExit = (): void => {
  clearInterval(loopTimer);
  if (client.connected) {
    client.publish(topicStatus, "offline", { qos: 1, retain: true }, () => {
      client.end(true, () => process.exit(0));
    });
  } else {
    process.exit(0);
  }
};

process.on("SIGINT", handleExit);
process.on("SIGTERM", handleExit);
