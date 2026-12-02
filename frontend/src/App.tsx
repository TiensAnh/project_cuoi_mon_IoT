// Trang khung Dashboard hiển thị trạng thái kết nối Backend, SQLite và MQTT
import { Activity, Database, Droplets, Radio, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { fetchHealthStatus, type HealthResponse } from "./services/api";
import { getSocket } from "./services/socket";

// Trạng thái gói tin system:status nhận từ Socket.IO
interface SystemStatusPayload {
  serverTime: string;
  defaultDeviceId: string;
  mqtt: HealthResponse["mqtt"];
}

// Chuyển mã trạng thái MQTT sang nhãn tiếng Việt dễ đọc
function formatMqttState(state: HealthResponse["mqtt"]["state"] | undefined): string {
  if (state === "connected") return "Đã kết nối";
  if (state === "connecting") return "Đang kết nối...";
  if (state === "disconnected") return "Mất kết nối";
  return "Chưa cấu hình MQTT_URL";
}

// Thành phần gốc của giao diện Dashboard
export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [deviceId, setDeviceId] = useState<string>("esp32-01");

  // Gọi API /api/health để kiểm tra tình trạng hệ thống
  const loadHealth = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không thể tải trạng thái hệ thống.";
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Thiết lập kết nối Socket.IO và gọi API kiểm tra sức khỏe khi mở trang
  useEffect(() => {
    void loadHealth();

    const socket = getSocket();

    const handleConnect = () => {
      setSocketConnected(true);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleSystemStatus = (payload: SystemStatusPayload) => {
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

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("system:status", handleSystemStatus);
    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("system:status", handleSystemStatus);
      socket.disconnect();
    };
  }, [loadHealth]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Hệ thống tưới tự động IoT</h1>
              <p className="text-xs text-slate-500">Thiết bị mặc định: {deviceId}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Kiểm tra lại
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage} Hãy kiểm tra Backend đang chạy tại cổng 4000.
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Kết nối Realtime</span>
              <Activity className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-xl font-semibold text-slate-900">
              {socketConnected ? "Socket.IO Online" : "Chưa kết nối"}
            </p>
            <p className="mt-1 text-xs text-slate-500">Kênh đẩy dữ liệu từ Backend</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Cơ sở dữ liệu SQLite</span>
              <Database className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-xl font-semibold text-slate-900">
              {loading && !health
                ? "Đang kiểm tra..."
                : health?.database.connected
                  ? "Sẵn sàng"
                  : "Chưa kết nối"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Số thiết bị đã khởi tạo: {health?.database.deviceCount ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">MQTT Broker</span>
              <Radio className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-xl font-semibold text-slate-900">
              {loading && !health ? "Đang kiểm tra..." : formatMqttState(health?.mqtt.state)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tiền tố topic: {health?.mqtt.topicPrefix ?? "tuoi"}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            Khung dự án đã sẵn sàng (T001).
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Các khối giám sát độ ẩm realtime, điều khiển bơm, cấu hình ngưỡng và biểu đồ lịch sử sẽ được bổ sung ở các task tiếp theo.
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;
