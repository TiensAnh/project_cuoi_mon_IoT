// Badge icon hình tròn nền xám đá nhạt #F5F4F1 dùng trong các thẻ thiết bị
import type { ReactNode } from "react";

interface IconBadgeProps {
  children: ReactNode;
  active?: boolean;
}

// Hiển thị biểu tượng trong vòng tròn 36px đồng bộ theo template
export function IconBadge({ children, active = false }: IconBadgeProps) {
  const bgClass = active
    ? "bg-[#FFAE52] text-white shadow-[0_4px_12px_rgba(255,174,82,0.45)]"
    : "bg-[#F5F4F1] text-[#18181B]";

  return (
    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${bgClass}`}>
      {children}
    </span>
  );
}
