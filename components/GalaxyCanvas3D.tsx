'use client';

// True 3D Volumetric Raymarched Hubble / JWST Galaxy & Deep-Field Renderer.
// ZERO flat 2D planes:
// 1. Real-time GLSL 3D Volumetric Raymarcher (<boxGeometry> + THREE.BackSide)
//    sampling 8 bundled 1024x1024 NASA Hubble/JWST galaxy textures with true 3D
//    vertical disk thickness, 3D oblate spheroidal golden central bulge, and
//    Beer-Lambert 3D equatorial dark dust absorption. Works seamlessly from
//    Top-Down, 45-degree Orbit, Edge-On, AND when flying INSIDE the galaxy!
// 2. 20,000 crisp pinpoint 3D parallax stars & globular clusters (1.0-2.8px)
// 3. Distance-gated Interstellar-style Supermassive Black Hole (completely hidden
//    from exterior orbit, smoothly materializing on zoom-in / FLY INSIDE) + active jets
// 4. 10 clickable neighboring galaxies rendered as true 3D particle mini-galaxies
//    with camera-facing Hubble glow sprites (never collapse to flat lines edge-on).

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { GalaxyInfo, GalaxyMorphology } from '@/lib/galaxies';

export type GalaxyCameraPreset = 'orbit' | 'inside' | 'edge' | 'top';

export interface GalaxySceneSettings {
  spinMultiplier: number;
  running: boolean;
  cameraPreset: GalaxyCameraPreset;
  showNebula: boolean;
  showDust: boolean;
  showStars: boolean;
  showCore: boolean;
  showNeighbors: boolean;
}

