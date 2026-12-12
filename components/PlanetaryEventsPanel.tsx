'use client';

// Solar System Planetary Alignments, Live Heliocentric 2D Orrery Radar &
// 2026-2030 Astronomical Events / Eclipses Calendar with 1-Click Time Jump!

import { useEffect, useMemo, useState } from 'react';
import { X, Compass, Calendar, Sparkles, Clock, ArrowUpRight, Search } from 'lucide-react';
import { PLANETS, SelectedBody } from '@/lib/solar-system';
import {
  ASTRONOMICAL_EVENTS,
  EventCategory,
  computeSolarAlignments,
} from '@/lib/planetary-events';

function formatLightMin(mins: number): string {
  if (mins <= 0) return '0.0 min';
  if (mins < 60) return `${mins.toFixed(1)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${m}m`;
}

export function PlanetaryEventsPanel({
  simulatedTimeRef,
  onJumpToDateAndBody,
  onClose,
}: {
  simulatedTimeRef: React.MutableRefObject<Date>;
  onJumpToDateAndBody: (date: Date, body: SelectedBody | null) => void;
  onClose: () => void;
}) {
  const [selectedPlanetName, setSelectedPlanetName] = useState<string>('Mars');
  const [eventCat, setEventCat] = useState<'All' | EventCategory>('All');
  const [eventSearch, setEventSearch] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    document.body.classList.add('scene-labels-hidden');
    const id = setInterval(() => setTick((t) => t + 1), 1500);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('scene-labels-hidden');
      clearInterval(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const simDate = useMemo(() => {
    void tick;
    return new Date((simulatedTimeRef.current ?? new Date()).getTime());
  }, [simulatedTimeRef, tick]);

  const metrics = useMemo(() => computeSolarAlignments(simDate), [simDate]);
  const earthM = metrics.find((m) => m.planet.name === 'Earth')!;
  const selectedM = metrics.find((m) => m.planet.name === selectedPlanetName) ?? metrics[3];

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return ASTRONOMICAL_EVENTS.filter((ev) => {
      if (eventCat !== 'All' && ev.category !== eventCat) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.dateLabel.toLowerCase().includes(q) ||
        ev.bodyName.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q)
      );
    });
  }, [eventCat, eventSearch]);

  // Log-scaled SVG orrery coordinates so Mercury through Neptune all fit cleanly
  const cx = 175;
  const cy = 175;
  const maxR = 152;
  const safe = (v: number, fb = 0) => (Number.isFinite(v) ? v : fb);
  const auToR = (au: number) => safe(22 + (Math.log10(Math.max(0.05, au) * 3.0 + 1) / Math.log10(30.1 * 3.0 + 1)) * (maxR - 22), 22);

  const earthR = auToR(earthM.planet.orbitAu);
  const ex = safe(cx + Math.cos(safe(earthM.helioAngleRad)) * earthR, cx + earthR);
  const ey = safe(cy - Math.sin(safe(earthM.helioAngleRad)) * earthR, cy);

  const selR = auToR(selectedM.planet.orbitAu);
  const sx = safe(cx + Math.cos(safe(selectedM.helioAngleRad)) * selR, cx + selR);
  const sy = safe(cy - Math.sin(safe(selectedM.helioAngleRad)) * selR, cy);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#050914]/96 border border-amber-400/25 rounded-2xl shadow-[0_0_90px_-20px_rgba(245,158,11,0.45)] flex flex-col overflow-hidden font-mono"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-amber-500/12 via-transparent to-cyan-500/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white tracking-wider flex items-center gap-2">
                <span>PLANETARY ALIGNMENTS, ORRERY &amp; ECLIPSE CALENDAR</span>
              </div>
              <div className="text-[10px] text-gray-400 truncate">
                Live heliocentric geometry at {simDate.toUTCString().replace('GMT', 'UTC')} · 1-click Time Travel to major events
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Planetary Alignments"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {/* Top Row: Live SVG Orrery + Live Earth-to-Planet Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Live Heliocentric 2D Orrery Radar */}
            <div className="lg:col-span-5 bg-black/55 border border-white/10 rounded-xl p-3 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-[10px] mb-1">
                <span className="text-amber-300 font-bold">HELIOCENTRIC ORRERY (LOG SCALE)</span>
                <span className="text-gray-400">Click any planet</span>
              </div>

              <svg viewBox="0 0 350 350" className="w-full max-w-[310px] h-auto">
                {/* Sun */}
                <circle cx={cx} cy={cy} r={11} fill="#fbbf24" />
                <circle cx={cx} cy={cy} r={18} fill="rgba(251,191,36,0.18)" />

                {/* Orbit Rings */}
                {metrics.map((m) => (
                  <circle
                    key={`orb-${m.planet.name}`}
                    cx={cx}
                    cy={cy}
                    r={auToR(m.planet.orbitAu)}
                    fill="none"
                    stroke={m.planet.name === selectedPlanetName ? m.planet.color : 'rgba(255,255,255,0.10)'}
                    strokeWidth={m.planet.name === selectedPlanetName ? 1.4 : 0.8}
                    strokeDasharray={m.planet.name === 'Earth' ? '3 2' : undefined}
                  />
                ))}

                {/* Earth -> Selected Planet Sightline */}
                {selectedM.planet.name !== 'Earth' && (
                  <line
                    x1={ex}
                    y1={ey}
                    x2={sx}
                    y2={sy}
                    stroke="#38bdf8"
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                    strokeOpacity="0.85"
                  />
                )}

                {/* Planet Dots */}
                {metrics.map((m) => {
                  const r = auToR(m.planet.orbitAu);
                  const px = safe(cx + Math.cos(safe(m.helioAngleRad)) * r, cx + r);
                  const py = safe(cy - Math.sin(safe(m.helioAngleRad)) * r, cy);
                  const isSel = m.planet.name === selectedPlanetName;
                  return (
                    <g
                      key={m.planet.name}
                      onClick={() => setSelectedPlanetName(m.planet.name)}
                      className="cursor-pointer"
                    >
                      {isSel && (
                        <circle cx={px} cy={py} r={10} fill="none" stroke={m.planet.color} strokeWidth="1.2" strokeOpacity="0.8" />
                      )}
                      <circle cx={px} cy={py} r={isSel ? 5.5 : 4.2} fill={m.planet.color} />
                      <text
                        x={px + 7}
                        y={py + 3}
                        fill={isSel ? '#ffffff' : '#94a3b8'}
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {m.planet.name.slice(0, 3).toUpperCase()}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Selected Planet Quick Sightline Summary */}
              {selectedM.planet.name !== 'Earth' && (
                <div className="w-full mt-2 p-2.5 rounded-lg bg-white/[0.04] border border-white/10 text-[10px] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-white font-bold">Earth ↔ {selectedM.planet.name}</div>
                    <div className="text-gray-400">
                      {selectedM.earthDistAu.toFixed(2)} AU · {selectedM.earthDistMillionKm.toFixed(1)}M km · Light: {formatLightMin(selectedM.lightTimeMinutes)}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onJumpToDateAndBody(simDate, { kind: 'planet', planet: selectedM.planet });
                      onClose();
                    }}
                    className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200 font-bold hover:bg-amber-500/35 cursor-pointer shrink-0"
                  >
                    Focus 3D
                  </button>
                </div>
              )}
            </div>

            {/* Live Planetary Distance & Alignment Table */}
            <div className="lg:col-span-7 bg-black/55 border border-white/10 rounded-xl p-3 flex flex-col">
              <div className="text-[10px] font-bold text-cyan-300 mb-2 flex items-center justify-between">
                <span>REAL-TIME PLANETARY EPHEMERIS &amp; ELONGATION</span>
                <span className="text-gray-400">Relative to Earth</span>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-[10px] sm:text-[11px] border-collapse">
                  <thead>
                    <tr className="text-gray-400 border-b border-white/10 text-left">
                      <th className="py-1.5 pr-2">Planet</th>
                      <th className="py-1.5 px-2">Dist (AU)</th>
                      <th className="py-1.5 px-2">Light Time</th>
                      <th className="py-1.5 px-2">Elongation</th>
                      <th className="py-1.5 pl-2 text-right">Configuration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m) => {
                      const isSel = m.planet.name === selectedPlanetName;
                      return (
                        <tr
                          key={m.planet.name}
                          onClick={() => setSelectedPlanetName(m.planet.name)}
                          className={`border-b border-white/5 cursor-pointer transition-colors ${
                            isSel ? 'bg-amber-500/15' : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <td className="py-2 pr-2 font-bold text-white flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.planet.color }} />
                            {m.planet.name}
                          </td>
                          <td className="py-2 px-2 text-cyan-200">
                            {m.planet.name === 'Earth' ? '—' : m.earthDistAu.toFixed(2)}
                          </td>
                          <td className="py-2 px-2 text-amber-200">
                            {m.planet.name === 'Earth' ? '—' : formatLightMin(m.lightTimeMinutes)}
                          </td>
                          <td className="py-2 px-2 text-gray-300">
                            {m.planet.name === 'Earth' ? '—' : `${m.elongationDeg.toFixed(0)}°`}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                              style={{
                                color: m.phaseAccent,
                                borderColor: `${m.phaseAccent}50`,
                                backgroundColor: `${m.phaseAccent}18`,
                              }}
                            >
                              {m.phaseLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Bottom Row: 2026–2035 Major Astronomical Events with 1-Click Time Travel */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Calendar className="w-4 h-4" />
                <span>MAJOR SOLAR SYSTEM EVENTS &amp; ECLIPSES (2026–2035) · {filteredEvents.length} EVENTS</span>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Search eclipses, years, missions..."
                  className="w-full pl-8 pr-3 py-1 rounded-full bg-white/5 border border-white/15 text-[10px] text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              {(['All', 'Eclipse', 'Opposition', 'Flyby / Mission', 'Alignment', 'Meteor Shower', 'Comet / Transit'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setEventCat(cat)}
                  className={`px-2.5 py-1 rounded-full text-[10px] border transition-all cursor-pointer ${
                    eventCat === cat
                      ? 'bg-amber-500/25 border-amber-400/60 text-white font-bold'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredEvents.map((ev) => {
                const targetPlanet = PLANETS.find((p) => p.name === ev.bodyName) ?? null;
                return (
                  <div
                    key={ev.id}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-amber-400/40 transition-all flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                          style={{
                            color: ev.accent,
                            borderColor: `${ev.accent}55`,
                            backgroundColor: `${ev.accent}18`,
                          }}
                        >
                          {ev.category}
                        </span>
                        <span className="text-[10px] text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ev.dateLabel}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-white mt-1.5">{ev.title}</h4>
                      <p className="text-[10px] text-gray-400 leading-relaxed mt-1">{ev.description}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <span className="text-[9px] text-gray-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        Focus: {ev.bodyName}
                      </span>
                      <button
                        onClick={() => {
                          onJumpToDateAndBody(
                            new Date(ev.dateIso),
                            targetPlanet ? { kind: 'planet', planet: targetPlanet } : null
                          );
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                      >
                        <span>Time-Jump in 3D</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
