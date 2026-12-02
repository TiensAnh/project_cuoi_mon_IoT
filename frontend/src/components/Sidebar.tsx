// Thanh sidebar dọc mảnh màu trắng bên trái theo mẫu giao diện Smart Home
import { BarChart3, Droplets, LayoutGrid, Settings, SlidersHorizontal } from "lucide-react";

export type NavSection = "overview" | "history" | "settings";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

// Thanh điều hướng dọc với nút đang chọn phát sáng cam #FFAE52
export function Sidebar({ activeSection, onSelectSection }: SidebarProps) {
  const navItems: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid }> = [
    { id: "overview", label: "Tổng quan", icon: LayoutGrid },
    { id: "history", label: "Biểu đồ & Nhật ký", icon: BarChart3 },
    { id: "settings", label: "Cấu hình ngưỡng", icon: SlidersHorizontal },
  ];

  return (
    <aside className="flex w-full shrink-0 items-center justify-between rounded-[20px] bg-white px-4 py-3 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-[76px] lg:flex-col lg:px-0 lg:py-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#18181B] text-[#18181B]">
        <Droplets className="h-5 w-5" strokeWidth={2} />
      </div>

      <nav aria-label="Điều hướng chính" className="flex items-center gap-2 lg:flex-col lg:gap-3">
        {navItems.map((item) => {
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
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAE52] ${
                isActive
                  ? "bg-[#FFAE52] text-white shadow-[0_4px_12px_rgba(255,174,82,0.5)]"
                  : "text-[#636366] hover:bg-[#F5F4F1] hover:text-[#18181B]"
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
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B]"
        >
          <Settings className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </aside>
  );
}
