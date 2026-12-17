import { useState, useRef, useEffect } from "react";
import { Check, ChevronDown, X, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface Props {
  label?: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  maxChips?: number;
}

export default function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = "All",
  maxChips = 2,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase())
  );

  const allSelected = options.length > 0 && selected.length === options.length;
  const someSelected = selected.length > 0 && !allSelected;

  function toggle(value: string) {
    if (selected.includes(value)) {
      onChange(selected.filter(v => v !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  function toggleAll() {
    if (allSelected) {
      onChange([]);
    } else {
      onChange(options.map(o => o.value));
    }
  }

  function removeChip(value: string, e: React.MouseEvent) {
    e.stopPropagation();
    onChange(selected.filter(v => v !== value));
  }

  const selectedLabels = selected.map(v => options.find(o => o.value === v)?.label ?? v);

  return (
    <div className="space-y-1" ref={containerRef}>
      {label && (
        <label className="block text-xs text-muted-foreground">{label}</label>
      )}
      <div className="relative">
        {/* Trigger */}
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className={cn(
            "flex items-center gap-1.5 min-w-[140px] max-w-[260px] h-8 px-2.5 rounded border text-xs",
            "bg-card border-input text-foreground",
            "hover:border-ring focus:outline-none focus:ring-1 focus:ring-ring",
            "transition-colors",
            open && "border-ring ring-1 ring-ring"
          )}
        >
          <span className="flex-1 flex items-center gap-1 overflow-hidden min-w-0">
            {selected.length === 0 ? (
              <span className="text-muted-foreground truncate">{placeholder}</span>
            ) : selected.length <= maxChips ? (
              selectedLabels.map((lbl, i) => (
                <span key={selected[i]}
                  className="inline-flex items-center gap-0.5 bg-[#db0b31]/10 text-[#db0b31] rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0">
                  {lbl}
                  <X size={9} className="cursor-pointer hover:opacity-70"
                    onClick={e => removeChip(selected[i], e)} />
                </span>
              ))
            ) : (
              <>
                <span className="inline-flex items-center gap-0.5 bg-[#db0b31]/10 text-[#db0b31] rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0">
                  {selectedLabels[0]}
                  <X size={9} className="cursor-pointer hover:opacity-70"
                    onClick={e => removeChip(selected[0], e)} />
                </span>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  +{selected.length - 1}
                </span>
              </>
            )}
          </span>
          <ChevronDown size={12} className={cn("shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>

        {/* Dropdown */}
        {open && (
          <div className={cn(
            "absolute top-full left-0 mt-1 z-50 min-w-[200px] max-w-[280px]",
            "bg-card border border-border rounded-lg shadow-lg",
            "overflow-hidden"
          )}>
            {/* Search */}
            <div className="p-2 border-b border-border">
              <div className="relative">
                <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  autoFocus
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search…"
                  className="w-full h-7 pl-6 pr-2 text-xs rounded border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            {/* Select all / Clear */}
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-border">
              <button type="button" onClick={toggleAll}
                className="text-[10px] text-[#db0b31] hover:underline font-medium">
                {allSelected ? "Clear all" : "Select all"}
              </button>
              {someSelected && (
                <button type="button" onClick={() => onChange([])}
                  className="text-[10px] text-muted-foreground hover:text-foreground">
                  Clear ({selected.length})
                </button>
              )}
            </div>

            {/* Options */}
            <div className="max-h-48 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-3 py-3 text-xs text-muted-foreground text-center">No results</p>
              ) : (
                filtered.map(opt => {
                  const checked = selected.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggle(opt.value)}
                      className={cn(
                        "w-full flex items-center gap-2 px-3 py-2 text-xs text-left",
                        "hover:bg-accent hover:text-accent-foreground transition-colors",
                        checked && "bg-[#db0b31]/5"
                      )}
                    >
                      <span className={cn(
                        "w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors",
                        checked
                          ? "bg-[#db0b31] border-[#db0b31]"
                          : "border-input bg-background"
                      )}>
                        {checked && <Check size={9} className="text-white" strokeWidth={3} />}
                      </span>
                      <span className="truncate text-foreground">{opt.label}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
