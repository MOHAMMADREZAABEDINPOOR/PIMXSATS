'use client';

// Global Ground Stations & NASA Deep Space Network (DSN) Control Panel.
// Computes real-time line-of-sight links from 14 worldwide tracking stations
// to the active Earth satellite, plus live Deep Space Network telemetry &
// light-time links to interplanetary probes.

import { useEffect, useMemo, useState } from 'react';
import { X, Radio, Satellite, Globe, Signal, Compass, ArrowUpRight, MapPin, Search } from 'lucide-react';
import * as satellite from 'satellite.js';
import type { SatData } from '@/lib/satellite';
import {
  GROUND_STATIONS,
  GroundStation,
  StationNetwork,
  computeStationLink,
  formatLightTimeAu,
} from '@/lib/ground-stations';

const NETWORK_FILTERS: Array<'All' | StationNetwork> = [
  'All',
  'NASA DSN',
  'ESA ESTRACK',
  'KSAT / Polar',
  'Spaceport',
  'Regional',
];

function lonToX(lon: number, w: number) {
  return ((lon + 180) / 360) * w;
}
function latToY(lat: number, h: number) {
  return ((90 - lat) / 180) * h;
}

export function GroundStationsPanel({
  satellites,
  selectedSat,
  simulatedTimeRef,
  onSelectSat,
  onJumpToSolar,
  onClose,
}: {
  satellites: SatData[];
  selectedSat: SatData | null;
  simulatedTimeRef: React.MutableRefObject<Date>;
  onSelectSat: (sat: SatData) => void;
  onJumpToSolar: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'leo' | 'dsn'>('leo');
  const [networkFilter, setNetworkFilter] = useState<'All' | StationNetwork>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStationId, setActiveStationId] = useState<string>(GROUND_STATIONS[0].id);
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

  // Target satellite: selectedSat or ISS fallback
  const targetSat = useMemo(() => {
    if (selectedSat) return selectedSat;
    return (
      satellites.find((s) => s.name.toUpperCase().includes('ISS (ZARYA)')) ??
      satellites.find((s) => s.name.toUpperCase().includes('ISS')) ??
      satellites[0] ??
      null
    );
  }, [selectedSat, satellites]);

  // Propagate target satellite geodetic position at simulatedTime
  const satGeo = useMemo(() => {
    void tick;
    if (!targetSat) return { lat: 0, lon: 0, altKm: 420 };
    try {
      const now = simulatedTimeRef.current ?? new Date();
      const pv = satellite.propagate(targetSat.satrec, now);
      if (pv && pv.position && typeof pv.position !== 'boolean') {
        const gmst = satellite.gstime(now);
        const gd = satellite.eciToGeodetic(pv.position, gmst);
        return {
          lat: satellite.degreesLat(gd.latitude),
          lon: satellite.degreesLong(gd.longitude),
          altKm: Math.max(120, gd.height),
        };
      }
    } catch {
      // fallback
    }
    return { lat: 24.5, lon: 48.2, altKm: 420 };
  }, [targetSat, simulatedTimeRef, tick]);

  const links = useMemo(() => {
    return GROUND_STATIONS.map((st) => computeStationLink(st, satGeo.lat, satGeo.lon, satGeo.altKm))
      .sort((a, b) => b.elevationDeg - a.elevationDeg);
  }, [satGeo]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return links.filter((l) => {
      if (networkFilter !== 'All' && l.station.network !== networkFilter) return false;
      if (!q) return true;
      const st = l.station;
      return (
        st.name.toLowerCase().includes(q) ||
        st.country.toLowerCase().includes(q) ||
        st.code.toLowerCase().includes(q) ||
        st.network.toLowerCase().includes(q) ||
        st.role.toLowerCase().includes(q) ||
        st.bands.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [links, networkFilter, searchQuery]);

  const dsnStations = useMemo(
    () => GROUND_STATIONS.filter((s) => Boolean(s.activeDeepSpace)),
    []
  );

  const inViewCount = useMemo(() => links.filter((l) => l.inView).length, [links]);
  const activeStation: GroundStation =
    GROUND_STATIONS.find((s) => s.id === activeStationId) ?? GROUND_STATIONS[0];
  const activeLink = links.find((l) => l.station.id === activeStation.id) ?? links[0];

  const mapW = 560;
  const mapH = 220;
  const satX = lonToX(satGeo.lon, mapW);
  const satY = latToY(satGeo.lat, mapH);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md pointer-events-auto flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#050914]/96 border border-cyan-400/25 rounded-2xl shadow-[0_0_90px_-20px_rgba(34,211,238,0.45)] flex flex-col overflow-hidden font-mono"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-cyan-500/10 via-transparent to-purple-500/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white tracking-wider flex items-center gap-2">
                <span>GLOBAL GROUND STATIONS &amp; NASA DSN</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] text-emerald-300">
                  {inViewCount} IN VIEW
                </span>
              </div>
              <div className="text-[10px] text-gray-400 truncate">
                Live antenna line-of-sight geometry, slant range, RTT &amp; Deep Space Network light-time links
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setTab('leo')}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                tab === 'leo'
                  ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                  : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              EARTH TRACKING ({GROUND_STATIONS.length})
            </button>
            <button
              onClick={() => setTab('dsn')}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                tab === 'dsn'
                  ? 'bg-purple-500/25 border-purple-400/60 text-purple-200'
                  : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              DEEP SPACE DSN ({dsnStations.length})
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close Ground Stations"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {tab === 'leo' ? (
            <>
              {/* Active Target Bar + SVG World Coverage Map */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                <div className="lg:col-span-2 bg-black/55 border border-white/10 rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-[10px] text-cyan-300">
                      <Satellite className="w-3.5 h-3.5" />
                      <span className="font-bold text-white">{targetSat?.name ?? 'ISS (ZARYA)'}</span>
                      <span className="text-gray-400">
                        {satGeo.lat.toFixed(1)}°, {satGeo.lon.toFixed(1)}° · {satGeo.altKm.toFixed(0)} km
                      </span>
                    </div>
                    {targetSat && !selectedSat && (
                      <button
                        onClick={() => {
                          onSelectSat(targetSat);
                          onClose();
                        }}
                        className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[9px] text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
                      >
                        Track in 3D
                      </button>
                    )}
                  </div>

                  {/* Interactive 2D World Ground Station Radar Map */}
                  <div className="relative rounded-lg overflow-hidden border border-white/10 bg-[#030712]">
                    <svg viewBox={`0 0 ${mapW} ${mapH}`} className="w-full h-auto block">
                      {/* Grid lines */}
                      {[-60, -30, 0, 30, 60].map((lat) => (
                        <line
                          key={`lat-${lat}`}
                          x1={0}
                          y1={latToY(lat, mapH)}
                          x2={mapW}
                          y2={latToY(lat, mapH)}
                          stroke={lat === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.06)'}
                          strokeDasharray={lat === 0 ? undefined : '3 3'}
                        />
                      ))}
                      {[-120, -60, 0, 60, 120].map((lon) => (
                        <line
                          key={`lon-${lon}`}
                          x1={lonToX(lon, mapW)}
                          y1={0}
                          x2={lonToX(lon, mapW)}
                          y2={mapH}
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="3 3"
                        />
                      ))}

                      {/* Live link lines from in-view stations to satellite */}
                      {links
                        .filter((l) => l.inView)
                        .map((l) => (
                          <line
                            key={`link-${l.station.id}`}
                            x1={lonToX(l.station.lon, mapW)}
                            y1={latToY(l.station.lat, mapH)}
                            x2={satX}
                            y2={satY}
                            stroke="#10b981"
                            strokeWidth="1.4"
                            strokeOpacity="0.85"
                            strokeDasharray="4 2"
                          />
                        ))}

                      {/* Station dots & coverage halos */}
                      {links.map((l) => {
                        const sx = lonToX(l.station.lon, mapW);
                        const sy = latToY(l.station.lat, mapH);
                        const isSel = l.station.id === activeStation.id;
                        return (
                          <g
                            key={l.station.id}
                            onClick={() => setActiveStationId(l.station.id)}
                            className="cursor-pointer"
                          >
                            <circle
                              cx={sx}
                              cy={sy}
                              r={l.inView ? 18 : 11}
                              fill={l.inView ? 'rgba(16,185,129,0.12)' : 'rgba(56,189,248,0.05)'}
                              stroke={l.inView ? '#10b981' : l.station.color}
                              strokeOpacity={isSel ? 0.95 : 0.35}
                              strokeWidth={isSel ? 1.5 : 0.8}
                            />
                            <circle
                              cx={sx}
                              cy={sy}
                              r={isSel ? 4.2 : 3.0}
                              fill={l.inView ? '#34d399' : l.station.color}
                            />
                          </g>
                        );
                      })}

                      {/* Active Satellite Marker */}
                      <circle cx={satX} cy={satY} r={14} fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeWidth="1" />
                      <circle cx={satX} cy={satY} r={4.5} fill="#ffffff" stroke="#38bdf8" strokeWidth="2" />
                    </svg>
                  </div>
                </div>

                {/* Selected Station Inspector Card */}
                <div className="bg-black/55 border border-white/10 rounded-xl p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                        style={{
                          color: activeStation.color,
                          borderColor: `${activeStation.color}55`,
                          backgroundColor: `${activeStation.color}18`,
                        }}
                      >
                        {activeStation.network}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          activeLink.inView
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-white/5 text-gray-400 border border-white/10'
                        }`}
                      >
                        {activeLink.inView ? 'SIGNAL LOCK' : 'BELOW HORIZON'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white mt-1">{activeStation.name}</h3>
                    <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-cyan-400" />
                      <span>
                        {activeStation.country} · {activeStation.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-300 leading-relaxed mt-2">{activeStation.role}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                      <div className="text-gray-400 text-[9px]">ELEVATION</div>
                      <div className={`text-sm font-bold ${activeLink.inView ? 'text-emerald-300' : 'text-gray-300'}`}>
                        {activeLink.elevationDeg.toFixed(1)}°
                      </div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                      <div className="text-gray-400 text-[9px]">AZIMUTH</div>
                      <div className="text-sm font-bold text-white">{activeLink.azimuthDeg.toFixed(0)}°</div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                      <div className="text-gray-400 text-[9px]">SLANT RANGE</div>
                      <div className="text-sm font-bold text-cyan-300">
                        {Math.round(activeLink.slantRangeKm).toLocaleString()} km
                      </div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                      <div className="text-gray-400 text-[9px]">SIGNAL RTT</div>
                      <div className="text-sm font-bold text-amber-300">{activeLink.rttMs.toFixed(1)} ms</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] text-gray-300">
                      Dish: {activeStation.dishDiameterM}m
                    </span>
                    {activeStation.bands.map((b) => (
                      <span key={b} className="px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/20 text-[9px] text-cyan-200">
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Network Filter Chips & Global Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {NETWORK_FILTERS.map((net) => (
                  <button
                    key={net}
                    onClick={() => setNetworkFilter(net)}
                    className={`px-2.5 py-1 rounded-full text-[10px] border transition-all cursor-pointer ${
                      networkFilter === net
                        ? 'bg-cyan-500/25 border-cyan-400/60 text-white font-bold'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {net}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${GROUND_STATIONS.length} stations, countries...`}
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/5 border border-white/15 text-[10.5px] text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400/60"
                />
              </div>
              </div>

              {/* Station Links Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredLinks.map(({ station, elevationDeg, slantRangeKm, rttMs, inView }) => {
                  const isSel = station.id === activeStation.id;
                  return (
                    <button
                      key={station.id}
                      onClick={() => setActiveStationId(station.id)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSel
                          ? 'bg-cyan-500/15 border-cyan-400/55'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{station.name}</span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            inView ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-gray-600'
                          }`}
                        />
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {station.code} · {station.country}
                      </div>
                      <div className="flex items-center justify-between text-[10px] mt-2 pt-2 border-t border-white/5">
                        <span className={inView ? 'text-emerald-300 font-bold' : 'text-gray-400'}>
                          El: {elevationDeg.toFixed(1)}°
                        </span>
                        <span className="text-cyan-300">{Math.round(slantRangeKm).toLocaleString()} km</span>
                        <span className="text-amber-300">{rttMs.toFixed(1)} ms</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* NASA DSN & ESA Deep Space Active Spacecraft Links */
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/25 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-purple-200">
                  <Signal className="w-4 h-4 text-purple-300" />
                  <span>
                    Live Deep Space Network &amp; ESTRACK interplanetary antenna allocations with real one-way light-time delay
                  </span>
                </div>
                <button
                  onClick={() => {
                    onJumpToSolar();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                >
                  <Globe className="w-3 h-3" />
                  <span>Open Solar System 3D</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dsnStations.map((st) => {
                  const ds = st.activeDeepSpace!;
                  const owlt = formatLightTimeAu(ds.distanceAu);
                  return (
                    <div
                      key={st.id}
                      className="p-3.5 rounded-xl bg-white/[0.035] border border-white/10 hover:border-purple-400/40 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold text-purple-300">{st.code} · {st.dishDiameterM}m Dish</div>
                          <div className="text-sm font-bold text-white mt-0.5">{ds.spacecraft}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[9px] text-emerald-300 font-bold">
                          CARRIER LOCK
                        </span>
                      </div>

                      <div className="text-[10px] text-gray-400 mt-1 flex items-center gap-1.5">
                        <Compass className="w-3 h-3 text-cyan-400" />
                        <span>{st.name} ({st.country}) → {ds.targetBody}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-3 text-[10px]">
                        <div className="bg-black/45 rounded-lg p-2 border border-white/5">
                          <div className="text-gray-400 text-[9px]">DISTANCE</div>
                          <div className="font-bold text-white">{ds.distanceAu.toFixed(2)} AU</div>
                        </div>
                        <div className="bg-black/45 rounded-lg p-2 border border-white/5">
                          <div className="text-gray-400 text-[9px]">1-WAY LIGHT TIME</div>
                          <div className="font-bold text-amber-300">{owlt}</div>
                        </div>
                        <div className="bg-black/45 rounded-lg p-2 border border-white/5">
                          <div className="text-gray-400 text-[9px]">DOWNLINK</div>
                          <div className="font-bold text-cyan-300">{ds.dataRate}</div>
                        </div>
                      </div>

                      <div className="mt-2.5 text-[10px] text-gray-400 flex items-center justify-between">
                        <span>Band: <span className="text-gray-200">{ds.band}</span></span>
                        <span className="text-emerald-400/90">● Receiving Telemetry</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
