// Banner cảnh báo gọn khi ESP32 tự ngắt bơm do đạt giới hạn thời gian an toàn
import { AlertTriangle, X } from "lucide-react";
import type { PumpEventRecord } from "../../../shared/types/device";

interface SafetyAlertBannerProps {
  event: PumpEventRecord;
  onDismiss: () => void;
}

// Hiển thị cảnh báo tự ngắt an toàn kèm nút đóng
export function SafetyAlertBanner({ event, onDismiss }: SafetyAlertBannerProps) {
  return (
    <div
      role="alert"
      className="smart-card flex items-center justify-between gap-3 border border-[#E53935]/25 px-5 py-3.5 text-[13px] text-[#18181B]"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E53935]/10 text-[#E53935]">
          <AlertTriangle className="h-4 w-4" strokeWidth={2} />
        </span>
        <div>
          <p className="font-semibold text-[#18181B]">Bơm đã tự ngắt an toàn</p>
          <p className="text-[12px] text-[#636366]">
            {event.message || "Đạt giới hạn thời gian chạy liên tục."}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng cảnh báo"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F4F1] text-[#636366] hover:bg-[#F2F1EE] hover:text-[#18181B]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
