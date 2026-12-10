import * as THREE from 'three';
import {
  BikeVisualStyle,
  CharacterAppearance,
  DeliveryBoxSpec,
  RiderOutfitSpec,
  WheelSpec,
} from '../types/game';
import {
  buildProtagonistRig,
  ProtagonistRig,
  updateProtagonistAnimation,
} from './characterRig';
import {
  createBoxLogoTexture,
  createNumberPlateTexture,
} from './proceduralTextures';

export interface PlayerBikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontFork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  frontWheelSteerPivots: THREE.Group[];
  allSpinWheels: THREE.Group[];
  isTwoWheeler: boolean;
  wheelRadius: number;
  hoodOrFrontGroup: THREE.Group | null;
  paintMat: THREE.MeshPhysicalMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightCone: THREE.SpotLight;
  headlightBulbMat: THREE.MeshStandardMaterial;
  tiffinPackage: THREE.Mesh;
  driverMount: THREE.Group;
  driverRig: ProtagonistRig | null;
  damageAnchorLocal: THREE.Vector3;
  basePaintHex: string;
  policeSirens?: {
    red: THREE.MeshStandardMaterial;
    blue: THREE.MeshStandardMaterial;
  } | null;
  isPoliceCruiser?: boolean;
}

export function applyVehicleDamageVisuals(
  rig: PlayerBikeRig,
  healthPct: number
): void {
  const dmg = Math.max(0, Math.min(1, (100 - healthPct) / 100));
  rig.paintMat.clearcoat = 1.0 - dmg * 0.72;
  rig.paintMat.roughness = 0.18 + dmg * 0.45;
  if (rig.hoodOrFrontGroup) {
    rig.hoodOrFrontGroup.rotation.x = dmg > 0.35 ? -(dmg - 0.35) * 0.24 : 0;
    rig.hoodOrFrontGroup.rotation.z = dmg > 0.5 ? (dmg - 0.5) * 0.08 : 0;
  }
}

export interface LoftStation {
  z: number;
  cy: number;
  rx: number;
  ry: number;
  /** Optional flat bottom clamp factor (0 = full ellipse, 0.5 = flatter underside) */
  flatBottom?: number;
}

/**
 * Generates a silky-smooth, compound-curved 3D shell along the Z axis
 * from an ordered list of elliptical stations (back -Z to front +Z).
 */
function buildLoftedShell(
  stations: LoftStation[],
  radialSegments = 22
): THREE.BufferGeometry {
  const ringCount = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const vCoord = s / Math.max(1, stations.length - 1);
    for (let a = 0; a <= radialSegments; a++) {
      const uCoord = a / radialSegments;
      const theta = uCoord * Math.PI * 2;
      const cosT = Math.cos(theta);
      let sinT = Math.sin(theta);
      if (st.flatBottom && sinT < 0) {
        sinT = -Math.pow(Math.abs(sinT), 1 - st.flatBottom * 0.45);
      }
      positions.push(st.rx * cosT, st.cy + st.ry * sinT, st.z);
      uvs.push(uCoord, vCoord);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let a = 0; a < radialSegments; a++) {
      const p00 = s * ringCount + a;
      const p01 = p00 + 1;
      const p10 = (s + 1) * ringCount + a;
      const p11 = p10 + 1;
      indices.push(p00, p01, p10);
      indices.push(p01, p11, p10);
    }
  }

  // Cap back (s = 0) and front (s = last)
  const backCenterIdx = positions.length / 3;
  positions.push(0, stations[0].cy, stations[0].z);
  uvs.push(0.5, 0);
  for (let a = 0; a < radialSegments; a++) {
    indices.push(backCenterIdx, a + 1, a);
  }

  const lastStart = (stations.length - 1) * ringCount;
  const frontCenterIdx = positions.length / 3;
  const lastSt = stations[stations.length - 1];
  positions.push(0, lastSt.cy, lastSt.z);
  uvs.push(0.5, 1);
  for (let a = 0; a < radialSegments; a++) {
    indices.push(frontCenterIdx, lastStart + a, lastStart + a + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _sharedGeoCache = new Map<string, THREE.BufferGeometry>();
const _sharedMatCache = new Map<string, THREE.Material>();

function sharedGeo<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T
): T {
  const cached = _sharedGeoCache.get(key) as T | undefined;
  if (cached) return cached;
  const g = factory();
  g.userData.shared = true;
  _sharedGeoCache.set(key, g);
  return g;
}

function sharedStdMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const cached = _sharedMatCache.get(key) as
    | THREE.MeshStandardMaterial
    | undefined;
  if (cached) return cached;
  const m = new THREE.MeshStandardMaterial(params);
  m.userData.shared = true;
  _sharedMatCache.set(key, m);
  return m;
}

/**
 * Realistic motorcycle/car wheel with rounded Torus rubber tire,
 * customizable alloy/chrome/gold/carbon/offroad rim, ventilated brake rotor, and caliper.
 */
export function buildWheel(
  radius: number,
  width: number,
  withBrakeDisc = true,
  wheelSpec?: WheelSpec
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const style = wheelSpec?.style ?? 'classic';
  const rimHex = wheelSpec?.rimColor ?? '#D4D4D8';
  const accentHex = wheelSpec?.accentColor ?? '#334155';

  const tireMat = sharedStdMat(`tire_${style === 'offroad' ? 'off' : 'std'}`, {
    color: style === 'offroad' ? 0x1c1917 : 0x16181d,
    roughness: style === 'offroad' ? 0.95 : 0.86,
    metalness: 0.05,
  });
  const alloyMat = sharedStdMat(`alloy_${style}_${rimHex}`, {
    color: new THREE.Color(rimHex),
    roughness: style === 'chrome' ? 0.1 : style === 'carbon' ? 0.38 : 0.22,
    metalness: style === 'carbon' ? 0.55 : 0.92,
  });
  const darkMetalMat = sharedStdMat(`hub_${accentHex}`, {
    color: new THREE.Color(accentHex),
    roughness: 0.35,
    metalness: 0.82,
  });

  const tubeRadius = Math.min(
    radius * (style === 'offroad' ? 0.38 : 0.31),
    width * 0.5
  );
  const majorRadius = radius - tubeRadius;
  const rKey = `${radius.toFixed(3)}_${width.toFixed(3)}_${style}`;

  const tire = new THREE.Mesh(
    sharedGeo(`tire_${rKey}`, () => new THREE.TorusGeometry(majorRadius, tubeRadius, 8, 16)),
    tireMat
  );
  tire.rotation.y = Math.PI / 2;
  wheelGroup.add(tire);

  if (style === 'offroad') {
    const lugGeo = sharedGeo(
      `lug_${width.toFixed(3)}`,
      () => new THREE.BoxGeometry(width * 0.88, 0.045, 0.06)
    );
    for (let t = 0; t < 10; t++) {
      const ang = (t / 10) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tireMat);
      lug.position.set(0, Math.cos(ang) * radius * 0.96, Math.sin(ang) * radius * 0.96);
      lug.rotation.x = ang;
      wheelGroup.add(lug);
    }
  }

  const rimRing = new THREE.Mesh(
    sharedGeo(
      `rim_${rKey}`,
      () =>
        new THREE.TorusGeometry(
          majorRadius - tubeRadius * 0.42,
          tubeRadius * (style === 'chrome' || style === 'gold' ? 0.42 : 0.32),
          6,
          14
        )
    ),
    alloyMat
  );
  rimRing.rotation.y = Math.PI / 2;
  wheelGroup.add(rimRing);

  const hub = new THREE.Mesh(
    sharedGeo(
      `hub_${rKey}`,
      () => new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width * 0.96, 10)
    ),
    darkMetalMat
  );
  hub.rotation.z = Math.PI / 2;
  wheelGroup.add(hub);

  const spokeCount =
    style === 'gold' ? 8 : style === 'chrome' ? 6 : style === 'offroad' ? 6 : 5;
  const spokeLen = majorRadius - tubeRadius * 0.34;
  const spokeWidth = style === 'gold' ? 0.018 : style === 'offroad' ? 0.048 : 0.032;
  const spokeGeo = sharedGeo(
    `spoke_${rKey}`,
    () => new THREE.BoxGeometry(width * 0.34, spokeLen, spokeWidth)
  );
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, alloyMat);
    spoke.position.set(
      0,
      Math.cos(angle) * spokeLen * 0.5,
      Math.sin(angle) * spokeLen * 0.5
    );
    spoke.rotation.x = angle;
    wheelGroup.add(spoke);
  }

  if (withBrakeDisc) {
    const disc = new THREE.Mesh(
      sharedGeo(
        `disc_${radius.toFixed(3)}`,
        () => new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.014, 12)
      ),
      alloyMat
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.x = width * 0.36;
    wheelGroup.add(disc);
  }

  return wheelGroup;
}

let cachedGroundShadowMat: THREE.MeshBasicMaterial | null = null;
function getGroundShadowMat(): THREE.MeshBasicMaterial {
  if (cachedGroundShadowMat) return cachedGroundShadowMat;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.58)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.34)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedGroundShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  cachedGroundShadowMat.userData.shared = true;
  return cachedGroundShadowMat;
}

export function createContactShadow(width: number, length: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    getGroundShadowMat()
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.018;
  return m;
}

function createProfileExtrude(
  shape: THREE.Shape,
  widthX: number,
  bevelSize = 0.035,
  bevelSegments = 2
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: Math.max(0.02, widthX - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: Math.min(2, bevelSegments),
    curveSegments: 7,
  });
  geo.rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  geo.translate(-(bb.min.x + bb.max.x) * 0.5, 0, 0);
  return geo;
}

/**
 * Builds the hero vehicle (Scooter, Motorcycle, Sports Car, Luxury Sedan, SUV,
 * Supercar, or Off-Roader) + insulated delivery vault + customizable protagonist driver.
 */
