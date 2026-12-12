// Live Orbital Outposts & NASA Deep Space Network (DSN) status engine.
// Computes real-time Earth-rotation local solar times for the three real
// DSN antenna complexes (Goldstone, Madrid, Canberra) spaced ~120° apart.

export interface DsnComplex {
  id: 'goldstone' | 'madrid' | 'canberra';
  code: string;
  name: string;
  location: string;
  lon: number;
  lat: number;
  timeZone: string;
  dish70m: string;
  accent: string;
  assignedProbes: string[];
}

export const DSN_COMPLEXES: DsnComplex[] = [
  {
    id: 'goldstone',
    code: 'GDSCC',
    name: 'Goldstone',
    location: 'Mojave Desert, California',
    lon: -116.89,
    lat: 35.4267,
    timeZone: 'America/Los_Angeles',
    dish70m: 'DSS-14 (70m) + 4×34m BWG',
    accent: '#38bdf8',
    assignedProbes: ['Voyager 1', 'JWST', 'Juno', 'Psyche', 'OSIRIS-APEX'],
  },
  {
    id: 'madrid',
    code: 'MDSCC',
    name: 'Madrid',
    location: 'Robledo de Chavela, Spain',
    lon: -4.2481,
    lat: 40.4314,
    timeZone: 'Europe/Madrid',
    dish70m: 'DSS-63 (70m) + 5×34m BWG',
    accent: '#f59e0b',
    assignedProbes: [
      'Parker Solar Probe',
      'Mars Reconnaissance Orbiter',
      'Europa Clipper',
      'New Horizons',
      'Lucy',
    ],
  },
  {
    id: 'canberra',
    code: 'CDSCC',
    name: 'Canberra',
    location: 'Tidbinbilla, Australia',
    lon: 148.9817,
    lat: -35.4014,
    timeZone: 'Australia/Sydney',
    dish70m: 'DSS-43 (70m) + 3×34m BWG',
    accent: '#34d399',
    assignedProbes: ['Voyager 2', 'Voyager 1', 'Psyche', 'New Horizons', 'MAVEN'],
  },
];

export interface OutpostSpec {
  id: 'iss' | 'tiangong' | 'hubble';
  name: string;
  shortName: string;
  matchTokens: string[];
  agency: string;
  massTons: number;
  wingspanM: number;
  volumeM3: number;
  crewCapacity: number;
  firstModuleYear: number;
  accent: string;
}

export const ORBITAL_OUTPOSTS: OutpostSpec[] = [
  {
    id: 'iss',
    name: 'International Space Station',
    shortName: 'ISS (ZARYA)',
    matchTokens: ['ISS (ZARYA)', 'ISS', 'ZARYA'],
    agency: 'NASA · Roscosmos · ESA · JAXA · CSA',
    massTons: 450,
    wingspanM: 109,
    volumeM3: 916,
    crewCapacity: 7,
    firstModuleYear: 1998,
    accent: '#38bdf8',
  },
  {
    id: 'tiangong',
    name: 'Tiangong Space Station',
    shortName: 'TIANGONG (CSS)',
    matchTokens: ['CSS (TIANHE)', 'TIANHE', 'TIANGONG'],
    agency: 'CNSA / CMSA (China)',
    massTons: 100,
    wingspanM: 55,
    volumeM3: 340,
    crewCapacity: 3,
    firstModuleYear: 2021,
    accent: '#f59e0b',
  },
  {
    id: 'hubble',
    name: 'Hubble Space Telescope',
    shortName: 'HST (HUBBLE)',
    matchTokens: ['HST', 'HUBBLE'],
    agency: 'NASA · ESA',
    massTons: 11.1,
    wingspanM: 13.2,
    volumeM3: 45,
    crewCapacity: 0,
    firstModuleYear: 1990,
    accent: '#a855f7',
  },
];

/** Compute local solar hour (0..24) at a given longitude for a UTC Date. */
export function getLocalSolarHour(date: Date, lonDeg: number): number {
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return (((utcHours + lonDeg / 15) % 24) + 24) % 24;
}

export function formatLightTime(km: number): string {
  const sec = km / 299792.458;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${Math.floor(sec % 60)}s`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}
