'use client';

// Interplanetary Mission & Launch Window Planner for the Solar System.
// Computes real heliocentric Hohmann transfers between any two planets,
// plots a live animated transfer ellipse using real JPL ephemeris positions,
// and compares travel times across iconic spacecraft speeds.

import { useEffect, useMemo, useState } from 'react';
import { X, Rocket, Clock, Flame, Radio, ArrowRight, RotateCcw, Gauge } from 'lucide-react';
import {
  computeInterplanetaryTransfer,
  PLANET_ENVIRONMENTS,
} from '@/lib/solar-missions';
import { getPlanetHeliocentric } from '@/lib/astronomy';
import { PlanetDropdown } from './PlanetDropdown';

const SPEED_BENCHMARKS = [
  { name: 'Starship / Chemical', kmS: 14, accent: '#38bdf8' },
  { name: 'Voyager 1 (17 km/s)', kmS: 17, accent: '#fbbf24' },
  { name: 'Parker Solar Probe (192 km/s)', kmS: 192, accent: '#f97316' },
  { name: '1% Speed of Light', kmS: 2997.9, accent: '#c084fc' },
  { name: 'Speed of Light (Radio)', kmS: 299792.458, accent: '#34d399' },
];

function formatTravelDays(days: number): string {
  if (days < 1 / 24) return `${(days * 1440).toFixed(1)} min`;
  if (days < 2) return `${(days * 24).toFixed(1)} hr`;
  if (days < 500) return `${days.toFixed(0)} days`;
  return `${(days / 365.25).toFixed(2)} years`;
}

