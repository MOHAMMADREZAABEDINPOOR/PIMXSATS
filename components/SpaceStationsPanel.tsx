'use client';

// Crewed Space Stations Mission Control Hub (ISS, Tiangong CSS, Lunar Gateway).
// Pulls live SGP4 orbital altitude/speed/coordinates from tracked TLEs when
// available, plus pressurized module explorer, docked spacecraft manifest, and
// life-support telemetry gauges.

import { useEffect, useMemo, useState } from 'react';
import { X, Rocket, Users, Cpu, Zap, Thermometer, Shield, Crosshair } from 'lucide-react';
import * as satellite from 'satellite.js';
import type { SatData } from '@/lib/satellite';
import { SPACE_STATIONS, SpaceStationProfile } from '@/lib/space-stations';

export function SpaceStationsPanel({
  satellites,
  simulatedTimeRef,
  onSelectSat,
  onClose,
}: {
  satellites: SatData[];
  simulatedTimeRef: React.MutableRefObject<Date>;
  onSelectSat: (sat: SatData) => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<SpaceStationProfile['id']>('iss');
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

  const station = SPACE_STATIONS.find((s) => s.id === selectedId) ?? SPACE_STATIONS[0];

  // Match live TLE in tracked satellites
  const matchedSat = useMemo(() => {
    if (station.id === 'iss') {
      return (
        satellites.find((s) => s.name.toUpperCase().includes('ISS (ZARYA)')) ??
        satellites.find((s) => s.name.toUpperCase() === 'ISS') ??
        null
      );
    }
    if (station.id === 'tiangong') {
      return (
        satellites.find((s) => s.name.toUpperCase().includes('CSS (TIANHE)')) ??
        satellites.find((s) => s.name.toUpperCase().includes('TIANHE')) ??
        null
      );
    }
    return null;
  }, [satellites, station.id]);

  // Live SGP4 telemetry
  const liveTelemetry = useMemo(() => {
    void tick;
    if (!matchedSat) return null;
    try {
      const now = simulatedTimeRef.current ?? new Date();
      const pv = satellite.propagate(matchedSat.satrec, now);
      if (pv && pv.position && pv.velocity && typeof pv.position !== 'boolean' && typeof pv.velocity !== 'boolean') {
        const gmst = satellite.gstime(now);
        const gd = satellite.eciToGeodetic(pv.position, gmst);
        const v = pv.velocity;
        const speedKmS = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
        return {
          lat: satellite.degreesLat(gd.latitude),
          lon: satellite.degreesLong(gd.longitude),
          altKm: gd.height,
          speedKmS,
        };
      }
    } catch {
      // ignore
    }
    return null;
  }, [matchedSat, simulatedTimeRef, tick]);

  const displayAlt = liveTelemetry ? `${liveTelemetry.altKm.toFixed(1)} km` : `${station.nominalAltKm.toLocaleString()} km`;
  const displaySpeed = liveTelemetry ? `${liveTelemetry.speedKmS.toFixed(2)} km/s` : station.id === 'gateway' ? '1.02 km/s' : '7.66 km/s';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#050914]/96 border border-sky-400/25 rounded-2xl shadow-[0_0_90px_-20px_rgba(56,189,248,0.45)] flex flex-col overflow-hidden font-mono"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-sky-500/12 via-transparent to-amber-500/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4 text-sky-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white tracking-wider">
                CREWED SPACE STATIONS HUB ({SPACE_STATIONS.length})
              </div>
              <div className="text-[10px] text-gray-400 truncate">
                Live orbital telemetry, pressurized modules, docked spacecraft &amp; life-support systems
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Space Stations Hub"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Station Selector Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-black/40">
          <div className="flex flex-wrap gap-2">
            {SPACE_STATIONS.map((s) => {
              const active = s.id === station.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-white/10 text-white border-sky-400/60 shadow-[0_0_20px_-6px_rgba(56,189,248,0.65)]'
                      : 'bg-white/[0.03] text-gray-400 border-white/10 hover:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.accent }} />
                  <span>{s.shortName}</span>
                  <span className="text-[9px] font-normal text-gray-400">{s.status.split('·')[0].trim()}</span>
                </button>
              );
            })}
          </div>

          {matchedSat && (
            <button
              onClick={() => {
                onSelectSat(matchedSat);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 text-[10px] font-bold text-sky-200 hover:bg-sky-500/35 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Track {station.shortName} in 3D</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {/* Top Overview + Live SGP4 Banner */}
          <div className="p-4 rounded-xl bg-white/[0.035] border border-white/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-white">{station.name}</h2>
                  <span
                    className="px-2 py-0.5 rounded-full text-[9px] font-bold border"
                    style={{
                      color: station.accent,
                      borderColor: `${station.accent}55`,
                      backgroundColor: `${station.accent}18`,
                    }}
                  >
                    {station.status}
                  </span>
                </div>
                <div className="text-[10px] text-gray-400 mt-0.5">{station.agency} · {station.orbitLabel}</div>
                <p className="text-xs text-gray-300 leading-relaxed mt-2">{station.summary}</p>
              </div>

              {liveTelemetry && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-[10px] shrink-0">
                  <div className="text-emerald-300 font-bold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>LIVE SGP4 TELEMETRY</span>
                  </div>
                  <div className="text-gray-200 mt-1">
                    Lat {liveTelemetry.lat.toFixed(2)}° · Lon {liveTelemetry.lon.toFixed(2)}°
                  </div>
                </div>
              )}
            </div>

            {/* KPI Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4">
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">ALTITUDE</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">{displayAlt}</div>
              </div>
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">ORBITAL SPEED</div>
                <div className="text-sm font-bold text-white mt-0.5">{displaySpeed}</div>
              </div>
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">MASS</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">{station.massTonnes} t</div>
              </div>
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">PRESSURIZED VOL</div>
                <div className="text-sm font-bold text-cyan-300 mt-0.5">{station.pressurizedVolumeM3} m³</div>
              </div>
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">SOLAR POWER</div>
                <div className="text-sm font-bold text-emerald-300 mt-0.5">{station.solarPowerKw} kW</div>
              </div>
              <div className="bg-black/45 rounded-lg p-2.5 border border-white/5">
                <div className="text-[9px] text-gray-400">CREW ONBOARD</div>
                <div className="text-sm font-bold text-purple-300 mt-0.5">
                  {station.currentCrewCount} / {station.crewCapacity}
                </div>
              </div>
            </div>
          </div>

          {/* Life Support + Docked Vehicles + Modules */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* ECLSS Life Support */}
            <div className="bg-black/50 border border-white/10 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Shield className="w-4 h-4" />
                <span>ECLSS LIFE SUPPORT</span>
              </div>

              <div className="space-y-2.5 text-[11px]">
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/5">
                  <span className="text-gray-400">Cabin Pressure</span>
                  <span className="font-bold text-white">{station.cabinPressureKpa} kPa (1 atm)</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/5">
                  <span className="text-gray-400">Oxygen (O₂)</span>
                  <span className="font-bold text-cyan-300">{station.o2Percent}%</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/5">
                  <span className="text-gray-400">CO₂ Partial Pressure</span>
                  <span className="font-bold text-emerald-300">{station.co2MmHg} mmHg</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/5">
                  <span className="text-gray-400 flex items-center gap-1">
                    <Thermometer className="w-3 h-3 text-amber-300" /> Cabin Temp
                  </span>
                  <span className="font-bold text-amber-300">{station.cabinTempC} °C</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/5">
                  <span className="text-gray-400 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-yellow-300" /> Inclination
                  </span>
                  <span className="font-bold text-white">{station.inclinationDeg}°</span>
                </div>
              </div>
            </div>

            {/* Docked Spacecraft Manifest */}
            <div className="bg-black/50 border border-white/10 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                <Users className="w-4 h-4" />
                <span>DOCKED &amp; VISITING VEHICLES</span>
              </div>

              <div className="space-y-2">
                {station.docked.map((v) => (
                  <div
                    key={v.name}
                    className="p-2.5 rounded-lg bg-white/[0.03] border border-white/8 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{v.name}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5">{v.port}</div>
                      <div className="text-[9px] text-gray-500 mt-0.5">{v.agency}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                        style={{
                          color: v.color,
                          borderColor: `${v.color}55`,
                          backgroundColor: `${v.color}18`,
                        }}
                      >
                        {v.type}
                      </span>
                      <span className="text-[9px] text-emerald-300">{v.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pressurized Modules Breakdown */}
            <div className="bg-black/50 border border-white/10 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-300">
                <Cpu className="w-4 h-4" />
                <span>PRESSURIZED MODULES ({station.modules.length})</span>
              </div>

              <div className="space-y-1.5 max-h-[270px] overflow-y-auto custom-scrollbar pr-1">
                {station.modules.map((m) => (
                  <div
                    key={m.id}
                    className="p-2 rounded-lg bg-white/[0.03] border border-white/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.accent }} />
                        {m.name}
                      </span>
                      <span className="text-[9px] text-gray-400">{m.launchedYear}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{m.role}</div>
                    <div className="flex items-center justify-between text-[9px] text-gray-500 mt-1">
                      <span>{m.agency}</span>
                      {m.pressurizedM3 > 0 && <span className="text-cyan-300">{m.pressurizedM3} m³</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
