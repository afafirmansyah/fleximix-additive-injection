import { useState, useRef, useEffect } from "react";
import { parseDate } from "@internationalized/date";
import {
  RangeCalendarRoot,
  RangeCalendarHeader,
  RangeCalendarHeading,
  RangeCalendarNavButton,
  RangeCalendarGrid,
  RangeCalendarGridHeader,
  RangeCalendarHeaderCell,
  RangeCalendarGridBody,
  RangeCalendarCell,
  RangeCalendarCellIndicator,
} from "@heroui/react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DateValue } from "@internationalized/date";

interface DateRange {
  start: DateValue;
  end: DateValue;
}

interface Props {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
  label?: string;
  placeholder?: string;
}

function formatDisplay(from: string | null, to: string | null): string {
  if (!from && !to) return "";
  if (from && to) return `${from} – ${to}`;
  return from ?? to ?? "";
}

export default function DateRangePicker({ from, to, onChange, label, placeholder = "Select date range…" }: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const value: DateRange | null =
    from && to ? { start: parseDate(from), end: parseDate(to) } : null;

  // Close on outside click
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
    if (!range) {
      onChange(null, null);
    } else {
      onChange(range.start.toString(), range.end.toString());
      // Close after both dates selected
      setOpen(false);
    }
  }

  const display = formatDisplay(from, to);

  return (
    <div className="space-y-1" ref={containerRef}>
      {label && (
        <label className="block text-xs text-[var(--color-fg-muted)]">{label}</label>
      )}
      <div className="relative">
        {/* Trigger button */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex items-center gap-2 h-8 px-2.5 rounded-lg border text-xs cursor-pointer",
            "bg-[var(--color-surface)] border-[var(--color-border)]",
            "hover:border-[#db0b31] focus:outline-none transition-colors min-w-[220px]",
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
              className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] ml-1 text-[10px] leading-none"
              aria-label="Clear date range"
            >
              ✕
            </span>
          )}
        </button>

        {/* Calendar popover */}
        {open && (
          <div
            className={cn(
              "absolute top-full left-0 mt-1 z-50",
              "bg-[var(--color-surface)] border border-[var(--color-border)]",
              "rounded-xl shadow-xl p-3"
            )}
          >
            <RangeCalendarRoot
              value={value}
              onChange={handleRangeChange}
            >
              <RangeCalendarHeader className="flex items-center justify-between mb-2 gap-2">
                <RangeCalendarNavButton
                  slot="previous"
                  className="p-1.5 rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                />
                <RangeCalendarHeading className="text-sm font-semibold text-[var(--color-fg)] flex-1 text-center" />
                <RangeCalendarNavButton
                  slot="next"
                  className="p-1.5 rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                />
              </RangeCalendarHeader>

              <RangeCalendarGrid className="w-full">
                <RangeCalendarGridHeader>
                  {(day) => (
                    <RangeCalendarHeaderCell className="text-[10px] font-semibold text-[var(--color-fg-muted)] uppercase w-9 h-7 text-center">
                      {day}
                    </RangeCalendarHeaderCell>
                  )}
                </RangeCalendarGridHeader>
                <RangeCalendarGridBody>
                  {(date) => (
                    <RangeCalendarCell
                      date={date}
                      className={cn(
                        "w-9 h-9 text-xs flex items-center justify-center cursor-pointer rounded-lg",
                        "text-[var(--color-fg)] hover:bg-[#db0b31]/10 transition-colors",
                        "data-[selected]:bg-[#db0b31] data-[selected]:text-white data-[selected]:font-semibold",
                        "data-[selection-start]:rounded-l-lg data-[selection-end]:rounded-r-lg",
                        "data-[in-range]:bg-[#db0b31]/15 data-[in-range]:rounded-none",
                        "data-[disabled]:opacity-30 data-[disabled]:cursor-not-allowed",
                        "data-[outside-month]:opacity-30"
                      )}
                    >
                      <RangeCalendarCellIndicator />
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
