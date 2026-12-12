'use client';

// Full-Screen Native PIMX SATS 3D Galaxies & Deep Universe View.
// Matches the exact PIMX SATS HUD architecture (top navbar with Earth Orbit /
// Solar System / Galaxies switcher, top search bar, right-side telemetry & scene
// controls, bottom quick-dock + on-demand 242-galaxy catalog drawer, and sleek
// collapsible bottom-left astrophysics inspector — zero permanent left sidebar).

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Sparkles, Globe, Orbit, Search, ChevronLeft, ChevronRight, Shuffle,
  Navigation, Layers, Clock, Ruler, Star, Disc, Compass, X,
  ChevronDown, ChevronUp, ArrowUpDown, LayoutGrid, SlidersHorizontal,
} from 'lucide-react';
import {
  GALAXIES,
  GALAXY_GROUPS,
  GALAXY_MORPHOLOGIES,
  GalaxyGroup,
  GalaxyInfo,
  GalaxyMorphology,
} from '@/lib/galaxies';
import type { GalaxyCameraPreset, GalaxySceneSettings } from './GalaxyCanvas3D';

const GalaxyCanvas3D = dynamic(
  () => import('./GalaxyCanvas3D').then((m) => ({ default: m.GalaxyCanvas3D })),
  { ssr: false }
);

const MILKY_WAY_DIAMETER = 105700;

type SortMode = 'featured' | 'nearest' | 'farthest' | 'largest' | 'az';

const MORPH_LABELS: Record<'all' | GalaxyMorphology, string> = {
  all: 'All Types',
  spiral: 'Spiral',
  barred: 'Barred',
  elliptical: 'Elliptical',
  lenticular: 'Lenticular',
  ring: 'Ring',
  merging: 'Merging',
  irregular: 'Irregular',
};

const QUICK_DOCK_IDS = [
  'milky-way',
  'andromeda',
  'whirlpool',
  'sombrero',
  'm87',
  'centaurus-a',
  'cartwheel',
  'ic-1101',
  'jades-gs-z14-0',
];

