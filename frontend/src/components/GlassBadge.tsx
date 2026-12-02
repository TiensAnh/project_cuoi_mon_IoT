// Badge kính mờ phủ trên ảnh Hero (Live, Wi-Fi, Độ ẩm, Trạng thái bơm)
import type { ReactNode } from "react";

interface GlassBadgeProps {
  children: ReactNode;
  className?: string;
}

// Pill kính mờ sáng bo tròn hoàn toàn theo thiết kế
export function GlassBadge({ children, className = "" }: GlassBadgeProps) {
  return (
    <span
      className={`glass-badge inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#18181B] ${className}`}
    >
      {children}
    </span>
  );
}
