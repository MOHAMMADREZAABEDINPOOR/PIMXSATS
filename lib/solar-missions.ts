// Deep Solar System physics, planetary environments, interplanetary Hohmann
// transfer calculator, 16 major ocean worlds & moons, and 14 dwarf planets / cosmic belts.

import { AU_KM, getPlanetHeliocentric } from './astronomy';

export const MU_SUN = 1.3271244e11; // km^3 / s^2

export interface GasComponent {
  gas: string;
  pct: number;
  color: string;
}

export interface PlanetEnvironment {
  name: string;
  color: string;
  gravityMs2: number;
  escapeVelKmS: number;
  meanTempC: number;
  dayHours: number; // negative = retrograde
  yearDays: number;
  orbitAu: number;
  radiusKm: number;
  moonsCount: number;
  atmosphereLabel: string;
  atmosphere: GasComponent[];
  extremeFact: string;
}

export const PLANET_ENVIRONMENTS: PlanetEnvironment[] = [
  {
    name: 'Mercury',
    color: '#a8a29e',
    gravityMs2: 3.7,
    escapeVelKmS: 4.25,
    meanTempC: 167,
    dayHours: 1407.6,
    yearDays: 87.97,
    orbitAu: 0.387,
    radiusKm: 2440,
    moonsCount: 0,
    atmosphereLabel: 'Trace exosphere',
    atmosphere: [
      { gas: 'O₂', pct: 42, color: '#38bdf8' },
      { gas: 'Na', pct: 29, color: '#fbbf24' },
      { gas: 'H₂', pct: 22, color: '#c084fc' },
      { gas: 'He', pct: 7, color: '#94a3b8' },
    ],
    extremeFact: 'Wildest temperature swing: +430°C day to -180°C night.',
  },
  {
    name: 'Venus',
    color: '#fbbf24',
    gravityMs2: 8.87,
    escapeVelKmS: 10.36,
    meanTempC: 464,
    dayHours: -5832.5,
    yearDays: 224.7,
    orbitAu: 0.723,
    radiusKm: 6052,
    moonsCount: 0,
    atmosphereLabel: '92 bar crushing CO₂',
    atmosphere: [
      { gas: 'CO₂', pct: 96.5, color: '#f97316' },
      { gas: 'N₂', pct: 3.5, color: '#60a5fa' },
    ],
    extremeFact: 'Hottest planet in the Solar System — hot enough to melt lead, and rotates backwards.',
  },
  {
    name: 'Earth',
    color: '#38bdf8',
    gravityMs2: 9.81,
    escapeVelKmS: 11.19,
    meanTempC: 15,
    dayHours: 23.93,
    yearDays: 365.25,
    orbitAu: 1.0,
    radiusKm: 6371,
    moonsCount: 1,
    atmosphereLabel: '1.0 bar breathable N₂/O₂',
    atmosphere: [
      { gas: 'N₂', pct: 78, color: '#60a5fa' },
      { gas: 'O₂', pct: 21, color: '#34d399' },
      { gas: 'Ar/CO₂', pct: 1, color: '#94a3b8' },
    ],
    extremeFact: 'Only known world with liquid surface oceans, plate tectonics, and life.',
  },
  {
    name: 'Mars',
    color: '#f87171',
    gravityMs2: 3.72,
    escapeVelKmS: 5.03,
    meanTempC: -63,
    dayHours: 24.62,
    yearDays: 686.98,
    orbitAu: 1.524,
    radiusKm: 3390,
    moonsCount: 2,
    atmosphereLabel: '0.006 bar thin CO₂',
    atmosphere: [
      { gas: 'CO₂', pct: 95.3, color: '#f87171' },
      { gas: 'N₂', pct: 2.7, color: '#60a5fa' },
      { gas: 'Ar', pct: 2.0, color: '#94a3b8' },
    ],
    extremeFact: 'Home to Olympus Mons (21.9 km tall) and Valles Marineris (4,000 km canyon).',
  },
  {
    name: 'Jupiter',
    color: '#fdba74',
    gravityMs2: 24.79,
    escapeVelKmS: 59.5,
    meanTempC: -110,
    dayHours: 9.93,
    yearDays: 4332.6,
    orbitAu: 5.203,
    radiusKm: 69911,
    moonsCount: 95,
    atmosphereLabel: 'Deep H₂/He gas giant',
    atmosphere: [
      { gas: 'H₂', pct: 89.8, color: '#fbbf24' },
      { gas: 'He', pct: 10.2, color: '#c084fc' },
    ],
    extremeFact: 'Fastest-spinning planet (9h 55m day) with the Earth-swallowing Great Red Spot.',
  },
  {
    name: 'Saturn',
    color: '#fde047',
    gravityMs2: 10.44,
    escapeVelKmS: 35.5,
    meanTempC: -140,
    dayHours: 10.66,
    yearDays: 10759,
    orbitAu: 9.537,
    radiusKm: 58232,
    moonsCount: 146,
    atmosphereLabel: 'H₂/He + icy ring system',
    atmosphere: [
      { gas: 'H₂', pct: 96.3, color: '#fde047' },
      { gas: 'He', pct: 3.7, color: '#c084fc' },
    ],
    extremeFact: 'Less dense than liquid water (0.687 g/cm³) and crowned by a hexagonal north-pole jet stream.',
  },
  {
    name: 'Uranus',
    color: '#67e8f9',
    gravityMs2: 8.69,
    escapeVelKmS: 21.3,
    meanTempC: -195,
    dayHours: -17.24,
    yearDays: 30687,
    orbitAu: 19.19,
    radiusKm: 25362,
    moonsCount: 28,
    atmosphereLabel: 'H₂/He/CH₄ ice giant',
    atmosphere: [
      { gas: 'H₂', pct: 82.5, color: '#67e8f9' },
      { gas: 'He', pct: 15.2, color: '#c084fc' },
      { gas: 'CH₄', pct: 2.3, color: '#38bdf8' },
    ],
    extremeFact: 'Rolls on its side at a 97.8° axial tilt — each pole gets 42 years of continuous sunlight.',
  },
  {
    name: 'Neptune',
    color: '#60a5fa',
    gravityMs2: 11.15,
    escapeVelKmS: 23.5,
    meanTempC: -201,
    dayHours: 16.11,
    yearDays: 60190,
    orbitAu: 30.07,
    radiusKm: 24622,
    moonsCount: 16,
    atmosphereLabel: 'Supersonic CH₄ winds',
    atmosphere: [
      { gas: 'H₂', pct: 80, color: '#60a5fa' },
      { gas: 'He', pct: 19, color: '#c084fc' },
      { gas: 'CH₄', pct: 1, color: '#38bdf8' },
    ],
    extremeFact: 'Fastest winds in the Solar System — roaring up to 2,100 km/h (Mach 1.7!).',
  },
];

