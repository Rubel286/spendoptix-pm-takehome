"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

interface MultiSelectDropdownProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const toggleOption = (opt: string) => {
    if (selected.includes(opt)) {
      onChange(selected.filter((x) => x !== opt));
    } else {
      onChange([...selected, opt]);
    }
  };

  const hasSelection = selected.length > 0;
  const summaryText =
    selected.length === 0
      ? label
      : selected.length <= 2
      ? `${label}: ${selected.join(", ")}`
      : `${label}: ${selected.length} selected`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
          hasSelection
            ? "border-[#D45531] bg-[#FDF1DC] text-[#9A5B0B]"
            : "border-[#EBD5C5] bg-[#FFFDF9] text-[#221814] hover:bg-[#F7EAE0]"
        }`}
      >
        {hasSelection && <Check className="h-3.5 w-3.5 shrink-0 text-[#D45531]" />}
        <span className="max-w-[190px] truncate">{summaryText}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
      </button>

      {open && (
        <div className="absolute left-0 z-30 mt-1.5 max-h-64 w-56 overflow-y-auto rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] p-1.5 shadow-xl">
          <div className="mb-1 flex items-center justify-between px-2 py-1 text-[11px] font-medium text-[#6B5347]">
            <span>Select {label.toLowerCase()} (OR)</span>
            {hasSelection && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="font-semibold text-[#D45531] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          {options.map((opt) => {
            const active = selected.includes(opt);
            return (
              <label
                key={opt}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#221814] hover:bg-[#F7EAE0]"
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleOption(opt)}
                  className="h-3.5 w-3.5 rounded border-[#EBD5C5] text-[#D45531] focus:ring-[#D45531]"
                />
                <span className="truncate">{opt}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
