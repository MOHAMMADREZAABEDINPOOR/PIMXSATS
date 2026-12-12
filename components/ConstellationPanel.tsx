'use client';

// Constellation & Mega-Fleet Explorer.
// Groups the live TLE catalog into iconic orbital constellations, renders a
// real Altitude-vs-Inclination orbital scatter plot of Earth's shells, and
// lets users filter the 3D globe or lock onto a flagship spacecraft in 1 click.

import { useEffect, useMemo, useState } from 'react';
import { X, Layers, Filter, Crosshair, Globe2, Sparkles } from 'lucide-react';
import type { SatData } from '@/lib/satellite';

const MU = 398600.4418;
const R_EARTH = 6371;

interface SatOrbitSummary {
  sat: SatData;
  altKm: number;
  incDeg: number;
}

interface FleetGroup {
  category: string;
  color: string;
  count: number;
  avgAltKm: number;
  avgIncDeg: number;
  operator: string;
  purpose: string;
  flagship: SatData;
}

function approxOrbit(sat: SatData): { altKm: number; incDeg: number } {
  const n = sat.satrec.no;
  const periodSec = n > 0 ? ((2 * Math.PI) / n) * 60 : 5400;
  const a = Math.cbrt(MU * Math.pow(periodSec / (2 * Math.PI), 2));
  const altKm = Math.max(120, Math.min(45000, a - R_EARTH));
  const inclo = (sat.satrec as unknown as { inclo?: number }).inclo ?? 0;
  const incDeg = (inclo * 180) / Math.PI;
  return { altKm, incDeg };
}

