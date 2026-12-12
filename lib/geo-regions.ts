// Coarse geographic overflight resolver, spherical distance math,
// Earth-shadow eclipse detection, and real ground station network.
// Zero external dependencies or network requests — pure deterministic geometry.

export interface GeoRegion {
  name: string;
  kind: 'land' | 'ocean' | 'polar';
}

export interface GroundStation {
  id: string;
  name: string;
  network: 'DSN' | 'ESA' | 'KSAT' | 'REGIONAL';
  lat: number;
  lon: number;
  country: string;
}

export const GROUND_STATIONS: GroundStation[] = [
  { id: 'gdscc', name: 'Goldstone DSN', network: 'DSN', lat: 35.4267, lon: -116.89, country: 'USA' },
  { id: 'mdscc', name: 'Madrid DSN', network: 'DSN', lat: 40.4314, lon: -4.2481, country: 'Spain' },
  { id: 'cdscc', name: 'Canberra DSN', network: 'DSN', lat: -35.4014, lon: 148.9817, country: 'Australia' },
  { id: 'kourou', name: 'Kourou', network: 'ESA', lat: 5.2514, lon: -52.8047, country: 'French Guiana' },
  { id: 'svalsat', name: 'Svalbard', network: 'KSAT', lat: 78.2298, lon: 15.4078, country: 'Norway' },
  { id: 'baikonur', name: 'Baikonur', network: 'REGIONAL', lat: 45.9646, lon: 63.3052, country: 'Kazakhstan' },
  { id: 'mahdasht', name: 'Mahdasht', network: 'REGIONAL', lat: 35.73, lon: 50.81, country: 'Iran' },
  { id: 'ksc', name: 'Kennedy SC', network: 'REGIONAL', lat: 28.5729, lon: -80.649, country: 'USA' },
];

interface RegionBox {
  name: string;
  kind: 'land' | 'ocean' | 'polar';
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
}

// Ordered from specific recognizable regions to broad continents, then oceans.
const REGION_BOXES: RegionBox[] = [
  // Polar caps
  { name: 'Antarctica', kind: 'polar', latMin: -90, latMax: -66, lonMin: -180, lonMax: 180 },
  { name: 'Arctic Circle', kind: 'polar', latMin: 72, latMax: 90, lonMin: -180, lonMax: 180 },

  // High-interest regional zones
  { name: 'Iran / Persian Gulf', kind: 'land', latMin: 24, latMax: 40, lonMin: 44, lonMax: 63.5 },
  { name: 'Arabian Peninsula', kind: 'land', latMin: 12, latMax: 32, lonMin: 34, lonMax: 60 },
  { name: 'Turkey / Levant', kind: 'land', latMin: 31, latMax: 42.5, lonMin: 26, lonMax: 44 },
  { name: 'Mediterranean Sea', kind: 'ocean', latMin: 30, latMax: 43, lonMin: -5, lonMax: 35 },
  { name: 'Western Europe', kind: 'land', latMin: 36, latMax: 60, lonMin: -10, lonMax: 18 },
  { name: 'Eastern Europe', kind: 'land', latMin: 43, latMax: 65, lonMin: 18, lonMax: 45 },
  { name: 'Scandinavia', kind: 'land', latMin: 56, latMax: 72, lonMin: 4, lonMax: 32 },
  { name: 'Japan / Korean Peninsula', kind: 'land', latMin: 30, latMax: 46, lonMin: 124, lonMax: 147 },
  { name: 'China / East Asia', kind: 'land', latMin: 18, latMax: 52, lonMin: 75, lonMax: 135 },
  { name: 'India / South Asia', kind: 'land', latMin: 6, latMax: 35, lonMin: 63.5, lonMax: 92 },
  { name: 'Southeast Asia', kind: 'land', latMin: -10, latMax: 22, lonMin: 92, lonMax: 141 },
  { name: 'Central Asia', kind: 'land', latMin: 36, latMax: 55, lonMin: 46, lonMax: 87 },
  { name: 'Siberia / Russia', kind: 'land', latMin: 50, latMax: 72, lonMin: 45, lonMax: 180 },

  // Africa
  { name: 'North Africa / Sahara', kind: 'land', latMin: 15, latMax: 36, lonMin: -17, lonMax: 35 },
  { name: 'West Africa', kind: 'land', latMin: 4, latMax: 18, lonMin: -18, lonMax: 16 },
  { name: 'East Africa', kind: 'land', latMin: -12, latMax: 15, lonMin: 28, lonMax: 52 },
  { name: 'Central Africa', kind: 'land', latMin: -12, latMax: 15, lonMin: 8, lonMax: 28 },
  { name: 'Southern Africa', kind: 'land', latMin: -35, latMax: -12, lonMin: 11, lonMax: 41 },

  // Americas
  { name: 'North America (West)', kind: 'land', latMin: 24, latMax: 68, lonMin: -140, lonMax: -102 },
  { name: 'North America (East)', kind: 'land', latMin: 24, latMax: 62, lonMin: -102, lonMax: -52 },
  { name: 'Alaska / Bering', kind: 'land', latMin: 54, latMax: 72, lonMin: -170, lonMax: -130 },
  { name: 'Greenland', kind: 'polar', latMin: 59, latMax: 84, lonMin: -73, lonMax: -12 },
  { name: 'Central America / Caribbean', kind: 'land', latMin: 7, latMax: 25, lonMin: -115, lonMax: -59 },
  { name: 'Amazon / Northern South America', kind: 'land', latMin: -18, latMax: 12, lonMin: -82, lonMax: -34 },
  { name: 'Southern South America', kind: 'land', latMin: -56, latMax: -18, lonMin: -76, lonMax: -48 },

  // Oceania
  { name: 'Australia', kind: 'land', latMin: -44, latMax: -10, lonMin: 112, lonMax: 155 },
  { name: 'New Zealand / Tasman', kind: 'land', latMin: -48, latMax: -33, lonMin: 164, lonMax: 180 },
];

