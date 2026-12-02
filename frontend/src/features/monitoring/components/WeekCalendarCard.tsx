// Widget lịch tuần tương tác: chuyển tuần, chọn ngày và hiển thị tóm tắt hôm nay ở đáy thẻ
import { ChevronLeft, ChevronRight, Droplets } from "lucide-react";
import { useState } from "react";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const FULL_DAY_LABELS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

interface WeekCalendarCardProps {
  todayEventCount?: number;
}

// Tạo khóa YYYY-MM-DD theo ngày địa phương để so sánh chính xác
function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Lấy danh sách 7 ngày của tuần dựa theo độ lệch tuần (0 = tuần hiện tại)
function getWeekDays(weekOffset: number): Date[] {
  const today = new Date();
  const startOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay() + weekOffset * 7);

  const days: Date[] = [];
  for (let i = 0; i < 7; i += 1) {
    const current = new Date(startOfWeek);
    current.setDate(startOfWeek.getDate() + i);
    days.push(current);
  }
  return days;
}

// Hiển thị lịch tuần cân đối kèm tương tác chọn ngày và thanh tóm tắt ở đáy
export function WeekCalendarCard({ todayEventCount = 0 }: WeekCalendarCardProps) {
  const today = new Date();
  const todayKey = toDateKey(today);

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const weekDays = getWeekDays(weekOffset);
  const focusDate = weekDays.find((d) => toDateKey(d) === selectedKey) ?? weekDays[3];
  const monthTitle = `Tháng ${focusDate.getMonth() + 1}, ${focusDate.getFullYear()}`;
  const isViewingToday = selectedKey === todayKey && weekOffset === 0;

  const selectedLabel = `${FULL_DAY_LABELS[focusDate.getDay()]}, ${String(focusDate.getDate()).padStart(2, "0")}/${String(focusDate.getMonth() + 1).padStart(2, "0")}`;

  // Quay nhanh về ngày hôm nay
  const handleResetToday = () => {
    setWeekOffset(0);
    setSelectedKey(todayKey);
  };

  return (
    <section className="smart-card flex h-full flex-col justify-between gap-2.5 p-4">
      {/* Tiêu đề tháng và nút chuyển tuần trước/sau */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setWeekOffset((prev) => prev - 1)}
          aria-label="Tuần trước"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <h2 className="text-[15px] font-semibold text-[#18181B]">{monthTitle}</h2>

        <button
          type="button"
          onClick={() => setWeekOffset((prev) => prev + 1)}
          aria-label="Tuần sau"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Hàng 7 ngày trong tuần với pill dọc đen #141414 cho ngày đang chọn */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekDays.map((day) => {
          const key = toDateKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              className={`mx-auto flex w-10 flex-col items-center gap-1.5 rounded-full py-2 transition-colors ${
                isSelected
                  ? "bg-[#141414] text-white"
                  : "text-[#18181B] hover:bg-[#F5F4F1]"
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? "text-white/80" : "text-[#9A9A9E]"
                }`}
              >
                {DAY_LABELS[day.getDay()]}
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                  isSelected
                    ? "bg-[#2C2C2E] text-white"
                    : isToday
                      ? "text-[#FFAE52]"
                      : "text-[#18181B]"
                }`}
              >
                {String(day.getDate()).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dải tóm tắt gọn ở đáy giúp thẻ cân đối hoàn toàn với khối Nhật ký bên cạnh */}
      <div className="flex items-center justify-between rounded-[14px] bg-[#F5F4F1] px-3.5 py-2 text-[12px]">
        <span className="font-medium text-[#18181B]">{selectedLabel}</span>
        {isViewingToday ? (
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-[#636366]">
            <Droplets className="h-3.5 w-3.5 text-[#53A548]" strokeWidth={2} />
            {todayEventCount} lượt
          </span>
        ) : (
          <button
            type="button"
            onClick={handleResetToday}
            className="font-medium text-[#FFAE52] hover:underline"
          >
            Về hôm nay
          </button>
        )}
      </div>
    </section>
  );
}
