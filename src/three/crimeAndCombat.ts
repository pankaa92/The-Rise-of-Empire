import * as THREE from 'three';
import { BIKES_CATALOG, ROAD_LINES } from '../data/worldData';
import { BikeSpec, WeaponSpec } from '../types/game';
import { BoxCollider } from './cityBuilder';
import {
  buildTrafficVehicle,
  createContactShadow,
  PedestrianRig,
  TrafficVehicleKind,
} from './vehicleModels';

export type PedPersonality = 'TIMID' | 'TOUGH' | 'SNITCH' | 'DEFENDER';
export type PedBehaviorState = 'WALK' | 'FIGHT' | 'FLEE' | 'CALL_POLICE' | 'KO';

export interface CombatPedAgent {
  rig: PedestrianRig;
  x: number;
  y: number;
  z: number;
  axis: 'NS' | 'EW';
  dir: 1 | -1;
  minBound: number;
  maxBound: number;
  speed: number;
  phase: number;
  hp: number;
  maxHp: number;
  state: PedBehaviorState;
  isTough: boolean;
  personality?: PedPersonality;
  callTimer?: number;
  panicTimer?: number;
  hitTimer: number;
  koTimer: number;
  attackCooldown: number;
  heading: number;
  knockbackVx?: number;
  knockbackVz?: number;
  attackAnimTimer?: number;
  attackComboIdx?: number;
  attackHitPending?: boolean;
  koSide?: number;
}

export interface PoliceOfficerAgent {
  id: string;
  active: boolean;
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
  x: number;
  y: number;
  z: number;
  heading: number;
  hp: number;
  koTimer: number;
  hitTimer: number;
  attackCooldown: number;
  shootCooldown: number;
  knockbackVx?: number;
  knockbackVz?: number;
  attackAnimTimer?: number;
  attackHitPending?: boolean;
  koSide?: number;
}

export interface PoliceCruiserUnit {
  id: string;
  active: boolean;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  hp: number;
  disabledTimer: number;
  hitCooldown: number;
  deployCooldown: number;
  respawnDelay?: number;
  sirens: {
    red: THREE.MeshStandardMaterial;
    blue: THREE.MeshStandardMaterial;
  };
}

export interface RoadblockUnit {
  id: string;
  active: boolean;
  group: THREE.Group;
  x: number;
  z: number;
  heading: number;
  halfWidth: number;
  halfDepth: number;
}

export interface CashPickup {
  active: boolean;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  amount: number;
  life: number;
}

export interface PoliceOfficerRig {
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
 * Composite multi-part Police Officer in Metro Police uniform with peaked cap,
 * Sam Browne cross-strap, chest pockets, facial features, ground shadow,
 * knee/elbow joints, and nightstick baton. Pivoted at y = 0.
 */
export function buildPoliceOfficerRig(): PoliceOfficerRig {
  const root = new THREE.Group();
  root.add(createContactShadow(0.68, 0.68));

  const khakiMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.76,
  });
  const khakiPocketMat = new THREE.MeshStandardMaterial({
    color: 0xb1884d,
    roughness: 0.8,
  });
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.68,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc68642,
    roughness: 0.6,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.9,
  });
  const batonMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.35,
    metalness: 0.35,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
  });
  const eyePupilMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.2,
  });

  // Sculpted Uniform Torso
  const torsoGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0.85),
      new THREE.Vector2(0.144, 0.88),
      new THREE.Vector2(0.132, 1.05),
      new THREE.Vector2(0.166, 1.3),
      new THREE.Vector2(0.172, 1.42),
      new THREE.Vector2(0.072, 1.47),
      new THREE.Vector2(0, 1.47),
    ],
    16
  );
  torsoGeo.scale(1.2, 1.0, 0.75);
  const torso = new THREE.Mesh(torsoGeo, khakiMat);
  torso.castShadow = true;
  root.add(torso);

  // Shirt collar, chest pockets, epaulets & Sam Browne cross-strap
  for (const sx of [-1, 1]) {
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.1, 0.025),
      khakiPocketMat
    );
    pocket.position.set(sx * 0.078, 1.25, 0.118);
    root.add(pocket);

    const epaulet = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.02, 0.045),
      navyMat
    );
    epaulet.position.set(sx * 0.14, 1.435, 0);
    epaulet.rotation.z = sx * -0.14;
    root.add(epaulet);
  }

  const crossStrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.56, 0.25),
    beltMat
  );
  crossStrap.position.set(0.0, 1.17, 0.0);
  crossStrap.rotation.z = -0.58;
  root.add(crossStrap);

  // Tactical Utility Belt, Holster & Brass Buckle + Badge
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.152, 0.152, 0.062, 16),
    beltMat
  );
  belt.scale.set(1.15, 1, 0.78);
  belt.position.set(0, 0.9, 0);
  root.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.052, 0.026),
    goldMat
  );
  buckle.position.set(0, 0.9, 0.122);
  root.add(buckle);

  const holster = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.16, 0.085),
    beltMat
  );
  holster.position.set(-0.185, 0.84, 0.02);
  root.add(holster);

  const badge = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.03, 0),
    goldMat
  );
  badge.position.set(0.075, 1.32, 0.132);
  root.add(badge);

  // Neck, Detailed Head (Jawline, Nose, Ears, Eyes, Brow, Mustache) & Peaked Cap
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.056, 0.09, 10),
    skinMat
  );
  neck.position.set(0, 1.49, 0);
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.52, 0);
  root.add(headGroup);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 14, 14),
    skinMat
  );
  cranium.scale.set(0.86, 1.06, 0.94);
  cranium.position.set(0, 0.115, 0.01);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.116, 0.076, 0.112),
    skinMat
  );
  jaw.position.set(0, 0.056, 0.022);
  jaw.rotation.x = 0.08;
  headGroup.add(jaw);

  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.044, 0.036),
    skinMat
  );
  nose.position.set(0, 0.102, 0.108);
  nose.rotation.x = -0.18;
  headGroup.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      skinMat
    );
    ear.scale.set(0.45, 1.0, 0.75);
    ear.position.set(sx * 0.09, 0.11, 0.005);
    headGroup.add(ear);

    const eyeW = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.015, 0.014),
      eyeWhiteMat
    );
    eyeW.position.set(sx * 0.034, 0.125, 0.096);
    headGroup.add(eyeW);

    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(0.013, 0.013, 0.016),
      eyePupilMat
    );
    pupil.position.set(sx * 0.034, 0.125, 0.098);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.01, 0.016),
      hairMat
    );
    brow.position.set(sx * 0.034, 0.142, 0.097);
    brow.rotation.z = sx * -0.12;
    headGroup.add(brow);
  }

  const stache = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.016, 0.018),
    hairMat
  );
  stache.position.set(0, 0.078, 0.104);
  headGroup.add(stache);

  const capCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.128, 0.106, 0.072, 16),
    navyMat
  );
  capCrown.position.set(0, 0.205, 0.0);
  headGroup.add(capCrown);

  const capBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108, 0.108, 0.024, 16),
    beltMat
  );
  capBand.position.set(0, 0.18, 0.0);
  headGroup.add(capBand);

  const capVisor = new THREE.Mesh(
    new THREE.BoxGeometry(0.175, 0.018, 0.105),
    beltMat
  );
  capVisor.position.set(0, 0.17, 0.1);
  capVisor.rotation.x = 0.15;
  headGroup.add(capVisor);

  const capCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.034, 0.016),
    goldMat
  );
  capCrest.position.set(0, 0.21, 0.118);
  headGroup.add(capCrest);

  // Articulated 2-Segment Legs with Knee Pivots
  const buildLeg = (
    side: -1 | 1
  ): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.092, 0.87, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.066, 0.28, 6, 10),
      khakiMat
    );
    thigh.position.set(0, -0.19, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.05, 0.28, 6, 10),
      khakiMat
    );
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    knee.add(calf);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.11, 0.215),
      beltMat
    );
    boot.position.set(0, -0.415, 0.038);
    knee.add(boot);

    return { hip, knee };
  };
  const legLObj = buildLeg(-1);
  const legRObj = buildLeg(1);
  root.add(legLObj.hip, legRObj.hip);

  // Articulated 2-Segment Arms with Elbow Pivots + Baton
  const buildArm = (
    side: -1 | 1
  ): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 1.38, 0);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.18, 6, 8),
      khakiMat
    );
    upper.position.set(side * 0.01, -0.12, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.02, -0.25, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.037, 0.18, 6, 8),
      skinMat
    );
    forearm.position.set(0, -0.11, 0.01);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      skinMat
    );
    hand.position.set(0, -0.245, 0.02);
    elbow.add(hand);

    if (side === 1) {
      const baton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, 0.44, 8),
        batonMat
      );
      baton.rotation.x = Math.PI / 2 - 0.15;
      baton.position.set(0, -0.24, 0.17);
      elbow.add(baton);
    }

    return { shoulder, elbow };
  };
  const armLObj = buildArm(-1);
  const armRObj = buildArm(1);
  root.add(armLObj.shoulder, armRObj.shoulder);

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

function buildPoliceCruiserForWanted(): {
  mesh: THREE.Group;
  sirens: {
    red: THREE.MeshStandardMaterial;
    blue: THREE.MeshStandardMaterial;
  };
} {
  const mesh = buildTrafficVehicle('police');
  const red = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.4,
  });
  const blue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.2,
  });
  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), red);
  barL.position.set(-0.27, 1.46, -0.25);
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), blue);
  barR.position.set(0.27, 1.46, -0.25);
  mesh.add(barL, barR);
  return { mesh, sirens: { red, blue } };
}

