// Hook quản lý trạng thái thiết bị realtime kết hợp REST API và Socket.IO
import { useCallback, useEffect, useState } from "react";
import { getSocket } from "../../../shared/socket/socket";
import type { DeviceState, HealthResponse, MqttStatusSummary } from "../../../shared/types/device";
import { fetchDeviceById, fetchHealth } from "../api/monitoringApi";

interface SystemStatusEvent {
  serverTime: string;
  defaultDeviceId: string;
  mqtt: MqttStatusSummary;
}

interface DeviceUpdateEvent {
  deviceId?: string;
  device: DeviceState;
}

// Hook lấy dữ liệu ban đầu và tự động đồng bộ qua Socket.IO
export function useDeviceMonitoring(initialDeviceId = "esp32-01") {
  const [deviceId, setDeviceId] = useState<string>(initialDeviceId);
  const [device, setDevice] = useState<DeviceState | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tải trạng thái sức khỏe hệ thống và bản ghi thiết bị mới nhất từ Backend
  const refresh = useCallback(async (targetId: string = deviceId) => {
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
        error instanceof Error ? error.message : "Không thể tải dữ liệu giám sát từ Backend.";
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  // Đăng ký sự kiện Socket.IO để cập nhật độ ẩm, bơm và Online/Offline tức thì
  useEffect(() => {
    void refresh(initialDeviceId);

    const socket = getSocket();

    const handleConnect = () => {
      setSocketConnected(true);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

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
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("system:status", handleSystemStatus);
    socket.on("device:snapshot", handleDeviceUpdate);
    socket.on("device:telemetry", handleDeviceUpdate);
    socket.on("device:status", handleDeviceUpdate);
    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("system:status", handleSystemStatus);
      socket.off("device:snapshot", handleDeviceUpdate);
      socket.off("device:telemetry", handleDeviceUpdate);
      socket.off("device:status", handleDeviceUpdate);
      socket.disconnect();
    };
  }, [initialDeviceId, refresh]);

  return {
    deviceId,
    device,
    health,
    socketConnected,
    loading,
    errorMessage,
    refresh: () => refresh(deviceId),
  };
}
