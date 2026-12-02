// Biểu đồ đường/vùng diễn biến độ ẩm đất theo khung giờ 1h / 6h / 24h có zoom to/nhỏ và trượt ngang
import { ChevronLeft, ChevronRight, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type WheelEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TelemetryPoint, TelemetryRange } from "../../../shared/types/device";

interface MoistureChartCardProps {
  points: TelemetryPoint[];
  range: TelemetryRange;
  loading: boolean;
  onRangeChange: (nextRange: TelemetryRange) => void;
}

interface ChartDatum {
  timeLabel: string;
  fullTimeLabel: string;
  moisturePct: number;
  moistureRaw: number;
}

interface LeavingChartSnapshot {
  key: number;
  data: ChartDatum[];
}

interface ZoomWindow {
  start: number;
  end: number;
}

const RANGE_OPTIONS: Array<{ value: TelemetryRange; label: string }> = [
  { value: "1h", label: "1 giờ" },
  { value: "6h", label: "6 giờ" },
  { value: "24h", label: "24 giờ" },
];

const CHART_TRANSITION_MS = 330;
const MIN_VISIBLE_POINTS = 8;

// Định dạng nhãn thời gian gọn trên trục X (chỉ hiện HH:mm)
function formatAxisTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Định dạng thời gian thật đầy đủ (HH:mm:ss · dd/MM/yyyy) cho Tooltip
function formatFullDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const timePart = date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const datePart = date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${timePart} · ${datePart}`;
}

// Chuyển danh sách điểm telemetry sang mảng dữ liệu cho Recharts
function toChartData(points: TelemetryPoint[]): ChartDatum[] {
  return points.map((item) => ({
    timeLabel: formatAxisTime(item.recordedAt),
    fullTimeLabel: formatFullDateTime(item.recordedAt),
    moisturePct: item.moisturePct,
    moistureRaw: item.moistureRaw,
  }));
}

// Render phần thân biểu đồ hoặc trạng thái trống để tái dùng cho cả lớp vào và lớp thoát
function renderChartBody(data: ChartDatum[], isLoading: boolean, gradientId: string) {
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center rounded-[14px] bg-[#F5F4F1] text-[13px] text-[#9A9A9E]">
        Đang tải dữ liệu biểu đồ...
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-[14px] bg-[#F5F4F1] text-[13px] text-[#636366]">
        Chưa có dữ liệu độ ẩm trong khung thời gian này
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#53A548" stopOpacity={0.28} />
            <stop offset="95%" stopColor="#53A548" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#F2F1EE" vertical={false} />
        <XAxis
          dataKey="timeLabel"
          tick={{ fill: "#9A9A9E", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fill: "#9A9A9E", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          unit="%"
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#FFFFFF",
            borderRadius: "14px",
            border: "none",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.08)",
            fontSize: "12px",
          }}
          labelFormatter={(_label, payload) => {
            const firstItem = payload?.[0]?.payload as ChartDatum | undefined;
            return firstItem?.fullTimeLabel ?? "";
          }}
          formatter={(value: number) => [`${value}%`, "Độ ẩm"]}
        />
        <Area
          type="monotone"
          dataKey="moisturePct"
          stroke="#53A548"
          strokeWidth={2.2}
          fill={`url(#${gradientId})`}
          isAnimationActive={false}
          activeDot={{ r: 5, fill: "#FFAE52", stroke: "#FFFFFF", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// Hiển thị biểu đồ độ ẩm hỗ trợ zoom to/nhỏ (nút + lăn chuột) và kéo trượt ngang khi phóng to
export function MoistureChartCard({
  points,
  range,
  loading,
  onRangeChange,
}: MoistureChartCardProps) {
  const fullData = toChartData(points);
  const totalCount = fullData.length;

  const [rangeDir, setRangeDir] = useState<1 | -1>(1);
  const [transitionKey, setTransitionKey] = useState<number>(0);
  const [leavingSnapshot, setLeavingSnapshot] = useState<LeavingChartSnapshot | null>(null);
  const [zoomWindow, setZoomWindow] = useState<ZoomWindow | null>(null);

  const leaveTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; window: ZoomWindow } | null>(null);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  // Tự reset cửa sổ zoom khi đổi khung thời gian 1h / 6h / 24h
  useEffect(() => {
    setZoomWindow(null);
  }, [range]);

  // Chuẩn hóa khoảng chỉ số hiển thị hợp lệ theo tổng số điểm hiện có
  const effectiveWindow: ZoomWindow = (() => {
    if (totalCount === 0) {
      return { start: 0, end: 0 };
    }
    if (!zoomWindow) {
      return { start: 0, end: totalCount - 1 };
    }
    const clampedEnd = Math.min(totalCount - 1, Math.max(0, zoomWindow.end));
    const clampedStart = Math.max(0, Math.min(clampedEnd, zoomWindow.start));
    return { start: clampedStart, end: clampedEnd };
  })();

  const visibleData =
    totalCount > 0 ? fullData.slice(effectiveWindow.start, effectiveWindow.end + 1) : [];
  const isZoomed =
    totalCount > MIN_VISIBLE_POINTS &&
    (effectiveWindow.start > 0 || effectiveWindow.end < totalCount - 1);
  const canZoomIn = totalCount > MIN_VISIBLE_POINTS && visibleData.length > MIN_VISIBLE_POINTS;
  const canPanLeft = isZoomed && effectiveWindow.start > 0;
  const canPanRight = isZoomed && effectiveWindow.end < totalCount - 1;

  // Phóng to hoặc thu nhỏ cửa sổ điểm dữ liệu quanh tâm hiện tại
  const applyZoom = (factor: number) => {
    if (totalCount <= MIN_VISIBLE_POINTS) {
      return;
    }

    const currentSpan = effectiveWindow.end - effectiveWindow.start + 1;
    const nextSpan = Math.round(currentSpan * factor);

    if (nextSpan >= totalCount) {
      setZoomWindow(null);
      return;
    }

    const clampedSpan = Math.max(MIN_VISIBLE_POINTS, nextSpan);
    const center = (effectiveWindow.start + effectiveWindow.end) / 2;
    let nextStart = Math.round(center - (clampedSpan - 1) / 2);
    let nextEnd = nextStart + clampedSpan - 1;

    if (nextStart < 0) {
      nextStart = 0;
      nextEnd = clampedSpan - 1;
    }
    if (nextEnd >= totalCount) {
      nextEnd = totalCount - 1;
      nextStart = Math.max(0, nextEnd - clampedSpan + 1);
    }

    setZoomWindow({ start: nextStart, end: nextEnd });
  };

  // Trượt cửa sổ sang trái hoặc sang phải khi đang phóng to
  const panByRatio = (direction: -1 | 1) => {
    if (!isZoomed) return;
    const span = effectiveWindow.end - effectiveWindow.start + 1;
    const step = Math.max(1, Math.round(span * 0.25)) * direction;

    let nextStart = effectiveWindow.start + step;
    let nextEnd = effectiveWindow.end + step;

    if (nextStart < 0) {
      nextStart = 0;
      nextEnd = span - 1;
    }
    if (nextEnd >= totalCount) {
      nextEnd = totalCount - 1;
      nextStart = Math.max(0, nextEnd - span + 1);
    }

    setZoomWindow({ start: nextStart, end: nextEnd });
  };

  // Xử lý lăn chuột trực tiếp trên biểu đồ để phóng to / thu nhỏ
  const handleWheelZoom = (event: WheelEvent<HTMLDivElement>) => {
    if (totalCount <= MIN_VISIBLE_POINTS) {
      return;
    }
    event.preventDefault();
    if (event.deltaY < 0) {
      applyZoom(0.72);
    } else {
      applyZoom(1.38);
    }
  };

  // Bắt đầu kéo ngang biểu đồ bằng chuột khi đang zoom
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    dragStartRef.current = { x: event.clientX, window: effectiveWindow };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  // Cập nhật vị trí cửa sổ theo khoảng kéo chuột ngang
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const deltaX = event.clientX - dragStartRef.current.x;
    const widthPx = Math.max(200, event.currentTarget.clientWidth);
    const { start, end } = dragStartRef.current.window;
    const span = end - start + 1;
    const deltaPoints = Math.round((-deltaX / widthPx) * span);

    let nextStart = start + deltaPoints;
    let nextEnd = end + deltaPoints;

    if (nextStart < 0) {
      nextStart = 0;
      nextEnd = span - 1;
    }
    if (nextEnd >= totalCount) {
      nextEnd = totalCount - 1;
      nextStart = Math.max(0, nextEnd - span + 1);
    }

    setZoomWindow({ start: nextStart, end: nextEnd });
  };

  // Kết thúc thao tác kéo ngang
  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    dragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const activeRangeIndex = Math.max(
    0,
    RANGE_OPTIONS.findIndex((option) => option.value === range),
  );
  const rangeStyle = { "--range-index": activeRangeIndex } as CSSProperties;
  const chartMotionStyle = { "--range-dir": rangeDir } as CSSProperties;

  // Giữ snapshot biểu đồ cũ thoát ngang đồng thời với khung giờ mới đẩy vào
  const handleSelectRange = (nextRange: TelemetryRange) => {
    if (nextRange === range) {
      return;
    }

    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
    }

    const nextIdx = RANGE_OPTIONS.findIndex((option) => option.value === nextRange);
    const nextKey = transitionKey + 1;
    setRangeDir(nextIdx > activeRangeIndex ? 1 : -1);
    setLeavingSnapshot({ key: nextKey, data: visibleData });
    setTransitionKey(nextKey);
    onRangeChange(nextRange);

    leaveTimerRef.current = window.setTimeout(() => {
      setLeavingSnapshot(null);
      leaveTimerRef.current = null;
    }, CHART_TRANSITION_MS);
  };

  return (
    <section className="smart-card flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[16px] font-semibold text-[#18181B]">Biểu đồ độ ẩm đất</h2>

        <div className="flex flex-wrap items-center gap-2">
          {/* Cụm nút zoom to/nhỏ và trượt ngang gọn gàng */}
          <div className="flex items-center gap-1 rounded-full bg-[#F5F4F1] p-1">
            {isZoomed && (
              <>
                <button
                  type="button"
                  onClick={() => panByRatio(-1)}
                  disabled={!canPanLeft}
                  title="Trượt sang trái"
                  aria-label="Trượt biểu đồ sang trái"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-white disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => panByRatio(1)}
                  disabled={!canPanRight}
                  title="Trượt sang phải"
                  aria-label="Trượt biểu đồ sang phải"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-white disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => applyZoom(1.45)}
              disabled={!isZoomed}
              title="Thu nhỏ"
              aria-label="Thu nhỏ biểu đồ"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-white disabled:opacity-35"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => applyZoom(0.65)}
              disabled={!canZoomIn}
              title="Phóng to"
              aria-label="Phóng to biểu đồ"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-white disabled:opacity-35"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>

            {isZoomed && (
              <button
                type="button"
                onClick={() => setZoomWindow(null)}
                title="Xem toàn bộ"
                aria-label="Đặt lại mức zoom biểu đồ"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Bộ chọn khung giờ 1h / 6h / 24h có viên pill đen trượt ngang */}
          <div
            style={rangeStyle}
            className="relative grid grid-cols-3 rounded-full bg-[#F5F4F1] p-1"
          >
            <span
              aria-hidden="true"
              className="range-pill-indicator pointer-events-none absolute bottom-1 left-1 top-1 z-0 rounded-full bg-[#141414]"
            />

            {RANGE_OPTIONS.map((option) => {
              const isActive = range === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelectRange(option.value)}
                  className={`relative z-10 w-[68px] rounded-full py-1 text-center text-[12px] font-medium transition-colors duration-200 ${
                    isActive ? "text-white" : "text-[#636366] hover:text-[#18181B]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sân khấu 2 lớp trượt ngang, hỗ trợ lăn chuột để zoom và kéo chuột để trượt */}
      <div
        style={chartMotionStyle}
        onWheel={handleWheelZoom}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative mt-5 min-h-[280px] w-full flex-1 select-none overflow-x-clip ${
          isZoomed ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        {leavingSnapshot && (
          <div
            key={`chart-leave-${leavingSnapshot.key}`}
            aria-hidden="true"
            className="fx-chart-push-leave h-full w-full"
          >
            {renderChartBody(leavingSnapshot.data, false, "moistureFillLeave")}
          </div>
        )}

        <div
          key={`chart-enter-${range}-${transitionKey}`}
          className={`h-full w-full ${transitionKey > 0 ? "fx-chart-push-enter" : ""}`}
        >
          {renderChartBody(visibleData, loading, "moistureFillEnter")}
        </div>
      </div>
    </section>
  );
}
