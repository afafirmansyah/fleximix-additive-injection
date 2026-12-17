import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Current date in IST (UTC+05:30) as YYYY-MM-DD */
export function todayIST(): string {
  const now = new Date(Date.now() + (5 * 60 + 30) * 60000);
  return now.toISOString().slice(0, 10);
}

/** First day of current month in IST as YYYY-MM-DD */
export function mtdStart(): string {
  return todayIST().slice(0, 7) + "-01";
}
