'use client';

// Solar System view: every planet, moon and spacecraft is placed at its
// real-time position for the simulated clock (see lib/solar-system.ts for the
// ephemeris details). Radial distances are compressed for browsability;
// angular positions are astronomically correct.
//
// Ultra-HD Planet & Solar Pipeline (v4):
// - 96x64 high-res spheres, 16x anisotropic sRGB texture filtering, micro-relief bump maps
// - Accurate axial tilts & sun-aware volumetric GLSL Fresnel atmospheric limb scattering
// - Procedural multi-band GLSL Saturn & Uranus rings with Cassini/Encke gaps & real planet shadows
// - Animated GLSL solar photosphere granulation + dual volumetric corona shells
// - Lightweight Main Asteroid Belt & Kuiper Belt point-cloud fields

import { useFrame, useLoader, ThreeEvent } from '@react-three/fiber';
import { Line, Html } from '@react-three/drei';
import { useRef, useMemo, useState, useEffect } from 'react';
import * as THREE from 'three';
import { Earth } from './Earth';
import {
  SatData, ScenePos, PropResult,
  getScenePositionCached, PROP_FAILED, PROP_FULL,
} from '@/lib/satellite';
import { SolarSettings } from '@/lib/settings';
import {
  PLANETS, PlanetInfo, MoonInfo, SelectedBody,
  SUN_SCENE_RADIUS, SUN_TEXTURE_URL,
  SOLAR_SATELLITES, SolarSat, solarSatVisibleAt,
  getPlanetScenePosition, getMoonLocalPosition, getSolarSatScenePosition,
  moonOrbitSceneRadius, moonSceneRadius, earthSatSceneFactor,
} from '@/lib/solar-system';
import { auToSceneRadius } from '@/lib/astronomy';
import { createCircleSpriteGeometry, createCircleSpriteMaterial } from '@/lib/circle-sprite';
import { useTapCandidate, useTapTracking, wasTap } from '@/lib/tap-gesture';
import { SatelliteModel } from './SatelliteModel';

// Sidereal rotation period of each planet, hours (negative = retrograde spin)
const DAY_HOURS: Record<string, number> = {
  Mercury: 1407.6, Venus: -5832.5, Earth: 23.93, Mars: 24.62,
  Jupiter: 9.93, Saturn: 10.66, Uranus: -17.24, Neptune: 16.11,
};

interface PlanetVisualProfile {
  tiltDeg: number;
  roughness: number;
  metalness: number;
  bumpScale: number;
  atmoColor?: string;
  atmoIntensity?: number;
  atmoPower?: number;
  atmoScale?: number;
  ringStyle?: 'saturn' | 'uranus';
}

const PLANET_VISUALS: Record<string, PlanetVisualProfile> = {
  Mercury: { tiltDeg: 0.03, roughness: 0.94, metalness: 0.06, bumpScale: 0.0018 },
  Venus: {
    tiltDeg: 177.36, roughness: 0.72, metalness: 0.02, bumpScale: 0.0005,
    atmoColor: '#f6c978', atmoIntensity: 0.85, atmoPower: 2.8, atmoScale: 1.045,
  },
  Earth: { tiltDeg: 23.44, roughness: 0.75, metalness: 0.05, bumpScale: 0 },
  Mars: {
    tiltDeg: 25.19, roughness: 0.9, metalness: 0.04, bumpScale: 0.0015,
    atmoColor: '#e57a4c', atmoIntensity: 0.58, atmoPower: 3.4, atmoScale: 1.038,
  },
  Jupiter: {
    tiltDeg: 3.13, roughness: 0.76, metalness: 0.02, bumpScale: 0.0004,
    atmoColor: '#ebd0a4', atmoIntensity: 0.48, atmoPower: 3.6, atmoScale: 1.03,
  },
  Saturn: {
    tiltDeg: 26.73, roughness: 0.78, metalness: 0.02, bumpScale: 0.0003,
    atmoColor: '#ead8a8', atmoIntensity: 0.45, atmoPower: 3.6, atmoScale: 1.032,
    ringStyle: 'saturn',
  },
  Uranus: {
    tiltDeg: 97.77, roughness: 0.64, metalness: 0.03, bumpScale: 0.00015,
    atmoColor: '#7ee8f2', atmoIntensity: 0.68, atmoPower: 3.0, atmoScale: 1.04,
    ringStyle: 'uranus',
  },
  Neptune: {
    tiltDeg: 28.32, roughness: 0.62, metalness: 0.04, bumpScale: 0.00025,
    atmoColor: '#3b82f6', atmoIntensity: 0.76, atmoPower: 2.9, atmoScale: 1.042,
  },
};

// ---------------------------------------------------------------------------
// Custom GLSL Shaders for Sun, Atmospheres, Planetary Rings, and Belts
// ---------------------------------------------------------------------------

