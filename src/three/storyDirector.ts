import * as THREE from 'three';
import {
  CharacterAppearance,
  CutsceneShotKind,
  StoryChapterSpec,
  StoryCutscene,
  StoryObjective,
} from '../types/game';
import {
  buildProtagonistRig,
  ProtagonistRig,
  updateProtagonistAnimation,
} from './characterRig';
import { buildTrafficVehicle } from './vehicleModels';

export interface StoryUnit {
  id: string;
  role: 'RIVAL' | 'POLICE';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  hp: number;
  disabled: boolean;
  hitCooldown: number;
  patrolCenterX: number;
  patrolCenterZ: number;
  patrolPhase: number;
  sirenMaterials: { red: THREE.MeshStandardMaterial; blue: THREE.MeshStandardMaterial }[];
}

export interface StoryDirector {
  root: THREE.Group;
  contactRig: ProtagonistRig;
  markerMesh: THREE.Mesh;
  objectiveRing: THREE.Mesh;
  units: StoryUnit[];
  syncObjective: (obj: StoryObjective | null, px: number, pz: number) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    px: number;
    py: number;
    pz: number;
    playerSpeed: number;
    isOnFoot: boolean;
    playerRadius: number;
    onRivalHit: (remaining: number, disabledNow: boolean) => void;
    onPoliceBump: () => void;
  }) => { activeTargetsRemaining: number; nearestUnit: StoryUnit | null };
}

const _cutTarget = new THREE.Vector3();
const _cutLook = new THREE.Vector3();

function getContactAppearance(chapter: StoryChapterSpec): CharacterAppearance {
  if (chapter.id === 'ch4_city_business') {
    return {
      skinTone: 'fair',
      build: 'lean',
      hairStyle: 'quiff',
      hairColor: '#111827',
      topStyle: 'vest',
      topColor: '#1E293B',
      undershirtColor: '#F8FAFC',
      pantsColor: '#18181B',
      shoeStyle: 'boots',
      shoeColor: '#18181B',
      sunglasses: 'wayfarer',
      watchStyle: 'chrono',
      chainAccessory: 'silver_chain',
    };
  }
  if (chapter.id === 'ch2_street_rival') {
    return {
      skinTone: 'medium',
      build: 'broad',
      hairStyle: 'cap',
      hairColor: '#111827',
      topStyle: 'leather_jacket',
      topColor: '#78350F',
      undershirtColor: '#F59E0B',
      pantsColor: '#1E3A5F',
      shoeStyle: 'boots',
      shoeColor: '#B45309',
      sunglasses: 'visor',
      watchStyle: 'steel',
      chainAccessory: 'gold_chain',
    };
  }
  // Vikram "Vee" Kapoor default syndicate fixer look
  return {
    skinTone: 'tan',
    build: 'athletic',
    hairStyle: 'fade',
    hairColor: '#111827',
    topStyle: 'bomber',
    topColor: '#1E3A8A',
    undershirtColor: '#F8FAFC',
    pantsColor: '#18181B',
    shoeStyle: 'high_tops',
    shoeColor: '#F8FAFC',
    sunglasses: 'aviator',
    watchStyle: 'gold',
    chainAccessory: 'gold_chain',
  };
}

function createPoliceUnitGroup(): {
  mesh: THREE.Group;
  sirens: { red: THREE.MeshStandardMaterial; blue: THREE.MeshStandardMaterial }[];
} {
  const mesh = buildTrafficVehicle('police');
  // Add bright rooftop dual strobe accents that alternate red/blue in real time
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.2,
  });
  const beaconR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), redMat);
  beaconR.position.set(-0.27, 1.46, -0.25);
  const beaconB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), blueMat);
  beaconB.position.set(0.27, 1.46, -0.25);
  mesh.add(beaconR, beaconB);
  return { mesh, sirens: [{ red: redMat, blue: blueMat }] };
}

