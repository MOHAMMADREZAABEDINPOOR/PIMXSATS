'use client';

// Deep Solar System Atlas & Live Heliocentric Orrery.
// Three rich tabs exploring the entire Solar System:
// 1. Live Orrery & Closest-Planet-Today Board (real JPL Keplerian positions)
// 2. Ocean Worlds & Major Moons (Europa, Enceladus, Titan, Ganymede, Io, Triton)
// 3. Dwarf Planets & Outer Cosmic Frontiers (Asteroid Belt, Pluto, Kuiper, Eris, Heliopause, Oort)

import { useEffect, useMemo, useState } from 'react';
import { X, Compass, Droplets, Sparkles, Orbit, Globe2 } from 'lucide-react';
import { AU_KM, getPlanetHeliocentric } from '@/lib/astronomy';
import { COSMIC_ZONES, OCEAN_MOONS, PLANET_ENVIRONMENTS } from '@/lib/solar-missions';

type AtlasTab = 'orrery' | 'moons' | 'frontiers';

export function SolarAtlasPanel({
  now,
  onFlyToPlanet,
  onFlyToMoon,
  onClose,
}: {
  now: Date;
  onFlyToPlanet: (planetName: string) => void;
  onFlyToMoon: (planetName: string, moonName: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<AtlasTab>('orrery');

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

  const liveBoard = useMemo(() => {
    const earthPos = getPlanetHeliocentric('Earth', now);
    const items = PLANET_ENVIRONMENTS.map((p) => {
      const pos = getPlanetHeliocentric(p.name, now);
      const distFromEarthAu =
        pos && earthPos
          ? Math.hypot(
              pos.x - earthPos.x,
              pos.y - earthPos.y,
              pos.z - earthPos.z
            )
          : Math.abs(p.orbitAu - 1);
      const ang = pos ? Math.atan2(pos.y, pos.x) : 0;
      return {
        ...p,
        distFromEarthAu,
        distFromEarthMkm: (distFromEarthAu * AU_KM) / 1e6,
        lightMin: (distFromEarthAu * AU_KM) / 299792.458 / 60,
        ang,
      };
    });
    const closest = items
      .filter((x) => x.name !== 'Earth')
      .sort((a, b) => a.distFromEarthAu - b.distFromEarthAu)[0];
    return { items, closest };
  }, [now]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-indigo-400/25 rounded-2xl shadow-[0_0_70px_-20px_rgba(99,102,241,0.45)] flex flex-col overflow-hidden animate-fade-up font-mono">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] uppercase tracking-[0.22em] text-indigo-400 flex items-center gap-1.5">
              <Orbit className="w-3 h-3 shrink-0" /> Complete Solar System Guide
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Deep Solar Atlas: Live Orrery, Ocean Moons &amp; Cosmic Belts
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Solar Atlas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 px-4 pt-3 shrink-0">
          {[
            { id: 'orrery' as const, label: 'Live Orrery & Distances', icon: Globe2 },
            { id: 'moons' as const, label: 'Ocean Worlds & Moons', icon: Droplets },
            { id: 'frontiers' as const, label: 'Dwarf Planets & Belts', icon: Sparkles },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-[10.5px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-500/25 border-indigo-400/60 text-white'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4">
          {tab === 'orrery' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Live Top-Down Polar Orrery */}
              <div className="lg:col-span-5 bg-black/55 border border-white/10 rounded-2xl p-3 flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-[9px] text-gray-400 mb-1">
                  <span>LIVE HELIOCENTRIC ALIGNMENT</span>
                  <span className="text-emerald-300 font-bold">
                    Closest Today: {liveBoard.closest?.name}
                  </span>
                </div>
                <svg viewBox="0 0 320 320" className="w-full max-w-[300px] aspect-square">
                  <circle cx={160} cy={160} r={12} fill="#fbbf24" fillOpacity={0.22} />
                  <circle cx={160} cy={160} r={6.5} fill="#fde047" />
                  {liveBoard.items.map((p) => {
                    const r = 22 + (Math.sqrt(p.orbitAu) / Math.sqrt(31)) * 118;
                    const x = 160 + Math.cos(p.ang) * r;
                    const y = 160 - Math.sin(p.ang) * r;
                    return (
                      <g key={p.name}>
                        <circle
                          cx={160}
                          cy={160}
                          r={r}
                          fill="none"
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth={0.7}
                        />
                        <circle cx={x} cy={y} r={p.name === 'Earth' ? 4.2 : 3.4} fill={p.color} />
                        <text x={x + 5} y={y + 3} fill="#e2e8f0" fontSize={7.5} fontWeight="bold">
                          {p.name.slice(0, 3)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Live Distance & Light-Time Table */}
              <div className="lg:col-span-7 space-y-2">
                {liveBoard.closest && (
                  <div className="bg-emerald-500/10 border border-emerald-400/35 rounded-xl px-3 py-2 text-[10.5px] text-emerald-200">
                    Right now, <b>{liveBoard.closest.name}</b> is the closest planet to Earth at{' '}
                    <b>{liveBoard.closest.distFromEarthAu.toFixed(2)} AU</b> (
                    {liveBoard.closest.distFromEarthMkm.toFixed(1)} million km ·{' '}
                    {liveBoard.closest.lightMin.toFixed(1)} light-minutes).
                  </div>
                )}

                <div className="space-y-1.5">
                  {liveBoard.items.map((p) => (
                    <button
                      key={p.name}
                      onClick={() => {
                        onFlyToPlanet(p.name);
                        onClose();
                      }}
                      className="w-full text-left flex items-center justify-between gap-2 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl px-3 py-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.color, boxShadow: `0 0 8px ${p.color}` }}
                        />
                        <span className="text-xs font-bold text-white">{p.name}</span>
                        <span className="text-[9px] text-gray-500 hidden sm:inline">
                          {p.orbitAu} AU from Sun
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] tabular-nums shrink-0">
                        <span className="text-cyan-300 font-bold">
                          {p.name === 'Earth' ? 'HOME' : `${p.distFromEarthAu.toFixed(2)} AU`}
                        </span>
                        <span className="text-gray-400 hidden sm:inline">
                          {p.name === 'Earth' ? '0 min' : `${p.lightMin.toFixed(1)} lt-m`}
                        </span>
                        <Compass className="w-3.5 h-3.5 text-indigo-300" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'moons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {OCEAN_MOONS.map((m) => (
                <div
                  key={m.name}
                  className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: m.accent, boxShadow: `0 0 8px ${m.accent}` }}
                          />
                          <h4 className="text-sm font-bold text-white">{m.name}</h4>
                          <span className="text-[9.5px] text-gray-400">Moon of {m.planet}</span>
                        </div>
                        <div className="text-[9.5px] text-cyan-300 mt-0.5">{m.oceanStatus}</div>
                      </div>
                      <span className="text-[10px] text-gray-400 shrink-0">r = {m.radiusKm} km</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px]">
                        <span className="text-gray-400">Astrobiology / Habitability Index</span>
                        <span className="text-emerald-300 font-bold">{m.habitabilityPct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${m.habitabilityPct}%`, backgroundColor: m.accent }}
                        />
                      </div>
                    </div>

                    <p className="text-[10px] text-gray-300 leading-relaxed">{m.highlight}</p>
                  </div>

                  <button
                    onClick={() => {
                      onFlyToMoon(m.planet, m.name);
                      onClose();
                    }}
                    className="w-full py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" /> FLY TO {m.name.toUpperCase()} IN 3D
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'frontiers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {COSMIC_ZONES.map((z) => (
                <div
                  key={z.name}
                  className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: z.accent, boxShadow: `0 0 8px ${z.accent}` }}
                      />
                      <h4 className="text-sm font-bold text-white">{z.name}</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[8.5px] font-bold bg-white/10 text-gray-300 shrink-0">
                      {z.kind}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] text-cyan-300">
                    <span>Distance: <b>{z.distanceAu}</b></span>
                    <span>Light-Time: <b>{z.lightTime}</b></span>
                  </div>
                  <p className="text-[10.5px] text-gray-300 leading-relaxed">{z.fact}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