const SUN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SUN_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 drift1 = vec2(uTime * 0.004, sin(uTime * 0.08 + vUv.y * 12.0) * 0.002);
    vec2 drift2 = vec2(-uTime * 0.0025, uTime * 0.0018);
    vec3 tex1 = texture2D(uMap, fract(vUv + drift1)).rgb;
    vec3 tex2 = texture2D(uMap, fract(vUv * 1.02 + drift2)).rgb;
    vec3 base = mix(tex1, tex2, 0.25);

    float gran = noise(vUv * vec2(48.0, 24.0) + vec2(uTime * 0.14, -uTime * 0.08));
    float ndv = clamp(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0, 1.0);
    float limb = pow(1.0 - ndv, 2.2);

    vec3 hotCore = vec3(1.05, 0.92, 0.62);
    vec3 limbColor = vec3(1.0, 0.42, 0.06);
    vec3 col = base * (0.95 + 0.25 * gran) + hotCore * (0.14 * ndv);
    col = mix(col, limbColor * 1.35, limb * 0.62);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORONA_VERTEX = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CORONA_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float rim = clamp(1.0 - abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 0.0, 1.0);
    float glow = pow(rim, uPower) * uIntensity;
    gl_FragColor = vec4(uColor * glow, glow);
  }
`;

const ATMO_VERTEX = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ATMO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uPower;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;
  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewDir);
    // Sun sits at world origin (0, 0, 0)
    vec3 L = normalize(-vWorldPos);
    float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), uPower);
    float daySide = smoothstep(-0.35, 0.55, dot(N, L));
    float alpha = fresnel * uIntensity * (0.14 + 0.86 * daySide);
    gl_FragColor = vec4(uColor * (1.0 + 0.35 * daySide), clamp(alpha, 0.0, 0.92));
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform float uInnerR;
  uniform float uOuterR;
  uniform float uPlanetRadius;
  uniform vec3 uPlanetPos;
  uniform int uStyle; // 0 = Saturn, 1 = Uranus
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    float r = length(vLocalPos.xy);
    float t = clamp((r - uInnerR) / max(0.0001, (uOuterR - uInnerR)), 0.0, 1.0);

    vec3 col;
    float alpha;

    if (uStyle == 0) {
      // Saturn multi-band C, B, Cassini Division, A, Encke Gap, F rings
      float fine = 0.82 + 0.18 * sin(t * 210.0) * cos(t * 73.0);
      float med = 0.88 + 0.12 * sin(t * 48.0 + 1.2);

      // C ring (0.00 - 0.18): faint dusky inner ring
      float cRing = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.16, 0.20, t)) * 0.24;
      // B ring (0.19 - 0.57): brightest, densest ochre-cream ring
      float bRing = smoothstep(0.18, 0.22, t) * (1.0 - smoothstep(0.56, 0.585, t)) * 0.92;
      // Cassini Division (0.58 - 0.645): iconic dark gap
      // A ring (0.645 - 0.92): warm pale ring with Encke Gap around 0.845
      float aRing = smoothstep(0.635, 0.66, t) * (1.0 - smoothstep(0.905, 0.925, t)) * 0.68;
      float enckeGap = 1.0 - (smoothstep(0.835, 0.842, t) * (1.0 - smoothstep(0.850, 0.857, t)) * 0.85);
      // F ring (0.96 - 0.985): thin delicate outer shepherd ring
      float fRing = smoothstep(0.955, 0.968, t) * (1.0 - smoothstep(0.978, 0.99, t)) * 0.34;

      alpha = clamp((cRing + bRing + aRing * enckeGap + fRing) * fine * med, 0.0, 0.95);
      if (alpha < 0.015) discard;

      vec3 cCol = vec3(0.55, 0.49, 0.44);
      vec3 bCol = vec3(0.91, 0.82, 0.65);
      vec3 aCol = vec3(0.78, 0.72, 0.62);
      col = mix(cCol, bCol, smoothstep(0.15, 0.26, t));
      col = mix(col, aCol, smoothstep(0.58, 0.68, t));
      col *= (0.86 + 0.14 * sin(t * 140.0));
    } else {
      // Uranus delicate icy-cyan narrow rings
      float band1 = exp(-pow((t - 0.18) / 0.035, 2.0)) * 0.28;
      float band2 = exp(-pow((t - 0.44) / 0.04, 2.0)) * 0.34;
      float band3 = exp(-pow((t - 0.72) / 0.03, 2.0)) * 0.42;
      float band4 = exp(-pow((t - 0.90) / 0.02, 2.0)) * 0.50;
      alpha = clamp(band1 + band2 + band3 + band4, 0.0, 0.55);
      if (alpha < 0.015) discard;
      col = vec3(0.68, 0.89, 0.96);
    }

    // Analytical planet shadow on rings (Sun at world origin)
    vec3 sunDir = normalize(-uPlanetPos); // direction from planet toward Sun
    vec3 rel = vWorldPos - uPlanetPos;
    float alongShadow = dot(rel, -sunDir); // positive behind planet away from Sun
    float shadowFactor = 1.0;
    if (alongShadow > 0.0) {
      vec3 perp = rel - (-sunDir * alongShadow);
      float distFromAxis = length(perp);
      shadowFactor = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.06, distFromAxis);
      shadowFactor = mix(0.12, 1.0, shadowFactor);
    }

    gl_FragColor = vec4(col * shadowFactor, alpha);
  }
`;

