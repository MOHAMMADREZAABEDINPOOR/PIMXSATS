'use client';

// PIMX SATS — Daily Aerospace Intelligence Briefing (Mission Control Front Page).
// Multi-tab interactive daily dispatch combining:
// 1. OVERVIEW: Live KPI strip, Tonight's ISS Pass, Closest Planet Today, On This Day & Fact of the Day
// 2. ORBITAL CENSUS: LEO/MEO/GEO/HEO shell bars, Top Operators, Space Age Launch Decades, Decay Watch
// 3. SOLAR & DEEP SPACE: Live heliocentric distances/light-time, Voyager/JWST/Flagship status & upcoming events
// 4. HUMAN SPACEFLIGHT: Live Humans in Orbit (ISS + Tiangong) & 2026-2030 Exploration Roadmap

import { useEffect, useMemo, useState } from 'react';
import {
  Newspaper, X, Sparkles, Telescope, Clock3, Globe2, BarChart3, Users,
  TrendingUp, Rocket, Radio, ShieldAlert, Sun, Compass, Calendar, Orbit,
} from 'lucide-react';
import type { SatData } from '@/lib/satellite';
import { buildBriefing, markBriefingSeen } from '@/lib/briefing';
import { predictPassesAsync, compassPoint, Observer } from '@/lib/passes';
import { formatShare } from '@/lib/dashboard';
import { computeSolarAlignments, ASTRONOMICAL_EVENTS } from '@/lib/planetary-events';
import { SPACE_STATIONS } from '@/lib/space-stations';

type BriefingTab = 'overview' | 'census' | 'solar' | 'human';

const ICONS = [Globe2, Telescope, Clock3, Sparkles];

const DEEP_SPACE_FLAGSHIPS = [
  { name: 'Voyager 1', dist: '165.4 AU (24.7B km)', lightTime: '22h 55m', status: 'Interstellar Space', color: '#38bdf8' },
  { name: 'Voyager 2', dist: '138.2 AU (20.7B km)', lightTime: '19h 09m', status: 'Interstellar Space', color: '#22d3ee' },
  { name: 'New Horizons', dist: '60.8 AU (9.1B km)', lightTime: '8h 26m', status: 'Kuiper Belt Cruise', color: '#a855f7' },
  { name: 'NASA Juno', dist: '4.86 AU', lightTime: '40.4 min', status: 'Jupiter Polar Orbit', color: '#fb923c' },
  { name: 'NASA Lucy', dist: '3.15 AU', lightTime: '26.2 min', status: 'Jupiter Trojans Cruise', color: '#eab308' },
  { name: 'ESA Juice', dist: '2.34 AU', lightTime: '19.5 min', status: 'Jupiter Icy Moons Cruise', color: '#c084fc' },
  { name: 'NASA Psyche', dist: '2.18 AU', lightTime: '18.1 min', status: '16 Psyche Metal Core Cruise', color: '#60a5fa' },
  { name: 'Europa Clipper', dist: '1.85 AU', lightTime: '15.4 min', status: 'En Route to Jupiter (2030)', color: '#34d399' },
  { name: 'ESA Hera & BepiColombo', dist: '1.12–1.24 AU', lightTime: '9.3–10.3 min', status: 'Didymos & Mercury Ops', color: '#ec4899' },
  { name: 'Mars Orbiter Fleet (7)', dist: '1.08 AU', lightTime: '9.0 min', status: 'MRO · MAVEN · TGO · Hope · Tianwen', color: '#ef4444' },
  { name: 'Parker Solar Probe', dist: '0.62 AU', lightTime: '5.2 min', status: 'Inner Heliosphere Corona', color: '#f97316' },
  { name: 'JWST · Euclid · Aditya-L1', dist: '1.5M km (0.01 AU)', lightTime: '5.0 sec', status: 'Sun-Earth L1 / L2 Halo', color: '#fbbf24' },
];