export interface InterplanetaryTransfer {
  from: PlanetEnvironment;
  to: PlanetEnvironment;
  currentDistAu: number;
  currentDistKm: number;
  lightTimeSec: number;
  transferDays: number;
  dvDepartKmS: number;
  dvArriveKmS: number;
  totalDvKmS: number;
  synodicDays: number;
}

export function computeInterplanetaryTransfer(
  fromName: string,
  toName: string,
  date: Date
): InterplanetaryTransfer {
  const from =
    PLANET_ENVIRONMENTS.find((p) => p.name === fromName) ?? PLANET_ENVIRONMENTS[2];
  const to =
    PLANET_ENVIRONMENTS.find((p) => p.name === toName) ?? PLANET_ENVIRONMENTS[3];

  const posA = getPlanetHeliocentric(from.name, date);
  const posB = getPlanetHeliocentric(to.name, date);
  const currentDistAu =
    posA && posB
      ? Math.hypot(
          posA.x - posB.x,
          posA.y - posB.y,
          posA.z - posB.z
        )
      : Math.abs(from.orbitAu - to.orbitAu);
  const currentDistKm = currentDistAu * AU_KM;
  const lightTimeSec = currentDistKm / 299792.458;

  const r1 = from.orbitAu * AU_KM;
  const r2 = to.orbitAu * AU_KM;
  const aT = (r1 + r2) / 2;

  const v1 = Math.sqrt(MU_SUN / r1);
  const v2 = Math.sqrt(MU_SUN / r2);
  const vT1 = Math.sqrt(MU_SUN * (2 / r1 - 1 / aT));
  const vT2 = Math.sqrt(MU_SUN * (2 / r2 - 1 / aT));

  const dvDepartKmS = Math.abs(vT1 - v1);
  const dvArriveKmS = Math.abs(v2 - vT2);
  const totalDvKmS = dvDepartKmS + dvArriveKmS;

  const transferSec = Math.PI * Math.sqrt(Math.pow(aT, 3) / MU_SUN);
  const transferDays = transferSec / 86400;

  const invSyn = Math.abs(1 / from.yearDays - 1 / to.yearDays);
  const synodicDays = invSyn > 1e-9 ? 1 / invSyn : 0;

  return {
    from,
    to,
    currentDistAu,
    currentDistKm,
    lightTimeSec,
    transferDays,
    dvDepartKmS,
    dvArriveKmS,
    totalDvKmS,
    synodicDays,
  };
}

