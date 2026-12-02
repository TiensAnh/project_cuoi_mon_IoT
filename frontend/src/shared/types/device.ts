// Định nghĩa các kiểu dữ liệu dùng chung cho thiết bị, cấu hình, sự kiện bơm và sức khỏe hệ thống
export type DeviceMode = "AUTO" | "MANUAL";
export type PumpEventType = "pump_on" | "pump_off" | "safety_cutoff";
export type PumpTriggerSource = "auto" | "manual" | "safety_timeout";

export interface DeviceState {
  id: string;
  name: string;
  mode: DeviceMode;
  dryThreshold: number;
  wetThreshold: number;
  maxRunSec: number;
  cooldownSec: number;
  isOnline: boolean;
  pumpOn: boolean;
  lastMoistureRaw: number | null;
  lastMoisturePct: number | null;
  lastSeenAt: string | null;
  updatedAt: string;
}

export interface DeviceConfigPayload {
  mode?: DeviceMode;
  dryThreshold?: number;
  wetThreshold?: number;
  maxRunSec?: number;
  cooldownSec?: number;
}

export interface PumpEventRecord {
  id: number;
  deviceId: string;
  eventType: PumpEventType;
  triggerSource: PumpTriggerSource;
  moistureRaw: number | null;
  durationSec: number | null;
  message: string | null;
  createdAt: string;
}

export interface MqttStatusSummary {
  state: "not_configured" | "connecting" | "connected" | "disconnected";
  brokerConfigured: boolean;
  topicPrefix: string;
  lastError: string | null;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  database: {
    connected: boolean;
    deviceCount: number;
  };
  mqtt: MqttStatusSummary;
}

export interface TelemetryPayload {
  moistureRaw: number;
  moisturePercent: number;
  pumpOn: boolean;
  mode?: DeviceMode;
  uptimeSec?: number;
}

export type TelemetryRange = "1h" | "6h" | "24h";

export interface TelemetryPoint {
  id: number;
  moistureRaw: number;
  moisturePct: number;
  pumpOn: boolean;
  recordedAt: string;
}
