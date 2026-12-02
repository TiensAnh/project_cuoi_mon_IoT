// Khối hiển thị nhật ký bật/tắt bơm và cảnh báo tự ngắt (chế độ rút gọn cho Tab 1 hoặc đầy đủ cho Tab 2)
import { AlertTriangle, ArrowUpRight, Clock, Droplets, Power } from "lucide-react";
import { IconBadge } from "../../../components/IconBadge";
import type { PumpEventRecord } from "../../../shared/types/device";

interface PumpEventsCardProps {
  events: PumpEventRecord[];
  loading: boolean;
  compact?: boolean;
  onViewAll?: () => void;
}

// Chuyển loại sự kiện sang tiêu đề ngắn gọn tiếng Việt
function formatEventTitle(event: PumpEventRecord): string {
  if (event.eventType === "safety_cutoff") {
    return "Tự ngắt an toàn";
  }
  if (event.eventType === "pump_on") {
    return "Bật bơm";
  }
  return "Tắt bơm";
}

// Chuyển nguồn kích hoạt sang nhãn ngắn tiếng Việt
function formatTriggerSource(source: PumpEventRecord["triggerSource"]): string {
  if (source === "auto") return "Tự động";
  if (source === "manual") return "Thủ công";
  return "Quá giờ";
}

// Định dạng giờ:phút gọn gàng
function formatEventTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "--:--";
  }
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Hiển thị nhật ký bơm gọn tối đa 3 dòng ở Tab 1 hoặc đầy đủ ở Tab 2
export function PumpEventsCard({
  events,
  loading,
  compact = false,
  onViewAll,
}: PumpEventsCardProps) {
  const visibleEvents = compact ? events.slice(0, 3) : events;

  return (
    <section className="smart-card flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-[#18181B]">Nhật ký tưới</h2>
        {compact && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="group inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-[#636366] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B]"
          >
            Xem tất cả
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </button>
        )}
      </div>

      <div
        className={`mt-3 flex-1 ${
          compact ? "space-y-1.5" : "max-h-[520px] space-y-2 overflow-y-auto pr-1"
        }`}
      >
        {loading && visibleEvents.length === 0 ? (
          <div className="flex items-center gap-3 rounded-[14px] bg-[#F5F4F1] px-4 py-3 text-[13px] text-[#9A9A9E]">
            Đang tải nhật ký...
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="flex items-center gap-3 rounded-[14px] bg-[#F5F4F1] px-4 py-3">
            <IconBadge>
              <Clock className="h-4 w-4" strokeWidth={1.8} />
            </IconBadge>
            <p className="text-[13px] text-[#636366]">Chưa có hoạt động tưới</p>
          </div>
        ) : (
          visibleEvents.map((event) => {
            const isSafety = event.eventType === "safety_cutoff";
            const isPumpOn = event.eventType === "pump_on";

            return (
              <div
                key={event.id}
                className={`flex items-center justify-between gap-3 rounded-[12px] bg-[#F5F4F1] transition-colors duration-150 hover:bg-[#ECEAE3] ${
                  compact ? "px-3 py-1.5" : "px-3.5 py-2.5"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {compact ? (
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#18181B]">
                      {isSafety ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#E53935]" strokeWidth={1.8} />
                      ) : isPumpOn ? (
                        <Droplets className="h-3.5 w-3.5 text-[#53A548]" strokeWidth={1.8} />
                      ) : (
                        <Power className="h-3.5 w-3.5 text-[#636366]" strokeWidth={1.8} />
                      )}
                    </span>
                  ) : (
                    <IconBadge>
                      {isSafety ? (
                        <AlertTriangle className="h-4 w-4 text-[#E53935]" strokeWidth={1.8} />
                      ) : isPumpOn ? (
                        <Droplets className="h-4 w-4 text-[#53A548]" strokeWidth={1.8} />
                      ) : (
                        <Power className="h-4 w-4 text-[#636366]" strokeWidth={1.8} />
                      )}
                    </IconBadge>
                  )}

                  <div className="min-w-0">
                    <p
                      className={`truncate text-[13px] font-medium ${
                        isSafety ? "text-[#E53935]" : "text-[#18181B]"
                      }`}
                    >
                      {formatEventTitle(event)} · {formatTriggerSource(event.triggerSource)}
                      {event.durationSec ? ` (${event.durationSec}s)` : ""}
                    </p>
                    {!compact && event.message && (
                      <p className="truncate text-[12px] text-[#636366]">{event.message}</p>
                    )}
                  </div>
                </div>

                <span className="shrink-0 text-[12px] font-medium tabular-nums text-[#636366]">
                  {formatEventTime(event.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