function HoverLabel({ text, color, y }: { text: string; color: string; y: number }) {
  return (
    <Html center position={[0, y, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
      <span
        className="scene-label text-[10px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap select-none animate-fade-in"
        style={{ color, backgroundColor: 'rgba(0,0,0,0.65)', border: '1px solid rgba(255,255,255,0.12)' }}
      >
        {text}
      </span>
    </Html>
  );
}

/** Name tag pinned a fixed few PIXELS above a satellite dot (screen space, so
 *  it hugs the dot at every zoom level instead of floating far above it). */
function DotTooltip({ name, color, position }: { name: string; color: string; position: THREE.Vector3 }) {
  return (
    <group position={position}>
      <Html center style={{ pointerEvents: 'none', userSelect: 'none' }} zIndexRange={[100, 0]}>
        <div
          style={{ transform: 'translateY(calc(-50% - 12px))' }}
          className="scene-label bg-black/90 backdrop-blur-sm px-2 py-1 rounded-md border border-white/20 shadow-lg animate-fade-in"
        >
          <div className="text-[10px] font-mono font-semibold whitespace-nowrap" style={{ color }}>
            {name}
          </div>
        </div>
      </Html>
    </group>
  );
}

/** Raycast for a generous invisible hit sphere that reports its hit at the
 *  distance of the BODY CENTER rather than the sphere's near surface. */
function useCenterDistanceRaycast(radius: number) {
  return useMemo(() => {
    const center = new THREE.Vector3();
    const toCenter = new THREE.Vector3();
    return function (this: THREE.Mesh, raycaster: THREE.Raycaster, intersects: THREE.Intersection[]) {
      this.getWorldPosition(center);
      const o = raycaster.ray.origin;
      const dir = raycaster.ray.direction;
      toCenter.copy(center).sub(o);
      const t = toCenter.dot(dir);
      if (t < 0) return;
      const d2 = toCenter.lengthSq() - t * t;
      if (d2 > radius * radius) return;
      intersects.push({
        distance: t,
        point: center.clone(),
        object: this,
      } as THREE.Intersection);
    };
  }, [radius]);
}

// ---------------------------------------------------------------------------
// Main SolarSystemView
// ---------------------------------------------------------------------------

interface SolarSystemViewProps {
  satellites: SatData[];
  selectedSolarSat: SolarSat | null;
  onSelectSolarSat: (sat: SolarSat | null) => void;
  selectedSat: SatData | null;
  onSelectSat: (sat: SatData | null) => void;
  selectedBody: SelectedBody | null;
  onSelectBody: (body: SelectedBody | null) => void;
  simulatedTimeRef: React.MutableRefObject<Date>;
  settings: SolarSettings;
}

export function SolarSystemView({
  satellites,
  selectedSolarSat,
  onSelectSolarSat,
  selectedSat,
  onSelectSat,
  selectedBody,
  onSelectBody,
  simulatedTimeRef,
  settings,
}: SolarSystemViewProps) {
  const textures = useLoader(
    THREE.TextureLoader,
    [...PLANETS.map((p) => p.textureUrl), SUN_TEXTURE_URL, '/textures/planets/moon.png']
  );

  // Upgrade every planetary texture to crisp 16x anisotropic sRGB filtering
  useEffect(() => {
    textures.forEach((tex) => {
      tex.anisotropy = 16;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    });
  }, [textures]);

  const sunMap = textures[PLANETS.length];
  const moonMap = textures[PLANETS.length + 1];
  const sunRef = useRef<THREE.Mesh>(null);
  const [sunHovered, setSunHovered] = useState(false);

  // Animated Solar Photosphere & Dual Volumetric Corona Shaders
  const sunMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: sunMap },
          uTime: { value: 0 },
        },
        vertexShader: SUN_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [sunMap]
  );

  const innerCoronaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#ff8c1a') },
          uPower: { value: 2.2 },
          uIntensity: { value: 0.95 },
        },
        vertexShader: CORONA_VERTEX,
        fragmentShader: CORONA_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  );

  const outerCoronaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#ff5500') },
          uPower: { value: 3.4 },
          uIntensity: { value: 0.55 },
        },
        vertexShader: CORONA_VERTEX,
        fragmentShader: CORONA_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  );

  useEffect(() => () => {
    sunMaterial.dispose();
    innerCoronaMat.dispose();
    outerCoronaMat.dispose();
  }, [sunMaterial, innerCoronaMat, outerCoronaMat]);

  useTapTracking();

  const [visibleProbes, setVisibleProbes] = useState<SolarSat[]>(SOLAR_SATELLITES);
  const lastVisCheckRef = useRef(0);

  useFrame((_, delta) => {
    sunMaterial.uniforms.uTime.value += delta;
    if (sunRef.current) {
      const days = simulatedTimeRef.current.getTime() / 86400000;
      sunRef.current.rotation.y = (2 * Math.PI * days) / 25.4;
    }
    const nowMs = performance.now();
    if (nowMs - lastVisCheckRef.current > 500) {
      lastVisCheckRef.current = nowMs;
      const t = simulatedTimeRef.current;
      const vis = SOLAR_SATELLITES.filter((s) => solarSatVisibleAt(s, t));
      setVisibleProbes((prev) => (prev.length === vis.length ? prev : vis));
    }
  });

  return (
    <group>
      {/* Volumetric Animated Sun */}
      <mesh
        ref={sunRef}
        material={sunMaterial}
        onPointerOver={(e) => { e.stopPropagation(); setSunHovered(true); }}
        onPointerOut={() => setSunHovered(false)}
      >
        <sphereGeometry args={[SUN_SCENE_RADIUS, 96, 64]} />
      </mesh>
      <mesh material={innerCoronaMat} raycast={() => {}}>
        <sphereGeometry args={[SUN_SCENE_RADIUS * 1.16, 48, 32]} />
      </mesh>
      <mesh material={outerCoronaMat} raycast={() => {}}>
        <sphereGeometry args={[SUN_SCENE_RADIUS * 1.48, 48, 32]} />
      </mesh>
      {sunHovered && <HoverLabel text="Sun · G2V Star" color="#ffcc66" y={SUN_SCENE_RADIUS * 1.6} />}

      {/* Primary solar light + subtle deep-space fill so night hemispheres retain crisp silhouettes */}
      <pointLight position={[0, 0, 0]} intensity={3.8} distance={0} decay={0} color="#fff5e4" />
      <hemisphereLight args={['#a5c8ff', '#101528', 0.24]} />

      {PLANETS.map((planet, idx) => (
        <PlanetNode
          key={planet.name}
          planet={planet}
          texture={textures[idx]}
          moonMap={moonMap}
          simulatedTimeRef={simulatedTimeRef}
          settings={settings}
          satellites={satellites}
          selectedSat={selectedSat}
          selectedBody={selectedBody}
          onSelectSat={onSelectSat}
          onSelectSolarSat={onSelectSolarSat}
          onSelectBody={onSelectBody}
        />
      ))}

      {settings.showProbes && visibleProbes.map((probe) => (
        <ProbeNode
          key={probe.name}
          probe={probe}
          simulatedTimeRef={simulatedTimeRef}
          isSelected={selectedSolarSat === probe}
          onSelect={(p) => { onSelectSat(null); onSelectBody(null); onSelectSolarSat(p); }}
        />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Planets (Ultra-HD Spheres, Atmospheres, Procedural Rings with Shadows)
// ---------------------------------------------------------------------------

function PlanetNode({
  planet, texture, moonMap, simulatedTimeRef, settings,
  satellites, selectedSat, selectedBody, onSelectSat, onSelectSolarSat, onSelectBody,
}: {
  planet: PlanetInfo;
  texture: THREE.Texture;
  moonMap: THREE.Texture;
  simulatedTimeRef: React.MutableRefObject<Date>;
  settings: SolarSettings;
  satellites: SatData[];
  selectedSat: SatData | null;
  selectedBody: SelectedBody | null;
  onSelectSat: (sat: SatData | null) => void;
  onSelectSolarSat: (sat: SolarSat | null) => void;
  onSelectBody: (body: SelectedBody | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const sphereRef = useRef<THREE.Mesh>(null);
  const venusCloudRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const isSelected = selectedBody?.kind === 'planet' && selectedBody.planet.name === planet.name;

  const visual = PLANET_VISUALS[planet.name] ?? { tiltDeg: 0, roughness: 0.85, metalness: 0.04, bumpScale: 0 };
  const tiltRad = (visual.tiltDeg * Math.PI) / 180;

  const hitRadius = Math.max(planet.sceneRadius * 1.5, 0.02);
  const hitRaycast = useCenterDistanceRaycast(hitRadius);

  // Sun-aware Fresnel atmospheric limb-scattering shader
  const atmoMaterial = useMemo(() => {
    if (!visual.atmoColor || planet.name === 'Earth') return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(visual.atmoColor) },
        uIntensity: { value: visual.atmoIntensity ?? 0.6 },
        uPower: { value: visual.atmoPower ?? 3.2 },
      },
      vertexShader: ATMO_VERTEX,
      fragmentShader: ATMO_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      depthWrite: false,
    });
  }, [visual.atmoColor, visual.atmoIntensity, visual.atmoPower, planet.name]);

  // Procedural multi-band ring shader with real-time planet shadow casting
  const ringInner = visual.ringStyle === 'uranus' ? planet.sceneRadius * 1.52 : planet.sceneRadius * 1.24;
  const ringOuter = visual.ringStyle === 'uranus' ? planet.sceneRadius * 2.04 : planet.sceneRadius * 2.32;

  const ringMaterial = useMemo(() => {
    if (!visual.ringStyle) return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        uInnerR: { value: ringInner },
        uOuterR: { value: ringOuter },
        uPlanetRadius: { value: planet.sceneRadius },
        uPlanetPos: { value: new THREE.Vector3(1, 0, 0) },
        uStyle: { value: visual.ringStyle === 'uranus' ? 1 : 0 },
      },
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }, [visual.ringStyle, ringInner, ringOuter, planet.sceneRadius]);

  useEffect(() => () => {
    atmoMaterial?.dispose();
    ringMaterial?.dispose();
  }, [atmoMaterial, ringMaterial]);

  // Concentric orbit ring
  const orbitPoints = useMemo(() => {
    const R = auToSceneRadius(planet.orbitAu);
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 180; s++) {
      const a = (s / 180) * 2 * Math.PI;
      pts.push(new THREE.Vector3(R * Math.cos(a), 0, -R * Math.sin(a)));
    }
    return pts;
  }, [planet.orbitAu]);

  useFrame((_, delta) => {
    const time = simulatedTimeRef.current;
    if (groupRef.current) {
      getPlanetScenePosition(planet.name, time, groupRef.current.position);
      if (ringMaterial) {
        ringMaterial.uniforms.uPlanetPos.value.copy(groupRef.current.position);
      }
    }
    if (sphereRef.current) {
      const hours = time.getTime() / 3600000;
      sphereRef.current.rotation.y = (2 * Math.PI * hours) / DAY_HOURS[planet.name];
    }
    if (venusCloudRef.current) {
      venusCloudRef.current.rotation.y -= delta * 0.08;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!wasTap()) return;
    onSelectSat(null);
    onSelectSolarSat(null);
    onSelectBody({ kind: 'planet', planet });
  };

  return (
    <group>
      {settings.showOrbits && orbitPoints.length > 0 && (
        <Line
          points={orbitPoints}
          color={isSelected ? planet.color : '#ffffff'}
          lineWidth={isSelected ? 1.5 : 1}
          transparent
          opacity={isSelected ? 0.65 : 0.28}
        />
      )}

      <group ref={groupRef}>
        {/* Generous invisible hit area */}
        <mesh
          raycast={hitRaycast}
          onClick={handleClick}
          onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
          onPointerOut={() => setHovered(false)}
        >
          <sphereGeometry args={[hitRadius, 12, 12]} />
          <meshBasicMaterial visible={false} />
        </mesh>

        {planet.name === 'Earth' ? (
          // The REAL Earth — day/night shader, clouds, atmosphere, GMST rotation
          <group scale={[planet.sceneRadius, planet.sceneRadius, planet.sceneRadius]}>
            <Earth simulatedTimeRef={simulatedTimeRef} />
            {/* Solid pointer occluder so satellites behind Earth cannot be hovered or clicked through the globe */}
            <mesh
              onClick={handleClick}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerMove={(e) => e.stopPropagation()}
              onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
              onPointerOut={() => setHovered(false)}
            >
              <sphereGeometry args={[1.002, 32, 24]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} />
            </mesh>
          </group>
        ) : (
          <group rotation={[0, 0, tiltRad]}>
            {/* Ultra-HD Solid Planet Surface — blocks pointer events so nothing behind the planet can be clicked */}
            <mesh
              ref={sphereRef}
              onClick={handleClick}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerMove={(e) => e.stopPropagation()}
              onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
              onPointerOut={() => setHovered(false)}
            >
              <sphereGeometry args={[planet.sceneRadius, 96, 64]} />
              <meshStandardMaterial
                map={texture}
                bumpMap={visual.bumpScale > 0 ? texture : undefined}
                bumpScale={visual.bumpScale}
                roughness={visual.roughness}
                metalness={visual.metalness}
                side={THREE.FrontSide}
              />
            </mesh>

            {/* Venus super-rotating sulfurous upper cloud deck */}
            {planet.name === 'Venus' && (
              <mesh ref={venusCloudRef} raycast={() => {}}>
                <sphereGeometry args={[planet.sceneRadius * 1.012, 64, 48]} />
                <meshStandardMaterial
                  map={texture}
                  color="#ffe4a8"
                  transparent
                  opacity={0.28}
                  roughness={0.65}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Volumetric Sun-Aware Atmospheric Rim-Glow */}
            {atmoMaterial && (
              <mesh material={atmoMaterial} raycast={() => {}}>
                <sphereGeometry args={[planet.sceneRadius * (visual.atmoScale ?? 1.038), 64, 48]} />
              </mesh>
            )}

            {/* Procedural Multi-Band Ring System with Planet Shadow (Saturn & Uranus) */}
            {ringMaterial && (
              <mesh rotation={[Math.PI / 2, 0, 0]} material={ringMaterial} raycast={() => {}}>
                <ringGeometry args={[ringInner, ringOuter, 160, 1]} />
              </mesh>
            )}
          </group>
        )}

        {isSelected && (
          <mesh raycast={() => {}}>
            <sphereGeometry args={[Math.max(planet.sceneRadius * 1.32, 0.012), 32, 24]} />
            <meshBasicMaterial color={planet.color} transparent opacity={0.18} blending={THREE.AdditiveBlending} side={THREE.BackSide} depthWrite={false} />
          </mesh>
        )}

        {(hovered || isSelected) && (
          <HoverLabel text={planet.name} color="#ffffff" y={Math.max(planet.sceneRadius * 2.2, 0.035)} />
        )}

        {settings.showMoons && planet.moons.map((moon) => (
          <MoonNode
            key={moon.name}
            planet={planet}
            moon={moon}
            moonMap={moonMap}
            simulatedTimeRef={simulatedTimeRef}
            settings={settings}
            isSelected={selectedBody?.kind === 'moon' && selectedBody.moon?.name === moon.name}
            onSelect={() => {
              onSelectSat(null);
              onSelectSolarSat(null);
              onSelectBody({ kind: 'moon', planet, moon });
            }}
          />
        ))}

        {/* Real Earth satellites (TLE-propagated) around Earth */}
        {planet.name === 'Earth' && settings.showEarthSats && satellites.length > 0 && (
          <EarthSwarm
            planet={planet}
            satellites={satellites}
            selectedSat={selectedSat}
            simulatedTimeRef={simulatedTimeRef}
            onSelectSat={(s) => { onSelectSolarSat(null); onSelectBody(null); onSelectSat(s); }}
          />
        )}

        {planet.name === 'Earth' && selectedSat && (
          <SelectedSwarmSat
            planet={planet}
            sat={selectedSat}
            simulatedTimeRef={simulatedTimeRef}
          />
        )}
      </group>
    </group>
  );
}

function MoonNode({
  planet, moon, moonMap, simulatedTimeRef, settings, isSelected, onSelect,
}: {
  planet: PlanetInfo;
  moon: MoonInfo;
  moonMap: THREE.Texture;
  simulatedTimeRef: React.MutableRefObject<Date>;
  settings: SolarSettings;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const moonRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const orbitR = moonOrbitSceneRadius(planet, moon);
  const radius = moonSceneRadius(planet, moon);
  const hitRadius = Math.max(radius * 2, 0.006);
  const hitRaycast = useCenterDistanceRaycast(hitRadius);

  const orbitLinePoints = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const periodMs = Math.abs(moon.periodDays) * 86400000;
    const base = Date.UTC(2026, 0, 1);
    for (let i = 0; i <= 96; i++) {
      const d = new Date(base + (i / 96) * periodMs);
      pts.push(getMoonLocalPosition(planet, moon, d));
    }
    pts.push(pts[0].clone());
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planet.name, moon.name, orbitR]);

  useFrame(() => {
    if (moonRef.current) {
      getMoonLocalPosition(planet, moon, simulatedTimeRef.current, moonRef.current.position);
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!wasTap()) return;
    onSelect();
  };

  return (
    <group>
      {settings.showMoonOrbits && (
        <Line points={orbitLinePoints} color="#ffffff" lineWidth={0.5} transparent opacity={0.12} />
      )}
      <group ref={moonRef}>
        <mesh
          raycast={hitRaycast}
          onClick={handleClick}
          onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
          onPointerOut={() => setHovered(false)}
        >
          <sphereGeometry args={[hitRadius, 8, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh
          onClick={handleClick}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
          onPointerOut={() => setHovered(false)}
        >
          <sphereGeometry args={[radius, 48, 32]} />
          <meshStandardMaterial
            map={moonMap}
            bumpMap={moonMap}
            bumpScale={0.0008}
            color={moon.name === 'Moon' ? '#ffffff' : moon.color}
            roughness={0.88}
            metalness={0.06}
            side={THREE.FrontSide}
          />
        </mesh>
        {isSelected && (
          <mesh raycast={() => {}}>
            <sphereGeometry args={[Math.max(radius * 1.6, 0.005), 16, 16]} />
            <meshBasicMaterial color={moon.color} transparent opacity={0.25} blending={THREE.AdditiveBlending} side={THREE.BackSide} depthWrite={false} />
          </mesh>
        )}
        {(hovered || isSelected) && (
          <HoverLabel text={moon.name} color="#dddddd" y={Math.max(radius * 3, 0.012)} />
        )}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Real Earth satellites rendered around Earth in the solar view.
// ---------------------------------------------------------------------------

const SWARM_BUDGET_MS = 2.0;
const SWARM_PICK_ANGULAR = 0.004;
const SWARM_PICK_ANGULAR_COARSE = 0.014;
const isCoarsePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const SWARM_DOT_FRACTION = 0.0016;
const swarmColor = new THREE.Color();
const swarmScratch: ScenePos = { x: 0, y: 0, z: 0 };

function EarthSwarm({
  planet, satellites, selectedSat, simulatedTimeRef, onSelectSat,
}: {
  planet: PlanetInfo;
  satellites: SatData[];
  selectedSat: SatData | null;
  simulatedTimeRef: React.MutableRefObject<Date>;
  onSelectSat: (sat: SatData) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const cursorRef = useRef(0);
  const lastHoverRef = useRef(0);
  const [hovered, setHovered] = useState<{ sat: SatData; position: THREE.Vector3 } | null>(null);
  const armTap = useTapCandidate<number>((index) => {
    const sat = satellites[index];
    if (sat) onSelectSat(sat);
  });

  useEffect(() => setHovered(null), [satellites]);

  const satSize = planet.sceneRadius * SWARM_DOT_FRACTION;
  const dotGeometry = useMemo(() => createCircleSpriteGeometry(satSize), [satSize]);
  const dotMaterial = useMemo(() => createCircleSpriteMaterial({ opacity: 0.9 }), []);
  useEffect(() => () => { dotGeometry.dispose(); dotMaterial.dispose(); }, [dotGeometry, dotMaterial]);

  const customRaycast = useMemo(() => {
    const worldPos = new THREE.Vector3();
    const hitPoint = new THREE.Vector3();
    const earthCenter = new THREE.Vector3();
    const pickAngular = isCoarsePointer() ? SWARM_PICK_ANGULAR_COARSE : SWARM_PICK_ANGULAR;
    const occR = planet.sceneRadius * 1.005;
    return function (this: THREE.InstancedMesh, raycaster: THREE.Raycaster, intersects: THREE.Intersection[]) {
      const o = raycaster.ray.origin;
      const dir = raycaster.ray.direction;
      // Compute near intersection with solid Earth sphere so satellites behind Earth are never picked
      earthCenter.set(0, 0, 0).applyMatrix4(this.matrixWorld);
      const ex = earthCenter.x - o.x;
      const ey = earthCenter.y - o.y;
      const ez = earthCenter.z - o.z;
      const et = ex * dir.x + ey * dir.y + ez * dir.z;
      let maxAllowedT = Infinity;
      if (et > 0) {
        const d2 = (ex * ex + ey * ey + ez * ez) - et * et;
        if (d2 < occR * occR) {
          const hitNear = et - Math.sqrt(occR * occR - d2);
          if (hitNear > 0) maxAllowedT = hitNear;
        }
      }
      const arr = this.instanceMatrix.array as Float32Array;
      const n = this.count;
      let bestI = -1;
      let bestT = maxAllowedT;
      for (let i = 0; i < n; i++) {
        const base = i * 16;
        if (arr[base] === 0) continue;
        worldPos.set(arr[base + 12], arr[base + 13], arr[base + 14]).applyMatrix4(this.matrixWorld);
        const vx = worldPos.x - o.x;
        const vy = worldPos.y - o.y;
        const vz = worldPos.z - o.z;
        const t = vx * dir.x + vy * dir.y + vz * dir.z;
        if (t < 0 || t >= bestT) continue;
        const cx = vx - t * dir.x;
        const cy = vy - t * dir.y;
        const cz = vz - t * dir.z;
        const r = Math.max(satSize * 2, t * pickAngular);
        if (cx * cx + cy * cy + cz * cz < r * r) {
          bestI = i;
          bestT = t;
        }
      }
      if (bestI >= 0) {
        hitPoint.copy(dir).multiplyScalar(bestT).add(o);
        intersects.push({
          distance: bestT,
          point: hitPoint.clone(),
          object: this,
          instanceId: bestI,
        } as THREE.Intersection);
      }
    };
  }, [satSize]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    satellites.forEach((sat, i) => {
      swarmColor.set(sat.color);
      mesh.setColorAt(i, swarmColor);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    cursorRef.current = 0;
  }, [satellites]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || satellites.length === 0) return;
    const nowMs = simulatedTimeRef.current.getTime();
    const total = satellites.length;
    const matrices = mesh.instanceMatrix.array as Float32Array;

    let wallNow = performance.now();
    const deadline = wallNow + SWARM_BUDGET_MS;
    let processed = 0;
    let i = cursorRef.current % total;

    while (processed < total) {
      const sat = satellites[i];
      let res: PropResult = PROP_FAILED;
      if (nowMs >= sat.launchMs) {
        res = getScenePositionCached(sat.satrec, nowMs, swarmScratch, Infinity, wallNow);
        if (res === PROP_FULL) wallNow = performance.now();
      }
      const base = i * 16;
      if (res !== PROP_FAILED) {
        const len = Math.sqrt(
          swarmScratch.x * swarmScratch.x + swarmScratch.y * swarmScratch.y + swarmScratch.z * swarmScratch.z
        ) || 1;
        const rKm = len * 6371;
        const dist = planet.sceneRadius * earthSatSceneFactor(rKm);
        const s = sat === selectedSat ? 0 : 1;
        matrices[base] = s;
        matrices[base + 5] = s;
        matrices[base + 10] = s;
        matrices[base + 12] = (swarmScratch.x / len) * dist;
        matrices[base + 13] = (swarmScratch.y / len) * dist;
        matrices[base + 14] = (swarmScratch.z / len) * dist;
      } else {
        matrices[base] = 0;
        matrices[base + 5] = 0;
        matrices[base + 10] = 0;
        matrices[base + 12] = 0;
        matrices[base + 13] = 0;
        matrices[base + 14] = 0;
      }

      processed++;
      i = (i + 1) % total;
      if ((processed & 63) === 0) wallNow = performance.now();
      if (wallNow > deadline) break;
    }

    cursorRef.current = i;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        key={satellites.length}
        ref={meshRef}
        args={[dotGeometry, dotMaterial, Math.max(1, satellites.length)]}
        frustumCulled={false}
        raycast={customRaycast}
        onPointerDown={(e) => {
          e.stopPropagation();
          setHovered(null);
          if (e.instanceId !== undefined) armTap(e, e.instanceId);
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerMove={(e) => {
          e.stopPropagation();
          const nowMs = performance.now();
          if (nowMs - lastHoverRef.current < 60) return;
          lastHoverRef.current = nowMs;
          const mesh = meshRef.current;
          if (e.instanceId === undefined || !mesh) return;
          const sat = satellites[e.instanceId];
          if (hovered?.sat === sat) return;
          const arr = mesh.instanceMatrix.array as Float32Array;
          const base = e.instanceId * 16;
          if (arr[base] === 0) return;
          setHovered({ sat, position: new THREE.Vector3(arr[base + 12], arr[base + 13], arr[base + 14]) });
        }}
        onPointerOut={() => setHovered(null)}
      />
      {hovered && <DotTooltip name={hovered.sat.name} color={hovered.sat.color} position={hovered.position} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// The selected Earth satellite, shown as its real 3D model in the solar view.
// ---------------------------------------------------------------------------

const SWARM_MODEL_SCALE = 0.9;
const SWARM_MODEL_MAX_AGE_MS = 5000;

function SelectedSwarmSat({
  planet, sat, simulatedTimeRef,
}: {
  planet: PlanetInfo;
  sat: SatData;
  simulatedTimeRef: React.MutableRefObject<Date>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const scratch = useMemo<ScenePos>(() => ({ x: 0, y: 0, z: 0 }), []);
  const modelScale = planet.sceneRadius * SWARM_MODEL_SCALE;

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const nowMs = simulatedTimeRef.current.getTime();
    if (nowMs < sat.launchMs) { g.visible = false; return; }
    const res = getScenePositionCached(sat.satrec, nowMs, scratch, SWARM_MODEL_MAX_AGE_MS, performance.now());
    if (res === PROP_FAILED) { g.visible = false; return; }
    g.visible = true;
    const len = Math.sqrt(scratch.x * scratch.x + scratch.y * scratch.y + scratch.z * scratch.z) || 1;
    const rKm = len * 6371;
    const dist = planet.sceneRadius * earthSatSceneFactor(rKm);
    g.position.set(
      (scratch.x / len) * dist,
      (scratch.y / len) * dist,
      (scratch.z / len) * dist,
    );
  });

  return (
    <group
      ref={groupRef}
      scale={modelScale}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <SatelliteModel category={sat.category} color={sat.color} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Spacecraft — name appears on hover or selection only
// ---------------------------------------------------------------------------

function ProbeNode({
  probe, simulatedTimeRef, isSelected, onSelect,
}: {
  probe: SolarSat;
  simulatedTimeRef: React.MutableRefObject<Date>;
  isSelected: boolean;
  onSelect: (probe: SolarSat) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame(() => {
    if (groupRef.current) {
      getSolarSatScenePosition(probe, simulatedTimeRef.current, groupRef.current.position);
    }
  });

  const dotSize =
    probe.kind === 'escape' ? 0.012
    : probe.kind === 'heliocentric' || probe.kind === 'cruise' ? 0.006
    : probe.kind === 'l1' || probe.kind === 'l2' ? 0.0025
    : 0.0008;

  return (
    <group ref={groupRef}>
      <mesh
        onClick={(e) => { e.stopPropagation(); if (!wasTap()) return; onSelect(probe); }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[Math.max(dotSize * 3, 0.004), 8, 8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[dotSize, 24, 16]} />
        <meshBasicMaterial color={probe.color} toneMapped={false} transparent opacity={probe.active ? 1 : 0.55} />
      </mesh>
      {(isSelected || hovered) && (
        <>
          <mesh raycast={() => {}}>
            <sphereGeometry args={[dotSize * 2.2, 24, 16]} />
            <meshBasicMaterial color={probe.color} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <HoverLabel text={probe.name} color={probe.color} y={dotSize * 4 + 0.02} />
        </>
      )}
    </group>
  );
}
