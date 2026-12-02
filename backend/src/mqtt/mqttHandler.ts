// Xử lý bản tin MQTT telemetry, status và event từ ESP32 rồi đẩy realtime qua Socket.IO
import type { Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import type { DeviceService } from "../services/device.service.js";
import type { MqttBridge } from "./mqttClient.js";

// Schema validate payload telemetry gửi từ ESP32
const telemetrySchema = z.object({
  moistureRaw: z.number().int().min(0).max(4095),
  moisturePercent: z.number().int().min(0).max(100),
  pumpOn: z.boolean(),
  mode: z.enum(["AUTO", "MANUAL"]).optional(),
  uptimeSec: z.number().nonnegative().optional(),
});

// Schema validate payload sự kiện bơm gửi từ ESP32
const pumpEventSchema = z.object({
  eventType: z.enum(["pump_on", "pump_off", "safety_cutoff"]),
  triggerSource: z.enum(["auto", "manual", "safety_timeout"]),
  moistureRaw: z.number().int().min(0).max(4095).nullable().optional(),
  durationSec: z.number().int().min(0).max(86400).nullable().optional(),
  message: z.string().max(300).nullable().optional(),
});

// Biểu thức kiểm tra mã thiết bị hợp lệ trong topic MQTT
const DEVICE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

// Đăng ký lắng nghe các topic telemetry, status và event trên MQTT Broker
export function registerMqttHandlers(
  mqttBridge: MqttBridge,
  deviceService: DeviceService,
  io: SocketIOServer,
  topicPrefix: string,
): void {
  mqttBridge.subscribe(`${topicPrefix}/+/telemetry`);
  mqttBridge.subscribe(`${topicPrefix}/+/status`);
  mqttBridge.subscribe(`${topicPrefix}/+/event`);

  mqttBridge.onMessage((topic, payloadText) => {
    const parts = topic.split("/");
    if (parts.length !== 3 || parts[0] !== topicPrefix) {
      return;
    }

    const deviceId = parts[1];
    const channel = parts[2];

    if (!DEVICE_ID_REGEX.test(deviceId)) {
      console.warn(`[MQTT] Bỏ qua deviceId không hợp lệ: ${deviceId}`);
      return;
    }

    // Xử lý gói đo cảm biến định kỳ
    if (channel === "telemetry") {
      handleTelemetryMessage(deviceId, payloadText, deviceService, io);
      return;
    }

    // Xử lý trạng thái online/offline (kể cả gói LWT từ broker)
    if (channel === "status") {
      handleStatusMessage(deviceId, payloadText, deviceService, io);
      return;
    }

    // Xử lý sự kiện bật/tắt bơm và cảnh báo tự ngắt an toàn
    if (channel === "event") {
      handlePumpEventMessage(deviceId, payloadText, deviceService, io);
    }
  });
}

// Validate và lưu bản tin telemetry, sau đó phát sự kiện Socket.IO
function handleTelemetryMessage(
  deviceId: string,
  payloadText: string,
  deviceService: DeviceService,
  io: SocketIOServer,
): void {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(payloadText);
  } catch {
    console.warn(`[MQTT] Payload telemetry không phải JSON hợp lệ từ ${deviceId}.`);
    return;
  }

  const result = telemetrySchema.safeParse(parsedJson);
  if (!result.success) {
    console.warn(`[MQTT] Payload telemetry sai định dạng từ ${deviceId}.`);
    return;
  }

  const { device } = deviceService.recordTelemetry(deviceId, result.data);
  io.emit("device:telemetry", {
    deviceId,
    telemetry: result.data,
    device,
    receivedAt: new Date().toISOString(),
  });
}

// Validate và lưu bản tin status (online/offline), sau đó phát sự kiện Socket.IO
function handleStatusMessage(
  deviceId: string,
  payloadText: string,
  deviceService: DeviceService,
  io: SocketIOServer,
): void {
  const normalized = payloadText.trim().toLowerCase();
  if (normalized !== "online" && normalized !== "offline") {
    console.warn(`[MQTT] Giá trị status không hợp lệ từ ${deviceId}: ${normalized}`);
    return;
  }

  const isOnline = normalized === "online";
  const device = deviceService.updateOnlineStatus(deviceId, isOnline);

  io.emit("device:status", {
    deviceId,
    isOnline,
    device,
    receivedAt: new Date().toISOString(),
  });
}

// Validate và lưu sự kiện bơm/cảnh báo an toàn, sau đó phát sự kiện Socket.IO
function handlePumpEventMessage(
  deviceId: string,
  payloadText: string,
  deviceService: DeviceService,
  io: SocketIOServer,
): void {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(payloadText);
  } catch {
    console.warn(`[MQTT] Payload event không phải JSON hợp lệ từ ${deviceId}.`);
    return;
  }

  const result = pumpEventSchema.safeParse(parsedJson);
  if (!result.success) {
    console.warn(`[MQTT] Payload event sai định dạng từ ${deviceId}.`);
    return;
  }

  const { event, device } = deviceService.recordPumpEvent(deviceId, result.data);
  io.emit("device:event", {
    deviceId,
    event,
    device,
  });
}