export function buildPlayerBikeRig(params: {
  style: BikeVisualStyle;
  bodyColorHex: string;
  boxSpec: DeliveryBoxSpec;
  outfitSpec: RiderOutfitSpec;
  wheelSpec?: WheelSpec;
  characterAppearance?: CharacterAppearance;
  maxAnisotropy: number;
  enableSpotlight?: boolean;
  skipDriver?: boolean;
}): PlayerBikeRig {
  const {
    style,
    bodyColorHex,
    boxSpec,
    outfitSpec,
    wheelSpec,
    characterAppearance,
    maxAnisotropy,
    enableSpotlight = true,
    skipDriver = false,
  } = params;

  const isFourWheeler =
    style === 'sports_car' ||
    style === 'luxury_sedan' ||
    style === 'suv' ||
    style === 'supercar' ||
    style === 'offroad' ||
    style === 'police_cruiser' ||
    style === 'taxi';

  if (isFourWheeler) {
    return buildFourWheelerRig({
      style,
      bodyColorHex,
      boxSpec,
      wheelSpec,
      characterAppearance: skipDriver ? undefined : characterAppearance,
      maxAnisotropy,
      enableSpotlight,
      showDeliveryBox:
        style !== 'police_cruiser' && style !== 'taxi',
    });
  }

  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);
  root.add(createContactShadow(1.05, 2.3));

  const isScooter = style === 'scooter';
  const wheelRadius = isScooter ? 0.27 : 0.34;
  const wheelBase = isScooter ? 1.32 : 1.48;

  // High-gloss clearcoat paint & realistic material contrast
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(bodyColorHex),
    roughness: 0.2,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.72,
    metalness: 0.1,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });
  const engineMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.82,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.85,
    metalness: 0.04,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.92,
  });
  const amberBulbMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const glassScreenMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
    clearcoat: 1.0,
  });

  // Rear Wheel + Hub Motor Drum + Swingarm
  const rearWheel = buildWheel(
    wheelRadius,
    isScooter ? 0.18 : 0.19,
    true,
    wheelSpec
  );
  rearWheel.position.set(0, wheelRadius, -wheelBase * 0.5);
  leanGroup.add(rearWheel);

  if (isScooter) {
    // Realistic rear EV hub motor & cast swingarm + angled rear fender
    const hubMotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.14, 18),
      engineMat
    );
    hubMotor.rotation.z = Math.PI / 2;
    hubMotor.position.set(0, wheelRadius, -wheelBase * 0.5);
    leanGroup.add(hubMotor);

    const swingarm = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.09, 0.48),
      trimMat
    );
    swingarm.position.set(-0.13, wheelRadius + 0.02, -wheelBase * 0.5 + 0.22);
    swingarm.rotation.x = -0.1;
    leanGroup.add(swingarm);

    // Angled rear mudguard / license plate bracket projecting cleanly above rear tire
    const mudguardStalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.04, 0.34),
      trimMat
    );
    mudguardStalk.position.set(0, wheelRadius + 0.25, -wheelBase * 0.5 - 0.18);
    mudguardStalk.rotation.x = 0.62;
    leanGroup.add(mudguardStalk);

    const rearPlateBracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.12, 0.03),
      trimMat
    );
    rearPlateBracket.position.set(
      0,
      wheelRadius + 0.14,
      -wheelBase * 0.5 - 0.31
    );
    rearPlateBracket.rotation.x = -0.45;
    leanGroup.add(rearPlateBracket);
  }

  // Front Fork Assembly (pivots on Y for steering)
  const frontFork = new THREE.Group();
  frontFork.position.set(0, wheelRadius, wheelBase * 0.5);
  leanGroup.add(frontFork);

  const frontWheel = buildWheel(
    wheelRadius,
    isScooter ? 0.15 : 0.16,
    true,
    wheelSpec
  );
  frontFork.add(frontWheel);

  const forkGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.72, 12);
  const forkLowerGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.32, 12);
  for (const sx of [-0.11, 0.11]) {
    const upper = new THREE.Mesh(forkGeo, chromeMat);
    upper.position.set(sx, 0.32, -0.05);
    upper.rotation.x = -0.22;
    frontFork.add(upper);

    const lower = new THREE.Mesh(forkLowerGeo, trimMat);
    lower.position.set(sx, 0.12, -0.01);
    lower.rotation.x = -0.22;
    frontFork.add(lower);
  }

  // Curved Front Mudguard
  const fenderArc = new THREE.Mesh(
    new THREE.CylinderGeometry(
      wheelRadius + 0.055,
      wheelRadius + 0.055,
      isScooter ? 0.18 : 0.17,
      18,
      1,
      true,
      -Math.PI * 0.32,
      Math.PI * 0.68
    ),
    paintMat
  );
  fenderArc.rotation.z = Math.PI / 2;
  fenderArc.rotation.x = -Math.PI * 0.36;
  fenderArc.castShadow = true;
  frontFork.add(fenderArc);

  // Curved Tubular Handlebars + Grips + Brake Levers + Teardrop Wing Mirrors
  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.69, -0.14),
    new THREE.Vector3(-0.18, 0.72, -0.08),
    new THREE.Vector3(0, 0.71, -0.06),
    new THREE.Vector3(0.18, 0.72, -0.08),
    new THREE.Vector3(0.34, 0.69, -0.14),
  ]);
  frontFork.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(barCurve, 20, 0.019, 10, false),
      chromeMat
    )
  );

  const gripGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.14, 10);
  const leverGeo = new THREE.BoxGeometry(0.12, 0.015, 0.02);
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(gripGeo, rubberMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = side * 0.18;
    grip.position.set(side * 0.3, 0.695, -0.13);
    frontFork.add(grip);

    const lever = new THREE.Mesh(leverGeo, chromeMat);
    lever.position.set(side * 0.27, 0.685, -0.08);
    lever.rotation.y = side * 0.2;
    frontFork.add(lever);

    // Sleek angled mirror stalk + teardrop mirror housing
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.21, 0.72, -0.09),
      new THREE.Vector3(side * 0.28, 0.87, -0.09),
      new THREE.Vector3(side * 0.36, 0.92, -0.11),
    ]);
    frontFork.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(stalkCurve, 10, 0.01, 6, false),
        trimMat
      )
    );

    const mirrorPod = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 12, 10),
      trimMat
    );
    mirrorPod.scale.set(1.3, 0.8, 0.45);
    mirrorPod.position.set(side * 0.39, 0.92, -0.11);
    mirrorPod.rotation.y = side * -0.18;
    frontFork.add(mirrorPod);

    const mirrorGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 12),
      chromeMat
    );
    mirrorGlass.scale.set(1.25, 0.8, 1);
    mirrorGlass.position.set(side * 0.39, 0.92, -0.136);
    mirrorGlass.rotation.y = Math.PI - side * 0.18;
    frontFork.add(mirrorGlass);
  }

  const headlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });

  if (isScooter) {
    // Sleek Smooth Compound-Curved EV Scooter Front Apron (buildLoftedShell)
    const apronGeo = buildLoftedShell(
      [
        { z: -0.14, cy: 0.22, rx: 0.18, ry: 0.16, flatBottom: 0.5 },
        { z: -0.06, cy: 0.34, rx: 0.21, ry: 0.24, flatBottom: 0.3 },
        { z: 0.04, cy: 0.43, rx: 0.19, ry: 0.25 },
        { z: 0.12, cy: 0.44, rx: 0.13, ry: 0.18 },
        { z: 0.16, cy: 0.42, rx: 0.05, ry: 0.09 },
      ],
      20
    );
    const apron = new THREE.Mesh(apronGeo, paintMat);
    apron.castShadow = true;
    frontFork.add(apron);

    // Compact Sleek Handlebar Headlight Nacelle + Digital Speedo Display
    const cowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 12),
      paintMat
    );
    cowl.scale.set(1.15, 0.65, 0.85);
    cowl.position.set(0, 0.72, -0.06);
    cowl.castShadow = true;
    frontFork.add(cowl);

    const speedoDisplay = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.065, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.1,
      })
    );
    speedoDisplay.position.set(0, 0.77, -0.14);
    speedoDisplay.rotation.x = -0.65;
    frontFork.add(speedoDisplay);

    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, 0.04),
      headlightBulbMat
    );
    hl.position.set(0, 0.71, 0.055);
    frontFork.add(hl);
  } else {
    const headlightHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.07, 0.15, 16),
      chromeMat
    );
    headlightHousing.rotation.x = Math.PI / 2;
    headlightHousing.position.set(0, 0.58, 0.04);
    frontFork.add(headlightHousing);

    const headlightLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.084, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      headlightBulbMat
    );
    headlightLens.rotation.x = Math.PI / 2;
    headlightLens.position.set(0, 0.58, 0.1);
    frontFork.add(headlightLens);

    const meter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12),
      trimMat
    );
    meter.rotation.x = -0.55;
    meter.position.set(0, 0.73, -0.02);
    frontFork.add(meter);

    if (style === 'sport') {
      const sportScreen = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 0.26, 12, 1, true, -0.9, 1.8),
        glassScreenMat
      );
      sportScreen.position.set(0, 0.75, 0.02);
      sportScreen.rotation.x = -0.5;
      frontFork.add(sportScreen);
    }

    for (const sx of [-0.14, 0.14]) {
      const blinker = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        amberBulbMat
      );
      blinker.position.set(sx, 0.56, 0.03);
      frontFork.add(blinker);
    }
  }

  const headlightCone = new THREE.SpotLight(
    0xfffbeb,
    0,
    42,
    Math.PI / 5,
    0.45,
    1.2
  );
  headlightCone.position.set(0, 0.62, 0.16);
  const lightTarget = new THREE.Object3D();
  lightTarget.position.set(0, -0.08, 16);
  frontFork.add(lightTarget);
  headlightCone.target = lightTarget;
  if (enableSpotlight) {
    frontFork.add(headlightCone);
  }

  // Brake / Tail light material
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  if (isScooter) {
    // Step-through floorboard + sculpted underside belly pan
    const floorboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.41, 0.055, 0.52),
      rubberMat
    );
    floorboard.position.set(0, 0.22, 0.16);
    floorboard.castShadow = true;
    leanGroup.add(floorboard);

    const bellyPan = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.06, 0.52),
      paintMat
    );
    bellyPan.position.set(0, 0.17, 0.16);
    leanGroup.add(bellyPan);

    // Smooth Bulbous EV/Vespa Sculpted Rear Body Shell (buildLoftedShell!)
    const rearShellGeo = buildLoftedShell(
      [
        { z: -0.88, cy: 0.62, rx: 0.08, ry: 0.065 },
        { z: -0.78, cy: 0.59, rx: 0.21, ry: 0.145 },
        { z: -0.58, cy: 0.54, rx: 0.27, ry: 0.205, flatBottom: 0.35 },
        { z: -0.34, cy: 0.5, rx: 0.26, ry: 0.215, flatBottom: 0.4 },
        { z: -0.14, cy: 0.44, rx: 0.2, ry: 0.185, flatBottom: 0.4 },
        { z: -0.04, cy: 0.34, rx: 0.15, ry: 0.13 },
      ],
      24
    );
    const rearShell = new THREE.Mesh(rearShellGeo, paintMat);
    rearShell.castShadow = true;
    leanGroup.add(rearShell);

    // Signature Wraparound Curved LED Light-Bar Tail Light (matching reference photo!)
    const ledBarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.58, -0.73),
      new THREE.Vector3(-0.14, 0.6, -0.83),
      new THREE.Vector3(0, 0.615, -0.875),
      new THREE.Vector3(0.14, 0.6, -0.83),
      new THREE.Vector3(0.22, 0.58, -0.73),
    ]);
    const ledTailBar = new THREE.Mesh(
      new THREE.TubeGeometry(ledBarCurve, 20, 0.022, 8, false),
      brakeLightMat
    );
    leanGroup.add(ledTailBar);

    const plateTex = createNumberPlateTexture(
      'MH 02 TT 4082',
      true,
      maxAnisotropy
    );
    const plateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.085, 0.014),
      new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 })
    );
    plateMesh.position.set(0, wheelRadius + 0.13, -wheelBase * 0.5 - 0.33);
    plateMesh.rotation.x = -0.45;
    leanGroup.add(plateMesh);
  } else {
    // Motorcycle Chassis, Sculpted Fuel Tank, Engine & Exhaust
    const frameCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, wheelRadius + 0.3, 0.42),
      new THREE.Vector3(0, wheelRadius + 0.06, 0.18),
      new THREE.Vector3(0, wheelRadius + 0.08, -0.22),
      new THREE.Vector3(0, wheelRadius + 0.26, -0.58),
    ]);
    leanGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(frameCurve, 18, 0.045, 8, false),
        engineMat
      )
    );

    const tankGeo = buildLoftedShell(
      [
        { z: -0.06, cy: wheelRadius + 0.34, rx: 0.11, ry: 0.09 },
        { z: 0.1, cy: wheelRadius + 0.4, rx: 0.16, ry: 0.13 },
        {
          z: 0.28,
          cy: wheelRadius + 0.43,
          rx: style === 'cruiser' ? 0.21 : 0.18,
          ry: 0.14,
        },
        { z: 0.46, cy: wheelRadius + 0.38, rx: 0.13, ry: 0.1 },
      ],
      20
    );
    const tank = new THREE.Mesh(tankGeo, paintMat);
    tank.castShadow = true;
    leanGroup.add(tank);

    const crankcase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.24, 14),
      engineMat
    );
    crankcase.rotation.z = Math.PI / 2;
    crankcase.position.set(0, wheelRadius + 0.08, 0.04);
    crankcase.castShadow = true;
    leanGroup.add(crankcase);

    for (let f = 0; f < 5; f++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.018, 0.2),
        f % 2 === 0 ? chromeMat : engineMat
      );
      fin.position.set(0, wheelRadius + 0.2 + f * 0.032, 0.1);
      leanGroup.add(fin);
    }

    const exhaustPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, wheelRadius + 0.22, 0.18),
      new THREE.Vector3(0.2, wheelRadius + 0.02, 0.12),
      new THREE.Vector3(0.22, wheelRadius - 0.04, -0.22),
      new THREE.Vector3(0.23, wheelRadius + 0.02, -0.68),
    ]);
    leanGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(exhaustPipeCurve, 18, 0.024, 8, false),
        chromeMat
      )
    );

    const muffler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.042, 0.52, 12),
      chromeMat
    );
    muffler.rotation.x = Math.PI / 2 - 0.08;
    muffler.position.set(0.23, wheelRadius + 0.03, -0.58);
    muffler.castShadow = true;
    leanGroup.add(muffler);

    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, 0.05),
      brakeLightMat
    );
    tailLight.position.set(0, wheelRadius + 0.34, -wheelBase * 0.5 - 0.16);
    leanGroup.add(tailLight);

    const plateTex = createNumberPlateTexture(
      'MH 02 TT 4082',
      true,
      maxAnisotropy
    );
    const plateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.065, 0.015),
      new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 })
    );
    plateMesh.position.set(0, wheelRadius + 0.21, -wheelBase * 0.5 - 0.18);
    plateMesh.rotation.x = 0.2;
    leanGroup.add(plateMesh);
  }

  // Contoured Ergonomic Saddle
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.34, 0.0);
  seatShape.lineTo(0.24, 0.0);
  seatShape.quadraticCurveTo(0.3, 0.08, 0.1, 0.09);
  seatShape.quadraticCurveTo(-0.08, 0.12, -0.32, 0.12);
  seatShape.closePath();
  const seat = new THREE.Mesh(
    createProfileExtrude(seatShape, 0.29, 0.04, 3),
    seatMat
  );
  seat.position.set(0, isScooter ? 0.69 : wheelRadius + 0.34, -0.2);
  seat.castShadow = true;
  leanGroup.add(seat);

  // Sleek Tubular Chrome Rear Rack + Insulated Stitched Fabric Delivery Bag
  const boxScale = 0.88 + boxSpec.tier * 0.11;
  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, isScooter ? 0.94 : wheelRadius + 0.64, -0.74);
  leanGroup.add(boxGroup);

  // Double-loop chrome carrier rack + side grab rails
  const rackLoop = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, -0.22, 0.28),
    new THREE.Vector3(-0.26, -0.2, -0.27),
    new THREE.Vector3(0.26, -0.2, -0.27),
    new THREE.Vector3(0.24, -0.22, 0.28),
  ]);
  boxGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(rackLoop, 22, 0.018, 8, false),
      chromeMat
    )
  );
  for (const sx of [-0.21, 0.21]) {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8),
      chromeMat
    );
    strut.position.set(sx, -0.29, 0.14);
    strut.rotation.x = 0.45;
    boxGroup.add(strut);
  }

  // Insulated Soft-Structured Fabric Delivery Bag (Matching Reference Bag Craft!)
  const bagColor =
    boxSpec.tier === 1 ? '#DC2626' : boxSpec.accentColor;
  const boxTex = createBoxLogoTexture(bagColor, maxAnisotropy);
  const bagFaceMat = new THREE.MeshStandardMaterial({
    map: boxTex,
    roughness: 0.78, // Matte heavy cordura nylon fabric!
    metalness: 0.04,
  });
  const bagTrimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.82,
    metalness: 0.05,
  });

  const bagW = 0.48 * boxScale;
  const bagH = 0.44 * boxScale;
  const bagD = 0.46 * boxScale;
  const bagMesh = new THREE.Mesh(new THREE.BoxGeometry(bagW, bagH, bagD), [
    bagFaceMat,
    bagFaceMat,
    bagTrimMat,
    bagTrimMat,
    bagFaceMat,
    bagFaceMat,
  ]);
  bagMesh.castShadow = true;
  boxGroup.add(bagMesh);

  // Top padded flap lid rim + external side pocket pouch
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(bagW + 0.025, 0.055, bagD + 0.025),
    bagTrimMat
  );
  lid.position.y = bagH * 0.5 - 0.02;
  boxGroup.add(lid);

  const sidePocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, bagH * 0.48, bagD * 0.58),
    bagTrimMat
  );
  sidePocket.position.set(bagW * 0.5 + 0.01, -0.04, 0);
  boxGroup.add(sidePocket);

  // Stacked stainless tiffin indicator when order picked up
  const tiffinPackage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.2, 14),
    chromeMat
  );
  tiffinPackage.position.set(0, bagH * 0.5 + 0.1, 0);
  tiffinPackage.visible = false;
  boxGroup.add(tiffinPackage);

  // === CUSTOMIZABLE PROTAGONIST DRIVER OR DEFAULT DELIVERY RIDER ===
  const driverMount = new THREE.Group();
  driverMount.position.set(0, isScooter ? 0.22 : wheelRadius - 0.12, -0.2);
  leanGroup.add(driverMount);

  let driverRig: ProtagonistRig | null = null;
  if (!skipDriver && characterAppearance) {
    driverRig = buildProtagonistRig(characterAppearance);
    updateProtagonistAnimation(driverRig, 'DRIVE_BIKE', 1, 0, 0);
    driverMount.add(driverRig.root);
  } else if (!skipDriver) {
    const riderGroup = new THREE.Group();
    riderGroup.position.set(0, 0.54, 0.06);
    driverMount.add(riderGroup);

    const shirtMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(outfitSpec.jacketColor),
      roughness: 0.78,
    });
    const denimMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.88,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.6,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc68642,
      roughness: 0.65,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
    });
    const sneakerMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.75,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.7,
    });
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outfitSpec.helmetColor),
      roughness: 0.22,
      metalness: 0.2,
      clearcoat: 0.9,
    });

    const torsoGeo = buildLoftedShell(
      [
        { z: -0.07, cy: 0.06, rx: 0.145, ry: 0.09 },
        { z: -0.03, cy: 0.18, rx: 0.155, ry: 0.105 },
        { z: 0.01, cy: 0.32, rx: 0.19, ry: 0.115 },
        { z: 0.03, cy: 0.42, rx: 0.16, ry: 0.09 },
      ],
      18
    );
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.rotation.x = 0.3;
    torso.castShadow = true;
    riderGroup.add(torso);

    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.15, 0.045, 14),
      beltMat
    );
    belt.scale.set(1.02, 1, 0.72);
    belt.position.set(0, 0.06, -0.01);
    belt.rotation.x = 0.25;
    riderGroup.add(belt);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), skinMat);
    head.scale.set(0.88, 1.08, 0.96);
    head.position.set(0, 0.61, 0.19);
    head.castShadow = true;
    riderGroup.add(head);

    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairBack.position.set(0, 0.62, 0.175);
    hairBack.rotation.x = -0.35;
    riderGroup.add(hairBack);

    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.122, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      helmetMat
    );
    capCrown.scale.set(0.92, 0.95, 1.04);
    capCrown.position.set(0, 0.64, 0.19);
    capCrown.castShadow = true;
    riderGroup.add(capCrown);

    const sleeveGeo = new THREE.CapsuleGeometry(0.052, 0.15, 6, 10);
    const forearmGeo = new THREE.CapsuleGeometry(0.038, 0.21, 6, 10);
    for (const side of [-1, 1]) {
      const sleeve = new THREE.Mesh(sleeveGeo, shirtMat);
      sleeve.position.set(side * 0.21, 0.36, 0.11);
      sleeve.rotation.x = 0.55;
      sleeve.rotation.z = side * 0.28;
      riderGroup.add(sleeve);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.set(side * 0.27, 0.28, 0.31);
      forearm.rotation.x = 1.18;
      forearm.rotation.z = -side * 0.14;
      riderGroup.add(forearm);
    }

    const thighGeo = new THREE.CapsuleGeometry(0.072, 0.24, 6, 10);
    const calfGeo = new THREE.CapsuleGeometry(0.056, 0.26, 6, 10);
    const shoeGeo = new THREE.BoxGeometry(0.095, 0.06, 0.21);
    const soleGeo = new THREE.BoxGeometry(0.1, 0.022, 0.22);
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(thighGeo, denimMat);
      thigh.position.set(side * 0.14, 0.02, 0.12);
      thigh.rotation.x = 1.12;
      thigh.rotation.z = -side * 0.16;
      riderGroup.add(thigh);

      const calf = new THREE.Mesh(calfGeo, denimMat);
      calf.position.set(side * 0.17, -0.22, 0.26);
      calf.rotation.x = -0.18;
      riderGroup.add(calf);

      const shoe = new THREE.Mesh(shoeGeo, sneakerMat);
      shoe.position.set(side * 0.17, -0.42, 0.31);
      riderGroup.add(shoe);

      const sole = new THREE.Mesh(soleGeo, soleMat);
      sole.position.set(side * 0.17, -0.455, 0.31);
      riderGroup.add(sole);
    }
  }

  return {
    root,
    leanGroup,
    frontFork,
    frontWheel,
    rearWheel,
    frontWheelSteerPivots: [frontFork],
    allSpinWheels: [frontWheel, rearWheel],
    isTwoWheeler: true,
    wheelRadius,
    hoodOrFrontGroup: null,
    paintMat,
    brakeLightMat,
    headlightCone,
    headlightBulbMat,
    tiffinPackage,
    driverMount,
    driverRig,
    damageAnchorLocal: new THREE.Vector3(0, 0.55, 0.45),
    basePaintHex: bodyColorHex,
  };
}