export function createStoryDirector(
  scene: THREE.Scene,
  chapter: StoryChapterSpec
): StoryDirector {
  const root = new THREE.Group();
  scene.add(root);

  const contactRig = buildProtagonistRig(getContactAppearance(chapter));
  contactRig.root.visible = false;
  root.add(contactRig.root);

  // Rotating 3D objective diamond marker
  const markerMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.65,
    })
  );
  markerMesh.visible = false;
  root.add(markerMesh);

  // Ground pulsing-free crisp halo ring for Story Targets
  const objectiveRing = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 3.1, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  objectiveRing.rotation.x = -Math.PI / 2;
  objectiveRing.visible = false;
  root.add(objectiveRing);

  const units: StoryUnit[] = [];

  const clearUnits = () => {
    for (const u of units) {
      root.remove(u.mesh);
    }
    units.length = 0;
  };

  const spawnUnitsForObjective = (
    obj: StoryObjective,
    px: number,
    pz: number
  ) => {
    clearUnits();
    if (obj.kind === 'INTERCEPT_TARGETS') {
      const count = obj.requiredCount ?? 3;
      const isBossConvoy = chapter.id === 'ch6_final_empire';
      for (let i = 0; i < count; i++) {
        const mesh = buildTrafficVehicle(isBossConvoy ? 'suv' : 'sports');
        const ang = (i / count) * Math.PI * 2;
        const dist = 28 + i * 14;
        const ux = obj.targetX + Math.cos(ang) * dist;
        const uz = obj.targetZ + Math.sin(ang) * dist;
        mesh.position.set(ux, 0, uz);
        root.add(mesh);
        units.push({
          id: `rival_${i}`,
          role: 'RIVAL',
          mesh,
          x: ux,
          y: 0,
          z: uz,
          heading: ang + Math.PI / 2,
          speed: isBossConvoy ? 14.5 : 16.5,
          hp: isBossConvoy ? 3 : 2,
          disabled: false,
          hitCooldown: 0,
          patrolCenterX: obj.targetX,
          patrolCenterZ: obj.targetZ,
          patrolPhase: ang,
          sirenMaterials: [],
        });
      }
    } else if (obj.spawnPursuit && (obj.pursuitCount ?? 0) > 0) {
      const count = obj.pursuitCount ?? 2;
      for (let i = 0; i < count; i++) {
        const { mesh, sirens } = createPoliceUnitGroup();
        const side = i % 2 === 0 ? -1 : 1;
        const ux = px + side * (12 + i * 7);
        const uz = pz - 24 - i * 12;
        mesh.position.set(ux, 0, uz);
        root.add(mesh);
        units.push({
          id: `police_${i}`,
          role: 'POLICE',
          mesh,
          x: ux,
          y: 0,
          z: uz,
          heading: 0,
          speed: 19.5 + i * 1.2,
          hp: 99,
          disabled: false,
          hitCooldown: 0,
          patrolCenterX: px,
          patrolCenterZ: pz,
          patrolPhase: i * 1.4,
          sirenMaterials: sirens,
        });
      }
    }
  };

  let lastObjId = '';

  const syncObjective = (
    obj: StoryObjective | null,
    px: number,
    pz: number
  ) => {
    if (!obj) {
      contactRig.root.visible = false;
      markerMesh.visible = false;
      objectiveRing.visible = false;
      clearUnits();
      lastObjId = '';
      return;
    }

    const oy = obj.targetY ?? 0;
    const isNew = obj.id !== lastObjId;
    lastObjId = obj.id;

    if (obj.kind === 'INTERCEPT_TARGETS') {
      contactRig.root.visible = false;
      markerMesh.visible = false;
      objectiveRing.visible = false;
      if (isNew) {
        spawnUnitsForObjective(obj, px, pz);
      }
    } else {
      if (isNew && obj.spawnPursuit) {
        spawnUnitsForObjective(obj, px, pz);
      } else if (isNew && obj.kind !== 'ESCAPE_PURSUIT') {
        clearUnits();
      }

      const showContact =
        obj.kind === 'MEET_ON_FOOT' ||
        obj.kind === 'GO_TO' ||
        obj.kind === 'BREACH_ON_FOOT';
      contactRig.root.visible = showContact;
      if (showContact) {
        contactRig.root.position.set(obj.targetX + 2.2, oy, obj.targetZ + 1.8);
        contactRig.root.rotation.y = Math.atan2(
          px - (obj.targetX + 2.2),
          pz - (obj.targetZ + 1.8)
        );
      }

      markerMesh.visible = true;
      markerMesh.position.set(
        showContact ? obj.targetX + 2.2 : obj.targetX,
        oy + 2.4,
        showContact ? obj.targetZ + 1.8 : obj.targetZ
      );

      objectiveRing.visible = true;
      objectiveRing.position.set(obj.targetX, oy + 0.08, obj.targetZ);
      const ringMat = objectiveRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(
        obj.kind === 'BREACH_ON_FOOT'
          ? 0xef4444
          : obj.kind === 'ESCAPE_PURSUIT'
          ? 0x38bdf8
          : 0xf59e0b
      );
    }
  };

  const update: StoryDirector['update'] = ({
    dt,
    elapsed,
    px,
    py,
    pz,
    playerSpeed,
    isOnFoot,
    playerRadius,
    onRivalHit,
    onPoliceBump,
  }) => {
    if (contactRig.root.visible) {
      updateProtagonistAnimation(contactRig, 'IDLE', dt, elapsed, 0);
      contactRig.root.rotation.y = Math.atan2(
        px - contactRig.root.position.x,
        pz - contactRig.root.position.z
      );
    }

    if (markerMesh.visible) {
      markerMesh.rotation.y += dt * 2.2;
      markerMesh.position.y += Math.sin(elapsed * 3.5) * 0.004;
    }

    let activeTargetsRemaining = 0;
    let nearestUnit: StoryUnit | null = null;
    let nearestDist = Infinity;

    const sirenPhase = Math.floor(elapsed * 7.5) % 2 === 0;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.hitCooldown > 0) u.hitCooldown = Math.max(0, u.hitCooldown - dt);

      // Flash sirens on Police cruisers
      for (const s of u.sirenMaterials) {
        s.red.emissiveIntensity = sirenPhase ? 2.6 : 0.15;
        s.blue.emissiveIntensity = sirenPhase ? 0.15 : 2.6;
      }

      if (u.disabled) {
        // Subtle hazard wobble/tilt on disabled rival car
        u.mesh.rotation.z = 0.08;
        continue;
      }

      if (u.role === 'RIVAL') {
        activeTargetsRemaining += 1;
        // Patrol figure-8 / loop around district center
        u.patrolPhase += dt * 0.42;
        const targetX = u.patrolCenterX + Math.cos(u.patrolPhase) * 34;
        const targetZ = u.patrolCenterZ + Math.sin(u.patrolPhase * 1.4) * 32;
        const desiredHeading = Math.atan2(targetX - u.x, targetZ - u.z);
        let diff = desiredHeading - u.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        u.heading += THREE.MathUtils.clamp(diff, -2.4 * dt, 2.4 * dt);
        u.x += Math.sin(u.heading) * u.speed * dt;
        u.z += Math.cos(u.heading) * u.speed * dt;
      } else {
        // Police Cruiser pursuit steering toward player
        const chaseFactor = py < -1.5 ? 0.25 : 1.0; // Lose heat underground
        const desiredHeading = Math.atan2(px - u.x, pz - u.z);
        let diff = desiredHeading - u.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        u.heading += THREE.MathUtils.clamp(diff, -2.1 * dt, 2.1 * dt);

        const distToPlayer = Math.hypot(px - u.x, pz - u.z);
        if (distToPlayer > 75) {
          // Rubber-band closer along road so pursuit stays exciting
          u.x += Math.sin(u.heading) * 26 * dt;
          u.z += Math.cos(u.heading) * 26 * dt;
        } else {
          u.x += Math.sin(u.heading) * u.speed * chaseFactor * dt;
          u.z += Math.cos(u.heading) * u.speed * chaseFactor * dt;
        }
        u.y = py > 3.2 && Math.abs(u.z + 80) < 12 ? py : 0;
      }

      u.mesh.position.set(u.x, u.y, u.z);
      u.mesh.rotation.y = u.heading;

      const d = Math.hypot(px - u.x, pz - u.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestUnit = u;
      }

      // Collision interaction with player + separation push-out so cruisers never trap player
      const hitRadius = playerRadius + 1.85;
      if (Math.abs(py - u.y) < 2.6 && d < hitRadius) {
        const minSep = hitRadius + 0.25;
        const sx = u.x - px;
        const sz = u.z - pz;
        const nx = d > 0.01 ? sx / d : Math.sin(u.heading + Math.PI);
        const nz = d > 0.01 ? sz / d : Math.cos(u.heading + Math.PI);
        u.x = px + nx * minSep;
        u.z = pz + nz * minSep;
        u.mesh.position.set(u.x, u.y, u.z);

        if (u.hitCooldown <= 0) {
          u.hitCooldown = 0.85;
          if (u.role === 'RIVAL' && !isOnFoot) {
            const heavyRam = Math.abs(playerSpeed) > 15 ? 2 : 1;
            u.hp = Math.max(0, u.hp - heavyRam);
            const disabledNow = u.hp <= 0;
            if (disabledNow) {
              u.disabled = true;
              activeTargetsRemaining = Math.max(0, activeTargetsRemaining - 1);
            }
            // Count remaining active rivals cleanly
            const left = units.filter((x) => x.role === 'RIVAL' && !x.disabled).length;
            onRivalHit(left, disabledNow);
          } else if (u.role === 'POLICE') {
            onPoliceBump();
          }
        }
      }
    }

    return { activeTargetsRemaining, nearestUnit };
  };

  return {
    root,
    contactRig,
    markerMesh,
    objectiveRing,
    units,
    syncObjective,
    update,
  };
}

