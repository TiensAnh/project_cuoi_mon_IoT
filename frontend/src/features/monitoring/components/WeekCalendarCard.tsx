// Widget lịch tuần hiện tại với pill ngày đang chọn nền đen #141414 theo ảnh mẫu
import { ChevronLeft, ChevronRight } from "lucide-react";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// Tạo danh sách 7 ngày của tuần hiện tại lấy ngày hôm nay làm tâm
function getCurrentWeekDays(): Array<{
  label: string;
  dayNumber: number;
  isToday: boolean;
}> {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());

  const days: Array<{ label: string; dayNumber: number; isToday: boolean }> = [];
  for (let i = 0; i < 7; i += 1) {
    const current = new Date(startOfWeek);
    current.setDate(startOfWeek.getDate() + i);
    days.push({
      label: DAY_LABELS[i],
      dayNumber: current.getDate(),
      isToday: current.toDateString() === today.toDateString(),
    });
  }
  return days;
}

// Hiển thị lịch tuần giống khối dưới bên trái trong ảnh mẫu
export function WeekCalendarCard() {
  const today = new Date();
  const monthTitle = today.toLocaleDateString("vi-VN", {
    month: "long",
    year: "numeric",
  });
  const weekDays = getCurrentWeekDays();

  return (
    <section className="smart-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-[#9A9A9E]" aria-hidden="true">
          <ChevronLeft className="h-4 w-4" />
        </span>
        <h2 className="text-[15px] font-semibold capitalize text-[#18181B]">{monthTitle}</h2>
        <span className="text-[#9A9A9E]" aria-hidden="true">
          <ChevronRight className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {weekDays.map((day) => {
          if (day.isToday) {
            return (
              <div
                key={`${day.label}-${day.dayNumber}`}
                className="mx-auto flex flex-col items-center gap-1.5 rounded-full bg-[#141414] px-1.5 py-2 text-white"
              >
                <span className="text-[10px] font-medium text-white/80">{day.label}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2C2C2E] text-[12px] font-semibold text-white">
                  {String(day.dayNumber).padStart(2, "0")}
                </span>
              </div>
            );
          }

          return (
            <div
              key={`${day.label}-${day.dayNumber}`}
              className="flex flex-col items-center justify-center gap-2 py-2"
            >
              <span className="text-[10px] font-medium text-[#9A9A9E]">{day.label}</span>
              <span className="text-[12px] font-medium text-[#18181B]">
                {String(day.dayNumber).padStart(2, "0")}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