function buildRoadblockProp(): THREE.Group {
  const group = new THREE.Group();

  // Two angled Metro Police Cruisers blocking the avenue
  for (const sx of [-2.55, 2.55]) {
    const car = buildTrafficVehicle('police');
    car.position.set(sx, 0, sx < 0 ? 0.35 : -0.35);
    car.rotation.y = sx < 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
    group.add(car);
  }

  // Striped Police Barricades & Traffic Cones between/in front of cruisers
  const barOrange = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.5,
  });
  const barWhite = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
  });

  for (const bx of [-1.2, 1.2]) {
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.5), steelMat);
    legL.position.set(bx - 0.75, 0.45, 0.85);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.5), steelMat);
    legR.position.set(bx + 0.75, 0.45, 0.85);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.38, 0.08),
      bx < 0 ? barOrange : barWhite
    );
    board.position.set(bx, 0.76, 0.85);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.39, 0.09),
      bx < 0 ? barWhite : barOrange
    );
    stripe.position.set(bx, 0.76, 0.85);
    group.add(legL, legR, board, stripe);
  }

  for (const cx of [-4.2, -1.9, 0, 1.9, 4.2]) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.62, 10),
      barOrange
    );
    cone.position.set(cx, 0.31, 1.55);
    group.add(cone);
  }

  return group;
}

function buildCashBundleMesh(): THREE.Group {
  const g = new THREE.Group();
  const billMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    roughness: 0.45,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const stack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), billMat);
  stack.position.y = 0.22;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.25), bandMat);
  band.position.y = 0.22;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 18),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  g.add(stack, band, halo);
  return g;
}

/**
 * Maps any passing AI street vehicle into a playable BikeSpec + color so the
 * player can hijack and drive anything on the road (including Police Cruisers & Taxis)!
 */
export function mapTrafficKindToVehicleSpec(kind: TrafficVehicleKind): {
  spec: BikeSpec;
  colorHex: string;
} {
  const byId = (id: string) =>
    BIKES_CATALOG.find((b) => b.id === id) ?? BIKES_CATALOG[0];

  if (kind === 'police') {
    return { spec: byId('car_police'), colorHex: '#F8FAFC' };
  }
  if (kind === 'taxi') {
    return { spec: byId('car_taxi'), colorHex: '#111827' };
  }
  if (kind === 'supercar') {
    return { spec: byId('car_super'), colorHex: '#DC2626' };
  }
  if (kind === 'sports') {
    return { spec: byId('car_sports'), colorHex: '#F59E0B' };
  }
  if (kind === 'suv' || kind === 'ambulance' || kind === 'bus' || kind === 'truck') {
    const suv = byId('car_suv');
    return {
      spec:
        kind === 'ambulance'
          ? { ...suv, name: 'City Rescue Unit', topSpeedKmh: 122 }
          : kind === 'bus' || kind === 'truck'
          ? { ...suv, name: 'Metro Heavy Hauler', topSpeedKmh: 94, durability: 100 }
          : suv,
      colorHex:
        kind === 'ambulance'
          ? '#F8FAFC'
          : kind === 'bus'
          ? '#B91C1C'
          : '#334155',
    };
  }
  if (kind === 'offroad') {
    return { spec: byId('car_offroad'), colorHex: '#059669' };
  }
  if (kind === 'sedan' || kind === 'car') {
    return {
      spec: byId('car_sedan'),
      colorHex: kind === 'car' ? '#2563EB' : '#1E293B',
    };
  }
  if (kind === 'bike' || kind === 'bicycle') {
    return { spec: byId('bike_interceptor'), colorHex: '#EA580C' };
  }
  return { spec: byId('bike_chetak'), colorHex: '#FACC15' };
}

/**
 * Alerts nearby pedestrians to a brawl or gunfire, triggering realistic NPC reactions
 * based on personality (TIMID flees, SNITCH dials 100 police, TOUGH/DEFENDER engages).
 */
export function alertNearbyPeds(
  px: number,
  py: number,
  pz: number,
  pedAgents: CombatPedAgent[],
  radius: number,
  isGunfire: boolean
): void {
  for (let i = 0; i < pedAgents.length; i++) {
    const p = pedAgents[i];
    if (p.state === 'KO') continue;
    if (Math.abs(p.y - py) > 4.5) continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist > radius || dist < 0.2) continue;

    const pers: PedPersonality =
      p.personality ?? (p.isTough ? 'TOUGH' : i % 3 === 0 ? 'SNITCH' : 'TIMID');

    if (pers === 'TIMID') {
      p.state = 'FLEE';
      p.panicTimer = 8.0;
    } else if (pers === 'SNITCH') {
      if (isGunfire && dist < 8) {
        p.state = 'FLEE';
        p.panicTimer = 7.0;
      } else if (p.state === 'WALK') {
        p.state = 'CALL_POLICE';
        p.callTimer = 2.8;
      }
    } else if (pers === 'TOUGH' || pers === 'DEFENDER') {
      if (isGunfire && dist > 16) {
        p.state = 'FLEE';
        p.panicTimer = 6.5;
      } else if (dist < 18) {
        p.state = 'FIGHT';
      }
    }
  }
}

interface TracerBolt {
  active: boolean;
  mesh: THREE.Mesh;
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  ez: number;
  life: number;
  maxLife: number;
  isHostile: boolean;
}

interface ImpactSpark {
  active: boolean;
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

interface ImpactFlash {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

export interface CrimeAndCombatManager {
  root: THREE.Group;
  cruisers: PoliceCruiserUnit[];
  officers: PoliceOfficerAgent[];
  roadblocks: RoadblockUnit[];
  cashPickups: CashPickup[];
  getWantedStars: () => number;
  getEvadeRemaining: () => number;
  getBustedProgress: () => number;
  getKnockouts: () => number;
  addCrimeHeat: (label: string, heatDelta: number, minStars?: number) => void;
  clearWantedHeat: (toastCb?: (m: string, s?: number) => void) => void;
  spawnCashDrop: (x: number, y: number, z: number, amount: number) => void;
  resolveRoadblockCollision: (
    x: number,
    y: number,
    z: number,
    radius: number
  ) => { x: number; z: number; hit: boolean };
  performMelee: (params: {
    kind: 'PUNCH' | 'KICK' | 'LATHI';
    damageOverride?: number;
    reachOverride?: number;
    px: number;
    py: number;
    pz: number;
    heading: number;
    pedAgents: CombatPedAgent[];
    storyContactPos?: { x: number; y: number; z: number; visible: boolean } | null;
    onHitTarget: (
      targetKind: 'PED' | 'COP' | 'CRUISER' | 'CONTACT',
      koNow: boolean,
      x: number,
      y: number,
      z: number
    ) => void;
  }) => boolean;
  hijackCruiser: (cruiserId: string) => boolean;
  fireWeapon: (params: {
    weapon: WeaponSpec;
    originX: number;
    originY: number;
    originZ: number;
    heading: number;
    pedAgents: CombatPedAgent[];
    colliders: BoxCollider[];
    storyContactPos?: { x: number; y: number; z: number; visible: boolean } | null;
    onHitTarget: (
      targetKind: 'PED' | 'COP' | 'CRUISER' | 'CONTACT' | 'WALL',
      koNow: boolean,
      x: number,
      y: number,
      z: number
    ) => void;
  }) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    px: number;
    py: number;
    pz: number;
    playerHeading: number;
    playerSpeed: number;
    isOnFoot: boolean;
    playerFighting?: boolean;
    pedAgents: CombatPedAgent[];
    onPlayerDamaged: (amount: number, source: 'PED' | 'COP' | 'CRUISER' | 'COP_SHOT') => void;
    onCashCollected: (amount: number) => void;
    onSnitchCalledPolice: () => void;
    onWantedStarDropped?: (newStars: number) => void;
    onWantedCleared: () => void;
    onBusted: () => void;
  }) => {
    wantedStars: number;
    evadeSec: number;
    bustedProgress: number;
  };
}