const ROADMAP_MILESTONES = [
  { year: '2026', title: 'Artemis II Crewed Lunar Flyby, BepiColombo & Hera Arrival', detail: 'First crewed flight around the Moon since 1972 + Aug 12 Greenland/Spain total solar eclipse + BepiColombo enters Mercury orbit.', color: '#38bdf8' },
  { year: '2027', title: 'Lunar Gateway PPE/HALO, Lucy Trojan Flyby & Great Egypt Eclipse', detail: 'First Lunar Gateway modules deploy + NASA Lucy visits 3548 Eurybates + 6m 23s North African total solar eclipse.', color: '#a855f7' },
  { year: '2028', title: 'Dragonfly Launch to Titan, Sydney Total Eclipse & Commercial LEO', detail: 'NASA launches Dragonfly nuclear quadcopter to Titan + Axiom/Starlab/ISRO BAS-1 station deployments + Jul 22 Sydney eclipse.', color: '#f59e0b' },
  { year: '2029', title: 'Apophis 31,600 km Earth Flyby & NASA Psyche Arrival', detail: '370m asteroid passes inside the GEO belt (naked-eye visible) + Psyche enters orbit around metallic core 16 Psyche.', color: '#ec4899' },
  { year: '2030', title: 'NASA Europa Clipper Enters Jupiter Orbit', detail: 'Nearly 50 close flybys begin mapping Europa’s subsurface ocean and searching for habitable plumes.', color: '#10b981' },
  { year: '2031', title: 'ESA JUICE Reaches Jupiter & Ganymede System', detail: 'Europe’s ocean-world flagship arrives at Jupiter ahead of becoming the first spacecraft to orbit Ganymede.', color: '#60a5fa' },
  { year: '2032', title: 'Rare Transit of Mercury Across the Sun (Nov 13)', detail: 'First solar transit of Mercury since 2019, lasting 4h 30m across Europe, Iran, Africa, and Asia.', color: '#94a3b8' },
  { year: '2033', title: 'Mars Perihelic Super-Opposition & Lucy Patroclus Finale', detail: 'Mars closes to 0.42 AU (63M km) while Lucy completes its historic binary Trojan flyby.', color: '#ef4444' },
  { year: '2034', title: 'Nowruz Total Solar Eclipse (Egypt, Iran & India) + Dragonfly Arrives', detail: 'Mar 20 Spring Equinox total eclipse sweeps southern Iran & Middle East; Dragonfly touches down on Titan.', color: '#fbbf24' },
  { year: '2035', title: 'Mars Grand Opposition (0.38 AU) — Prime Crewed Mars Window', detail: 'Closest Earth–Mars alignment of the decade (56.9M km) opening the lowest-Δv human Mars transit window.', color: '#22d3ee' },
];

