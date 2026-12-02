// Tab 3 (Cấu hình): Form chỉnh chế độ tưới, ngưỡng khô/ướt và tham số an toàn tối giản
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { IconBadge } from "../../../components/IconBadge";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { DeviceConfigPayload, DeviceMode, DeviceState } from "../../../shared/types/device";

interface ConfigPanelProps {
  device: DeviceState | null;
  saving: boolean;
  onSave: (payload: DeviceConfigPayload) => Promise<boolean>;
}

// Giá trị mặc định chuẩn của hệ thống tưới để khôi phục nhanh
const DEFAULT_CONFIG: Required<DeviceConfigPayload> = {
  mode: "AUTO",
  dryThreshold: 2900,
  wetThreshold: 1500,
  maxRunSec: 15,
  cooldownSec: 60,
};

// Form cấu hình ngưỡng và thời gian an toàn bám sát phong cách card trắng kem ấm
export function ConfigPanel({ device, saving, onSave }: ConfigPanelProps) {
  const [mode, setMode] = useState<DeviceMode>(device?.mode ?? "AUTO");
  const [dryThreshold, setDryThreshold] = useState<string>(String(device?.dryThreshold ?? 2900));
  const [wetThreshold, setWetThreshold] = useState<string>(String(device?.wetThreshold ?? 1500));
  const [maxRunSec, setMaxRunSec] = useState<string>(String(device?.maxRunSec ?? 15));
  const [cooldownSec, setCooldownSec] = useState<string>(String(device?.cooldownSec ?? 60));
  const [validationError, setValidationError] = useState<string | null>(null);

  // Đồng bộ giá trị form khi tải được bản ghi thiết bị mới từ server
  useEffect(() => {
    if (!device) return;
    setMode(device.mode);
    setDryThreshold(String(device.dryThreshold));
    setWetThreshold(String(device.wetThreshold));
    setMaxRunSec(String(device.maxRunSec));
    setCooldownSec(String(device.cooldownSec));
  }, [device]);

  // Kiểm tra dữ liệu hợp lệ trước khi gửi lên Backend
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const dry = Number(dryThreshold);
    const wet = Number(wetThreshold);
    const maxRun = Number(maxRunSec);
    const cooldown = Number(cooldownSec);

    if (!Number.isInteger(dry) || dry < 100 || dry > 4095) {
      setValidationError("Ngưỡng khô phải là số nguyên từ 100 đến 4095.");
      return;
    }
    if (!Number.isInteger(wet) || wet < 0 || wet > 4000) {
      setValidationError("Ngưỡng ướt phải là số nguyên từ 0 đến 4000.");
      return;
    }
    if (wet >= dry) {
      setValidationError("Ngưỡng ướt phải nhỏ hơn ngưỡng khô.");
      return;
    }
    if (!Number.isInteger(maxRun) || maxRun < 3 || maxRun > 300) {
      setValidationError("Tưới tối đa phải từ 3 đến 300 giây.");
      return;
    }
    if (!Number.isInteger(cooldown) || cooldown < 5 || cooldown > 3600) {
      setValidationError("Nghỉ an toàn phải từ 5 đến 3600 giây.");
      return;
    }

    await onSave({
      mode,
      dryThreshold: dry,
      wetThreshold: wet,
      maxRunSec: maxRun,
      cooldownSec: cooldown,
    });
  };

  // Khôi phục toàn bộ thông số về mặc định chuẩn và lưu xuống Backend/ESP32
  const handleResetDefault = async () => {
    setValidationError(null);
    setMode(DEFAULT_CONFIG.mode);
    setDryThreshold(String(DEFAULT_CONFIG.dryThreshold));
    setWetThreshold(String(DEFAULT_CONFIG.wetThreshold));
    setMaxRunSec(String(DEFAULT_CONFIG.maxRunSec));
    setCooldownSec(String(DEFAULT_CONFIG.cooldownSec));
    await onSave(DEFAULT_CONFIG);
  };

  return (
    <section className="smart-card w-full p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <IconBadge>
            <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </IconBadge>
          <h2 className="text-[16px] font-semibold text-[#18181B]">Cấu hình tưới</h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[12px] font-medium text-[#636366]">
            {mode === "AUTO" ? "Tự động" : "Thủ công"}
          </span>
          <ToggleSwitch
            checked={mode === "AUTO"}
            onChange={(checked) => setMode(checked ? "AUTO" : "MANUAL")}
            disabled={saving}
            ariaLabel="Chọn chế độ tự động"
          />
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12px] font-medium text-[#636366]">Ngưỡng khô (ADC)</span>
            <input
              type="number"
              min={100}
              max={4095}
              value={dryThreshold}
              onChange={(e) => setDryThreshold(e.target.value)}
              disabled={saving}
              className="mt-1.5 w-full rounded-[14px] bg-[#F5F4F1] px-4 py-2.5 text-[14px] font-medium tabular-nums text-[#18181B] outline-none focus:ring-2 focus:ring-[#FFAE52]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-medium text-[#636366]">Ngưỡng ướt (ADC)</span>
            <input
              type="number"
              min={0}
              max={4000}
              value={wetThreshold}
              onChange={(e) => setWetThreshold(e.target.value)}
              disabled={saving}
              className="mt-1.5 w-full rounded-[14px] bg-[#F5F4F1] px-4 py-2.5 text-[14px] font-medium tabular-nums text-[#18181B] outline-none focus:ring-2 focus:ring-[#FFAE52]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-medium text-[#636366]">Tưới tối đa (giây)</span>
            <input
              type="number"
              min={3}
              max={300}
              value={maxRunSec}
              onChange={(e) => setMaxRunSec(e.target.value)}
              disabled={saving}
              className="mt-1.5 w-full rounded-[14px] bg-[#F5F4F1] px-4 py-2.5 text-[14px] font-medium tabular-nums text-[#18181B] outline-none focus:ring-2 focus:ring-[#FFAE52]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-medium text-[#636366]">Nghỉ an toàn (giây)</span>
            <input
              type="number"
              min={5}
              max={3600}
              value={cooldownSec}
              onChange={(e) => setCooldownSec(e.target.value)}
              disabled={saving}
              className="mt-1.5 w-full rounded-[14px] bg-[#F5F4F1] px-4 py-2.5 text-[14px] font-medium tabular-nums text-[#18181B] outline-none focus:ring-2 focus:ring-[#FFAE52]"
            />
          </label>
        </div>

        {validationError && (
          <p role="alert" className="text-[12px] font-medium text-[#E53935]">
            {validationError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleResetDefault()}
            className="rounded-full bg-[#F5F4F1] px-5 py-2.5 text-[13px] font-medium text-[#18181B] transition-all duration-200 hover:bg-[#ECEAE3] active:scale-[0.98] disabled:opacity-50"
          >
            Khôi phục mặc định
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#141414] px-6 py-2.5 text-[13px] font-medium text-white transition-all duration-200 hover:bg-[#2C2C2E] hover:shadow-[0_6px_16px_rgba(20,20,20,0.18)] active:scale-[0.98] disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Lưu cấu hình"}
          </button>
        </div>
      </form>
    </section>
  );
}
