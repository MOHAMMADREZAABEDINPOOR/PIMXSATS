// Comprehensive Crewed Space Stations Hub (9 Active, Next-Gen Commercial/Lunar & Historic Stations).
// Contains real pressurized module specs, docked spacecraft manifests,
// environmental life-support telemetry, and orbital parameters.

export interface StationModule {
  id: string;
  name: string;
  agency: string;
  role: string;
  launchedYear: number;
  pressurizedM3: number;
  accent: string;
}

export interface DockedVehicle {
  name: string;
  type: 'Crewed' | 'Cargo';
  port: string;
  agency: string;
  status: 'Docked' | 'Autonomous' | 'Scheduled' | 'Historic';
  color: string;
}

export interface SpaceStationProfile {
  id:
    | 'iss'
    | 'tiangong'
    | 'gateway'
    | 'axiom'
    | 'haven1'
    | 'orbital-reef'
    | 'starlab'
    | 'bas'
    | 'mir';
  name: string;
  shortName: string;
  noradSearch: string;
  agency: string;
  status:
    | 'Active · Crewed'
    | 'Planned · Lunar NRHO'
    | 'Planned · Commercial LEO'
    | 'Planned · National LEO'
    | 'Historic · 1986–2001';
  orbitLabel: string;
  nominalAltKm: number;
  inclinationDeg: number;
  periodMin: number;
  massTonnes: number;
  pressurizedVolumeM3: number;
  solarPowerKw: number;
  crewCapacity: number;
  currentCrewCount: number;
  cabinPressureKpa: number;
  o2Percent: number;
  co2MmHg: number;
  cabinTempC: number;
  accent: string;
  summary: string;
  modules: StationModule[];
  docked: DockedVehicle[];
}

