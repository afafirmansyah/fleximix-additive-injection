import {
  DateRangePickerRoot,
  DateRangePickerTrigger,
  DateRangePickerTriggerIndicator,
  DateRangePickerRangeSeparator,
  DateRangePickerPopover,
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
  DateFieldRoot,
} from "@heroui/react";
import { DateField } from "react-aria-components";
import { parseDate } from "@internationalized/date";
import type { DateValue } from "@internationalized/date";
import { cn } from "@/lib/utils";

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

export default function DateRangePicker({ from, to, onChange, label }: Props) {
  const value: DateRange | null =
    from && to ? { start: parseDate(from), end: parseDate(to) } : null;

  function handleChange(range: DateRange | null) {
    if (!range) {
      onChange(null, null);
    } else {
      onChange(range.start.toString(), range.end.toString());
    }
  }

  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-xs text-[var(--color-fg-muted)]">{label}</label>
      )}
      <DateRangePickerRoot
        value={value}
        onChange={handleChange}
        granularity="day"
      >
        <DateRangePickerTrigger
          className={cn(
            "flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs cursor-pointer",
            "bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-fg)]",
            "hover:border-[#db0b31] focus-within:ring-2 focus-within:ring-[#db0b31]/30",
            "transition-colors min-w-[220px]"
          )}
        >
          <DateFieldRoot>
            <DateField className="text-xs" />
          </DateFieldRoot>
          <DateRangePickerRangeSeparator className="text-[var(--color-fg-muted)] mx-0.5">
            –
          </DateRangePickerRangeSeparator>
          <DateFieldRoot>
            <DateField className="text-xs" />
          </DateFieldRoot>
          <DateRangePickerTriggerIndicator className="ml-auto text-[var(--color-fg-muted)]" />
        </DateRangePickerTrigger>

        <DateRangePickerPopover
          className={cn(
            "z-50 rounded-xl border border-[var(--color-border)] shadow-xl p-3",
            "bg-[var(--color-surface)]"
          )}
        >
          <RangeCalendarRoot>
            <RangeCalendarHeader className="flex items-center justify-between mb-2">
              <RangeCalendarNavButton
                slot="previous"
                className="p-1 rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)]"
              />
              <RangeCalendarHeading className="text-sm font-semibold text-[var(--color-fg)]" />
              <RangeCalendarNavButton
                slot="next"
                className="p-1 rounded-lg hover:bg-[var(--color-bg)] text-[var(--color-fg-muted)]"
              />
            </RangeCalendarHeader>
            <RangeCalendarGrid>
              <RangeCalendarGridHeader>
                {(day) => (
                  <RangeCalendarHeaderCell className="text-[10px] font-semibold text-[var(--color-fg-muted)] uppercase w-9 text-center pb-1">
                    {day}
                  </RangeCalendarHeaderCell>
                )}
              </RangeCalendarGridHeader>
              <RangeCalendarGridBody>
                {(date) => (
                  <RangeCalendarCell
                    date={date}
                    className={cn(
                      "w-9 h-9 text-xs rounded-lg flex items-center justify-center cursor-pointer",
                      "text-[var(--color-fg)] hover:bg-[#db0b31]/10",
                      "data-[selected]:bg-[#db0b31] data-[selected]:text-white",
                      "data-[selection-start]:rounded-l-full data-[selection-end]:rounded-r-full",
                      "data-[in-range]:bg-[#db0b31]/15 data-[in-range]:rounded-none",
                      "data-[disabled]:opacity-30 data-[outside-month]:opacity-30"
                    )}
                  >
                    <RangeCalendarCellIndicator />
                  </RangeCalendarCell>
                )}
              </RangeCalendarGridBody>
            </RangeCalendarGrid>
          </RangeCalendarRoot>
        </DateRangePickerPopover>
      </DateRangePickerRoot>
    </div>
  );
}