export interface OceanMoon {
  name: string;
  planet: string;
  radiusKm: number;
  oceanStatus: string;
  habitabilityPct: number;
  accent: string;
  highlight: string;
}

export const OCEAN_MOONS: OceanMoon[] = [
  {
    name: 'Enceladus',
    planet: 'Saturn',
    radiusKm: 252,
    oceanStatus: 'Active hydrothermal geysers erupting into space',
    habitabilityPct: 95,
    accent: '#67e8f9',
    highlight: 'Cassini flew straight through its plumes and detected water, organics, phosphorus, and molecular H₂.',
  },
  {
    name: 'Europa',
    planet: 'Jupiter',
    radiusKm: 1561,
    oceanStatus: 'Global subsurface salty ocean (2× Earth’s water)',
    habitabilityPct: 92,
    accent: '#38bdf8',
    highlight: 'Target of NASA’s Europa Clipper mission — tidal flexing heats a rocky seafloor.',
  },
  {
    name: 'Titan',
    planet: 'Saturn',
    radiusKm: 2575,
    oceanStatus: 'Surface methane lakes + deep underground water ocean',
    habitabilityPct: 84,
    accent: '#fbbf24',
    highlight: 'Only moon with a dense nitrogen atmosphere (1.45 bar) — destination of NASA’s Dragonfly drone.',
  },
  {
    name: 'Ganymede',
    planet: 'Jupiter',
    radiusKm: 2634,
    oceanStatus: 'Layered internal ocean + own intrinsic magnetosphere',
    habitabilityPct: 76,
    accent: '#a78bfa',
    highlight: 'Largest moon in the Solar System — bigger than Mercury; primary target of ESA’s JUICE orbiter.',
  },
  {
    name: 'Callisto',
    planet: 'Jupiter',
    radiusKm: 2410,
    oceanStatus: 'Likely salty ocean ~150 km below ancient cratered ice',
    habitabilityPct: 68,
    accent: '#94a3b8',
    highlight: 'Orbits outside Jupiter’s lethal radiation belt, making it the safest site for a future human base.',
  },
  {
    name: 'Mimas',
    planet: 'Saturn',
    radiusKm: 198,
    oceanStatus: 'Young global subsurface ocean discovered in 2024!',
    habitabilityPct: 62,
    accent: '#22d3ee',
    highlight: 'Despite its "Death Star" cratered face, Cassini orbital wobble proved a fresh liquid ocean 20–30 km down.',
  },
  {
    name: 'Triton',
    planet: 'Neptune',
    radiusKm: 1353,
    oceanStatus: 'Nitrogen geysers + probable subsurface ammonia ocean',
    habitabilityPct: 58,
    accent: '#60a5fa',
    highlight: 'Orbits backwards (retrograde) — a captured Kuiper Belt twin of Pluto with active cryovolcanism.',
  },
  {
    name: 'Ariel',
    planet: 'Uranus',
    radiusKm: 579,
    oceanStatus: 'Candidate subsurface ocean + young tectonic canyons',
    habitabilityPct: 52,
    accent: '#34d399',
    highlight: 'JWST found abundant CO₂ ice deposits likely upwelling from an interior ocean.',
  },
  {
    name: 'Miranda',
    planet: 'Uranus',
    radiusKm: 236,
    oceanStatus: 'Recent geological resurfacing & probable remnant ocean',
    habitabilityPct: 48,
    accent: '#67e8f9',
    highlight: 'Home to Verona Rupes — a 20 km sheer ice cliff, the tallest cliff in the Solar System!',
  },
  {
    name: 'Titania',
    planet: 'Uranus',
    radiusKm: 788,
    oceanStatus: 'Possible thin salty liquid layer warmed by radiogenic heat',
    habitabilityPct: 46,
    accent: '#38bdf8',
    highlight: 'Largest moon of Uranus, scarred by 1,500 km fault valleys formed as its interior froze and expanded.',
  },
  {
    name: 'Oberon',
    planet: 'Uranus',
    radiusKm: 761,
    oceanStatus: 'Possible deep ammonia-water boundary layer',
    habitabilityPct: 42,
    accent: '#a855f7',
    highlight: 'Outermost major moon of Uranus with dark carbon-rich crater floors and a 6 km mountain.',
  },
  {
    name: 'Dione',
    planet: 'Saturn',
    radiusKm: 561,
    oceanStatus: 'Suspected subsurface ocean ~100 km beneath bright ice cliffs',
    habitabilityPct: 50,
    accent: '#cbd5e1',
    highlight: 'Crisscrossed by glowing tectonic ice chasms ("wispy terrain") hundreds of meters tall.',
  },
  {
    name: 'Rhea',
    planet: 'Saturn',
    radiusKm: 764,
    oceanStatus: 'Frozen ice-rock body with tenuous O₂/CO₂ exosphere',
    habitabilityPct: 28,
    accent: '#94a3b8',
    highlight: 'Saturn’s second-largest moon, heavily cratered and reflecting bright water-ice ejecta.',
  },
  {
    name: 'Iapetus',
    planet: 'Saturn',
    radiusKm: 735,
    oceanStatus: 'Frozen walnut-shaped world with 20 km equatorial ridge',
    habitabilityPct: 20,
    accent: '#f59e0b',
    highlight: 'Two-tone moon: one hemisphere dark as coal, the other bright as fresh snow.',
  },
  {
    name: 'Io',
    planet: 'Jupiter',
    radiusKm: 1821,
    oceanStatus: 'Global magma ocean (400+ active volcanoes)',
    habitabilityPct: 12,
    accent: '#f97316',
    highlight: 'Most volcanically active body in the Solar System, resurfaced constantly by sulfur plumes.',
  },
  {
    name: 'Moon (Luna)',
    planet: 'Earth',
    radiusKm: 1737,
    oceanStatus: 'Permanently shadowed polar craters hold water-ice reserves',
    habitabilityPct: 35,
    accent: '#e2e8f0',
    highlight: 'Target of Artemis & Chang’e south-pole bases; stabilizes Earth’s axial tilt and ocean tides.',
  },
];

