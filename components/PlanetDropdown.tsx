'use client';

// Custom Aerospace Glassmorphic Planet Dropdown
// Replaces native OS <select> menus with a sleek dark-glass dropdown featuring
// planet color orbs, AU orbital badges, active glow, and click-outside/Esc close.

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  color?: string;
  meta?: string;
}

export function PlanetDropdown({
  value,
  options,
  onChange,
  accentClass = 'border-cyan-400/40 text-cyan-200 hover:border-cyan-400/70',
  ariaLabel = 'Select option',
}: {
  value: string;
  options: DropdownOption[];
  onChange: (val: string) => void;
  accentClass?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-block font-mono">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center justify-between gap-2 min-w-[116px] sm:min-w-[132px] bg-[#060b18]/90 backdrop-blur-xl border rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer shadow-lg ${accentClass}`}
      >
        <span className="flex items-center gap-2 truncate">
          {selected?.color && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: selected.color,
                boxShadow: `0 0 8px ${selected.color}`,
              }}
            />
          )}
          <span className="truncate">{selected?.label ?? value}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full mt-1.5 z-[80] min-w-[175px] max-w-[230px] max-h-64 overflow-y-auto custom-scrollbar bg-[#070d1f]/98 backdrop-blur-2xl border border-white/15 rounded-xl p-1 shadow-[0_16px_48px_rgba(0,0,0,0.9)] animate-fade-up"
        >
          {options.map((opt) => {
            const isSel = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSel}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                  isSel
                    ? 'bg-cyan-500/20 text-white font-bold border border-cyan-400/40'
                    : 'text-gray-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.color && (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: opt.color,
                        boxShadow: isSel ? `0 0 8px ${opt.color}` : undefined,
                      }}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {opt.meta && <span className="text-[9px] text-gray-500">{opt.meta}</span>}
                  {isSel && <Check className="w-3 h-3 text-cyan-300" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
