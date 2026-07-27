import type { ReactNode } from "react";
import { cn } from "@/lib/shared/cn";

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}

/**
 * Card - Container có viền, bóng đổ nhẹ.
 * Dùng chung cho toàn bộ dự án.
 */
export function Card({ children, className, hover = false }: CardProps) {
  return (
    <div
      className={cn(
        "bg-white rounded-2xl shadow-sm border border-slate-200",
        hover && "hover:shadow-md hover:border-slate-300 transition-all duration-200",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * CardHeader - Phần đầu card.
 */
export function CardHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("p-6 pb-0", className)}>{children}</div>;
}

/**
 * CardContent - Phần thân card.
 */
export function CardContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("p-6", className)}>{children}</div>;
}
