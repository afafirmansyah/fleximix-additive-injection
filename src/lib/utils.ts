/** Merge class names (simple implementation, no external deps) */
export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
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
