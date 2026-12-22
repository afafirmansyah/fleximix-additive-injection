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

function fmt(d: string | null): string {
  if (!d) return "";
  // YYYY-MM-DD → DD/MM/YYYY for display
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

export default function DateRangePicker({
  from, to, onChange, label, placeholder = "Select date range…",
}: Props) {
  const [open, setOpen] = useState(false);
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

  const display = from && to ? `${fmt(from)} – ${fmt(to)}` : "";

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
            <RangeCalendarRoot value={value} onChange={handleRangeChange}>
              {/* Header */}
              <RangeCalendarHeader className="flex items-center justify-between mb-3 gap-2">
                <RangeCalendarNavButton
                  slot="previous"
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors text-sm font-bold"
                >
                  ‹
                </RangeCalendarNavButton>
                <RangeCalendarHeading className="text-sm font-semibold text-[var(--color-fg)] flex-1 text-center" />
                <RangeCalendarNavButton
                  slot="next"
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors text-sm font-bold"
                >
                  ›
                </RangeCalendarNavButton>
              </RangeCalendarHeader>

              {/* Grid */}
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
                    <RangeCalendarCell date={date}>
                      {({ formattedDate, isDisabled, isSelectionStart, isSelectionEnd }) => (
                        <span className={cn(
                          "w-9 h-9 text-xs flex items-center justify-center cursor-pointer transition-colors select-none",
                          !isSelectionStart && !isSelectionEnd && "rounded-lg hover:bg-[#db0b31]/10 text-[var(--color-fg)]",
                          isSelectionStart && "bg-[#db0b31] text-white font-semibold rounded-l-lg rounded-r-none",
                          isSelectionEnd && "bg-[#db0b31] text-white font-semibold rounded-r-lg rounded-l-none",
                          isSelectionStart && isSelectionEnd && "rounded-lg",
                          isDisabled && "opacity-25 cursor-not-allowed pointer-events-none",
                        )}>
                          {formattedDate}
                        </span>
                      )}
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