export interface CosmicZone {
  name: string;
  kind: 'Dwarf Planet' | 'Belt / Frontier';
  distanceAu: string;
  lightTime: string;
  accent: string;
  fact: string;
}

export const COSMIC_ZONES: CosmicZone[] = [
  {
    name: 'Inner Heliosphere & Solar Corona',
    kind: 'Belt / Frontier',
    distanceAu: '0.04 – 0.4 AU',
    lightTime: '20 sec – 3.3 min',
    accent: '#fbbf24',
    fact: 'Explored directly by Parker Solar Probe diving to just 6.1 million km from the Sun’s surface.',
  },
  {
    name: 'Earth–Moon Cislunar & Sun–Earth L2',
    kind: 'Belt / Frontier',
    distanceAu: '1.00 – 1.01 AU',
    lightTime: '1.3 sec – 5.0 sec',
    accent: '#38bdf8',
    fact: 'Home to ISS, Tiangong, Lunar Gateway NRHO, plus JWST, Euclid, and Gaia 1.5 million km behind Earth.',
  },
  {
    name: 'Main Asteroid Belt & Dwarf Planet Ceres',
    kind: 'Belt / Frontier',
    distanceAu: '2.2 – 3.2 AU',
    lightTime: '18 – 27 min',
    accent: '#94a3b8',
    fact: 'Between Mars and Jupiter. Holds millions of rocky & metallic remnants including Ceres (939 km), Vesta, Pallas & 16 Psyche.',
  },
  {
    name: 'Jupiter Trojan Swarms (L4 & L5)',
    kind: 'Belt / Frontier',
    distanceAu: '5.2 AU (±60°)',
    lightTime: '43 min',
    accent: '#fb923c',
    fact: 'Two giant primordial asteroid clouds trapped 60° ahead of and behind Jupiter — target of NASA’s Lucy mission (2027–2033).',
  },
  {
    name: 'Centaurs & Ringed Chariklo',
    kind: 'Belt / Frontier',
    distanceAu: '5.5 – 30 AU',
    lightTime: '46 min – 4.1 hr',
    accent: '#a855f7',
    fact: 'Unstable icy asteroid-comet hybrids weaving between the giant planets, including ringed 10199 Chariklo and 2060 Chiron.',
  },
  {
    name: 'Pluto & Charon Binary System',
    kind: 'Dwarf Planet',
    distanceAu: '39.5 AU (avg)',
    lightTime: '5.5 hours',
    accent: '#fbbf24',
    fact: 'Visited by New Horizons in 2015: revealed convecting nitrogen glaciers (Sputnik Planitia), water-ice mountains & blue hazes.',
  },
  {
    name: 'Classical Kuiper Belt (Arrokoth · Quaoar)',
    kind: 'Belt / Frontier',
    distanceAu: '30 – 50 AU',
    lightTime: '4.1 – 6.9 hours',
    accent: '#38bdf8',
    fact: 'Vast icy ring beyond Neptune preserving hundreds of thousands of frozen planetesimals from Solar System birth.',
  },
  {
    name: 'Haumea & Makemake',
    kind: 'Dwarf Planet',
    distanceAu: '43 – 45.5 AU',
    lightTime: '6.0 – 6.3 hours',
    accent: '#22d3ee',
    fact: 'Haumea spins every 3.9 hours with a crystalline ice ring; Makemake is the second-brightest Kuiper world with methane frost.',
  },
  {
    name: 'Gonggong & Orcus',
    kind: 'Dwarf Planet',
    distanceAu: '39 – 67 AU',
    lightTime: '5.4 – 9.3 hours',
    accent: '#ef4444',
    fact: 'Major trans-Neptunian dwarf planets with large moons (Xiangliu & Vanth) locked in resonant dances with Neptune.',
  },
  {
    name: 'Eris & The Scattered Disc',
    kind: 'Dwarf Planet',
    distanceAu: '67.8 AU (avg)',
    lightTime: '9.4 hours',
    accent: '#c084fc',
    fact: '27% more massive than Pluto; its 2005 discovery sparked the official IAU "dwarf planet" category.',
  },
  {
    name: 'Detached Sednoids (90377 Sedna)',
    kind: 'Dwarf Planet',
    distanceAu: '76 – 937 AU',
    lightTime: '10.5 hr – 5.4 days',
    accent: '#f43f5e',
    fact: 'Ultra-distant reddish worlds completely detached from Neptune’s gravity — possible clues to an undiscovered Planet Nine.',
  },
  {
    name: 'Termination Shock & Heliosheath',
    kind: 'Belt / Frontier',
    distanceAu: '85 – 120 AU',
    lightTime: '11.8 – 16.6 hours',
    accent: '#f59e0b',
    fact: 'Turbulent boundary where supersonic solar wind abruptly slows down as it slams into interstellar gas.',
  },
  {
    name: 'Heliopause (Interstellar Edge)',
    kind: 'Belt / Frontier',
    distanceAu: '~120 – 165 AU',
    lightTime: '16.6 – 22.9 hours',
    accent: '#34d399',
    fact: 'Magnetic edge of our Sun’s bubble — crossed by Voyager 1 (2012, now 165+ AU) and Voyager 2 (2018, now 138+ AU).',
  },
  {
    name: 'Oort Cloud (Outer Gravitational Edge)',
    kind: 'Belt / Frontier',
    distanceAu: '2,000 – 100,000 AU',
    lightTime: '11 days – 1.6 years',
    accent: '#f472b6',
    fact: 'Giant spherical shell of trillions of frozen comets marking the outermost reach of the Sun’s gravity — halfway to Alpha Centauri.',
  },
];
