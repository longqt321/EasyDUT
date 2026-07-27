import type { ReactNode } from "react";
import { cn } from "@/lib/shared/cn";

interface BadgeProps {
  children: ReactNode;
  variant?: "default" | "blue" | "emerald" | "amber" | "rose";
  className?: string;
}

const variantStyles = {
  default: "bg-slate-100 text-slate-700 border-slate-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
};

/**
 * Badge - Tag/label nhỏ.
 */
export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium border",
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
