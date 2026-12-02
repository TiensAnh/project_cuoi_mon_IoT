// Trang chính Dashboard hệ thống tưới tự động IoT với 3 màn hình theo Sidebar
import { useState, type CSSProperties } from "react";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { ConfigPanel, SafetyAlertBanner, useDeviceControl } from "./features/control";
import { MoistureChartCard, PumpEventsCard, useDeviceHistory } from "./features/history";
import {
  GardenHeroCard,
  StatusCardsGrid,
  WeekCalendarCard,
  useDeviceMonitoring,
} from "./features/monitoring";

// Vị trí tâm phóng nở theo chiều dọc ứng với 3 nút trên Sidebar bên trái
const TAB_ORIGIN_Y: Record<NavSection, string> = {
  overview: "38%",
  history: "48%",
  settings: "58%",
};

// Thành phần gốc điều phối 3 tab: Tổng quan, Biểu đồ & Nhật ký, Cấu hình
export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("overview");

  // Chuyển sang tab mới trên Sidebar
  const handleSelectSection = (nextSection: NavSection) => {
    if (nextSection === activeSection) {
      return;
    }
    setActiveSection(nextSection);
  };
  const {
    deviceId,
    device,
    setDevice,
    health,
    safetyAlert,
    clearSafetyAlert,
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

  const {
    range,
    setRange,
    telemetry,
    events,
    loadingTelemetry,
    loadingEvents,
    refreshHistory,
  } = useDeviceHistory(deviceId);

  // Làm mới đồng bộ cả trạng thái hiện tại và dữ liệu lịch sử
  const handleRefreshAll = () => {
    void refresh();
    refreshHistory();
  };

  // Đếm số sự kiện bơm phát sinh trong ngày hôm nay để hiển thị trên thẻ lịch
  const todayStr = new Date().toDateString();
  const todayEventCount = events.filter(
    (item) => new Date(item.createdAt).toDateString() === todayStr,
  ).length;
  const tabOriginStyle = { "--tab-origin-y": TAB_ORIGIN_Y[activeSection] } as CSSProperties;

  return (
    <div className="min-h-screen bg-[#F7F4EC] px-3 py-3 sm:px-5 sm:py-4">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 lg:flex-row">
        <Sidebar activeSection={activeSection} onSelectSection={handleSelectSection} />

        <div className="flex flex-1 flex-col gap-4 lg:min-h-[calc(100vh-2rem)]">
          <TopBar
            deviceName={device?.name ?? "Vườn tưới #1"}
            deviceId={deviceId}
            isOnline={device?.isOnline ?? false}
            loading={loading}
            onRefresh={handleRefreshAll}
          />

          {errorMessage && (
            <div
              role="alert"
              className="smart-card flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] text-[#18181B]"
            >
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-[#E53935]" />
                <span>Chưa kết nối máy chủ Backend</span>
              </div>
              <button
                type="button"
                onClick={handleRefreshAll}
                className="rounded-full bg-[#F5F4F1] px-3.5 py-1 text-[12px] font-medium text-[#18181B] hover:bg-[#F2F1EE]"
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
              className="smart-card flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]"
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

          {/* Khung clip chống nháy scroll khi nội dung tab phóng nở từ vị trí nút menu */}
          <div className="tab-stage flex flex-1 flex-col">
            <div
              key={activeSection}
              style={tabOriginStyle}
              className="tab-expand-from-menu flex flex-1 flex-col"
            >
            {/* Tab 1: Tổng quan căn chiều cao khớp tuyệt đối với thanh menu trắng */}
            {activeSection === "overview" && (
              <div className="flex flex-1 flex-col gap-4">
                <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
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

                <div className="grid grid-cols-1 gap-4 lg:min-h-[200px] lg:grid-cols-12">
                  <div className="h-full lg:col-span-4">
                    <WeekCalendarCard todayEventCount={todayEventCount} />
                  </div>
                  <div className="h-full lg:col-span-8">
                    <PumpEventsCard
                      events={events}
                      loading={loadingEvents}
                      compact
                      onViewAll={() => handleSelectSection("history")}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Bố cục 2 cột ngang (Trái: Biểu đồ độ ẩm, Phải: Nhật ký tưới) */}
            {activeSection === "history" && (
              <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="h-full xl:col-span-8">
                  <MoistureChartCard
                    points={telemetry}
                    range={range}
                    loading={loadingTelemetry}
                    onRangeChange={setRange}
                  />
                </div>
                <div className="h-full xl:col-span-4">
                  <PumpEventsCard events={events} loading={loadingEvents} />
                </div>
              </div>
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
      </div>
    </div>
  );
}

export default App;
