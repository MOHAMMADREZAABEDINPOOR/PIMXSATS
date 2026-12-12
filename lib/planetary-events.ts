// Solar System Planetary Alignments, Live Heliocentric Orrery & Comprehensive Astronomical Events Calendar (2026–2035).
// Uses real JPL heliocentric ephemeris (lib/astronomy.ts) synchronized with simulated time,
// with strict finite-number guards so SVG attributes never receive NaN.

import { PLANETS, PlanetInfo } from '@/lib/solar-system';
import { getPlanetHeliocentric } from '@/lib/astronomy';

export interface PlanetAlignmentMetrics {
  planet: PlanetInfo;
  helioAngleRad: number;
  helioXAu: number;
  helioYAu: number;
  earthDistAu: number;
  earthDistMillionKm: number;
  lightTimeMinutes: number;
  elongationDeg: number;
  phaseLabel:
    | 'Opposition'
    | 'Conjunction'
    | 'Eastern Elongation'
    | 'Western Elongation'
    | 'Quadrature'
    | 'Home World';
  phaseAccent: string;
}

export type EventCategory =
  | 'Eclipse'
  | 'Opposition'
  | 'Flyby / Mission'
  | 'Alignment'
  | 'Meteor Shower'
  | 'Comet / Transit';

export interface AstronomicalEvent {
  id: string;
  dateIso: string;
  dateLabel: string;
  title: string;
  category: EventCategory;
  bodyName: string;
  accent: string;
  description: string;
}

const AU_KM = 149597870.7;
const C_KM_MIN = 299792.458 * 60;