export const SPACE_STATIONS: SpaceStationProfile[] = [
  {
    id: 'iss',
    name: 'International Space Station',
    shortName: 'ISS (ZARYA)',
    noradSearch: 'ISS',
    agency: 'NASA · Roscosmos · ESA · JAXA · CSA',
    status: 'Active · Crewed',
    orbitLabel: 'LEO · 418 km · 51.6°',
    nominalAltKm: 418,
    inclinationDeg: 51.64,
    periodMin: 92.9,
    massTonnes: 450,
    pressurizedVolumeM3: 916,
    solarPowerKw: 120,
    crewCapacity: 7,
    currentCrewCount: 7,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.3,
    cabinTempC: 22.4,
    accent: '#38bdf8',
    summary:
      'Humanity’s continuously inhabited orbital laboratory since November 2000, completing 15.5 sunrises every 24 hours at 7.66 km/s.',
    modules: [
      { id: 'zarya', name: 'Zarya (FGB)', agency: 'Roscosmos / NASA', role: 'Propulsion & Storage', launchedYear: 1998, pressurizedM3: 71.5, accent: '#f59e0b' },
      { id: 'unity', name: 'Unity (Node 1)', agency: 'NASA', role: 'Connecting Hub & Galley', launchedYear: 1998, pressurizedM3: 70.0, accent: '#38bdf8' },
      { id: 'zvezda', name: 'Zvezda Service', agency: 'Roscosmos', role: 'Life Support & Reboost', launchedYear: 2000, pressurizedM3: 75.0, accent: '#f59e0b' },
      { id: 'destiny', name: 'Destiny Lab', agency: 'NASA', role: 'Primary US Science Lab', launchedYear: 2001, pressurizedM3: 106.0, accent: '#38bdf8' },
      { id: 'harmony', name: 'Harmony (Node 2)', agency: 'NASA / ESA', role: 'Crew Quarters & Docking Hub', launchedYear: 2007, pressurizedM3: 75.5, accent: '#38bdf8' },
      { id: 'columbus', name: 'Columbus Lab', agency: 'ESA', role: 'Fluid Physics & Bio Lab', launchedYear: 2008, pressurizedM3: 75.0, accent: '#a855f7' },
      { id: 'kibo', name: 'Kibo (JEM)', agency: 'JAXA', role: 'Largest Lab + Exposed Facility', launchedYear: 2008, pressurizedM3: 150.0, accent: '#ec4899' },
      { id: 'cupola', name: 'Cupola Observatory', agency: 'ESA / NASA', role: '7-Window Earth & Robotics Dome', launchedYear: 2010, pressurizedM3: 14.0, accent: '#22d3ee' },
      { id: 'nauka', name: 'Nauka (MLM)', agency: 'Roscosmos', role: 'Russian Science & ERA Arm', launchedYear: 2021, pressurizedM3: 70.0, accent: '#f59e0b' },
    ],
    docked: [
      { name: 'SpaceX Crew Dragon', type: 'Crewed', port: 'Harmony Forward (IDA-2)', agency: 'NASA / SpaceX', status: 'Docked', color: '#38bdf8' },
      { name: 'Soyuz MS', type: 'Crewed', port: 'Prichal Nadir', agency: 'Roscosmos', status: 'Docked', color: '#f59e0b' },
      { name: 'Progress MS', type: 'Cargo', port: 'Zvezda Aft (Reboost)', agency: 'Roscosmos', status: 'Docked', color: '#10b981' },
      { name: 'Cargo Dragon / Cygnus', type: 'Cargo', port: 'Unity Nadir / Harmony Zenith', agency: 'NASA Commercial', status: 'Docked', color: '#a855f7' },
    ],
  },
  {
    id: 'tiangong',
    name: 'Tiangong Space Station',
    shortName: 'CSS (TIANHE)',
    noradSearch: 'CSS',
    agency: 'CMSA (China Manned Space)',
    status: 'Active · Crewed',
    orbitLabel: 'LEO · 390 km · 41.5°',
    nominalAltKm: 390,
    inclinationDeg: 41.47,
    periodMin: 92.3,
    massTonnes: 100,
    pressurizedVolumeM3: 340,
    solarPowerKw: 80,
    crewCapacity: 6,
    currentCrewCount: 3,
    cabinPressureKpa: 101.2,
    o2Percent: 21.1,
    co2MmHg: 1.9,
    cabinTempC: 22.1,
    accent: '#f59e0b',
    summary:
      'Modular T-shaped orbital station featuring Hall-effect ion thrusters for ultra-efficient altitude maintenance and a 10m robotic arm.',
    modules: [
      { id: 'tianhe', name: 'Tianhe Core', agency: 'CMSA', role: 'Crew Quarters, GNC & Hall Thrusters', launchedYear: 2021, pressurizedM3: 110.0, accent: '#f59e0b' },
      { id: 'wentian', name: 'Wentian Lab', agency: 'CMSA', role: 'Life Science & EVA Airlock', launchedYear: 2022, pressurizedM3: 115.0, accent: '#38bdf8' },
      { id: 'mengtian', name: 'Mengtian Lab', agency: 'CMSA', role: 'Microgravity & Payload Airlock', launchedYear: 2022, pressurizedM3: 115.0, accent: '#10b981' },
      { id: 'xuntian', name: 'Xuntian Telescope (Co-orbital)', agency: 'CMSA', role: '2m Wide-Field Space Telescope', launchedYear: 2027, pressurizedM3: 0, accent: '#a855f7' },
    ],
    docked: [
      { name: 'Shenzhou Crewed', type: 'Crewed', port: 'Tianhe Nadir', agency: 'CMSA', status: 'Docked', color: '#f59e0b' },
      { name: 'Tianzhou Cargo', type: 'Cargo', port: 'Tianhe Aft', agency: 'CMSA', status: 'Docked', color: '#10b981' },
    ],
  },
  {
    id: 'gateway',
    name: 'Lunar Gateway',
    shortName: 'GATEWAY (NRHO)',
    noradSearch: 'GATEWAY',
    agency: 'NASA · ESA · JAXA · CSA · MBRSC',
    status: 'Planned · Lunar NRHO',
    orbitLabel: 'Lunar NRHO · 3,000 × 70,000 km',
    nominalAltKm: 384400,
    inclinationDeg: 90.0,
    periodMin: 9400,
    massTonnes: 40,
    pressurizedVolumeM3: 125,
    solarPowerKw: 60,
    crewCapacity: 4,
    currentCrewCount: 0,
    cabinPressureKpa: 56.5,
    o2Percent: 34.0,
    co2MmHg: 1.8,
    cabinTempC: 21.5,
    accent: '#a855f7',
    summary:
      'Humanity’s first deep-space station in a 7-day Near-Rectilinear Halo Orbit around the Moon, serving as the Artemis staging base for lunar south pole landings.',
    modules: [
      { id: 'ppe', name: 'PPE (Power & Propulsion)', agency: 'NASA / Maxar', role: '60 kW Solar Electric Ion Drive', launchedYear: 2027, pressurizedM3: 0, accent: '#38bdf8' },
      { id: 'halo', name: 'HALO Habitation', agency: 'NASA / Northrop', role: 'Initial Crew Cabin & Docking', launchedYear: 2027, pressurizedM3: 55.0, accent: '#a855f7' },
      { id: 'i-hab', name: 'Lunar I-Hab', agency: 'ESA / JAXA', role: 'International Crew Quarters', launchedYear: 2028, pressurizedM3: 36.0, accent: '#ec4899' },
      { id: 'esprit', name: 'Lunar View (ESPRIT)', agency: 'ESA', role: 'Refueling, Comms & Windows', launchedYear: 2029, pressurizedM3: 20.0, accent: '#22d3ee' },
      { id: 'airlock', name: 'Emirates Crew Airlock', agency: 'MBRSC (UAE)', role: 'Deep-Space EVA Airlock', launchedYear: 2030, pressurizedM3: 14.0, accent: '#f59e0b' },
    ],
    docked: [
      { name: 'Orion Spacecraft (Artemis IV)', type: 'Crewed', port: 'HALO Forward', agency: 'NASA / ESA', status: 'Scheduled', color: '#38bdf8' },
      { name: 'Starship HLS Lunar Lander', type: 'Crewed', port: 'I-Hab Nadir', agency: 'NASA / SpaceX', status: 'Scheduled', color: '#f59e0b' },
      { name: 'Dragon XL Logistics', type: 'Cargo', port: 'HALO Radial', agency: 'NASA / SpaceX', status: 'Scheduled', color: '#10b981' },
    ],
  },
  {
    id: 'axiom',
    name: 'Axiom Commercial Station',
    shortName: 'AXIOM STATION',
    noradSearch: 'AXIOM',
    agency: 'Axiom Space (USA)',
    status: 'Planned · Commercial LEO',
    orbitLabel: 'LEO · 410 km · 51.6°',
    nominalAltKm: 410,
    inclinationDeg: 51.6,
    periodMin: 92.7,
    massTonnes: 110,
    pressurizedVolumeM3: 450,
    solarPowerKw: 90,
    crewCapacity: 8,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.0,
    cabinTempC: 22.0,
    accent: '#22d3ee',
    summary:
      'World’s first commercial free-flying space station, assembling directly on ISS Harmony before detaching prior to ISS retirement.',
    modules: [
      { id: 'ax-pptm', name: 'Payload Power Thermal (PPTM)', agency: 'Axiom / Thales', role: 'Power, Cooling & Free-Flyer Core', launchedYear: 2027, pressurizedM3: 90.0, accent: '#22d3ee' },
      { id: 'ax-hab1', name: 'Axiom Habitat One (AxH1)', agency: 'Axiom / Thales', role: 'Crew Quarters & Research Lab', launchedYear: 2028, pressurizedM3: 140.0, accent: '#38bdf8' },
      { id: 'ax-rmf', name: 'Research & Manufacturing', agency: 'Axiom Space', role: 'Bioprinting & Fiber-Optic Fab', launchedYear: 2029, pressurizedM3: 140.0, accent: '#a855f7' },
      { id: 'ax-obs', name: 'Earth Observatory Dome', agency: 'Axiom Space', role: 'Panoramic Glass Earth Lounge', launchedYear: 2030, pressurizedM3: 80.0, accent: '#f59e0b' },
    ],
    docked: [
      { name: 'SpaceX Crew Dragon', type: 'Crewed', port: 'PPTM Forward', agency: 'Axiom / SpaceX', status: 'Scheduled', color: '#38bdf8' },
    ],
  },
  {
    id: 'haven1',
    name: 'Vast Haven-1 Station',
    shortName: 'HAVEN-1',
    noradSearch: 'HAVEN',
    agency: 'Vast Space (USA)',
    status: 'Planned · Commercial LEO',
    orbitLabel: 'LEO · 425 km · 51.6°',
    nominalAltKm: 425,
    inclinationDeg: 51.6,
    periodMin: 93.0,
    massTonnes: 14.5,
    pressurizedVolumeM3: 45,
    solarPowerKw: 14,
    crewCapacity: 4,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.1,
    cabinTempC: 21.8,
    accent: '#10b981',
    summary:
      'Single-launch commercial orbital outpost designed to test artificial-gravity spin dynamics and high-speed Starlink laser internet in LEO.',
    modules: [
      { id: 'h1-core', name: 'Haven-1 Monolithic Habitat', agency: 'Vast', role: '4-Crew Cabin, Lab & 1.1m Dome', launchedYear: 2026, pressurizedM3: 45.0, accent: '#10b981' },
    ],
    docked: [
      { name: 'Crew Dragon (Vast-1)', type: 'Crewed', port: 'Forward IDA', agency: 'Vast / SpaceX', status: 'Scheduled', color: '#38bdf8' },
    ],
  },
  {
    id: 'orbital-reef',
    name: 'Orbital Reef Business Park',
    shortName: 'ORBITAL REEF',
    noradSearch: 'REEF',
    agency: 'Blue Origin · Sierra Space · Boeing',
    status: 'Planned · Commercial LEO',
    orbitLabel: 'LEO · 500 km · 51.6°',
    nominalAltKm: 500,
    inclinationDeg: 51.6,
    periodMin: 94.6,
    massTonnes: 145,
    pressurizedVolumeM3: 830,
    solarPowerKw: 110,
    crewCapacity: 10,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.0,
    cabinTempC: 22.0,
    accent: '#60a5fa',
    summary:
      'Mixed-use commercial space park combining Blue Origin metallic core modules with Sierra Space’s expandable LIFE inflatable habitats.',
    modules: [
      { id: 'or-core', name: 'Blue Core Module', agency: 'Blue Origin', role: 'Power, Windows & Docking Hub', launchedYear: 2028, pressurizedM3: 230.0, accent: '#60a5fa' },
      { id: 'or-life', name: 'LIFE Inflatable Habitat', agency: 'Sierra Space', role: '3-Story Soft-Goods Lab & Crew', launchedYear: 2029, pressurizedM3: 300.0, accent: '#a855f7' },
      { id: 'or-sci', name: 'Science & Manufacturing Wing', agency: 'Boeing / Redwire', role: 'Microgravity R&D & Hosting', launchedYear: 2029, pressurizedM3: 300.0, accent: '#34d399' },
    ],
    docked: [
      { name: 'Dream Chaser Spaceplane', type: 'Cargo', port: 'Node Nadir', agency: 'Sierra Space', status: 'Scheduled', color: '#a855f7' },
      { name: 'Boeing Starliner / Dragon', type: 'Crewed', port: 'Core Forward', agency: 'Commercial', status: 'Scheduled', color: '#38bdf8' },
    ],
  },
  {
    id: 'starlab',
    name: 'Starlab Commercial Station',
    shortName: 'STARLAB',
    noradSearch: 'STARLAB',
    agency: 'Voyager · Airbus · Mitsubishi · MDA',
    status: 'Planned · Commercial LEO',
    orbitLabel: 'LEO · 400 km · 51.6°',
    nominalAltKm: 400,
    inclinationDeg: 51.6,
    periodMin: 92.5,
    massTonnes: 65,
    pressurizedVolumeM3: 450,
    solarPowerKw: 65,
    crewCapacity: 4,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.0,
    cabinTempC: 22.0,
    accent: '#ec4899',
    summary:
      'Giant 8-meter-diameter stainless-steel station designed to launch fully outfitted in a single Starship flight.',
    modules: [
      { id: 'sl-hab', name: '8m Metallic Habitat & Lab', agency: 'Airbus / Voyager', role: 'George Washington Carver Science Park', launchedYear: 2028, pressurizedM3: 450.0, accent: '#ec4899' },
    ],
    docked: [
      { name: 'Starship / Crew Dragon', type: 'Crewed', port: 'Axial Node', agency: 'International', status: 'Scheduled', color: '#38bdf8' },
    ],
  },
  {
    id: 'bas',
    name: 'Bharatiya Antariksh Station (BAS)',
    shortName: 'ISRO BAS',
    noradSearch: 'BAS',
    agency: 'ISRO (India)',
    status: 'Planned · National LEO',
    orbitLabel: 'LEO · 400 km · 51.6°',
    nominalAltKm: 400,
    inclinationDeg: 51.6,
    periodMin: 92.5,
    massTonnes: 52,
    pressurizedVolumeM3: 267,
    solarPowerKw: 45,
    crewCapacity: 4,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 2.0,
    cabinTempC: 22.2,
    accent: '#fb923c',
    summary:
      'India’s planned 5-module national orbital space station, starting with the BAS-1 Base Module in 2028 and served by Gaganyaan crewed capsules.',
    modules: [
      { id: 'bas-1', name: 'BAS-1 Base Module', agency: 'ISRO', role: 'Core Habitat & Docking', launchedYear: 2028, pressurizedM3: 90.0, accent: '#fb923c' },
      { id: 'bas-2', name: 'BAS-2 Core Lab', agency: 'ISRO', role: 'Microgravity & Life Science', launchedYear: 2031, pressurizedM3: 95.0, accent: '#38bdf8' },
      { id: 'bas-3', name: 'BAS-3 Science & Common Node', agency: 'ISRO', role: 'International Docking & Robotics', launchedYear: 2034, pressurizedM3: 82.0, accent: '#10b981' },
    ],
    docked: [
      { name: 'ISRO Gaganyaan', type: 'Crewed', port: 'BAS-1 Forward', agency: 'ISRO', status: 'Scheduled', color: '#fb923c' },
    ],
  },
  {
    id: 'mir',
    name: 'Mir Orbital Complex (Historic)',
    shortName: 'MIR (1986–2001)',
    noradSearch: 'MIR',
    agency: 'USSR / Roscosmos · Shuttle-Mir',
    status: 'Historic · 1986–2001',
    orbitLabel: 'LEO · 354–374 km · 51.6° (Deorbited)',
    nominalAltKm: 360,
    inclinationDeg: 51.6,
    periodMin: 91.7,
    massTonnes: 130,
    pressurizedVolumeM3: 350,
    solarPowerKw: 42,
    crewCapacity: 6,
    currentCrewCount: 0,
    cabinPressureKpa: 101.3,
    o2Percent: 21.0,
    co2MmHg: 3.1,
    cabinTempC: 23.0,
    accent: '#94a3b8',
    summary:
      'Humanity’s first modular space station (86,331 orbits). Hosted Valeri Polyakov’s all-time 437-day single-flight human endurance record.',
    modules: [
      { id: 'mir-core', name: 'Mir Core (DOS-7)', agency: 'USSR', role: '6-Port Hub & Crew Living', launchedYear: 1986, pressurizedM3: 90.0, accent: '#94a3b8' },
      { id: 'kvant-1', name: 'Kvant-1 Astrophysics', agency: 'USSR / ESA', role: 'X-Ray Astronomy & Gyrodynes', launchedYear: 1987, pressurizedM3: 40.0, accent: '#38bdf8' },
      { id: 'kvant-2', name: 'Kvant-2 Airlock', agency: 'USSR', role: 'EVA Airlock & Life Support', launchedYear: 1989, pressurizedM3: 61.0, accent: '#f59e0b' },
      { id: 'kristall', name: 'Kristall Tech Lab', agency: 'USSR', role: 'Materials Science & Shuttle Docking', launchedYear: 1990, pressurizedM3: 61.0, accent: '#a855f7' },
      { id: 'spektr', name: 'Spektr & Priroda', agency: 'Russia / NASA', role: 'Earth Remote Sensing & Solar Power', launchedYear: 1995, pressurizedM3: 98.0, accent: '#10b981' },
    ],
    docked: [
      { name: 'Soyuz TM / Space Shuttle', type: 'Crewed', port: 'Kristall / Core', agency: 'Roscosmos / NASA', status: 'Historic', color: '#94a3b8' },
    ],
  },
];