/**
 * Builds 4-wheel playable vehicle categories:
 * Sports Car, Luxury Sedan, SUV, Supercar, and Off-Road 4x4.
 */
function buildFourWheelerRig(params: {
  style:
    | 'sports_car'
    | 'luxury_sedan'
    | 'suv'
    | 'supercar'
    | 'offroad'
    | 'police_cruiser'
    | 'taxi';
  bodyColorHex: string;
  boxSpec: DeliveryBoxSpec;
  wheelSpec?: WheelSpec;
  characterAppearance?: CharacterAppearance;
  maxAnisotropy: number;
  enableSpotlight?: boolean;
  showDeliveryBox?: boolean;
  skipPoliceBeacons?: boolean;
  isTraffic?: boolean;
}): PlayerBikeRig {
  const {
    style,
    bodyColorHex,
    boxSpec,
    wheelSpec,
    characterAppearance,
    maxAnisotropy,
    enableSpotlight = true,
    showDeliveryBox = true,
    skipPoliceBeacons = false,
    isTraffic = false,
  } = params;

  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const frontFork = new THREE.Group(); // compatibility handle
  leanGroup.add(frontFork);

  const resolvedPaintHex =
    style === 'taxi'
      ? '#141418'
      : style === 'police_cruiser'
      ? '#F8FAFC'
      : bodyColorHex;

  const paintMat = (
    isTraffic
      ? sharedStdMat(`car_paint_${resolvedPaintHex}`, {
          color: new THREE.Color(resolvedPaintHex),
          roughness: 0.24,
          metalness: 0.45,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(resolvedPaintHex),
          roughness: 0.16,
          metalness: 0.48,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        })
  ) as THREE.MeshPhysicalMaterial;

  const trimMat = sharedStdMat('car_trim', {
    color: 0x18181b,
    roughness: 0.72,
    metalness: 0.14,
  });
  const underMat = sharedStdMat('car_under', {
    color: 0x090b10,
    roughness: 0.92,
    metalness: 0.08,
  });
  const chromeMat = sharedStdMat('car_chrome', {
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const interiorMat = sharedStdMat('car_interior', {
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.06,
  });
  const glassMat = sharedStdMat('car_glass_std', {
    color: 0x0b1628,
    roughness: 0.08,
    metalness: 0.65,
    transparent: true,
    opacity: 0.68,
  });
  const headlightBulbMat = isTraffic
    ? sharedStdMat('car_hl_bulb', {
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 0.9,
        roughness: 0.12,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 0.9,
        roughness: 0.12,
      });
  const brakeLightMat = isTraffic
    ? sharedStdMat('car_tl_bulb', {
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.72,
        roughness: 0.2,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.72,
        roughness: 0.2,
      });
  const amberLampMat = sharedStdMat('car_amber_lamp', {
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });

  const isSuv = style === 'suv';
  const isOffroad = style === 'offroad';
  const isPolice = style === 'police_cruiser';
  const isTaxi = style === 'taxi';
  const isSedan = style === 'luxury_sedan' || isPolice || isTaxi;
  const isSuper = style === 'supercar';
  const isSports = style === 'sports_car';

  if (isTaxi) {
    paintMat.color.set('#141418');
  } else if (isPolice) {
    paintMat.color.set('#F8FAFC');
  }

  const wheelRadius = isOffroad ? 0.44 : isSuv ? 0.39 : 0.34;
  const wheelWidth = isOffroad ? 0.28 : isSuv ? 0.25 : 0.23;
  const lenMul = isSedan ? 1.08 : isSuper ? 1.02 : 1.0;
  const bodyW = isOffroad ? 1.98 : isSuv ? 1.94 : isSuper ? 1.96 : 1.88;
  const trackHalf = bodyW * 0.5 - wheelWidth * 0.36;
  const frontZ = isSedan ? 1.4 : isSuper ? 1.35 : 1.3;
  const rearZ = isSedan ? -1.4 : isSuper ? -1.35 : -1.3;

  root.add(createContactShadow(bodyW + 0.52, 4.7 * lenMul));

  const frontWheelSteerPivots: THREE.Group[] = [];
  const allSpinWheels: THREE.Group[] = [];
  let frontWheelRef: THREE.Group | null = null;
  let rearWheelRef: THREE.Group | null = null;

  for (const sx of [-trackHalf, trackHalf]) {
    const fPivot = new THREE.Group();
    fPivot.position.set(sx, wheelRadius, frontZ);
    const fW = buildWheel(wheelRadius, wheelWidth, true, wheelSpec);
    fPivot.add(fW);
    leanGroup.add(fPivot);
    frontWheelSteerPivots.push(fPivot);
    allSpinWheels.push(fW);
    if (!frontWheelRef) frontWheelRef = fW;

    const rW = buildWheel(wheelRadius, wheelWidth, true, wheelSpec);
    rW.position.set(sx, wheelRadius, rearZ);
    leanGroup.add(rW);
    allSpinWheels.push(rW);
    if (!rearWheelRef) rearWheelRef = rW;
  }

  // Dark inner wheel-well liners + outer fender arch trim
  const archR = wheelRadius + (isOffroad ? 0.11 : 0.085);
  const archWellGeo = sharedGeo(
    `arch_well_${archR.toFixed(3)}_${wheelWidth.toFixed(3)}`,
    () =>
      new THREE.CylinderGeometry(
        archR - 0.015,
        archR - 0.015,
        wheelWidth + 0.12,
        10,
        1,
        false,
        0,
        Math.PI
      )
  );
  const archFlareGeo = sharedGeo(
    `arch_flare_${archR.toFixed(3)}`,
    () => new THREE.TorusGeometry(archR + 0.01, 0.042, 6, 12, Math.PI)
  );
  for (const sx of [-1, 1]) {
    for (const wz of [frontZ, rearZ]) {
      const well = new THREE.Mesh(archWellGeo, underMat);
      well.rotation.z = Math.PI / 2;
      well.rotation.y = Math.PI / 2;
      well.position.set(sx * (bodyW * 0.5 - wheelWidth * 0.48), wheelRadius, wz);
      leanGroup.add(well);

      const flare = new THREE.Mesh(
        archFlareGeo,
        isOffroad ? trimMat : paintMat
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sx * (bodyW * 0.5 - 0.01), wheelRadius + 0.01, wz);
      leanGroup.add(flare);
    }
  }

  // Sculpted Chassis, Pillars, Roof, Windows & Bumpers
  const hoodOrFrontGroup = new THREE.Group();
  leanGroup.add(hoodOrFrontGroup);

  // Dimensions shared across panels
  let rearEndZ = -2.06 * lenMul;
  let frontEndZ = 2.06 * lenMul;
  let sillY = 0.23;
  let beltY = 0.88;
  let hoodY = 0.78;
  let trunkY = 0.88;
  let roofY = 1.38;
  let cabinRearZ = -1.28 * lenMul;
  let cabinRoofRearZ = -0.82 * lenMul;
  let cabinRoofFrontZ = 0.34 * lenMul;
  let cabinFrontZ = 0.92 * lenMul;

  if (isSuv || isOffroad) {
    const lift = isOffroad ? 0.12 : 0.03;
    rearEndZ = -2.06;
    frontEndZ = 2.06;
    sillY = 0.32 + lift;
    beltY = 1.06 + lift;
    hoodY = 0.98 + lift;
    trunkY = 1.08 + lift;
    roofY = 1.7 + lift;
    cabinRearZ = -1.94;
    cabinRoofRearZ = -1.7;
    cabinRoofFrontZ = 0.36;
    cabinFrontZ = 0.96;
  } else if (isSuper || isSports) {
    rearEndZ = -2.06;
    frontEndZ = 2.08;
    sillY = 0.17;
    beltY = isSuper ? 0.76 : 0.82;
    hoodY = isSuper ? 0.58 : 0.68;
    trunkY = isSuper ? 0.84 : 0.84;
    roofY = isSuper ? 1.14 : 1.22;
    cabinRearZ = -1.42;
    cabinRoofRearZ = -0.78;
    cabinRoofFrontZ = 0.22;
    cabinFrontZ = 0.92;
  } else {
    // Classic 3-Box Sedan / Police Interceptor / Kaali-Peeli Taxi
    rearEndZ = -2.18;
    frontEndZ = 2.18;
    sillY = 0.22;
    beltY = 0.88;
    hoodY = 0.82;
    trunkY = 0.9;
    roofY = 1.38;
    cabinRearZ = -1.42;
    cabinRoofRearZ = -0.86;
    cabinRoofFrontZ = 0.34;
    cabinFrontZ = 0.98;
  }

  // 1. Lower Automotive Body with Carved Wheel-Arch Cutouts (Cached ExtrudeGeometry)
  const lowerGeo = sharedGeo(`car_lower_${style}_${bodyW.toFixed(2)}`, () => {
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(rearEndZ + 0.06, sillY + 0.08);
    lowerShape.lineTo(rearZ - archR, sillY);
    lowerShape.absarc(rearZ, wheelRadius, archR, Math.PI, 0, true);
    lowerShape.lineTo(frontZ - archR, sillY);
    lowerShape.absarc(frontZ, wheelRadius, archR, Math.PI, 0, true);
    lowerShape.lineTo(frontEndZ - 0.06, sillY + 0.03);
    lowerShape.quadraticCurveTo(frontEndZ + 0.04, sillY + 0.14, frontEndZ, hoodY - 0.16);
    lowerShape.quadraticCurveTo(frontEndZ - 0.08, hoodY, frontZ + 0.22, hoodY + 0.05);
    lowerShape.lineTo(cabinFrontZ, beltY);
    lowerShape.lineTo(cabinRearZ, trunkY);
    lowerShape.lineTo(rearEndZ + 0.06, trunkY - 0.03);
    lowerShape.quadraticCurveTo(rearEndZ - 0.03, trunkY - 0.14, rearEndZ, sillY + 0.2);
    lowerShape.closePath();
    return createProfileExtrude(lowerShape, bodyW, 0.045, 2);
  });

  const lowerBody = new THREE.Mesh(lowerGeo, paintMat);
  lowerBody.castShadow = !isTraffic;
  lowerBody.receiveShadow = true;
  leanGroup.add(lowerBody);

  // Sculpted Raised Hood Center Bulge
  const hoodLen = frontEndZ - cabinFrontZ - 0.18;
  const hoodBulge = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.56, 0.05, Math.max(0.5, hoodLen)),
    paintMat
  );
  hoodBulge.position.set(
    0,
    (hoodY + beltY) * 0.5 - 0.01,
    cabinFrontZ + hoodLen * 0.5 + 0.06
  );
  hoodBulge.rotation.x = isSuper ? 0.14 : 0.06;
  leanGroup.add(hoodBulge);

  // Dark Underbody Floor Pan & Rocker Skirts
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW - 0.18, 0.08, frontEndZ - rearEndZ - 0.3),
    underMat
  );
  floorPan.position.set(0, sillY + 0.04, 0);
  leanGroup.add(floorPan);

  // 2. Interior Cabin Floor + Front/Rear Seats (Visible through tinted windows!)
  const interiorSeat = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.68, 0.34, 0.44),
    interiorMat
  );
  interiorSeat.position.set(0, beltY - 0.06, -0.15);
  leanGroup.add(interiorSeat);

  const rearBench = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.72, 0.32, 0.42),
    interiorMat
  );
  rearBench.position.set(0, beltY - 0.05, -0.78);
  leanGroup.add(rearBench);

  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.76, 0.18, 0.26),
    trimMat
  );
  dash.position.set(0, beltY + 0.01, cabinFrontZ - 0.25);
  leanGroup.add(dash);

  // 3. Tinted Greenhouse Glass Block (Cached ExtrudeGeometry)
  const glassW = bodyW * 0.78;
  const glassGeo = sharedGeo(`car_glass_${style}_${glassW.toFixed(2)}`, () => {
    const glassShape = new THREE.Shape();
    glassShape.moveTo(cabinRearZ + 0.05, trunkY - 0.03);
    glassShape.lineTo(cabinRoofRearZ + 0.03, roofY - 0.05);
    glassShape.lineTo(cabinRoofFrontZ - 0.03, roofY - 0.05);
    glassShape.lineTo(cabinFrontZ - 0.05, beltY - 0.03);
    glassShape.closePath();
    return createProfileExtrude(glassShape, glassW, 0.015, 1);
  });

  const greenhouseGlass = new THREE.Mesh(glassGeo, glassMat);
  leanGroup.add(greenhouseGlass);

  // 4. Solid Body-Painted Roof + Crisp A / B / C Pillars & Window Trim
  const roofLen = cabinRoofFrontZ - cabinRoofRearZ + 0.08;
  const roofCenterZ = (cabinRoofFrontZ + cabinRoofRearZ) * 0.5;
  const roofW = bodyW * 0.8;
  const roofColorMat = isTaxi
    ? sharedStdMat('car_taxi_roof', {
        color: 0xfacc15,
        roughness: 0.24,
        metalness: 0.2,
      })
    : paintMat;

  const roofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(roofW, 0.065, roofLen),
    roofColorMat
  );
  roofPanel.position.set(0, roofY - 0.02, roofCenterZ);
  leanGroup.add(roofPanel);

  // A-Pillars (windshield frame) & C-Pillars (rear glass frame) + B-Pillar divider
  const aLen = Math.hypot(cabinFrontZ - cabinRoofFrontZ, roofY - beltY);
  const aAngle = Math.atan2(cabinFrontZ - cabinRoofFrontZ, roofY - beltY);
  const cLen = Math.hypot(cabinRoofRearZ - cabinRearZ, roofY - trunkY);
  const cAngle = Math.atan2(cabinRoofRearZ - cabinRearZ, roofY - trunkY);

  for (const sx of [-1, 1]) {
    const aPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, aLen, 0.085),
      roofColorMat
    );
    aPillar.position.set(
      sx * (roofW * 0.5 - 0.02),
      (roofY + beltY) * 0.5 - 0.01,
      (cabinFrontZ + cabinRoofFrontZ) * 0.5
    );
    aPillar.rotation.x = aAngle;
    leanGroup.add(aPillar);

    const cPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, cLen, 0.13),
      paintMat
    );
    cPillar.position.set(
      sx * (roofW * 0.5 - 0.02),
      (roofY + trunkY) * 0.5 - 0.01,
      (cabinRearZ + cabinRoofRearZ) * 0.5
    );
    cPillar.rotation.x = -cAngle;
    leanGroup.add(cPillar);

    if (!isSuper && !isSports) {
      const bPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, roofY - beltY, 0.09),
        trimMat
      );
      bPillar.position.set(
        sx * (roofW * 0.5 - 0.01),
        (roofY + beltY) * 0.5,
        (cabinRoofFrontZ + cabinRoofRearZ) * 0.45
      );
      leanGroup.add(bPillar);
    }

    // Side Chrome/Matte Beltline Trim & Door Handles + Door Panel Seam
    const sideTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.042, frontZ - rearZ - 0.72),
      isSedan ? chromeMat : trimMat
    );
    sideTrim.position.set(sx * (bodyW * 0.5 + 0.005), sillY + 0.34, 0);
    leanGroup.add(sideTrim);

    const handleF = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.035, 0.14),
      chromeMat
    );
    handleF.position.set(sx * (bodyW * 0.5 + 0.008), beltY - 0.09, 0.12);
    leanGroup.add(handleF);

    if (isSedan || isSuv || isOffroad) {
      const handleR = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.035, 0.14),
        chromeMat
      );
      handleR.position.set(sx * (bodyW * 0.5 + 0.008), beltY - 0.09, -0.68);
      leanGroup.add(handleR);
    }
  }

  // 5. Wrap-Around Front & Rear Bumpers + Multi-Slat Radiator Grille + Exhaust
  const bumperMat = isSedan ? chromeMat : trimMat;
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW - 0.04, 0.13, 0.16),
    bumperMat
  );
  frontBumper.position.set(0, sillY + 0.11, frontEndZ + 0.03);
  hoodOrFrontGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW - 0.04, 0.13, 0.16),
    bumperMat
  );
  rearBumper.position.set(0, sillY + 0.12, rearEndZ - 0.03);
  leanGroup.add(rearBumper);

  // Recessed Radiator Grille + Chrome/Dark Horizontal Slats
  const grilleW = isSuv || isOffroad ? 1.06 : 0.96;
  const grilleH = isSuv || isOffroad ? 0.26 : 0.18;
  const grilleY = sillY + 0.31;
  const grilleHousing = new THREE.Mesh(
    new THREE.BoxGeometry(grilleW, grilleH, 0.06),
    trimMat
  );
  grilleHousing.position.set(0, grilleY, frontEndZ + 0.005);
  hoodOrFrontGroup.add(grilleHousing);

  for (let sl = -1; sl <= 1; sl++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(grilleW - 0.08, 0.018, 0.07),
      isSedan || isSuv ? chromeMat : trimMat
    );
    slat.position.set(0, grilleY + sl * 0.052, frontEndZ + 0.01);
    hoodOrFrontGroup.add(slat);
  }

  // Dual Chrome Exhaust Tips
  for (const ex of [-0.52, 0.52]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.18, 10),
      chromeMat
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, sillY + 0.05, rearEndZ - 0.06);
    leanGroup.add(pipe);
  }

  // Category-Specific Spoilers, Bull Bars, Taxi Livery, Police Interceptor Package
  if (isOffroad) {
    const bullBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.34, 0.12),
      trimMat
    );
    bullBar.position.set(0, sillY + 0.32, frontEndZ + 0.12);
    hoodOrFrontGroup.add(bullBar);

    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(roofW - 0.08, 0.07, roofLen - 0.1),
      trimMat
    );
    rack.position.set(0, roofY + 0.045, roofCenterZ);
    leanGroup.add(rack);

    const spare = buildWheel(0.38, 0.24, false, wheelSpec);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, beltY + 0.08, rearEndZ - 0.16);
    leanGroup.add(spare);
  } else if (isSuper || isSports) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW - 0.18, 0.045, 0.24),
      trimMat
    );
    wing.position.set(0, trunkY + 0.2, rearEndZ + 0.18);
    leanGroup.add(wing);
    for (const sx of [-0.5, 0.5]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.22, 0.16),
        trimMat
      );
      strut.position.set(sx, trunkY + 0.09, rearEndZ + 0.18);
      leanGroup.add(strut);
    }
    const splitter = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW - 0.12, 0.05, 0.22),
      trimMat
    );
    splitter.position.set(0, sillY + 0.02, frontEndZ + 0.05);
    hoodOrFrontGroup.add(splitter);
  }

  if (isTaxi) {
    const yellowBandMat = sharedStdMat('car_taxi_band', {
      color: 0xfacc15,
      roughness: 0.24,
      metalness: 0.2,
    });
    const yellowStripe = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.015, 0.11, 2.55),
      yellowBandMat
    );
    yellowStripe.position.set(0, sillY + 0.34, 0);
    leanGroup.add(yellowStripe);

    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.15, 0.22),
      sharedStdMat('car_taxi_sign', {
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.85,
      })
    );
    taxiSign.position.set(0, roofY + 0.08, 0.02);
    leanGroup.add(taxiSign);
  }

  let policeSirens: PlayerBikeRig['policeSirens'] = null;
  if (isPolice) {
    const navyPaint = sharedStdMat('car_police_navy', {
      color: 0x1e3a8a,
      roughness: 0.24,
      metalness: 0.35,
    });
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.014, 0.44, 1.98),
      navyPaint
    );
    doorPanel.position.set(0, sillY + 0.35, -0.1);
    leanGroup.add(doorPanel);

    const pushBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.32, 0.12),
      trimMat
    );
    pushBar.position.set(0, sillY + 0.24, frontEndZ + 0.14);
    hoodOrFrontGroup.add(pushBar);

    const barMount = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.055, 0.24),
      trimMat
    );
    barMount.position.set(0, roofY + 0.03, -0.25);
    leanGroup.add(barMount);

    if (!skipPoliceBeacons) {
      const sirenRedMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.25,
      });
      const sirenBlueMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.25,
      });
      const barR = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.09, 0.2),
        sirenRedMat
      );
      barR.position.set(-0.27, roofY + 0.08, -0.25);
      leanGroup.add(barR);
      const barB = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.09, 0.2),
        sirenBlueMat
      );
      barB.position.set(0.27, roofY + 0.08, -0.25);
      leanGroup.add(barB);

      policeSirens = { red: sirenRedMat, blue: sirenBlueMat };
    }
  }

  // Headlight Projectors with Chrome Bezels, Tail Lamp Clusters, Wing Mirrors & Plates
  const frontLightY = grilleY + 0.03;
  const rearLightY = trunkY - 0.16;

  for (const sx of [-1, 1]) {
    const hlBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 0.05),
      chromeMat
    );
    hlBezel.position.set(sx * (bodyW * 0.35), frontLightY, frontEndZ + 0.004);
    hoodOrFrontGroup.add(hlBezel);

    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.1, 0.065),
      headlightBulbMat
    );
    hl.position.set(sx * (bodyW * 0.35), frontLightY, frontEndZ + 0.008);
    hoodOrFrontGroup.add(hl);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.11, 0.055),
      brakeLightMat
    );
    tl.position.set(sx * (bodyW * 0.35), rearLightY, rearEndZ - 0.005);
    leanGroup.add(tl);

    const indicator = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.06, 0.06),
      amberLampMat
    );
    indicator.position.set(sx * (bodyW * 0.42), rearLightY + 0.04, rearEndZ - 0.008);
    leanGroup.add(indicator);

    const mirrorStalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.035, 0.05),
      trimMat
    );
    mirrorStalk.position.set(sx * (bodyW * 0.48), beltY + 0.04, cabinFrontZ - 0.2);
    leanGroup.add(mirrorStalk);

    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.08, 0.11),
      paintMat
    );
    mirror.position.set(sx * (bodyW * 0.54), beltY + 0.05, cabinFrontZ - 0.21);
    leanGroup.add(mirror);
  }

  const plateTex = createNumberPlateTexture(
    'MH 02 TT 8080',
    true,
    maxAnisotropy
  );
  const plateMat = sharedStdMat(`plate_mat_${maxAnisotropy}`, {
    map: plateTex,
    roughness: 0.4,
  });
  const plateGeo = sharedGeo('car_plate_geo', () => new THREE.BoxGeometry(0.36, 0.1, 0.02));
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, rearLightY - 0.14, rearEndZ - 0.02);
  leanGroup.add(rearPlate);

  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, sillY + 0.11, frontEndZ + 0.115);
  hoodOrFrontGroup.add(frontPlate);

  // SpotLight attached to front
  const headlightCone = new THREE.SpotLight(
    0xfffbeb,
    0,
    52,
    Math.PI / 4.5,
    0.45,
    1.1
  );
  if (enableSpotlight) {
    headlightCone.position.set(0, frontLightY + 0.08, frontEndZ + 0.12);
    const lightTarget = new THREE.Object3D();
    lightTarget.position.set(0, -0.1, 20);
    leanGroup.add(lightTarget);
    headlightCone.target = lightTarget;
    leanGroup.add(headlightCone);
  }

  // Only allocate delivery bag texture when actually needed!
  const tiffinPackage = new THREE.Mesh(
    sharedGeo('tiffin_pkg_geo', () => new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8)),
    chromeMat
  );
  tiffinPackage.visible = false;
  if (showDeliveryBox) {
    const bagScale = 0.8 + boxSpec.tier * 0.08;
    const bagColor = boxSpec.tier === 1 ? '#DC2626' : boxSpec.accentColor;
    const boxTex = createBoxLogoTexture(bagColor, maxAnisotropy);
    const boxMat = sharedStdMat(`box_mat_${bagColor}_${maxAnisotropy}`, {
      map: boxTex,
      roughness: 0.78,
    });
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.46 * bagScale, 0.36 * bagScale, 0.44 * bagScale),
      boxMat
    );
    bagMesh.position.set(
      0,
      isOffroad ? roofY + 0.24 : isSuv ? roofY + 0.18 : trunkY + 0.18,
      isOffroad || isSuv ? -0.8 : rearEndZ + 0.56
    );
    leanGroup.add(bagMesh);
    tiffinPackage.position.set(
      bagMesh.position.x,
      bagMesh.position.y + 0.24,
      bagMesh.position.z
    );
  }
  leanGroup.add(tiffinPackage);

  // Interior Steering Wheel + Seated Customizable Gangster Protagonist
  const wheelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.02, 8, 18),
    trimMat
  );
  wheelRing.position.set(-0.34, beltY + 0.08, cabinFrontZ - 0.36);
  wheelRing.rotation.x = -0.35;
  leanGroup.add(wheelRing);

  const driverMount = new THREE.Group();
  driverMount.position.set(-0.34, beltY - 0.38, -0.05);
  leanGroup.add(driverMount);

  let driverRig: ProtagonistRig | null = null;
  if (characterAppearance) {
    driverRig = buildProtagonistRig(characterAppearance);
    updateProtagonistAnimation(driverRig, 'DRIVE_CAR', 1, 0, 0);
    driverMount.add(driverRig.root);
  }

  return {
    root,
    leanGroup,
    frontFork,
    frontWheel: frontWheelRef!,
    rearWheel: rearWheelRef!,
    frontWheelSteerPivots,
    allSpinWheels,
    isTwoWheeler: false,
    wheelRadius,
    hoodOrFrontGroup,
    paintMat,
    brakeLightMat,
    headlightCone,
    headlightBulbMat,
    tiffinPackage,
    driverMount,
    driverRig,
    damageAnchorLocal: new THREE.Vector3(0, frontLightY + 0.22, frontEndZ - 0.45),
    basePaintHex: bodyColorHex,
    policeSirens,
    isPoliceCruiser: isPolice,
  };
}