function safeFinite(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Real JPL heliocentric ecliptic position (AU) & longitude (radians) at a given Date. */
export function getPlanetHelioCoords(
  planet: PlanetInfo,
  date: Date
): { x: number; y: number; angleRad: number } {
  try {
    const pos = getPlanetHeliocentric(planet.name, date);
    const x = pos ? safeFinite(pos.x, planet.orbitAu) : planet.orbitAu;
    const y = pos ? safeFinite(pos.y, 0) : 0;
    const angleRad = safeFinite(Math.atan2(y, x), 0);
    return { x, y, angleRad };
  } catch {
    return { x: planet.orbitAu, y: 0, angleRad: 0 };
  }
}

/** Compute live Earth-relative distances, light-time, elongation, and phase for all 8 planets. */
export function computeSolarAlignments(date: Date): PlanetAlignmentMetrics[] {
  const safeDate =
    date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
  const earth = PLANETS.find((p) => p.name === 'Earth')!;
  const earthPos = getPlanetHelioCoords(earth, safeDate);
  const ex = earthPos.x;
  const ey = earthPos.y;
  const earthR = Math.max(0.01, Math.hypot(ex, ey));

  return PLANETS.map((planet) => {
    const { x, y, angleRad } = getPlanetHelioCoords(planet, safeDate);

    if (planet.name === 'Earth') {
      return {
        planet,
        helioAngleRad: angleRad,
        helioXAu: x,
        helioYAu: y,
        earthDistAu: 0,
        earthDistMillionKm: 0,
        lightTimeMinutes: 0,
        elongationDeg: 0,
        phaseLabel: 'Home World',
        phaseAccent: '#38bdf8',
      };
    }

    const dx = x - ex;
    const dy = y - ey;
    const distAu = safeFinite(Math.hypot(dx, dy), Math.abs(planet.orbitAu - 1));
    const distKm = distAu * AU_KM;
    const lightTimeMinutes = distKm / C_KM_MIN;

    const dot =
      (-ex * dx + -ey * dy) /
      Math.max(1e-6, earthR * Math.max(1e-6, distAu));
    const clampedDot = Math.max(-1, Math.min(1, safeFinite(dot, 0)));
    const elongationDeg = safeFinite((Math.acos(clampedDot) * 180) / Math.PI, 0);
    const cross = -ex * dy - -ey * dx;

    let phaseLabel: PlanetAlignmentMetrics['phaseLabel'] = 'Quadrature';
    let phaseAccent = '#94a3b8';

    if (elongationDeg >= 158) {
      phaseLabel = 'Opposition';
      phaseAccent = '#22c55e';
    } else if (elongationDeg <= 20) {
      phaseLabel = 'Conjunction';
      phaseAccent = '#ef4444';
    } else if (elongationDeg >= 75 && elongationDeg <= 105) {
      phaseLabel = 'Quadrature';
      phaseAccent = '#a855f7';
    } else if (cross > 0) {
      phaseLabel = 'Eastern Elongation';
      phaseAccent = '#38bdf8';
    } else {
      phaseLabel = 'Western Elongation';
      phaseAccent = '#f59e0b';
    }

    return {
      planet,
      helioAngleRad: angleRad,
      helioXAu: x,
      helioYAu: y,
      earthDistAu: distAu,
      earthDistMillionKm: distKm / 1e6,
      lightTimeMinutes,
      elongationDeg,
      phaseLabel,
      phaseAccent,
    };
  });
}

/** 36 Major Real Astronomical, Eclipse, Meteor Shower & Deep-Space Mission Events (2026–2035) */
export const ASTRONOMICAL_EVENTS: AstronomicalEvent[] = [
  // 2026
  {
    id: 'lunar-eclipse-2026-mar',
    dateIso: '2026-03-03T11:33:00Z',
    dateLabel: 'Mar 03, 2026',
    title: 'Total Lunar Eclipse (Blood Moon)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#ef4444',
    description: 'Earth’s umbra turns the Moon deep crimson for 58 minutes, visible across Asia, Australia, the Pacific, and western North America.',
  },
  {
    id: 'artemis-ii-2026',
    dateIso: '2026-04-15T14:00:00Z',
    dateLabel: 'Apr 2026',
    title: 'NASA Artemis II Crewed Lunar Flyby',
    category: 'Flyby / Mission',
    bodyName: 'Earth',
    accent: '#38bdf8',
    description: 'Four astronauts aboard Orion loop around the far side of the Moon — humanity’s farthest flight from Earth since Apollo 17.',
  },
  {
    id: 'venus-jupiter-2026',
    dateIso: '2026-06-09T20:00:00Z',
    dateLabel: 'Jun 09, 2026',
    title: 'Venus–Jupiter Dazzling Evening Conjunction',
    category: 'Alignment',
    bodyName: 'Venus',
    accent: '#fbbf24',
    description: 'The two brightest planets in the night sky pass within 1.2° of each other in the western twilight sky.',
  },
  {
    id: 'eclipse-2026-aug',
    dateIso: '2026-08-12T17:46:00Z',
    dateLabel: 'Aug 12, 2026',
    title: 'Total Solar Eclipse (Greenland, Iceland & Spain)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Moon’s umbral shadow sweeps across the Arctic, Iceland, and northern Spain with up to 2m 18s of totality.',
  },
  {
    id: 'perseids-2026',
    dateIso: '2026-08-13T02:00:00Z',
    dateLabel: 'Aug 13, 2026',
    title: 'Perseid Meteor Shower Peak (New Moon Dark Skies)',
    category: 'Meteor Shower',
    bodyName: 'Earth',
    accent: '#34d399',
    description: 'Ideal moonless conditions for up to 100 meteors/hour from Comet 109P/Swift-Tuttle, peaking the night after the 2026 solar eclipse.',
  },
  {
    id: 'neptune-opp-2026',
    dateIso: '2026-09-25T23:00:00Z',
    dateLabel: 'Sep 25, 2026',
    title: 'Neptune Opposition at 28.9 AU',
    category: 'Opposition',
    bodyName: 'Neptune',
    accent: '#60a5fa',
    description: 'The outermost ice giant reaches peak annual brightness and stays visible all night through binoculars and telescopes.',
  },
  {
    id: 'saturn-opp-2026',
    dateIso: '2026-10-04T12:00:00Z',
    dateLabel: 'Oct 04, 2026',
    title: 'Saturn Opposition — Rings Opening Post-Equinox',
    category: 'Opposition',
    bodyName: 'Saturn',
    accent: '#eab308',
    description: 'Saturn stands directly opposite the Sun from Earth at 8.43 AU, shining at its brightest with southern ring tilt opening.',
  },
  {
    id: 'bepicolombo-2026',
    dateIso: '2026-11-21T12:00:00Z',
    dateLabel: 'Nov 2026',
    title: 'ESA/JAXA BepiColombo Mercury Orbit Insertion',
    category: 'Flyby / Mission',
    bodyName: 'Mercury',
    accent: '#a8a29e',
    description: 'After 9 planetary gravity assists, dual European and Japanese orbiters enter science orbits around Mercury.',
  },
  {
    id: 'uranus-opp-2026',
    dateIso: '2026-11-25T20:00:00Z',
    dateLabel: 'Nov 25, 2026',
    title: 'Uranus Opposition in Taurus',
    category: 'Opposition',
    bodyName: 'Uranus',
    accent: '#67e8f9',
    description: 'Uranus reaches closest approach (~18.48 AU) near the Pleiades, glowing at magnitude +5.6.',
  },
  {
    id: 'geminids-2026',
    dateIso: '2026-12-14T03:00:00Z',
    dateLabel: 'Dec 14, 2026',
    title: 'Geminid Meteor Shower Peak (120+ ZHR)',
    category: 'Meteor Shower',
    bodyName: 'Earth',
    accent: '#34d399',
    description: 'Year’s richest meteor shower originating from rock-comet asteroid 3200 Phaethon, producing bright multi-colored fireballs.',
  },
  {
    id: 'hera-didymos-2026',
    dateIso: '2026-12-28T12:00:00Z',
    dateLabel: 'Dec 2026',
    title: 'ESA Hera Arrives at Binary Asteroid Didymos',
    category: 'Flyby / Mission',
    bodyName: 'Mars',
    accent: '#c084fc',
    description: 'First detailed post-impact crime-scene survey of Dimorphos following NASA’s DART planetary defense deflection.',
  },

  // 2027
  {
    id: 'eclipse-2027-feb',
    dateIso: '2027-02-06T16:00:00Z',
    dateLabel: 'Feb 06, 2027',
    title: 'Annular Solar Eclipse ("Ring of Fire")',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Dramatic 7m 51s annular ring of fire crosses Chile, Argentina, the South Atlantic, and West Africa.',
  },
  {
    id: 'jupiter-opp-2027',
    dateIso: '2027-02-10T20:00:00Z',
    dateLabel: 'Feb 10, 2027',
    title: 'Jupiter Opposition at Peak Brightness',
    category: 'Opposition',
    bodyName: 'Jupiter',
    accent: '#fb923c',
    description: 'Jupiter reaches closest annual approach (~4.34 AU), ideal for viewing the Great Red Spot & Galilean moons.',
  },
  {
    id: 'mars-opp-2027',
    dateIso: '2027-02-19T14:00:00Z',
    dateLabel: 'Feb 19, 2027',
    title: 'Mars Opposition & Launch Window Peak',
    category: 'Opposition',
    bodyName: 'Mars',
    accent: '#ef4444',
    description: 'Earth overtakes Mars in orbit at ~0.68 AU — prime geometry for high-bandwidth Mars surface communications.',
  },
  {
    id: 'eclipse-2027-aug',
    dateIso: '2027-08-02T10:07:00Z',
    dateLabel: 'Aug 02, 2027',
    title: 'Great North African & Red Sea Total Solar Eclipse (6m 23s)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Longest total solar eclipse on land until 2114! Sweeps Gibraltar, Tunisia, Libya, Luxor (Egypt), Saudi Arabia & Yemen.',
  },
  {
    id: 'lucy-eurybates-2027',
    dateIso: '2027-08-12T12:00:00Z',
    dateLabel: 'Aug 12, 2027',
    title: 'NASA Lucy First Jupiter Trojan Flyby (3548 Eurybates)',
    category: 'Flyby / Mission',
    bodyName: 'Jupiter',
    accent: '#38bdf8',
    description: 'First spacecraft in history to explore the primordial L4 Trojan asteroid swarm leading Jupiter in orbit.',
  },
  {
    id: 'saturn-opp-2027',
    dateIso: '2027-10-18T08:00:00Z',
    dateLabel: 'Oct 18, 2027',
    title: 'Saturn Opposition in Pisces',
    category: 'Opposition',
    bodyName: 'Saturn',
    accent: '#eab308',
    description: 'Saturn reaches peak brightness (mag +0.2) with its iconic ring system tilted 10° toward Earth.',
  },

  // 2028
  {
    id: 'eclipse-2028-jan',
    dateIso: '2028-01-26T15:08:00Z',
    dateLabel: 'Jan 26, 2028',
    title: 'Annular Solar Eclipse (Galápagos, Amazon & Spain)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: '10m 27s long annular eclipse sweeping Ecuador, Peru, Brazil, Portugal, and Spain at sunset.',
  },
  {
    id: 'jupiter-opp-2028',
    dateIso: '2028-03-13T16:00:00Z',
    dateLabel: 'Mar 13, 2028',
    title: 'Jupiter Opposition in Virgo',
    category: 'Opposition',
    bodyName: 'Jupiter',
    accent: '#fb923c',
    description: 'Gas giant shines at magnitude -2.5 all night with Europa and Ganymede shadow transits.',
  },
  {
    id: 'eclipse-2028-jul',
    dateIso: '2028-07-22T02:56:00Z',
    dateLabel: 'Jul 22, 2028',
    title: 'Great Australian & Sydney Total Solar Eclipse (5m 10s)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Path of totality cuts directly across Western Australia, Uluru, Sydney Harbour, and New Zealand’s South Island.',
  },
  {
    id: 'dragonfly-launch-2028',
    dateIso: '2028-07-15T12:00:00Z',
    dateLabel: 'Jul 2028',
    title: 'NASA Dragonfly Nuclear Quadcopter Launch to Titan',
    category: 'Flyby / Mission',
    bodyName: 'Saturn',
    accent: '#fbbf24',
    description: 'Car-sized rotorcraft launches aboard Falcon Heavy to fly through Saturn’s moon Titan’s dense nitrogen skies.',
  },
  {
    id: 'lunar-eclipse-2028-dec',
    dateIso: '2028-12-31T16:52:00Z',
    dateLabel: 'Dec 31, 2028',
    title: 'New Year’s Eve Total Lunar Eclipse',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#ef4444',
    description: 'Rare Blue Moon & New Year’s Eve total lunar eclipse (71 min totality) visible across Europe, Iran, Asia, and Australia.',
  },

  // 2029
  {
    id: 'mars-opp-2029',
    dateIso: '2029-03-25T09:00:00Z',
    dateLabel: 'Mar 25, 2029',
    title: 'Mars Opposition in Virgo (~0.65 AU)',
    category: 'Opposition',
    bodyName: 'Mars',
    accent: '#ef4444',
    description: 'Mars gleams bright red-orange at magnitude -1.2, offering prime telescope detail of Syrtis Major and polar ice caps.',
  },
  {
    id: 'apophis-2029',
    dateIso: '2029-04-13T21:46:00Z',
    dateLabel: 'Apr 13, 2029',
    title: 'Asteroid 99942 Apophis Historic Earth Flyby (31,600 km)',
    category: 'Flyby / Mission',
    bodyName: 'Earth',
    accent: '#ec4899',
    description: '370m asteroid passes inside the geostationary satellite belt — visible to the naked eye across Europe, Africa & Western Asia!',
  },
  {
    id: 'lunar-eclipse-2029-jun',
    dateIso: '2029-06-26T03:22:00Z',
    dateLabel: 'Jun 26, 2029',
    title: 'Longest Century Total Lunar Eclipse (102 Minutes)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#ef4444',
    description: 'Nearly central passage through Earth’s umbral shadow producing 1h 42m of Blood Moon totality over the Americas & Europe.',
  },
  {
    id: 'psyche-arrival-2029',
    dateIso: '2029-08-15T12:00:00Z',
    dateLabel: 'Aug 15, 2029',
    title: 'NASA Psyche Arrives at Metal Asteroid 16 Psyche',
    category: 'Flyby / Mission',
    bodyName: 'Mars',
    accent: '#38bdf8',
    description: 'Solar-electric spacecraft enters orbit around the exposed iron-nickel planetary core 16 Psyche in the Main Belt.',
  },
  {
    id: 'lunar-eclipse-2029-dec',
    dateIso: '2029-12-20T22:42:00Z',
    dateLabel: 'Dec 20, 2029',
    title: 'Winter Solstice Total Lunar Eclipse',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#ef4444',
    description: 'Total lunar eclipse visible across Europe, Middle East, Africa, and the Americas.',
  },

  // 2030
  {
    id: 'europa-clipper-2030',
    dateIso: '2030-04-11T12:00:00Z',
    dateLabel: 'Apr 11, 2030',
    title: 'NASA Europa Clipper Enters Jupiter Orbit',
    category: 'Flyby / Mission',
    bodyName: 'Jupiter',
    accent: '#22d3ee',
    description: 'NASA’s largest planetary probe begins nearly 50 close flybys to map Europa’s subsurface ocean and ice shell.',
  },
  {
    id: 'eclipse-2030-jun',
    dateIso: '2030-06-01T06:29:00Z',
    dateLabel: 'Jun 01, 2030',
    title: 'Annular Solar Eclipse (Mediterranean, Russia & Japan)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Ring of Fire sweeps North Africa, Greece, Turkey, southern Russia, China, and Hokkaido.',
  },
  {
    id: 'eclipse-2030-nov',
    dateIso: '2030-11-25T06:51:00Z',
    dateLabel: 'Nov 25, 2030',
    title: 'Total Solar Eclipse (Southern Africa & South Australia)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: '3m 44s of totality stretching from Namibia, Botswana & South Africa across the Indian Ocean to Adelaide.',
  },

  // 2031–2035
  {
    id: 'mars-opp-2031',
    dateIso: '2031-05-04T12:00:00Z',
    dateLabel: 'May 04, 2031',
    title: 'Mars Close Opposition (~0.56 AU)',
    category: 'Opposition',
    bodyName: 'Mars',
    accent: '#ef4444',
    description: 'Favorable perihelic approach bringing Mars significantly closer and brighter (mag -1.8).',
  },
  {
    id: 'juice-jupiter-2031',
    dateIso: '2031-07-21T12:00:00Z',
    dateLabel: 'Jul 2031',
    title: 'ESA JUICE Enters Jupiter & Ganymede System',
    category: 'Flyby / Mission',
    bodyName: 'Jupiter',
    accent: '#a855f7',
    description: 'European flagship enters Jupiter orbit before becoming the first spacecraft ever to orbit a moon other than Earth’s (Ganymede).',
  },
  {
    id: 'mercury-transit-2032',
    dateIso: '2032-11-13T08:54:00Z',
    dateLabel: 'Nov 13, 2032',
    title: 'Rare Transit of Mercury Across the Sun',
    category: 'Comet / Transit',
    bodyName: 'Mercury',
    accent: '#a8a29e',
    description: 'First Mercury solar transit since 2019! Mercury silhouettes directly across the Sun’s disk for 4h 30m (visible across Europe, Iran, Africa & Asia).',
  },
  {
    id: 'mars-opp-2033',
    dateIso: '2033-06-28T06:00:00Z',
    dateLabel: 'Jun 28, 2033',
    title: 'Mars Perihelic Super-Opposition (0.42 AU)',
    category: 'Opposition',
    bodyName: 'Mars',
    accent: '#ef4444',
    description: 'Mars approaches within 63 million km of Earth, shining at dazzling magnitude -2.4 — best Mars view since 2020.',
  },
  {
    id: 'eclipse-2034-mar',
    dateIso: '2034-03-20T10:18:00Z',
    dateLabel: 'Mar 20, 2034',
    title: 'Nowruz Total Solar Eclipse (Africa, Egypt, Iran & India)',
    category: 'Eclipse',
    bodyName: 'Earth',
    accent: '#f59e0b',
    description: 'Spectacular 4m 09s total solar eclipse occurring on Nowruz (Spring Equinox), crossing Nigeria, Egypt, Saudi Arabia, southern Iran (Shiraz/Bandar Abbas), Pakistan, and China!',
  },
  {
    id: 'mars-super-2035',
    dateIso: '2035-09-15T12:00:00Z',
    dateLabel: 'Sep 15, 2035',
    title: 'Mars Grand Perihelic Opposition (0.38 AU)',
    category: 'Opposition',
    bodyName: 'Mars',
    accent: '#ef4444',
    description: 'Closest Earth–Mars alignment of the decade (56.9 million km), prime window for crewed Mars mission architecture.',
  },
];
