'use client';

// Near-Earth Asteroids (NEOs), Comets, Dwarf Planets & Interstellar Visitors Observatory.
// Features an interactive SVG Keplerian orbital eccentricity visualizer comparing
// the selected small body's orbit against Earth, Mars, Jupiter & Neptune.

import { useEffect, useMemo, useState } from 'react';
import { X, Sparkles, ShieldAlert, Orbit, Rocket, Layers, Search } from 'lucide-react';
import { SMALL_BODIES, SmallBodyCategory, SmallBodyInfo } from '@/lib/small-bodies';

const CATEGORIES: Array<'All' | SmallBodyCategory> = [
  'All',
  'Near-Earth Asteroid',
  'Dwarf Planet',
  'Main-Belt Asteroid',
  'Comet',
  'Interstellar',
];

export function SmallBodiesPanel({
  onClose,
}: {
  onClose: () => void;
}) {
  const [category, setCategory] = useState<'All' | SmallBodyCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('apophis');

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

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SMALL_BODIES.filter((b) => {
      if (category !== 'All' && b.category !== category) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.designation.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.visitedBy.toLowerCase().includes(q) ||
        b.composition.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery]);

  const selected: SmallBodyInfo =
    SMALL_BODIES.find((b) => b.id === selectedId) ?? filtered[0] ?? SMALL_BODIES[0];

  // Build SVG orbital ellipse (or hyperbolic arc for interstellar objects)
  const svgSize = 260;
  const cx = svgSize / 2;
  const cy = svgSize / 2;
  const isHyperbolic = selected.eccentricity >= 1.0;

  // Dynamic AU scale so the selected orbit + nearest reference planets are super clear
  const maxViewAu = isHyperbolic
    ? 6.5
    : Math.max(2.2, Math.min(80, selected.aphelionAu * 1.18));
  const auScale = (svgSize * 0.43) / maxViewAu;

  const refPlanets = [
    { name: 'Earth', au: 1.0, color: '#38bdf8' },
    { name: 'Mars', au: 1.52, color: '#ef4444' },
    { name: 'Jupiter', au: 5.2, color: '#fb923c' },
    { name: 'Saturn', au: 9.58, color: '#eab308' },
    { name: 'Neptune', au: 30.07, color: '#60a5fa' },
  ].filter((p) => p.au * auScale >= 8 && p.au * auScale <= svgSize * 0.47);

  // Ellipse geometry: Sun at focus (cx, cy); perihelion to the right (+x), aphelion to the left (-x)
  const aPx = !isHyperbolic ? Math.min(svgSize * 0.44, selected.semiMajorAu * auScale) : 0;
  const e = selected.eccentricity;
  const bPx = !isHyperbolic ? aPx * Math.sqrt(Math.max(0.02, 1 - e * e)) : 0;
  const cPx = !isHyperbolic ? aPx * e : 0;
  const ellipseCx = cx - cPx;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#050914]/96 border border-rose-400/25 rounded-2xl shadow-[0_0_90px_-20px_rgba(244,63,94,0.40)] flex flex-col overflow-hidden font-mono"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-rose-500/12 via-transparent to-cyan-500/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-rose-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white tracking-wider">
                ASTEROIDS, COMETS &amp; DWARF PLANETS OBSERVATORY ({SMALL_BODIES.length})
              </div>
              <div className="text-[10px] text-gray-400 truncate">
                Real JPL orbital elements for Near-Earth Asteroids (Apophis 2029), Great Comets, Dwarf Planets &amp; Interstellar Visitors
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Small Bodies Observatory"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Bar & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-black/40">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-full text-[10px] border transition-all cursor-pointer ${
                category === cat
                  ? 'bg-rose-500/25 border-rose-400/60 text-white font-bold'
                  : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${SMALL_BODIES.length} bodies...`}
            className="w-full pl-8 pr-3 py-1 rounded-full bg-white/5 border border-white/15 text-[10px] text-white placeholder-gray-500 focus:outline-none focus:border-rose-400/60"
          />
        </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Selectable Catalog List */}
          <div className="lg:col-span-5 space-y-1.5 max-h-[62vh] overflow-y-auto custom-scrollbar pr-1">
            {filtered.map((b) => {
              const active = b.id === selected.id;
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-white/10 border-rose-400/60'
                      : 'bg-white/[0.025] border-white/8 hover:border-white/25'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: b.accent }} />
                      <span className="truncate">{b.name}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 truncate mt-0.5">{b.designation}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold text-cyan-300">{b.diameterKm.split(' ')[0]} {b.diameterKm.includes('km') ? 'km' : ''}</div>
                    <div className="text-[9px] text-gray-500">e = {b.eccentricity.toFixed(2)}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Deep Dossier + Orbital Eccentricity Visualizer */}
          <div className="lg:col-span-7 space-y-3">
            <div className="p-4 rounded-xl bg-black/55 border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* SVG Orbital Visualizer */}
              <div className="md:col-span-5 flex flex-col items-center">
                <svg viewBox={`0 0 ${svgSize} ${svgSize}`} className="w-full max-w-[230px] h-auto">
                  {/* Reference planet circles */}
                  {refPlanets.map((p) => (
                    <g key={p.name}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={p.au * auScale}
                        fill="none"
                        stroke={p.color}
                        strokeOpacity="0.28"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={cx + 3}
                        y={cy - p.au * auScale + 9}
                        fill={p.color}
                        fillOpacity="0.7"
                        fontSize="8"
                        fontFamily="monospace"
                      >
                        {p.name}
                      </text>
                    </g>
                  ))}

                  {/* Sun */}
                  <circle cx={cx} cy={cy} r={6} fill="#fbbf24" />
                  <circle cx={cx} cy={cy} r={11} fill="rgba(251,191,36,0.22)" />

                  {/* Selected Small Body Orbit */}
                  {!isHyperbolic ? (
                    <>
                      <ellipse
                        cx={ellipseCx}
                        cy={cy}
                        rx={aPx}
                        ry={bPx}
                        fill="none"
                        stroke={selected.accent}
                        strokeWidth="2"
                      />
                      {/* Perihelion marker */}
                      <circle cx={ellipseCx + aPx} cy={cy} r={4} fill={selected.accent} />
                    </>
                  ) : (
                    /* Hyperbolic interstellar escape trajectory */
                    <path
                      d={`M ${cx + 95} ${cy - 105} Q ${cx + selected.perihelionAu * auScale} ${cy} ${cx - 105} ${cy + 95}`}
                      fill="none"
                      stroke={selected.accent}
                      strokeWidth="2.2"
                      strokeDasharray="5 3"
                    />
                  )}
                </svg>
                <div className="text-[9px] text-gray-400 text-center mt-1">
                  {isHyperbolic
                    ? 'Unbound Hyperbolic Interstellar Trajectory (e > 1)'
                    : `Keplerian Orbit · q = ${selected.perihelionAu} AU · Q = ${selected.aphelionAu} AU`}
                </div>
              </div>

              {/* Core Dossier */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded text-[9px] font-bold border"
                    style={{
                      color: selected.accent,
                      borderColor: `${selected.accent}55`,
                      backgroundColor: `${selected.accent}18`,
                    }}
                  >
                    {selected.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] text-gray-300">
                    {selected.spectralClass}
                  </span>
                  {selected.category === 'Near-Earth Asteroid' && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] text-emerald-300 flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      Torino {selected.torinoScale} (Safe)
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white">{selected.name}</h3>
                  <div className="text-[10px] text-gray-400">{selected.designation}</div>
                </div>

                <p className="text-xs text-gray-300 leading-relaxed">{selected.summary}</p>

                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-400/25 text-[10px] text-rose-200">
                  <span className="font-bold">Highlight:</span> {selected.nextHighlight}
                </div>
              </div>
            </div>

            {/* Orbital & Physical Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[10px]">
              <div className="bg-black/50 border border-white/10 rounded-xl p-2.5">
                <div className="text-gray-400 text-[9px]">DIAMETER</div>
                <div className="text-xs font-bold text-white mt-0.5">{selected.diameterKm}</div>
              </div>
              <div className="bg-black/50 border border-white/10 rounded-xl p-2.5">
                <div className="text-gray-400 text-[9px]">ORBITAL PERIOD</div>
                <div className="text-xs font-bold text-cyan-300 mt-0.5">{selected.periodYears}</div>
              </div>
              <div className="bg-black/50 border border-white/10 rounded-xl p-2.5">
                <div className="text-gray-400 text-[9px]">ECCENTRICITY</div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">{selected.eccentricity.toFixed(3)}</div>
              </div>
              <div className="bg-black/50 border border-white/10 rounded-xl p-2.5">
                <div className="text-gray-400 text-[9px]">INCLINATION</div>
                <div className="text-xs font-bold text-purple-300 mt-0.5">{selected.inclinationDeg}°</div>
              </div>
            </div>

            {/* Composition & Spacecraft Missions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
              <div className="bg-black/50 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-bold text-cyan-300 flex items-center gap-1.5 mb-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>COMPOSITION</span>
                </div>
                <div className="text-gray-300 leading-relaxed">{selected.composition}</div>
              </div>

              <div className="bg-black/50 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1.5 mb-1">
                  <Rocket className="w-3.5 h-3.5" />
                  <span>SPACECRAFT EXPLORATION</span>
                </div>
                <div className="text-gray-300 leading-relaxed">{selected.visitedBy}</div>
                <div className="text-[9px] text-gray-500 mt-1 flex items-center gap-1">
                  <Orbit className="w-3 h-3" />
                  <span>Perihelion {selected.perihelionAu} AU · Aphelion {isHyperbolic ? '∞' : `${selected.aphelionAu} AU`}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
