// Trang chính Dashboard hệ thống tưới tự động IoT với 3 màn hình theo Sidebar
import { BarChart3, Clock } from "lucide-react";
import { useState } from "react";
import { IconBadge } from "./components/IconBadge";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { ConfigPanel, SafetyAlertBanner, useDeviceControl } from "./features/control";
import {
  GardenHeroCard,
  StatusCardsGrid,
  WeekCalendarCard,
  useDeviceMonitoring,
} from "./features/monitoring";

// Thành phần gốc điều phối 3 tab: Tổng quan (T002+T003), Biểu đồ (T004), Cấu hình (T003)
export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const {
    deviceId,
    device,
    setDevice,
    health,
    safetyAlert,
    clearSafetyAlert,
    latestEvent,
    loading,
    errorMessage,
    refresh,
  } = useDeviceMonitoring("esp32-01");

  const {
    pumpPending,
    modePending,
    savingConfig,
    feedback,
    clearFeedback,
    togglePump,
    switchMode,
    saveConfig,
  } = useDeviceControl({
    deviceId,
    onDeviceUpdated: setDevice,
  });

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

          {safetyAlert && (
            <SafetyAlertBanner event={safetyAlert} onDismiss={clearSafetyAlert} />
          )}

          {feedback && (
            <div
              role="status"
              className="smart-card flex items-center justify-between gap-3 px-5 py-3 text-[13px]"
            >
              <span
                className={
                  feedback.type === "error"
                    ? "font-medium text-[#E53935]"
                    : "font-medium text-[#53A548]"
                }
              >
                {feedback.text}
              </span>
              <button
                type="button"
                onClick={clearFeedback}
                className="text-[12px] text-[#9A9A9E] hover:text-[#18181B]"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Tab 1: Tổng quan */}
          {activeSection === "overview" && (
            <>
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="xl:col-span-6">
                  <GardenHeroCard device={device} />
                </div>
                <div className="xl:col-span-6">
                  <StatusCardsGrid
                    device={device}
                    health={health}
                    pumpPending={pumpPending}
                    modePending={modePending}
                    onTogglePump={(nextOn) => void togglePump(nextOn)}
                    onSwitchMode={(nextMode) => void switchMode(nextMode)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <WeekCalendarCard />
                </div>

                <section className="smart-card flex flex-col justify-between p-5 lg:col-span-8">
                  <h2 className="text-[16px] font-semibold text-[#18181B]">Nhật ký tưới</h2>

                  <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[#F5F4F1] px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <IconBadge>
                        <Clock className="h-4 w-4" strokeWidth={1.8} />
                      </IconBadge>
                      <p className="text-[13px] text-[#636366]">
                        {latestEvent
                          ? latestEvent.message || `Sự kiện: ${latestEvent.eventType}`
                          : "Chưa có hoạt động tưới hôm nay"}
                      </p>
                    </div>
                    {latestEvent && (
                      <span className="text-[12px] tabular-nums text-[#9A9A9E]">
                        {new Date(latestEvent.createdAt).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {/* Tab 2: Biểu đồ & Nhật ký (sẽ hoàn thiện ở T004) */}
          {activeSection === "history" && (
            <section className="smart-card p-6">
              <div className="flex items-center gap-3">
                <IconBadge>
                  <BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </IconBadge>
                <h2 className="text-[16px] font-semibold text-[#18181B]">Biểu đồ &amp; Nhật ký</h2>
              </div>
              <p className="mt-4 text-[13px] text-[#636366]">
                Biểu đồ độ ẩm theo khung giờ và bảng lịch sử tưới sẽ được bổ sung ở bước tiếp theo.
              </p>
            </section>
          )}

          {/* Tab 3: Cấu hình ngưỡng & an toàn */}
          {activeSection === "settings" && (
            <ConfigPanel
              device={device}
              saving={savingConfig}
              onSave={saveConfig}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
