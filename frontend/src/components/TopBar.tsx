// Thanh Top-bar tối giản: 1 pill tên vườn bên trái, nút làm mới và trạng thái bên phải
import { RefreshCw, Sprout } from "lucide-react";

interface TopBarProps {
  deviceName: string;
  deviceId: string;
  isOnline: boolean;
  loading: boolean;
  onRefresh: () => void;
}

// Hiển thị thanh trên cùng gọn nhẹ, không lặp trạng thái kỹ thuật
export function TopBar({
  deviceName,
  deviceId,
  isOnline,
  loading,
  onRefresh,
}: TopBarProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="topbar-pill flex items-center gap-3 py-2 pl-2.5 pr-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F4F1] text-[#53A548]">
          <Sprout className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <div>
          <p className="text-[14px] font-semibold leading-tight text-[#18181B]">{deviceName}</p>
          <p className="text-[12px] font-normal text-[#9A9A9E]">{deviceId}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          title="Tải lại"
          aria-label="Tải lại dữ liệu"
          className="topbar-pill flex h-10 w-10 items-center justify-center text-[#18181B] transition-all duration-200 hover:scale-105 hover:bg-[#F5F4F1] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.8} />
        </button>

        <div className="topbar-pill flex items-center gap-2 px-4 py-2.5">
          <span
            className={`h-2 w-2 rounded-full ${isOnline ? "bg-[#53A548]" : "bg-[#8E8E93]"}`}
          />
          <span
            className={`text-[12px] font-medium ${
              isOnline ? "text-[#18181B]" : "text-[#8E8E93]"
            }`}
          >
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>
      </div>
    </header>
  );
}
