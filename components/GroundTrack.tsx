'use client';

// Mission Control Ground Track — 2D flat-map orbital visualization & live
// telemetry strip with real Day/Night city-lights composite, Earth-shadow
// eclipse coloring, multi-orbit precession, directional time ticks, dual
// horizon footprints, observer sightline, interactive crosshair scrubbing,
// geographic overflight detection, and a Fullscreen NASA Wall-Map mode.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as satellite from 'satellite.js';
import {
  Maximize2, Minimize2, Sun, Moon, Radio, Compass,
  MapPin, Satellite, Gauge, Clock, Layers,
} from 'lucide-react';
import { SatData } from '@/lib/satellite';
import { getSunEciDirection } from '@/lib/astronomy';
import {
  describeLocation,
  GROUND_STATIONS,
  haversineKm,
  isEciSunlit,
} from '@/lib/geo-regions';

const DAY_MAP_URL = '/textures/earth_day.jpg';
const NIGHT_MAP_URL = '/textures/earth_night.jpg';
const TRACK_SAMPLES_PER_ORBIT = 600;
const TRACK_LOOKBACK = 0.06;
const TRACK_REBUILD_MS = 20000;
const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

interface LonLat {
  lon: number;
  lat: number;
}

interface TimedPoint extends LonLat {
  ms: number;
  sunlit: boolean;
}

interface SubPointResult extends LonLat {
  altKm: number;
  speedKmS: number;
  sunlit: boolean;
}

const projectX = (lon: number) => lon + 180;
const projectY = (lat: number) => 90 - lat;

interface TrackRun {
  points: LonLat[];
  sunlit: boolean;
}

/** Split a timed track into continuous SVG runs at both the antimeridian AND
 *  sunlit/eclipse transitions so sunlit and eclipsed arcs can be styled
 *  independently with zero stray horizontal lines. */
function splitTrackRuns(points: TimedPoint[]): TrackRun[] {
  const runs: TrackRun[] = [];
  let currentPts: LonLat[] = [];
  let currentSunlit = points[0]?.sunlit ?? true;

  const flush = () => {
    if (currentPts.length > 1) {
      runs.push({ points: currentPts, sunlit: currentSunlit });
    }
    currentPts = [];
  };

  for (let i = 0; i < points.length; i++) {
    const cur = points[i];
    if (i > 0) {
      const prev = points[i - 1];
      const d = cur.lon - prev.lon;

      // Dateline crossing
      if (Math.abs(d) > 180) {
        const exitLon = d < 0 ? 180 : -180;
        const shortSpan = 360 - Math.abs(d);
        const t = shortSpan > 1e-9 ? Math.abs(exitLon - prev.lon) / shortSpan : 0;
        const lat = prev.lat + t * (cur.lat - prev.lat);
        currentPts.push({ lon: exitLon, lat });
        flush();
        currentSunlit = cur.sunlit;
        currentPts.push({ lon: -exitLon, lat });
      } else if (cur.sunlit !== currentSunlit) {
        // Eclipse transition: join cleanly at midpoint
        const mid: LonLat = {
          lon: prev.lon + 0.5 * d,
          lat: prev.lat + 0.5 * (cur.lat - prev.lat),
        };
        currentPts.push(mid);
        flush();
        currentSunlit = cur.sunlit;
        currentPts.push(mid);
      }
    } else {
      currentSunlit = cur.sunlit;
    }
    currentPts.push({ lon: cur.lon, lat: cur.lat });
  }
  flush();
  return runs;
}

