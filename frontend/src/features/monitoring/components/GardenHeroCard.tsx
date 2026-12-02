// Thẻ Hero trực quan tích hợp biểu đồ sóng độ ẩm chạy theo thời gian thực (SVG thuần siêu nhẹ)
import { Droplets, Power } from "lucide-react";
import { GlassBadge } from "../../../components/GlassBadge";
import type { DeviceState } from "../../../shared/types/device";
import type { LiveMoistureSample } from "../hooks/useDeviceMonitoring";

interface GardenHeroCardProps {
  device: DeviceState | null;
  liveSamples: LiveMoistureSample[];
}

// Tạo đường cong SVG mượt (Catmull-Rom / quadratic midpoint) từ danh sách tọa độ điểm
function buildSmoothLinePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  }

  let path = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length - 1; i += 1) {
    const midX = (coords[i].x + coords[i + 1].x) / 2;
    const midY = (coords[i].y + coords[i + 1].y) / 2;
    path += ` Q ${coords[i].x.toFixed(1)} ${coords[i].y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }

  const last = coords[coords.length - 1];
  path += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return path;
}

// Khung Hero nền xanh dịu kết hợp biểu đồ sóng độ ẩm realtime mượt 60fps
export function GardenHeroCard({ device, liveSamples }: GardenHeroCardProps) {
  const isOnline = device?.isOnline ?? false;
  const moisturePct = device?.lastMoisturePct;
  const pumpOn = device?.pumpOn ?? false;

  // Khung tọa độ SVG cố định để đường biểu đồ luôn sắc nét ở mọi tỷ lệ màn hình
  const width = 620;
  const height = 210;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 24;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  // Chuẩn hóa danh sách tọa độ điểm để vẽ đường sóng và vùng gradient
  const samples = liveSamples.slice(-24);
  const coords = samples.map((item, index) => {
    const ratioX = samples.length > 1 ? index / (samples.length - 1) : 1;
    const clampedPct = Math.max(0, Math.min(100, item.pct));
    return {
      x: padLeft + ratioX * plotWidth,
      y: padTop + (1 - clampedPct / 100) * plotHeight,
      sample: item,
    };
  });

  const linePath = buildSmoothLinePath(coords);
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : "";
  const latestPoint = coords.length > 0 ? coords[coords.length - 1] : null;
  const strokeColor = pumpOn ? "#7EE787" : "#FFAE52";

  return (
    <section className="relative flex h-full min-h-[280px] flex-col justify-between overflow-hidden rounded-[20px] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.04)] sm:min-h-[300px] sm:p-5">
      {/* Nền sân vườn xanh dịu dùng radial-gradient tĩnh (nhẹ GPU) */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 90% 10%, rgba(255, 174, 82, 0.22) 0%, transparent 45%), radial-gradient(circle at 18% 92%, rgba(83, 165, 72, 0.26) 0%, transparent 50%), linear-gradient(135deg, #2B4A3C 0%, #1F3A30 50%, #13241E 100%)",
        }}
      />

      {/* Hàng badge kính mờ tối giản ở góc trên */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <GlassBadge>
          <span
            className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-[#E53935]" : "bg-[#8E8E93]"}`}
          />
          {isOnline ? "Live" : "Offline"}
        </GlassBadge>

        <div className="flex items-center gap-2">
          <GlassBadge className="tabular-nums">
            <Droplets className="h-3.5 w-3.5" strokeWidth={2} />
            {moisturePct !== null && moisturePct !== undefined ? `${moisturePct}%` : "--%"}
          </GlassBadge>
          <GlassBadge>
            <Power className="h-3.5 w-3.5" strokeWidth={2} />
            {pumpOn ? "Bật" : "Tắt"}
          </GlassBadge>
        </div>
      </div>

      {/* Biểu đồ sóng độ ẩm chạy theo thời gian thực ngay trong Hero Card */}
      <div className="relative z-10 mt-3 flex flex-1 flex-col justify-end">
        {coords.length < 2 ? (
          <div className="flex h-[180px] items-center justify-center rounded-[14px] border border-white/10 bg-white/5 text-[12px] text-white/75">
            Đang thu thập dữ liệu realtime...
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="h-[190px] w-full overflow-visible sm:h-[210px]"
            role="img"
            aria-label="Biểu đồ độ ẩm đất theo thời gian thực"
          >
            <defs>
              <linearGradient id="heroLiveArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.34" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Các đường kẻ ngang tham chiếu 100% / 50% / 0% */}
            {[100, 50, 0].map((level) => {
              const y = padTop + (1 - level / 100) * plotHeight;
              return (
                <g key={level}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="rgba(255,255,255,0.12)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="rgba(255,255,255,0.58)"
                    fontSize="11"
                  >
                    {level}%
                  </text>
                </g>
              );
            })}

            {/* Vùng tô mờ dưới đường sóng */}
            {areaPath && <path d={areaPath} fill="url(#heroLiveArea)" />}

            {/* Đường sóng độ ẩm chính */}
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Chấm sáng ở điểm realtime mới nhất */}
            {latestPoint && (
              <g>
                {isOnline && (
                  <circle
                    cx={latestPoint.x}
                    cy={latestPoint.y}
                    r="9"
                    fill={strokeColor}
                    fillOpacity="0.28"
                  />
                )}
                <circle
                  cx={latestPoint.x}
                  cy={latestPoint.y}
                  r="4.5"
                  fill={strokeColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Nhãn thời gian đầu và cuối chuỗi realtime */}
            <text
              x={padLeft}
              y={height - 4}
              fill="rgba(255,255,255,0.55)"
              fontSize="11"
            >
              {samples[0]?.timeLabel ?? ""}
            </text>
            <text
              x={width - padRight}
              y={height - 4}
              textAnchor="end"
              fill="rgba(255,255,255,0.8)"
              fontSize="11"
            >
              {samples[samples.length - 1]?.timeLabel ?? ""}
            </text>
          </svg>
        )}
      </div>
    </section>
  );
}