function formatLightDelay(sec: number): string {
  if (sec < 60) return `${sec.toFixed(1)} s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${Math.floor(sec % 60)}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function SolarMissionPlanner({
  now,
  onFlyToPlanet,
  onClose,
}: {
  now: Date;
  onFlyToPlanet: (planetName: string) => void;
  onClose: () => void;
}) {
  const [fromName, setFromName] = useState('Earth');
  const [toName, setToName] = useState('Mars');
  const [phase, setPhase] = useState(0);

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

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      setPhase((p) => (p + dt * 0.22) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const transfer = useMemo(
    () => computeInterplanetaryTransfer(fromName, toName, now),
    [fromName, toName, now]
  );

  // Heliocentric SVG geometry (compressed sqrt AU scale so Mercury -> Neptune all fit)
  const geom = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const maxR = 138;
    const mapR = (au: number) => 22 + (Math.sqrt(au) / Math.sqrt(31)) * (maxR - 22);

    const r1 = mapR(transfer.from.orbitAu);
    const r2 = mapR(transfer.to.orbitAu);
    const isOutward = r2 >= r1;
    const rIn = Math.min(r1, r2);
    const rOut = Math.max(r1, r2);
    const a = (rIn + rOut) / 2;
    const c = (rOut - rIn) / 2;
    const b = Math.sqrt(Math.max(1, a * a - c * c));
    const ellCx = isOutward ? cx + c : cx - c;

    const theta = isOutward ? Math.PI - phase * Math.PI : phase * Math.PI;
    const craftX = ellCx + a * Math.cos(theta);
    const craftY = cy - b * Math.sin(theta);

    // Real current planet positions
    const livePlanets = PLANET_ENVIRONMENTS.map((p) => {
      const pos = getPlanetHeliocentric(p.name, now);
      const ang = pos ? Math.atan2(pos.y, pos.x) : 0;
      const r = mapR(p.orbitAu);
      return {
        ...p,
        r,
        x: cx + Math.cos(ang) * r,
        y: cy - Math.sin(ang) * r,
      };
    });

    return { cx, cy, r1, r2, a, b, ellCx, craftX, craftY, livePlanets };
  }, [transfer, now, phase]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-amber-400/25 rounded-2xl shadow-[0_0_70px_-20px_rgba(245,158,11,0.45)] flex flex-col overflow-hidden animate-fade-up font-mono">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] uppercase tracking-[0.22em] text-amber-400 flex items-center gap-1.5">
              <Rocket className="w-3 h-3 shrink-0" /> Deep-Space Astrodynamics
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Interplanetary Mission &amp; Launch Window Planner
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Mission Planner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-4">
          {/* Departure / Destination selectors */}
          <div className="flex flex-wrap items-center gap-2 bg-white/[0.03] border border-white/10 rounded-xl p-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9px] text-gray-500 uppercase">Origin:</span>
              <PlanetDropdown
                value={fromName}
                onChange={setFromName}
                ariaLabel="Origin planet"
                accentClass="border-cyan-400/40 text-cyan-200 hover:border-cyan-400/75"
                options={PLANET_ENVIRONMENTS.map((p) => ({
                  value: p.name,
                  label: p.name,
                  color: p.color,
                  meta: `${p.orbitAu} AU`,
                }))}
              />
            </div>

            <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9px] text-gray-500 uppercase">Target:</span>
              <PlanetDropdown
                value={toName}
                onChange={setToName}
                ariaLabel="Target planet"
                accentClass="border-emerald-400/40 text-emerald-200 hover:border-emerald-400/75"
                options={PLANET_ENVIRONMENTS.map((p) => ({
                  value: p.name,
                  label: p.name,
                  color: p.color,
                  meta: `${p.orbitAu} AU`,
                }))}
              />
            </div>

            <button
              onClick={() => {
                setFromName(toName);
                setToName(fromName);
              }}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-gray-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reverse
            </button>

            <button
              onClick={() => {
                onFlyToPlanet(toName);
                onClose();
              }}
              className="ml-auto px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[10px] font-bold cursor-pointer"
            >
              FLY TO {toName.toUpperCase()} IN 3D →
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Animated Heliocentric Transfer Orbit */}
            <div className="lg:col-span-5 bg-black/55 border border-white/10 rounded-2xl p-3 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-[9px] text-gray-400 mb-1">
                <span>HELIOCENTRIC TRANSFER (LIVE POSITIONS)</span>
                <span className="text-amber-300 font-bold">
                  {transfer.from.name} → {transfer.to.name}
                </span>
              </div>
              <svg viewBox="0 0 320 320" className="w-full max-w-[300px] aspect-square">
                {/* Faint orbits of all planets */}
                {geom.livePlanets.map((p) => (
                  <circle
                    key={`orb-${p.name}`}
                    cx={geom.cx}
                    cy={geom.cy}
                    r={p.r}
                    fill="none"
                    stroke={
                      p.name === fromName
                        ? '#38bdf8'
                        : p.name === toName
                          ? '#34d399'
                          : 'rgba(255,255,255,0.08)'
                    }
                    strokeWidth={p.name === fromName || p.name === toName ? 1.4 : 0.6}
                  />
                ))}

                {/* Hohmann Transfer Ellipse */}
                {fromName !== toName && (
                  <ellipse
                    cx={geom.ellCx}
                    cy={geom.cy}
                    rx={geom.a}
                    ry={geom.b}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Sun */}
                <circle cx={geom.cx} cy={geom.cy} r={14} fill="#fbbf24" fillOpacity={0.18} />
                <circle cx={geom.cx} cy={geom.cy} r={7.5} fill="#fde047" stroke="#f59e0b" strokeWidth={1.2} />

                {/* Live Planet Dots */}
                {geom.livePlanets.map((p) => {
                  const highlight = p.name === fromName || p.name === toName;
                  return (
                    <g key={`dot-${p.name}`}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={highlight ? 4.2 : 2.3}
                        fill={p.color}
                        stroke={highlight ? '#ffffff' : 'none'}
                        strokeWidth={0.9}
                      />
                      {highlight && (
                        <text
                          x={p.x + 6}
                          y={p.y + 3}
                          fill="#ffffff"
                          fontSize={8}
                          fontWeight="bold"
                        >
                          {p.name}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Animated Spacecraft */}
                {fromName !== toName && (
                  <g transform={`translate(${geom.craftX} ${geom.craftY})`}>
                    <circle r={6.5} fill="#f59e0b" fillOpacity={0.25} />
                    <circle r={2.8} fill="#ffffff" stroke="#f59e0b" strokeWidth={1.3} />
                  </g>
                )}
              </svg>
            </div>

            {/* Right: Mission Telemetry & Speed Comparison */}
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-2.5">
                  <div className="text-[8.5px] text-amber-300 uppercase flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Hohmann Flight
                  </div>
                  <div className="text-base font-bold text-white tabular-nums mt-0.5">
                    {formatTravelDays(transfer.transferDays)}
                  </div>
                  <div className="text-[8.5px] text-gray-400">Minimum-energy</div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[8.5px] text-gray-400 uppercase flex items-center gap-1">
                    <Flame className="w-3 h-3 text-orange-400" /> Total Heliocentric Δv
                  </div>
                  <div className="text-base font-bold text-orange-300 tabular-nums mt-0.5">
                    {transfer.totalDvKmS.toFixed(2)} km/s
                  </div>
                  <div className="text-[8.5px] text-gray-500">
                    {transfer.dvDepartKmS.toFixed(1)} + {transfer.dvArriveKmS.toFixed(1)} km/s
                  </div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[8.5px] text-gray-400 uppercase">Live Distance Now</div>
                  <div className="text-base font-bold text-cyan-200 tabular-nums mt-0.5">
                    {transfer.currentDistAu.toFixed(2)} AU
                  </div>
                  <div className="text-[8.5px] text-gray-500 tabular-nums">
                    {(transfer.currentDistKm / 1e6).toFixed(1)}M km
                  </div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[8.5px] text-gray-400 uppercase flex items-center gap-1">
                    <Radio className="w-3 h-3 text-emerald-400" /> Radio Delay Now
                  </div>
                  <div className="text-base font-bold text-emerald-300 tabular-nums mt-0.5">
                    {formatLightDelay(transfer.lightTimeSec)}
                  </div>
                  <div className="text-[8.5px] text-gray-500">
                    Window: {transfer.synodicDays > 0 ? `every ${Math.round(transfer.synodicDays)}d` : '—'}
                  </div>
                </div>
              </div>

              {/* Speed Comparison Table */}
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 space-y-2">
                <div className="text-[9.5px] text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-cyan-400" /> Straight-Line Travel Time at Today&apos;s Distance ({transfer.currentDistAu.toFixed(2)} AU)
                </div>
                <div className="space-y-1.5">
                  {SPEED_BENCHMARKS.map((sp) => {
                    const days = transfer.currentDistKm / sp.kmS / 86400;
                    return (
                      <div
                        key={sp.name}
                        className="flex items-center justify-between gap-2 bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5 text-[10.5px]"
                      >
                        <span className="flex items-center gap-2 text-gray-200 truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: sp.accent }}
                          />
                          {sp.name}
                        </span>
                        <span className="font-bold text-white tabular-nums shrink-0">
                          {formatTravelDays(days)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