function toPath(run: LonLat[]): string {
  return run
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${projectX(p.lon).toFixed(2)} ${projectY(p.lat).toFixed(2)}`)
    .join(' ');
}

function subPoint(
  satrec: satellite.SatRec,
  date: Date,
  sunEci: { x: number; y: number; z: number },
  fixedGmst?: number
): SubPointResult | null {
  let pv: satellite.PositionAndVelocity;
  try {
    pv = satellite.propagate(satrec, date);
  } catch {
    return null;
  }
  const eci = pv.position as satellite.EciVec3<number>;
  if (!eci || typeof eci === 'boolean' || !isFinite(eci.x)) return null;
  const vel = pv.velocity as satellite.EciVec3<number>;
  const speedKmS =
    vel && typeof vel !== 'boolean' && isFinite(vel.x)
      ? Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z)
      : 0;

  const gd = satellite.eciToGeodetic(eci, fixedGmst !== undefined ? fixedGmst : satellite.gstime(date));
  const lat = satellite.degreesLat(gd.latitude);
  const lon = satellite.degreesLong(gd.longitude);
  if (!isFinite(lat) || !isFinite(lon)) return null;
  return {
    lat,
    lon,
    altKm: gd.height,
    speedKmS,
    sunlit: isEciSunlit(eci, sunEci),
  };
}

/** Angular radius of the visibility circle for a given minimum elevation angle (deg). */
function footprintHalfAngle(altKm: number, minElevDeg = 0): number {
  const re = EARTH_RADIUS_KM;
  const r = re + Math.max(altKm, 1);
  const el = minElevDeg * DEG;
  const cosRatio = Math.min(1, (re / r) * Math.cos(el));
  return Math.max(0, Math.acos(cosRatio) - el);
}

function footprintGeometry(
  centre: LonLat,
  altKm: number,
  minElevDeg = 0,
  segments = 96
): { d: string; wrapped: boolean; radiusKm: number } {
  const theta = footprintHalfAngle(altKm, minElevDeg);
  const thetaDeg = theta / DEG;
  const lat0 = centre.lat * DEG;
  const radiusKm = theta * EARTH_RADIUS_KM;

  if (theta <= 1e-4) {
    return { d: '', wrapped: false, radiusKm: 0 };
  }

  const ring: LonLat[] = [];
  for (let i = 0; i <= segments; i++) {
    const bearing = (i / segments) * 2 * Math.PI;
    const sinLat = Math.sin(lat0) * Math.cos(theta) + Math.cos(lat0) * Math.sin(theta) * Math.cos(bearing);
    const lat = Math.asin(Math.max(-1, Math.min(1, sinLat)));
    const dLon = Math.atan2(
      Math.sin(bearing) * Math.sin(theta) * Math.cos(lat0),
      Math.cos(theta) - Math.sin(lat0) * Math.sin(lat)
    );
    ring.push({ lat: lat / DEG, lon: centre.lon + dLon / DEG });
  }

  if (Math.abs(centre.lat) + thetaDeg >= 89.5) {
    const pole = centre.lat >= 0 ? 90 : -90;
    const sweep = ring
      .map((p) => ({ lat: p.lat, lon: ((((p.lon + 180) % 360) + 360) % 360) - 180 }))
      .sort((a, b) => a.lon - b.lon);
    return {
      d: `${toPath(sweep)} L360 ${projectY(pole)} L0 ${projectY(pole)} Z`,
      wrapped: false,
      radiusKm,
    };
  }

  return { d: `${toPath(ring)} Z`, wrapped: true, radiusKm };
}

function solarGeometry(date: Date): {
  nightPolygon: string;
  terminatorCurve: string;
  subSolar: LonLat;
} {
  const sun = getSunEciDirection(date);
  const decl = Math.asin(Math.max(-1, Math.min(1, sun.z)));
  const ra = Math.atan2(sun.y, sun.x);
  const subSolarLon = ((((ra - satellite.gstime(date)) * 180) / Math.PI + 540) % 360) - 180;
  const subSolarLat = decl / DEG;

  const tanDecl = Math.tan(decl) || 1e-6;
  const points: LonLat[] = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const h = ((lon - subSolarLon) * Math.PI) / 180;
    const lat = (Math.atan(-Math.cos(h) / tanDecl) * 180) / Math.PI;
    points.push({ lon, lat });
  }

  const nightPole = decl >= 0 ? -90 : 90;
  const terminatorCurve = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${projectX(p.lon).toFixed(2)} ${projectY(p.lat).toFixed(2)}`)
    .join(' ');
  return {
    nightPolygon: `${terminatorCurve} L360 ${projectY(nightPole)} L0 ${projectY(nightPole)} Z`,
    terminatorCurve,
    subSolar: { lon: subSolarLon, lat: subSolarLat },
  };
}

interface HoverReadout {
  lon: number;
  lat: number;
  etaMin: number | null;
  region: string;
  snapped: boolean;
}

function formatCoord(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
}

