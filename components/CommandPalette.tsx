'use client';

// Mission Control Command Palette (Cmd+K / Ctrl+K) & Keyboard Shortcuts Guide.
// Instant Spotlight-style launcher across all tracked satellites, planets,
// moons, deep-space probes, and PIMX SATS tools.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, X, Rocket, Globe, Orbit, Satellite, Sparkles,
  Activity, Layers, Radio, Newspaper, Columns2, Telescope,
  Film, Maximize2, Keyboard, Command,
} from 'lucide-react';
import type { SatData } from '@/lib/satellite';
import { PLANETS, SOLAR_SATELLITES, SolarSat, SelectedBody } from '@/lib/solar-system';

export interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  shortcut?: string;
  accent: string;
  icon: typeof Globe;
  run: () => void;
}

interface SearchHit {
  id: string;
  kind: 'action' | 'sat' | 'planet' | 'probe';
  title: string;
  subtitle: string;
  accent: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  satellites,
  actions,
  onSelectSat,
  onSelectBody,
  onSelectProbe,
  onClose,
}: {
  satellites: SatData[];
  actions: PaletteAction[];
  onSelectSat: (sat: SatData) => void;
  onSelectBody: (body: SelectedBody) => void;
  onSelectProbe: (probe: SolarSat) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.classList.add('scene-labels-hidden');
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('scene-labels-hidden');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchHit[] = [];

    // 1. Actions / Tools
    for (const a of actions) {
      if (!q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)) {
        out.push({
          id: `act-${a.id}`,
          kind: 'action',
          title: a.label,
          subtitle: a.hint,
          accent: a.accent,
          shortcut: a.shortcut,
          run: () => {
            a.run();
            onClose();
          },
        });
      }
    }

    // 2. Planets & Moons
    for (const p of PLANETS) {
      if (!q || p.name.toLowerCase().includes(q)) {
        out.push({
          id: `planet-${p.name}`,
          kind: 'planet',
          title: p.name,
          subtitle: `Planet · ${p.orbitAu} AU · ${p.moons.length} moons`,
          accent: p.color,
          run: () => {
            onSelectBody({ kind: 'planet', planet: p });
            onClose();
          },
        });
      }
      if (q) {
        for (const m of p.moons) {
          if (m.name.toLowerCase().includes(q)) {
            out.push({
              id: `moon-${p.name}-${m.name}`,
              kind: 'planet',
              title: m.name,
              subtitle: `Moon of ${p.name}`,
              accent: m.color,
              run: () => {
                onSelectBody({ kind: 'moon', planet: p, moon: m });
                onClose();
              },
            });
          }
        }
      }
    }

    // 3. Deep Space Probes
    for (const pr of SOLAR_SATELLITES) {
      if (!q || pr.name.toLowerCase().includes(q) || pr.planet.toLowerCase().includes(q)) {
        out.push({
          id: `probe-${pr.name}`,
          kind: 'probe',
          title: pr.name,
          subtitle: `Deep Space · ${pr.planet} · ${pr.operator}`,
          accent: pr.color,
          run: () => {
            onSelectProbe(pr);
            onClose();
          },
        });
      }
    }

    // 4. Earth Satellites (only when typing or show top iconic ones)
    if (q.length >= 2) {
      let added = 0;
      for (const s of satellites) {
        if (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.satrec.satnum.includes(q)
        ) {
          out.push({
            id: `sat-${s.satrec.satnum}-${added}`,
            kind: 'sat',
            title: s.name,
            subtitle: `${s.category} · ${s.band} · NORAD #${s.satrec.satnum}`,
            accent: s.color,
            run: () => {
              onSelectSat(s);
              onClose();
            },
          });
          added++;
          if (added >= 18) break;
        }
      }
    }

    return out.slice(0, 28);
  }, [query, actions, satellites, onSelectSat, onSelectBody, onSelectProbe, onClose]);

  const safeIdx = Math.min(activeIdx, Math.max(0, hits.length - 1));

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (hits.length ? (i + 1) % hits.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (hits.length ? (i - 1 + hits.length) % hits.length : 0));
    } else if (e.key === 'Enter' && hits[safeIdx]) {
      e.preventDefault();
      hits[safeIdx].run();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md pointer-events-auto flex items-start justify-center pt-[10vh] px-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#060a15]/95 border border-cyan-400/30 rounded-2xl shadow-[0_0_80px_-20px_rgba(56,189,248,0.55)] overflow-hidden animate-fade-up font-mono"
      >
        {/* Search Input */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search satellites, NORAD ID, planets, probes, or tools…"
            className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-gray-400 border border-white/10">
            ESC
          </kbd>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Command Palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[56dvh] overflow-y-auto custom-scrollbar p-2 space-y-1">
          {hits.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500">
              No matching satellites, celestial bodies, or commands found.
            </div>
          ) : (
            hits.map((h, idx) => {
              const active = idx === safeIdx;
              return (
                <button
                  key={h.id}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={h.run}
                  className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 border border-cyan-400/40 text-white'
                      : 'border border-transparent text-gray-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: h.accent, boxShadow: `0 0 8px ${h.accent}` }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{h.title}</div>
                      <div className="text-[9.5px] text-gray-400 truncate">{h.subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {h.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-[9px] text-cyan-200">
                        {h.shortcut}
                      </kbd>
                    )}
                    <span className="text-[8.5px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/5 text-gray-400">
                      {h.kind}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-white/10 bg-black/40 text-[9px] text-gray-500">
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3 text-cyan-400" /> ↑↓ Navigate · Enter Select
          </span>
          <span>PIMX SATS Mission Control</span>
        </div>
      </div>
    </div>
  );
}

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    document.body.classList.add('scene-labels-hidden');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('scene-labels-hidden');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const shortcuts = [
    { key: '⌘K / Ctrl+K', desc: 'Open Mission Control Command Palette' },
    { key: 'I', desc: 'Quick-lock camera onto the ISS' },
    { key: 'R', desc: 'Reset camera to Overview pose' },
    { key: 'S', desc: 'Open Crewed Space Stations Hub (ISS, Tiangong, Gateway)' },
    { key: 'D', desc: 'Open Global Ground Stations & NASA DSN Radar' },
    { key: 'A', desc: 'Open Planetary Alignments, Orrery & Eclipse Calendar' },
    { key: 'N', desc: 'Open Asteroids, Comets & Dwarf Planets Observatory' },
    { key: 'L', desc: 'Open Orbital Mechanics Lab (Hohmann Transfer)' },
    { key: 'F', desc: 'Open Constellation & Mega-Fleet Explorer' },
    { key: 'O', desc: 'Open Space Ops & NASA DSN Telemetry Hub' },
    { key: 'K', desc: 'Toggle Planetarium Kiosk Mode' },
    { key: '?', desc: 'Toggle this Keyboard Shortcuts guide' },
    { key: 'Esc', desc: 'Close active panel or exit Kiosk / Wall Map' },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md pointer-events-auto flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#060a15]/95 border border-white/15 rounded-2xl p-4 shadow-2xl animate-fade-up font-mono space-y-3"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Keyboard className="w-4 h-4 text-cyan-400" /> Keyboard Shortcuts
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-1.5">
          {shortcuts.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-white/5 last:border-0 text-[11px]"
            >
              <span className="text-gray-300">{s.desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-cyan-300 font-bold text-[10px] shrink-0">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Re-export icons used by UIOverlay when building actions
export {
  Rocket, Globe, Orbit, Satellite, Sparkles, Activity, Layers, Radio,
  Newspaper, Columns2, Telescope, Film, Maximize2,
};