const GALAXY_TEX_URLS = [
  '/textures/galaxies/spiral.jpg',     // 0
  '/textures/galaxies/spiral2.jpg',    // 1
  '/textures/galaxies/barred.jpg',     // 2
  '/textures/galaxies/elliptical.jpg', // 3
  '/textures/galaxies/lenticular.jpg', // 4
  '/textures/galaxies/ring.jpg',       // 5
  '/textures/galaxies/merging.jpg',    // 6
  '/textures/galaxies/irregular.jpg',  // 7
] as const;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function getTextureIndex(galaxy: GalaxyInfo): number {
  const m: GalaxyMorphology = galaxy.morphology;
  if (m === 'spiral') {
    if (galaxy.id === 'andromeda' || galaxy.id === 'bodes' || hashString(galaxy.id) % 2 === 1) {
      return 1;
    }
    return 0;
  }
  if (m === 'barred') return 2;
  if (m === 'elliptical') return 3;
  if (m === 'lenticular') return 4;
  if (m === 'ring') return 5;
  if (m === 'merging') return 6;
  return 7; // irregular
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface MorphologyVolumeProfile {
  diskHeight: number;
  bulgeRadius: number;
  bulgeHeight: number;
  bulgeStrength: number;
  dustStrength: number;
  isEllipsoidal: number;
}

function getVolumeProfile(morphology: GalaxyMorphology): MorphologyVolumeProfile {
  switch (morphology) {
    case 'elliptical':
      return {
        diskHeight: 2.35,
        bulgeRadius: 5.2,
        bulgeHeight: 3.05,
        bulgeStrength: 0.72,
        dustStrength: 0.15,
        isEllipsoidal: 1.0,
      };
    case 'lenticular':
      return {
        diskHeight: 0.54,
        bulgeRadius: 3.15,
        bulgeHeight: 1.62,
        bulgeStrength: 0.85,
        dustStrength: 2.45,
        isEllipsoidal: 0.0,
      };
    case 'ring':
      return {
        diskHeight: 0.48,
        bulgeRadius: 1.65,
        bulgeHeight: 0.85,
        bulgeStrength: 0.58,
        dustStrength: 1.25,
        isEllipsoidal: 0.0,
      };
    case 'merging':
      return {
        diskHeight: 1.18,
        bulgeRadius: 2.45,
        bulgeHeight: 1.45,
        bulgeStrength: 0.52,
        dustStrength: 1.15,
        isEllipsoidal: 0.25,
      };
    case 'irregular':
      return {
        diskHeight: 1.32,
        bulgeRadius: 2.25,
        bulgeHeight: 1.48,
        bulgeStrength: 0.42,
        dustStrength: 0.95,
        isEllipsoidal: 0.35,
      };
    case 'barred':
      return {
        diskHeight: 0.56,
        bulgeRadius: 2.45,
        bulgeHeight: 1.08,
        bulgeStrength: 0.68,
        dustStrength: 1.85,
        isEllipsoidal: 0.0,
      };
    case 'spiral':
    default:
      return {
        diskHeight: 0.54,
        bulgeRadius: 2.25,
        bulgeHeight: 1.04,
        bulgeStrength: 0.68,
        dustStrength: 1.80,
        isEllipsoidal: 0.0,
      };
  }
}

// ---------------------------------------------------------------------------
// 1. TRUE 3D VOLUMETRIC RAYMARCHED HUBBLE GALAXY SHADER
// ---------------------------------------------------------------------------

const VOL_GALAXY_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOL_GALAXY_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform vec3 uLocalCamPos;
  uniform vec3 uCoreColor;
  uniform vec3 uArmColor;
  uniform float uFlipX;
  uniform float uShowDust;
  uniform float uShowCore;
  uniform float uDiskHeight;
  uniform float uBulgeRadius;
  uniform float uBulgeHeight;
  uniform float uBulgeStrength;
  uniform float uDustStrength;
  uniform float uIsEllipsoidal;

  varying vec3 vLocalPos;

  // Interleaved gradient noise for banding-free raymarch jitter
  float ign(vec2 fragCoord) {
    vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
    return fract(magic.z * fract(dot(fragCoord, magic.xy)));
  }

  // Fast 3D hash-based organic cloudiness so edge-on silhouettes feel alive
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  vec2 intersectBox(vec3 ro, vec3 rd, vec3 bMin, vec3 bMax) {
    vec3 invDir = 1.0 / (rd + vec3(1e-6));
    vec3 t0s = (bMin - ro) * invDir;
    vec3 t1s = (bMax - ro) * invDir;
    vec3 tsmall = min(t0s, t1s);
    vec3 tbig = max(t0s, t1s);
    float tNear = max(max(tsmall.x, tsmall.y), tsmall.z);
    float tFar = min(min(tbig.x, tbig.y), tbig.z);
    return vec2(tNear, tFar);
  }

  // ACES Filmic tone mapping for rich dynamic range without whiteout
  vec3 aces(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 ro = uLocalCamPos;
    vec3 rd = normalize(vLocalPos - uLocalCamPos);

    vec3 boxMin = vec3(-10.0, -3.8, -10.0);
    vec3 boxMax = vec3(10.0, 3.8, 10.0);

    vec2 hit = intersectBox(ro, rd, boxMin, boxMax);
    if (hit.y <= max(hit.x, 0.0)) discard;

    float tNear = max(hit.x, 0.0);
    float tFar = hit.y;
    float rayLen = tFar - tNear;

    const int STEPS = 56;
    float dt = rayLen / float(STEPS);
    float jitter = ign(gl_FragCoord.xy);

    vec3 accum = vec3(0.0);
    float trans = 1.0;

    // Warm golden-white bulge tint blended with galaxy's astrophysical core color
    vec3 bulgeCol = mix(vec3(1.0, 0.87, 0.64), uCoreColor, 0.30);

    for (int i = 0; i < STEPS; i++) {
      float t = tNear + (float(i) + jitter) * dt;
      vec3 p = ro + rd * t;

      float rXZ = length(p.xz);
      if (rXZ > 9.95) continue;

      // Radial normalization & gentle 3D vertical shear so disk has organic depth
      float rn = rXZ / 9.8;
      vec2 shearedXZ = p.xz + vec2(p.y * 0.22, -p.y * 0.18);
      vec2 uv = shearedXZ / 19.8 + 0.5;
      if (uFlipX > 0.5) uv.x = 1.0 - uv.x;

      if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) continue;

      vec3 tex = texture2D(uMap, uv).rgb;
      float texLum = dot(tex, vec3(0.299, 0.587, 0.114));

      // Taper disk vertical thickness from inner spiral to outer rim
      float hLocal = mix(uDiskHeight * 1.15, uDiskHeight * 0.42, clamp(rn, 0.0, 1.0));
      float diskEnv = exp(-(p.y * p.y) / (2.0 * hLocal * hLocal));

      // Ellipsoidal 3D envelope for elliptical / irregular galaxies
      float ellipR = length(vec3(p.x / 8.8, p.y / max(uBulgeHeight, 1.2), p.z / 8.8));
      float ellipEnv = exp(-ellipR * ellipR * 2.1);
      float verticalEnv = mix(diskEnv, max(diskEnv, ellipEnv), uIsEllipsoidal);

      // Subtle 3D volumetric cloud variation so edge-on silhouette is richly textured
      float cloud = 0.82 + 0.36 * noise3(p * vec3(0.55, 1.4, 0.55));
      float radialFade = smoothstep(0.99, 0.72, rn);

      // True 3D oblate spheroidal central bulge (rises cleanly above & below midplane!)
      float bDist = length(vec3(p.x / uBulgeRadius, p.y / uBulgeHeight, p.z / uBulgeRadius));
      float bulgeDen = exp(-bDist * 2.45) * uBulgeStrength * uShowCore;

      // Subtle per-galaxy tinting while preserving Hubble photographic fidelity
      vec3 tintedTex = mix(tex, tex * (uArmColor * 1.15), 0.14);

      // Emission density at this 3D voxel
      vec3 diskEmit = tintedTex * verticalEnv * radialFade * cloud * 1.38;
      vec3 bulgeEmit = bulgeCol * bulgeDen * 1.15;
      vec3 emit = diskEmit + bulgeEmit;

      // Physical Beer-Lambert 3D dark equatorial dust lane absorption
      // Concentrated in a thin midplane band where Hubble texture shows dark dust lanes
      float dustBand = exp(-(p.y * p.y) / (2.0 * 0.12 * 0.12));
      float dustMask = smoothstep(0.10, 0.28, rn) * smoothstep(0.92, 0.58, rn);
      float darkLane = smoothstep(0.42, 0.05, texLum);
      float dustDen = dustBand * dustMask * (0.28 + 0.72 * darkLane) * uDustStrength * uShowDust * cloud;

      // Integrate radiative transfer step
      accum += trans * emit * dt * 0.62;
      float opticalDepth = (dustDen * 1.45 + texLum * verticalEnv * 0.24 + bulgeDen * 0.18) * dt;
      trans *= exp(-opticalDepth);

      if (trans < 0.015) break;
    }

    // Tone map to crisp photorealistic dynamic range
    vec3 mapped = aces(accum * 1.12);
    float peak = max(mapped.r, max(mapped.g, mapped.b));
    float alpha = clamp(max(1.0 - trans, peak * 1.25), 0.0, 1.0);

    if (alpha < 0.006) discard;
    gl_FragColor = vec4(mapped, alpha);
  }