export type TrafficVehicleKind =
  | 'auto'
  | 'car'
  | 'sports'
  | 'suv'
  | 'sedan'
  | 'offroad'
  | 'supercar'
  | 'taxi'
  | 'police'
  | 'ambulance'
  | 'bus'
  | 'truck'
  | 'bike'
  | 'bicycle';

export function buildTrafficVehicle(kind: TrafficVehicleKind): THREE.Group {
  if (
    kind === 'car' ||
    kind === 'sports' ||
    kind === 'police' ||
    kind === 'suv' ||
    kind === 'sedan' ||
    kind === 'offroad' ||
    kind === 'supercar' ||
    kind === 'taxi'
  ) {
    const carPalette = [
      '#F8FAFC',
      '#64748B',
      '#2563EB',
      '#B91C1C',
      '#0F766E',
      '#1E293B',
      '#78350F',
    ];
    const mappedStyle:
      | 'sports_car'
      | 'luxury_sedan'
      | 'suv'
      | 'supercar'
      | 'offroad'
      | 'police_cruiser'
      | 'taxi' =
      kind === 'sedan' || kind === 'car'
        ? 'luxury_sedan'
        : kind === 'sports'
        ? 'sports_car'
        : kind === 'suv'
        ? 'suv'
        : kind === 'offroad'
        ? 'offroad'
        : kind === 'taxi'
        ? 'taxi'
        : kind === 'police'
        ? 'police_cruiser'
        : 'supercar';
    const colors: Record<string, string> = {
      car: carPalette[Math.floor(Math.random() * carPalette.length)],
      sports: '#F59E0B',
      suv: '#334155',
      sedan: '#1E293B',
      offroad: '#059669',
      supercar: '#DC2626',
      taxi: '#111827',
      police: '#F8FAFC',
    };
    const rig = buildFourWheelerRig({
      style: mappedStyle,
      bodyColorHex: colors[kind],
      boxSpec: {
        id: 'none',
        name: '',
        tier: 1,
        capacityBonus: 0,
        heatBonusPct: 0,
        price: 0,
        accentColor: '#18181B',
        description: '',
      },
      maxAnisotropy: 1,
      enableSpotlight: false,
      showDeliveryBox: false,
      skipPoliceBeacons: kind === 'police',
      isTraffic: true,
    });
    return rig.root;
  }
  const g = new THREE.Group();
  const glassMat = sharedStdMat('traffic_glass', {
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.85,
  });
  const headlightMat = sharedStdMat('traffic_hl', {
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const tailMat = sharedStdMat('traffic_tl', {
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const trimMat = sharedStdMat('traffic_trim', {
    color: 0x18181b,
    roughness: 0.78,
  });
  const chromeMat = sharedStdMat('traffic_chrome', {
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });

  if (kind === 'ambulance') {
    // Emergency Hospital Ambulance Van
    const whiteMat = sharedStdMat('traffic_amb_white', {
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.15,
    });
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.35,
    });
    const redBeacon = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.0,
    });

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 1.65, 3.3),
      whiteMat
    );
    box.position.set(0, 1.32, -0.55);
    box.castShadow = true;
    g.add(box);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 0.24, 3.32),
      redMat
    );
    stripe.position.set(0, 1.0, -0.55);
    g.add(stripe);

    // Side & Roof Red Crosses
    for (const sx of [-1.04, 1.04]) {
      const crossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.18, 0.56),
        redMat
      );
      crossH.position.set(sx, 1.58, -0.55);
      const crossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.56, 0.18),
        redMat
      );
      crossV.position.set(sx, 1.58, -0.55);
      g.add(crossH, crossV);
    }

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 1.25, 1.35),
      whiteMat
    );
    cab.position.set(0, 1.1, 1.72);
    cab.castShadow = true;
    g.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.65, 0.08),
      glassMat
    );
    windshield.position.set(0, 1.38, 2.38);
    windshield.rotation.x = -0.15;
    g.add(windshield);

    const sirenBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.14, 0.24),
      redBeacon
    );
    sirenBar.position.set(0, 2.2, 0.85);
    g.add(sirenBar);

    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.14, 0.06),
        headlightMat
      );
      hl.position.set(sx, 0.72, 2.4);
      g.add(hl);
    }

    for (const sx of [-0.94, 0.94]) {
      for (const sz of [-1.45, 1.45]) {
        const w = buildWheel(0.36, 0.24, false);
        w.position.set(sx, 0.36, sz);
        g.add(w);
      }
    }
  } else if (kind === 'truck') {
    // Cab-Over Commercial Tanker / Delivery Truck (matching reference background!)
    const cabMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.3,
      metalness: 0.25,
      clearcoat: 0.65,
    });
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.7,
    });

    // Chassis rail
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.28, 6.4),
      trimMat
    );
    chassis.position.set(0, 0.62, 0);
    g.add(chassis);

    // Sculpted Cab-Over Front Cabin
    const cabShape = new THREE.Shape();
    cabShape.moveTo(1.25, 0.52);
    cabShape.lineTo(1.25, 2.38);
    cabShape.quadraticCurveTo(1.3, 2.58, 1.65, 2.58);
    cabShape.lineTo(2.75, 2.52);
    cabShape.quadraticCurveTo(3.08, 2.45, 3.16, 1.72);
    cabShape.lineTo(3.2, 0.55);
    cabShape.closePath();
    const cab = new THREE.Mesh(
      createProfileExtrude(cabShape, 2.22, 0.08, 3),
      cabMat
    );
    cab.castShadow = true;
    g.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(2.04, 0.85, 0.1),
      glassMat
    );
    windshield.position.set(0, 1.98, 3.14);
    windshield.rotation.x = -0.14;
    g.add(windshield);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.5, 0.08),
      trimMat
    );
    grille.position.set(0, 1.05, 3.19);
    g.add(grille);

    for (const sx of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.15, 0.06),
        headlightMat
      );
      hl.position.set(sx, 0.78, 3.2);
      g.add(hl);
    }

    // Cylindrical Rear Tanker Body + Chrome Band Rings
    const tankCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.06, 4.1, 20),
      tankMat
    );
    tankCyl.rotation.x = Math.PI / 2;
    tankCyl.position.set(0, 1.72, -1.05);
    tankCyl.castShadow = true;
    g.add(tankCyl);

    for (const tz of [-2.4, -1.05, 0.3]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08, 1.08, 0.14, 20),
        cabMat
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 1.72, tz);
      g.add(band);
    }

    for (const sx of [-1.02, 1.02]) {
      for (const sz of [-2.4, -1.2, 2.1]) {
        const w = buildWheel(0.44, 0.28, false);
        w.position.set(sx, 0.44, sz);
        g.add(w);
      }
    }
  } else if (kind === 'auto') {
    const greenMat = new THREE.MeshPhysicalMaterial({
      color: 0x15803d,
      roughness: 0.32,
      metalness: 0.22,
      clearcoat: 0.75,
    });
    const yellowMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.18,
      clearcoat: 0.75,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
    });

    const tubShape = new THREE.Shape();
    tubShape.moveTo(-1.05, 0.26);
    tubShape.lineTo(-1.05, 0.96);
    tubShape.lineTo(-0.35, 0.94);
    tubShape.lineTo(-0.22, 0.42);
    tubShape.lineTo(0.45, 0.42);
    tubShape.quadraticCurveTo(0.65, 0.9, 1.05, 0.94);
    tubShape.quadraticCurveTo(1.16, 0.55, 1.04, 0.28);
    tubShape.closePath();

    const tub = new THREE.Mesh(
      createProfileExtrude(tubShape, 1.32, 0.04, 3),
      greenMat
    );
    tub.castShadow = true;
    g.add(tub);

    const noseShape = new THREE.Shape();
    noseShape.moveTo(0.48, 0.32);
    noseShape.quadraticCurveTo(0.64, 0.94, 1.04, 0.95);
    noseShape.quadraticCurveTo(1.18, 0.58, 1.06, 0.32);
    noseShape.closePath();
    g.add(
      new THREE.Mesh(createProfileExtrude(noseShape, 1.12, 0.04, 3), yellowMat)
    );

    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12),
      headlightMat
    );
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.64, 1.13);
    g.add(hl);

    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.09, 0.08),
      trimMat
    );
    bumper.position.set(0, 0.33, 1.12);
    g.add(bumper);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.46, 0.06),
      glassMat
    );
    windshield.position.set(0, 1.15, 0.78);
    windshield.rotation.x = -0.35;
    g.add(windshield);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-1.05, 1.38);
    roofShape.quadraticCurveTo(-1.12, 1.56, -0.86, 1.62);
    roofShape.lineTo(0.45, 1.6);
    roofShape.quadraticCurveTo(0.7, 1.54, 0.68, 1.35);
    roofShape.lineTo(0.45, 1.4);
    roofShape.lineTo(-0.92, 1.42);
    roofShape.closePath();

    const roof = new THREE.Mesh(
      createProfileExtrude(roofShape, 1.34, 0.04, 3),
      canopyMat
    );
    roof.castShadow = true;
    g.add(roof);

    for (const sx of [-0.58, 0.58]) {
      const poleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.92, 0.65),
        new THREE.Vector3(sx, 1.42, 0.58),
        new THREE.Vector3(sx, 1.44, -0.95),
        new THREE.Vector3(sx, 0.94, -0.98),
      ]);
      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(poleCurve, 14, 0.022, 6, false),
          chromeMat
        )
      );

      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.09, 0.04),
        tailMat
      );
      tail.position.set(sx * 0.85, 0.58, -1.06);
      g.add(tail);
    }

    const wR = 0.23;
    const wF = buildWheel(wR, 0.14, false);
    wF.position.set(0, wR, 0.94);
    g.add(wF);
    for (const sx of [-0.62, 0.62]) {
      const wBack = buildWheel(wR, 0.15, false);
      wBack.position.set(sx, wR, -0.74);
      g.add(wBack);
    }
  } else if (kind === 'bus') {
    const busColors = [0xdc2626, 0x0284c7, 0xd97706];
    const col = busColors[Math.floor(Math.random() * busColors.length)];
    const busMat = new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.35,
      metalness: 0.25,
      clearcoat: 0.6,
    });

    const busShape = new THREE.Shape();
    busShape.moveTo(-3.4, 0.45);
    busShape.lineTo(-3.4, 2.75);
    busShape.quadraticCurveTo(-3.36, 2.95, -3.15, 2.95);
    busShape.lineTo(3.0, 2.95);
    busShape.quadraticCurveTo(3.38, 2.9, 3.45, 2.4);
    busShape.lineTo(3.48, 0.5);
    busShape.closePath();

    const hull = new THREE.Mesh(
      createProfileExtrude(busShape, 2.38, 0.08, 3),
      busMat
    );
    hull.castShadow = true;
    g.add(hull);

    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.41, 0.88, 6.2),
      glassMat
    );
    sideGlass.position.set(0, 2.02, 0.12);
    g.add(sideGlass);

    const frontWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 0.95, 0.12),
      glassMat
    );
    frontWindshield.position.set(0, 1.98, 3.43);
    g.add(frontWindshield);

    const ledSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.22, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
      })
    );
    ledSign.position.set(0, 2.66, 3.42);
    g.add(ledSign);

    for (const rz of [-1.4, 0.9]) {
      const ac = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.24, 1.25),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
      );
      ac.position.set(0, 3.06, rz);
      g.add(ac);
    }

    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.28, 0.14),
      trimMat
    );
    bumper.position.set(0, 0.54, 3.46);
    g.add(bumper);

    for (const sx of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.16, 0.06),
        headlightMat
      );
      hl.position.set(sx, 0.82, 3.47);
      g.add(hl);

      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.26, 0.06),
        tailMat
      );
      tl.position.set(sx, 0.92, -3.41);
      g.add(tl);
    }

    for (const sx of [-1.08, 1.08]) {
      for (const sz of [-2.15, 2.15]) {
        const w = buildWheel(0.42, 0.26, false);
        w.position.set(sx, 0.42, sz);
        g.add(w);
      }
    }
  } else if (kind === 'bicycle') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.75,
    });
    const wf = buildWheel(0.29, 0.06, false);
    wf.position.set(0, 0.29, 0.52);
    g.add(wf);
    const wr = buildWheel(0.29, 0.06, false);
    wr.position.set(0, 0.29, -0.52);
    g.add(wr);

    const frameCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.29, -0.52),
      new THREE.Vector3(0, 0.66, -0.18),
      new THREE.Vector3(0, 0.68, 0.36),
      new THREE.Vector3(0, 0.32, 0.02),
      new THREE.Vector3(0, 0.29, -0.52),
    ]);
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(frameCurve, 16, 0.02, 6, false),
        frameMat
      )
    );

    const rider = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.13, 0.34, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 })
    );
    rider.position.set(0, 0.98, -0.08);
    rider.rotation.x = 0.3;
    rider.castShadow = true;
    g.add(rider);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 })
    );
    head.position.set(0, 1.32, 0.02);
    g.add(head);
  } else {
    // Traffic Scooter / Commuter Motorcycle
    const wf = buildWheel(0.29, 0.14, true);
    wf.position.set(0, 0.29, 0.65);
    g.add(wf);
    const wr = buildWheel(0.29, 0.15, false);
    wr.position.set(0, 0.29, -0.65);
    g.add(wr);

    const bodyGeo = buildLoftedShell(
      [
        { z: -0.78, cy: 0.56, rx: 0.14, ry: 0.1 },
        { z: -0.4, cy: 0.54, rx: 0.23, ry: 0.18 },
        { z: 0.15, cy: 0.56, rx: 0.18, ry: 0.15 },
        { z: 0.58, cy: 0.54, rx: 0.16, ry: 0.16 },
      ],
      16
    );
    const body = new THREE.Mesh(
      bodyGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.25,
        metalness: 0.45,
        clearcoat: 0.85,
      })
    );
    body.castShadow = true;
    g.add(body);

    const rider = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.145, 0.32, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.72 })
    );
    rider.position.set(0, 1.0, -0.06);
    rider.rotation.x = 0.22;
    rider.castShadow = true;
    g.add(rider);

    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 12, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.2,
        clearcoat: 0.9,
      })
    );
    helm.position.set(0, 1.36, 0.02);
    g.add(helm);
  }

  // Remove unused old car/sports/police branches by ensuring remaining traffic vehicles get contact shadows
  if (kind === 'bus' || kind === 'truck') {
    g.add(createContactShadow(2.9, 7.6));
  } else if (kind === 'ambulance') {
    g.add(createContactShadow(2.4, 5.2));
  } else if (kind === 'auto') {
    g.add(createContactShadow(1.6, 2.5));
  } else {
    g.add(createContactShadow(0.95, 1.9));
  }

  return g;
}