export function ConstellationPanel({
  satellites,
  onFilterCategory,
  onTrackSat,
  onClose,
}: {
  satellites: SatData[];
  onFilterCategory: (category: string) => void;
  onTrackSat: (sat: SatData) => void;
  onClose: () => void;
}) {
  const [highlightCat, setHighlightCat] = useState<string | null>(null);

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

  const { groups, scatterPts } = useMemo(() => {
    const byCat = new Map<string, SatOrbitSummary[]>();
    const allPts: SatOrbitSummary[] = [];

    for (const sat of satellites) {
      const { altKm, incDeg } = approxOrbit(sat);
      const item: SatOrbitSummary = { sat, altKm, incDeg };
      allPts.push(item);
      const list = byCat.get(sat.category);
      if (list) list.push(item);
      else byCat.set(sat.category, [item]);
    }

    const fleetGroups: FleetGroup[] = [];
    for (const [category, items] of byCat.entries()) {
      const avgAltKm = items.reduce((s, x) => s + x.altKm, 0) / items.length;
      const avgIncDeg = items.reduce((s, x) => s + x.incDeg, 0) / items.length;
      // Pick recognizable flagship (prefer ISS for Space Station, else first)
      const flagship =
        items.find((x) => x.sat.name.toUpperCase().includes('ISS'))?.sat ?? items[0].sat;
      fleetGroups.push({
        category,
        color: flagship.color,
        count: items.length,
        avgAltKm,
        avgIncDeg,
        operator: flagship.operator,
        purpose: flagship.purpose,
        flagship,
      });
    }
    fleetGroups.sort((a, b) => b.count - a.count);

    // Downsample scatter points deterministically to ~650 points for silky SVG rendering
    const stride = Math.max(1, Math.floor(allPts.length / 650));
    const sampled = allPts.filter((_, idx) => idx % stride === 0);
    return { groups: fleetGroups, scatterPts: sampled };
  }, [satellites]);

  // Map altitude (log scale 150..42000 km) & inclination (0..115 deg) into SVG 520x190
  const mapX = (incDeg: number) => 42 + (Math.min(115, Math.max(0, incDeg)) / 115) * 462;
  const mapY = (altKm: number) => {
    const logMin = Math.log10(150);
    const logMax = Math.log10(42000);
    const t = (Math.log10(Math.max(150, Math.min(42000, altKm))) - logMin) / (logMax - logMin);
    return 164 - t * 144;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-violet-400/20 rounded-2xl shadow-[0_0_70px_-20px_rgba(139,92,246,0.45)] flex flex-col overflow-hidden animate-fade-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-violet-400 flex items-center gap-1.5">
              <Layers className="w-3 h-3 shrink-0" /> Orbital Fleet Intelligence
            </div>
            <h2 className="text-base sm:text-lg font-bold font-mono text-white truncate">
              Constellation &amp; Mega-Fleet Explorer
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Constellation Explorer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-4">
          {/* Altitude vs. Inclination Live Scatter Plot */}
          <div className="bg-black/50 border border-white/10 rounded-2xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono">
              <span className="text-gray-300 font-bold flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5 text-cyan-400" />
                ALTITUDE (LOG KM) vs. ORBITAL INCLINATION (°) — {satellites.length.toLocaleString()} OBJECTS
              </span>
              {highlightCat && (
                <button
                  onClick={() => setHighlightCat(null)}
                  className="text-cyan-300 hover:text-white underline cursor-pointer"
                >
                  Showing {highlightCat} · Reset highlight
                </button>
              )}
            </div>

            <svg viewBox="0 0 520 190" className="w-full h-44 sm:h-52">
              {/* Grid lines */}
              {[200, 550, 2000, 20200, 35786].map((alt) => {
                const y = mapY(alt);
                return (
                  <g key={alt}>
                    <line x1={42} y1={y} x2={504} y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="2 3" />
                    <text x={37} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize={7.5} fontFamily="monospace">
                      {alt >= 1000 ? `${(alt / 1000).toFixed(alt === 35786 ? 1 : 0)}k` : alt}
                    </text>
                  </g>
                );
              })}

              {/* Inclination markers */}
              {[0, 28.5, 53, 65, 98].map((inc) => {
                const x = mapX(inc);
                return (
                  <g key={inc}>
                    <line x1={x} y1={16} x2={x} y2={164} stroke="rgba(255,255,255,0.06)" strokeDasharray="2 4" />
                    <text x={x} y={178} textAnchor="middle" fill="#94a3b8" fontSize={7.5} fontFamily="monospace">
                      {inc}°
                    </text>
                  </g>
                );
              })}

              {/* Notable shell callouts */}
              <text x={mapX(53)} y={mapY(550) - 5} textAnchor="middle" fill="#22d3ee" fontSize={7} fontFamily="monospace" opacity={0.85}>
                Starlink 53°
              </text>
              <text x={mapX(98)} y={mapY(650) - 5} textAnchor="middle" fill="#a78bfa" fontSize={7} fontFamily="monospace" opacity={0.85}>
                Sun-Sync 98°
              </text>
              <text x={mapX(4)} y={mapY(35786) - 4} textAnchor="start" fill="#fbbf24" fontSize={7} fontFamily="monospace" opacity={0.85}>
                GEO Belt (35,786 km)
              </text>

              {/* Scatter dots */}
              {scatterPts.map((pt, idx) => {
                const dimmed = highlightCat !== null && pt.sat.category !== highlightCat;
                return (
                  <circle
                    key={idx}
                    cx={mapX(pt.incDeg)}
                    cy={mapY(pt.altKm)}
                    r={dimmed ? 1.1 : highlightCat === pt.sat.category ? 2.4 : 1.7}
                    fill={pt.sat.color}
                    fillOpacity={dimmed ? 0.12 : 0.85}
                  />
                );
              })}
            </svg>
          </div>

          {/* Fleet Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {groups.map((g) => {
              const share = satellites.length > 0 ? (g.count / satellites.length) * 100 : 0;
              const isHighlighted = highlightCat === g.category;
              return (
                <div
                  key={g.category}
                  onMouseEnter={() => setHighlightCat(g.category)}
                  onMouseLeave={() => setHighlightCat(null)}
                  className={`rounded-xl border p-3 transition-all flex flex-col justify-between gap-2.5 font-mono ${
                    isHighlighted
                      ? 'bg-white/[0.08] border-cyan-400/50 shadow-[0_0_25px_-10px_rgba(56,189,248,0.6)]'
                      : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: g.color, boxShadow: `0 0 8px ${g.color}` }}
                        />
                        <span className="text-xs font-bold text-white truncate">{g.category}</span>
                      </span>
                      <span className="text-xs font-bold text-cyan-300 tabular-nums shrink-0">
                        {g.count.toLocaleString()}
                      </span>
                    </div>

                    <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(3, Math.min(100, share))}%`,
                          backgroundColor: g.color,
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[9.5px] text-gray-400 pt-0.5">
                      <div>
                        AVG ALT <b className="text-gray-200 tabular-nums">{Math.round(g.avgAltKm).toLocaleString()} km</b>
                      </div>
                      <div>
                        AVG INC <b className="text-gray-200 tabular-nums">{g.avgIncDeg.toFixed(1)}°</b>
                      </div>
                    </div>
                    <div className="text-[9px] text-gray-500 truncate">{g.operator} · {g.purpose}</div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 border-t border-white/5">
                    <button
                      onClick={() => {
                        onFilterCategory(g.category);
                        onClose();
                      }}
                      className="flex-1 py-1.5 px-2 rounded-lg text-[9.5px] font-bold bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-gray-200 hover:text-cyan-200 flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Filter className="w-3 h-3" /> ISOLATE ON GLOBE
                    </button>
                    <button
                      onClick={() => {
                        onTrackSat(g.flagship);
                        onClose();
                      }}
                      title={`Track ${g.flagship.name}`}
                      className="py-1.5 px-2.5 rounded-lg text-[9.5px] font-bold bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Crosshair className="w-3 h-3" />
                      <Sparkles className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
