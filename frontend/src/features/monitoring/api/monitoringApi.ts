// Tầng gọi REST API cho tính năng giám sát thiết bị realtime
import { requestJson } from "../../../shared/api/http";
import type { DeviceState, HealthResponse } from "../../../shared/types/device";

interface DeviceApiResponse {
  data: DeviceState;
}

// Lấy thông tin sức khỏe hệ thống (DB + MQTT)
export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

// Lấy trạng thái mới nhất của thiết bị theo mã deviceId
export async function fetchDeviceById(deviceId: string): Promise<DeviceState> {
  const response = await requestJson<DeviceApiResponse>(`/api/devices/${encodeURIComponent(deviceId)}`);
  return response.data;
}