export interface PedestrianRig {
  root: THREE.Group;
  head?: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  calfL?: THREE.Object3D;
  calfR?: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  forearmL?: THREE.Object3D;
  forearmR?: THREE.Object3D;
}

/**
 * Builds an expressive ~1.74m stylized-realistic street pedestrian
 * inspired by Downtown 1930s Mafia & modern Indian urban life:
 * tailored coats/suits/jackets/kurtis, facial anatomy (jawline, nose, eyes, brow, ears),
 * fedoras/flat caps/sunglasses/hairstyles, knee & elbow articulated 2-segment limbs,
 * and soft ground contact shadows.
 */
export function buildPedestrian(): PedestrianRig {
  const root = new THREE.Group();
  root.add(createContactShadow(0.62, 0.62));

  type HatKind = 'fedora' | 'flatcap' | 'none';
  interface PedArchetype {
    top: number;
    shirt: number;
    tie: number | null;
    pants: number;
    shoe: number;
    isDress: boolean;
    hasJacket: boolean;
    hat: HatKind;
    hatColor: number;
    glasses: boolean;
    mustache: boolean;
    carry: 'briefcase' | 'bag' | 'none';
  }

  const archetypes: PedArchetype[] = [
    {
      // Charcoal double-breasted pinstripe gangster suit + crimson tie + fedora
      top: 0x262932,
      shirt: 0xf1f5f9,
      tie: 0x991b1b,
      pants: 0x1f232c,
      shoe: 0x111113,
      isDress: false,
      hasJacket: true,
      hat: 'fedora',
      hatColor: 0x1c1917,
      glasses: false,
      mustache: true,
      carry: 'briefcase',
    },
    {
      // Espresso trench coat + cream vest + brown fedora
      top: 0x4a3525,
      shirt: 0xfef3c7,
      tie: 0x7c2d12,
      pants: 0x292524,
      shoe: 0x1c1410,
      isDress: false,
      hasJacket: true,
      hat: 'fedora',
      hatColor: 0x3b2a1e,
      glasses: true,
      mustache: true,
      carry: 'none',
    },
    {
      // Classic Indian street leather biker jacket + dark denim + aviators
      top: 0x18181b,
      shirt: 0xe2e8f0,
      tie: null,
      pants: 0x1e3a5f,
      shoe: 0x0f172a,
      isDress: false,
      hasJacket: true,
      hat: 'none',
      hatColor: 0x18181b,
      glasses: true,
      mustache: false,
      carry: 'none',
    },
    {
      // Navy blazer + khaki chinos + newsboy flat cap
      top: 0x1e3a5f,
      shirt: 0xf8fafc,
      tie: 0x0f766e,
      pants: 0x786752,
      shoe: 0x3b2416,
      isDress: false,
      hasJacket: true,
      hat: 'flatcap',
      hatColor: 0x475569,
      glasses: false,
      mustache: true,
      carry: 'bag',
    },
    {
      // Teal-emerald tailored dress / kurti + hair bun + handbag
      top: 0x0f766e,
      shirt: 0xf8fafc,
      tie: null,
      pants: 0x0f766e,
      shoe: 0x1e1b18,
      isDress: true,
      hasJacket: false,
      hat: 'none',
      hatColor: 0x111827,
      glasses: false,
      mustache: false,
      carry: 'bag',
    },
    {
      // Crimson vintage coat-dress + heels + clutch bag
      top: 0x9f1239,
      shirt: 0xfde68a,
      tie: null,
      pants: 0x18181b,
      shoe: 0x18181b,
      isDress: true,
      hasJacket: false,
      hat: 'none',
      hatColor: 0x111827,
      glasses: true,
      mustache: false,
      carry: 'bag',
    },
    {
      // Crisp white linen shirt + charcoal trousers + flat cap
      top: 0x475569,
      shirt: 0xf8fafc,
      tie: 0x1e293b,
      pants: 0x1e293b,
      shoe: 0x0f172a,
      isDress: false,
      hasJacket: true,
      hat: 'flatcap',
      hatColor: 0x334155,
      glasses: false,
      mustache: false,
      carry: 'none',
    },
  ];
  const style = archetypes[Math.floor(Math.random() * archetypes.length)];
  const skinTones = [0xc68642, 0xb87333, 0xd49a6a, 0x8d5524, 0xdba97b];
  const skinCol = skinTones[Math.floor(Math.random() * skinTones.length)];
  const hairCols = [0x111827, 0x1c1410, 0x292524, 0x3f2e21];
  const hairCol = hairCols[Math.floor(Math.random() * hairCols.length)];

  const topMat = sharedStdMat(`ped_top_${style.top}`, {
    color: style.top,
    roughness: 0.78,
    metalness: style.top === 0x18181b ? 0.14 : 0.04,
  });
  const shirtMat = sharedStdMat(`ped_shirt_${style.shirt}`, {
    color: style.shirt,
    roughness: 0.72,
  });
  const pantsMat = sharedStdMat(`ped_pants_${style.pants}`, {
    color: style.pants,
    roughness: 0.85,
  });
  const skinMat = sharedStdMat(`ped_skin_${skinCol}`, {
    color: skinCol,
    roughness: 0.6,
  });
  const hairMat = sharedStdMat(`ped_hair_${hairCol}`, {
    color: hairCol,
    roughness: 0.86,
  });
  const shoeMat = sharedStdMat(`ped_shoe_${style.shoe}`, {
    color: style.shoe,
    roughness: 0.36,
    metalness: 0.18,
  });
  const leatherMat = sharedStdMat('ped_leather', {
    color: 0x1c1410,
    roughness: 0.48,
    metalness: 0.15,
  });
  const buckleMat = sharedStdMat('ped_buckle', {
    color: 0xd4af37,
    roughness: 0.25,
    metalness: 0.88,
  });
  const eyeWhiteMat = sharedStdMat('ped_eyew', {
    color: 0xf8fafc,
    roughness: 0.3,
  });
  const eyePupilMat = sharedStdMat('ped_eyep', {
    color: 0x111827,
    roughness: 0.2,
  });

  // Sculpted Anatomical Torso (Cached LatheGeometry)
  const torsoGeo = sharedGeo(
    `ped_torso_${style.isDress ? 'd' : 'm'}`,
    () => {
      const torsoProfile = [
        new THREE.Vector2(0.0, 0.84),
        new THREE.Vector2(0.136, 0.86),
        new THREE.Vector2(0.118, 1.02),
        new THREE.Vector2(style.isDress ? 0.142 : 0.158, 1.26),
        new THREE.Vector2(style.isDress ? 0.146 : 0.166, 1.39),
        new THREE.Vector2(0.068, 1.45),
        new THREE.Vector2(0.0, 1.45),
      ];
      const g = new THREE.LatheGeometry(torsoProfile, 10);
      g.scale(1.2, 1.0, 0.74);
      return g;
    }
  );
  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.castShadow = true;
  root.add(torso);

  if (style.hasJacket) {
    const shirtFront = new THREE.Mesh(
      sharedGeo('ped_shirt_front', () => new THREE.BoxGeometry(0.115, 0.26, 0.045)),
      shirtMat
    );
    shirtFront.position.set(0, 1.3, 0.105);
    root.add(shirtFront);

    const lapelGeo = sharedGeo('ped_lapel', () => new THREE.BoxGeometry(0.055, 0.25, 0.032));
    for (const sx of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, topMat);
      lapel.position.set(sx * 0.064, 1.29, 0.114);
      lapel.rotation.z = sx * -0.22;
      root.add(lapel);
    }

    if (style.tie !== null) {
      const tieMat = sharedStdMat(`ped_tie_${style.tie}`, {
        color: style.tie,
        roughness: 0.55,
      });
      const tie = new THREE.Mesh(
        sharedGeo('ped_tie', () => new THREE.BoxGeometry(0.032, 0.22, 0.02)),
        tieMat
      );
      tie.position.set(0, 1.28, 0.125);
      root.add(tie);
    }

    const isTrench = style.top === 0x4a3525;
    const coatHemGeo = sharedGeo(`ped_hem_${isTrench ? 't' : 's'}`, () => {
      const coatHemProfile = [
        new THREE.Vector2(0.152, isTrench ? 0.58 : 0.72),
        new THREE.Vector2(0.142, 0.86),
      ];
      const g = new THREE.LatheGeometry(coatHemProfile, 10);
      g.scale(1.18, 1.0, 0.76);
      return g;
    });
    const coatHem = new THREE.Mesh(coatHemGeo, topMat);
    root.add(coatHem);
  }

  const belt = new THREE.Mesh(
    sharedGeo('ped_belt', () => new THREE.CylinderGeometry(0.132, 0.134, 0.044, 10)),
    leatherMat
  );
  belt.scale.set(1.16, 1, 0.78);
  belt.position.set(0, 0.91, 0);
  root.add(belt);

  const buckle = new THREE.Mesh(
    sharedGeo('ped_buckle', () => new THREE.BoxGeometry(0.044, 0.046, 0.025)),
    buckleMat
  );
  buckle.position.set(0, 0.91, 0.104);
  root.add(buckle);

  if (style.isDress) {
    const skirtGeo = sharedGeo('ped_skirt', () => {
      const skirtProfile = [
        new THREE.Vector2(0.185, 0.48),
        new THREE.Vector2(0.158, 0.68),
        new THREE.Vector2(0.136, 0.88),
      ];
      const g = new THREE.LatheGeometry(skirtProfile, 10);
      g.scale(1.16, 1.0, 0.78);
      return g;
    });
    const skirt = new THREE.Mesh(skirtGeo, topMat);
    root.add(skirt);
  }

  const neck = new THREE.Mesh(
    sharedGeo('ped_neck', () => new THREE.CylinderGeometry(0.046, 0.054, 0.095, 8)),
    skinMat
  );
  neck.position.set(0, 1.47, 0);
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.5, 0);
  root.add(headGroup);

  const cranium = new THREE.Mesh(
    sharedGeo('ped_cranium', () => new THREE.SphereGeometry(0.104, 10, 10)),
    skinMat
  );
  cranium.scale.set(0.86, 1.06, 0.94);
  cranium.position.set(0, 0.115, 0.01);
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(
    sharedGeo('ped_jaw', () => new THREE.BoxGeometry(0.112, 0.075, 0.11)),
    skinMat
  );
  jaw.position.set(0, 0.056, 0.022);
  jaw.rotation.x = 0.08;
  headGroup.add(jaw);

  const nose = new THREE.Mesh(
    sharedGeo('ped_nose', () => new THREE.BoxGeometry(0.024, 0.044, 0.036)),
    skinMat
  );
  nose.position.set(0, 0.102, 0.108);
  nose.rotation.x = -0.18;
  headGroup.add(nose);

  const earGeo = sharedGeo('ped_ear', () => new THREE.SphereGeometry(0.022, 6, 6));
  const eyeWGeo = sharedGeo('ped_eyew', () => new THREE.BoxGeometry(0.026, 0.015, 0.014));
  const pupilGeo = sharedGeo('ped_pupil', () => new THREE.BoxGeometry(0.013, 0.013, 0.016));
  const browGeo = sharedGeo('ped_brow', () => new THREE.BoxGeometry(0.034, 0.009, 0.016));

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.45, 1.0, 0.75);
    ear.position.set(sx * 0.09, 0.11, 0.005);
    headGroup.add(ear);

    const eyeW = new THREE.Mesh(eyeWGeo, eyeWhiteMat);
    eyeW.position.set(sx * 0.034, 0.125, 0.096);
    headGroup.add(eyeW);

    const pupil = new THREE.Mesh(pupilGeo, eyePupilMat);
    pupil.position.set(sx * 0.034, 0.125, 0.098);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(sx * 0.034, 0.142, 0.097);
    headGroup.add(brow);
  }

  if (style.glasses) {
    const shadeMat = sharedStdMat('ped_shades', {
      color: 0x09090b,
      roughness: 0.12,
      metalness: 0.65,
    });
    const lensGeo = sharedGeo('ped_lens', () => new THREE.BoxGeometry(0.04, 0.024, 0.014));
    for (const sx of [-0.036, 0.036]) {
      const lens = new THREE.Mesh(lensGeo, shadeMat);
      lens.position.set(sx, 0.124, 0.106);
      headGroup.add(lens);
    }
    const bridge = new THREE.Mesh(
      sharedGeo('ped_bridge', () => new THREE.BoxGeometry(0.026, 0.007, 0.012)),
      buckleMat
    );
    bridge.position.set(0, 0.128, 0.107);
    headGroup.add(bridge);
  }

  if (style.mustache) {
    const stache = new THREE.Mesh(
      sharedGeo('ped_stache', () => new THREE.BoxGeometry(0.058, 0.014, 0.018)),
      hairMat
    );
    stache.position.set(0, 0.078, 0.102);
    headGroup.add(stache);
  }

  const hair = new THREE.Mesh(
    sharedGeo(
      'ped_hair',
      () => new THREE.SphereGeometry(0.108, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)
    ),
    hairMat
  );
  hair.scale.set(0.88, 1.04, 0.96);
  hair.position.set(0, 0.13, -0.004);
  hair.rotation.x = -0.34;
  headGroup.add(hair);

  if (style.hat === 'fedora') {
    const hatMat = sharedStdMat(`ped_hat_${style.hatColor}`, {
      color: style.hatColor,
      roughness: 0.72,
    });
    const ribbonMat = sharedStdMat('ped_hat_ribbon', {
      color: 0x0f0f12,
      roughness: 0.55,
    });
    const brim = new THREE.Mesh(
      sharedGeo('ped_fed_brim', () => new THREE.CylinderGeometry(0.165, 0.17, 0.012, 12)),
      hatMat
    );
    brim.scale.set(0.95, 1, 1.12);
    brim.position.set(0, 0.185, 0.015);
    brim.rotation.x = 0.08;
    headGroup.add(brim);

    const crown = new THREE.Mesh(
      sharedGeo('ped_fed_crown', () => new THREE.CylinderGeometry(0.088, 0.104, 0.085, 10)),
      hatMat
    );
    crown.scale.set(0.92, 1, 1.04);
    crown.position.set(0, 0.228, 0.01);
    crown.rotation.x = 0.08;
    headGroup.add(crown);

    const band = new THREE.Mesh(
      sharedGeo('ped_fed_band', () => new THREE.CylinderGeometry(0.104, 0.106, 0.018, 10)),
      ribbonMat
    );
    band.scale.set(0.93, 1, 1.05);
    band.position.set(0, 0.198, 0.012);
    band.rotation.x = 0.08;
    headGroup.add(band);
  } else if (style.hat === 'flatcap') {
    const hatMat = sharedStdMat(`ped_cap_${style.hatColor}`, {
      color: style.hatColor,
      roughness: 0.84,
    });
    const capBody = new THREE.Mesh(
      sharedGeo(
        'ped_cap_body',
        () => new THREE.SphereGeometry(0.112, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45)
      ),
      hatMat
    );
    capBody.scale.set(0.94, 0.65, 1.16);
    capBody.position.set(0, 0.175, 0.025);
    headGroup.add(capBody);

    const visor = new THREE.Mesh(
      sharedGeo('ped_cap_visor', () => new THREE.BoxGeometry(0.125, 0.014, 0.07)),
      hatMat
    );
    visor.position.set(0, 0.165, 0.105);
    visor.rotation.x = 0.2;
    headGroup.add(visor);
  } else if (style.isDress) {
    const bun = new THREE.Mesh(
      sharedGeo('ped_bun', () => new THREE.SphereGeometry(0.056, 8, 6)),
      hairMat
    );
    bun.position.set(0, 0.11, -0.108);
    headGroup.add(bun);
  }

  const thighGeo = sharedGeo('ped_thigh', () => new THREE.CapsuleGeometry(0.064, 0.28, 4, 8));
  const calfGeo = sharedGeo('ped_calf', () => new THREE.CapsuleGeometry(0.048, 0.3, 4, 8));
  const shoeGeo = sharedGeo('ped_shoe', () => new THREE.BoxGeometry(0.09, 0.055, 0.195));
  const heelGeo = sharedGeo('ped_heel', () => new THREE.BoxGeometry(0.088, 0.024, 0.065));

  const buildLeg = (
    side: -1 | 1
  ): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09, 0.86, 0);

    const thigh = new THREE.Mesh(thighGeo, style.isDress ? skinMat : pantsMat);
    thigh.position.set(0, -0.19, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(calfGeo, style.isDress ? skinMat : pantsMat);
    calf.position.set(0, -0.19, 0);
    knee.add(calf);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.425, 0.042);
    knee.add(shoe);

    const heel = new THREE.Mesh(heelGeo, shoeMat);
    heel.position.set(0, -0.454, -0.02);
    knee.add(heel);

    return { hip, knee };
  };

  const legLObj = buildLeg(-1);
  const legRObj = buildLeg(1);
  root.add(legLObj.hip, legRObj.hip);

  const upperArmGeo = sharedGeo('ped_uarm', () => new THREE.CapsuleGeometry(0.046, 0.17, 4, 6));
  const forearmGeo = sharedGeo('ped_farm', () => new THREE.CapsuleGeometry(0.036, 0.18, 4, 6));
  const cuffGeo = sharedGeo('ped_cuff', () => new THREE.CylinderGeometry(0.036, 0.034, 0.028, 8));
  const handGeo = sharedGeo('ped_hand', () => new THREE.SphereGeometry(0.034, 6, 6));

  const buildArm = (
    side: -1 | 1
  ): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.215, 1.37, 0);

    const upperArm = new THREE.Mesh(upperArmGeo, topMat);
    upperArm.position.set(side * 0.012, -0.12, 0);
    upperArm.rotation.z = side * 0.07;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.025, -0.25, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(forearmGeo, style.isDress ? skinMat : topMat);
    forearm.position.set(0, -0.11, 0.012);
    elbow.add(forearm);

    if (!style.isDress) {
      const cuff = new THREE.Mesh(cuffGeo, shirtMat);
      cuff.position.set(0, -0.22, 0.02);
      elbow.add(cuff);
    }

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.255, 0.025);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const armLObj = buildArm(-1);
  const armRObj = buildArm(1);
  root.add(armLObj.shoulder, armRObj.shoulder);

  if (style.carry === 'briefcase') {
    const briefcase = new THREE.Mesh(
      sharedGeo('ped_brief', () => new THREE.BoxGeometry(0.075, 0.23, 0.31)),
      leatherMat
    );
    briefcase.position.set(0.04, -0.36, 0.02);
    armRObj.elbow.add(briefcase);
  } else if (style.carry === 'bag') {
    const bag = new THREE.Mesh(
      sharedGeo('ped_bag', () => new THREE.BoxGeometry(0.085, 0.22, 0.22)),
      leatherMat
    );
    bag.position.set(-0.205, 0.94, -0.02);
    root.add(bag);
  }

  return {
    root,
    head: headGroup,
    legL: legLObj.hip,
    legR: legRObj.hip,
    calfL: legLObj.knee,
    calfR: legRObj.knee,
    armL: armLObj.shoulder,
    armR: armRObj.shoulder,
    forearmL: armLObj.elbow,
    forearmR: armRObj.elbow,
  };
}