function TogglePill({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-2 text-[10px] font-mono text-gray-300 hover:text-white cursor-pointer"
    >
      <span className="truncate">{label}</span>
      <span
        className={`w-7 h-3.5 rounded-full transition-colors relative shrink-0 ${
          checked ? 'bg-blue-500' : 'bg-white/15'
        }`}
      >
        <span
          className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-transform ${
            checked ? 'left-4' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function GalaxyExplorerPanel({
  initialGalaxyId,
  onSwitchView,
  onClose,
}: {
  initialGalaxyId?: string;
  onSwitchView?: (mode: 'earth' | 'solar') => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(initialGalaxyId ?? GALAXIES[0].id);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [groupFilter, setGroupFilter] = useState<'All' | GalaxyGroup>('All');
  const [morphFilter, setMorphFilter] = useState<'all' | GalaxyMorphology>('all');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [warping, setWarping] = useState(false);
  const [flightNonce, setFlightNonce] = useState(0);

  const [sceneSettings, setSceneSettings] = useState<GalaxySceneSettings>({
    spinMultiplier: 1,
    running: true,
    cameraPreset: 'orbit',
    showNebula: true,
    showDust: true,
    showStars: true,
    showCore: true,
    showNeighbors: true,
  });

  useEffect(() => {
    document.body.classList.add('scene-labels-hidden');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (catalogOpen) setCatalogOpen(false);
        else if (searchOpen) setSearchOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('scene-labels-hidden');
      window.removeEventListener('keydown', onKey);
    };
  }, [catalogOpen, searchOpen, onClose]);

  const current: GalaxyInfo = useMemo(
    () => GALAXIES.find((g) => g.id === selectedId) ?? GALAXIES[0],
    [selectedId]
  );

  // Pick 10 neighboring galaxies in 3D deep space around the current galaxy
  const neighbors = useMemo(() => {
    const idx = GALAXIES.findIndex((g) => g.id === current.id);
    const out: GalaxyInfo[] = [];
    for (let step = 1; step <= 10; step++) {
      const n = GALAXIES[(idx + step * 7) % GALAXIES.length];
      if (n && n.id !== current.id) out.push(n);
    }
    return out;
  }, [current.id]);

  // Quick search hits (top navbar search bar)
  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GALAXIES.slice(0, 10);
    return GALAXIES.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.catalogId.toLowerCase().includes(q) ||
        g.typeLabel.toLowerCase().includes(q) ||
        g.constellation.toLowerCase().includes(q)
    ).slice(0, 14);
  }, [search]);

  // Full catalog modal filtered list
  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = GALAXIES.filter((g) => {
      const matchGroup = groupFilter === 'All' || g.group === groupFilter;
      const matchMorph = morphFilter === 'all' || g.morphology === morphFilter;
      const matchQ =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.catalogId.toLowerCase().includes(q) ||
        g.typeLabel.toLowerCase().includes(q) ||
        g.constellation.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      return matchGroup && matchMorph && matchQ;
    });
    if (sortMode === 'nearest') return [...list].sort((a, b) => a.distanceLy - b.distanceLy);
    if (sortMode === 'farthest') return [...list].sort((a, b) => b.distanceLy - a.distanceLy);
    if (sortMode === 'largest') return [...list].sort((a, b) => b.diameterLy - a.diameterLy);
    if (sortMode === 'az') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [groupFilter, morphFilter, sortMode, search]);

  useEffect(() => {
    setVisibleLimit(60);
  }, [groupFilter, morphFilter, sortMode, search]);

  const warpTo = (nextId: string, preset?: GalaxyCameraPreset) => {
    setWarping(true);
    setSelectedId(nextId);
    setSearchOpen(false);
    setCatalogOpen(false);
    if (preset) {
      setSceneSettings((s) => ({ ...s, cameraPreset: preset }));
    }
    setFlightNonce((n) => n + 1);
    setTimeout(() => setWarping(false), 360);
  };

  const setCameraPreset = (preset: GalaxyCameraPreset) => {
    setSceneSettings((s) => ({ ...s, cameraPreset: preset }));
    setFlightNonce((n) => n + 1);
  };

  const stepGalaxy = (dir: -1 | 1) => {
    const idx = GALAXIES.findIndex((g) => g.id === current.id);
    const next = GALAXIES[(idx + dir + GALAXIES.length) % GALAXIES.length];
    warpTo(next.id);
  };

  const warpRandom = () => {
    const others = GALAXIES.filter((g) => g.id !== current.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    if (pick) warpTo(pick.id);
  };

  const handleNavSwitch = (mode: 'earth' | 'solar') => {
    onSwitchView?.(mode);
    onClose();
  };

  const quickDockGalaxies = useMemo(
    () => QUICK_DOCK_IDS.map((id) => GALAXIES.find((g) => g.id === id)).filter((g): g is GalaxyInfo => Boolean(g)),
    []
  );

  const sizeVsMilkyWay = current.diameterLy / MILKY_WAY_DIAMETER;
  const distMpc = current.distanceLy / 3_261_560;
  const currentRank = GALAXIES.findIndex((g) => g.id === current.id) + 1;

  return (
    <div className="fixed inset-0 z-[55] bg-[#010206] pointer-events-auto overflow-hidden select-none">
      {/* FULL-SCREEN 3D VOLUMETRIC GALAXY STAGE */}
      <div className="absolute inset-0">
        <GalaxyCanvas3D
          galaxy={current}
          neighbors={neighbors}
          settings={sceneSettings}
          flightNonce={flightNonce}
          onSelectGalaxy={(id) => warpTo(id, 'orbit')}
        />
      </div>

      {/* Subtle Warp Flash */}
      {warping && (
        <div className="absolute inset-0 pointer-events-none z-10 bg-[radial-gradient(circle_at_center,rgba(217,70,239,0.26)_0%,rgba(56,189,248,0.12)_45%,transparent_75%)] animate-fade-in" />
      )}

      {/* ================================================================= */}
      {/* TOP CENTER NAVBAR — Exact PIMX SATS Unified Navigation            */}
      {/* ================================================================= */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-[94vw] max-w-md pointer-events-none">
        {/* Brand Title */}
        <div className="text-sm sm:text-base font-bold font-mono tracking-[0.28em] text-white/95 drop-shadow pointer-events-auto">
          PIMX<span className="text-cyan-400">SATS</span>
        </div>

        {/* 3-Tab View Switcher: Earth Orbit | Solar System | Galaxies */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-full bg-black/75 backdrop-blur-xl border border-white/15 shadow-2xl font-mono">
          <button
            onClick={() => handleNavSwitch('earth')}
            className="px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold text-gray-300 hover:text-white hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            Earth Orbit
          </button>
          <button
            onClick={() => handleNavSwitch('solar')}
            className="px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold text-gray-300 hover:text-white hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Orbit className="w-3.5 h-3.5 text-amber-400" />
            Solar System
          </button>
          <button
            className="px-3.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-bold text-white bg-gradient-to-r from-fuchsia-600/85 to-purple-600/85 border border-fuchsia-300/50 shadow-[0_0_20px_-4px_rgba(217,70,239,0.9)] flex items-center gap-1.5 cursor-default"
          >
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-200" />
            Galaxies
          </button>
        </div>

        {/* Top Search Bar (matching Earth & Solar search bar) */}
        <div className="relative w-full max-w-xs sm:max-w-sm pointer-events-auto font-mono">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearch(e.target.value);
              setSearchOpen(true);
            }}
            placeholder={`Search ${GALAXIES.length} galaxies (M31, NGC 1300, JADES)…`}
            className="w-full bg-black/75 backdrop-blur-xl border border-white/15 rounded-full pl-9 pr-8 py-1.5 text-[11px] text-white placeholder-gray-400 focus:outline-none focus:border-fuchsia-400/60 shadow-xl"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Instant Autocomplete Dropdown */}
          {searchOpen && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#060913]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto custom-scrollbar z-40">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[9px] text-gray-400">
                <span>{search ? `Matches for "${search}"` : `Featured of ${GALAXIES.length} Galaxies`}</span>
                <button
                  onClick={() => {
                    setSearchOpen(false);
                    setCatalogOpen(true);
                  }}
                  className="text-fuchsia-300 hover:text-fuchsia-200 font-bold cursor-pointer"
                >
                  Open All {GALAXIES.length} →
                </button>
              </div>
              {searchHits.map((g) => (
                <button
                  key={g.id}
                  onClick={() => warpTo(g.id, 'orbit')}
                  className="w-full text-left px-3 py-2 hover:bg-fuchsia-500/20 flex items-center justify-between gap-2 border-b border-white/5 last:border-b-0 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: g.armColor, boxShadow: `0 0 6px ${g.armColor}` }}
                    />
                    <span className="text-[11px] font-bold text-white truncate">{g.name}</span>
                    <span className="text-[9px] text-gray-400 truncate">{g.catalogId.split('·')[0]}</span>
                  </div>
                  <span className="text-[9px] text-cyan-300 shrink-0">{g.distanceLabel.split(' ')[0]} {g.distanceLabel.split(' ')[1] ?? ''}</span>
                </button>
              ))}
              <button
                onClick={() => setSearchOpen(false)}
                className="w-full py-1.5 text-center text-[9px] text-gray-500 hover:text-gray-300 bg-white/[0.02] cursor-pointer"
              >
                Close search
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* RIGHT-SIDE CONTROL HUD — Matching Solar System Right Panel        */}
      {/* ================================================================= */}
      <div className="absolute top-3 right-3 z-20 w-[235px] sm:w-[258px] font-mono pointer-events-auto">
        <div className="bg-black/75 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <button
            onClick={() => setControlsOpen((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between border-b border-white/10 hover:bg-white/5 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-fuchsia-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-200">
                Galaxy Engine
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] text-cyan-300 font-bold tabular-nums">
                #{currentRank}/{GALAXIES.length}
              </span>
              {controlsOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
            </div>
          </button>

          {controlsOpen && (
            <div className="p-3 space-y-3">
              {/* Rotation Speed / Time Warp */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[9px] text-gray-400 uppercase tracking-wider">
                  <span>Cosmic Spin</span>
                  <TogglePill
                    label="Run"
                    checked={sceneSettings.running}
                    onChange={(running) => setSceneSettings((s) => ({ ...s, running }))}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: '0.3×', val: 0.3 },
                    { label: '1×', val: 1 },
                    { label: '3×', val: 3 },
                    { label: '8×', val: 8 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => setSceneSettings((s) => ({ ...s, spinMultiplier: opt.val, running: true }))}
                      className={`py-1 rounded-lg text-[9.5px] font-bold border transition-colors cursor-pointer ${
                        sceneSettings.running && sceneSettings.spinMultiplier === opt.val
                          ? 'bg-emerald-500/80 border-emerald-300/60 text-white'
                          : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Camera Flight Mode (Orbit / Fly Inside / Edge-On / Top-Down) */}
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[9px] text-gray-400 uppercase tracking-wider">Camera Flight</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setCameraPreset('orbit')}
                    className={`py-1.5 px-2 rounded-lg text-[9.5px] font-bold border cursor-pointer transition-colors ${
                      sceneSettings.cameraPreset === 'orbit'
                        ? 'bg-blue-600/75 border-blue-400/60 text-white'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    ORBIT VIEW
                  </button>
                  <button
                    onClick={() => setCameraPreset('inside')}
                    className={`py-1.5 px-2 rounded-lg text-[9.5px] font-bold border cursor-pointer transition-all flex items-center justify-center gap-1 ${
                      sceneSettings.cameraPreset === 'inside'
                        ? 'bg-fuchsia-600/85 border-fuchsia-300/70 text-white shadow-[0_0_16px_-4px_rgba(217,70,239,0.9)]'
                        : 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-200 hover:bg-fuchsia-500/30'
                    }`}
                  >
                    <Navigation className="w-3 h-3" /> FLY INSIDE
                  </button>
                  <button
                    onClick={() => setCameraPreset('edge')}
                    className={`py-1 px-2 rounded-lg text-[9px] font-bold border cursor-pointer ${
                      sceneSettings.cameraPreset === 'edge'
                        ? 'bg-amber-500/70 border-amber-300/60 text-white'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    EDGE-ON
                  </button>
                  <button
                    onClick={() => setCameraPreset('top')}
                    className={`py-1 px-2 rounded-lg text-[9px] font-bold border cursor-pointer ${
                      sceneSettings.cameraPreset === 'top'
                        ? 'bg-cyan-500/70 border-cyan-300/60 text-white'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    TOP-DOWN
                  </button>
                </div>
              </div>

              {/* Galaxy Scene Layer Toggles */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-[9px] text-gray-400 uppercase tracking-wider flex items-center gap-1">
                  <Layers className="w-3 h-3 text-cyan-400" /> Galaxy Scene
                </div>
                <div className="space-y-1.5">
                  <TogglePill
                    label="Volumetric Nebula"
                    checked={sceneSettings.showNebula}
                    onChange={(showNebula) => setSceneSettings((s) => ({ ...s, showNebula }))}
                  />
                  <TogglePill
                    label="Dark Dust Lanes"
                    checked={sceneSettings.showDust}
                    onChange={(showDust) => setSceneSettings((s) => ({ ...s, showDust }))}
                  />
                  <TogglePill
                    label="18K 3D Stars"
                    checked={sceneSettings.showStars}
                    onChange={(showStars) => setSceneSettings((s) => ({ ...s, showStars }))}
                  />
                  <TogglePill
                    label="SMBH Core & Jets"
                    checked={sceneSettings.showCore}
                    onChange={(showCore) => setSceneSettings((s) => ({ ...s, showCore }))}
                  />
                  <TogglePill
                    label="3D Nearby Galaxies"
                    checked={sceneSettings.showNeighbors}
                    onChange={(showNeighbors) => setSceneSettings((s) => ({ ...s, showNeighbors }))}
                  />
                </div>
              </div>

              {/* Quick Warp Controls */}
              <div className="grid grid-cols-3 gap-1 pt-2 border-t border-white/10">
                <button
                  onClick={() => stepGalaxy(-1)}
                  className="py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[9.5px] font-bold text-gray-200 flex items-center justify-center gap-0.5 cursor-pointer"
                >
                  <ChevronLeft className="w-3 h-3" /> PREV
                </button>
                <button
                  onClick={warpRandom}
                  className="py-1.5 rounded-lg bg-fuchsia-600/35 hover:bg-fuchsia-600/55 border border-fuchsia-400/40 text-[9.5px] font-bold text-fuchsia-100 flex items-center justify-center gap-0.5 cursor-pointer"
                >
                  <Shuffle className="w-2.5 h-2.5" /> WARP
                </button>
                <button
                  onClick={() => stepGalaxy(1)}
                  className="py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[9.5px] font-bold text-gray-200 flex items-center justify-center gap-0.5 cursor-pointer"
                >
                  NEXT <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* BOTTOM-LEFT COLLAPSIBLE ASTROPHYSICS INSPECTOR CARD               */}
      {/* ================================================================= */}
      <div className="absolute bottom-16 sm:bottom-4 left-3 z-20 w-[calc(100vw-24px)] sm:w-[320px] max-h-[58dvh] flex flex-col font-mono pointer-events-auto">
        <div className="bg-black/80 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Card Header */}
          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: current.armColor, boxShadow: `0 0 10px ${current.armColor}` }}
                />
                <h2 className="text-sm font-bold text-white truncate">{current.name}</h2>
              </div>
              <div className="text-[9.5px] text-gray-400 truncate mt-0.5">
                {current.catalogId} · <span className="text-cyan-300">{current.typeLabel}</span>
              </div>
            </div>
            <button
              onClick={() => setInfoExpanded((v) => !v)}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-gray-300 cursor-pointer shrink-0"
              title={infoExpanded ? 'Collapse telemetry' : 'Expand telemetry'}
            >
              {infoExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>

          {infoExpanded && (
            <div className="p-3 space-y-2.5 overflow-y-auto custom-scrollbar max-h-[46dvh]">
              {/* Primary Action Row */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setCameraPreset(sceneSettings.cameraPreset === 'inside' ? 'orbit' : 'inside')}
                  className="py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600/80 to-indigo-600/80 hover:from-fuchsia-500 hover:to-indigo-500 border border-fuchsia-300/40 text-[10px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
                >
                  <Navigation className="w-3 h-3" />
                  {sceneSettings.cameraPreset === 'inside' ? 'EXIT TO ORBIT' : 'FLY INSIDE'}
                </button>
                <button
                  onClick={() => setCatalogOpen(true)}
                  className="py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-[10px] font-bold text-gray-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LayoutGrid className="w-3 h-3 text-cyan-400" />
                  ALL {GALAXIES.length}
                </button>
              </div>

              {/* 6 Deep Astrophysics Telemetry Tiles */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2">
                  <div className="text-[8px] text-gray-500 uppercase flex items-center gap-1">
                    <Compass className="w-2.5 h-2.5 text-cyan-400" /> Distance
                  </div>
                  <div className="text-[11px] font-bold text-white mt-0.5">{current.distanceLabel}</div>
                  {current.distanceLy > 0 && (
                    <div className="text-[8.5px] text-cyan-300/80 tabular-nums">
                      {distMpc >= 1 ? `${distMpc.toFixed(2)} Mpc` : `${(distMpc * 1000).toFixed(0)} kpc`}
                    </div>
                  )}
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2">
                  <div className="text-[8px] text-gray-500 uppercase flex items-center gap-1">
                    <Ruler className="w-2.5 h-2.5 text-amber-400" /> Diameter
                  </div>
                  <div className="text-[11px] font-bold text-white mt-0.5 tabular-nums">
                    {current.diameterLy.toLocaleString()} ly
                  </div>
                  <div className="text-[8.5px] text-amber-300/80 tabular-nums">
                    {sizeVsMilkyWay.toFixed(2)}× Milky Way
                  </div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2">
                  <div className="text-[8px] text-gray-500 uppercase flex items-center gap-1">
                    <Star className="w-2.5 h-2.5 text-yellow-300" /> Population
                  </div>
                  <div className="text-[11px] font-bold text-yellow-200 mt-0.5">{current.starsLabel}</div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2">
                  <div className="text-[8px] text-gray-500 uppercase flex items-center gap-1">
                    <Disc className="w-2.5 h-2.5 text-orange-400" /> Central SMBH
                  </div>
                  <div className="text-[10px] font-bold text-orange-200 mt-0.5 leading-tight">
                    {current.smbhMass}
                  </div>
                </div>
              </div>

              {/* Cosmic Time-Machine */}
              <div className="bg-gradient-to-br from-fuchsia-500/15 to-indigo-900/20 border border-fuchsia-400/30 rounded-xl p-2.5 space-y-1">
                <div className="text-[8.5px] text-fuchsia-300 font-bold uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Cosmic Time-Machine
                </div>
                <p className="text-[10px] text-gray-200 leading-relaxed">{current.lightLeftEra}</p>
              </div>

              {/* Description */}
              <p className="text-[10px] text-gray-300 leading-relaxed">{current.description}</p>

              {/* Scientific Highlights */}
              <div className="space-y-1">
                {current.highlights.map((h, i) => (
                  <div
                    key={i}
                    className="text-[9.5px] text-gray-300 bg-white/[0.03] border border-white/5 rounded-lg px-2 py-1 leading-snug"
                  >
                    • {h}
                  </div>
                ))}
              </div>

              {/* Deep Metadata Grid */}
              <div className="grid grid-cols-2 gap-1 text-[8.5px] text-gray-400 pt-1.5 border-t border-white/10">
                <div>Region: <b className="text-fuchsia-200">{current.group}</b></div>
                <div>Constellation: <b className="text-gray-200">{current.constellation}</b></div>
                <div>Redshift: <b className="text-cyan-200">{current.redshift}</b></div>
                <div>Magnitude: <b className="text-gray-200">{current.magnitude}</b></div>
                <div className="col-span-2">Discovered: <b className="text-gray-200">{current.discovered}</b></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* BOTTOM-CENTER GALAXY QUICK-DOCK (Like Solar System Planet Bar)    */}
      {/* ================================================================= */}
      <div className="hidden sm:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-black/75 backdrop-blur-2xl border border-white/15 shadow-2xl font-mono pointer-events-auto max-w-[calc(100vw-680px)] overflow-x-auto no-scrollbar">
        <button
          onClick={() => setCatalogOpen(true)}
          className="px-2.5 py-1.5 rounded-xl bg-fuchsia-600/30 hover:bg-fuchsia-600/50 border border-fuchsia-400/50 text-[9.5px] font-bold text-fuchsia-100 flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <LayoutGrid className="w-3 h-3" /> {GALAXIES.length}
        </button>
        <div className="w-px h-5 bg-white/15 mx-0.5 shrink-0" />
        {quickDockGalaxies.map((g) => {
          const active = g.id === current.id;
          return (
            <button
              key={g.id}
              onClick={() => warpTo(g.id, 'orbit')}
              className={`px-2 py-1 rounded-xl flex flex-col items-center gap-0.5 shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-white/15 border border-fuchsia-400/60 text-white'
                  : 'hover:bg-white/10 border border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: g.armColor, boxShadow: `0 0 8px ${g.armColor}` }}
              />
              <span className="text-[8.5px] font-bold uppercase tracking-tight max-w-[64px] truncate">
                {g.name.replace(' Galaxy', '').replace('Messier ', 'M')}
              </span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* FLOATING 242-GALAXY CATALOG MODAL (On-Demand — No Ugly Sidebar!)  */}
      {/* ================================================================= */}
      {catalogOpen && (
        <div
          onClick={() => setCatalogOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 font-mono"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[84dvh] bg-[#060914]/95 border border-fuchsia-400/30 rounded-3xl shadow-[0_0_90px_-20px_rgba(217,70,239,0.5)] flex flex-col overflow-hidden animate-fade-up"
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <div className="text-[9px] uppercase tracking-[0.22em] text-fuchsia-300">
                  Deep Universe Catalog
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  All {GALAXIES.length} Real Galaxies · Select Any Target to Warp
                </h3>
              </div>
              <button
                onClick={() => setCatalogOpen(false)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filters + Search + Sort */}
            <div className="px-4 sm:px-6 py-3 border-b border-white/10 space-y-2.5 shrink-0 bg-black/30">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Filter ${GALAXIES.length} galaxies by name, Messier, NGC, constellation…`}
                    className="w-full bg-white/5 border border-white/15 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-fuchsia-400/60"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-[10px] text-gray-400 bg-white/5 border border-white/15 rounded-xl px-2.5 py-1.5">
                  <ArrowUpDown className="w-3 h-3 text-cyan-400" />
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="bg-transparent text-white focus:outline-none cursor-pointer"
                  >
                    <option value="featured" className="bg-[#060914]">Featured</option>
                    <option value="nearest" className="bg-[#060914]">Nearest First</option>
                    <option value="farthest" className="bg-[#060914]">Farthest First</option>
                    <option value="largest" className="bg-[#060914]">Largest Diameter</option>
                    <option value="az" className="bg-[#060914]">A – Z</option>
                  </select>
                </label>
                <span className="text-[10px] text-gray-400">
                  Showing <b className="text-white">{filteredCatalog.length}</b> / {GALAXIES.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {GALAXY_GROUPS.map((grp) => (
                  <button
                    key={grp}
                    onClick={() => setGroupFilter(grp)}
                    className={`px-2.5 py-1 rounded-lg text-[9.5px] font-bold border cursor-pointer ${
                      groupFilter === grp
                        ? 'bg-fuchsia-500/30 border-fuchsia-400/60 text-fuchsia-100'
                        : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
                <div className="w-px h-5 bg-white/10 mx-1 self-center" />
                {GALAXY_MORPHOLOGIES.map((morph) => (
                  <button
                    key={morph}
                    onClick={() => setMorphFilter(morph)}
                    className={`px-2 py-1 rounded-lg text-[9px] font-bold border cursor-pointer ${
                      morphFilter === morph
                        ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100'
                        : 'bg-white/[0.02] border-white/10 text-gray-500 hover:text-gray-200'
                    }`}
                  >
                    {MORPH_LABELS[morph]}
                  </button>
                ))}
              </div>
            </div>

            {/* Responsive Card Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredCatalog.slice(0, visibleLimit).map((g) => {
                  const active = g.id === current.id;
                  return (
                    <button
                      key={g.id}
                      onClick={() => warpTo(g.id, 'orbit')}
                      className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/60 shadow-[0_0_24px_-8px_rgba(217,70,239,0.7)]'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.08] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: g.armColor, boxShadow: `0 0 8px ${g.armColor}` }}
                          />
                          <span className="text-xs font-bold text-white truncate">{g.name}</span>
                        </span>
                        <span className="text-[8.5px] text-gray-400 shrink-0">{g.catalogId.split('·')[0]}</span>
                      </div>
                      <div className="text-[9.5px] text-cyan-300/90 mt-1 truncate">{g.typeLabel}</div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 mt-1.5">
                        <span>{g.distanceLabel}</span>
                        <span>{g.diameterLy.toLocaleString()} ly</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredCatalog.length > visibleLimit && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={() => setVisibleLimit((n) => n + 60)}
                    className="px-5 py-2 rounded-xl bg-fuchsia-600/30 hover:bg-fuchsia-600/50 border border-fuchsia-400/40 text-xs font-bold text-fuchsia-100 cursor-pointer"
                  >
                    Load 60 more galaxies ({filteredCatalog.length - visibleLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
