// Tầng gọi REST API tới backend hệ thống tưới
const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

// Kiểu dữ liệu trả về từ endpoint /api/health
export interface HealthResponse {
  status: string;
  timestamp: string;
  database: {
    connected: boolean;
    deviceCount: number;
  };
  mqtt: {
    state: "not_configured" | "connecting" | "connected" | "disconnected";
    brokerConfigured: boolean;
    topicPrefix: string;
    lastError: string | null;
  };
}

// Lấy địa chỉ backend dùng chung cho API và Socket.IO
export function getBackendUrl(): string {
  return API_BASE_URL;
}

// Gọi API kiểm tra sức khỏe backend, DB và MQTT
export async function fetchHealthStatus(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`);
  if (!response.ok) {
    throw new Error(`Không thể kết nối Backend (HTTP ${response.status}).`);
  }
  return (await response.json()) as HealthResponse;
}
