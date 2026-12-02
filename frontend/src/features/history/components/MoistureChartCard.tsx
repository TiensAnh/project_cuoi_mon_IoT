// Biểu đồ đường/vùng diễn biến độ ẩm đất theo khung giờ 1h / 6h / 24h với hiệu ứng trượt đẩy ngang 2 lớp
import { useEffect, useRef, useState, type CSSProperties } from "react";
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
  moisturePct: number;
  moistureRaw: number;
}

interface LeavingChartSnapshot {
  key: number;
  data: ChartDatum[];
}

const RANGE_OPTIONS: Array<{ value: TelemetryRange; label: string }> = [
  { value: "1h", label: "1 giờ" },
  { value: "6h", label: "6 giờ" },
  { value: "24h", label: "24 giờ" },
];

const CHART_TRANSITION_MS = 330;

// Định dạng nhãn thời gian ngắn cho trục X của biểu đồ
function formatChartTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Chuyển danh sách điểm telemetry sang mảng dữ liệu cho Recharts
function toChartData(points: TelemetryPoint[]): ChartDatum[] {
  return points.map((item) => ({
    timeLabel: formatChartTime(item.recordedAt),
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
          tick={{ fill: "#9A9A9E", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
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

// Hiển thị biểu đồ độ ẩm kèm hiệu ứng trượt đẩy ngang 2 lớp đồng bộ với viên pill khung giờ
export function MoistureChartCard({
  points,
  range,
  loading,
  onRangeChange,
}: MoistureChartCardProps) {
  const chartData = toChartData(points);
  const [rangeDir, setRangeDir] = useState<1 | -1>(1);
  const [transitionKey, setTransitionKey] = useState<number>(0);
  const [leavingSnapshot, setLeavingSnapshot] = useState<LeavingChartSnapshot | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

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
    setLeavingSnapshot({ key: nextKey, data: chartData });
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

        <div
          style={rangeStyle}
          className="relative grid grid-cols-3 rounded-full bg-[#F5F4F1] p-1"
        >
          {/* Viên pill đen trượt ngang mượt giữa 3 khung giờ */}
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

      {/* Sân khấu 2 lớp trượt ngang theo hướng thanh chọn khung giờ */}
      <div
        style={chartMotionStyle}
        className="relative mt-5 min-h-[280px] w-full flex-1 overflow-x-clip"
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
          {renderChartBody(chartData, loading, "moistureFillEnter")}
        </div>
      </div>
    </section>
  );
}
