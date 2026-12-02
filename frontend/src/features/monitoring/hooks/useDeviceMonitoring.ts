// Hook quản lý trạng thái thiết bị realtime kết hợp REST API và Socket.IO
import { useCallback, useEffect, useState } from "react";
import { getSocket } from "../../../shared/socket/socket";
import type {
  DeviceState,
  HealthResponse,
  MqttStatusSummary,
  PumpEventRecord,
} from "../../../shared/types/device";
import { fetchDeviceById, fetchHealth } from "../api/monitoringApi";

interface SystemStatusEvent {
  serverTime: string;
  defaultDeviceId: string;
  mqtt: MqttStatusSummary;
}

interface DeviceUpdateEvent {
  deviceId?: string;
  device: DeviceState;
  event?: PumpEventRecord;
}

// Điểm dữ liệu độ ẩm realtime dùng cho biểu đồ sóng trong Hero Card
export interface LiveMoistureSample {
  timeLabel: string;
  pct: number;
  raw: number;
}

const MAX_LIVE_SAMPLES = 24;

// Định dạng giờ:phút:giây ngắn cho mẫu realtime
function formatSampleTime(date: Date): string {
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// Hook lấy dữ liệu ban đầu và tự động đồng bộ telemetry, status, config, event qua Socket.IO
export function useDeviceMonitoring(initialDeviceId = "esp32-01") {
  const [deviceId, setDeviceId] = useState<string>(initialDeviceId);
  const [device, setDevice] = useState<DeviceState | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [safetyAlert, setSafetyAlert] = useState<PumpEventRecord | null>(null);
  const [latestEvent, setLatestEvent] = useState<PumpEventRecord | null>(null);
  const [liveSamples, setLiveSamples] = useState<LiveMoistureSample[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tải trạng thái sức khỏe hệ thống và bản ghi thiết bị mới nhất từ Backend
  const refresh = useCallback(
    async (targetId: string = deviceId) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const [healthData, deviceData] = await Promise.all([
          fetchHealth(),
          fetchDeviceById(targetId),
        ]);
        setHealth(healthData);
        setDevice(deviceData);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Chưa kết nối máy chủ Backend.";
        setErrorMessage(message);
      } finally {
        setLoading(false);
      }
    },
    [deviceId],
  );

  // Đăng ký sự kiện Socket.IO để đồng bộ tức thì mọi thay đổi từ thiết bị
  useEffect(() => {
    void refresh(initialDeviceId);

    const socket = getSocket();

    const handleSystemStatus = (payload: SystemStatusEvent) => {
      setDeviceId(payload.defaultDeviceId);
      setHealth((prev) =>
        prev
          ? { ...prev, mqtt: payload.mqtt, timestamp: payload.serverTime }
          : {
              status: "ok",
              timestamp: payload.serverTime,
              database: { connected: true, deviceCount: 1 },
              mqtt: payload.mqtt,
            },
      );
    };

    const handleDeviceUpdate = (payload: DeviceUpdateEvent) => {
      if (payload.device) {
        setDevice(payload.device);
        setErrorMessage(null);
      }
      if (payload.event) {
        setLatestEvent(payload.event);
        if (payload.event.eventType === "safety_cutoff") {
          setSafetyAlert(payload.event);
        }
      }
    };

    const handleTelemetryUpdate = (payload: DeviceUpdateEvent) => {
      if (payload.device) {
        setDevice(payload.device);
        setErrorMessage(null);
        if (
          payload.device.lastMoisturePct !== null &&
          payload.device.lastMoistureRaw !== null
        ) {
          const nextSample: LiveMoistureSample = {
            timeLabel: formatSampleTime(new Date()),
            pct: payload.device.lastMoisturePct,
            raw: payload.device.lastMoistureRaw,
          };
          setLiveSamples((prev) => [...prev, nextSample].slice(-MAX_LIVE_SAMPLES));
        }
      }
    };

    socket.on("system:status", handleSystemStatus);
    socket.on("device:snapshot", handleDeviceUpdate);
    socket.on("device:telemetry", handleTelemetryUpdate);
    socket.on("device:status", handleDeviceUpdate);
    socket.on("device:config", handleDeviceUpdate);
    socket.on("device:event", handleDeviceUpdate);
    socket.connect();

    return () => {
      socket.off("system:status", handleSystemStatus);
      socket.off("device:snapshot", handleDeviceUpdate);
      socket.off("device:telemetry", handleTelemetryUpdate);
      socket.off("device:status", handleDeviceUpdate);
      socket.off("device:config", handleDeviceUpdate);
      socket.off("device:event", handleDeviceUpdate);
      socket.disconnect();
    };
  }, [initialDeviceId, refresh]);

  return {
    deviceId,
    device,
    setDevice,
    health,
    safetyAlert,
    clearSafetyAlert: () => setSafetyAlert(null),
    latestEvent,
    liveSamples,
    loading,
    errorMessage,
    clearErrorMessage: () => setErrorMessage(null),
    refresh: () => refresh(deviceId),
  };
}