`;

// ---------------------------------------------------------------------------
// 2. Supermassive Black Hole Accretion Disk (Emerges Smoothly on FLY INSIDE)
// ---------------------------------------------------------------------------

const ACCRETION_VERT = /* glsl */ `
  varying vec2 vLocalXY;
  void main() {
    vLocalXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ACCRETION_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  varying vec2 vLocalXY;
  void main() {
    if (uReveal < 0.01) discard;
    float r = length(vLocalXY) / 0.58;
    if (r < 0.25 || r > 1.0) discard;
    float ang = atan(vLocalXY.y, vLocalXY.x);
    float swirl = 0.65 + 0.35 * sin(ang * 5.0 - r * 18.0 + uTime * 3.5);
    float swirl2 = 0.7 + 0.3 * cos(ang * 9.0 - r * 26.0 + uTime * 5.2);
    float innerEdge = smoothstep(0.25, 0.33, r);
    float outerEdge = smoothstep(1.0, 0.36, r);
    float intensity = innerEdge * outerEdge * swirl * swirl2;
    vec3 hotInner = vec3(1.0, 0.96, 0.85);
    vec3 midGold = vec3(1.0, 0.58, 0.14);
    vec3 outerRed = vec3(0.85, 0.18, 0.05);
    vec3 col = mix(hotInner, midGold, smoothstep(0.28, 0.58, r));
    col = mix(col, outerRed, smoothstep(0.58, 0.95, r));
    gl_FragColor = vec4(col * 1.3, clamp(intensity * 0.95 * uReveal, 0.0, 0.95));
  }
`;

// ---------------------------------------------------------------------------
// 3. Crisp 3D Parallax Pinpoint Star Cloud (1.0–2.8px, Zero Blobs/Squares)
// ---------------------------------------------------------------------------

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (28.0 / max(2.2, -mvPos.z)), 1.0, 2.8);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float core = exp(-d * d * 24.0);
    gl_FragColor = vec4(vColor, core * vAlpha);
  }
`;

// ---------------------------------------------------------------------------
// Scene Content (Preloads all 8 Hubble Textures Once)
// ---------------------------------------------------------------------------

function GalaxyUniverseScene({
  galaxy,
  neighbors,
  settings,
  flightNonce,
  onSelectGalaxy,
}: {
  galaxy: GalaxyInfo;
  neighbors: GalaxyInfo[];
  settings: GalaxySceneSettings;
  flightNonce: number;
  onSelectGalaxy: (id: string) => void;
}) {
  const textures = useLoader(THREE.TextureLoader, [...GALAXY_TEX_URLS]);

  useEffect(() => {
    textures.forEach((tex) => {
      tex.anisotropy = 16;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    });
  }, [textures]);

  return (
    <>
      <VolumetricHubbleGalaxy galaxy={galaxy} textures={textures} settings={settings} />

      {settings.showNeighbors && (
        <IntergalacticNeighbors
          neighbors={neighbors}
          textures={textures}
          onSelectGalaxy={onSelectGalaxy}
        />
      )}

      <GalaxyCameraRig
        galaxyId={galaxy.id}
        preset={settings.cameraPreset}
        flightNonce={flightNonce}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// 4. True 3D Volumetric Raymarched Hubble Galaxy Assembly
// ---------------------------------------------------------------------------

function VolumetricHubbleGalaxy({
  galaxy,
  textures,
  settings,
}: {
  galaxy: GalaxyInfo;
  textures: THREE.Texture[];
  settings: GalaxySceneSettings;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const volumeMeshRef = useRef<THREE.Mesh>(null);
  const smbhGroupRef = useRef<THREE.Group>(null);
  const accretionRef = useRef<THREE.Mesh>(null);
  const horizonMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const photonMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Reusable scratch objects for zero-GC per-frame local camera transform
  const invMatrix = useMemo(() => new THREE.Matrix4(), []);
  const localCam = useMemo(() => new THREE.Vector3(), []);

  const seed = useMemo(() => hashString(galaxy.id), [galaxy.id]);
  const texIdx = useMemo(() => getTextureIndex(galaxy), [galaxy]);
  const activeTex = textures[texIdx];
  const initialAngle = useMemo(() => ((seed % 360) * Math.PI) / 180, [seed]);
  const flipX = useMemo(() => (seed % 2 === 0 ? 0.0 : 1.0), [seed]);
  const profile = useMemo(() => getVolumeProfile(galaxy.morphology), [galaxy.morphology]);

  const volumeMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: activeTex },
        uLocalCamPos: { value: new THREE.Vector3(0, 9.2, 13.5) },
        uCoreColor: { value: new THREE.Color(galaxy.coreColor) },
        uArmColor: { value: new THREE.Color(galaxy.armColor) },
        uFlipX: { value: flipX },
        uShowDust: { value: 1.0 },
        uShowCore: { value: 1.0 },
        uDiskHeight: { value: profile.diskHeight },
        uBulgeRadius: { value: profile.bulgeRadius },
        uBulgeHeight: { value: profile.bulgeHeight },
        uBulgeStrength: { value: profile.bulgeStrength },
        uDustStrength: { value: profile.dustStrength },
        uIsEllipsoidal: { value: profile.isEllipsoidal },
      },
      vertexShader: VOL_GALAXY_VERT,
      fragmentShader: VOL_GALAXY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      // BackSide ensures raymarching works seamlessly BOTH from outside AND when flying INSIDE!
      side: THREE.BackSide,
    });
  }, [activeTex, galaxy.coreColor, galaxy.armColor, flipX, profile]);

  useEffect(() => {
    volumeMat.uniforms.uShowDust.value = settings.showDust ? 1.0 : 0.0;
    volumeMat.uniforms.uShowCore.value = settings.showCore ? 1.0 : 0.15;
  }, [settings.showDust, settings.showCore, volumeMat]);

  useEffect(() => () => volumeMat.dispose(), [volumeMat]);

  // Distance-gated SMBH accretion disk shader (rendered on ringGeometry — zero planeGeometry)
  const accretionMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uReveal: { value: 0 },
        },
        vertexShader: ACCRETION_VERT,
        fragmentShader: ACCRETION_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    []
  );
  useEffect(() => () => accretionMat.dispose(), [accretionMat]);

  // 20,000 crisp pinpoint 3D parallax stars & globular clusters floating in 3D space
  const { starGeo, starMat } = useMemo(() => {
    const rand = mulberry32(seed + 409);
    const count = 20000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);

    const cCore = new THREE.Color(galaxy.coreColor);
    const cArm = new THREE.Color(galaxy.armColor);
    const cWhite = new THREE.Color('#ffffff');
    const cPink = new THREE.Color('#ff6db3');
    const tmp = new THREE.Color();

    const maxR = 9.6;

    for (let i = 0; i < count; i++) {
      const isHalo = i > count * 0.78;
      let x = 0;
      let y = 0;
      let z = 0;
      let tRad = 0;

      if (isHalo || galaxy.morphology === 'elliptical') {
        const u = rand() * 2 - 1;
        const phi = rand() * Math.PI * 2;
        const rad = (0.14 + Math.pow(rand(), 0.85) * 0.90) * maxR;
        const s = Math.sqrt(Math.max(0, 1 - u * u));
        x = rad * s * Math.cos(phi);
        y = rad * u * (galaxy.morphology === 'elliptical' ? 0.62 : 0.42);
        z = rad * s * Math.sin(phi);
        tRad = Math.min(1, rad / maxR);
      } else {
        const rad = (0.12 + Math.pow(rand(), 0.82) * 0.88) * maxR;
        const ang = rand() * Math.PI * 2;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad;
        const h = Math.exp(-rad * 0.48) * 1.25 + 0.42;
        y = (rand() - 0.5) * h * 2.0;
        tRad = rad / maxR;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      if (tRad < 0.25) {
        tmp.copy(cCore).lerp(cWhite, 0.55);
      } else if (rand() < 0.06) {
        tmp.copy(cPink);
      } else {
        tmp.copy(cArm).lerp(cWhite, 0.55 + rand() * 0.35);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;

      sizes[i] = rand() < 0.05 ? 1.5 + rand() * 0.7 : 0.65 + rand() * 0.55;
      alphas[i] = 0.24 + rand() * 0.40;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    return { starGeo: geo, starMat: mat };
  }, [galaxy, seed]);

  useEffect(() => () => {
    starGeo.dispose();
    starMat.dispose();
  }, [starGeo, starMat]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    accretionMat.uniforms.uTime.value += dt;

    if (rootRef.current && settings.running && settings.spinMultiplier > 0) {
      rootRef.current.rotation.y += dt * galaxy.spinSpeed * 0.45 * settings.spinMultiplier;
    }
    if (accretionRef.current) {
      accretionRef.current.rotation.z += dt * 0.8;
    }

    // Update local-space camera position for the 3D volumetric raymarcher every frame
    if (volumeMeshRef.current) {
      volumeMeshRef.current.updateMatrixWorld();
      invMatrix.copy(volumeMeshRef.current.matrixWorld).invert();
      localCam.copy(camera.position).applyMatrix4(invMatrix);
      volumeMat.uniforms.uLocalCamPos.value.copy(localCam);
    }

    // Distance-gated SMBH reveal: completely hidden in exterior orbit (dist > 4.6),
    // smoothly materializes when zooming deep inside or clicking FLY INSIDE!
    const camDist = camera.position.length();
    const reveal = THREE.MathUtils.clamp((4.6 - camDist) / 1.8, 0, 1);
    accretionMat.uniforms.uReveal.value = reveal;
    if (smbhGroupRef.current) {
      smbhGroupRef.current.visible = reveal > 0.01;
    }
    if (horizonMatRef.current) {
      horizonMatRef.current.opacity = reveal;
    }
    if (photonMatRef.current) {
      photonMatRef.current.opacity = reveal * 0.85;
    }
  });

  return (
    <group ref={rootRef} rotation={[0, initialAngle, 0]}>
      {/* Layer 1: TRUE 3D Volumetric Raymarched Hubble Galaxy (NO flat planes!) */}
      {settings.showNebula && (
        <mesh ref={volumeMeshRef} material={volumeMat} renderOrder={2}>
          <boxGeometry args={[20, 7.6, 20]} />
        </mesh>
      )}

      {/* Layer 2: 20,000 Crisp 3D Parallax Pinpoint Stars */}
      {settings.showStars && <points geometry={starGeo} material={starMat} renderOrder={3} />}

      {/* Layer 3: Distance-Gated Supermassive Black Hole + Relativistic Plasma Jets */}
      {settings.showCore && (
        <group>
          {/* Supermassive Black Hole — ONLY visible when flying inside the core! */}
          <group ref={smbhGroupRef} visible={false}>
            <mesh>
              <sphereGeometry args={[0.14, 32, 32]} />
              <meshBasicMaterial ref={horizonMatRef} color="#000000" transparent opacity={0} />
            </mesh>
            <mesh ref={accretionRef} rotation={[Math.PI / 2.25, 0, 0]} material={accretionMat}>
              <ringGeometry args={[0.15, 0.58, 64]} />
            </mesh>
            <mesh rotation={[0.25, 0.4, 0]}>
              <torusGeometry args={[0.19, 0.013, 16, 64]} />
              <meshBasicMaterial ref={photonMatRef} color="#fff4d6" transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>

          {/* Twin Relativistic Plasma Jets (for active galaxies like M87, Centaurus A, Cygnus A) */}
          {galaxy.hasJet && (
            <group>
              <mesh position={[0, 4.8, 0]}>
                <cylinderGeometry args={[0.30, 0.03, 9.2, 20, 1, true]} />
                <meshBasicMaterial
                  color="#60a5fa"
                  transparent
                  opacity={0.34}
                  blending={THREE.AdditiveBlending}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0, -4.8, 0]}>
                <cylinderGeometry args={[0.03, 0.30, 9.2, 20, 1, true]} />
                <meshBasicMaterial
                  color="#60a5fa"
                  transparent
                  opacity={0.34}
                  blending={THREE.AdditiveBlending}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 5. True 3D Volumetric Neighboring Galaxies (3D Star Cluster + Camera-Facing Sprite)
//    NEVER collapses to a flat vertical line from any viewing angle!
// ---------------------------------------------------------------------------

function NeighborMiniGalaxy({
  galaxy,
  tex,
  pos,
  tilt,
  isHovered,
  onSelect,
  onHover,
}: {
  galaxy: GalaxyInfo;
  tex: THREE.Texture;
  pos: [number, number, number];
  tilt: [number, number, number];
  isHovered: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}) {
  const miniGeo = useMemo(() => {
    const rand = mulberry32(hashString(galaxy.id) + 997);
    const count = 260;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCore = new THREE.Color(galaxy.coreColor);
    const cArm = new THREE.Color(galaxy.armColor);
    const cWhite = new THREE.Color('#ffffff');
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = Math.pow(rand(), 0.9) * 1.95;
      const arm = i % 2;
      const theta = arm * Math.PI + r * 2.1 + (rand() - 0.5) * 1.35;
      const isEllip = galaxy.morphology === 'elliptical';
      const ySpread = isEllip ? 1.05 : 0.38;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = (rand() - 0.5) * ySpread * (1.2 - r * 0.35);
      positions[i * 3 + 2] = Math.sin(theta) * r;

      tmp.copy(r < 0.65 ? cCore : cArm).lerp(cWhite, 0.35 + rand() * 0.3);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [galaxy]);

  useEffect(() => () => miniGeo.dispose(), [miniGeo]);

  const spriteScale = isHovered ? 4.4 : 3.2;

  return (
    <group position={pos}>
      {/* True 3D miniature star cloud */}
      <points geometry={miniGeo} rotation={tilt}>
        <pointsMaterial
          size={isHovered ? 0.14 : 0.10}
          vertexColors
          transparent
          opacity={isHovered ? 0.95 : 0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Camera-facing Hubble sprite — never turns edge-on into a thin vertical line! */}
      <sprite
        scale={[spriteScale, spriteScale, 1]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <spriteMaterial
          map={tex}
          transparent
          opacity={isHovered ? 0.92 : 0.65}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <Html center position={[0, 2.2, 0]} zIndexRange={[20, 0]}>
        <button
          onClick={onSelect}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
          className={`px-2 py-0.5 rounded-full font-mono text-[9px] whitespace-nowrap border transition-all cursor-pointer select-none ${
            isHovered
              ? 'bg-fuchsia-600/85 border-fuchsia-300 text-white scale-110 shadow-[0_0_16px_rgba(217,70,239,0.85)]'
              : 'bg-black/65 border-white/15 text-gray-300 hover:text-white'
          }`}
        >
          ✦ {galaxy.name}
        </button>
      </Html>
    </group>
  );
}

function IntergalacticNeighbors({
  neighbors,
  textures,
  onSelectGalaxy,
}: {
  neighbors: GalaxyInfo[];
  textures: THREE.Texture[];
  onSelectGalaxy: (id: string) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const placements = useMemo(() => {
    return neighbors.map((g, i) => {
      const goldenAngle = i * 2.3999632;
      const dist = 30 + (i % 4) * 5.5;
      const y = ((i % 5) - 2) * 5.8;
      return {
        galaxy: g,
        tex: textures[getTextureIndex(g)],
        pos: [Math.cos(goldenAngle) * dist, y, Math.sin(goldenAngle) * dist] as [number, number, number],
        tilt: [0.6 + (i % 3) * 0.4, (i * 0.75) % 2.4, 0] as [number, number, number],
      };
    });
  }, [neighbors, textures]);

  return (
    <group>
      {placements.map(({ galaxy: g, tex, pos, tilt }) => (
        <NeighborMiniGalaxy
          key={g.id}
          galaxy={g}
          tex={tex}
          pos={pos}
          tilt={tilt}
          isHovered={hoveredId === g.id}
          onSelect={() => onSelectGalaxy(g.id)}
          onHover={(h) => setHoveredId(h ? g.id : null)}
        />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 6. Smooth Camera Flight Rig (Orbit / Fly Inside / Edge-On / Top-Down)
// ---------------------------------------------------------------------------

const PRESET_POSITIONS: Record<GalaxyCameraPreset, [number, number, number]> = {
  orbit: [0, 8.8, 13.8],
  inside: [1.75, 0.48, 1.95],
  edge: [0, 0.85, 16.0],
  top: [0, 17.5, 0.35],
};

function GalaxyCameraRig({
  galaxyId,
  preset,
  flightNonce,
}: {
  galaxyId: string;
  preset: GalaxyCameraPreset;
  flightNonce: number;
}) {
  const { camera } = useThree();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);
  const goalPos = useRef(new THREE.Vector3(...PRESET_POSITIONS.orbit));
  const goalTarget = useRef(new THREE.Vector3(0, 0, 0));
  const flyingRef = useRef(false);

  useEffect(() => {
    const [x, y, z] = PRESET_POSITIONS[preset];
    goalPos.current.set(x, y, z);
    goalTarget.current.set(0, 0, 0);
    flyingRef.current = true;
  }, [galaxyId, preset, flightNonce]);

  useFrame((_, delta) => {
    if (!flyingRef.current) return;
    const alpha = Math.min(1, delta * 3.8);
    camera.position.lerp(goalPos.current, alpha);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(goalTarget.current, alpha);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(goalPos.current) < 0.08) {
      flyingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      minDistance={0.5}
      maxDistance={68}
      enablePan
      onStart={() => {
        flyingRef.current = false;
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Exported GalaxyCanvas3D
// ---------------------------------------------------------------------------

export function GalaxyCanvas3D({
  galaxy,
  neighbors,
  settings,
  flightNonce,
  onSelectGalaxy,
}: {
  galaxy: GalaxyInfo;
  neighbors: GalaxyInfo[];
  settings: GalaxySceneSettings;
  flightNonce: number;
  onSelectGalaxy: (id: string) => void;
}) {
  return (
    <Canvas
      camera={{ position: [0, 8.8, 13.8], fov: 46, near: 0.05, far: 300 }}
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="w-full h-full"
    >
      <color attach="background" args={['#010206']} />
      <Stars radius={120} depth={60} count={4000} factor={3.0} saturation={0.4} fade speed={0.3} />

      <Suspense fallback={null}>
        <GalaxyUniverseScene
          galaxy={galaxy}
          neighbors={neighbors}
          settings={settings}
          flightNonce={flightNonce}
          onSelectGalaxy={onSelectGalaxy}
        />
      </Suspense>
    </Canvas>
  );
}
