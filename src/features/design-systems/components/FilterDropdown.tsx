import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { FacetOption } from "../../../types/designSystems";

interface FilterDropdownProps<T extends string> {
  label: string;
  options: readonly FacetOption<T>[];
  selected: readonly T[];
  formatLabel?: (value: T) => string;
  onToggle: (value: T) => void;
}

export function FilterDropdown<T extends string>({
  label,
  options,
  selected,
  formatLabel,
  onToggle,
}: FilterDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="ds-filter-dropdown" ref={containerRef}>
      <button
        type="button"
        className="ds-filter-trigger"
        data-active={selected.length > 0 ? "true" : "false"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{label}</span>
        {selected.length > 0 && (
          <span className="ds-filter-badge">{selected.length}</span>
        )}
        <ChevronDown size={13} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={panelId}
          className="ds-filter-panel"
          role="listbox"
          aria-label={label}
          aria-multiselectable="true"
        >
          {options.map((opt) => {
            const isSelected = selected.includes(opt.value);
            const display = formatLabel ? formatLabel(opt.value) : opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? "true" : "false"}
                className="ds-filter-option"
                onClick={() => onToggle(opt.value)}
              >
                <span className="ds-filter-option-left">
                  <Check
                    size={12}
                    aria-hidden="true"
                    style={{ opacity: isSelected ? 1 : 0 }}
                  />
                  <span className="ds-filter-option-label">{display}</span>
                </span>
                <span className="ds-filter-option-count">{opt.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
