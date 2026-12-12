'use client';

// Planetary Gravity, Weight, Cosmic Age & Atmosphere Simulator.
// Lets users slide their own Earth weight (kg) and age (years) to see how
// heavy and old they would be across every planet, plus compare any two worlds
// side-by-side across gravity, temperature, atmosphere composition, and extremes.

import { useEffect, useState } from 'react';
import { X, Scale, Thermometer, Wind, Sparkles, Compass } from 'lucide-react';
import { PLANET_ENVIRONMENTS } from '@/lib/solar-missions';
import { PlanetDropdown } from './PlanetDropdown';

export function PlanetComparePanel({
  onFlyToPlanet,
  onClose,
}: {
  onFlyToPlanet: (planetName: string) => void;
  onClose: () => void;
}) {
  const [weightKg, setWeightKg] = useState(70);
  const [ageYears, setAgeYears] = useState(25);
  const [planetA, setPlanetA] = useState('Earth');
  const [planetB, setPlanetB] = useState('Mars');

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

  const a = PLANET_ENVIRONMENTS.find((p) => p.name === planetA) ?? PLANET_ENVIRONMENTS[2];
  const b = PLANET_ENVIRONMENTS.find((p) => p.name === planetB) ?? PLANET_ENVIRONMENTS[3];

  const renderPlanetCard = (p: typeof a, setter: (v: string) => void) => {
    const localWeight = (weightKg * p.gravityMs2) / 9.81;
    const localAge = (ageYears * 365.25) / p.yearDays;
    return (
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: p.color, boxShadow: `0 0 12px ${p.color}` }}
            />
            <PlanetDropdown
              value={p.name}
              onChange={setter}
              ariaLabel="Select planet to compare"
              accentClass="border-white/20 text-white hover:border-cyan-400/60"
              options={PLANET_ENVIRONMENTS.map((opt) => ({
                value: opt.name,
                label: opt.name,
                color: opt.color,
                meta: `${opt.orbitAu} AU`,
              }))}
            />
          </div>
          <button
            onClick={() => {
              onFlyToPlanet(p.name);
              onClose();
            }}
            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-[9.5px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Compass className="w-3 h-3" /> FLY TO
          </button>
        </div>

        {/* Personal Weight & Age */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-black/45 border border-white/10 rounded-xl p-2">
            <div className="text-[8.5px] text-gray-500 uppercase">Your Weight</div>
            <div className="text-base font-bold text-cyan-300 tabular-nums">
              {localWeight.toFixed(1)} kg
            </div>
            <div className="text-[8.5px] text-gray-400">{p.gravityMs2} m/s²</div>
          </div>
          <div className="bg-black/45 border border-white/10 rounded-xl p-2">
            <div className="text-[8.5px] text-gray-500 uppercase">Your Cosmic Age</div>
            <div className="text-base font-bold text-amber-300 tabular-nums">
              {localAge >= 1 ? `${localAge.toFixed(1)} yrs` : `${(localAge * 12).toFixed(1)} mos`}
            </div>
            <div className="text-[8.5px] text-gray-400">{p.yearDays.toLocaleString()} d/yr</div>
          </div>
        </div>

        {/* Physical Metrics */}
        <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
          <div className="bg-white/[0.03] rounded-lg px-2 py-1.5">
            <div className="text-[8px] text-gray-500 flex items-center gap-1">
              <Thermometer className="w-2.5 h-2.5 text-rose-400" /> TEMP
            </div>
            <div className="font-bold text-white tabular-nums">{p.meanTempC}°C</div>
          </div>
          <div className="bg-white/[0.03] rounded-lg px-2 py-1.5">
            <div className="text-[8px] text-gray-500">ESCAPE VEL</div>
            <div className="font-bold text-white tabular-nums">{p.escapeVelKmS} km/s</div>
          </div>
          <div className="bg-white/[0.03] rounded-lg px-2 py-1.5">
            <div className="text-[8px] text-gray-500">DAY LENGTH</div>
            <div className="font-bold text-white tabular-nums">
              {Math.abs(p.dayHours).toFixed(1)}h {p.dayHours < 0 ? '↺' : ''}
            </div>
          </div>
        </div>

        {/* Atmosphere Composition Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[9px] text-gray-400">
            <span className="flex items-center gap-1">
              <Wind className="w-3 h-3 text-cyan-400" /> Atmosphere
            </span>
            <span className="text-gray-300">{p.atmosphereLabel}</span>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
            {p.atmosphere.map((g) => (
              <div
                key={g.gas}
                style={{ width: `${g.pct}%`, backgroundColor: g.color }}
                title={`${g.gas}: ${g.pct}%`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-[8.5px] text-gray-400">
            {p.atmosphere.map((g) => (
              <span key={g.gas} className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: g.color }} />
                {g.gas} {g.pct}%
              </span>
            ))}
          </div>
        </div>

        <p className="text-[10px] text-gray-300 bg-white/[0.03] border border-white/5 rounded-lg px-2.5 py-2 leading-relaxed">
          {p.extremeFact}
        </p>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-cyan-400/25 rounded-2xl shadow-[0_0_70px_-20px_rgba(56,189,248,0.45)] flex flex-col overflow-hidden animate-fade-up font-mono">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] uppercase tracking-[0.22em] text-cyan-400 flex items-center gap-1.5">
              <Scale className="w-3 h-3 shrink-0" /> Planetary Environment Lab
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Planet Weight, Cosmic Age &amp; Atmosphere Simulator
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Planet Lab"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-4">
          {/* Interactive Weight & Age Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/[0.03] border border-white/10 rounded-xl p-3">
            <div className="space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-300 font-bold">YOUR EARTH WEIGHT</span>
                <span className="text-white font-bold tabular-nums">{weightKg} kg</span>
              </div>
              <input
                type="range"
                min={20}
                max={160}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-amber-300 font-bold">YOUR EARTH AGE</span>
                <span className="text-white font-bold tabular-nums">{ageYears} years</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={ageYears}
                onChange={(e) => setAgeYears(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Side-by-side Deep Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {renderPlanetCard(a, setPlanetA)}
            {renderPlanetCard(b, setPlanetB)}
          </div>

          {/* All 8 Planets Quick Weight/Age Matrix */}
          <div className="space-y-2">
            <div className="text-[9.5px] text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-amber-400" /> Across All 8 Worlds at a Glance
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PLANET_ENVIRONMENTS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => setPlanetB(p.name)}
                  className="text-left bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl p-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-white">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </div>
                  <div className="flex items-center justify-between text-[9.5px] mt-1 tabular-nums">
                    <span className="text-cyan-300">{((weightKg * p.gravityMs2) / 9.81).toFixed(0)} kg</span>
                    <span className="text-amber-300">{((ageYears * 365.25) / p.yearDays).toFixed(2)} yr</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
