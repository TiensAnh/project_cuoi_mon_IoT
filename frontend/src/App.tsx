// Trang chính Dashboard hệ thống tưới tự động IoT với hiệu ứng 2 lớp 3D Room Turn (mẫu 26)
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { ToastBanner } from "./components/ToastBanner";
import { TopBar } from "./components/TopBar";
import { ConfigPanel, useDeviceControl } from "./features/control";
import { MoistureChartCard, PumpEventsCard, useDeviceHistory } from "./features/history";
import {
  GardenHeroCard,
  StatusCardsGrid,
  WeekCalendarCard,
  useDeviceMonitoring,
} from "./features/monitoring";

// Thứ tự các tab trên Sidebar để xác định chiều xoay góc phòng 3D (+1 tiến, -1 lùi)
const TAB_ORDER: NavSection[] = ["overview", "history", "settings"];
const TAB_TRANSITION_MS = 350;

// Thành phần gốc điều phối 3 tab: Tổng quan, Biểu đồ & Nhật ký, Cấu hình
export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const [leavingSection, setLeavingSection] = useState<NavSection | null>(null);
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  const [transitionKey, setTransitionKey] = useState<number>(0);
  const leaveTimerRef = useRef<number | null>(null);

  // Dọn timer chuyển cảnh nếu component unmount
  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  // Chuyển tab kèm giữ lớp cũ thoát ra đồng thời cho hiệu ứng 2 lớp 3D Room Turn
  const handleSelectSection = (nextSection: NavSection) => {
    if (nextSection === activeSection) {
      return;
    }

    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
    }

    const prevIdx = TAB_ORDER.indexOf(activeSection);
    const nextIdx = TAB_ORDER.indexOf(nextSection);
    setTabDir(nextIdx > prevIdx ? 1 : -1);
    setLeavingSection(activeSection);
    setActiveSection(nextSection);
    setTransitionKey((prev) => prev + 1);

    leaveTimerRef.current = window.setTimeout(() => {
      setLeavingSection(null);
      leaveTimerRef.current = null;
    }, TAB_TRANSITION_MS);
  };

  const {
    deviceId,
    device,
    setDevice,
    health,
    safetyAlert,
    clearSafetyAlert,
    liveSamples,
    loading,
    errorMessage,
    clearErrorMessage,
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

  // Kết hợp dữ liệu lịch sử gần nhất (khi vừa mở trang) với mẫu realtime đang chảy về
  const heroLiveSamples =
    liveSamples.length >= 2
      ? liveSamples
      : telemetry.slice(-24).map((item) => ({
          timeLabel: new Date(item.recordedAt).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          pct: item.moisturePct,
          raw: item.moistureRaw,
        }));

  // Render nội dung cho từng tab (dùng chung cho cả lớp đang vào và lớp đang thoát)
  const renderSection = (section: NavSection) => {
    if (section === "overview") {
      return (
        <div className="flex flex-1 flex-col gap-4">
          <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <GardenHeroCard device={device} liveSamples={heroLiveSamples} />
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
      );
    }

    if (section === "history") {
      return (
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
      );
    }

    return <ConfigPanel device={device} saving={savingConfig} onSave={saveConfig} />;
  };

  const stageStyle = { "--tab-dir": tabDir } as CSSProperties;

  return (
    <div className="min-h-screen bg-[#F7F4EC] px-3 py-3 sm:px-5 sm:py-4">
      {/* Vùng popup ngang nổi ở phía trên màn hình (không đẩy layout Dashboard) */}
      <div className="pointer-events-none fixed left-1/2 top-4 z-50 flex w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 flex-col items-center gap-2">
        {safetyAlert && (
          <ToastBanner
            variant="warning"
            message={`Bơm tự ngắt an toàn: ${safetyAlert.message || "Đạt giới hạn chạy liên tục"}`}
            autoHideMs={4000}
            onClose={clearSafetyAlert}
          />
        )}

        {errorMessage && (
          <ToastBanner
            variant="error"
            message="Chưa kết nối máy chủ Backend"
            autoHideMs={3000}
            actionLabel="Thử lại"
            onAction={handleRefreshAll}
            onClose={clearErrorMessage}
          />
        )}

        {feedback && (
          <ToastBanner
            variant={feedback.type}
            message={feedback.text}
            autoHideMs={2800}
            onClose={clearFeedback}
          />
        )}
      </div>

      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 lg:flex-row">
        <Sidebar
          activeSection={activeSection}
          isOnline={device?.isOnline ?? false}
          onSelectSection={handleSelectSection}
        />

        <div className="flex flex-1 flex-col gap-4 lg:min-h-[calc(100vh-2rem)]">
          <TopBar
            deviceName={device?.name ?? "Vườn tưới #1"}
            deviceId={deviceId}
            isOnline={device?.isOnline ?? false}
            loading={loading}
            onRefresh={handleRefreshAll}
          />

          {/* Sân khấu 2 lớp thực thi hiệu ứng 20: Dual-Layer Push Slide */}
          <div
            style={stageStyle}
            className={`tab-stage flex flex-1 flex-col ${leavingSection ? "tab-stage-animating" : ""}`}
          >
            {leavingSection && (
              <div
                key={`leave-${leavingSection}-${transitionKey}`}
                aria-hidden="true"
                className="fx-dual-push-leave flex flex-col"
              >
                {renderSection(leavingSection)}
              </div>
            )}

            <div
              key={`enter-${activeSection}-${transitionKey}`}
              className={`flex flex-1 flex-col ${transitionKey > 0 ? "fx-dual-push-enter" : ""}`}
            >
              {renderSection(activeSection)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
