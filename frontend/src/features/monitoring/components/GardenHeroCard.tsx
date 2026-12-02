// Thẻ Hero trực quan tối giản: chỉ giữ 3 badge kính mờ gọn ở góc trên
import { Droplets, Power } from "lucide-react";
import { GlassBadge } from "../../../components/GlassBadge";
import type { DeviceState } from "../../../shared/types/device";

interface GardenHeroCardProps {
  device: DeviceState | null;
}

// Khung ảnh vườn thoáng mắt theo mẫu, không đặt chữ thừa ở đáy ảnh
export function GardenHeroCard({ device }: GardenHeroCardProps) {
  const isOnline = device?.isOnline ?? false;
  const moisturePct = device?.lastMoisturePct;
  const pumpOn = device?.pumpOn ?? false;

  return (
    <section className="relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-[20px] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.04)] sm:min-h-[360px] sm:p-5">
      {/* Nền sân vườn xanh dịu có chiều sâu ánh sáng ấm */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#2B4A3C] via-[#1F3A30] to-[#13241E]"
      />
      <div
        aria-hidden="true"
        className="absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#FFAE52]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-16 left-8 h-64 w-64 rounded-full bg-[#53A548]/25 blur-3xl"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 800 450"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
      >
        <path d="M0 345 Q190 275 390 320 T800 290 L800 450 L0 450 Z" fill="#12261E" />
        <path d="M0 390 Q240 335 490 375 T800 345 L800 450 L0 450 Z" fill="#1A352A" />
        <circle cx="640" cy="115" r="85" fill="#FFAE52" fillOpacity="0.16" />
        <path
          d="M115 385 C118 285 180 245 210 185 C195 255 170 310 160 385 Z"
          fill="#53A548"
          fillOpacity="0.3"
        />
        <path
          d="M600 385 C618 275 680 220 725 165 C705 245 672 305 650 385 Z"
          fill="#53A548"
          fillOpacity="0.28"
        />
      </svg>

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
    </section>
  );
}
