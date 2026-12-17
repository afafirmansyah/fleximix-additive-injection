import { useEffect, useRef } from "react";
import flatpickr from "flatpickr";
import type { Instance } from "flatpickr/dist/types/instance";
/* flatpickr base CSS is loaded via index.css to allow theme overrides */
import { Calendar } from "lucide-react";

interface Props {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
  label?: string;
  placeholder?: string;
}

export default function DateRangePicker({ from, to, onChange, label, placeholder = "Select date range…" }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const fpRef = useRef<Instance | null>(null);

  useEffect(() => {
    if (!inputRef.current) return;
    const instance = flatpickr(inputRef.current, {
      mode: "range",
      dateFormat: "Y-m-d",
      allowInput: false,
      onChange(dates) {
        if (dates.length === 2) {
          const fmt = (d: Date) => d.toISOString().slice(0, 10);
          onChange(fmt(dates[0]), fmt(dates[1]));
        } else if (dates.length === 0) {
          onChange(null, null);
        }
      },
    });
    fpRef.current = Array.isArray(instance) ? instance[0] : instance;
    return () => { fpRef.current?.destroy(); };
  }, []);

  // Sync external clear
  useEffect(() => {
    if (!from && !to && fpRef.current) {
      fpRef.current.clear();
    } else if (from && to && fpRef.current) {
      fpRef.current.setDate([from, to], false);
    }
  }, [from, to]);

  return (
    <div className="space-y-1">
      {label && <label className="block text-xs text-muted-foreground">{label}</label>}
      <div className="relative">
        <Calendar size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          ref={inputRef}
          readOnly
          placeholder={placeholder}
          className="h-8 rounded border border-input bg-background pl-7 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer w-52"
        />
      </div>
    </div>
  );
}