export function GroundTrack({
  sat,
  now,
  observer,
}: {
  sat: SatData;
  now: Date;
  observer: { lat: number; lon: number } | null;
}) {
  const orbitCount: 1 | 2 | 3 = 1;
  const [expanded, setExpanded] = useState(false);
  const [showStations, setShowStations] = useState(true);
  const [hover, setHover] = useState<HoverReadout | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const uid = useId().replace(/:/g, '');

  // Hide 3D drei <Html> scene labels while the fullscreen Wall Map is open
  useEffect(() => {
    if (!expanded) return;
    document.body.classList.add('scene-labels-hidden');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('scene-labels-hidden');
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const nowMs = now.getTime();
  const trackBucket = Math.floor(nowMs / TRACK_REBUILD_MS);

  const track = useMemo(() => {
    const anchor = trackBucket * TRACK_REBUILD_MS;
    const periodMin = sat.satrec.no > 0 ? (2 * Math.PI) / sat.satrec.no : 90;
    const periodMs = periodMin * 60000;
    const totalOrbits = orbitCount;
    const anchorDate = new Date(anchor);
    const sunEci = getSunEciDirection(anchorDate);
    // In 1x mode, project the instantaneous 3D orbital plane onto Earth (fixed GMST at anchor)
    // so the track forms a 100% seamless closed loop right through the satellite with zero gap/offset.
    // In 2x/3x modes, include Earth rotation over multiple orbits to show real westward precession.
    const fixedGmst = totalOrbits === 1 ? satellite.gstime(anchorDate) : undefined;
    const lookback = totalOrbits === 1 ? 0 : TRACK_LOOKBACK;
    const from = anchor - periodMs * lookback;
    const spanMs = periodMs * (totalOrbits + lookback);
    const totalSamples = Math.round(TRACK_SAMPLES_PER_ORBIT * (totalOrbits + lookback));

    const samples: TimedPoint[] = [];
    const stepDate = new Date(from);
    for (let i = 0; i <= totalSamples; i++) {
      const ms = from + (i / totalSamples) * spanMs;
      stepDate.setTime(ms);
      const p = subPoint(sat.satrec, stepDate, sunEci, fixedGmst);
      if (p) samples.push({ lon: p.lon, lat: p.lat, ms, sunlit: p.sunlit });
    }
    return { samples, periodMin, fromMs: from, spanMs, fixedGmst };
  }, [sat, trackBucket, orbitCount]);

  const model = useMemo(() => {
    const sunEci = getSunEciDirection(now);
    const gmstLive = orbitCount === 1 ? satellite.gstime(now) : undefined;
    const current = subPoint(sat.satrec, now, sunEci, gmstLive);
    // Short forward step for heading arrow (exact tangent to the displayed curve!)
    const ahead = subPoint(sat.satrec, new Date(nowMs + 15000), sunEci, gmstLive);

    const pastPts: TimedPoint[] = [];
    const futurePts: TimedPoint[] = [];
    const gmstNow = orbitCount === 1 ? satellite.gstime(now) : undefined;
    // Shift 1x cached track longitudes smoothly by the tiny live Earth rotation since anchor
    const dLonDeg =
      orbitCount === 1 && track.fixedGmst !== undefined && gmstNow !== undefined
        ? ((track.fixedGmst - gmstNow) * 180) / Math.PI
        : 0;
    const shiftLon = (lon: number) => ((((lon + dLonDeg + 180) % 360) + 360) % 360) - 180;

    for (const s of track.samples) {
      const pt = dLonDeg !== 0 ? { ...s, lon: shiftLon(s.lon) } : s;
      if (orbitCount === 1) {
        futurePts.push(pt);
      } else {
        (pt.ms <= nowMs ? pastPts : futurePts).push(pt);
      }
    }

    if (current) {
      const livePt: TimedPoint = {
        lon: current.lon,
        lat: current.lat,
        ms: nowMs,
        sunlit: current.sunlit,
      };
      if (orbitCount === 1) {
        // Re-order so the closed loop starts at `livePt`, sweeps 360° around the entire orbit,
        // and closes seamlessly right back onto `livePt` with ZERO gap!
        const after = futurePts.filter((p) => p.ms > nowMs);
        const before = futurePts.filter((p) => p.ms <= nowMs);
        futurePts.length = 0;
        futurePts.push(livePt, ...after, ...before, { ...livePt, ms: nowMs + track.periodMin * 60000 });
      } else {
        pastPts.push(livePt);
        futurePts.push(livePt);
        pastPts.sort((a, b) => a.ms - b.ms);
        futurePts.sort((a, b) => a.ms - b.ms);
      }
    }

    // Compute future time tick markers along the orbit
    const tickMinutes = orbitCount === 1 ? [15, 30, 45, 60] : [15, 30, 60, 90];
    const ticks: { label: string; lon: number; lat: number }[] = [];
    for (const m of tickMinutes) {
      const targetMs = nowMs + m * 60000;
      if (orbitCount > 1 && targetMs > track.fromMs + track.spanMs) continue;
      if (orbitCount === 1 && m >= track.periodMin * 0.9) continue;
      const tp = subPoint(sat.satrec, new Date(targetMs), sunEci, gmstNow);
      if (tp) ticks.push({ label: `+${m}m`, lon: tp.lon, lat: tp.lat });
    }

    // Heading angle in SVG space (degrees)
    let headingDeg: number | null = null;
    if (current && ahead) {
      let dLon = ahead.lon - current.lon;
      if (dLon > 180) dLon -= 360;
      else if (dLon < -180) dLon += 360;
      const dLat = ahead.lat - current.lat;
      if (Math.hypot(dLon, dLat) > 1e-4) {
        headingDeg = (Math.atan2(-dLat, dLon) * 180) / Math.PI;
      }
    }

    const footprint0 = current ? footprintGeometry(current, current.altKm, 0) : null;
    const footprint10 = current ? footprintGeometry(current, current.altKm, 10) : null;
    const solar = solarGeometry(now);
    const region = current ? describeLocation(current.lat, current.lon) : null;
    const distToObserverKm =
      current && observer ? haversineKm(observer.lat, observer.lon, current.lat, current.lon) : null;
    const inObserverSight =
      distToObserverKm !== null && footprint0 !== null && distToObserverKm <= footprint0.radiusKm;

    // Split short past wake into 5 fading chunks (0 -> 100% opacity toward satellite)
    const wakeChunks: { runs: TrackRun[]; opacity: number }[] = [];
    if (pastPts.length >= 2) {
      const steps = 5;
      for (let k = 0; k < steps; k++) {
        const i0 = Math.floor((k / steps) * (pastPts.length - 1));
        const i1 = Math.floor(((k + 1) / steps) * (pastPts.length - 1));
        if (i1 > i0) {
          wakeChunks.push({
            runs: splitTrackRuns(pastPts.slice(i0, i1 + 1)),
            opacity: 0.08 + ((k + 1) / steps) * 0.44,
          });
        }
      }
    }
    // Build progressive multi-pass forecast layers so 2x and 3x never tangle or cut off abruptly:
    // Pass 1 = full brightness + glow, Pass 2 = 42% subtle, Pass 3 = 22% ghost, with smooth fade-out tail!
    interface FutureLayer {
      runs: TrackRun[];
      opacity: number;
      width: number;
      glow: boolean;
    }
    const futureLayers: FutureLayer[] = [];
    if (orbitCount === 1) {
      futureLayers.push({
        runs: splitTrackRuns(futurePts),
        opacity: 0.96,
        width: 1.2,
        glow: true,
      });
    } else if (futurePts.length >= 2) {
      const periodMs = Math.max(1, track.periodMin * 60000);
      const totalSpanMs = orbitCount * periodMs;
      const fadeStartMs = nowMs + (orbitCount - 0.22) * periodMs;

      for (let pass = 0; pass < orbitCount; pass++) {
        const t0 = nowMs + pass * periodMs;
        const t1 = pass === orbitCount - 1 ? fadeStartMs : nowMs + (pass + 1) * periodMs;
        const seg = futurePts.filter((pt) => pt.ms >= t0 - 20000 && pt.ms <= t1 + 20000);
        if (seg.length >= 2) {
          futureLayers.push({
            runs: splitTrackRuns(seg),
            opacity: pass === 0 ? 0.95 : pass === 1 ? 0.42 : 0.22,
            width: pass === 0 ? 1.15 : pass === 1 ? 0.85 : 0.7,
            glow: pass === 0,
          });
        }
      }

      // Smooth 6-step fade-out tail at the end of the final forecast orbit (no abrupt cutoff!)
      const tailPts = futurePts.filter((pt) => pt.ms >= fadeStartMs - 15000 && pt.ms <= nowMs + totalSpanMs + 15000);
      if (tailPts.length >= 2) {
        const baseOp = orbitCount === 2 ? 0.40 : 0.22;
        const tailSteps = 6;
        for (let k = 0; k < tailSteps; k++) {
          const i0 = Math.floor((k / tailSteps) * (tailPts.length - 1));
          const i1 = Math.floor(((k + 1) / tailSteps) * (tailPts.length - 1));
          if (i1 > i0) {
            futureLayers.push({
              runs: splitTrackRuns(tailPts.slice(i0, i1 + 1)),
              opacity: baseOp * (1 - (k + 0.5) / tailSteps),
              width: orbitCount === 2 ? 0.8 : 0.65,
              glow: false,
            });
          }
        }
      }
    }

    return {
      past: splitTrackRuns(pastPts),
      wakeChunks,
      futureLayers,
      future: splitTrackRuns(futurePts),
      current,
      headingDeg,
      ticks,
      footprint0,
      footprint10,
      solar,
      region,
      distToObserverKm,
      inObserverSight,
      periodMin: track.periodMin,
      revsPerDay: track.periodMin > 0 ? 1440 / track.periodMin : 0,
    };
  }, [sat, now, nowMs, track, orbitCount, observer]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 360;
    const y = ((e.clientY - rect.top) / rect.height) * 180;
    const rawLon = Math.max(-180, Math.min(180, x - 180));
    const rawLat = Math.max(-90, Math.min(90, 90 - y));

    // Snap to nearest sample on the track if within 9 degrees
    let best: TimedPoint | null = null;
    let bestD2 = 81;
    for (const s of track.samples) {
      const dx = s.lon - rawLon;
      const dy = s.lat - rawLat;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = s;
      }
    }

    if (best) {
      setHover({
        lon: best.lon,
        lat: best.lat,
        etaMin: (best.ms - nowMs) / 60000,
        region: describeLocation(best.lat, best.lon).name,
        snapped: true,
      });
    } else {
      setHover({
        lon: rawLon,
        lat: rawLat,
        etaMin: null,
        region: describeLocation(rawLat, rawLon).name,
        snapped: false,
      });
    }
  };

  const renderMapSvg = (isWall: boolean) => {
    const clipId = `night-clip-${uid}-${isWall ? 'wall' : 'mini'}`;
    const glowId = `track-glow-${uid}-${isWall ? 'wall' : 'mini'}`;
    const strokeScale = isWall ? 0.72 : 1;

    return (
      <div className={`relative w-full aspect-[2/1] select-none ${isWall ? 'bg-[#02050d]' : ''}`}>
        {/* Day base layer */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={DAY_MAP_URL}
          alt=""
          aria-hidden
          className="absolute inset-0 w-full h-full object-fill opacity-85"
          draggable={false}
        />

        {/* Interactive SVG overlay with Night City-Lights composite */}
        <svg
          ref={svgRef}
          viewBox="0 0 360 180"
          preserveAspectRatio="none"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHover(null)}
          className="absolute inset-0 w-full h-full cursor-crosshair"
          role="img"
          aria-label={`Ground track of ${sat.name}`}
        >
          <defs>
            <clipPath id={clipId}>
              <path d={model.solar.nightPolygon} />
            </clipPath>
            <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.9" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Night side: dark shadow + glowing real Earth city lights clipped inside terminator */}
          <g clipPath={`url(#${clipId})`}>
            <rect x={0} y={0} width={360} height={180} fill="rgba(2, 6, 18, 0.78)" />
            <image
              href={NIGHT_MAP_URL}
              x={0}
              y={0}
              width={360}
              height={180}
              preserveAspectRatio="none"
              opacity={0.92}
              style={{ mixBlendMode: 'screen' }}
            />
          </g>

          {/* Soft golden-cyan atmospheric twilight rim along the terminator */}
          <path
            d={model.solar.terminatorCurve}
            fill="none"
            stroke="#fbbf24"
            strokeOpacity={0.32}
            strokeWidth={1.1 * strokeScale}
          />
          <path
            d={model.solar.terminatorCurve}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity={0.22}
            strokeWidth={2.8 * strokeScale}
          />

          {/* Graticule grid */}
          <g stroke="rgba(255,255,255,0.11)" strokeWidth={0.28 * strokeScale} fill="none">
            {/* Equator & Prime Meridian */}
            <line x1={0} y1={90} x2={360} y2={90} stroke="rgba(56,189,248,0.22)" strokeWidth={0.45 * strokeScale} />
            <line x1={180} y1={0} x2={180} y2={180} stroke="rgba(255,255,255,0.14)" />
            {/* Tropics / +/- 30 & 60 deg */}
            {[30, 60, 120, 150].map((y) => (
              <line key={`lat-${y}`} x1={0} y1={y} x2={360} y2={y} strokeDasharray="1.5 3" />
            ))}
            {[60, 120, 240, 300].map((x) => (
              <line key={`lon-${x}`} x1={x} y1={0} x2={x} y2={180} strokeDasharray="1.5 3" />
            ))}
          </g>

          {/* Wall-map coordinate labels */}
          {isWall && (
            <g fill="rgba(148,163,184,0.65)" fontSize={3.1} fontFamily="monospace">
              <text x={3} y={32}>60°N</text>
              <text x={3} y={62}>30°N</text>
              <text x={3} y={88.5} fill="rgba(56,189,248,0.8)">EQ</text>
              <text x={3} y={122}>30°S</text>
              <text x={3} y={152}>60°S</text>
              <text x={55} y={177}>120°W</text>
              <text x={115} y={177}>60°W</text>
              <text x={177} y={177}>0°</text>
              <text x={236} y={177}>60°E</text>
              <text x={295} y={177}>120°E</text>
            </g>
          )}

          {/* Ground stations overlay (in Wall Map mode) */}
          {isWall && showStations && (
            <g>
              {GROUND_STATIONS.map((gs) => {
                const gx = projectX(gs.lon);
                const gy = projectY(gs.lat);
                const color =
                  gs.network === 'DSN' ? '#fbbf24'
                  : gs.network === 'ESA' ? '#38bdf8'
                  : gs.network === 'KSAT' ? '#c084fc'
                  : '#94a3b8';
                return (
                  <g key={gs.id}>
                    <polygon
                      points={`${gx},${gy - 1.7} ${gx + 1.5},${gy + 1.3} ${gx - 1.5},${gy + 1.3}`}
                      fill={color}
                      fillOpacity={0.85}
                      stroke="#020617"
                      strokeWidth={0.3}
                    />
                    <text
                      x={gx + 2.4}
                      y={gy + 1}
                      fill={color}
                      fontSize={2.7}
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {gs.name}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Sub-solar point (Sun marker) */}
          <g transform={`translate(${projectX(model.solar.subSolar.lon)} ${projectY(model.solar.subSolar.lat)})`}>
            <circle r={4.2 * strokeScale} fill="#fbbf24" fillOpacity={0.14} />
            <circle r={2.2 * strokeScale} fill="#fde047" fillOpacity={0.35} />
            <circle r={1.1 * strokeScale} fill="#fef08a" stroke="#f59e0b" strokeWidth={0.4 * strokeScale} />
          </g>

          {/* Dual Horizon Footprints: 0° horizon + 10° usable radio-link cone */}
          {model.footprint0 &&
            (model.footprint0.wrapped ? [-360, 0, 360] : [0]).map((shift) => (
              <g key={`fp0-${shift}`} transform={`translate(${shift} 0)`}>
                <path
                  d={model.footprint0!.d}
                  fill={sat.color}
                  fillOpacity={0.11}
                  stroke={sat.color}
                  strokeOpacity={0.45}
                  strokeWidth={0.55 * strokeScale}
                />
                {model.footprint10 && model.footprint10.d && (
                  <path
                    d={model.footprint10.d}
                    fill="none"
                    stroke={sat.color}
                    strokeOpacity={0.32}
                    strokeWidth={0.4 * strokeScale}
                    strokeDasharray="1.8 1.8"
                  />
                )}
              </g>
            ))}

          {/* Short smooth-fading wake directly behind the satellite */}
          {model.wakeChunks.map((chunk, ci) =>
            chunk.runs.map((run, ri) => (
              <path
                key={`wake-${ci}-${ri}`}
                d={toPath(run.points)}
                fill="none"
                stroke={run.sunlit ? sat.color : '#a78bfa'}
                strokeOpacity={chunk.opacity}
                strokeWidth={0.95 * strokeScale}
                strokeLinecap="round"
              />
            ))
          )}

          {/* Future ground track (1x seamless closed loop; 2x/3x progressive forecast layers with smooth fade-out tail) */}
          {model.futureLayers.map((layer, li) =>
            layer.runs.map((run, ri) => (
              <path
                key={`next-${li}-${ri}`}
                d={toPath(run.points)}
                fill="none"
                stroke={run.sunlit ? sat.color : '#a78bfa'}
                strokeOpacity={run.sunlit ? layer.opacity : layer.opacity * 0.86}
                strokeWidth={(run.sunlit ? layer.width : layer.width * 0.92) * strokeScale}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={layer.glow && run.sunlit ? `url(#${glowId})` : undefined}
              />
            ))
          )}

          {/* Time tick markers along future track (+15m, +30m, +45m...) */}
          {model.ticks.map((t) => {
            const tx = projectX(t.lon);
            const ty = projectY(t.lat);
            return (
              <g key={t.label}>
                <circle
                  cx={tx}
                  cy={ty}
                  r={1.15 * strokeScale}
                  fill="#020617"
                  stroke={sat.color}
                  strokeWidth={0.55 * strokeScale}
                />
                <text
                  x={tx + 2.2 * strokeScale}
                  y={ty - 1.6 * strokeScale}
                  fill="#e2e8f0"
                  fontSize={isWall ? 3.1 : 3.6}
                  fontFamily="monospace"
                  fontWeight="bold"
                  stroke="#020617"
                  strokeWidth={0.65}
                  paintOrder="stroke"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Observer Sightline when satellite is above observer's horizon */}
          {observer && model.current && model.inObserverSight && Math.abs(observer.lon - model.current.lon) < 180 && (
            <line
              x1={projectX(observer.lon)}
              y1={projectY(observer.lat)}
              x2={projectX(model.current.lon)}
              y2={projectY(model.current.lat)}
              stroke="#34d399"
              strokeWidth={0.85 * strokeScale}
              strokeDasharray="2 1.5"
              strokeOpacity={0.9}
            />
          )}

          {/* Observer marker */}
          {observer && (
            <g>
              <circle
                cx={projectX(observer.lon)}
                cy={projectY(observer.lat)}
                r={(model.inObserverSight ? 3.8 : 2.5) * strokeScale}
                fill="#34d399"
                fillOpacity={model.inObserverSight ? 0.22 : 0.08}
                stroke="#34d399"
                strokeWidth={0.75 * strokeScale}
              />
              <circle
                cx={projectX(observer.lon)}
                cy={projectY(observer.lat)}
                r={1.0 * strokeScale}
                fill="#34d399"
              />
            </g>
          )}

          {/* Live Sub-Satellite Point + Velocity Heading Vector */}
          {model.current && (
            <g transform={`translate(${projectX(model.current.lon)} ${projectY(model.current.lat)})`}>
              <circle
                r={5.2 * strokeScale}
                fill={model.current.sunlit ? sat.color : '#a78bfa'}
                fillOpacity={0.18}
              />
              <circle
                r={3.0 * strokeScale}
                fill="none"
                stroke={model.current.sunlit ? sat.color : '#a78bfa'}
                strokeOpacity={0.65}
                strokeWidth={0.55 * strokeScale}
              />
              {model.headingDeg !== null && (
                <g transform={`rotate(${model.headingDeg})`}>
                  <polygon
                    points={`${4.6 * strokeScale},0 ${1.8 * strokeScale},${-1.5 * strokeScale} ${1.8 * strokeScale},${1.5 * strokeScale}`}
                    fill="#ffffff"
                    stroke={sat.color}
                    strokeWidth={0.35 * strokeScale}
                  />
                </g>
              )}
              <circle
                r={1.6 * strokeScale}
                fill="#ffffff"
                stroke={model.current.sunlit ? sat.color : '#a78bfa'}
                strokeWidth={0.85 * strokeScale}
              />
            </g>
          )}

          {/* Interactive hover tactical crosshair */}
          {hover && (
            <g pointerEvents="none">
              <line
                x1={projectX(hover.lon)}
                y1={0}
                x2={projectX(hover.lon)}
                y2={180}
                stroke="rgba(56,189,248,0.45)"
                strokeWidth={0.35 * strokeScale}
                strokeDasharray="1.5 1.5"
              />
              <line
                x1={0}
                y1={projectY(hover.lat)}
                x2={360}
                y2={projectY(hover.lat)}
                stroke="rgba(56,189,248,0.45)"
                strokeWidth={0.35 * strokeScale}
                strokeDasharray="1.5 1.5"
              />
              <circle
                cx={projectX(hover.lon)}
                cy={projectY(hover.lat)}
                r={(hover.snapped ? 2.2 : 1.4) * strokeScale}
                fill={hover.snapped ? '#38bdf8' : 'none'}
                fillOpacity={0.3}
                stroke="#38bdf8"
                strokeWidth={0.6 * strokeScale}
              />
            </g>
          )}
        </svg>

        {/* Top-left HUD pill: Orbit count selector + live sunlit badge */}
        <div className="absolute top-1.5 left-1.5 flex items-center gap-1 pointer-events-auto">


          {model.current && (
            <span
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md border backdrop-blur-md text-[8px] font-mono font-bold tracking-wider ${
                model.current.sunlit
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-indigo-500/25 border-indigo-400/40 text-indigo-200'
              }`}
              title={
                model.current.sunlit
                  ? 'Satellite is currently illuminated by direct sunlight'
                  : "Satellite is currently passing through Earth's shadow (eclipse)"
              }
            >
              {model.current.sunlit ? <Sun className="w-2.5 h-2.5" /> : <Moon className="w-2.5 h-2.5" />}
              {model.current.sunlit ? 'SUNLIT' : 'ECLIPSE'}
            </span>
          )}
        </div>

        {/* Top-right HUD action: Expand / Close Wall Map */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 pointer-events-auto">
          {isWall && (
            <button
              onClick={() => setShowStations((s) => !s)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md border backdrop-blur-md text-[9px] font-mono font-bold cursor-pointer transition-colors ${
                showStations
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-black/70 border-white/15 text-gray-400 hover:text-white'
              }`}
              title="Toggle NASA DSN & global ground stations"
            >
              <Radio className="w-3 h-3" /> STATIONS
            </button>
          )}
          <button
            onClick={() => setExpanded(!isWall)}
            className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-black/75 hover:bg-cyan-600/70 backdrop-blur-md border border-white/15 hover:border-cyan-400/60 text-gray-200 hover:text-white text-[8px] font-mono font-bold transition-colors cursor-pointer"
            title={isWall ? 'Exit Wall Map (Esc)' : 'Open Fullscreen Mission Control Wall Map'}
          >
            {isWall ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-2.5 h-2.5" />}
            {isWall ? 'CLOSE' : 'WALL MAP'}
          </button>
        </div>

        {/* Interactive hover floating readout pill */}
        {hover && (
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 pointer-events-none px-2 py-0.5 rounded-full bg-black/85 backdrop-blur-md border border-cyan-400/40 text-[8.5px] font-mono text-cyan-100 whitespace-nowrap shadow-lg flex items-center gap-1.5">
            <Compass className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
            <span>{formatCoord(hover.lat, hover.lon)}</span>
            <span className="text-gray-500">·</span>
            <span className="text-white font-bold">{hover.region}</span>
            {hover.etaMin !== null && (
              <>
                <span className="text-gray-500">·</span>
                <span className={hover.etaMin >= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                  T{hover.etaMin >= 0 ? '+' : ''}
                  {hover.etaMin.toFixed(1)}m
                </span>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* ================= COMPACT CARD VIEW (inside InfoCard) ================= */}
      <div className="rounded-xl overflow-hidden border border-white/15 bg-[#040812]/90 w-full max-w-[60vh] flex flex-col shadow-[0_0_25px_-10px_rgba(56,189,248,0.45)]">
        {renderMapSvg(false)}

        {/* Upgraded Mission Control Telemetry Ribbon ("نوار مسیر ماهواره") */}
        <div className="border-t border-white/10 bg-gradient-to-b from-white/[0.04] to-black/60 px-2.5 py-1.5 space-y-1 shrink-0 font-mono">
          {/* Row 1: Overflight Region + Live Coordinates */}
          <div className="flex items-center justify-between gap-2 text-[9.5px]">
            <span className="flex items-center gap-1.5 min-w-0 text-cyan-300 font-bold tracking-wide">
              <span
                className="w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: sat.color, boxShadow: `0 0 8px ${sat.color}` }}
              />
              <span className="truncate">
                {model.region ? `OVER ${model.region.name.toUpperCase()}` : 'GROUND TRACK'}
              </span>
            </span>
            {model.current ? (
              <span className="text-gray-200 tabular-nums shrink-0 font-semibold">
                {formatCoord(model.current.lat, model.current.lon)}
              </span>
            ) : (
              <span className="text-gray-500 shrink-0">No solution</span>
            )}
          </div>

          {/* Row 2: Live Orbital Dynamics & Observer Range */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[8.5px] text-gray-400">
            <div className="flex items-center gap-2">
              {model.current && (
                <>
                  <span>
                    ALT <b className="text-white tabular-nums">{model.current.altKm.toFixed(0)} km</b>
                  </span>
                  <span>
                    VEL <b className="text-cyan-200 tabular-nums">{model.current.speedKmS.toFixed(2)} km/s</b>
                  </span>
                </>
              )}
              <span>
                PER <b className="text-gray-200 tabular-nums">{model.periodMin >= 1 ? `${model.periodMin.toFixed(0)}m` : '—'}</b>
                {model.revsPerDay > 0 && (
                  <span className="text-gray-500"> ({model.revsPerDay.toFixed(1)}/d)</span>
                )}
              </span>
            </div>

            {model.distToObserverKm !== null ? (
              <span
                className={`flex items-center gap-1 font-bold tabular-nums ${
                  model.inObserverSight ? 'text-emerald-400' : 'text-gray-400'
                }`}
              >
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                {model.inObserverSight ? 'IN SIGHT · ' : ''}
                {Math.round(model.distToObserverKm).toLocaleString()} km
              </span>
            ) : (
              <span className="text-gray-500">
                {orbitCount} orbit{orbitCount > 1 ? 's' : ''} · hover to scrub
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ================= FULLSCREEN NASA MISSION CONTROL WALL MAP ================= */}
      {expanded && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] bg-[#02050d]/96 backdrop-blur-xl pointer-events-auto flex flex-col p-3 sm:p-5 overflow-y-auto custom-scrollbar animate-fade-in">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-3 h-3 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: sat.color, boxShadow: `0 0 14px ${sat.color}` }}
              />
              <div className="min-w-0">
                <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-cyan-400">
                  PIMX Mission Control · Live Orbital Wall Map
                </div>
                <h2 className="text-base sm:text-xl font-bold font-mono text-white truncate">
                  {sat.name}{' '}
                  <span className="text-xs font-normal text-gray-400">
                    ({sat.category} · {sat.band})
                  </span>
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="hidden md:flex items-center gap-3 text-gray-400 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-0.5 rounded-full" style={{ backgroundColor: sat.color }} /> Sunlit
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-0.5 rounded-full bg-violet-400" /> Eclipsed
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-300" /> Sub-Solar
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Observer
                </span>
              </span>
              <button
                onClick={() => setExpanded(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold cursor-pointer"
              >
                ESC · CLOSE
              </button>
            </div>
          </div>

          {/* Wall Map Canvas */}
          <div className="flex-1 min-h-0 flex items-center justify-center py-3">
            <div className="w-full max-w-6xl rounded-2xl overflow-hidden border border-cyan-400/25 shadow-[0_0_60px_-15px_rgba(56,189,248,0.45)]">
              {renderMapSvg(true)}
            </div>
          </div>

          {/* Bottom Mission Control Telemetry Deck */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-white/10 shrink-0 font-mono">
            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                <Compass className="w-3 h-3 text-cyan-400" /> Overflight
              </div>
              <div className="text-xs font-bold text-cyan-200 truncate mt-0.5">
                {model.region?.name ?? '—'}
              </div>
              <div className="text-[9px] text-gray-400 tabular-nums">
                {model.current ? formatCoord(model.current.lat, model.current.lon) : '—'}
              </div>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                <Satellite className="w-3 h-3 text-blue-400" /> Altitude
              </div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {model.current ? `${model.current.altKm.toFixed(1)} km` : '—'}
              </div>
              <div className="text-[9px] text-gray-400">{sat.band} Regime</div>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                <Gauge className="w-3 h-3 text-emerald-400" /> Velocity
              </div>
              <div className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                {model.current ? `${model.current.speedKmS.toFixed(2)} km/s` : '—'}
              </div>
              <div className="text-[9px] text-gray-400 tabular-nums">
                {model.current ? `${Math.round(model.current.speedKmS * 3600).toLocaleString()} km/h` : '—'}
              </div>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Period
              </div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {model.periodMin.toFixed(1)} min
              </div>
              <div className="text-[9px] text-gray-400 tabular-nums">
                {model.revsPerDay.toFixed(2)} orbits / day
              </div>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                <Layers className="w-3 h-3 text-violet-400" /> Horizon Radius
              </div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {model.footprint0 ? `${Math.round(model.footprint0.radiusKm).toLocaleString()} km` : '—'}
              </div>
              <div className="text-[9px] text-gray-400">
                {model.footprint10 ? `10° cone: ${Math.round(model.footprint10.radiusKm).toLocaleString()} km` : '—'}
              </div>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2">
              <div className="text-[9px] text-gray-500 uppercase flex items-center gap-1">
                {model.current?.sunlit ? (
                  <Sun className="w-3 h-3 text-amber-400" />
                ) : (
                  <Moon className="w-3 h-3 text-indigo-400" />
                )}{' '}
                Illumination
              </div>
              <div
                className={`text-sm font-bold mt-0.5 ${
                  model.current?.sunlit ? 'text-amber-300' : 'text-indigo-300'
                }`}
              >
                {model.current ? (model.current.sunlit ? 'IN SUNLIGHT' : 'IN UMBRA') : '—'}
              </div>
              <div className="text-[9px] text-gray-400 truncate">
                {model.distToObserverKm !== null
                  ? `Range: ${Math.round(model.distToObserverKm).toLocaleString()} km`
                  : 'Observer not set'}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