export function BriefingPanel({
  satellites, now, observer, issSat, onClose,
}: {
  satellites: SatData[];
  now: Date;
  observer: { lat: number; lon: number } | null;
  issSat: SatData | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<BriefingTab>('overview');
  const [passLine, setPassLine] = useState<string | null>(null);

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
    if (!issSat || !observer) return;
    let cancelled = false;
    const obs: Observer = { lat: observer.lat, lon: observer.lon };
    predictPassesAsync(
      issSat.satrec, obs, now,
      { horizonHours: 24, maxPasses: 5, minElevationDeg: 20 },
      () => cancelled
    ).then((passes) => {
      if (cancelled || !passes || passes.length === 0) return;
      const visible = passes.filter((p) => p.visible);
      const pick = (visible.length > 0 ? visible : passes)
        .sort((a, b) => b.maxElevationDeg - a.maxElevationDeg)[0];
      const t = pick.start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      setPassLine(
        `The ISS makes ${pick.visible ? 'a naked-eye' : 'an'} pass starting ${t}, `
        + `rising in the ${compassPoint(pick.startAzimuthDeg)} and reaching ${pick.maxElevationDeg.toFixed(0)}° above the horizon.`
      );
    });
    return () => { cancelled = true; };
  }, [issSat, observer, now]);

  const briefing = useMemo(
    () => buildBriefing(satellites, now, passLine),
    [satellites, now, passLine]
  );

  const solarMetrics = useMemo(() => computeSolarAlignments(now), [now]);
  const closestPlanet = useMemo(() => {
    return [...solarMetrics]
      .filter((m) => m.planet.name !== 'Earth')
      .sort((a, b) => a.earthDistAu - b.earthDistAu)[0];
  }, [solarMetrics]);

  const marsMetric = solarMetrics.find((m) => m.planet.name === 'Mars');
  const totalCrewInSpace = SPACE_STATIONS.reduce((acc, s) => acc + s.currentCrewCount, 0);

  useEffect(() => { markBriefingSeen(now); }, [now]);

  const TABS: { id: BriefingTab; label: string; icon: typeof Globe2 }[] = [
    { id: 'overview', label: 'Overview', icon: Newspaper },
    { id: 'census', label: 'Orbital Census', icon: BarChart3 },
    { id: 'solar', label: 'Solar & Deep Space', icon: Orbit },
    { id: 'human', label: 'Human Spaceflight', icon: Rocket },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#050814]/96 border border-blue-400/25 rounded-2xl shadow-[0_0_90px_-20px_rgba(59,130,246,0.45)] flex flex-col overflow-hidden animate-fade-up font-mono"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-3 border-b border-white/10 bg-gradient-to-r from-blue-600/15 via-cyan-500/5 to-purple-600/15 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center shrink-0">
              <Newspaper className="w-4 h-4 text-blue-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] uppercase tracking-[0.2em] text-blue-300 flex items-center gap-1.5">
                <span>PIMX SATS · DAILY AEROSPACE BRIEFING</span>
                <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[8px] text-emerald-300">
                  LIVE EDITION
                </span>
              </div>
              <h2 className="text-sm sm:text-lg font-bold text-white leading-tight truncate">{briefing.dateline}</h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close briefing"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-3 sm:px-5 py-2.5 border-b border-white/10 bg-black/45 shrink-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-500/25 border-blue-400/60 text-white shadow-[0_0_20px_-6px_rgba(59,130,246,0.7)]'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-300' : 'text-gray-500'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-5 space-y-4">
          {tab === 'overview' && (
            <>
              {/* 6-Card Hero KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {briefing.stats.map((stat) => (
                  <div key={stat.label} className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5">
                    <div className="text-[9px] uppercase tracking-widest text-gray-400">{stat.label}</div>
                    <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">{stat.value}</div>
                    {stat.hint && <div className="text-[9px] text-gray-500 leading-tight mt-0.5">{stat.hint}</div>}
                  </div>
                ))}
                <div className="bg-sky-500/10 border border-sky-400/25 rounded-xl px-3 py-2.5">
                  <div className="text-[9px] uppercase tracking-widest text-sky-300">Humans in Orbit</div>
                  <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">{totalCrewInSpace}</div>
                  <div className="text-[9px] text-sky-200/70 leading-tight mt-0.5">7 ISS · 3 Tiangong</div>
                </div>
                <div className="bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2.5">
                  <div className="text-[9px] uppercase tracking-widest text-amber-300">Closest Planet</div>
                  <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                    {closestPlanet?.planet.name ?? 'Venus'}
                  </div>
                  <div className="text-[9px] text-amber-200/70 leading-tight mt-0.5">
                    {closestPlanet ? `${closestPlanet.earthDistAu.toFixed(2)} AU away` : 'Live ephemeris'}
                  </div>
                </div>
              </div>

              {/* Live Space Readiness Banner */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500/12 to-black/40 border border-emerald-400/25">
                  <div className="text-[9px] uppercase tracking-widest text-emerald-300 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5" /> Geomagnetic Readiness
                  </div>
                  <div className="text-xs font-bold text-white mt-1">Nominal LEO Operations</div>
                  <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                    Standard satellite drag &amp; GPS ionospheric accuracy. Watch polar latitudes (±68°) for auroral ovals.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-gradient-to-br from-cyan-500/12 to-black/40 border border-cyan-400/25">
                  <div className="text-[9px] uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" /> Mars Radio Link Today
                  </div>
                  <div className="text-xs font-bold text-white mt-1">
                    {marsMetric ? `${marsMetric.earthDistAu.toFixed(2)} AU · ${marsMetric.lightTimeMinutes.toFixed(1)} min 1-way` : 'Active DSN Link'}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                    {marsMetric
                      ? `Round-trip command delay to Mars rovers is ${(marsMetric.lightTimeMinutes * 2).toFixed(1)} minutes (${marsMetric.phaseLabel}).`
                      : 'Deep Space Network active across Goldstone, Madrid & Canberra.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500/12 to-black/40 border border-purple-400/25">
                  <div className="text-[9px] uppercase tracking-widest text-purple-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Next Major Sky Event
                  </div>
                  <div className="text-xs font-bold text-white mt-1 truncate">
                    {ASTRONOMICAL_EVENTS[0].title}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                    {ASTRONOMICAL_EVENTS[0].dateLabel} · Open ALIGNMENTS for 1-click 3D Time Travel.
                  </p>
                </div>
              </div>

              {/* Daily Dispatch Stories Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {briefing.items.map((item, i) => {
                  const Icon = ICONS[i % ICONS.length];
                  return (
                    <div
                      key={item.title}
                      className="bg-white/[0.035] border border-white/10 hover:border-blue-400/35 rounded-xl p-3.5 transition-colors"
                    >
                      <div className="text-[10px] uppercase tracking-widest text-blue-300 flex items-center gap-1.5 font-bold">
                        <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-[11px] text-gray-200 leading-relaxed mt-2">{item.body}</p>
                    </div>
                  );
                })}
              </div>

              {!observer && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-400/25 text-[10px] text-blue-200 flex items-center gap-2">
                  <Telescope className="w-4 h-4 text-blue-300 shrink-0" />
                  <span>Tip: Enable your browser location to unlock tonight&apos;s personalized naked-eye ISS pass forecast inside this briefing.</span>
                </div>
              )}
            </>
          )}

          {tab === 'census' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Orbital Shells */}
                {briefing.shells.length > 0 && (
                  <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                    <div className="text-[10px] uppercase tracking-widest text-emerald-300 font-bold flex items-center gap-1.5 mb-3">
                      <BarChart3 className="w-3.5 h-3.5" /> Orbital Shell Population
                    </div>
                    <div className="space-y-2.5">
                      {briefing.shells.map((sh) => (
                        <div key={sh.band}>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-white font-bold">
                              {sh.band}{' '}
                              <span className="text-[9px] text-gray-500 font-normal">
                                (avg {Math.round(sh.meanAltitudeKm).toLocaleString()} km)
                              </span>
                            </span>
                            <span className="text-emerald-300 tabular-nums">
                              {sh.count.toLocaleString()} · {formatShare(sh.share)}
                            </span>
                          </div>
                          <div className="h-2 w-full bg-black/55 rounded-full overflow-hidden border border-white/5">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full"
                              style={{ width: `${Math.max(2, sh.share * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Top Operators */}
                {briefing.owners.length > 0 && (
                  <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                    <div className="text-[10px] uppercase tracking-widest text-violet-300 font-bold flex items-center gap-1.5 mb-3">
                      <Users className="w-3.5 h-3.5" /> Top Spacefaring Nations &amp; Operators
                    </div>
                    <div className="space-y-2.5">
                      {briefing.owners.map((o) => (
                        <div key={o.country}>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-gray-200 truncate">{o.country}</span>
                            <span className="text-violet-300 tabular-nums shrink-0">
                              {o.count.toLocaleString()} · {formatShare(o.share)}
                            </span>
                          </div>
                          <div className="h-2 w-full bg-black/55 rounded-full overflow-hidden border border-white/5">
                            <div
                              className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-400 rounded-full"
                              style={{ width: `${Math.max(2, o.share * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Launch Decades Histogram */}
              {briefing.decades.length > 0 && (
                <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                  <div className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold flex items-center gap-1.5 mb-3">
                    <TrendingUp className="w-3.5 h-3.5" /> Space Age Launch Cadence by Decade (Tracked Still in Orbit)
                  </div>
                  <div className="flex items-end justify-between gap-2 h-32 pt-4">
                    {briefing.decades.map((d) => {
                      const maxCount = Math.max(...briefing.decades.map((x) => x.count));
                      const heightPct = maxCount > 0 ? Math.max(4, (d.count / maxCount) * 100) : 4;
                      return (
                        <div key={d.decade} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                          <div className="text-[9px] text-cyan-200 tabular-nums font-bold">{d.count.toLocaleString()}</div>
                          <div
                            className="w-full max-w-[44px] bg-gradient-to-t from-blue-600/60 to-cyan-400/85 rounded-t-md border-t border-cyan-300/60 transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                          <div className="text-[9px] text-gray-400">{d.decade}s</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-start gap-2.5 text-[11px] text-amber-100">
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300">Kessler &amp; Orbital Congestion Watch:</span> Over 80% of active satellites now orbit inside the 400–600 km LEO shell, making automated conjunction screening and 5-year post-mission deorbiting essential to keep space sustainable.
                </div>
              </div>
            </div>
          )}

          {tab === 'solar' && (
            <div className="space-y-4">
              {/* Live Planetary Distances Grid */}
              <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold flex items-center gap-1.5 mb-3">
                  <Compass className="w-3.5 h-3.5" /> Live Solar System Planetary Distances from Earth
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {solarMetrics
                    .filter((m) => m.planet.name !== 'Earth')
                    .map((m) => (
                      <div key={m.planet.name} className="bg-black/45 border border-white/8 rounded-xl p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.planet.color }} />
                            {m.planet.name}
                          </span>
                          <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-white/5 text-gray-300">
                            {m.elongationDeg.toFixed(0)}°
                          </span>
                        </div>
                        <div className="text-sm font-bold text-cyan-300 mt-1">{m.earthDistAu.toFixed(2)} AU</div>
                        <div className="text-[9.5px] text-gray-400">
                          {m.earthDistMillionKm.toFixed(0)}M km · {m.lightTimeMinutes.toFixed(1)}m light
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Deep Space Flagships Status */}
              <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                <div className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold flex items-center gap-1.5 mb-3">
                  <Rocket className="w-3.5 h-3.5" /> Humanity&apos;s Farthest Deep-Space Flagships
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {DEEP_SPACE_FLAGSHIPS.map((f) => (
                    <div key={f.name} className="bg-black/45 border border-white/8 rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{f.name}</span>
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                      </div>
                      <div className="text-[10px] text-cyan-300 font-bold mt-1">{f.dist}</div>
                      <div className="flex items-center justify-between text-[9.5px] text-gray-400 mt-1">
                        <span>{f.status}</span>
                        <span className="text-amber-300">{f.lightTime}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'human' && (
            <div className="space-y-4">
              {/* Active Orbital Stations Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {SPACE_STATIONS.map((s) => (
                  <div key={s.id} className="bg-white/[0.035] border border-white/10 rounded-xl p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{s.name}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[8.5px] font-bold border"
                        style={{ color: s.accent, borderColor: `${s.accent}55`, backgroundColor: `${s.accent}18` }}
                      >
                        {s.currentCrewCount > 0 ? `${s.currentCrewCount} CREW` : 'PLANNED'}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{s.orbitLabel}</div>
                    <p className="text-[10.5px] text-gray-300 leading-relaxed mt-2">{s.summary}</p>
                    <div className="grid grid-cols-2 gap-1.5 mt-3 text-[9.5px]">
                      <div className="bg-black/45 rounded p-1.5 border border-white/5">
                        <span className="text-gray-500 block">VOLUME</span>
                        <span className="text-cyan-300 font-bold">{s.pressurizedVolumeM3} m³</span>
                      </div>
                      <div className="bg-black/45 rounded p-1.5 border border-white/5">
                        <span className="text-gray-500 block">POWER</span>
                        <span className="text-emerald-300 font-bold">{s.solarPowerKw} kW</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 2026–2030 Exploration Roadmap */}
              <div className="bg-white/[0.035] border border-white/10 rounded-xl p-4">
                <div className="text-[10px] uppercase tracking-widest text-purple-300 font-bold flex items-center gap-1.5 mb-3">
                  <Sparkles className="w-3.5 h-3.5" /> 2026–2030 Deep-Space &amp; Lunar Exploration Roadmap
                </div>
                <div className="space-y-2.5">
                  {ROADMAP_MILESTONES.map((m) => (
                    <div key={m.year} className="flex items-start gap-3 p-2.5 rounded-xl bg-black/45 border border-white/5">
                      <span
                        className="px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 border"
                        style={{ color: m.color, borderColor: `${m.color}55`, backgroundColor: `${m.color}18` }}
                      >
                        {m.year}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">{m.title}</div>
                        <div className="text-[10.5px] text-gray-400 mt-0.5 leading-relaxed">{m.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
