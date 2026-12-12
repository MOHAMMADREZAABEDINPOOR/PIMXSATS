// Real astrodynamics & Hohmann orbital transfer calculator for the Orbital Lab.
// Expanded with 12 real-world rocket & electric/nuclear engines and 12 orbital presets.
// All physics use standard Earth gravitational parameter (WGS-84 / IAU).

export const MU_EARTH = 398600.4418; // km^3 / s^2
export const R_EARTH_KM = 6371.0;
export const G0 = 9.80665; // m / s^2

export interface EngineSpec {
  id: string;
  name: string;
  ispSec: number;
  thrustLabel: string;
  accent: string;
}

export const ROCKET_ENGINES: EngineSpec[] = [
  { id: 'merlin', name: 'Merlin 1D Vac', ispSec: 348, thrustLabel: 'RP-1 / LOX · SpaceX', accent: '#38bdf8' },
  { id: 'raptor', name: 'Raptor 3 Vac', ispSec: 380, thrustLabel: 'CH₄ / LOX · Starship', accent: '#f59e0b' },
  { id: 'be4', name: 'BE-4 (Blue Origin)', ispSec: 340, thrustLabel: 'CH₄ / LOX · New Glenn', accent: '#60a5fa' },
  { id: 'rs25', name: 'RS-25 (SSME)', ispSec: 452, thrustLabel: 'LH₂ / LOX · SLS', accent: '#a855f7' },
  { id: 'rl10', name: 'RL10C-1 Centaur', ispSec: 454, thrustLabel: 'LH₂ / LOX · Deep Space', accent: '#22d3ee' },
  { id: 'rd180', name: 'RD-180', ispSec: 338, thrustLabel: 'RP-1 / LOX · Atlas V', accent: '#fb923c' },
  { id: 'vulcain', name: 'Vulcain 2.1', ispSec: 434, thrustLabel: 'LH₂ / LOX · Ariane 6', accent: '#c084fc' },
  { id: 'yf100', name: 'YF-100K', ispSec: 335, thrustLabel: 'RP-1 / LOX · Long March', accent: '#ef4444' },
  { id: 'rutherford', name: 'Rutherford Vac', ispSec: 343, thrustLabel: 'Electric-Pump RP-1 · Electron', accent: '#ec4899' },
  { id: 'ntr', name: 'DRACO Nuclear Thermal', ispSec: 900, thrustLabel: 'LH₂ Fission · NASA/DARPA', accent: '#eab308' },
  { id: 'ion', name: 'Hall Ion Thruster', ispSec: 2100, thrustLabel: 'Xenon / Krypton Electric', accent: '#34d399' },
  { id: 'nextc', name: 'NEXT-C Gridded Ion', ispSec: 4190, thrustLabel: 'Deep-Space Xenon · DART', accent: '#10b981' },
];

export interface OrbitPreset {
  id: string;
  label: string;
  desc: string;
  startAltKm: number;
  targetAltKm: number;
}

export const ORBIT_PRESETS: OrbitPreset[] = [
  { id: 'iss-boost', label: 'LEO → ISS', desc: '200 km parking to 420 km ISS orbit', startAltKm: 200, targetAltKm: 420 },
  { id: 'tiangong', label: 'LEO → Tiangong', desc: '200 km launch to 390 km CSS altitude', startAltKm: 200, targetAltKm: 390 },
  { id: 'hubble', label: 'LEO → Hubble', desc: '250 km deploy to 535 km telescope orbit', startAltKm: 250, targetAltKm: 535 },
  { id: 'starlink', label: 'LEO → Starlink', desc: '250 km deploy to 550 km operational shell', startAltKm: 250, targetAltKm: 550 },
  { id: 'sso', label: 'LEO → Polar SSO', desc: '250 km to 705 km Sun-Synchronous Earth Obs', startAltKm: 250, targetAltKm: 705 },
  { id: 'oneweb', label: 'LEO → OneWeb', desc: '300 km to 1,200 km broadband shell', startAltKm: 300, targetAltKm: 1200 },
  { id: 'gps', label: 'LEO → GPS (MEO)', desc: '300 km LEO to 20,200 km navigation shell', startAltKm: 300, targetAltKm: 20200 },
  { id: 'galileo', label: 'LEO → Galileo', desc: '300 km LEO to 23,222 km European MEO', startAltKm: 300, targetAltKm: 23222 },
  { id: 'gto', label: 'LEO → GEO', desc: 'Classic 200 km to 35,786 km geostationary transfer', startAltKm: 200, targetAltKm: 35786 },
  { id: 'graveyard', label: 'GEO → Graveyard', desc: '35,786 km to 36,100 km end-of-life disposal', startAltKm: 35786, targetAltKm: 36100 },
  { id: 'lunar-tli', label: 'LEO → Moon (TLI)', desc: '200 km LEO to 384,400 km lunar distance', startAltKm: 200, targetAltKm: 384400 },
  { id: 'iss-deorbit', label: 'ISS → Re-entry', desc: '420 km down to 80 km atmospheric interface', startAltKm: 420, targetAltKm: 80 },
];

