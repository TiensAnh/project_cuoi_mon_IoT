// Biểu đồ đường/vùng diễn biến độ ẩm đất theo khung giờ 1h / 6h / 24h dùng Recharts
import type { CSSProperties } from "react";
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

const RANGE_OPTIONS: Array<{ value: TelemetryRange; label: string }> = [
  { value: "1h", label: "1 giờ" },
  { value: "6h", label: "6 giờ" },
  { value: "24h", label: "24 giờ" },
];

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

// Hiển thị biểu đồ độ ẩm kèm bộ chọn khung giờ theo phong cách pill tối giản
export function MoistureChartCard({
  points,
  range,
  loading,
  onRangeChange,
}: MoistureChartCardProps) {
  const chartData = points.map((item) => ({
    timeLabel: formatChartTime(item.recordedAt),
    moisturePct: item.moisturePct,
    moistureRaw: item.moistureRaw,
  }));

  const activeRangeIndex = Math.max(
    0,
    RANGE_OPTIONS.findIndex((option) => option.value === range),
  );
  const rangeStyle = { "--range-index": activeRangeIndex } as CSSProperties;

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
                onClick={() => onRangeChange(option.value)}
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

      <div className="mt-5 min-h-[280px] w-full flex-1">
        {loading ? (
          <div className="flex h-full items-center justify-center text-[13px] text-[#9A9A9E]">
            Đang tải dữ liệu biểu đồ...
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-[14px] bg-[#F5F4F1] text-[13px] text-[#636366]">
            Chưa có dữ liệu độ ẩm trong khung thời gian này
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="moistureFill" x1="0" y1="0" x2="0" y2="1">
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
                fill="url(#moistureFill)"
                activeDot={{ r: 5, fill: "#FFAE52", stroke: "#FFFFFF", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
