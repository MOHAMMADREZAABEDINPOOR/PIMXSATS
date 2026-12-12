'use client';

// Space Operations & Deep Space Network (DSN) Live Telemetry Hub.
// Combines live Orbital Outposts (ISS & Tiangong real-time position, speed,
// overflight region, specs, 1-click 3D lock-on) with NASA's three Deep Space
// Network complexes (Goldstone, Madrid, Canberra) showing live local solar
// times, Earth-rotation antenna sectors, light-time delays, and 1-click jump
// to deep-space probes in the Solar System view.

import { useEffect, useMemo } from 'react';
import {
  X, Radio, Satellite, Rocket, Compass, Sun, Moon, Users, Signal, Crosshair,
} from 'lucide-react';
import { SatData, getSatelliteRealtimeInfo } from '@/lib/satellite';
import { SOLAR_SATELLITES, SolarSat } from '@/lib/solar-system';
import { describeLocation } from '@/lib/geo-regions';
import {
  DSN_COMPLEXES,
  formatLightTime,
  getLocalSolarHour,
  ORBITAL_OUTPOSTS,
} from '@/lib/space-ops';

export function SpaceOpsPanel({
  satellites,
  now,
  onTrackEarthSat,
  onJumpToProbe,
  onClose,
}: {
  satellites: SatData[];
  now: Date;
  onTrackEarthSat: (sat: SatData) => void;
  onJumpToProbe: (probe: SolarSat) => void;
  onClose: () => void;
}) {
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

  const outposts = useMemo(() => {
    return ORBITAL_OUTPOSTS.map((spec) => {
      const sat =
        satellites.find((s) => {
          const u = s.name.toUpperCase();
          return spec.matchTokens.some((tok) => u.includes(tok));
        }) ?? null;
      const live = sat ? getSatelliteRealtimeInfo(sat.satrec, now) : null;
      const region = live ? describeLocation(live.lat, live.lng) : null;
      return { spec, sat, live, region };
    });
  }, [satellites, now]);

  const dsnStatus = useMemo(() => {
    return DSN_COMPLEXES.map((cx) => {
      const solarHr = getLocalSolarHour(now, cx.lon);
      const isDay = solarHr >= 6 && solarHr < 18;
      let localTimeStr = '';
      try {
        localTimeStr = now.toLocaleTimeString('en-US', {
          timeZone: cx.timeZone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
      } catch {
        localTimeStr = `${Math.floor(solarHr).toString().padStart(2, '0')}:00`;
      }

      const probes = cx.assignedProbes
        .map((pName) =>
          SOLAR_SATELLITES.find((s) =>
            s.name.toLowerCase().includes(pName.toLowerCase())
          )
        )
        .filter((p): p is SolarSat => Boolean(p));

      return { cx, isDay, localTimeStr, probes };
    });
  }, [now]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-full bg-[#050812]/95 border border-emerald-400/20 rounded-2xl shadow-[0_0_70px_-20px_rgba(16,185,129,0.4)] flex flex-col overflow-hidden animate-fade-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-emerald-400 flex items-center gap-1.5">
              <Radio className="w-3 h-3 shrink-0 animate-pulse" /> Live Mission Operations
            </div>
            <h2 className="text-base sm:text-lg font-bold font-mono text-white truncate">
              Orbital Outposts &amp; Deep Space Network (DSN)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close Space Ops"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-5 font-mono">
          {/* Section 1: Crewed Orbital Outposts */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] text-cyan-300 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                <Users className="w-3.5 h-3.5" /> Permanently Crewed Orbital Outposts
              </h3>
              <span className="text-[9px] text-gray-500">16 sunrises &amp; sunsets every 24 hours</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {outposts.map(({ spec, sat, live, region }) => (
                <div
                  key={spec.id}
                  className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-black/50 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full animate-pulse"
                            style={{ backgroundColor: spec.accent, boxShadow: `0 0 10px ${spec.accent}` }}
                          />
                          <h4 className="text-sm font-bold text-white">{spec.name}</h4>
                        </div>
                        <div className="text-[9.5px] text-gray-400 mt-0.5">{spec.agency}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
                        ACTIVE LEO
                      </span>
                    </div>

                    {/* Live telemetry tiles */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <div className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5">
                        <div className="text-[8px] text-gray-500 uppercase">Altitude</div>
                        <div className="text-xs font-bold text-white tabular-nums">
                          {live ? `${live.altitude.toFixed(1)} km` : '—'}
                        </div>
                      </div>
                      <div className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5">
                        <div className="text-[8px] text-gray-500 uppercase">Velocity</div>
                        <div className="text-xs font-bold text-cyan-300 tabular-nums">
                          {live ? `${live.speed.toFixed(2)} km/s` : '—'}
                        </div>
                      </div>
                      <div className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5">
                        <div className="text-[8px] text-gray-500 uppercase">Crew Cap.</div>
                        <div className="text-xs font-bold text-amber-300 tabular-nums">
                          {spec.crewCapacity} astronauts
                        </div>
                      </div>
                    </div>

                    {/* Overflight strip */}
                    <div className="flex items-center justify-between gap-2 bg-white/[0.04] border border-white/5 rounded-lg px-2.5 py-1.5 text-[9.5px]">
                      <span className="text-cyan-300 font-bold flex items-center gap-1.5 truncate">
                        <Compass className="w-3 h-3 shrink-0" />
                        {region ? `OVER ${region.name.toUpperCase()}` : 'PROPAGATING...'}
                      </span>
                      {live && (
                        <span className="text-gray-300 tabular-nums shrink-0">
                          {Math.abs(live.lat).toFixed(1)}°{live.lat >= 0 ? 'N' : 'S'},{' '}
                          {Math.abs(live.lng).toFixed(1)}°{live.lng >= 0 ? 'E' : 'W'}
                        </span>
                      )}
                    </div>

                    {/* Station specs */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-gray-400">
                      <span>Mass: <b className="text-gray-200">{spec.massTons} t</b></span>
                      <span>Span: <b className="text-gray-200">{spec.wingspanM} m</b></span>
                      <span>Volume: <b className="text-gray-200">{spec.volumeM3} m³</b></span>
                      <span>Since: <b className="text-gray-200">{spec.firstModuleYear}</b></span>
                    </div>
                  </div>

                  {sat && (
                    <button
                      onClick={() => {
                        onTrackEarthSat(sat);
                        onClose();
                      }}
                      className="w-full py-2 rounded-xl text-[10px] font-bold bg-blue-600/75 hover:bg-blue-600 border border-blue-400/50 text-white flex items-center justify-center gap-1.5 btn-premium cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" /> TRACK {spec.shortName} IN 3D
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: NASA Deep Space Network (DSN) Live Complexes */}
          <section className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10px] text-amber-300 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                <Signal className="w-3.5 h-3.5" /> NASA Deep Space Network (DSN) · 120° Global Dish Array
              </h3>
              <span className="text-[9px] text-gray-500">
                Real-time local solar time &amp; deep-space probe links
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {dsnStatus.map(({ cx, isDay, localTimeStr, probes }) => (
                <div
                  key={cx.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: cx.accent, boxShadow: `0 0 8px ${cx.accent}` }}
                          />
                          <span className="text-xs font-bold text-white">{cx.name}</span>
                          <span className="text-[9px] text-gray-500">({cx.code})</span>
                        </div>
                        <div className="text-[9px] text-gray-400">{cx.location}</div>
                      </div>
                      <span
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-bold border ${
                          isDay
                            ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                            : 'bg-indigo-500/20 border-indigo-400/35 text-indigo-200'
                        }`}
                      >
                        {isDay ? <Sun className="w-2.5 h-2.5" /> : <Moon className="w-2.5 h-2.5" />}
                        {localTimeStr}
                      </span>
                    </div>

                    <div className="text-[9px] text-gray-500 flex items-center justify-between border-y border-white/5 py-1">
                      <span>Primary Dish: <b className="text-gray-300">{cx.dish70m}</b></span>
                      <span className="text-emerald-400 font-bold">● ONLINE</span>
                    </div>

                    {/* Linked Deep-Space Probes */}
                    <div className="space-y-1.5">
                      {probes.map((probe) => (
                        <button
                          key={probe.name}
                          onClick={() => {
                            onJumpToProbe(probe);
                            onClose();
                          }}
                          className="w-full text-left rounded-lg bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-amber-400/40 px-2.5 py-1.5 transition-all group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-white group-hover:text-amber-200 flex items-center gap-1.5 truncate">
                              <Rocket className="w-3 h-3 text-amber-400 shrink-0" />
                              {probe.name}
                            </span>
                            <span className="text-[8.5px] text-orange-300 tabular-nums shrink-0">
                              {formatLightTime(probe.altitude)} 1-way
                            </span>
                          </div>
                          {/* Animated photon beam */}
                          <div className="relative h-1 w-full rounded-full bg-white/10 overflow-hidden mt-1.5">
                            <div
                              className="absolute top-0 bottom-0 w-3 rounded-full animate-signal-ping"
                              style={{ backgroundColor: cx.accent }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[8px] text-gray-500 mt-1">
                            <span>{probe.planet}</span>
                            <span className="text-cyan-400/80 group-hover:text-cyan-300">FLY TO PROBE →</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Footer info */}
          <div className="flex items-center gap-2 text-[9px] text-gray-500 bg-white/[0.02] border border-white/5 rounded-xl px-3 py-2">
            <Satellite className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              Clicking any spacecraft locks the 3D camera directly onto it and opens its live orbital dynamics &amp; ground track.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