/**
 * Smoothly animates the 3D camera across scripted GTA-style cutscene angles.
 * Zero per-frame heap allocations.
 */
export function updateStoryCutsceneCamera(
  camera: THREE.PerspectiveCamera,
  cutscene: StoryCutscene,
  shot: CutsceneShotKind,
  beatElapsed: number,
  dt: number
): void {
  const fx = cutscene.focusX;
  const fy = cutscene.focusY ?? 0;
  const fz = cutscene.focusZ;

  if (shot === 'HERO_LOW') {
    const orbit = -0.7 + beatElapsed * 0.28;
    _cutTarget.set(
      fx + Math.sin(orbit) * 5.2,
      fy + 1.35 + beatElapsed * 0.08,
      fz + Math.cos(orbit) * 5.2
    );
    _cutLook.set(fx, fy + 1.15, fz);
  } else if (shot === 'CONTACT_DUO') {
    const pan = beatElapsed * 0.16;
    _cutTarget.set(
      fx - 3.6 + Math.sin(pan) * 1.4,
      fy + 1.85,
      fz + 4.4
    );
    _cutLook.set(fx + 1.1, fy + 1.25, fz + 0.9);
  } else if (shot === 'GARAGE_CREW') {
    const sweep = beatElapsed * 0.24;
    _cutTarget.set(
      fx + Math.sin(sweep) * 7.5,
      fy + 2.6,
      fz + Math.cos(sweep) * 7.5
    );
    _cutLook.set(fx, fy + 1.1, fz);
  } else if (shot === 'SIREN_REVEAL') {
    const sweep = -1.2 + beatElapsed * 0.45;
    _cutTarget.set(
      fx + Math.sin(sweep) * 9.5,
      fy + 3.4,
      fz - Math.cos(sweep) * 9.5
    );
    _cutLook.set(fx, fy + 1.0, fz);
  } else if (shot === 'SKYLINE_PAN') {
    const pan = beatElapsed * 0.22;
    _cutTarget.set(
      fx + Math.cos(pan) * 18,
      fy + 11.5,
      fz + Math.sin(pan) * 18
    );
    _cutLook.set(fx, fy + 2.2, fz);
  } else {
    // WATERFRONT_FINALE crane shot
    const angle = 0.5 + beatElapsed * 0.34;
    const radius = 6.2 + beatElapsed * 1.4;
    _cutTarget.set(
      fx + Math.sin(angle) * radius,
      fy + 2.2 + beatElapsed * 0.85,
      fz + Math.cos(angle) * radius
    );
    _cutLook.set(fx, fy + 1.2, fz);
  }

  camera.position.x = THREE.MathUtils.damp(camera.position.x, _cutTarget.x, 4.5, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, _cutTarget.y, 4.5, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, _cutTarget.z, 4.5, dt);
  camera.lookAt(_cutLook);
}
