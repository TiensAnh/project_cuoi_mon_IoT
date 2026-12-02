// Định nghĩa các kiểu dữ liệu dùng chung cho thiết bị, telemetry và sức khỏe hệ thống
export type DeviceMode = "AUTO" | "MANUAL";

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
