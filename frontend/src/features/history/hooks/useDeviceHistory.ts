// Hook tải lịch sử độ ẩm và nhật ký bơm, tự cập nhật khi có sự kiện realtime
import { useCallback, useEffect, useState } from "react";
import { getSocket } from "../../../shared/socket/socket";
import type {
  PumpEventRecord,
  TelemetryPoint,
  TelemetryRange,
} from "../../../shared/types/device";
import { fetchPumpEvents, fetchTelemetryHistory } from "../api/historyApi";

interface RealtimeEventPayload {
  deviceId?: string;
  event?: PumpEventRecord;
}

// Hook quản lý biểu đồ độ ẩm theo range và danh sách sự kiện bơm
export function useDeviceHistory(deviceId: string) {
  const [range, setRange] = useState<TelemetryRange>("1h");
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>([]);
  const [events, setEvents] = useState<PumpEventRecord[]>([]);
  const [loadingTelemetry, setLoadingTelemetry] = useState<boolean>(true);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Tải lịch sử độ ẩm theo khung thời gian đang chọn
  const loadTelemetry = useCallback(
    async (targetRange: TelemetryRange = range) => {
      setLoadingTelemetry(true);
      setHistoryError(null);
      try {
        const points = await fetchTelemetryHistory(deviceId, targetRange);
        setTelemetry(points);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Không tải được lịch sử độ ẩm.";
        setHistoryError(message);
      } finally {
        setLoadingTelemetry(false);
      }
    },
    [deviceId, range],
  );

  // Tải danh sách nhật ký bật/tắt bơm gần nhất
  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const items = await fetchPumpEvents(deviceId, 50);
      setEvents(items);
    } catch {
      // Giữ im lặng nếu Backend chưa chạy vì TopBar/banner lỗi chính đã báo
    } finally {
      setLoadingEvents(false);
    }
  }, [deviceId]);

  useEffect(() => {
    void loadTelemetry(range);
  }, [loadTelemetry, range]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // Chèn sự kiện bơm mới nhất vào đầu danh sách khi nhận Socket.IO device:event
  useEffect(() => {
    const socket = getSocket();

    const handleDeviceEvent = (payload: RealtimeEventPayload) => {
      if (!payload.event || (payload.deviceId && payload.deviceId !== deviceId)) {
        return;
      }
      const incoming = payload.event;
      setEvents((prev) => [incoming, ...prev.filter((item) => item.id !== incoming.id)].slice(0, 50));
    };

    socket.on("device:event", handleDeviceEvent);
    return () => {
      socket.off("device:event", handleDeviceEvent);
    };
  }, [deviceId]);

  return {
    range,
    setRange,
    telemetry,
    events,
    loadingTelemetry,
    loadingEvents,
    historyError,
    refreshHistory: () => {
      void loadTelemetry(range);
      void loadEvents();
    },
  };
}
