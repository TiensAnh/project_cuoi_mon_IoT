// Tầng gọi REST API lấy lịch sử độ ẩm và nhật ký bật/tắt bơm
import { requestJson } from "../../../shared/api/http";
import type {
  PumpEventRecord,
  TelemetryPoint,
  TelemetryRange,
} from "../../../shared/types/device";

interface TelemetryHistoryResponse {
  data: TelemetryPoint[];
  range: TelemetryRange;
}

interface PumpEventsResponse {
  data: PumpEventRecord[];
}

// Lấy chuỗi điểm đo độ ẩm theo khung thời gian 1h, 6h hoặc 24h
export async function fetchTelemetryHistory(
  deviceId: string,
  range: TelemetryRange,
): Promise<TelemetryPoint[]> {
  const response = await requestJson<TelemetryHistoryResponse>(
    `/api/devices/${encodeURIComponent(deviceId)}/telemetry?range=${range}`,
  );
  return response.data;
}

// Lấy danh sách nhật ký bơm mới nhất trước
export async function fetchPumpEvents(
  deviceId: string,
  limit = 50,
): Promise<PumpEventRecord[]> {
  const response = await requestJson<PumpEventsResponse>(
    `/api/devices/${encodeURIComponent(deviceId)}/events?limit=${limit}`,
  );
  return response.data;
}
