// Tầng gọi REST API cho tính năng điều khiển bơm và cập nhật cấu hình
import { requestJson } from "../../../shared/api/http";
import type { DeviceConfigPayload, DeviceState } from "../../../shared/types/device";

interface PumpCommandResponse {
  data: {
    deviceId: string;
    action: "ON" | "OFF";
    mqttSent: boolean;
    device: DeviceState;
  };
}

interface ConfigUpdateResponse {
  data: DeviceState;
  mqttSent: boolean;
}

// Gửi lệnh bật/tắt bơm thủ công tới Backend để publish xuống MQTT
export async function sendPumpCommand(
  deviceId: string,
  action: "ON" | "OFF",
): Promise<PumpCommandResponse["data"]> {
  const response = await requestJson<PumpCommandResponse>(
    `/api/devices/${encodeURIComponent(deviceId)}/pump`,
    {
      method: "POST",
      body: JSON.stringify({ action }),
    },
  );
  return response.data;
}

// Gửi cấu hình chế độ và ngưỡng mới tới Backend để lưu DB và publish retained
export async function updateDeviceConfig(
  deviceId: string,
  payload: DeviceConfigPayload,
): Promise<ConfigUpdateResponse> {
  return requestJson<ConfigUpdateResponse>(
    `/api/devices/${encodeURIComponent(deviceId)}/config`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}
