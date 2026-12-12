'use client';

// Orbital Mechanics Lab & Hohmann Transfer Calculator.
// Interactive astrodynamics playground: adjust initial and target altitudes,
// watch a live animated spacecraft execute the elliptical Hohmann transfer,
// compare rocket engines via the Tsiolkovsky equation, and inspect orbital
// decay lifetimes — all computed with exact Earth gravitational constants.

import { useEffect, useMemo, useState } from 'react';
import {
  X, Flame, Orbit, Gauge, Clock, Sparkles, ArrowRight, RotateCcw,
} from 'lucide-react';
import {
  computeHohmannTransfer,
  formatDuration,
  ORBIT_PRESETS,
  R_EARTH_KM,
  ROCKET_ENGINES,
} from '@/lib/orbital-lab';

function clampAlt(v: number): number {
  return Math.max(80, Math.min(42000, Math.round(v)));
}

export function OrbitalLabPanel({
  selectedSatName,
  selectedSatAltKm,
  onClose,
}: {
  selectedSatName?: string | null;
  selectedSatAltKm?: number | null;
  onClose: () => void;
}) {
  const [startAlt, setStartAlt] = useState<number>(
    selectedSatAltKm && isFinite(selectedSatAltKm) ? clampAlt(selectedSatAltKm) : 420
  );
  const [targetAlt, setTargetAlt] = useState<number>(35786);
  const [engineId, setEngineId] = useState<string>('raptor');
  const [phase, setPhase] = useState<number>(0);

  // Hide 3D labels while modal is open & support Escape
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

  // Smooth spacecraft animation along the Hohmann transfer ellipse
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      setPhase((p) => (p + dt * 0.24) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const engine = useMemo(
    () => ROCKET_ENGINES.find((e) => e.id === engineId) ?? ROCKET_ENGINES[0],
    [engineId]
  );

  const res = useMemo(
    () => computeHohmannTransfer(startAlt, targetAlt, engine.ispSec),
    [startAlt, targetAlt, engine.ispSec]
  );

  // Visual radii in SVG space (compressed sqrt scale so both LEO and GEO remain legible)
  const svgGeom = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const earthR = 24;
    const maxR = 138;
    const mapRadius = (rKm: number) => {
      const ratio = Math.max(0, (rKm - R_EARTH_KM) / 42000);
      return earthR + 10 + Math.pow(ratio, 0.42) * (maxR - earthR - 10);
    };
    const r1 = mapRadius(res.r1Km);
    const r2 = mapRadius(res.r2Km);

    const isRaising = r2 >= r1;
    const rInner = Math.min(r1, r2);
    const rOuter = Math.max(r1, r2);
    const a = (rInner + rOuter) / 2;
    const c = (rOuter - rInner) / 2;
    const b = Math.sqrt(Math.max(1, a * a - c * c));

    // Transfer ellipse center shifted so periapsis touches left (or right)
    const ellCx = isRaising ? cx + c : cx - c;
    // Half-ellipse angle from 0 -> PI (upper arc)
    const theta = isRaising ? Math.PI - phase * Math.PI : phase * Math.PI;
    const craftX = ellCx + a * Math.cos(theta);
    const craftY = cy - b * Math.sin(theta);

    const burn1X = isRaising ? cx - r1 : cx + r1;
    const burn2X = isRaising ? cx + r2 : cx - r2;

    return { cx, cy, earthR, r1, r2, a, b, ellCx, craftX, craftY, burn1X, burn2X, isRaising };
  }, [res.r1Km, res.r2Km, phase]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-cyan-400/20 rounded-2xl shadow-[0_0_70px_-20px_rgba(56,189,248,0.45)] flex flex-col overflow-hidden animate-fade-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-cyan-400 flex items-center gap-1.5">
              <Orbit className="w-3 h-3 shrink-0" /> Astrodynamics Sandbox
            </div>
            <h2 className="text-base sm:text-lg font-bold font-mono text-white truncate">
              Orbital Mechanics Lab &amp; Hohmann Transfer
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Orbital Lab"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-4">
          {/* Quick mission presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest mr-1">
              Presets:
            </span>
            {ORBIT_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setStartAlt(p.startAltKm);
                  setTargetAlt(p.targetAltKm);
                }}
                title={p.desc}
                className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-white/[0.04] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-gray-200 hover:text-cyan-200 chip-btn cursor-pointer"
              >
                {p.label}
              </button>
            ))}
            {selectedSatName && selectedSatAltKm && isFinite(selectedSatAltKm) && (
              <button
                onClick={() => setStartAlt(clampAlt(selectedSatAltKm))}
                className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-blue-500/20 border border-blue-400/40 text-blue-200 hover:bg-blue-500/30 chip-btn cursor-pointer flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Use {selectedSatName} ({Math.round(selectedSatAltKm)} km)
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Animated Orbital Diagram */}
            <div className="lg:col-span-5 bg-black/50 border border-white/10 rounded-2xl p-3 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-[9px] font-mono text-gray-400 mb-1">
                <span>TRANSFER GEOMETRY (NON-LINEAR SCALE)</span>
                <span className="text-cyan-300 font-bold">
                  e = {res.eccentricity.toFixed(3)}
                </span>
              </div>

              <svg viewBox="0 0 320 320" className="w-full max-w-[300px] aspect-square">
                <defs>
                  <radialGradient id="labEarthGrad" cx="35%" cy="35%" r="70%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="55%" stopColor="#1d4ed8" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </radialGradient>
                  <radialGradient id="labGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Subtle radar crosshairs */}
                <line x1={160} y1={12} x2={160} y2={308} stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
                <line x1={12} y1={160} x2={308} y2={160} stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />

                {/* Initial orbit */}
                <circle
                  cx={svgGeom.cx}
                  cy={svgGeom.cy}
                  r={svgGeom.r1}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={1.3}
                  strokeOpacity={0.75}
                />

                {/* Target orbit */}
                <circle
                  cx={svgGeom.cx}
                  cy={svgGeom.cy}
                  r={svgGeom.r2}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth={1.3}
                  strokeOpacity={0.8}
                />

                {/* Hohmann Transfer Ellipse */}
                <ellipse
                  cx={svgGeom.ellCx}
                  cy={svgGeom.cy}
                  rx={svgGeom.a}
                  ry={svgGeom.b}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  strokeOpacity={0.9}
                />

                {/* Earth + atmosphere */}
                <circle cx={svgGeom.cx} cy={svgGeom.cy} r={svgGeom.earthR + 10} fill="url(#labGlow)" />
                <circle cx={svgGeom.cx} cy={svgGeom.cy} r={svgGeom.earthR} fill="url(#labEarthGrad)" stroke="#60a5fa" strokeWidth={0.8} />
                <text x={svgGeom.cx} y={svgGeom.cy + 3} textAnchor="middle" fill="#e0f2fe" fontSize={8} fontFamily="monospace" fontWeight="bold">
                  EARTH
                </text>

                {/* Burn 1 & Burn 2 markers */}
                <g>
                  <circle cx={svgGeom.burn1X} cy={svgGeom.cy} r={4} fill="#f59e0b" fillOpacity={0.25} stroke="#fbbf24" strokeWidth={1.2} />
                  <text x={svgGeom.burn1X} y={svgGeom.cy + 14} textAnchor="middle" fill="#fbbf24" fontSize={8} fontFamily="monospace" fontWeight="bold">
                    Δv₁
                  </text>
                  <circle cx={svgGeom.burn2X} cy={svgGeom.cy} r={4} fill="#34d399" fillOpacity={0.25} stroke="#34d399" strokeWidth={1.2} />
                  <text x={svgGeom.burn2X} y={svgGeom.cy + 14} textAnchor="middle" fill="#34d399" fontSize={8} fontFamily="monospace" fontWeight="bold">
                    Δv₂
                  </text>
                </g>

                {/* Live animated spacecraft */}
                <g transform={`translate(${svgGeom.craftX} ${svgGeom.craftY})`}>
                  <circle r={7} fill="#fbbf24" fillOpacity={0.22} />
                  <circle r={3.2} fill="#ffffff" stroke="#f59e0b" strokeWidth={1.4} />
                </g>
              </svg>

              <div className="w-full flex items-center justify-center gap-4 text-[9px] font-mono text-gray-400 pt-1 border-t border-white/5">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" /> Initial ({startAlt.toLocaleString()} km)
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Transfer
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Target ({targetAlt.toLocaleString()} km)
                </span>
              </div>
            </div>

            {/* Right: Interactive Sliders & Physics Telemetry */}
            <div className="lg:col-span-7 space-y-3">
              {/* Sliders */}
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 space-y-3 font-mono">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-cyan-300 font-bold">INITIAL ORBIT ALTITUDE</span>
                    <span className="text-white font-bold tabular-nums">{startAlt.toLocaleString()} km</span>
                  </div>
                  <input
                    type="range"
                    min={120}
                    max={40000}
                    step={20}
                    value={startAlt}
                    onChange={(e) => setStartAlt(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-emerald-300 font-bold">TARGET ORBIT ALTITUDE</span>
                    <span className="text-white font-bold tabular-nums">{targetAlt.toLocaleString()} km</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={40000}
                    step={20}
                    value={targetAlt}
                    onChange={(e) => setTargetAlt(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[9.5px] text-gray-400 flex items-center gap-1">
                    {startAlt < targetAlt ? 'Orbit Raising Maneuver' : startAlt > targetAlt ? 'Orbit Lowering / De-orbit' : 'Co-orbital (Zero Burn)'}
                    <ArrowRight className="w-3 h-3 text-amber-400" />
                    <span className="text-amber-300 font-bold">
                      {Math.abs(targetAlt - startAlt).toLocaleString()} km Δh
                    </span>
                  </span>
                  <button
                    onClick={() => {
                      const prev = startAlt;
                      setStartAlt(targetAlt);
                      setTargetAlt(prev);
                    }}
                    className="text-[9.5px] px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Swap Orbits
                  </button>
                </div>
              </div>

              {/* Headline Delta-v Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-2.5">
                  <div className="text-[9px] text-amber-300 uppercase flex items-center gap-1">
                    <Flame className="w-3 h-3" /> Total Δv
                  </div>
                  <div className="text-base font-bold text-white tabular-nums mt-0.5">
                    {(res.totalDeltaVMs / 1000).toFixed(2)} km/s
                  </div>
                  <div className="text-[9px] text-gray-400 tabular-nums">
                    {Math.round(res.totalDeltaVMs).toLocaleString()} m/s
                  </div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[9px] text-gray-400 uppercase flex items-center gap-1">
                    <Clock className="w-3 h-3 text-cyan-400" /> Transfer Time
                  </div>
                  <div className="text-base font-bold text-cyan-200 tabular-nums mt-0.5">
                    {formatDuration(res.transferTimeSec)}
                  </div>
                  <div className="text-[9px] text-gray-500">Half-ellipse coast</div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[9px] text-gray-400 uppercase">Burn 1 (Δv₁)</div>
                  <div className="text-sm font-bold text-amber-200 tabular-nums mt-0.5">
                    {Math.round(res.deltaV1Ms).toLocaleString()} m/s
                  </div>
                  <div className="text-[9px] text-gray-500">Injection burn</div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5">
                  <div className="text-[9px] text-gray-400 uppercase">Burn 2 (Δv₂)</div>
                  <div className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                    {Math.round(res.deltaV2Ms).toLocaleString()} m/s
                  </div>
                  <div className="text-[9px] text-gray-500">Circularization</div>
                </div>
              </div>

              {/* Engine Propellant Calculator (Tsiolkovsky) */}
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 space-y-2.5 font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Gauge className="w-3 h-3 text-purple-400" /> Tsiolkovsky Propellant Mass Budget
                  </span>
                  <span className="text-[10px] text-purple-300 font-bold">
                    Isp = {engine.ispSec} s
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ROCKET_ENGINES.map((eng) => {
                    const active = eng.id === engineId;
                    return (
                      <button
                        key={eng.id}
                        onClick={() => setEngineId(eng.id)}
                        className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-white/10 border-cyan-400/60 text-white'
                            : 'bg-white/[0.02] border-white/10 text-gray-400 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[10px] font-bold truncate">{eng.name}</div>
                        <div className="text-[8.5px] text-gray-500">{eng.thrustLabel}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Propellant bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-300">
                      Propellant Required: <b className="text-white">{(res.propellantFraction * 100).toFixed(1)}%</b> of wet mass
                    </span>
                    <span className="text-emerald-300">
                      Dry Payload: <b>{((1 - res.propellantFraction) * 100).toFixed(1)}%</b>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, res.propellantFraction * 100)}%`,
                        backgroundColor: engine.accent,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Extra Orbital Telemetry */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] font-mono">
                <div className="bg-white/[0.03] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[8.5px] text-gray-500 uppercase">Orbital Velocity (Start → End)</div>
                  <div className="text-white font-bold tabular-nums mt-0.5">
                    {res.v1CircKmS.toFixed(2)} → {res.v2CircKmS.toFixed(2)} km/s
                  </div>
                </div>
                <div className="bg-white/[0.03] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[8.5px] text-gray-500 uppercase">Escape Velocity (Start)</div>
                  <div className="text-cyan-300 font-bold tabular-nums mt-0.5">
                    {res.escapeVel1KmS.toFixed(2)} km/s
                  </div>
                </div>
                <div className="bg-white/[0.03] border border-white/10 rounded-lg px-2.5 py-2 col-span-2 sm:col-span-1">
                  <div className="text-[8.5px] text-gray-500 uppercase">Natural Orbital Decay</div>
                  <div className="text-amber-300 font-bold truncate mt-0.5" title={res.decayEstimate}>
                    {res.decayEstimate}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