/** Fast, deterministic description of what region or ocean lies under (lat, lon). */
export function describeLocation(lat: number, lon: number): GeoRegion {
  for (const box of REGION_BOXES) {
    if (lat >= box.latMin && lat <= box.latMax && lon >= box.lonMin && lon <= box.lonMax) {
      return { name: box.name, kind: box.kind };
    }
  }
  // Ocean fallback by hemisphere & longitude band
  if (lat <= -52) return { name: 'Southern Ocean', kind: 'ocean' };
  if (lon >= 20 && lon <= 146 && lat < 30) return { name: 'Indian Ocean', kind: 'ocean' };
  if (lon >= -75 && lon <= 20) {
    return { name: lat >= 0 ? 'North Atlantic Ocean' : 'South Atlantic Ocean', kind: 'ocean' };
  }
  return { name: lat >= 0 ? 'North Pacific Ocean' : 'South Pacific Ocean', kind: 'ocean' };
}

const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

/** Great-circle surface distance between two lat/lon points in km. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG;
  const dLon = (lon2 - lon1) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Cylindrical Earth-shadow model: returns true when the satellite at ECI
 * position `posKm` is illuminated by the Sun (sun direction unit vector `sunDir`).
 */
export function isEciSunlit(
  posKm: { x: number; y: number; z: number },
  sunDir: { x: number; y: number; z: number }
): boolean {
  const dot = posKm.x * sunDir.x + posKm.y * sunDir.y + posKm.z * sunDir.z;
  // On the sunward hemisphere of Earth: always sunlit
  if (dot >= 0) return true;
  // On the anti-solar side: check perpendicular distance from Earth-Sun axis
  const r2 = posKm.x * posKm.x + posKm.y * posKm.y + posKm.z * posKm.z;
  const perp2 = r2 - dot * dot;
  return perp2 > EARTH_RADIUS_KM * EARTH_RADIUS_KM;
}
