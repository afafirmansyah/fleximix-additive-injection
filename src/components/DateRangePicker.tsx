import { useState, useRef, useEffect } from "react";
import { parseDate, CalendarDate } from "@internationalized/date";
import {
  RangeCalendarRoot,
  RangeCalendarHeader,
  RangeCalendarNavButton,
  RangeCalendarGrid,
  RangeCalendarGridHeader,
  RangeCalendarHeaderCell,
  RangeCalendarGridBody,
  RangeCalendarCell,
} from "@heroui/react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DateValue } from "@internationalized/date";

interface DateRange { start: DateValue; end: DateValue; }

interface Props {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
  label?: string;
  placeholder?: string;
}

function fmtDisplay(d: string | null): string {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function MonthYearNav({
  focusedValue,
  onFocusChange,
}: {
  focusedValue: DateValue;
  onFocusChange: (d: DateValue) => void;
}) {
  const year = focusedValue.year;
  const month = focusedValue.month; // 1-based

  const years = Array.from({ length: 21 }, (_, i) => year - 10 + i);

  return (
    <div className="flex items-center gap-1 flex-1 justify-center">
      <select
        value={month}
        onChange={(e) => onFocusChange(new CalendarDate(year, Number(e.target.value), 1))}
        className="h-6 rounded border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-fg)] px-1 focus:outline-none focus:ring-1 focus:ring-[#db0b31] cursor-pointer"
      >
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>{m}</option>
        ))}
      </select>
      <select
        value={year}
        onChange={(e) => onFocusChange(new CalendarDate(Number(e.target.value), month, 1))}
        className="h-6 rounded border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-fg)] px-1 focus:outline-none focus:ring-1 focus:ring-[#db0b31] cursor-pointer"
      >
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
    </div>
  );
}

export default function DateRangePicker({
  from, to, onChange, label, placeholder = "Select date range…",
}: Props) {
  const [open, setOpen] = useState(false);
  const [focusedValue, setFocusedValue] = useState<DateValue>(
    from ? parseDate(from) : parseDate(new Date().toISOString().slice(0, 10))
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const value: DateRange | null =
    from && to ? { start: parseDate(from), end: parseDate(to) } : null;

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleRangeChange(range: DateRange | null) {
    if (!range) { onChange(null, null); return; }
    onChange(range.start.toString(), range.end.toString());
    setOpen(false);
  }

  const display = from && to ? `${fmtDisplay(from)} – ${fmtDisplay(to)}` : "";

  return (
    <div className="space-y-1" ref={containerRef}>
      {label && (
        <label className="block text-xs text-[var(--color-fg-muted)]">{label}</label>
      )}
      <div className="relative">
        {/* Trigger */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex items-center gap-2 h-8 px-2.5 rounded-lg border text-xs cursor-pointer min-w-[220px]",
            "bg-[var(--color-surface)] border-[var(--color-border)] transition-colors",
            "hover:border-[#db0b31] focus:outline-none",
            open && "border-[#db0b31] ring-2 ring-[#db0b31]/20"
          )}
        >
          <Calendar size={13} className="text-[var(--color-fg-muted)] shrink-0" />
          <span className={cn("flex-1 text-left truncate", display ? "text-[var(--color-fg)]" : "text-[var(--color-fg-subtle)]")}>
            {display || placeholder}
          </span>
          {(from || to) && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onChange(null, null); }}
              onKeyDown={(e) => e.key === "Enter" && onChange(null, null)}
              className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] text-[10px] leading-none px-0.5"
              aria-label="Clear"
            >✕</span>
          )}
        </button>

        {/* Popover */}
        {open && (
          <div className={cn(
            "absolute top-full left-0 mt-1 z-50 rounded-xl shadow-2xl p-4",
            "bg-[var(--color-surface)] border border-[var(--color-border)]"
          )}>
            <RangeCalendarRoot
              value={value}
              onChange={handleRangeChange}
              focusedValue={focusedValue}
              onFocusChange={setFocusedValue}
            >
              <RangeCalendarHeader className="flex items-center justify-between mb-3 gap-1">
                <RangeCalendarNavButton
                  slot="previous"
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors text-sm font-bold shrink-0"
                >‹</RangeCalendarNavButton>

                <MonthYearNav focusedValue={focusedValue} onFocusChange={setFocusedValue} />

                <RangeCalendarNavButton
                  slot="next"
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors text-sm font-bold shrink-0"
                >›</RangeCalendarNavButton>
              </RangeCalendarHeader>

              <RangeCalendarGrid>
                <RangeCalendarGridHeader>
                  {(day) => (
                    <RangeCalendarHeaderCell className="w-9 h-7 text-center text-[10px] font-semibold text-[var(--color-fg-muted)] uppercase">
                      {day}
                    </RangeCalendarHeaderCell>
                  )}
                </RangeCalendarGridHeader>

                <RangeCalendarGridBody>
                  {(date) => (
                    <RangeCalendarCell date={date} className="p-0 outline-none">
                      {({ formattedDate, isDisabled, isSelectionStart, isSelectionEnd, isHovered }) => {
                        const inRange = (() => {
                          if (!value) return false;
                          if (isSelectionStart || isSelectionEnd) return false;
                          try {
                            const d = date.toString();
                            return d > value.start.toString() && d < value.end.toString();
                          } catch { return false; }
                        })();

                        return (
                          <span className={cn(
                            "w-9 h-9 text-xs flex items-center justify-center transition-colors select-none cursor-pointer",
                            !isSelectionStart && !isSelectionEnd && !inRange && "rounded-lg text-[var(--color-fg)]",
                            !isSelectionStart && !isSelectionEnd && !inRange && isHovered && "bg-slate-100",
                            inRange && "bg-[#fde8ec] text-[#7f0a1e] rounded-none",
                            isSelectionStart && !isSelectionEnd && "bg-[#db0b31] text-white font-semibold rounded-l-lg rounded-r-none",
                            isSelectionEnd && !isSelectionStart && "bg-[#db0b31] text-white font-semibold rounded-r-lg rounded-l-none",
                            isSelectionStart && isSelectionEnd && "bg-[#db0b31] text-white font-semibold rounded-lg",
                            isDisabled && "opacity-25 cursor-not-allowed pointer-events-none",
                          )}>
                            {formattedDate}
                          </span>
                        );
                      }}
                    </RangeCalendarCell>
                  )}
                </RangeCalendarGridBody>
              </RangeCalendarGrid>
            </RangeCalendarRoot>
          </div>
        )}
      </div>
    </div>
  );
}
