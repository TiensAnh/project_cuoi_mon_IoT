// Cấu hình địa chỉ Backend và hàm gọi HTTP JSON dùng chung
const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

// Trả về URL gốc của Backend
export function getBackendUrl(): string {
  return API_BASE_URL;
}

// Gọi HTTP GET/POST/PUT và chuẩn hóa thông báo lỗi tiếng Việt dễ hiểu
export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error(`Chưa kết nối được máy chủ Backend (${API_BASE_URL}). Hãy chạy npm run dev trong thư mục backend.`);
  }

  if (!response.ok) {
    let serverMessage = `Lỗi máy chủ (HTTP ${response.status}).`;
    try {
      const errorBody = (await response.json()) as { error?: string };
      if (errorBody.error) {
        serverMessage = errorBody.error;
      }
    } catch {
      // Giữ thông báo mặc định nếu response không phải JSON
    }
    throw new Error(serverMessage);
  }

  return (await response.json()) as T;
}
