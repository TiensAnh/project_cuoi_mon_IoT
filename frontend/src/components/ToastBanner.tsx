// Popup thông báo ngang nổi (Toast) ở phía trên màn hình, có nút đóng và tự động tắt
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useEffect } from "react";

export type ToastVariant = "success" | "error" | "warning";

interface ToastBannerProps {
  message: string;
  variant: ToastVariant;
  autoHideMs?: number;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}

// Hiển thị thanh popup ngang nổi không làm đẩy layout Dashboard
export function ToastBanner({
  message,
  variant,
  autoHideMs = 3000,
  actionLabel,
  onAction,
  onClose,
}: ToastBannerProps) {
  // Tự động ẩn popup sau khoảng thời gian cấu hình (mặc định 3 giây)
  useEffect(() => {
    if (autoHideMs <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      onClose();
    }, autoHideMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [autoHideMs, message, onClose]);

  const isSuccess = variant === "success";
  const isWarning = variant === "warning";

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className="toast-enter pointer-events-auto flex w-full max-w-[560px] items-center justify-between gap-3 rounded-full bg-white py-2.5 pl-4 pr-2.5 text-[13px] text-[#18181B] shadow-[0_10px_30px_rgba(0,0,0,0.09)] ring-1 ring-black/5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#53A548]" strokeWidth={2} />
        ) : isWarning ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFAE52]" strokeWidth={2} />
        ) : (
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#E53935]" />
        )}
        <span className="truncate font-medium">{message}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="rounded-full bg-[#F5F4F1] px-3 py-1 text-[12px] font-medium text-[#18181B] transition-colors hover:bg-[#ECEAE3]"
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#9A9A9E] transition-colors hover:bg-[#F5F4F1] hover:text-[#18181B]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
