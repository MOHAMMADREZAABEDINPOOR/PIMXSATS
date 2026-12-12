<div align="center">

<img src="assets/readme/hero.gif" width="1200" alt="PIMX SATS: a satellite orbiting a textured planet" />

**[English](README.md) · [فارسی](README.fa.md)**

</div>

# 🛰️ PIMX SATS

<!-- pimx-live-site:start -->
## Live website

**[Open PIMXSATS ↗](https://pimxsats.pages.dev/)**
<!-- pimx-live-site:end -->

An interactive 3D satellite, Solar System, and deep-universe explorer built with Next.js, React Three Fiber, Three.js, and `satellite.js` SGP4 orbit propagation. PIMX SATS turns live orbital elements, planetary ephemerides, NOAA space weather, and NASA/Hubble/JWST astrophysics data into a real-time mission-control workspace in your browser.

[GitHub](https://github.com/MOHAMMADREZAABEDINPOOR/PIMXSATS) · [PIMX / Profile](https://github.com/MOHAMMADREZAABEDINPOOR) · [Static artwork](assets/readme/hero.png)

| At a glance | Details |
|:---|:---|
| 🛰️ Experience | Full-screen 3D WebGL mission-control web application |
| 🧰 Built with | `React 19` · `Next.js 15` · `TypeScript` · `Three.js` · `React Three Fiber` · `satellite.js` |
| 🌐 Documentation | [English](README.md) · [فارسی](README.fa.md) |

[✨ Features & Modules](#-features--modules) · [🚀 Getting Started](#-getting-started) · [⚙️ Configuration](#️-configuration) · [🗂️ Project Structure](#️-project-structure) · [🧪 Commands](#-commands-and-checks) · [🌍 Deployment](#-deployment)

---

<a id="-features--modules"></a>

## ✨ Features & Modules

### 🌍 1. 3D Earth Orbit & Live Satellite Tracker
- **15,700+ Tracked Orbital Objects:** Real-time SGP4 propagation across `LEO`, `MEO`, `GEO`, and `HEO` regimes and 14 categories (Starlink, OneWeb, Navigation, Weather, Science, Military/Govt, CubeSats, Space Stations, Debris, and more) backed by a bundled TLE snapshot and live catalog refresh.
- **Photorealistic GLSL Earth:** Day/night city-lights terminator, atmospheric Fresnel limb glow, **animated polar auroras** (`Auroras` toggle), GMST Earth rotation, and **live cloud advection + cloud shadows** proxied from EUMETSAT/NOAA imagery (`/api/clouds`).
- **Mission Control Ground Track (`2D` + Fullscreen Wall-Map):** Live Day/Night composite map with Earth-shadow eclipse coloring, multi-orbit precession, directional time ticks, dual horizon footprints, observer sightline, interactive crosshair scrubbing, and deterministic geographic overflight detection.
- **Observer Tools & Space Awareness:** Geolocation or manual observer coordinates, **Overhead Alerts**, **Upcoming Passes** predictor, **Sky View** polar radar, **My Fleet** favorites (`0–40` tracked assets), **Side-by-Side Compare**, **Conjunction Watch**, **History Scrubber**, **Radio Transponder Frequencies**, **Orbital Sonification**, **Upcoming Launches**, and **Postcard** snapshot export.

### 🪐 2. Deep Solar System Explorer & Interplanetary Tools
- **Ultra-HD 3D Solar System:** High-resolution `96×64` planetary spheres with 16× anisotropic sRGB textures, micro-relief bump maps, accurate axial tilts, volumetric Fresnel atmospheres, procedural multi-band Saturn & Uranus rings (with Cassini/Encke gaps and planet shadows), animated solar photosphere granulation + dual corona shells, Main Asteroid Belt & Kuiper Belt point clouds, and deep-space probes.
- **Deep Solar Atlas (`SOLAR ATLAS`):** Live heliocentric orrery & Closest-Planet-Today board (real JPL Keplerian ephemeris), **16 Ocean Worlds & Major Moons** (Europa, Enceladus, Titan, Ganymede, Io, Triton, etc.), and **14 Dwarf Planets & Cosmic Frontiers** (Asteroid Belt, Pluto, Kuiper Belt, Eris, Heliopause, Oort Cloud).
- **Interplanetary Mission Planner (`MISSIONS`):** Real heliocentric Hohmann transfer calculator between any two planets, live animated transfer ellipse, $\Delta v$ breakdown, and travel-time benchmarks across Starship/Chemical, Voyager 1, Parker Solar Probe, 1% speed of light, and radio light-delay.
- **Planetary Gravity, Weight & Atmosphere Simulator (`PLANET COMPARE`):** Interactive sliders for Earth weight and age to calculate local weight and cosmic age across planets, plus side-by-side gravity, escape velocity, temperature, and atmospheric gas composition charts.
- **Planetary Alignments & Astronomical Events (`EVENTS`):** Live heliocentric 2D orrery radar with elongation/phase metrics and a **2026–2035 Astronomical Events & Eclipses Calendar** with 1-click time jump.
- **Small Bodies Observatory (`SMALL BODIES`):** **48 real JPL Small-Body Database objects** (Near-Earth Asteroids like 99942 Apophis, Comets, Dwarf Planets, Main-Belt Asteroids & Trojans, and Interstellar Visitors) with an interactive Keplerian eccentricity orbit visualizer.
- **3D Planet Cutaway Interiors:** Interactive 3D cross-sections of planetary cores, mantles, and crusts.

### 🌌 3. 3D Volumetric Galaxies & Deep Universe (`GALAXIES`)
- **242 Real Galaxies Catalog:** Browse the Milky Way, full Local Group, complete Messier galaxy catalog, interacting NGC/IC/Arp/ESO systems, supergiant cluster BCGs, quasars, and JWST Cosmic Dawn frontier galaxies.
- **Real-Time GLSL 3D Volumetric Raymarcher:** True 3D disk thickness, oblate golden central bulge, Beer-Lambert equatorial dust absorption, 20,000 pinpoint parallax stars, and 10 clickable 3D neighboring mini-galaxies.
- **Fly Inside & Supermassive Black Hole:** Camera presets (`Orbit`, `Fly Inside`, `Edge-On`, `Top-Down`) with a distance-gated Supermassive Black Hole and relativistic jets that materialize smoothly as you fly into the galactic core.

### 🎛️ 4. Mission Control, Ground Network & Astrodynamics Suites
- **Crewed Space Stations Hub (`STATIONS`):** **9 active, planned & historic stations** (ISS, Tiangong CSS, Lunar Gateway, Axiom, Haven-1, Orbital Reef, Starlab, BAS-1, Mir) with live SGP4 orbital telemetry, pressurized module explorer, docked vehicle manifest, and ECLSS life-support gauges.
- **Global Ground Stations & Space Ops (`GROUND NET` & `SPACE OPS`):** **68 real-world antennas & spaceports** across 7 continents (`NASA DSN`, `ESA ESTRACK`, `KSAT / Polar`, `Spaceport`, `Regional`) computing real-time line-of-sight elevation, azimuth, slant range, and signal RTT, plus **18 live Deep Space Network light-time links** (Goldstone, Madrid, Canberra).
- **Orbital Mechanics Lab (`ORBIT LAB`):** Interactive Hohmann transfer playground (`80–42,000 km`), live animated transfer spacecraft, orbital decay estimator, **12 orbital presets**, and **12 rocket/electric/nuclear engines** (Merlin 1D, Raptor 3, BE-4, RS-25, DRACO NTR, Hall Ion, NEXT-C) solved via the Tsiolkovsky rocket equation.
- **Constellation & Mega-Fleet Explorer (`FLEETS`):** Groups the live TLE catalog by operator/constellation with an interactive **Altitude vs. Inclination scatter plot** and 1-click globe filtering.
- **Daily Aerospace Intelligence Briefing (`BRIEFING`):** 4-tab mission dispatch covering Overview, Orbital Census, Solar & Deep Space flagships, and Human Spaceflight & 2026–2035 Roadmap.
- **Live NOAA Space Weather (`/api/space-weather`):** Server-proxied real NOAA SWPC measurements (Kp index, solar wind speed, IMF $B_t$/$B_z$, GOES X-ray flare class, and R/S/G storm scales) with no fabricated fallback values.
- **Command Palette (`Ctrl+K` / `⌘K`), Keyboard Shortcuts (`?`), Kiosk / Planetarium Mode, and URL State Sharing.**

---

<a id="-stack"></a>

## 🧰 Stack

| Tool | Version |
|---|---|
| React | `^19.2.1` |
| Next.js (App Router + Edge API Routes) | `^15.4.9` |
| TypeScript | `5.9.3` |
| Three.js | `^0.185.1` |
| React Three Fiber / Drei | `^9.6.1` / `^10.7.7` |
| `satellite.js` | `^5.0.0` |
| Motion | `^12.23.24` |
| Tailwind CSS | `4.1.11` |

---

<a id="-getting-started"></a>

## 🚀 Getting Started

Requires **Node.js 22.12+** (or 20.x+) and `npm`.

```bash
git clone https://github.com/MOHAMMADREZAABEDINPOOR/PIMXSATS.git
cd PIMXSATS

npm ci
npm run dev
```

Open `http://localhost:3000` in your browser.

---

<a id="-configuration"></a>

## ⚙️ Configuration

See [`.env.example`](.env.example) for optional environment variables. Never commit `.env` files or secrets.

| Name | Role |
|---|---|
| `APP_URL` | Base application URL for self-referential links |
| `GEMINI_API_KEY` | Optional API credential; keep private in environment secrets |

---

<a id="-project-structure"></a>

## 🗂️ Project Structure

| Path | Role |
|---|---|
| [`app/`](app/) | Next.js App Router pages, global styles, and Edge API routes (`/api/clouds`, `/api/space-weather`) |
| [`components/`](components/) | 3D scenes (`Earth`, `SolarSystemView`, `GalaxyCanvas3D`, `TrackerCanvas`) and mission-control UI panels |
| [`lib/`](lib/) | Astrodynamics, SGP4 propagation, JPL ephemerides, galaxies, ground stations, and mission catalogs |
| [`hooks/`](hooks/) | React hooks for favorites and observer geolocation |
| [`public/`](public/) | Planetary & galaxy textures, bundled TLE snapshot (`tle-snapshot.txt`), and service worker assets |
| [`scripts/`](scripts/) | TLE snapshot updater (`fetch-tle-snapshot.mjs`) and verification scripts (`check-controls.mjs`, `check-orbit.mjs`, `check-clouds.mjs`) |
| [`types/`](types/) | TypeScript declarations |

---

<a id="-commands-and-checks"></a>

## 🧪 Commands and Checks

| Command | Purpose |
|:---|:---|
| `npm run dev` | Start Next.js development server |
| `npm run snapshot` | Refresh bundled TLE snapshot (`public/tle-snapshot.txt`) |
| `npm run build` | Run `prebuild` snapshot + Next.js production build |
| `npm run start` | Start production Next.js server |
| `npm run lint` | Run ESLint across the repository |
| `npm run check:controls` | Run control verification script |

---

<a id="-deployment"></a>

## 🌍 Deployment

PIMX SATS is hosted on **Cloudflare Pages** at **[pimxsats.pages.dev](https://pimxsats.pages.dev/)**, with Edge API routes (`app/api/clouds/route.ts` and `app/api/space-weather/route.ts`) configured with `export const runtime = 'edge'`.

---

<a id="-limitations"></a>

## 📌 Limitations

TLE orbital elements age over time and SGP4 predictions are approximate. Live cloud maps, NOAA space weather, and fresh TLE catalogs require network access (falling back cleanly to the bundled TLE snapshot and offline textures when unavailable). This application is designed for education, visualization, and exploration rather than operational flight control.

---

<div align="center">

🛰️ **PIMX SATS** · [English](README.md) · [فارسی](README.fa.md)

</div>
