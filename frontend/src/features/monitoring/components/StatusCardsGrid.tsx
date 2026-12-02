// Cụm thẻ trạng thái bên phải tối giản kèm điều khiển bật/tắt bơm và chuyển Auto/Manual
import { Clock, Droplets, Gauge, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { IconBadge } from "../../../components/IconBadge";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { DeviceMode, DeviceState, HealthResponse } from "../../../shared/types/device";

interface StatusCardsGridProps {
  device: DeviceState | null;
  health: HealthResponse | null;
  pumpPending: boolean;
  modePending: boolean;
  onTogglePump: (nextOn: boolean) => void;
  onSwitchMode: (nextMode: DeviceMode) => void;
}

// Định dạng mốc thời gian cập nhật ngắn gọn giờ:phút:giây
function formatTimeShort(isoString: string | null): string {
  if (!isoString) {
    return "--:--";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "--:--";
  }
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// Lưới 4 thẻ gọn + 1 thẻ Chế độ tưới cao 2 hàng với 2 nút Toggle hoạt động thật
export function StatusCardsGrid({
  device,
  health,
  pumpPending,
  modePending,
  onTogglePump,
  onSwitchMode,
}: StatusCardsGridProps) {
  const pumpOn = device?.pumpOn ?? false;
  const isAutoMode = (device?.mode ?? "AUTO") === "AUTO";
  const mqttConnected = health?.mqtt.state === "connected";

  const moisturePctText =
    device?.lastMoisturePct !== null && device?.lastMoisturePct !== undefined
      ? `${device.lastMoisturePct}%`
      : "--%";

  return (
    <section className="grid h-full grid-cols-1 gap-3.5 sm:grid-cols-3">
      {/* Cột 1 & 2: 4 thẻ tối giản, mỗi thẻ 1 thông tin duy nhất */}
      <div className="grid grid-cols-1 gap-3.5 sm:col-span-2 sm:grid-cols-2">
        {/* Máy bơm (điều khiển thật) */}
        <article className="smart-card flex flex-col justify-between p-4">
          <div className="flex items-start justify-between">
            <IconBadge>
              <Droplets className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </IconBadge>
            <span
              className={`text-[12px] font-medium ${
                pumpOn ? "text-[#53A548]" : "text-[#8E8E93]"
              }`}
            >
              {pumpOn ? "On" : "Off"}
            </span>
          </div>

          <div className="mt-5">
            <h2 className="text-[14px] font-semibold text-[#18181B]">Máy bơm</h2>
          </div>

          <div className="mt-4">
            <ToggleSwitch
              checked={pumpOn}
              disabled={pumpPending || !device}
              onChange={onTogglePump}
              ariaLabel="Bật hoặc tắt máy bơm"
            />
          </div>
        </article>

        {/* Cảm biến đất */}
        <article className="smart-card flex flex-col justify-between p-4">
          <div className="flex items-start justify-between">
            <IconBadge>
              <Gauge className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </IconBadge>
            <span className="text-[12px] font-medium text-[#636366]">ADC</span>
          </div>

          <div className="mt-5">
            <h2 className="text-[14px] font-semibold text-[#18181B]">Cảm biến đất</h2>
            <p className="mt-1 text-[16px] font-semibold tabular-nums text-[#18181B]">
              {device?.lastMoistureRaw ?? "---"}
            </p>
          </div>
        </article>

        {/* An toàn bơm */}
        <article className="smart-card flex flex-col justify-between p-4">
          <div className="flex items-start justify-between">
            <IconBadge>
              <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </IconBadge>
            <span className="text-[12px] font-medium text-[#53A548]">On</span>
          </div>

          <div className="mt-5">
            <h2 className="text-[14px] font-semibold text-[#18181B]">An toàn bơm</h2>
            <p className="mt-1 text-[12px] tabular-nums text-[#636366]">
              Tối đa {device?.maxRunSec ?? 15}s · Nghỉ {device?.cooldownSec ?? 60}s
            </p>
          </div>
        </article>

        {/* Cập nhật gần nhất */}
        <article className="smart-card flex flex-col justify-between p-4">
          <div className="flex items-start justify-between">
            <IconBadge>
              <Clock className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </IconBadge>
            <span
              className={`text-[12px] font-medium ${
                mqttConnected ? "text-[#53A548]" : "text-[#8E8E93]"
              }`}
            >
              {mqttConnected ? "MQTT" : "Chờ"}
            </span>
          </div>

          <div className="mt-5">
            <h2 className="text-[14px] font-semibold text-[#18181B]">Cập nhật</h2>
            <p className="mt-1 text-[16px] font-semibold tabular-nums text-[#18181B]">
              {formatTimeShort(device?.lastSeenAt ?? null)}
            </p>
          </div>
        </article>
      </div>

      {/* Cột 3: Thẻ Chế độ tưới cao 2 hàng (chuyển Auto/Manual thật) */}
      <article className="smart-card flex flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between">
            <IconBadge>
              <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </IconBadge>
            <span
              className={`text-[12px] font-medium ${
                isAutoMode ? "text-[#53A548]" : "text-[#636366]"
              }`}
            >
              {isAutoMode ? "Auto" : "Manual"}
            </span>
          </div>

          <div className="mt-4">
            <h2 className="text-[14px] font-semibold text-[#18181B]">Chế độ tưới</h2>
          </div>

          <div className="mt-4">
            <ToggleSwitch
              checked={isAutoMode}
              disabled={modePending || !device}
              onChange={(checked) => onSwitchMode(checked ? "AUTO" : "MANUAL")}
              ariaLabel="Chuyển chế độ tự động hoặc thủ công"
            />
          </div>

          <div className="my-6 text-center">
            <p className="text-[30px] font-semibold leading-none tabular-nums text-[#18181B]">
              {moisturePctText}
            </p>
          </div>
        </div>

        <dl className="space-y-2 border-t border-[#F2F1EE] pt-3 text-[12px] tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-[#636366]">Ngưỡng khô</dt>
            <dd className="font-medium text-[#18181B]">{device?.dryThreshold ?? 2900}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-[#636366]">Ngưỡng ướt</dt>
            <dd className="font-medium text-[#18181B]">{device?.wetThreshold ?? 1500}</dd>
          </div>
        </dl>
      </article>
    </section>
  );
}