export function createCrimeAndCombatManager(
  scene: THREE.Scene
): CrimeAndCombatManager {
  const root = new THREE.Group();
  scene.add(root);

  // Pool of 4 Police Pursuit Cruisers
  const cruisers: PoliceCruiserUnit[] = [];
  for (let i = 0; i < 4; i++) {
    const { mesh, sirens } = buildPoliceCruiserForWanted();
    mesh.visible = false;
    root.add(mesh);
    cruisers.push({
      id: `wanted_cruiser_${i}`,
      active: false,
      mesh,
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      speed: 20 + i * 1.4,
      hp: 120,
      disabledTimer: 0,
      hitCooldown: 0,
      deployCooldown: 0,
      sirens,
    });
  }

  // Pool of 4 On-Foot Police Officers
  const officers: PoliceOfficerAgent[] = [];
  for (let i = 0; i < 4; i++) {
    const rig = buildPoliceOfficerRig();
    rig.root.visible = false;
    root.add(rig.root);
    officers.push({
      id: `wanted_cop_${i}`,
      active: false,
      root: rig.root,
      head: rig.head,
      legL: rig.legL,
      legR: rig.legR,
      calfL: rig.calfL,
      calfR: rig.calfR,
      armL: rig.armL,
      armR: rig.armR,
      forearmL: rig.forearmL,
      forearmR: rig.forearmR,
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      hp: 80,
      koTimer: 0,
      hitTimer: 0,
      attackCooldown: 0,
      shootCooldown: 1.2 + i * 0.35,
    });
  }

  // Pool of 3 Police Roadblocks (activated at 3+ wanted stars)
  const roadblocks: RoadblockUnit[] = [];
  for (let i = 0; i < 3; i++) {
    const group = buildRoadblockProp();
    group.visible = false;
    root.add(group);
    roadblocks.push({
      id: `roadblock_${i}`,
      active: false,
      group,
      x: 0,
      z: 0,
      heading: 0,
      halfWidth: 4.9,
      halfDepth: 1.5,
    });
  }

  // Pool of 12 Cash Pickup Bundles
  const cashPickups: CashPickup[] = [];
  for (let i = 0; i < 12; i++) {
    const mesh = buildCashBundleMesh();
    mesh.visible = false;
    root.add(mesh);
    cashPickups.push({
      active: false,
      mesh,
      x: 0,
      y: 0,
      z: 0,
      amount: 50,
      life: 0,
    });
  }

  // Pooled Snitch Phone-Call Alert Beacons (max 4 visible simultaneously)
  const snitchBeacons: THREE.Mesh[] = [];
  const snitchBeaconGeo = new THREE.OctahedronGeometry(0.18, 0);
  const snitchBeaconMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(snitchBeaconGeo, snitchBeaconMat);
    b.visible = false;
    root.add(b);
    snitchBeacons.push(b);
  }

  // Pooled Gunfire Tracers, Muzzle Flash, & Impact Sparks (zero runtime allocation)
  const tracerPool: TracerBolt[] = [];
  const tracerGeo = new THREE.BoxGeometry(0.055, 0.055, 1.0);
  const playerTracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const enemyTracerMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(tracerGeo, playerTracerMat);
    mesh.visible = false;
    root.add(mesh);
    tracerPool.push({
      active: false,
      mesh,
      sx: 0,
      sy: 0,
      sz: 0,
      ex: 0,
      ey: 0,
      ez: 0,
      life: 0,
      maxLife: 0.09,
      isHostile: false,
    });
  }
  let tracerCursor = 0;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  muzzleFlash.visible = false;
  root.add(muzzleFlash);
  let muzzleTimer = 0;

  const sparkPool: ImpactSpark[] = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 20; i++) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.visible = false;
    root.add(mesh);
    sparkPool.push({ active: false, mesh, life: 0, maxLife: 0.22, vx: 0, vy: 0, vz: 0 });
  }
  let sparkCursor = 0;

  const impactFlashPool: ImpactFlash[] = [];
  const impactFlashGeo = new THREE.SphereGeometry(0.18, 10, 8);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(impactFlashGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    impactFlashPool.push({
      active: false,
      mesh,
      mat,
      life: 0,
      maxLife: 0.16,
      maxScale: 2.2,
    });
  }
  let impactFlashCursor = 0;

  let heatPoints = 0;
  let wantedStars = 0;
  let evadeTimer = 0; // seconds remaining before gradual decay begins
  let bustedProgress = 0;
  let knockouts = 0;
  let cashCursor = 0;

  const computeStarsFromHeat = (h: number): number => {
    if (h >= 86) return 5;
    if (h >= 64) return 4;
    if (h >= 42) return 3;
    if (h >= 22) return 2;
    if (h >= 7) return 1;
    return 0;
  };

  const spawnTracer = (
    sx: number,
    sy: number,
    sz: number,
    ex: number,
    ey: number,
    ez: number,
    isHostile: boolean
  ) => {
    const bolt = tracerPool[tracerCursor % tracerPool.length];
    tracerCursor += 1;
    bolt.active = true;
    bolt.sx = sx;
    bolt.sy = sy;
    bolt.sz = sz;
    bolt.ex = ex;
    bolt.ey = ey;
    bolt.ez = ez;
    bolt.life = 0.095;
    bolt.maxLife = 0.095;
    bolt.isHostile = isHostile;
    bolt.mesh.material = isHostile ? enemyTracerMat : playerTracerMat;

    const dx = ex - sx;
    const dy = ey - sy;
    const dz = ez - sz;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    bolt.mesh.position.set((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5);
    bolt.mesh.scale.set(1, 1, len);
    bolt.mesh.lookAt(ex, ey, ez);
    bolt.mesh.visible = true;
  };

  const spawnSpark = (x: number, y: number, z: number) => {
    const s = sparkPool[sparkCursor % sparkPool.length];
    sparkCursor += 1;
    s.active = true;
    s.life = 0.16;
    s.maxLife = 0.16;
    s.vx = (Math.random() - 0.5) * 3.2;
    s.vy = 1.0 + Math.random() * 2.0;
    s.vz = (Math.random() - 0.5) * 3.2;
    s.mesh.position.set(x, y, z);
    s.mesh.scale.setScalar(1);
    s.mesh.visible = true;
  };

  const spawnMeleeImpact = (x: number, y: number, z: number, heavy: boolean) => {
    const f = impactFlashPool[impactFlashCursor % impactFlashPool.length];
    impactFlashCursor += 1;
    f.active = true;
    f.maxLife = heavy ? 0.2 : 0.14;
    f.life = f.maxLife;
    f.maxScale = heavy ? 2.8 : 2.0;
    f.mat.color.setHex(heavy ? 0xfbbf24 : 0xffffff);
    f.mat.opacity = 0.85;
    f.mesh.position.set(x, y, z);
    f.mesh.scale.setScalar(0.6);
    f.mesh.visible = true;

    const count = heavy ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const s = sparkPool[sparkCursor % sparkPool.length];
      sparkCursor += 1;
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const spd = (heavy ? 4.4 : 3.2) + Math.random() * 1.5;
      s.active = true;
      s.maxLife = 0.24;
      s.life = 0.24;
      s.vx = Math.cos(ang) * spd;
      s.vy = 1.6 + Math.random() * 2.2;
      s.vz = Math.sin(ang) * spd;
      s.mesh.position.set(x, y, z);
      s.mesh.scale.setScalar(heavy ? 1.25 : 0.95);
      s.mesh.visible = true;
    }
  };

  const spawnCashDrop = (x: number, y: number, z: number, amount: number) => {
    const slot = cashPickups[cashCursor % cashPickups.length];
    cashCursor += 1;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.amount = amount;
    slot.life = 28;
    slot.mesh.position.set(x, y, z);
    slot.mesh.visible = true;
  };

  const deactivateAllPolice = () => {
    for (const c of cruisers) {
      c.active = false;
      c.mesh.visible = false;
      c.disabledTimer = 0;
      c.respawnDelay = 0;
    }
    for (const o of officers) {
      o.active = false;
      o.root.visible = false;
      o.koTimer = 0;
      o.hp = 80;
    }
    for (const rb of roadblocks) {
      rb.active = false;
      rb.group.visible = false;
    }
  };

  const hijackCruiser = (cruiserId: string): boolean => {
    for (let i = 0; i < cruisers.length; i++) {
      const c = cruisers[i];
      if (c.id === cruiserId && c.active) {
        c.active = false;
        c.mesh.visible = false;
        c.disabledTimer = 0;
        c.respawnDelay = 8.5;
        return true;
      }
    }
    return false;
  };

  const clearWantedHeat = (toastCb?: (m: string, s?: number) => void) => {
    heatPoints = 0;
    wantedStars = 0;
    evadeTimer = 0;
    bustedProgress = 0;
    deactivateAllPolice();
    toastCb?.('Wanted level cleared! Coast is clear.', 2.8);
  };

  const addCrimeHeat = (_label: string, heatDelta: number, minStars = 1) => {
    const minHeatForStars = [0, 10, 26, 46, 68, 90][Math.min(5, minStars)];
    heatPoints = Math.min(
      100,
      Math.max(heatPoints + heatDelta, minHeatForStars)
    );
    wantedStars = computeStarsFromHeat(heatPoints);
    evadeTimer = 5.5;
  };

  const positionRoadblockAhead = (
    rb: RoadblockUnit,
    px: number,
    pz: number,
    heading: number,
    index: number
  ) => {
    const distAhead = 64 + index * 22;
    const rawX = THREE.MathUtils.clamp(px + Math.sin(heading) * distAhead, -220, 220);
    const rawZ = THREE.MathUtils.clamp(pz + Math.cos(heading) * distAhead, -220, 220);

    // Snap onto nearest mainland road avenue so roadblock visibly spans the street
    let bestRoadX: number = ROAD_LINES[0];
    let bestDX = Infinity;
    let bestRoadZ: number = ROAD_LINES[0];
    let bestDZ = Infinity;
    for (let i = 0; i < ROAD_LINES.length; i++) {
      const rl = ROAD_LINES[i];
      if (Math.abs(rawX - rl) < bestDX) {
        bestDX = Math.abs(rawX - rl);
        bestRoadX = rl;
      }
      if (Math.abs(rawZ - rl) < bestDZ) {
        bestDZ = Math.abs(rawZ - rl);
        bestRoadZ = rl;
      }
    }

    if (Math.abs(Math.sin(heading)) > Math.abs(Math.cos(heading))) {
      // Moving East/West -> block the E-W street perpendicular to travel
      rb.x = rawX;
      rb.z = bestRoadZ;
      rb.heading = Math.PI / 2;
    } else {
      // Moving North/South -> block the N-S street perpendicular to travel
      rb.x = bestRoadX;
      rb.z = rawZ;
      rb.heading = 0;
    }
    rb.group.position.set(rb.x, 0, rb.z);
    rb.group.rotation.y = rb.heading;
    rb.group.visible = true;
    rb.active = true;
  };

  const resolveRoadblockCollision = (
    x: number,
    y: number,
    z: number,
    radius: number
  ): { x: number; z: number; hit: boolean } => {
    if (y > 2.5 || y < -1.0) return { x, z, hit: false };
    let nx = x;
    let nz = z;
    let hit = false;
    for (let i = 0; i < roadblocks.length; i++) {
      const rb = roadblocks[i];
      if (!rb.active) continue;
      const dx = nx - rb.x;
      const dz = nz - rb.z;
      const cosH = Math.cos(rb.heading);
      const sinH = Math.sin(rb.heading);
      // Transform to roadblock local frame
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      const hw = rb.halfWidth + radius;
      const hd = rb.halfDepth + radius;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        hit = true;
        const penX = hw - Math.abs(lx);
        const penZ = hd - Math.abs(lz);
        let pushLX = lx;
        let pushLZ = lz;
        if (penX < penZ) {
          pushLX = lx >= 0 ? hw : -hw;
        } else {
          pushLZ = lz >= 0 ? hd : -hd;
        }
        nx = rb.x + pushLX * cosH + pushLZ * sinH;
        nz = rb.z - pushLX * sinH + pushLZ * cosH;
      }
    }
    return { x: nx, z: nz, hit };
  };

  const performMelee: CrimeAndCombatManager['performMelee'] = ({
    kind,
    damageOverride,
    reachOverride,
    px,
    py,
    pz,
    heading,
    pedAgents,
    storyContactPos,
    onHitTarget,
  }) => {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const reach =
      reachOverride ?? (kind === 'LATHI' ? 2.9 : kind === 'KICK' ? 2.85 : 2.55);
    const damage =
      damageOverride ?? (kind === 'LATHI' ? 42 : kind === 'KICK' ? 38 : 26);
    let landed = false;

    // 1. Find closest valid Pedestrian AND closest valid Police Officer so player hits whoever is nearest
    let bestPed: CombatPedAgent | null = null;
    let bestPedIdx = -1;
    let bestPedDist = reach;
    for (let i = 0; i < pedAgents.length; i++) {
      const p = pedAgents[i];
      if (p.state === 'KO') continue;
      if (Math.abs(p.y - py) > 2.2) continue;
      const dx = p.x - px;
      const dz = p.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > bestPedDist) continue;
      const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < (dist < 1.15 ? -0.15 : 0.05)) continue;
      bestPed = p;
      bestPedIdx = i;
      bestPedDist = dist;
    }

    let bestCop: PoliceOfficerAgent | null = null;
    let bestCopDist = reach;
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      if (!o.active || o.koTimer > 0) continue;
      if (Math.abs(o.y - py) > 2.2) continue;
      const dx = o.x - px;
      const dz = o.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > bestCopDist) continue;
      const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < (dist < 1.15 ? -0.15 : 0.05)) continue;
      bestCop = o;
      bestCopDist = dist;
    }

    if (bestCop && (!bestPed || bestCopDist <= bestPedDist + 0.25)) {
      landed = true;
      const dx = bestCop.x - px;
      const dz = bestCop.z - pz;
      const dist = Math.hypot(dx, dz);
      const nx = dist > 0.05 ? dx / dist : fx;
      const nz = dist > 0.05 ? dz / dist : fz;
      const knockSpd = kind === 'KICK' ? 7.6 : kind === 'LATHI' ? 6.8 : 4.9;

      bestCop.hp = Math.max(0, bestCop.hp - damage);
      bestCop.hitTimer = 0.48;
      bestCop.attackAnimTimer = 0;
      bestCop.attackHitPending = false;
      bestCop.knockbackVx = nx * knockSpd;
      bestCop.knockbackVz = nz * knockSpd;

      spawnMeleeImpact(
        bestCop.x - nx * 0.18,
        bestCop.y + 1.26,
        bestCop.z - nz * 0.18,
        kind !== 'PUNCH'
      );

      const koNow = bestCop.hp <= 0;
      if (koNow) {
        bestCop.koTimer = 16;
        bestCop.koSide = Math.random() < 0.5 ? -1 : 1;
        knockouts += 1;
        spawnCashDrop(bestCop.x + 0.35, bestCop.y, bestCop.z + 0.35, 110);
      }
      onHitTarget('COP', koNow, bestCop.x, bestCop.y, bestCop.z);
    } else if (bestPed) {
      landed = true;
      const dx = bestPed.x - px;
      const dz = bestPed.z - pz;
      const dist = Math.hypot(dx, dz);
      const nx = dist > 0.05 ? dx / dist : fx;
      const nz = dist > 0.05 ? dz / dist : fz;
      const knockSpd = kind === 'KICK' ? 7.6 : kind === 'LATHI' ? 6.6 : 4.9;

      bestPed.hp = Math.max(0, bestPed.hp - damage);
      bestPed.hitTimer = 0.44;
      bestPed.attackAnimTimer = 0;
      bestPed.attackHitPending = false;
      bestPed.knockbackVx = nx * knockSpd;
      bestPed.knockbackVz = nz * knockSpd;
      bestPed.heading = Math.atan2(px - bestPed.x, pz - bestPed.z);

      spawnMeleeImpact(
        bestPed.x - nx * 0.18,
        bestPed.y + 1.24,
        bestPed.z - nz * 0.18,
        kind !== 'PUNCH'
      );

      const koNow = bestPed.hp <= 0;
      if (koNow) {
        bestPed.state = 'KO';
        bestPed.koTimer = 14;
        bestPed.koSide = Math.random() < 0.5 ? -1 : 1;
        knockouts += 1;
        spawnCashDrop(
          bestPed.x + 0.4,
          bestPed.y,
          bestPed.z + 0.4,
          40 + ((bestPedIdx * 19) % 75)
        );
      } else {
        const pers = bestPed.personality ?? (bestPed.isTough ? 'TOUGH' : 'TIMID');
        bestPed.state = pers === 'TOUGH' || pers === 'DEFENDER' ? 'FIGHT' : 'FLEE';
      }
      onHitTarget('PED', koNow, bestPed.x, bestPed.y, bestPed.z);
      alertNearbyPeds(px, py, pz, pedAgents, 18, false);
    }

    // 2. Check close Police Cruiser bash (kick / punch / lathi against cruiser bodywork)
    if (!landed) {
      let bestCruiser: PoliceCruiserUnit | null = null;
      let bestCruiserDist = reach + 1.25;
      for (let i = 0; i < cruisers.length; i++) {
        const c = cruisers[i];
        if (!c.active || c.disabledTimer > 0) continue;
        if (Math.abs(c.y - py) > 2.4) continue;
        const dx = c.x - px;
        const dz = c.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > bestCruiserDist) continue;
        const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1;
        if (dot < -0.1) continue;
        bestCruiser = c;
        bestCruiserDist = dist;
      }
      if (bestCruiser) {
        landed = true;
        const dx = bestCruiser.x - px;
        const dz = bestCruiser.z - pz;
        const dist = Math.hypot(dx, dz) || 1;
        const nx = dx / dist;
        const nz = dz / dist;
        bestCruiser.hp = Math.max(0, bestCruiser.hp - Math.round(damage * 0.65));
        spawnMeleeImpact(
          px + nx * Math.min(1.6, dist * 0.65),
          py + 1.05,
          pz + nz * Math.min(1.6, dist * 0.65),
          kind !== 'PUNCH'
        );
        const disabledNow = bestCruiser.hp <= 0;
        if (disabledNow) {
          bestCruiser.disabledTimer = 9;
        }
        onHitTarget(
          'CRUISER',
          disabledNow,
          bestCruiser.x,
          bestCruiser.y,
          bestCruiser.z
        );
      }
    }

    // 3. Playful check against visible Story NPC Contact
    if (!landed && storyContactPos && storyContactPos.visible) {
      const dx = storyContactPos.x - px;
      const dz = storyContactPos.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= reach && Math.abs(storyContactPos.y - py) < 2.2) {
        landed = true;
        spawnMeleeImpact(storyContactPos.x, storyContactPos.y + 1.25, storyContactPos.z, false);
        onHitTarget(
          'CONTACT',
          false,
          storyContactPos.x,
          storyContactPos.y,
          storyContactPos.z
        );
      }
    }

    return landed;
  };

  const fireWeapon: CrimeAndCombatManager['fireWeapon'] = ({
    weapon,
    originX,
    originY,
    originZ,
    heading,
    pedAgents,
    colliders,
    storyContactPos,
    onHitTarget,
  }) => {
    const startX = originX + Math.sin(heading) * 0.55;
    const startY = originY + 1.32;
    const startZ = originZ + Math.cos(heading) * 0.55;

    muzzleFlash.position.set(startX, startY, startZ);
    muzzleFlash.scale.setScalar(weapon.id === 'shotgun' ? 1.55 : 1.0);
    muzzleFlash.visible = true;
    muzzleTimer = 0.055;

    // Alert city pedestrians within earshot of gunfire
    alertNearbyPeds(originX, originY, originZ, pedAgents, 38, true);

    const pellets = Math.max(1, weapon.pellets ?? 1);
    const spreadRad = weapon.spreadRad ?? 0.025;
    for (let pIdx = 0; pIdx < pellets; pIdx++) {
      const jitter =
        pellets > 1
          ? ((pIdx / (pellets - 1)) - 0.5) * spreadRad * 2
          : (Math.random() - 0.5) * spreadRad;
      const shotAng = heading + jitter;
      const dirX = Math.sin(shotAng);
      const dirZ = Math.cos(shotAng);

      let closestT = weapon.range;
      let hitType: 'NONE' | 'PED' | 'COP' | 'CRUISER' | 'CONTACT' | 'WALL' = 'NONE';
      let hitPed: CombatPedAgent | null = null;
      let hitPedIdx = -1;
      let hitCop: PoliceOfficerAgent | null = null;
      let hitCruiser: PoliceCruiserUnit | null = null;

      // 1. Check Pedestrians
      for (let i = 0; i < pedAgents.length; i++) {
        const ped = pedAgents[i];
        if (ped.state === 'KO' || Math.abs(ped.y - originY) > 2.8) continue;
        const dx = ped.x - startX;
        const dz = ped.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj < 0.2 || proj > closestT) continue;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (perp <= 0.65) {
          closestT = proj;
          hitType = 'PED';
          hitPed = ped;
          hitPedIdx = i;
        }
      }

      // 2. Check Police Officers
      for (let i = 0; i < officers.length; i++) {
        const o = officers[i];
        if (!o.active || o.koTimer > 0 || Math.abs(o.y - originY) > 2.8) continue;
        const dx = o.x - startX;
        const dz = o.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj < 0.2 || proj > closestT) continue;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (perp <= 0.68) {
          closestT = proj;
          hitType = 'COP';
          hitCop = o;
          hitPed = null;
        }
      }

      // 3. Check Police Cruisers
      for (let i = 0; i < cruisers.length; i++) {
        const c = cruisers[i];
        if (!c.active || c.disabledTimer > 0 || Math.abs(c.y - originY) > 3.2) continue;
        const dx = c.x - startX;
        const dz = c.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj < 0.5 || proj > closestT) continue;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (perp <= 1.35) {
          closestT = proj;
          hitType = 'CRUISER';
          hitCruiser = c;
          hitCop = null;
          hitPed = null;
        }
      }

      // 4. Check Story Contact
      if (storyContactPos && storyContactPos.visible && Math.abs(storyContactPos.y - originY) < 2.8) {
        const dx = storyContactPos.x - startX;
        const dz = storyContactPos.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj >= 0.4 && proj < closestT && Math.abs(dx * dirZ - dz * dirX) <= 0.65) {
          closestT = proj;
          hitType = 'CONTACT';
          hitCruiser = null;
          hitCop = null;
          hitPed = null;
        }
      }

      // 5. Check Building Colliders (simple AABB ray test in XZ)
      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i];
        if (col.layer === 'UNDERGROUND' && originY > -1.0) continue;
        if (col.layer === 'SKYWAY' && originY < 3.0) continue;
        const { minX, maxX, minZ, maxZ } = col;

        let tmin = 0.2;
        let tmax = closestT;
        if (Math.abs(dirX) < 1e-5) {
          if (startX < minX || startX > maxX) continue;
        } else {
          const invX = 1 / dirX;
          let t1 = (minX - startX) * invX;
          let t2 = (maxX - startX) * invX;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }
        if (Math.abs(dirZ) < 1e-5) {
          if (startZ < minZ || startZ > maxZ) continue;
        } else {
          const invZ = 1 / dirZ;
          let t1 = (minZ - startZ) * invZ;
          let t2 = (maxZ - startZ) * invZ;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }
        if (tmin > 0.2 && tmin < closestT) {
          closestT = tmin;
          hitType = 'WALL';
          hitCruiser = null;
          hitCop = null;
          hitPed = null;
        }
      }

      const endX = startX + dirX * closestT;
      const endY = startY - 0.08;
      const endZ = startZ + dirZ * closestT;
      spawnTracer(startX, startY, startZ, endX, endY, endZ, false);

      if (hitType !== 'NONE') {
        spawnSpark(endX, endY, endZ);
      }

      if (hitType === 'PED' && hitPed) {
        hitPed.hp = Math.max(0, hitPed.hp - weapon.damage);
        hitPed.hitTimer = 0.32;
        const koNow = hitPed.hp <= 0;
        if (koNow) {
          hitPed.state = 'KO';
          hitPed.koTimer = 16;
          knockouts += 1;
          spawnCashDrop(
            hitPed.x + 0.35,
            hitPed.y,
            hitPed.z + 0.35,
            45 + ((hitPedIdx * 23) % 85)
          );
        } else {
          const pers = hitPed.personality ?? (hitPed.isTough ? 'TOUGH' : 'TIMID');
          hitPed.state = pers === 'TOUGH' || pers === 'DEFENDER' ? 'FIGHT' : 'FLEE';
        }
        onHitTarget('PED', koNow, hitPed.x, hitPed.y, hitPed.z);
      } else if (hitType === 'COP' && hitCop) {
        hitCop.hp = Math.max(0, hitCop.hp - weapon.damage);
        hitCop.hitTimer = 0.32;
        const koNow = hitCop.hp <= 0;
        if (koNow) {
          hitCop.koTimer = 16;
          knockouts += 1;
          spawnCashDrop(hitCop.x + 0.35, hitCop.y, hitCop.z + 0.35, 120);
        }
        onHitTarget('COP', koNow, hitCop.x, hitCop.y, hitCop.z);
      } else if (hitType === 'CRUISER' && hitCruiser) {
        hitCruiser.hp = Math.max(0, hitCruiser.hp - weapon.damage);
        const disabledNow = hitCruiser.hp <= 0;
        if (disabledNow) {
          hitCruiser.disabledTimer = 12;
          spawnCashDrop(hitCruiser.x, hitCruiser.y, hitCruiser.z, 220);
        }
        onHitTarget('CRUISER', disabledNow, hitCruiser.x, hitCruiser.y, hitCruiser.z);
      } else if (hitType === 'CONTACT' && storyContactPos) {
        onHitTarget(
          'CONTACT',
          false,
          storyContactPos.x,
          storyContactPos.y,
          storyContactPos.z
        );
      } else if (hitType === 'WALL') {
        onHitTarget('WALL', false, endX, endY, endZ);
      }
    }
  };

  const update: CrimeAndCombatManager['update'] = ({
    dt,
    elapsed,
    px,
    py,
    pz,
    playerHeading,
    playerSpeed,
    isOnFoot,
    playerFighting = false,
    pedAgents,
    onPlayerDamaged,
    onCashCollected,
    onSnitchCalledPolice,
    onWantedStarDropped,
    onWantedCleared,
    onBusted,
  }) => {
    // 0. Update Pooled Gunfire Tracers, Muzzle Flash & Sparks
    if (muzzleTimer > 0) {
      muzzleTimer -= dt;
      if (muzzleTimer <= 0) muzzleFlash.visible = false;
    }
    for (let i = 0; i < tracerPool.length; i++) {
      const t = tracerPool[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      }
    }
    for (let i = 0; i < sparkPool.length; i++) {
      const s = sparkPool[i];
      if (!s.active) continue;
      s.life -= dt;
      s.vy -= 9.5 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += 12 * dt;
      s.mesh.rotation.y += 14 * dt;
      s.mesh.scale.setScalar(Math.max(0.08, s.life / s.maxLife) * 1.25);
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      }
    }
    for (let i = 0; i < impactFlashPool.length; i++) {
      const f = impactFlashPool[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        f.mesh.visible = false;
      } else {
        const t = 1 - f.life / f.maxLife;
        f.mesh.scale.setScalar(0.6 + t * f.maxScale);
        f.mat.opacity = (1 - t) * 0.78;
      }
    }

    // 1. Update Cash Pickups
    for (let i = 0; i < cashPickups.length; i++) {
      const c = cashPickups[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.mesh.rotation.y += dt * 2.8;
      if (
        Math.abs(c.y - py) < 2.5 &&
        Math.hypot(c.x - px, c.z - pz) < (isOnFoot ? 1.9 : 2.7)
      ) {
        c.active = false;
        c.mesh.visible = false;
        onCashCollected(c.amount);
      }
    }

    // 2. Update Pedestrian Intelligence (WALK / FIGHT / FLEE / CALL_POLICE / KO)
    let snitchBeaconUsed = 0;
    for (let i = 0; i < pedAgents.length; i++) {
      const p = pedAgents[i];
      if (p.hitTimer > 0) p.hitTimer = Math.max(0, p.hitTimer - dt);
      if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);

      // Integrate smooth knockback impulse
      if (p.knockbackVx || p.knockbackVz) {
        const kvx = p.knockbackVx ?? 0;
        const kvz = p.knockbackVz ?? 0;
        if (Math.abs(kvx) > 0.04 || Math.abs(kvz) > 0.04) {
          p.x = Math.max(-272, Math.min(272, p.x + kvx * dt));
          p.z = Math.max(-272, Math.min(272, p.z + kvz * dt));
          const drag = Math.exp(-8.5 * dt);
          p.knockbackVx = kvx * drag;
          p.knockbackVz = kvz * drag;
        } else {
          p.knockbackVx = 0;
          p.knockbackVz = 0;
        }
      }

      if (p.state === 'KO') {
        p.koTimer -= dt;
        const side = p.koSide ?? 1;
        p.rig.root.rotation.x = THREE.MathUtils.damp(
          p.rig.root.rotation.x,
          -Math.PI * 0.47,
          11,
          dt
        );
        p.rig.root.rotation.z = THREE.MathUtils.damp(
          p.rig.root.rotation.z,
          0.22 * side,
          11,
          dt
        );
        p.rig.legL.rotation.x = THREE.MathUtils.damp(p.rig.legL.rotation.x, -0.36, 12, dt);
        p.rig.legR.rotation.x = THREE.MathUtils.damp(p.rig.legR.rotation.x, -0.14, 12, dt);
        if (p.rig.calfL) p.rig.calfL.rotation.x = THREE.MathUtils.damp(p.rig.calfL.rotation.x, 0.78, 12, dt);
        if (p.rig.calfR) p.rig.calfR.rotation.x = THREE.MathUtils.damp(p.rig.calfR.rotation.x, 0.44, 12, dt);
        p.rig.armL.rotation.x = THREE.MathUtils.damp(p.rig.armL.rotation.x, -0.45, 12, dt);
        p.rig.armL.rotation.z = THREE.MathUtils.damp(p.rig.armL.rotation.z, -0.82, 12, dt);
        p.rig.armR.rotation.x = THREE.MathUtils.damp(p.rig.armR.rotation.x, -0.32, 12, dt);
        p.rig.armR.rotation.z = THREE.MathUtils.damp(p.rig.armR.rotation.z, 0.88, 12, dt);
        if (p.rig.head) p.rig.head.rotation.z = THREE.MathUtils.damp(p.rig.head.rotation.z, 0.36 * side, 12, dt);
        p.rig.root.position.set(p.x, p.y + 0.14, p.z);
        if (p.koTimer <= 0) {
          p.state = 'WALK';
          p.hp = p.maxHp;
          p.rig.root.rotation.x = 0;
          p.rig.root.rotation.z = 0;
          p.rig.armL.rotation.z = 0;
          p.rig.armR.rotation.z = 0;
          if (p.rig.head) p.rig.head.rotation.set(0, 0, 0);
          p.rig.root.position.set(p.x, p.y, p.z);
        }
        continue;
      }

      // Authentic Hit Stagger / Recoil before resuming action
      if (p.hitTimer > 0) {
        p.rig.root.rotation.y = p.heading;
        p.rig.root.rotation.x = THREE.MathUtils.damp(p.rig.root.rotation.x, -0.36, 22, dt);
        p.rig.root.rotation.z = THREE.MathUtils.damp(
          p.rig.root.rotation.z,
          Math.sin(elapsed * 26 + p.phase) * 0.14,
          22,
          dt
        );
        if (p.rig.head) p.rig.head.rotation.x = THREE.MathUtils.damp(p.rig.head.rotation.x, -0.52, 24, dt);
        p.rig.armL.rotation.x = THREE.MathUtils.damp(p.rig.armL.rotation.x, -0.92, 24, dt);
        p.rig.armL.rotation.z = THREE.MathUtils.damp(p.rig.armL.rotation.z, -0.58, 24, dt);
        p.rig.armR.rotation.x = THREE.MathUtils.damp(p.rig.armR.rotation.x, -0.92, 24, dt);
        p.rig.armR.rotation.z = THREE.MathUtils.damp(p.rig.armR.rotation.z, 0.58, 24, dt);
        if (p.rig.forearmL) p.rig.forearmL.rotation.x = -0.5;
        if (p.rig.forearmR) p.rig.forearmR.rotation.x = -0.5;
        p.rig.legL.rotation.x = THREE.MathUtils.damp(p.rig.legL.rotation.x, 0.24, 18, dt);
        p.rig.legR.rotation.x = THREE.MathUtils.damp(p.rig.legR.rotation.x, -0.22, 18, dt);
        if (p.rig.calfL) p.rig.calfL.rotation.x = THREE.MathUtils.damp(p.rig.calfL.rotation.x, 0.42, 18, dt);
        if (p.rig.calfR) p.rig.calfR.rotation.x = THREE.MathUtils.damp(p.rig.calfR.rotation.x, 0.42, 18, dt);
        p.rig.root.position.set(p.x, p.y, p.z);
        continue;
      }

      p.rig.root.rotation.x = THREE.MathUtils.damp(p.rig.root.rotation.x, 0, 14, dt);
      p.rig.root.rotation.z = THREE.MathUtils.damp(p.rig.root.rotation.z, 0, 14, dt);
      p.rig.armL.rotation.z = THREE.MathUtils.damp(p.rig.armL.rotation.z, 0, 14, dt);
      p.rig.armR.rotation.z = THREE.MathUtils.damp(p.rig.armR.rotation.z, 0, 14, dt);
      if (p.rig.head) {
        p.rig.head.rotation.x = THREE.MathUtils.damp(p.rig.head.rotation.x, 0, 14, dt);
        p.rig.head.rotation.z = THREE.MathUtils.damp(p.rig.head.rotation.z, 0, 14, dt);
      }

      if (p.state === 'CALL_POLICE') {
        p.heading = Math.atan2(px - p.x, pz - p.z);
        p.rig.root.rotation.y = p.heading;
        p.rig.legL.rotation.x = 0;
        p.rig.legR.rotation.x = 0;
        if (p.rig.calfL) p.rig.calfL.rotation.x = 0;
        if (p.rig.calfR) p.rig.calfR.rotation.x = 0;
        p.rig.armL.rotation.x = -0.25;
        if (p.rig.forearmL) p.rig.forearmL.rotation.x = -0.2;
        p.rig.armR.rotation.x = -1.35;
        if (p.rig.forearmR) p.rig.forearmR.rotation.x = -1.25;
        if (p.rig.head) p.rig.head.rotation.y = Math.sin(elapsed * 4 + p.phase) * 0.14;
        p.rig.root.position.set(p.x, p.y, p.z);

        if (snitchBeaconUsed < snitchBeacons.length) {
          const beacon = snitchBeacons[snitchBeaconUsed++];
          beacon.visible = true;
          beacon.position.set(
            p.x,
            p.y + 2.08 + Math.sin(elapsed * 8) * 0.08,
            p.z
          );
          beacon.rotation.y += dt * 4;
        }

        p.callTimer = (p.callTimer ?? 2.6) - dt;
        if (p.callTimer <= 0) {
          p.state = 'FLEE';
          p.panicTimer = 8;
          addCrimeHeat('Witness Reported Crime', 18, 1);
          onSnitchCalledPolice();
        } else if (Math.hypot(px - p.x, pz - p.z) > 48) {
          p.state = 'WALK';
        }
      } else if (p.state === 'FIGHT') {
        const dist = Math.hypot(px - p.x, pz - p.z);
        if (dist > 34 || Math.abs(py - p.y) > 4) {
          p.state = 'WALK';
          p.attackAnimTimer = 0;
          continue;
        }
        p.heading = Math.atan2(px - p.x, pz - p.z);
        if (p.rig.head) p.rig.head.rotation.y = 0;

        if ((p.attackAnimTimer ?? 0) > 0) {
          p.attackAnimTimer = Math.max(0, (p.attackAnimTimer ?? 0) - dt);
          const atkP = 1 - p.attackAnimTimer / 0.36;
          const combo = p.attackComboIdx ?? 0;

          if (p.attackHitPending && atkP >= 0.32) {
            p.attackHitPending = false;
            if (isOnFoot && dist < 1.95) {
              spawnMeleeImpact(px, py + 1.24, pz, combo === 2);
              onPlayerDamaged(combo === 2 ? 11 : 8, 'PED');
            }
          }

          if (combo === 0) {
            // Left Jab
            p.rig.root.rotation.y = p.heading + (atkP < 0.28 ? -0.22 : atkP < 0.72 ? 0.34 : 0.08);
            p.rig.armL.rotation.x = atkP < 0.28 ? -0.6 : atkP < 0.72 ? -1.72 : -1.1;
            if (p.rig.forearmL) p.rig.forearmL.rotation.x = atkP < 0.72 && atkP >= 0.28 ? -0.06 : -1.4;
            p.rig.armR.rotation.x = -1.15;
            if (p.rig.forearmR) p.rig.forearmR.rotation.x = -1.45;
            p.rig.legL.rotation.x = -0.32;
            p.rig.legR.rotation.x = 0.28;
          } else if (combo === 1) {
            // Right Cross / Hook
            p.rig.root.rotation.y = p.heading + (atkP < 0.28 ? 0.24 : atkP < 0.72 ? -0.38 : -0.1);
            p.rig.armR.rotation.x = atkP < 0.28 ? -0.55 : atkP < 0.72 ? -1.75 : -1.1;
            if (p.rig.forearmR) p.rig.forearmR.rotation.x = atkP < 0.72 && atkP >= 0.28 ? -0.05 : -1.4;
            p.rig.armL.rotation.x = -1.15;
            if (p.rig.forearmL) p.rig.forearmL.rotation.x = -1.45;
            p.rig.legL.rotation.x = 0.3;
            p.rig.legR.rotation.x = -0.32;
          } else {
            // Street Kick
            p.rig.root.rotation.y = p.heading - (atkP >= 0.26 && atkP < 0.74 ? 0.26 : 0);
            p.rig.root.rotation.x = atkP >= 0.26 && atkP < 0.74 ? -0.18 : 0;
            p.rig.legR.rotation.x = atkP < 0.26 ? -0.85 : atkP < 0.74 ? -1.56 : -0.5;
            if (p.rig.calfR) p.rig.calfR.rotation.x = atkP < 0.26 ? 1.35 : atkP < 0.74 ? 0.08 : 0.6;
            p.rig.legL.rotation.x = 0.18;
            p.rig.armL.rotation.x = -0.85;
            p.rig.armR.rotation.x = 0.35;
          }
        } else if (dist > 1.48) {
          p.rig.root.rotation.y = p.heading;
          const chaseSpd = 4.55;
          p.x += Math.sin(p.heading) * chaseSpd * dt;
          p.z += Math.cos(p.heading) * chaseSpd * dt;
          const swing = Math.sin(elapsed * 9.8 + p.phase) * 0.65;
          p.rig.legL.rotation.x = swing;
          p.rig.legR.rotation.x = -swing;
          if (p.rig.calfL) p.rig.calfL.rotation.x = Math.max(0, -swing) * 0.85;
          if (p.rig.calfR) p.rig.calfR.rotation.x = Math.max(0, swing) * 0.85;
          p.rig.armL.rotation.x = -0.95 - swing * 0.35;
          p.rig.armR.rotation.x = -0.95 + swing * 0.35;
          if (p.rig.forearmL) p.rig.forearmL.rotation.x = -1.15;
          if (p.rig.forearmR) p.rig.forearmR.rotation.x = -1.15;
        } else {
          // Boxing stance bob & weave + trigger combo attack
          const bob = Math.sin(elapsed * 6.5 + p.phase);
          p.rig.root.rotation.y = p.heading + bob * 0.14;
          p.rig.root.rotation.z = bob * 0.05;
          p.rig.legL.rotation.x = -0.26;
          p.rig.legR.rotation.x = 0.24;
          if (p.rig.calfL) p.rig.calfL.rotation.x = 0.38;
          if (p.rig.calfR) p.rig.calfR.rotation.x = 0.32;
          p.rig.armL.rotation.x = -1.15 + bob * 0.08;
          p.rig.armR.rotation.x = -1.15 - bob * 0.08;
          if (p.rig.forearmL) p.rig.forearmL.rotation.x = -1.48;
          if (p.rig.forearmR) p.rig.forearmR.rotation.x = -1.48;

          if (p.attackCooldown <= 0) {
            p.attackCooldown = 0.92;
            p.attackAnimTimer = 0.36;
            p.attackComboIdx = ((p.attackComboIdx ?? 0) + 1) % 3;
            p.attackHitPending = true;
          }
        }
        p.rig.root.position.set(p.x, p.y, p.z);
      } else if (p.state === 'FLEE') {
        const dist = Math.hypot(px - p.x, pz - p.z);
        p.panicTimer = (p.panicTimer ?? 7) - dt;
        if (dist > 48 || p.panicTimer <= 0) {
          p.state = 'WALK';
          continue;
        }
        p.heading = Math.atan2(p.x - px, p.z - pz);
        p.rig.root.rotation.y = p.heading;
        const fleeSpd = 6.2;
        p.x = Math.max(-272, Math.min(272, p.x + Math.sin(p.heading) * fleeSpd * dt));
        p.z = Math.max(-272, Math.min(272, p.z + Math.cos(p.heading) * fleeSpd * dt));
        const swing = Math.sin(elapsed * 12 + p.phase) * 0.85;
        p.rig.legL.rotation.x = swing;
        p.rig.legR.rotation.x = -swing;
        if (p.rig.calfL) p.rig.calfL.rotation.x = Math.max(0, -swing) * 0.95;
        if (p.rig.calfR) p.rig.calfR.rotation.x = Math.max(0, swing) * 0.95;
        p.rig.armL.rotation.x = -2.0 + swing * 0.35;
        p.rig.armR.rotation.x = -2.0 - swing * 0.35;
        if (p.rig.forearmL) p.rig.forearmL.rotation.x = -0.4;
        if (p.rig.forearmR) p.rig.forearmR.rotation.x = -0.4;
        if (p.rig.head) p.rig.head.rotation.y = Math.sin(elapsed * 6 + p.phase) * 0.28;
        p.rig.root.position.set(p.x, p.y, p.z);
      } else {
        // Normal Sidewalk Stroll
        if (p.axis === 'NS') {
          p.z += p.speed * p.dir * dt;
          if (p.z > p.maxBound || p.z < p.minBound) p.dir = p.dir === 1 ? -1 : 1;
          p.rig.root.rotation.y = p.dir === 1 ? 0 : Math.PI;
        } else {
          p.x += p.speed * p.dir * dt;
          if (p.x > p.maxBound || p.x < p.minBound) p.dir = p.dir === 1 ? -1 : 1;
          p.rig.root.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        }
        p.rig.root.position.set(p.x, p.y, p.z);
        const swing = Math.sin(elapsed * (p.speed * 3.8) + p.phase) * 0.44;
        p.rig.legL.rotation.x = swing;
        p.rig.legR.rotation.x = -swing;
        if (p.rig.calfL) p.rig.calfL.rotation.x = Math.max(0, -swing) * 0.72;
        if (p.rig.calfR) p.rig.calfR.rotation.x = Math.max(0, swing) * 0.72;
        p.rig.armL.rotation.x = -swing * 0.72;
        p.rig.armR.rotation.x = swing * 0.72;
        if (p.rig.forearmL) p.rig.forearmL.rotation.x = -0.22 - Math.max(0, swing) * 0.25;
        if (p.rig.forearmR) p.rig.forearmR.rotation.x = -0.22 - Math.max(0, -swing) * 0.25;
        if (p.rig.head) p.rig.head.rotation.y = Math.sin(elapsed * 0.85 + p.phase) * 0.14;
      }
    }
    for (let b = snitchBeaconUsed; b < snitchBeacons.length; b++) {
      snitchBeacons[b].visible = false;
    }

    // 3. Wanted Level & Police Escalation / Roadblocks / Gradual Escape
    let policeNearbyForSight = false;
    let policePinning = false;
    const sirenFlash = Math.floor(elapsed * 8) % 2 === 0;

    if (wantedStars > 0) {
      const desiredCruisers = Math.min(4, wantedStars);
      const desiredOfficers = Math.min(4, wantedStars);
      const desiredRoadblocks = wantedStars >= 5 ? 3 : wantedStars >= 4 ? 2 : wantedStars >= 3 ? 1 : 0;

      // Activate & Update Police Roadblocks (3★+)
      for (let i = 0; i < roadblocks.length; i++) {
        const rb = roadblocks[i];
        const shouldActive = i < desiredRoadblocks && py > -1.0 && py < 3.0;
        if (shouldActive && !rb.active) {
          positionRoadblockAhead(rb, px, pz, playerHeading, i);
        } else if (!shouldActive && rb.active) {
          rb.active = false;
          rb.group.visible = false;
        } else if (rb.active) {
          const d = Math.hypot(px - rb.x, pz - rb.z);
          if (d > 140) {
            positionRoadblockAhead(rb, px, pz, playerHeading, i);
          } else if (d < 52) {
            policeNearbyForSight = true;
          }
        }
      }

      // Activate Police Cruisers
      for (let i = 0; i < cruisers.length; i++) {
        const c = cruisers[i];
        if (c.respawnDelay && c.respawnDelay > 0) {
          c.respawnDelay = Math.max(0, c.respawnDelay - dt);
        }
        const shouldBeActive =
          i < desiredCruisers && !(c.respawnDelay && c.respawnDelay > 0);
        if (shouldBeActive && !c.active) {
          c.active = true;
          c.hp = 120;
          c.disabledTimer = 0;
          c.hitCooldown = 0;
          c.deployCooldown = 2.0;
          const ang = (i / Math.max(1, desiredCruisers)) * Math.PI * 2 + elapsed * 0.3;
          const spawnDist = 42 + i * 11;
          c.x = Math.max(-265, Math.min(265, px + Math.cos(ang) * spawnDist));
          c.z = Math.max(-265, Math.min(265, pz + Math.sin(ang) * spawnDist));
          c.y = py > 3.2 ? py : 0;
          c.heading = Math.atan2(px - c.x, pz - c.z);
          c.mesh.visible = true;
        } else if (!shouldBeActive && c.active) {
          c.active = false;
          c.mesh.visible = false;
        }

        if (!c.active) continue;
        if (c.hitCooldown > 0) c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        if (c.deployCooldown > 0) c.deployCooldown = Math.max(0, c.deployCooldown - dt);

        if (c.disabledTimer > 0) {
          c.disabledTimer -= dt;
          c.sirens.red.emissiveIntensity = 0.08;
          c.sirens.blue.emissiveIntensity = 0.08;
          if (c.disabledTimer <= 0) {
            c.hp = 120;
            const ang = elapsed + i * 1.7;
            c.x = Math.max(-260, Math.min(260, px + Math.cos(ang) * 58));
            c.z = Math.max(-260, Math.min(260, pz + Math.sin(ang) * 58));
          }
          continue;
        }

        c.sirens.red.emissiveIntensity = sirenFlash ? 2.8 : 0.15;
        c.sirens.blue.emissiveIntensity = sirenFlash ? 0.15 : 2.8;

        const hiddenUnderground = py < -1.5;
        const desiredH = hiddenUnderground
          ? c.heading + 0.4 * dt
          : Math.atan2(px - c.x, pz - c.z);
        let diff = desiredH - c.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        c.heading += THREE.MathUtils.clamp(diff, -2.3 * dt, 2.3 * dt);

        const d = Math.hypot(px - c.x, pz - c.z);
        const chaseSpd = hiddenUnderground ? 7 : d > 75 ? 27 : 18 + wantedStars * 1.5;
        const stopBrake = isOnFoot
          ? d < 6.8
            ? 0
            : d < 12.5
            ? 0.42
            : 1.0
          : d < 4.5
          ? 0.35
          : 1.0;
        const moveSpd = chaseSpd * stopBrake;
        c.x += Math.sin(c.heading) * moveSpd * dt;
        c.z += Math.cos(c.heading) * moveSpd * dt;

        // Prevent police cruisers from overlapping inside the player collider and trapping them
        const minSep = isOnFoot ? 4.2 : 3.5;
        if (!hiddenUnderground) {
          const sx = c.x - px;
          const sz = c.z - pz;
          const sepDist = Math.hypot(sx, sz);
          if (sepDist < minSep) {
            const nx = sepDist > 0.01 ? sx / sepDist : Math.sin(c.heading + Math.PI);
            const nz = sepDist > 0.01 ? sz / sepDist : Math.cos(c.heading + Math.PI);
            c.x = px + nx * minSep;
            c.z = pz + nz * minSep;
          }
        }

        const sepD = Math.hypot(px - c.x, pz - c.z);
        c.y = py > 3.2 && Math.abs(c.z + 80) < 14 ? py : 0;
        c.mesh.position.set(c.x, c.y, c.z);
        c.mesh.rotation.y = c.heading;

        if (!hiddenUnderground && sepD < 60) {
          policeNearbyForSight = true;
        }
        // A cruiser alone only pins a stopped vehicle, never an active on-foot fighter
        if (
          !hiddenUnderground &&
          !isOnFoot &&
          sepD < 4.6 &&
          Math.abs(playerSpeed) < 1.8
        ) {
          policePinning = true;
        }

        if (
          !hiddenUnderground &&
          c.hitCooldown <= 0 &&
          (isOnFoot ? moveSpd > 4.0 && sepD < 4.5 : sepD < 3.7)
        ) {
          c.hitCooldown = isOnFoot ? 1.8 : 1.1;
          onPlayerDamaged(isOnFoot ? 11 : 9, 'CRUISER');
        }
      }

      // Activate & Update On-Foot Police Officers
      for (let i = 0; i < officers.length; i++) {
        const o = officers[i];
        const shouldBeActive = i < desiredOfficers;
        if (shouldBeActive && !o.active) {
          o.active = true;
          o.hp = 80;
          o.koTimer = 0;
          o.hitTimer = 0;
          const hostCruiser = cruisers[i % cruisers.length];
          o.x = hostCruiser.active ? hostCruiser.x + 2.2 : px + 26;
          o.z = hostCruiser.active ? hostCruiser.z + 1.5 : pz + 26;
          o.y = Math.max(0, py);
          o.root.visible = true;
        } else if (!shouldBeActive && o.active) {
          o.active = false;
          o.root.visible = false;
        }

        if (!o.active) continue;

        if (o.knockbackVx || o.knockbackVz) {
          const kvx = o.knockbackVx ?? 0;
          const kvz = o.knockbackVz ?? 0;
          if (Math.abs(kvx) > 0.04 || Math.abs(kvz) > 0.04) {
            o.x = Math.max(-272, Math.min(272, o.x + kvx * dt));
            o.z = Math.max(-272, Math.min(272, o.z + kvz * dt));
            const drag = Math.exp(-8.5 * dt);
            o.knockbackVx = kvx * drag;
            o.knockbackVz = kvz * drag;
          } else {
            o.knockbackVx = 0;
            o.knockbackVz = 0;
          }
        }

        if (o.koTimer > 0) {
          o.koTimer -= dt;
          const side = o.koSide ?? 1;
          o.root.rotation.x = THREE.MathUtils.damp(
            o.root.rotation.x,
            -Math.PI * 0.47,
            11,
            dt
          );
          o.root.rotation.z = THREE.MathUtils.damp(o.root.rotation.z, 0.2 * side, 11, dt);
          o.legL.rotation.x = THREE.MathUtils.damp(o.legL.rotation.x, -0.34, 12, dt);
          o.legR.rotation.x = THREE.MathUtils.damp(o.legR.rotation.x, -0.14, 12, dt);
          if (o.calfL) o.calfL.rotation.x = THREE.MathUtils.damp(o.calfL.rotation.x, 0.72, 12, dt);
          if (o.calfR) o.calfR.rotation.x = THREE.MathUtils.damp(o.calfR.rotation.x, 0.42, 12, dt);
          o.armL.rotation.x = THREE.MathUtils.damp(o.armL.rotation.x, -0.45, 12, dt);
          o.armL.rotation.z = THREE.MathUtils.damp(o.armL.rotation.z, -0.78, 12, dt);
          o.armR.rotation.x = THREE.MathUtils.damp(o.armR.rotation.x, -0.35, 12, dt);
          o.armR.rotation.z = THREE.MathUtils.damp(o.armR.rotation.z, 0.84, 12, dt);
          o.root.position.set(o.x, o.y + 0.14, o.z);
          if (o.koTimer <= 0) {
            const hc = cruisers[i % cruisers.length];
            o.hp = 80;
            o.x = hc.active ? hc.x + 2.5 : px + 34;
            o.z = hc.active ? hc.z - 2.0 : pz + 34;
            o.y = py > 3.2 ? py : 0;
            o.root.rotation.set(0, 0, 0);
            o.armL.rotation.z = 0;
            o.armR.rotation.z = 0;
          }
          continue;
        }

        if (o.hitTimer > 0) o.hitTimer = Math.max(0, o.hitTimer - dt);
        if (o.attackCooldown > 0) o.attackCooldown = Math.max(0, o.attackCooldown - dt);
        if (o.shootCooldown > 0) o.shootCooldown = Math.max(0, o.shootCooldown - dt);

        let dist = Math.hypot(px - o.x, pz - o.z);
        if (dist > 78 && py >= -1.0) {
          const hc = cruisers[i % cruisers.length];
          if (hc.active && hc.disabledTimer <= 0 && Math.hypot(px - hc.x, pz - hc.z) < 42) {
            o.x = hc.x + (i % 2 === 0 ? 2.4 : -2.4);
            o.z = hc.z + 1.8;
            o.y = hc.y;
            dist = Math.hypot(px - o.x, pz - o.z);
          }
        }

        o.heading = Math.atan2(px - o.x, pz - o.z);

        if (o.hitTimer > 0) {
          o.root.rotation.y = o.heading;
          o.root.rotation.x = THREE.MathUtils.damp(o.root.rotation.x, -0.34, 22, dt);
          o.root.rotation.z = THREE.MathUtils.damp(o.root.rotation.z, Math.sin(elapsed * 24 + i) * 0.12, 22, dt);
          o.armL.rotation.x = -0.88;
          o.armL.rotation.z = -0.52;
          o.armR.rotation.x = -0.88;
          o.armR.rotation.z = 0.52;
          o.root.position.set(o.x, o.y, o.z);
          if (dist < 54 && py >= -1.5) policeNearbyForSight = true;
          continue;
        }

        o.root.rotation.x = THREE.MathUtils.damp(o.root.rotation.x, 0, 14, dt);
        o.root.rotation.z = THREE.MathUtils.damp(o.root.rotation.z, 0, 14, dt);
        o.armL.rotation.z = THREE.MathUtils.damp(o.armL.rotation.z, 0, 14, dt);
        o.armR.rotation.z = THREE.MathUtils.damp(o.armR.rotation.z, 0, 14, dt);
        o.root.rotation.y = o.heading;

        // 3★+ officers fire pistol rounds from medium distance
        const canShootRange = wantedStars >= 3 && dist > 6 && dist < 30 && py >= -1.5;
        if (canShootRange) {
          o.legL.rotation.x = 0;
          o.legR.rotation.x = 0;
          if (o.calfL) o.calfL.rotation.x = 0.08;
          if (o.calfR) o.calfR.rotation.x = 0.08;
          o.armR.rotation.x = -1.45;
          if (o.forearmR) o.forearmR.rotation.x = -0.1;
          if (o.armL) o.armL.rotation.x = -0.45;
          if (o.forearmL) o.forearmL.rotation.x = -0.5;
          if (o.shootCooldown <= 0) {
            o.shootCooldown = wantedStars >= 5 ? 1.25 : 1.75;
            const missOffset = (Math.random() - 0.5) * (isOnFoot ? 1.4 : 2.6);
            spawnTracer(
              o.x,
              o.y + 1.32,
              o.z,
              px + missOffset,
              py + 1.1,
              pz + missOffset,
              true
            );
            const hitProb = Math.abs(playerSpeed) > 10 ? 0.28 : isOnFoot ? 0.52 : 0.36;
            if (Math.random() < hitProb) {
              onPlayerDamaged(isOnFoot ? 9 : 4, 'COP_SHOT');
            }
          }
        } else if ((o.attackAnimTimer ?? 0) > 0) {
          o.attackAnimTimer = Math.max(0, (o.attackAnimTimer ?? 0) - dt);
          const atkP = 1 - o.attackAnimTimer / 0.36;
          if (o.attackHitPending && atkP >= 0.32) {
            o.attackHitPending = false;
            if (isOnFoot && dist < 2.15) {
              spawnMeleeImpact(px, py + 1.24, pz, true);
              onPlayerDamaged(12, 'COP');
            }
          }
          // Baton overhead-to-diagonal slash animation
          o.root.rotation.y = o.heading + (atkP < 0.26 ? 0.32 : atkP < 0.72 ? -0.45 : -0.1);
          o.armR.rotation.x = atkP < 0.26 ? -2.35 : atkP < 0.72 ? -1.35 : -1.0;
          o.armR.rotation.z = atkP < 0.26 ? 0.45 : atkP < 0.72 ? -0.55 : 0.1;
          if (o.forearmR) o.forearmR.rotation.x = atkP < 0.26 ? -0.6 : -0.15;
          o.armL.rotation.x = -0.95;
          if (o.forearmL) o.forearmL.rotation.x = -1.1;
          o.legL.rotation.x = 0.28;
          o.legR.rotation.x = -0.28;
        } else if (dist > 1.65) {
          const copRun = py < -1.5 ? 1.5 : 5.75;
          o.x += Math.sin(o.heading) * copRun * dt;
          o.z += Math.cos(o.heading) * copRun * dt;
          const swing = Math.sin(elapsed * 11 + i) * 0.78;
          o.legL.rotation.x = swing;
          o.legR.rotation.x = -swing;
          if (o.calfL) o.calfL.rotation.x = Math.max(0, -swing) * 0.9;
          if (o.calfR) o.calfR.rotation.x = Math.max(0, swing) * 0.9;
          o.armL.rotation.x = -swing * 0.7;
          o.armR.rotation.x = swing * 0.7;
          if (o.forearmL) o.forearmL.rotation.x = -0.45;
          if (o.forearmR) o.forearmR.rotation.x = -0.45;
        } else {
          o.legL.rotation.x = -0.22;
          o.legR.rotation.x = 0.22;
          if (o.calfL) o.calfL.rotation.x = 0.32;
          if (o.calfR) o.calfR.rotation.x = 0.28;
          o.armL.rotation.x = -0.95;
          if (o.forearmL) o.forearmL.rotation.x = -1.2;
          o.armR.rotation.x = -1.05;
          if (o.forearmR) o.forearmR.rotation.x = -0.85;
          if (o.attackCooldown <= 0 && isOnFoot) {
            o.attackCooldown = 0.95;
            o.attackAnimTimer = 0.36;
            o.attackHitPending = true;
          }
        }
        o.y = py > 3.2 && Math.abs(o.z + 80) < 14 ? py : 0;
        o.root.position.set(o.x, o.y, o.z);

        if (dist < 54 && py >= -1.5) policeNearbyForSight = true;
        if (
          (isOnFoot &&
            dist < 2.25 &&
            !playerFighting &&
            Math.abs(playerSpeed) < 3.0) ||
          (!isOnFoot && dist < 3.2 && Math.abs(playerSpeed) < 1.8)
        ) {
          policePinning = true;
        }
      }

      // Arrest ("BUSTED") check — pauses & drains whenever player fights back or runs/drives away
      if (policePinning) {
        bustedProgress = Math.min(1, bustedProgress + dt * 0.34);
        if (bustedProgress >= 1) {
          onBusted();
        }
      } else {
        bustedProgress = Math.max(0, bustedProgress - dt * 0.9);
      }

      // Gradual Wanted Star Escape Decay (5 -> 4 -> 3 -> 2 -> 1 -> 0)
      if (policeNearbyForSight) {
        evadeTimer = 5.5;
      } else {
        const speedMul = py < -1.5 ? 2.4 : 1.0;
        if (evadeTimer > 0) {
          evadeTimer = Math.max(0, evadeTimer - dt * speedMul);
        } else {
          const prevStars = wantedStars;
          heatPoints = Math.max(0, heatPoints - dt * 6.4 * speedMul);
          wantedStars = computeStarsFromHeat(heatPoints);
          if (wantedStars < prevStars && wantedStars > 0) {
            onWantedStarDropped?.(wantedStars);
          }
          if (wantedStars === 0) {
            clearWantedHeat();
            onWantedCleared();
          }
        }
      }
    } else {
      bustedProgress = 0;
      evadeTimer = 0;
    }

    // Approximate total remaining seconds to completely clear all stars when out of sight
    const estClearSec =
      policeNearbyForSight || wantedStars === 0
        ? 0
        : Math.ceil(evadeTimer + heatPoints / (py < -1.5 ? 15.3 : 6.4));

    return {
      wantedStars,
      evadeSec: estClearSec,
      bustedProgress,
    };
  };

  return {
    root,
    cruisers,
    officers,
    roadblocks,
    cashPickups,
    getWantedStars: () => wantedStars,
    getEvadeRemaining: () => evadeTimer,
    getBustedProgress: () => bustedProgress,
    getKnockouts: () => knockouts,
    addCrimeHeat,
    clearWantedHeat,
    spawnCashDrop,
    resolveRoadblockCollision,
    performMelee,
    hijackCruiser,
    fireWeapon,
    update,
  };
}
