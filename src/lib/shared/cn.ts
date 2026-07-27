import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Kết hợp và khử trùng lặp class Tailwind.
 * Dùng thư viện clsx + tailwind-merge thay vì tự viết logic nối chuỗi.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
