// Thanh sidebar dọc mảnh màu trắng bên trái với viên tròn cam trượt mượt theo tab đang chọn
import { BarChart3, Droplets, LayoutGrid, Settings, SlidersHorizontal } from "lucide-react";
import type { CSSProperties } from "react";

export type NavSection = "overview" | "history" | "settings";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid }> = [
  { id: "overview", label: "Tổng quan", icon: LayoutGrid },
  { id: "history", label: "Biểu đồ & Nhật ký", icon: BarChart3 },
  { id: "settings", label: "Cấu hình ngưỡng", icon: SlidersHorizontal },
];

// Thanh điều hướng dọc dùng viên chỉ báo cam trượt mượt (khớp 40px + gap-2 ngang / lg:gap-3 dọc)
export function Sidebar({ activeSection, onSelectSection }: SidebarProps) {
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeSection),
  );
  const navStyle = { "--active-tab-index": activeIndex } as CSSProperties;

  return (
    <aside className="flex w-full shrink-0 items-center justify-between rounded-[20px] bg-white px-4 py-3 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:w-[76px] lg:flex-col lg:px-0 lg:py-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#18181B] text-[#18181B]">
        <Droplets className="h-5 w-5" strokeWidth={2} />
      </div>

      <nav
        aria-label="Điều hướng chính"
        style={navStyle}
        className="relative flex items-center gap-2 lg:flex-col lg:gap-3"
      >
        {/* Viên nền tròn cam trượt phía sau các nút */}
        <span
          aria-hidden="true"
          className="sidebar-active-indicator pointer-events-none absolute left-0 top-0 z-0 h-10 w-10 rounded-full bg-[#FFAE52] shadow-[0_4px_12px_rgba(255,174,82,0.5)]"
        />

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectSection(item.id)}
              className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-[color,transform] duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAE52] ${
                isActive ? "text-white" : "text-[#636366] hover:bg-[#F5F4F1]/70 hover:text-[#18181B]"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>
          );
        })}
      </nav>

      <div className="hidden lg:flex lg:flex-col lg:items-center lg:gap-3">
        <button
          type="button"
          title="Cài đặt thiết bị"
          aria-label="Cài đặt thiết bị"
          onClick={() => onSelectSection("settings")}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B] active:scale-95"
        >
          <Settings className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </aside>
  );
}