export interface HohmannResult {
  r1Km: number;
  r2Km: number;
  aTransferKm: number;
  eccentricity: number;
  v1CircKmS: number;
  v2CircKmS: number;
  vTransferPerigeeKmS: number;
  vTransferApogeeKmS: number;
  deltaV1Ms: number;
  deltaV2Ms: number;
  totalDeltaVMs: number;
  transferTimeSec: number;
  period1Min: number;
  period2Min: number;
  escapeVel1KmS: number;
  propellantFraction: number;
  decayEstimate: string;
}

export function computeHohmannTransfer(
  startAltKm: number,
  targetAltKm: number,
  ispSec: number
): HohmannResult {
  const r1 = R_EARTH_KM + Math.max(80, startAltKm);
  const r2 = R_EARTH_KM + Math.max(80, targetAltKm);
  const aT = (r1 + r2) / 2;

  const v1Circ = Math.sqrt(MU_EARTH / r1);
  const v2Circ = Math.sqrt(MU_EARTH / r2);

  const vAtR1 = Math.sqrt(MU_EARTH * (2 / r1 - 1 / aT));
  const vAtR2 = Math.sqrt(MU_EARTH * (2 / r2 - 1 / aT));

  const dv1KmS = Math.abs(vAtR1 - v1Circ);
  const dv2KmS = Math.abs(v2Circ - vAtR2);
  const totalDvKmS = dv1KmS + dv2KmS;

  const transferTimeSec = Math.PI * Math.sqrt(Math.pow(aT, 3) / MU_EARTH);
  const period1Min = (2 * Math.PI * Math.sqrt(Math.pow(r1, 3) / MU_EARTH)) / 60;
  const period2Min = (2 * Math.PI * Math.sqrt(Math.pow(r2, 3) / MU_EARTH)) / 60;

  const ecc = Math.abs(r2 - r1) / (r1 + r2);
  const escapeVel1KmS = Math.sqrt((2 * MU_EARTH) / r1);

  const totalDvMs = totalDvKmS * 1000;
  const ve = Math.max(1, ispSec * G0);
  const propellantFraction = 1 - Math.exp(-totalDvMs / ve);

  const minAlt = Math.min(startAltKm, targetAltKm);
  let decayEstimate: string;
  if (minAlt < 160) decayEstimate = '< 24 hours (immediate re-entry)';
  else if (minAlt < 250) decayEstimate = '~1–4 weeks';
  else if (minAlt < 380) decayEstimate = '~3–12 months';
  else if (minAlt < 500) decayEstimate = '~2–7 years';
  else if (minAlt < 700) decayEstimate = '~25–60 years';
  else if (minAlt < 1000) decayEstimate = '100+ years';
  else decayEstimate = 'Millennia (negligible drag)';

  return {
    r1Km: r1,
    r2Km: r2,
    aTransferKm: aT,
    eccentricity: ecc,
    v1CircKmS: v1Circ,
    v2CircKmS: v2Circ,
    vTransferPerigeeKmS: Math.max(vAtR1, vAtR2),
    vTransferApogeeKmS: Math.min(vAtR1, vAtR2),
    deltaV1Ms: dv1KmS * 1000,
    deltaV2Ms: dv2KmS * 1000,
    totalDeltaVMs: totalDvMs,
    transferTimeSec,
    period1Min,
    period2Min,
    escapeVel1KmS,
    propellantFraction,
    decayEstimate,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)} s`;
  const mins = seconds / 60;
  if (mins < 90) return `${mins.toFixed(1)} min`;
  const hrs = mins / 60;
  if (hrs < 48) return `${hrs.toFixed(2)} hr`;
  return `${(hrs / 24).toFixed(1)} days`;
}
