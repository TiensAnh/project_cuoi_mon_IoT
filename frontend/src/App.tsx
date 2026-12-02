// Trang chính Dashboard hệ thống tưới tự động IoT tối giản theo phong cách kem ấm
import { Clock } from "lucide-react";
import { useState } from "react";
import { IconBadge } from "./components/IconBadge";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import {
  GardenHeroCard,
  StatusCardsGrid,
  WeekCalendarCard,
  useDeviceMonitoring,
} from "./features/monitoring";

// Thành phần gốc lắp ghép Sidebar, TopBar và các khối giám sát tối giản
export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const { deviceId, device, health, loading, errorMessage, refresh } =
    useDeviceMonitoring("esp32-01");

  return (
    <div className="min-h-screen bg-[#F7F4EC] px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-5 lg:flex-row">
        <Sidebar activeSection={activeSection} onSelectSection={setActiveSection} />

        <div className="flex-1 space-y-5">
          <TopBar
            deviceName={device?.name ?? "Vườn tưới #1"}
            deviceId={deviceId}
            isOnline={device?.isOnline ?? false}
            loading={loading}
            onRefresh={() => void refresh()}
          />

          {errorMessage && (
            <div
              role="alert"
              className="smart-card flex items-center justify-between gap-3 px-5 py-3 text-[13px] text-[#18181B]"
            >
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-[#E53935]" />
                <span>Chưa kết nối máy chủ Backend</span>
              </div>
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-full bg-[#F5F4F1] px-3.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F2F1EE]"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Khối trên: Hero Card bên trái + Cụm thẻ trạng thái bên phải */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <GardenHeroCard device={device} />
            </div>
            <div className="xl:col-span-6">
              <StatusCardsGrid device={device} health={health} />
            </div>
          </div>

          {/* Khối dưới: Lịch tuần + Nhật ký tưới gọn gàng */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <WeekCalendarCard />
            </div>

            <section className="smart-card flex flex-col justify-between p-5 lg:col-span-8">
              <h2 className="text-[16px] font-semibold text-[#18181B]">Nhật ký tưới</h2>

              <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-[#F5F4F1] px-4 py-3.5">
                <IconBadge>
                  <Clock className="h-4 w-4" strokeWidth={1.8} />
                </IconBadge>
                <p className="text-[13px] text-[#636366]">Chưa có hoạt động tưới hôm nay</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
