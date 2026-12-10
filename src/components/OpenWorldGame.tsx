import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Car,
  Check,
  Fuel,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import {
  ARMOR_VEST_PRICE,
  BIKE_COLOR_SWATCHES,
  BIKES_CATALOG,
  BOX_CATALOG,
  CITY_HALF_SIZE,
  CITY_POIS,
  getCityDistrictLabel,
  OUTFIT_CATALOG,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROAD_LINES,
  SKYWAY_Y,
  SKYWAY_Z,
  WEAPON_MAP,
  WEAPONS_CATALOG,
  WHEEL_CATALOG,
} from '../data/worldData';
import { cityAudio } from '../three/audioEngine';
import {
  buildProtagonistRig,
  ProtagonistAnimState,
  setEquippedWeaponMesh,
  updateProtagonistAnimation,
} from '../three/characterRig';
import {
  applyDayNightAndWeather,
  buildIndianCityWorld,
  getCityGroundHeight,
} from '../three/cityBuilder';
import {
  attachRoomEnvironment,
  createConfiguredRenderer,
  detectSoftwareWebGL,
  disposeSceneResources,
  scheduleAfterDraw,
} from '../three/rendererUtils';
import {
  applyVehicleDamageVisuals,
  buildPedestrian,
  buildPlayerBikeRig,
  buildTrafficVehicle,
  PlayerBikeRig,
  TrafficVehicleKind,
} from '../three/vehicleModels';
import {
  alertNearbyPeds,
  CombatPedAgent,
  createCrimeAndCombatManager,
  mapTrafficKindToVehicleSpec,
  PedPersonality,
} from '../three/crimeAndCombat';
import {
  createStoryDirector,
  StoryDirector,
  updateStoryCutsceneCamera,
} from '../three/storyDirector';
import {
  ActiveMission,
  BikeSpec,
  CityPOI,
  DeliveryResult,
  PlayerProfile,
  StoryChapterSpec,
  StoryCutscene,
  StoryObjective,
  StoryResult,
  WeaponId,
  WeaponSpec,
  WeatherMode,
  WheelSpec,
} from '../types/game';
import { computeCityNavigation, NavPoint } from '../utils/navigation';
import { CityMapModal } from './CityMapModal';
import { CutsceneOverlay } from './CutsceneOverlay';
import {
  GameControlKey,
  GameplayHUD3D,
  StoryHudBanner,
} from './GameplayHUD3D';
import { WeaponShopModal } from './WeaponShopModal';

interface OpenWorldGameProps {
  profile: PlayerProfile;
  mission: ActiveMission | null; // null = FREE RIDE unless storyChapter provided
  storyChapter?: StoryChapterSpec | null;
  onFinishMission: (result: DeliveryResult) => void;
  onFinishStory?: (result: StoryResult) => void;
  onExitToMenu: () => void;
  onSpendFuelCoins: (amount: number) => boolean;
  onUpdateProfile: React.Dispatch<React.SetStateAction<PlayerProfile>>;
}

interface TrafficAgent {
  mesh: THREE.Group;
  axis: 'NS' | 'EW';
  roadCoord: number;
  laneOffset: number;
  posAlong: number;
  dir: 1 | -1;
  baseSpeed: number;
  curSpeed: number;
  halfLen: number;
  yOffset: number;
  kind: TrafficVehicleKind;
}

interface WorldVehicle {
  id: string;
  spec: BikeSpec;
  rig: PlayerBikeRig;
  x: number;
  y: number;
  z: number;
  heading: number;
  fuel: number;
  fuelMax: number;
  health: number;
  isPersonal: boolean;
  colorHex: string;
  wheelSpec: WheelSpec;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

type PendingGarageAction =
  | { type: 'REPAIR' }
  | { type: 'REPAINT'; colorHex: string }
  | { type: 'REBUILD_PERSONAL'; bikeId?: string; wheelId?: string };

// Pre-allocated scratch vectors (zero per-frame allocations)
const _camTarget = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _smokeWorld = new THREE.Vector3();

const WEATHER_CYCLE: WeatherMode[] = ['SUNNY', 'GOLDEN_HOUR', 'RAINY', 'NIGHT'];

const AMBIENT_SHOWCASE_SPAWNS: {
  id: string;
  bikeId: string;
  x: number;
  z: number;
  heading: number;
  colorHex?: string;
}[] = [
  { id: 'world_scooter', bikeId: 'bike_chetak', x: 8.5, z: -22, heading: 0 },
  { id: 'world_commuter', bikeId: 'bike_commuter', x: -8.5, z: -34, heading: Math.PI },
  { id: 'world_supercar', bikeId: 'car_super', x: 5.2, z: -56, heading: 0 },
  { id: 'world_sports', bikeId: 'car_sports', x: -5.2, z: 52, heading: Math.PI },
  { id: 'world_sedan', bikeId: 'car_sedan', x: 85.0, z: -45, heading: 0 },
  { id: 'world_suv', bikeId: 'car_suv', x: 85.0, z: 62, heading: Math.PI },
  {
    id: 'world_offroad',
    bikeId: 'car_offroad',
    x: -155.0,
    z: 100,
    heading: Math.PI / 2,
  },
  {
    id: 'world_interceptor',
    bikeId: 'bike_interceptor',
    x: -5.2,
    z: 198,
    heading: 0,
  },
  {
    id: 'world_cruiser',
    bikeId: 'bike_cruiser',
    x: -85.0,
    z: -52,
    heading: 0,
  },
  {
    id: 'world_police_station_1',
    bikeId: 'car_police',
    x: -50.0,
    z: -102,
    heading: Math.PI * 0.1,
  },
  {
    id: 'world_police_station_2',
    bikeId: 'car_police',
    x: -30.0,
    z: -102,
    heading: Math.PI * 0.1,
  },
  {
    id: 'world_police_hq1',
    bikeId: 'car_police',
    x: -14.0,
    z: -98,
    heading: Math.PI / 2,
  },
  {
    id: 'world_police_hq2',
    bikeId: 'car_police',
    x: 14.0,
    z: -98,
    heading: -Math.PI / 2,
  },
  {
    id: 'world_taxi_mall',
    bikeId: 'car_taxi',
    x: 72.0,
    z: 46,
    heading: 0,
  },
  {
    id: 'world_taxi_club',
    bikeId: 'car_taxi',
    x: -10.0,
    z: 48,
    heading: Math.PI,
  },
];

function isOnRoadLine(val: number): boolean {
  return ROAD_LINES.some((r) => Math.abs(r - val) < 1.5);
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const m of mats) {
        if (m.userData?.shared) continue;
        for (const val of Object.values(m)) {
          if (
            val &&
            typeof (val as THREE.Texture).dispose === 'function' &&
            !(val as THREE.Texture).userData?.shared
          ) {
            (val as THREE.Texture).dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

export const OpenWorldGame: React.FC<OpenWorldGameProps> = ({
  profile,
  mission,
  storyChapter = null,
  onFinishMission,
  onFinishStory,
  onExitToMenu,
  onSpendFuelCoins,
  onUpdateProfile,
}) => {
  const isFreeRide = mission === null && storyChapter === null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialWeather: WeatherMode = storyChapter
    ? storyChapter.weather
    : mission
    ? mission.weather
    : profile.weatherPref === 'AUTO'
    ? 'SUNNY'
    : profile.weatherPref;

  const [weather, setWeather] = useState<WeatherMode>(initialWeather);
  const [isPaused, setIsPaused] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [cutsceneUi, setCutsceneUi] = useState<{
    cutscene: StoryCutscene;
    beatIdx: number;
  } | null>(
    storyChapter ? { cutscene: storyChapter.introCutscene, beatIdx: 0 } : null
  );
  const [garageModal, setGarageModal] = useState<{
    garageName: string;
    vehicleName: string;
    vehicleCategory: string;
    healthPct: number;
    fuelPct: number;
    isPersonal: boolean;
  } | null>(null);
  const [weaponShopModal, setWeaponShopModal] = useState<{
    shopName: string;
  } | null>(null);
  const [freeRideTarget, setFreeRideTarget] = useState<CityPOI | null>(
    isFreeRide ? CITY_POIS[0] : null
  );
  const [isWorldLoading, setIsWorldLoading] = useState(true);

  const activeInitBike =
    BIKES_CATALOG.find((b) => b.id === profile.activeBikeId) ?? BIKES_CATALOG[0];
  const initAmmo = profile.weaponAmmo[profile.equippedWeaponId] ?? {
    mag: 0,
    reserve: 0,
  };

  // Throttled HUD state updated from game loop
  const [hudState, setHudState] = useState({
    stopIndex: 0,
    pickedUp: false,
    timeRemaining: storyChapter?.timeLimitSec ?? mission?.timeLimitSec ?? 0,
    speedKmh: 0,
    fuelPct: 100,
    vehicleHealthPct: 100,
    playerHealthPct: 100,
    staminaPct: 100,
    isReloading: false,
    magAmmo: initAmmo.mag,
    reserveAmmo: initAmmo.reserve,
    isPoliceVehicle: activeInitBike.style === 'police_cruiser',
    policeSirenOn: false,
    wantedStars: 0,
    wantedEvadeSec: 0,
    bustedProgress: 0,
    bustedOrWasted: null as {
      kind: 'BUSTED' | 'WASTED';
      finePaid: number;
      respawnSpot: string;
    } | null,
    isOnFoot: false,
    vehicleName: activeInitBike.name,
    vehicleCategory: activeInitBike.category,
    canEnterPrompt: null as string | null,
    earningsSoFar: 0,
    customerRating: 5.0,
    districtLabel: storyChapter?.districtName ?? 'Downtown Skyscrapers',
    clockLabel: '11:30',
    navInstruction: 'Follow GPS route',
    distanceMeters: 0,
    storyBanner: (storyChapter && storyChapter.objectives[0]
      ? {
          chapterNumber: storyChapter.chapterNumber,
          chapterTitle: storyChapter.title,
          objectiveIndex: 0,
          totalObjectives: storyChapter.objectives.length,
          objectiveLabel: storyChapter.objectives[0].label,
          objectiveHint: storyChapter.objectives[0].hint,
          heatCount: 0,
        }
      : null) as StoryHudBanner | null,
    interactPrompt: null as {
      label: string;
      kind: 'PICKUP' | 'DROPOFF' | 'FUEL' | 'GARAGE' | 'WEAPON_SHOP';
    } | null,
    toastMessage: (storyChapter
      ? storyChapter.objectives[0]?.hint ?? null
      : isFreeRide
      ? 'Free Ride ready! 1–6: Weapons · F: Steal/Exit · E: Shops/Garages.'
      : `Head to ${mission!.stops[0].pickup.name} to collect tiffin!`) as
      | string
      | null,
  });

  // Refs shared with the imperative 3D simulation loop
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const pausedRef = useRef(false);
  const weatherRef = useRef<WeatherMode>(weather);
  const weatherPresetSeqRef = useRef(0);
  const freeRideTargetRef = useRef<CityPOI | null>(freeRideTarget);
  const onFinishMissionRef = useRef(onFinishMission);
  const onFinishStoryRef = useRef(onFinishStory);
  const onSpendFuelCoinsRef = useRef(onSpendFuelCoins);
  const onUpdateProfileRef = useRef(onUpdateProfile);
  onFinishMissionRef.current = onFinishMission;
  onFinishStoryRef.current = onFinishStory;
  onSpendFuelCoinsRef.current = onSpendFuelCoins;
  onUpdateProfileRef.current = onUpdateProfile;

  const interactTriggerRef = useRef(false);
  const enterExitTriggerRef = useRef(false);
  const hornTriggerRef = useRef(false);
  const toggleSirenTriggerRef = useRef(false);
  const meleeTriggerRef = useRef<'PUNCH' | 'KICK' | null>(null);
  const reloadTriggerRef = useRef(false);
  const selectWeaponTriggerRef = useRef<WeaponId | null>(null);
  const cycleWeaponTriggerRef = useRef(false);
  const dismissBustWasteTriggerRef = useRef(false);
  const instantRestartTriggerRef = useRef(false);
  const cutsceneControlRef = useRef<'NEXT' | 'SKIP' | null>(null);
  const pendingGarageActionRef = useRef<PendingGarageAction | null>(null);

  const inputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    horn: false,
    sprint: false,
    jump: false,
  });

  const mapSnapRef = useRef<{
    x: number;
    z: number;
    heading: number;
    targetPoiId: string | null;
    waypoints: NavPoint[];
  }>({
    x: 0,
    z: 0,
    heading: 0,
    targetPoiId: null,
    waypoints: [],
  });

  useEffect(() => {
    pausedRef.current =
      isPaused || mapOpen || garageModal !== null || weaponShopModal !== null;
  }, [isPaused, mapOpen, garageModal, weaponShopModal]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    freeRideTargetRef.current = freeRideTarget;
  }, [freeRideTarget]);

  useEffect(() => {
    cityAudio.setEnabled(profile.soundEnabled);
  }, [profile.soundEnabled]);

  const handleCycleWeather = useCallback(() => {
    weatherPresetSeqRef.current += 1;
    setWeather((prev) => {
      const idx = WEATHER_CYCLE.indexOf(prev);
      return WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    });
  }, []);

  const handleControlInput = useCallback(
    (control: GameControlKey, pressed: boolean) => {
      inputRef.current[control] = pressed;
      if (control === 'horn' && pressed) {
        hornTriggerRef.current = true;
      }
    },
    []
  );

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') inputRef.current.up = true;
      if (k === 's' || e.key === 'ArrowDown') inputRef.current.down = true;
      if (k === 'a' || e.key === 'ArrowLeft') inputRef.current.left = true;
      if (k === 'd' || e.key === 'ArrowRight') inputRef.current.right = true;
      if (e.key === 'Shift') inputRef.current.sprint = true;
      if (e.code === 'Space') {
        e.preventDefault();
        inputRef.current.brake = true;
        inputRef.current.jump = true;
      }
      if (k === 'f' && !e.repeat) {
        enterExitTriggerRef.current = true;
      }
      if ((k === 'j' || k === 'q') && !e.repeat) {
        meleeTriggerRef.current = 'PUNCH';
      }
      if (k === 'k' && !e.repeat) {
        meleeTriggerRef.current = 'KICK';
      }
      if (k === 'r' && !e.repeat) {
        reloadTriggerRef.current = true;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        if (!e.repeat) cycleWeaponTriggerRef.current = true;
      }
      if (k >= '1' && k <= '6' && !e.repeat) {
        const w = WEAPONS_CATALOG[Number(k) - 1];
        if (w) selectWeaponTriggerRef.current = w.id;
      }
      if (k === 'e' && !e.repeat) {
        interactTriggerRef.current = true;
      }
      if (k === 'h' && !e.repeat) {
        hornTriggerRef.current = true;
        toggleSirenTriggerRef.current = true;
      }
      if (k === 'm' && !e.repeat) {
        setMapOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && !e.repeat) {
        if (weaponShopModal) {
          setWeaponShopModal(null);
        } else if (garageModal) {
          setGarageModal(null);
        } else if (mapOpen) {
          setMapOpen(false);
        } else {
          setIsPaused((prev) => !prev);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') inputRef.current.up = false;
      if (k === 's' || e.key === 'ArrowDown') inputRef.current.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') inputRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') inputRef.current.right = false;
      if (e.key === 'Shift') inputRef.current.sprint = false;
      if (e.code === 'Space') {
        inputRef.current.brake = false;
        inputRef.current.jump = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mapOpen, garageModal, weaponShopModal]);

  // Main Three.js Open-World Simulation Effect
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    setIsWorldLoading(true);

    const pInit = profileRef.current;
    const activeBike =
      BIKES_CATALOG.find((b) => b.id === pInit.activeBikeId) ?? BIKES_CATALOG[0];
    const activeBox =
      BOX_CATALOG.find((b) => b.id === pInit.activeBoxId) ?? BOX_CATALOG[0];
    const activeOutfit =
      OUTFIT_CATALOG.find((o) => o.id === pInit.activeOutfitId) ??
      OUTFIT_CATALOG[0];
    const activeWheel =
      WHEEL_CATALOG.find((w) => w.id === pInit.activeWheelId) ??
      WHEEL_CATALOG[0];

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createConfiguredRenderer(container, isSoftwareGl);
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const envTex = attachRoomEnvironment(renderer, scene);
    const camera = new THREE.PerspectiveCamera(
      56,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      360
    );

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const world = buildIndianCityWorld(scene, maxAniso, isSoftwareGl);
    const initialHour = storyChapter
      ? storyChapter.timeOfDayHour
      : weatherRef.current === 'NIGHT'
      ? 22.0
      : weatherRef.current === 'GOLDEN_HOUR'
      ? 17.7
      : weatherRef.current === 'RAINY'
      ? 15.0
      : 11.5;
    let timeOfDayHours = initialHour;
    let appliedPresetSeq = weatherPresetSeqRef.current;
    applyDayNightAndWeather(
      scene,
      world,
      timeOfDayHours,
      weatherRef.current === 'RAINY',
      0
    );

    // Determine Safe Spawn Point on Avenue facing toward first target
    let spawnX = 0;
    let spawnZ = -26;
    let spawnHeading = 0;
    if (storyChapter) {
      spawnX = storyChapter.spawnX;
      spawnZ = storyChapter.spawnZ;
      spawnHeading = storyChapter.spawnHeading;
    } else if (mission && mission.stops.length > 0) {
      const p0 = mission.stops[0].pickup;
      if (isOnRoadLine(p0.roadX)) {
        spawnX = p0.roadX + 2.5;
        spawnZ = p0.roadZ > 0 ? p0.roadZ - 32 : p0.roadZ + 32;
        spawnHeading = p0.roadZ > spawnZ ? 0 : Math.PI;
      } else {
        spawnZ = p0.roadZ + 2.5;
        spawnX = p0.roadX > 0 ? p0.roadX - 32 : p0.roadX + 32;
        spawnHeading = p0.roadX > spawnX ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    const storyDirector: StoryDirector | null = storyChapter
      ? createStoryDirector(scene, storyChapter)
      : null;
    const crimeManager = createCrimeAndCombatManager(scene);

    // Build World Vehicles Pool (Player's Personal Vehicle + Enterable Category Vehicles)
    const worldVehicles: WorldVehicle[] = [];
    const personalFuelMax = activeBike.fuelCapacity + pInit.upgrades.fuel * 20;
    const personalRig = buildPlayerBikeRig({
      style: activeBike.style,
      bodyColorHex: pInit.activeBikeColor,
      boxSpec: activeBox,
      outfitSpec: activeOutfit,
      wheelSpec: activeWheel,
      characterAppearance: pInit.character,
      maxAnisotropy: maxAniso,
      enableSpotlight: !isSoftwareGl,
    });
    personalRig.root.position.set(spawnX, 0, spawnZ);
    personalRig.root.rotation.y = spawnHeading;
    scene.add(personalRig.root);

    const personalVehicle: WorldVehicle = {
      id: 'personal_vehicle',
      spec: activeBike,
      rig: personalRig,
      x: spawnX,
      y: 0,
      z: spawnZ,
      heading: spawnHeading,
      fuel: personalFuelMax,
      fuelMax: personalFuelMax,
      health: 100,
      isPersonal: true,
      colorHex: pInit.activeBikeColor,
      wheelSpec: activeWheel,
    };
    worldVehicles.push(personalVehicle);

    // Spawn parked showcase vehicles across all categories & city landmarks
    const allShowcaseSpawns: Array<{
      id: string;
      bikeId: string;
      x: number;
      y: number;
      z: number;
      heading: number;
      colorHex?: string;
    }> = [
      ...AMBIENT_SHOWCASE_SPAWNS.map((a) => ({ ...a, y: 0 })),
      ...world.parkedVehicleSpawns.map((p, idx) => ({
        ...p,
        id: `city_parked_${idx}`,
      })),
    ];

    for (const amb of allShowcaseSpawns) {
      if (Math.hypot(amb.x - spawnX, amb.z - spawnZ) < 10 && Math.abs(amb.y) < 1) {
        continue;
      }
      const spec = BIKES_CATALOG.find((b) => b.id === amb.bikeId);
      if (!spec) continue;
      const ambColor = amb.colorHex ?? spec.defaultColor;
      const ambWheel =
        spec.style === 'offroad'
          ? WHEEL_CATALOG[4]
          : spec.style === 'supercar'
          ? WHEEL_CATALOG[3]
          : spec.style === 'luxury_sedan'
          ? WHEEL_CATALOG[1]
          : WHEEL_CATALOG[0];
      const ambRig = buildPlayerBikeRig({
        style: spec.style,
        bodyColorHex: ambColor,
        boxSpec: activeBox,
        outfitSpec: activeOutfit,
        wheelSpec: ambWheel,
        skipDriver: true,
        maxAnisotropy: maxAniso,
        enableSpotlight: false,
      });
      ambRig.headlightCone.intensity = 0;
      ambRig.root.position.set(amb.x, amb.y, amb.z);
      ambRig.root.rotation.y = amb.heading;
      scene.add(ambRig.root);

      worldVehicles.push({
        id: amb.id,
        spec,
        rig: ambRig,
        x: amb.x,
        y: amb.y,
        z: amb.z,
        heading: amb.heading,
        fuel: spec.fuelCapacity,
        fuelMax: spec.fuelCapacity,
        health: 100,
        isPersonal: false,
        colorHex: ambColor,
        wheelSpec: ambWheel,
      });
    }

    let currentVehicle: WorldVehicle = personalVehicle;

    // Standalone On-Foot Customizable Gangster Protagonist Rig
    const onFootRig = buildProtagonistRig(pInit.character);
    setEquippedWeaponMesh(onFootRig, pInit.equippedWeaponId);
    onFootRig.root.visible = false;
    onFootRig.root.position.set(spawnX, 0, spawnZ);
    scene.add(onFootRig.root);

    // Pre-allocated Engine Smoke Particle Pool (for vehicle damage < 50%)
    const smokePool: SmokeParticle[] = [];
    const smokeGeo = new THREE.SphereGeometry(0.28, 7, 6);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x334155,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      smokePool.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.85,
        vx: 0,
        vy: 1.6,
        vz: 0,
      });
    }
    let smokeEmitTimer = 0;
    let smokeCursor = 0;

    // Initialize camera behind player
    camera.position.set(
      spawnX - Math.sin(spawnHeading) * 6.5,
      3.4,
      spawnZ - Math.cos(spawnHeading) * 6.5
    );
    camera.lookAt(spawnX, 1.2, spawnZ);

    // 3D GPS Route Line + Target Vertical Beacon
    const MAX_NAV_PTS = 12;
    const navLinePos = new Float32Array(MAX_NAV_PTS * 3);
    const navGeo = new THREE.BufferGeometry();
    navGeo.setAttribute('position', new THREE.BufferAttribute(navLinePos, 3));
    navGeo.setDrawRange(0, 0);
    const navLine = new THREE.Line(
      navGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    scene.add(navLine);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.6, 14, 16, 1, true),
      beaconMat
    );
    beaconMesh.visible = false;
    scene.add(beaconMesh);

    // Spawn Realistic AI Traffic Agents (Ground Network + Elevated Skyway)
    const trafficAgents: TrafficAgent[] = [];
    const kinds: TrafficVehicleKind[] = [
      'auto',
      'car',
      'taxi',
      'sports',
      'suv',
      'sedan',
      'police',
      'taxi',
      'bike',
      'bus',
      'ambulance',
      'offroad',
      'supercar',
      'truck',
      'bicycle',
    ];
    for (let i = 0; i < 22; i++) {
      const kind = kinds[i % kinds.length];
      const isSkywayCar = i >= 20;
      const axis: 'NS' | 'EW' = isSkywayCar ? 'EW' : i % 2 === 0 ? 'NS' : 'EW';
      const roadCoord = isSkywayCar
        ? SKYWAY_Z
        : ROAD_LINES[(i * 3) % ROAD_LINES.length];
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const laneOffset =
        axis === 'NS' ? dir * 3.1 : -dir * (isSkywayCar ? 2.5 : 3.1);
      const posAlong = isSkywayCar
        ? -165 + (i - 20) * 140
        : -245 + ((i * 61) % 490);
      const mesh = buildTrafficVehicle(isSkywayCar ? 'supercar' : kind);
      const baseSpeed =
        kind === 'bicycle'
          ? 5.5
          : kind === 'bus' || kind === 'truck'
          ? 9.2
          : kind === 'auto'
          ? 11.0
          : kind === 'sports' ||
            kind === 'supercar' ||
            kind === 'police' ||
            isSkywayCar
          ? 16.0
          : 13.5;
      const halfLen =
        kind === 'bus' || kind === 'truck' || kind === 'ambulance'
          ? 3.3
          : kind === 'car' ||
            kind === 'taxi' ||
            kind === 'sports' ||
            kind === 'police' ||
            kind === 'suv' ||
            kind === 'sedan' ||
            kind === 'offroad' ||
            kind === 'supercar'
          ? 2.15
          : 1.25;
      const yOffset = isSkywayCar ? SKYWAY_Y : 0;

      if (axis === 'NS') {
        mesh.position.set(roadCoord + laneOffset, yOffset, posAlong);
        mesh.rotation.y = dir === 1 ? 0 : Math.PI;
      } else {
        mesh.position.set(posAlong, yOffset, roadCoord + laneOffset);
        mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
      scene.add(mesh);
      trafficAgents.push({
        mesh,
        axis,
        roadCoord,
        laneOffset,
        posAlong,
        dir,
        baseSpeed,
        curSpeed: baseSpeed,
        halfLen,
        yOffset,
        kind: isSkywayCar ? 'supercar' : kind,
      });
    }

    // Spawn Walking Sidewalk Pedestrians across mainland districts with distinct personalities
    const personalities: PedPersonality[] = [
      'TIMID',
      'SNITCH',
      'TOUGH',
      'DEFENDER',
    ];
    const pedAgents: CombatPedAgent[] = [];
    for (let i = 0; i < 24; i++) {
      const rig = buildPedestrian();
      let bx = Math.floor(i / 8) % 5;
      let bz = i % 6;
      let cx = (ROAD_LINES[bx] + ROAD_LINES[bx + 1]) * 0.5;
      let cz = (ROAD_LINES[bz] + ROAD_LINES[bz + 1]) * 0.5;
      if (cx === 40 && cz === -40) {
        bx = 1;
        cx = (ROAD_LINES[bx] + ROAD_LINES[bx + 1]) * 0.5;
      }
      const axis: 'NS' | 'EW' = i % 2 === 0 ? 'NS' : 'EW';
      const side = i % 3 === 0 ? -1 : 1;
      const x = axis === 'NS' ? cx + side * 31.1 : cx;
      const z = axis === 'EW' ? cz + side * 31.1 : cz;
      rig.root.position.set(x, 0.24, z);
      scene.add(rig.root);
      const pers = personalities[i % personalities.length];
      pedAgents.push({
        rig,
        x,
        y: 0.24,
        z,
        axis,
        dir: i % 2 === 0 ? 1 : -1,
        minBound: (axis === 'NS' ? cz : cx) - 28,
        maxBound: (axis === 'NS' ? cz : cx) + 28,
        speed: 1.25 + (i % 4) * 0.2,
        phase: i * 0.9,
        hp: pers === 'TOUGH' || pers === 'DEFENDER' ? 75 : 55,
        maxHp: pers === 'TOUGH' || pers === 'DEFENDER' ? 75 : 55,
        state: 'WALK',
        isTough: pers === 'TOUGH' || pers === 'DEFENDER',
        personality: pers,
        hitTimer: 0,
        koTimer: 0,
        attackCooldown: 0,
        heading: 0,
      });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    cityAudio.setEnabled(pInit.soundEnabled);
    cityAudio.startContinuous(weatherRef.current === 'RAINY');

    // Simulation State
    let px = spawnX;
    let py = 0;
    let pz = spawnZ;
    let heading = spawnHeading;
    let speed = 0; // m/s
    let isOnFoot = false;
    let footVy = 0;
    let isGrounded = true;
    let interactAnimTimer = 0;
    let leanAngle = 0;
    let forkAngle = 0;
    let suspOffset = 0;
    let pitchAngle = 0;
    let distanceMeters = 0;
    let collisionsCount = 0;
    let collisionCooldown = 0;
    let perfectParkCount = 0;
    let signalTimer = 0;
    let hudTimer = 0;
    let finishTriggered = false;
    let playerHp = 100;
    let playerStamina = 100;
    let playerMeleeTimer = 0;
    let playerMeleeKind: ProtagonistAnimState = 'PUNCH_L';
    let punchAlt = false;
    let fireCooldown = 0;
    let reloadTimer = 0;
    let lastShownWeaponId: WeaponId = pInit.equippedWeaponId;
    let playerPoliceSirenOn = false;
    let bustProtectionTimer = 0;
    let playerHitTimer = 0;
    let cameraShakeTimer = 0;
    let wantedStarsLive = 0;
    let wantedEvadeLive = 0;
    let bustedProgLive = 0;
    let bustedOrWastedState: {
      kind: 'BUSTED' | 'WASTED';
      finePaid: number;
      respawnSpot: string;
    } | null = null;

    const stops = mission ? mission.stops.map((s) => ({ ...s })) : [];
    let currentStopIdx = 0;
    let storyObjIdx = 0;
    let cutsceneState: {
      cutscene: StoryCutscene;
      phase: 'INTRO' | 'OUTRO';
      beatIdx: number;
      beatTimer: number;
    } | null = storyChapter
      ? {
          cutscene: storyChapter.introCutscene,
          phase: 'INTRO',
          beatIdx: 0,
          beatTimer: 0,
        }
      : null;

    if (storyChapter && storyDirector) {
      setCutsceneUi({ cutscene: storyChapter.introCutscene, beatIdx: 0 });
      storyDirector.syncObjective(storyChapter.objectives[0] ?? null, spawnX, spawnZ);
    } else {
      setCutsceneUi(null);
    }

    let timeRemaining =
      storyChapter?.timeLimitSec ?? mission?.timeLimitSec ?? 0;
    let timeElapsed = 0;
    let earningsSoFar = 0;
    let toastMsg: string | null = storyChapter
      ? storyChapter.objectives[0]?.hint ?? null
      : isFreeRide
      ? 'Free Ride! Press F to exit, explore on foot, or hop into any car/bike.'
      : `Head to ${stops[0].pickup.name} to collect tiffin!`;
    let toastTimer = 4.5;

    const showToast = (msg: string, sec = 3.5) => {
      toastMsg = msg;
      toastTimer = sec;
    };

    const clearHeldInputs = () => {
      inputRef.current.up = false;
      inputRef.current.down = false;
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.brake = false;
      inputRef.current.horn = false;
      inputRef.current.sprint = false;
      inputRef.current.jump = false;
    };

    const triggerBustedOrWasted = (
      kind: 'BUSTED' | 'WASTED',
      finePaid: number,
      respawnSpot: string
    ) => {
      if (bustedOrWastedState !== null) return;
      clearHeldInputs();
      speed = 0;
      cutsceneState = null;
      setCutsceneUi(null);
      setIsPaused(false);
      setMapOpen(false);
      setGarageModal(null);
      setWeaponShopModal(null);
      pausedRef.current = false;

      const nextState = { kind, finePaid, respawnSpot };
      bustedOrWastedState = nextState;
      cityAudio.playBusted();
      cityAudio.updateEngineRpm(0, false);
      cityAudio.setPoliceSiren(false, clock.getElapsedTime());

      setHudState((prev) => ({
        ...prev,
        speedKmh: 0,
        playerHealthPct: kind === 'WASTED' ? 0 : playerHp,
        vehicleHealthPct: currentVehicle.health,
        wantedStars: wantedStarsLive,
        bustedProgress: kind === 'BUSTED' ? 1 : bustedProgLive,
        bustedOrWasted: nextState,
      }));
    };

    const resolveBuildingCollisions = (
      cx: number,
      cz: number,
      radius: number,
      mode: string
    ): { x: number; z: number; hit: boolean } => {
      let rx = cx;
      let rz = cz;
      let hit = false;
      for (let i = 0; i < world.colliders.length; i++) {
        const c = world.colliders[i];
        const layer = c.layer ?? 'GROUND';
        if (layer !== 'ALL' && layer !== mode) continue;

        const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
          hit = true;
        }
      }
      return { x: rx, z: rz, hit };
    };

    const rebuildPersonalVehicleInWorld = (
      nextBikeId?: string,
      nextWheelId?: string,
      nextColorHex?: string
    ) => {
      const prof = profileRef.current;
      const spec =
        BIKES_CATALOG.find((b) => b.id === (nextBikeId ?? prof.activeBikeId)) ??
        personalVehicle.spec;
      const wheelSpec =
        WHEEL_CATALOG.find(
          (w) => w.id === (nextWheelId ?? prof.activeWheelId)
        ) ?? personalVehicle.wheelSpec;
      const boxSpec =
        BOX_CATALOG.find((b) => b.id === prof.activeBoxId) ?? activeBox;
      const outfitSpec =
        OUTFIT_CATALOG.find((o) => o.id === prof.activeOutfitId) ?? activeOutfit;
      const colorHex = nextColorHex ?? prof.activeBikeColor;

      const oldRig = personalVehicle.rig;
      const wasActive = currentVehicle === personalVehicle && !isOnFoot;
      const prevCarried = oldRig.tiffinPackage.visible;

      const vx = wasActive ? px : personalVehicle.x;
      const vy = wasActive ? py : personalVehicle.y;
      const vz = wasActive ? pz : personalVehicle.z;
      const vHeading = wasActive ? heading : personalVehicle.heading;

      scene.remove(oldRig.root);
      disposeObjectTree(oldRig.root);

      const newRig = buildPlayerBikeRig({
        style: spec.style,
        bodyColorHex: colorHex,
        boxSpec,
        outfitSpec,
        wheelSpec,
        characterAppearance: prof.character,
        maxAnisotropy: maxAniso,
        enableSpotlight: !isSoftwareGl,
      });
      newRig.root.position.set(vx, vy, vz);
      newRig.root.rotation.y = vHeading;
      newRig.tiffinPackage.visible = prevCarried;
      if (newRig.driverRig) {
        newRig.driverRig.root.visible = wasActive;
      }
      scene.add(newRig.root);

      const newFuelMax = spec.fuelCapacity + prof.upgrades.fuel * 20;
      personalVehicle.spec = spec;
      personalVehicle.rig = newRig;
      personalVehicle.wheelSpec = wheelSpec;
      personalVehicle.colorHex = colorHex;
      personalVehicle.fuelMax = newFuelMax;
      personalVehicle.fuel = newFuelMax;
      personalVehicle.health = 100;
      personalVehicle.x = vx;
      personalVehicle.y = vy;
      personalVehicle.z = vz;
      personalVehicle.heading = vHeading;
      applyVehicleDamageVisuals(newRig, 100);

      if (currentVehicle !== personalVehicle) {
        // Put player straight into their newly customized personal ride at bay!
        if (currentVehicle.rig.driverRig) {
          currentVehicle.rig.driverRig.root.visible = false;
        }
        currentVehicle = personalVehicle;
        isOnFoot = false;
        onFootRig.root.visible = false;
        if (newRig.driverRig) newRig.driverRig.root.visible = true;
        newRig.root.position.set(px, py, pz);
        newRig.root.rotation.y = heading;
        personalVehicle.x = px;
        personalVehicle.y = py;
        personalVehicle.z = pz;
        personalVehicle.heading = heading;
      }
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let firstFrameRendered = false;

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const drawMinimap = (
      targetPoi: CityPOI | null,
      waypoints: NavPoint[]
    ) => {
      const cvs = minimapCanvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;

      const w = cvs.width;
      const h = cvs.height;
      const half = w * 0.5;
      const scale = w / 180;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(0, 0, w, h);

      const rx1 = half + (RIVER_CENTER_X - RIVER_HALF_WIDTH - px) * scale;
      const rw = RIVER_HALF_WIDTH * 2 * scale;
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(rx1, 0, rw, h);

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8 * scale;
      for (const rl of ROAD_LINES) {
        const sx = half + (rl - px) * scale;
        const sz = half + (rl - pz) * scale;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, sz);
        ctx.lineTo(w, sz);
        ctx.stroke();
      }

      if (waypoints.length >= 2) {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        waypoints.forEach((pt, idx) => {
          const mx = half + (pt.x - px) * scale;
          const mz = half + (pt.z - pz) * scale;
          if (idx === 0) ctx.moveTo(mx, mz);
          else ctx.lineTo(mx, mz);
        });
        ctx.stroke();
      }

      // Draw nearby Garage, Fuel & Weapon Shop icons on minimap
      for (const poi of CITY_POIS) {
        if (
          poi.type !== 'GARAGE' &&
          poi.type !== 'FUEL' &&
          poi.type !== 'WEAPON_SHOP'
        )
          continue;
        const mx = half + (poi.x - px) * scale;
        const mz = half + (poi.z - pz) * scale;
        if (mx < 4 || mx > w - 4 || mz < 4 || mz > h - 4) continue;
        ctx.fillStyle =
          poi.type === 'GARAGE'
            ? '#A855F7'
            : poi.type === 'WEAPON_SHOP'
            ? '#F43F5E'
            : '#38BDF8';
        ctx.fillRect(mx - 2.5, mz - 2.5, 5, 5);
      }

      // Traffic dots
      ctx.fillStyle = '#94A3B8';
      for (const ag of trafficAgents) {
        const mx = half + (ag.mesh.position.x - px) * scale;
        const mz = half + (ag.mesh.position.z - pz) * scale;
        if (mx >= -5 && mx <= w + 5 && mz >= -5 && mz <= h + 5) {
          ctx.fillRect(mx - 1.5, mz - 1.5, 3, 3);
        }
      }

      // Active Police Roadblocks on Minimap
      ctx.fillStyle = '#F97316';
      for (const rb of crimeManager.roadblocks) {
        if (!rb.active) continue;
        const mx = Math.max(4, Math.min(w - 4, half + (rb.x - px) * scale));
        const mz = Math.max(4, Math.min(h - 4, half + (rb.z - pz) * scale));
        ctx.fillRect(mx - 4, mz - 2, 8, 4);
      }

      // Wanted Police Cruisers & Officers + Street Fighters/Snitches + Cash Drops
      for (const c of crimeManager.cruisers) {
        if (!c.active) continue;
        const mx = Math.max(4, Math.min(w - 4, half + (c.x - px) * scale));
        const mz = Math.max(4, Math.min(h - 4, half + (c.z - pz) * scale));
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(mx, mz, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = '#60A5FA';
      for (const o of crimeManager.officers) {
        if (!o.active || o.koTimer > 0) continue;
        const mx = Math.max(4, Math.min(w - 4, half + (o.x - px) * scale));
        const mz = Math.max(4, Math.min(h - 4, half + (o.z - pz) * scale));
        ctx.fillRect(mx - 2.2, mz - 2.2, 4.4, 4.4);
      }
      for (const p of pedAgents) {
        if (p.state !== 'FIGHT' && p.state !== 'CALL_POLICE') continue;
        const mx = half + (p.x - px) * scale;
        const mz = half + (p.z - pz) * scale;
        if (mx >= 3 && mx <= w - 3 && mz >= 3 && mz <= h - 3) {
          ctx.fillStyle = p.state === 'CALL_POLICE' ? '#FACC15' : '#F97316';
          ctx.beginPath();
          ctx.arc(mx, mz, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#10B981';
      for (const cash of crimeManager.cashPickups) {
        if (!cash.active) continue;
        const mx = half + (cash.x - px) * scale;
        const mz = half + (cash.z - pz) * scale;
        if (mx >= 3 && mx <= w - 3 && mz >= 3 && mz <= h - 3) {
          ctx.fillRect(mx - 2, mz - 2, 4, 4);
        }
      }

      // Story Rival / Police Pursuit Units on Minimap
      if (storyDirector) {
        for (const su of storyDirector.units) {
          if (su.disabled) continue;
          const mx = Math.max(4, Math.min(w - 4, half + (su.x - px) * scale));
          const mz = Math.max(4, Math.min(h - 4, half + (su.z - pz) * scale));
          ctx.fillStyle = su.role === 'POLICE' ? '#3B82F6' : '#F43F5E';
          ctx.beginPath();
          ctx.arc(mx, mz, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (targetPoi) {
        const tx = half + (targetPoi.x - px) * scale;
        const tz = half + (targetPoi.z - pz) * scale;
        const clampedX = Math.max(8, Math.min(w - 8, tx));
        const clampedZ = Math.max(8, Math.min(h - 8, tz));
        ctx.fillStyle =
          targetPoi.type === 'PICKUP'
            ? '#F59E0B'
            : targetPoi.type === 'DROPOFF'
            ? '#10B981'
            : targetPoi.type === 'GARAGE'
            ? '#A855F7'
            : targetPoi.type === 'WEAPON_SHOP'
            ? '#F43F5E'
            : '#38BDF8';
        ctx.beginPath();
        ctx.arc(clampedX, clampedZ, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-heading);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-5, -5);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.getElapsedTime();

      // Instant in-place game restart (zero WebGL scene teardown lag)
      if (instantRestartTriggerRef.current) {
        instantRestartTriggerRef.current = false;
        clearHeldInputs();
        bustedOrWastedState = null;
        finishTriggered = false;
        pausedRef.current = false;
        bustProtectionTimer = 2.5;
        playerHp = 100;
        playerStamina = 100;
        playerHitTimer = 0;
        playerMeleeTimer = 0;
        cameraShakeTimer = 0;
        reloadTimer = 0;
        fireCooldown = 0;
        playerPoliceSirenOn = false;
        crimeManager.clearWantedHeat();
        wantedStarsLive = 0;
        wantedEvadeLive = 0;
        bustedProgLive = 0;

        for (const v of worldVehicles) {
          v.rig.tiffinPackage.visible = false;
          if (v !== personalVehicle && v.rig.driverRig) {
            v.rig.driverRig.root.visible = false;
          }
        }

        currentVehicle = personalVehicle;
        personalVehicle.x = spawnX;
        personalVehicle.y = 0;
        personalVehicle.z = spawnZ;
        personalVehicle.heading = spawnHeading;
        personalVehicle.health = 100;
        personalVehicle.fuel = personalVehicle.fuelMax;
        applyVehicleDamageVisuals(personalVehicle.rig, 100);
        personalVehicle.rig.root.position.set(spawnX, 0, spawnZ);
        personalVehicle.rig.root.rotation.y = spawnHeading;
        personalVehicle.rig.leanGroup.rotation.set(0, 0, 0);
        if (personalVehicle.rig.driverRig) {
          personalVehicle.rig.driverRig.root.visible = true;
        }

        isOnFoot = false;
        onFootRig.root.visible = false;
        px = spawnX;
        py = 0;
        pz = spawnZ;
        heading = spawnHeading;
        speed = 0;
        footVy = 0;
        isGrounded = true;
        leanAngle = 0;
        forkAngle = 0;
        suspOffset = 0;
        pitchAngle = 0;
        distanceMeters = 0;
        collisionsCount = 0;
        collisionCooldown = 0;
        perfectParkCount = 0;
        earningsSoFar = 0;
        timeElapsed = 0;
        timeRemaining = storyChapter?.timeLimitSec ?? mission?.timeLimitSec ?? 0;
        currentStopIdx = 0;
        for (const s of stops) {
          s.pickedUp = false;
          s.delivered = false;
        }
        storyObjIdx = 0;
        if (storyChapter && storyDirector) {
          cutsceneState = {
            cutscene: storyChapter.introCutscene,
            phase: 'INTRO',
            beatIdx: 0,
            beatTimer: 0,
          };
          setCutsceneUi({ cutscene: storyChapter.introCutscene, beatIdx: 0 });
          storyDirector.syncObjective(storyChapter.objectives[0] ?? null, spawnX, spawnZ);
        } else {
          cutsceneState = null;
          setCutsceneUi(null);
        }

        camera.position.set(
          spawnX - Math.sin(spawnHeading) * 6.5,
          3.4,
          spawnZ - Math.cos(spawnHeading) * 6.5
        );
        camera.lookAt(spawnX, 1.2, spawnZ);
        showToast('Game restarted — fresh ride ready!', 2.6);

        const activeAmmoRestart =
          profileRef.current.weaponAmmo[profileRef.current.equippedWeaponId] ?? {
            mag: 0,
            reserve: 0,
          };
        setHudState((prev) => ({
          ...prev,
          stopIndex: 0,
          pickedUp: false,
          timeRemaining,
          speedKmh: 0,
          fuelPct: 100,
          vehicleHealthPct: 100,
          playerHealthPct: 100,
          staminaPct: 100,
          isReloading: false,
          magAmmo: activeAmmoRestart.mag,
          reserveAmmo: activeAmmoRestart.reserve,
          isPoliceVehicle: Boolean(personalVehicle.rig.isPoliceCruiser),
          policeSirenOn: false,
          wantedStars: 0,
          wantedEvadeSec: 0,
          bustedProgress: 0,
          bustedOrWasted: null,
          isOnFoot: false,
          vehicleName: personalVehicle.spec.name,
          vehicleCategory: personalVehicle.spec.category,
          earningsSoFar: 0,
          toastMessage: toastMsg,
        }));
      }

      // Apply pending in-world Garage actions even while overlay is open
      const garageAction = pendingGarageActionRef.current;
      if (garageAction) {
        pendingGarageActionRef.current = null;
        if (garageAction.type === 'REPAIR') {
          currentVehicle.health = 100;
          currentVehicle.fuel = currentVehicle.fuelMax;
          applyVehicleDamageVisuals(currentVehicle.rig, 100);
          crimeManager.clearWantedHeat();
          cityAudio.playRefuel();
          showToast(
            'Vehicle repaired, refueled & police heat cleared (Pay & Spray)!',
            3.0
          );
        } else if (garageAction.type === 'REPAINT') {
          personalVehicle.colorHex = garageAction.colorHex;
          personalVehicle.rig.basePaintHex = garageAction.colorHex;
          personalVehicle.rig.paintMat.color.set(garageAction.colorHex);
          crimeManager.clearWantedHeat();
          cityAudio.playPickup();
          showToast('Fresh paint coat applied — police heat cleared!', 2.6);
        } else if (garageAction.type === 'REBUILD_PERSONAL') {
          rebuildPersonalVehicleInWorld(
            garageAction.bikeId,
            garageAction.wheelId
          );
          cityAudio.playPickup();
          showToast(`Equipped ${personalVehicle.spec.name}!`, 3.0);
        }
      }

      // Continuous Day-Night Cycle + Manual Weather Cycle Sync
      if (weatherPresetSeqRef.current !== appliedPresetSeq) {
        appliedPresetSeq = weatherPresetSeqRef.current;
        if (weatherRef.current === 'NIGHT') timeOfDayHours = 22.0;
        else if (weatherRef.current === 'GOLDEN_HOUR') timeOfDayHours = 17.7;
        else if (weatherRef.current === 'RAINY') timeOfDayHours = 15.0;
        else timeOfDayHours = 11.5;
      }

      if (!pausedRef.current && !finishTriggered && !cutsceneState) {
        timeOfDayHours = (timeOfDayHours + dt * 0.14) % 24;
      }

      const isRainy = weatherRef.current === 'RAINY';
      const isNight = applyDayNightAndWeather(
        scene,
        world,
        timeOfDayHours,
        isRainy,
        elapsed
      );

      // Active Cinematic Cutscene Playback
      if (cutsceneState && !finishTriggered) {
        const ctl = cutsceneControlRef.current;
        cutsceneControlRef.current = null;
        cutsceneState.beatTimer += dt;
        const curBeat =
          cutsceneState.cutscene.beats[cutsceneState.beatIdx] ??
          cutsceneState.cutscene.beats[0];

        if (storyDirector && storyDirector.contactRig.root.visible) {
          updateProtagonistAnimation(
            storyDirector.contactRig,
            'IDLE',
            dt,
            elapsed,
            0
          );
        }

        if (
          ctl === 'SKIP' ||
          ((ctl === 'NEXT' || cutsceneState.beatTimer >= curBeat.durationSec) &&
            cutsceneState.beatIdx + 1 >= cutsceneState.cutscene.beats.length)
        ) {
          const finishedPhase = cutsceneState.phase;
          cutsceneState = null;
          setCutsceneUi(null);
          if (finishedPhase === 'OUTRO' && storyChapter) {
            finishTriggered = true;
            cityAudio.stopContinuous();
            onFinishStoryRef.current?.({
              chapterId: storyChapter.id,
              chapterNumber: storyChapter.chapterNumber,
              chapterTitle: storyChapter.title,
              completed: true,
              timeTakenSec: timeElapsed,
              distanceMeters: Math.round(distanceMeters),
              collisionsCount,
              rewardCoins: storyChapter.rewardCoins,
              rewardXp: storyChapter.rewardXp,
              newRank: storyChapter.rewardRank,
              unlockedRewardText: storyChapter.rewardUnlockText,
            });
            return;
          } else if (storyChapter && storyDirector) {
            const firstObj = storyChapter.objectives[storyObjIdx] ?? null;
            storyDirector.syncObjective(firstObj, px, pz);
            if (firstObj) showToast(firstObj.hint, 4.5);
          }
        } else if (
          ctl === 'NEXT' ||
          cutsceneState.beatTimer >= curBeat.durationSec
        ) {
          cutsceneState.beatIdx += 1;
          cutsceneState.beatTimer = 0;
          setCutsceneUi({
            cutscene: cutsceneState.cutscene,
            beatIdx: cutsceneState.beatIdx,
          });
        }

        if (cutsceneState) {
          const activeBeat =
            cutsceneState.cutscene.beats[cutsceneState.beatIdx] ??
            cutsceneState.cutscene.beats[0];
          updateStoryCutsceneCamera(
            camera,
            cutsceneState.cutscene,
            activeBeat.shot,
            cutsceneState.beatTimer,
            dt
          );
        }
        cityAudio.setPoliceSiren(false, elapsed);
      } else if (bustedOrWastedState !== null) {
        cityAudio.updateEngineRpm(0, false);
        cityAudio.setPoliceSiren(false, elapsed);
        if (dismissBustWasteTriggerRef.current) {
          dismissBustWasteTriggerRef.current = false;
          const wasBusted = bustedOrWastedState.kind === 'BUSTED';
          const fine = bustedOrWastedState.finePaid;
          bustedOrWastedState = null;

          if (fine > 0) {
            onUpdateProfileRef.current((prev) => ({
              ...prev,
              coins: Math.max(0, prev.coins - fine),
            }));
          }

          crimeManager.clearWantedHeat();
          wantedStarsLive = 0;
          wantedEvadeLive = 0;
          bustedProgLive = 0;
          bustProtectionTimer = 4.0;
          playerHp = 100;
          playerStamina = 100;
          playerHitTimer = 0;
          playerMeleeTimer = 0;
          reloadTimer = 0;
          speed = 0;

          // Clear held input keys so player never gets stuck moving/accelerating
          inputRef.current.up = false;
          inputRef.current.down = false;
          inputRef.current.left = false;
          inputRef.current.right = false;
          inputRef.current.brake = false;
          inputRef.current.sprint = false;
          inputRef.current.jump = false;

          // Respawn on foot outside Central Police HQ or Metro City Hospital
          if (!isOnFoot) {
            if (currentVehicle.rig.driverRig) {
              currentVehicle.rig.driverRig.root.visible = false;
            }
          }
          isOnFoot = true;
          onFootRig.root.visible = true;
          px = wasBusted ? -8 : 80;
          pz = -114;
          py = 0;
          heading = 0;
          onFootRig.root.position.set(px, py, pz);
          onFootRig.root.rotation.y = heading;
          showToast(
            wasBusted
              ? 'Released from Central Police HQ. Stay sharp!'
              : 'Discharged from Metro City Hospital at 100% health.',
            3.2
          );
          setHudState((prev) => ({
            ...prev,
            bustedOrWasted: null,
            wantedStars: 0,
            wantedEvadeSec: 0,
            bustedProgress: 0,
            playerHealthPct: 100,
            staminaPct: 100,
            isOnFoot: true,
            toastMessage: toastMsg,
          }));
        }
      } else if (!pausedRef.current && !finishTriggered) {
        timeElapsed += dt;
        if (toastTimer > 0) {
          toastTimer -= dt;
          if (toastTimer <= 0) toastMsg = null;
        }
        if (collisionCooldown > 0) collisionCooldown -= dt;
        if (bustProtectionTimer > 0) bustProtectionTimer = Math.max(0, bustProtectionTimer - dt);
        if (interactAnimTimer > 0) interactAnimTimer = Math.max(0, interactAnimTimer - dt);
        if (playerMeleeTimer > 0) playerMeleeTimer = Math.max(0, playerMeleeTimer - dt);
        if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
        if (playerHitTimer > 0) playerHitTimer = Math.max(0, playerHitTimer - dt);
        if (cameraShakeTimer > 0) cameraShakeTimer = Math.max(0, cameraShakeTimer - dt);

        // Countdown timer in Delivery Mission or Story Campaign mode
        if (!isFreeRide) {
          timeRemaining = Math.max(0, timeRemaining - dt);
          if (timeRemaining <= 0 && !finishTriggered) {
            finishTriggered = true;
            cityAudio.stopContinuous();
            if (storyChapter) {
              onFinishStoryRef.current?.({
                chapterId: storyChapter.id,
                chapterNumber: storyChapter.chapterNumber,
                chapterTitle: storyChapter.title,
                completed: false,
                failReason: 'Operation timer ran out before all objectives cleared.',
                timeTakenSec: storyChapter.timeLimitSec,
                distanceMeters: Math.round(distanceMeters),
                collisionsCount,
                rewardCoins: 0,
                rewardXp: 40,
                newRank: profileRef.current.storyProgress.unlockedRank,
                unlockedRewardText: 'Retry the mission to claim syndicate payout.',
              });
              return;
            }
            onFinishMissionRef.current({
              missionTitle: mission!.title,
              category: mission!.category,
              completed: false,
              timeTakenSec: mission!.timeLimitSec,
              timeRemainingSec: 0,
              distanceMeters: Math.round(distanceMeters),
              customerRating: 2.1,
              basePayment: 0,
              timeBonus: 0,
              safeDrivingBonus: 0,
              perfectParkingBonus: 0,
              totalCoinsEarned: 25,
              xpGained: 20,
              collisionsCount,
            });
            return;
          }
        }

        // Horn & Police Cruiser Siren Toggle (H Key or HUD Siren Button)
        if (toggleSirenTriggerRef.current) {
          toggleSirenTriggerRef.current = false;
          if (!isOnFoot && currentVehicle.rig.isPoliceCruiser) {
            playerPoliceSirenOn = !playerPoliceSirenOn;
            showToast(
              playerPoliceSirenOn
                ? 'Police Siren & Lightbar ON!'
                : 'Police Siren OFF',
              1.8
            );
          }
        }
        if (hornTriggerRef.current) {
          hornTriggerRef.current = false;
          if (!isOnFoot && !currentVehicle.rig.isPoliceCruiser) {
            cityAudio.playHorn();
          }
        }

        // Weapon Switching (1-6 / Tab / HUD slot) & Reload (R)
        const latestProf = profileRef.current;
        if (selectWeaponTriggerRef.current) {
          const reqId = selectWeaponTriggerRef.current;
          selectWeaponTriggerRef.current = null;
          if (latestProf.ownedWeapons.includes(reqId)) {
            reloadTimer = 0;
            onUpdateProfileRef.current((prev) => ({
              ...prev,
              equippedWeaponId: reqId,
            }));
            profileRef.current = { ...latestProf, equippedWeaponId: reqId };
            cityAudio.playUiClick();
            showToast(`Equipped: ${WEAPON_MAP[reqId]?.name ?? reqId}`, 1.6);
          }
        }
        if (cycleWeaponTriggerRef.current) {
          cycleWeaponTriggerRef.current = false;
          const owned = latestProf.ownedWeapons;
          if (owned.length > 1) {
            const idx = owned.indexOf(latestProf.equippedWeaponId);
            const nextId = owned[(idx + 1) % owned.length];
            reloadTimer = 0;
            onUpdateProfileRef.current((prev) => ({
              ...prev,
              equippedWeaponId: nextId,
            }));
            profileRef.current = { ...latestProf, equippedWeaponId: nextId };
            cityAudio.playUiClick();
            showToast(`Equipped: ${WEAPON_MAP[nextId]?.name ?? nextId}`, 1.6);
          }
        }
        const curWeaponId = profileRef.current.equippedWeaponId;
        if (curWeaponId !== lastShownWeaponId) {
          lastShownWeaponId = curWeaponId;
          setEquippedWeaponMesh(onFootRig, curWeaponId);
        }
        const curWeapon = WEAPON_MAP[curWeaponId] ?? WEAPONS_CATALOG[0];

        if (reloadTriggerRef.current) {
          reloadTriggerRef.current = false;
          if (!curWeapon.isMelee && reloadTimer <= 0) {
            const ammo = profileRef.current.weaponAmmo[curWeapon.id] ?? {
              mag: 0,
              reserve: 0,
            };
            if (ammo.mag < curWeapon.magSize && ammo.reserve > 0) {
              reloadTimer = 1.1;
              cityAudio.playReload();
              showToast(`Reloading ${curWeapon.shortName}...`, 1.1);
            }
          }
        }
        if (reloadTimer > 0) {
          reloadTimer -= dt;
          if (reloadTimer <= 0) {
            reloadTimer = 0;
            const wSpec = curWeapon;
            onUpdateProfileRef.current((prev) => {
              const curAmmo = prev.weaponAmmo[wSpec.id] ?? { mag: 0, reserve: 0 };
              const needed = Math.max(0, wSpec.magSize - curAmmo.mag);
              const move = Math.min(needed, curAmmo.reserve);
              return {
                ...prev,
                weaponAmmo: {
                  ...prev.weaponAmmo,
                  [wSpec.id]: {
                    mag: curAmmo.mag + move,
                    reserve: curAmmo.reserve - move,
                  },
                },
              };
            });
          }
        }

        const activeStop = !isFreeRide ? stops[currentStopIdx] ?? null : null;

        // Enter / Exit / Hijack Any Vehicle (F Key or HUD Door Button)
        if (enterExitTriggerRef.current) {
          enterExitTriggerRef.current = false;
          if (!isOnFoot) {
            // Exit current vehicle
            playerPoliceSirenOn = false;
            currentVehicle.x = px;
            currentVehicle.y = py;
            currentVehicle.z = pz;
            currentVehicle.heading = heading;
            currentVehicle.rig.root.position.set(px, py, pz);
            currentVehicle.rig.root.rotation.y = heading;
            currentVehicle.rig.leanGroup.rotation.set(0, 0, 0);
            currentVehicle.rig.headlightCone.intensity = 0;
            currentVehicle.rig.brakeLightMat.emissiveIntensity = 0.25;
            if (currentVehicle.rig.policeSirens) {
              currentVehicle.rig.policeSirens.red.emissiveIntensity = 0.25;
              currentVehicle.rig.policeSirens.blue.emissiveIntensity = 0.25;
            }
            if (currentVehicle.rig.driverRig) {
              currentVehicle.rig.driverRig.root.visible = false;
            }

            const exitCandidateX = px - Math.cos(heading) * 1.75;
            const exitCandidateZ = pz + Math.sin(heading) * 1.75;
            const gSample = getCityGroundHeight(exitCandidateX, exitCandidateZ, py);
            const resolved = resolveBuildingCollisions(
              exitCandidateX,
              exitCandidateZ,
              0.45,
              gSample.mode
            );
            px = resolved.x;
            pz = resolved.z;
            py = gSample.y;
            speed = 0;
            isOnFoot = true;
            footVy = 0;
            isGrounded = true;
            onFootRig.root.visible = true;
            onFootRig.root.position.set(px, py, pz);
            onFootRig.root.rotation.y = heading;
            cityAudio.updateEngineRpm(0, false);
            cityAudio.playUiClick();
            showToast(
              'On foot · Click/J: Attack/Fire · 1-6/Tab: Weapons · F: Steal/Enter',
              3.2
            );
          } else {
            // Find nearest parked WorldVehicle, passing AI Traffic, active Police Cruiser, or Story Patrol Car
            let bestVeh: WorldVehicle | null = null;
            let bestVehDist = 5.8;
            for (const v of worldVehicles) {
              const d = Math.hypot(v.x - px, v.z - pz);
              if (d < bestVehDist && Math.abs(v.y - py) < 2.6) {
                bestVehDist = d;
                bestVeh = v;
              }
            }

            let bestTraffic: TrafficAgent | null = null;
            let bestTrafficDist = 6.8;
            for (const ag of trafficAgents) {
              const d = Math.hypot(
                ag.mesh.position.x - px,
                ag.mesh.position.z - pz
              );
              if (
                d < bestTrafficDist &&
                Math.abs(ag.mesh.position.y - py) < 2.6
              ) {
                bestTrafficDist = d;
                bestTraffic = ag;
              }
            }

            let bestCruiser: (typeof crimeManager.cruisers)[number] | null = null;
            let bestCruiserDist = 6.8;
            for (const c of crimeManager.cruisers) {
              if (!c.active) continue;
              const d = Math.hypot(c.x - px, c.z - pz);
              if (d < bestCruiserDist && Math.abs(c.y - py) < 2.6) {
                bestCruiserDist = d;
                bestCruiser = c;
              }
            }

            let bestStoryCop: NonNullable<typeof storyDirector>['units'][number] | null = null;
            let bestStoryCopDist = 6.8;
            if (storyDirector) {
              for (const u of storyDirector.units) {
                if (u.role !== 'POLICE' || u.disabled) continue;
                const d = Math.hypot(u.x - px, u.z - pz);
                if (d < bestStoryCopDist && Math.abs(u.y - py) < 2.6) {
                  bestStoryCopDist = d;
                  bestStoryCop = u;
                }
              }
            }

            let bestRoadblockCop: {
              rb: (typeof crimeManager.roadblocks)[number];
              x: number;
              z: number;
              heading: number;
            } | null = null;
            let bestRoadblockDist = 6.8;
            if (Math.abs(py) < 2.6) {
              for (const rb of crimeManager.roadblocks) {
                if (!rb.active) continue;
                const cosH = Math.cos(rb.heading);
                const sinH = Math.sin(rb.heading);
                for (const [lx, lz] of [
                  [-2.55, 0.35],
                  [2.55, -0.35],
                ] as const) {
                  const rx = rb.x + lx * cosH + lz * sinH;
                  const rz = rb.z - lx * sinH + lz * cosH;
                  const d = Math.hypot(rx - px, rz - pz);
                  if (d < bestRoadblockDist) {
                    bestRoadblockDist = d;
                    bestRoadblockCop = {
                      rb,
                      x: rx,
                      z: rz,
                      heading: rb.heading + (lx < 0 ? Math.PI * 0.42 : -Math.PI * 0.42),
                    };
                  }
                }
              }
            }

            type PickKind = 'WORLD' | 'TRAFFIC' | 'CRUISER' | 'STORY_COP' | 'ROADBLOCK_COP';
            let pickKind: PickKind | null = null;
            let minPickDist = Infinity;
            if (bestVeh && bestVehDist < minPickDist) {
              minPickDist = bestVehDist;
              pickKind = 'WORLD';
            }
            if (bestTraffic && bestTrafficDist < minPickDist) {
              minPickDist = bestTrafficDist;
              pickKind = 'TRAFFIC';
            }
            if (bestCruiser && bestCruiserDist < minPickDist) {
              minPickDist = bestCruiserDist;
              pickKind = 'CRUISER';
            }
            if (bestStoryCop && bestStoryCopDist < minPickDist) {
              minPickDist = bestStoryCopDist;
              pickKind = 'STORY_COP';
            }
            if (bestRoadblockCop && bestRoadblockDist < minPickDist) {
              pickKind = 'ROADBLOCK_COP';
            }

            if (pickKind === 'WORLD' && bestVeh) {
              currentVehicle = bestVeh;
              px = currentVehicle.x;
              py = currentVehicle.y;
              pz = currentVehicle.z;
              heading = currentVehicle.heading;
              speed = 0;
              isOnFoot = false;
              playerPoliceSirenOn = false;
              bustProtectionTimer = Math.max(bustProtectionTimer, 1.2);
              onFootRig.root.visible = false;
              if (!currentVehicle.rig.driverRig) {
                const lazyDriver = buildProtagonistRig(profileRef.current.character);
                updateProtagonistAnimation(
                  lazyDriver,
                  currentVehicle.rig.isTwoWheeler ? 'DRIVE_BIKE' : 'DRIVE_CAR',
                  1,
                  0,
                  0
                );
                currentVehicle.rig.driverMount.add(lazyDriver.root);
                currentVehicle.rig.driverRig = lazyDriver;
              }
              currentVehicle.rig.driverRig.root.visible = true;
              for (const v of worldVehicles) {
                v.rig.tiffinPackage.visible =
                  v === currentVehicle && Boolean(activeStop?.pickedUp);
              }
              cityAudio.playUiClick();
              if (currentVehicle.rig.isPoliceCruiser && !currentVehicle.isPersonal) {
                crimeManager.addCrimeHeat('Police Cruiser Theft', 22, 1);
                showToast(
                  `Stole ${currentVehicle.spec.name}! Press H to toggle Police Siren!`,
                  3.2
                );
              } else {
                showToast(
                  `Driving ${currentVehicle.spec.name} (${currentVehicle.spec.category})`,
                  2.5
                );
              }
            } else if (pickKind === 'TRAFFIC' && bestTraffic) {
              const { spec, colorHex } = mapTrafficKindToVehicleSpec(
                bestTraffic.kind
              );
              const tx = bestTraffic.mesh.position.x;
              const ty = bestTraffic.mesh.position.y;
              const tz = bestTraffic.mesh.position.z;
              const tHeading = bestTraffic.mesh.rotation.y;

              const hijackedRig = buildPlayerBikeRig({
                style: spec.style,
                bodyColorHex: colorHex,
                boxSpec: activeBox,
                outfitSpec: activeOutfit,
                wheelSpec: WHEEL_CATALOG[0],
                characterAppearance: profileRef.current.character,
                maxAnisotropy: maxAniso,
                enableSpotlight: false,
              });
              hijackedRig.root.position.set(tx, ty, tz);
              hijackedRig.root.rotation.y = tHeading;
              if (hijackedRig.driverRig) {
                hijackedRig.driverRig.root.visible = true;
              }
              scene.add(hijackedRig.root);

              const hijackedVeh: WorldVehicle = {
                id: `hijacked_${Date.now()}`,
                spec,
                rig: hijackedRig,
                x: tx,
                y: ty,
                z: tz,
                heading: tHeading,
                fuel: spec.fuelCapacity,
                fuelMax: spec.fuelCapacity,
                health: 100,
                isPersonal: false,
                colorHex,
                wheelSpec: WHEEL_CATALOG[0],
              };
              worldVehicles.push(hijackedVeh);

              // Recycle the AI traffic slot cleanly down the far edge of its road
              bestTraffic.posAlong = -255 * bestTraffic.dir;
              bestTraffic.curSpeed = 0;

              currentVehicle = hijackedVeh;
              px = tx;
              py = ty;
              pz = tz;
              heading = tHeading;
              speed = 1.5;
              isOnFoot = false;
              playerPoliceSirenOn = bestTraffic.kind === 'police';
              bustProtectionTimer = Math.max(bustProtectionTimer, 1.5);
              onFootRig.root.visible = false;
              for (const v of worldVehicles) {
                v.rig.tiffinPackage.visible =
                  v === currentVehicle && Boolean(activeStop?.pickedUp);
              }

              const isCopCar = bestTraffic.kind === 'police';
              crimeManager.addCrimeHeat(
                isCopCar ? 'Police Carjacking' : 'Carjacking',
                isCopCar ? 32 : 18,
                isCopCar ? 2 : 1
              );
              cityAudio.playHorn();
              showToast(
                isCopCar
                  ? `Hijacked ${spec.name}! Press H for Siren!`
                  : `Hijacked ${spec.name}! Watch for police.`,
                3.0
              );
            } else if (
              (pickKind === 'CRUISER' && bestCruiser) ||
              (pickKind === 'STORY_COP' && bestStoryCop) ||
              (pickKind === 'ROADBLOCK_COP' && bestRoadblockCop)
            ) {
              const policeSpec =
                BIKES_CATALOG.find((b) => b.id === 'car_police') ??
                BIKES_CATALOG[0];
              const cx = bestCruiser
                ? bestCruiser.x
                : bestStoryCop
                ? bestStoryCop.x
                : bestRoadblockCop!.x;
              const cy = bestCruiser
                ? bestCruiser.y
                : bestStoryCop
                ? bestStoryCop.y
                : 0;
              const cz = bestCruiser
                ? bestCruiser.z
                : bestStoryCop
                ? bestStoryCop.z
                : bestRoadblockCop!.z;
              const cHeading = bestCruiser
                ? bestCruiser.heading
                : bestStoryCop
                ? bestStoryCop.heading
                : bestRoadblockCop!.heading;
              const cHealth = bestCruiser
                ? Math.max(40, Math.round((bestCruiser.hp / 120) * 100))
                : 100;

              if (pickKind === 'CRUISER' && bestCruiser) {
                crimeManager.hijackCruiser(bestCruiser.id);
              } else if (pickKind === 'STORY_COP' && bestStoryCop) {
                bestStoryCop.disabled = true;
                bestStoryCop.mesh.visible = false;
              } else if (pickKind === 'ROADBLOCK_COP' && bestRoadblockCop) {
                bestRoadblockCop.rb.active = false;
                bestRoadblockCop.rb.group.visible = false;
              }

              const copRig = buildPlayerBikeRig({
                style: 'police_cruiser',
                bodyColorHex: policeSpec.defaultColor,
                boxSpec: activeBox,
                outfitSpec: activeOutfit,
                wheelSpec: WHEEL_CATALOG[0],
                characterAppearance: profileRef.current.character,
                maxAnisotropy: maxAniso,
                enableSpotlight: false,
              });
              copRig.root.position.set(cx, cy, cz);
              copRig.root.rotation.y = cHeading;
              if (copRig.driverRig) {
                copRig.driverRig.root.visible = true;
              }
              scene.add(copRig.root);

              const hijackedCopCar: WorldVehicle = {
                id: `hijacked_cop_${Date.now()}`,
                spec: policeSpec,
                rig: copRig,
                x: cx,
                y: cy,
                z: cz,
                heading: cHeading,
                fuel: policeSpec.fuelCapacity,
                fuelMax: policeSpec.fuelCapacity,
                health: cHealth,
                isPersonal: false,
                colorHex: policeSpec.defaultColor,
                wheelSpec: WHEEL_CATALOG[0],
              };
              applyVehicleDamageVisuals(copRig, cHealth);
              worldVehicles.push(hijackedCopCar);

              currentVehicle = hijackedCopCar;
              px = cx;
              py = cy;
              pz = cz;
              heading = cHeading;
              speed = 2.8;
              isOnFoot = false;
              playerPoliceSirenOn = true;
              bustProtectionTimer = Math.max(bustProtectionTimer, 2.2);
              onFootRig.root.visible = false;
              for (const v of worldVehicles) {
                v.rig.tiffinPackage.visible =
                  v === currentVehicle && Boolean(activeStop?.pickedUp);
              }

              crimeManager.addCrimeHeat('Police Cruiser Hijacked', 22, 1);
              cityAudio.playHorn();
              showToast(
                'Hijacked Police Cruiser! Press H for Siren · Gas it to escape!',
                3.2
              );
            } else {
              showToast(
                'Move closer to a parked car, traffic vehicle, or police cruiser (F).',
                2.2
              );
            }
          }
        }

        // Combat & Weapon Fire (Left Click / J = Fire or Melee, K = Street Kick)
        if (meleeTriggerRef.current) {
          const mKind = meleeTriggerRef.current;
          meleeTriggerRef.current = null;

          const contactPos =
            storyDirector && storyDirector.contactRig.root.visible
              ? {
                  x: storyDirector.contactRig.root.position.x,
                  y: storyDirector.contactRig.root.position.y,
                  z: storyDirector.contactRig.root.position.z,
                  visible: true,
                }
              : null;

          if (mKind === 'PUNCH' && !curWeapon.isMelee) {
            // Firearm shot (supports both on-foot & drive-by shooting!)
            if (reloadTimer <= 0 && fireCooldown <= 0) {
              const curAmmo = profileRef.current.weaponAmmo[curWeapon.id] ?? {
                mag: 0,
                reserve: 0,
              };
              if (curAmmo.mag <= 0) {
                if (curAmmo.reserve > 0) {
                  reloadTimer = 1.1;
                  cityAudio.playReload();
                  showToast(`Reloading ${curWeapon.shortName}...`, 1.1);
                } else {
                  fireCooldown = 0.25;
                  cityAudio.playEmptyClick();
                  showToast(
                    'Out of ammo! Visit Shakti Arms (rose icon on map).',
                    2.4
                  );
                }
              } else {
                fireCooldown = curWeapon.fireCooldownSec;
                if (isOnFoot) {
                  playerMeleeTimer = 0.2;
                  playerMeleeKind = 'SHOOT';
                }
                const nextMag = curAmmo.mag - 1;
                const updatedWeaponAmmo = {
                  ...profileRef.current.weaponAmmo,
                  [curWeapon.id]: { ...curAmmo, mag: nextMag },
                };
                profileRef.current = {
                  ...profileRef.current,
                  weaponAmmo: updatedWeaponAmmo,
                };
                onUpdateProfileRef.current((prev) => ({
                  ...prev,
                  weaponAmmo: {
                    ...prev.weaponAmmo,
                    [curWeapon.id]: {
                      ...(prev.weaponAmmo[curWeapon.id] ?? curAmmo),
                      mag: Math.max(
                        0,
                        (prev.weaponAmmo[curWeapon.id]?.mag ?? curAmmo.mag) - 1
                      ),
                    },
                  },
                }));

                cityAudio.playGunshot(curWeapon.id);
                cameraShakeTimer = curWeapon.id === 'shotgun' ? 0.14 : 0.06;

                crimeManager.fireWeapon({
                  weapon: curWeapon,
                  originX: px,
                  originY: py,
                  originZ: pz,
                  heading,
                  pedAgents,
                  colliders: world.colliders,
                  storyContactPos: contactPos,
                  onHitTarget: (targetKind, koNow) => {
                    if (targetKind === 'COP') {
                      crimeManager.addCrimeHeat(
                        koNow ? 'Officer Down' : 'Shot at Police',
                        koNow ? 28 : 18,
                        2
                      );
                      showToast(
                        koNow
                          ? 'Officer down! +₹120 dropped · Police escalation!'
                          : 'Police under fire! Wanted level raised!',
                        2.3
                      );
                    } else if (targetKind === 'CRUISER') {
                      crimeManager.addCrimeHeat(
                        koNow ? 'Cruiser Disabled' : 'Damaged Police Cruiser',
                        koNow ? 24 : 12,
                        2
                      );
                      if (koNow) {
                        showToast('Police Cruiser disabled! +₹220 dropped!', 2.4);
                      }
                    } else if (targetKind === 'PED') {
                      crimeManager.addCrimeHeat(
                        koNow ? 'Street Shooting' : 'Shots Fired',
                        koNow ? 16 : 10,
                        1
                      );
                    } else if (targetKind === 'CONTACT') {
                      showToast('Whoa! Careful with that firearm, boss!', 1.8);
                    }
                  },
                });
              }
            }
          } else if (isOnFoot && playerMeleeTimer <= 0.08) {
            playerMeleeTimer = 0.38;
            const useLathi = mKind === 'PUNCH' && curWeapon.id === 'lathi';
            if (mKind === 'KICK') {
              playerMeleeKind = 'KICK';
            } else if (useLathi) {
              playerMeleeKind = 'MELEE_BAT';
            } else {
              punchAlt = !punchAlt;
              playerMeleeKind = punchAlt ? 'PUNCH_R' : 'PUNCH_L';
            }

            // Soft melee lock-on: turn toward closest nearby opponent and step in
            const fwdX = Math.sin(heading);
            const fwdZ = Math.cos(heading);
            let bestTargetDist = 3.2;
            let bestTargetX = 0;
            let bestTargetZ = 0;
            let foundMeleeTarget = false;

            for (let ti = 0; ti < pedAgents.length; ti++) {
              const tp = pedAgents[ti];
              if (tp.state === 'KO' || Math.abs(tp.y - py) > 2.2) continue;
              const tdx = tp.x - px;
              const tdz = tp.z - pz;
              const td = Math.hypot(tdx, tdz);
              if (td < bestTargetDist && td > 0.05) {
                const dot = (tdx * fwdX + tdz * fwdZ) / td;
                if (dot > -0.25) {
                  bestTargetDist = td;
                  bestTargetX = tp.x;
                  bestTargetZ = tp.z;
                  foundMeleeTarget = true;
                }
              }
            }
            for (let ti = 0; ti < crimeManager.officers.length; ti++) {
              const to = crimeManager.officers[ti];
              if (!to.active || to.koTimer > 0 || Math.abs(to.y - py) > 2.2) continue;
              const tdx = to.x - px;
              const tdz = to.z - pz;
              const td = Math.hypot(tdx, tdz);
              if (td < bestTargetDist && td > 0.05) {
                const dot = (tdx * fwdX + tdz * fwdZ) / td;
                if (dot > -0.25) {
                  bestTargetDist = td;
                  bestTargetX = to.x;
                  bestTargetZ = to.z;
                  foundMeleeTarget = true;
                }
              }
            }
            if (foundMeleeTarget) {
              heading = Math.atan2(bestTargetX - px, bestTargetZ - pz);
              if (bestTargetDist > 1.15) {
                speed = Math.max(speed, 4.4);
              }
            }

            const landedNpc = crimeManager.performMelee({
              kind: mKind === 'KICK' ? 'KICK' : useLathi ? 'LATHI' : 'PUNCH',
              damageOverride: useLathi ? curWeapon.damage : undefined,
              reachOverride: useLathi ? curWeapon.range : undefined,
              px,
              py,
              pz,
              heading,
              pedAgents,
              storyContactPos: contactPos,
              onHitTarget: (targetKind, koNow) => {
                cameraShakeTimer = 0.16;
                if (mKind === 'KICK') cityAudio.playKickHit();
                else if (useLathi) cityAudio.playLathiHit();
                else cityAudio.playPunch(true);

                if (targetKind === 'COP') {
                  crimeManager.addCrimeHeat(
                    koNow ? 'Officer Down' : 'Assaulted Police',
                    koNow ? 26 : 16,
                    2
                  );
                  showToast(
                    koNow
                      ? 'Officer knocked out! +₹110 dropped · Police escalation!'
                      : 'Hit a Police Officer! Wanted stars increased!',
                    2.4
                  );
                } else if (targetKind === 'PED') {
                  crimeManager.addCrimeHeat(
                    koNow ? 'Street Knockout' : 'Street Brawl',
                    koNow ? 14 : 9,
                    1
                  );
                  if (koNow) {
                    showToast('Knockout! Grab the dropped street cash!', 2.2);
                  }
                } else if (targetKind === 'CRUISER') {
                  crimeManager.addCrimeHeat(
                    koNow ? 'Police Cruiser Disabled' : 'Damaged Police Cruiser',
                    koNow ? 22 : 10,
                    2
                  );
                  showToast(
                    koNow
                      ? 'Police Cruiser disabled! Press F to hijack or run!'
                      : 'Smashed Police Cruiser!',
                    2.2
                  );
                } else if (targetKind === 'CONTACT') {
                  showToast('Hey! Save the muscle for our enemies, boss!', 2.0);
                }
              },
            });

            if (!landedNpc) {
              let hitCar = false;
              for (const v of worldVehicles) {
                if (
                  Math.abs(v.y - py) < 2.2 &&
                  Math.hypot(v.x - px, v.z - pz) < 2.7
                ) {
                  v.health = Math.max(
                    0,
                    v.health - (mKind === 'KICK' ? 16 : useLathi ? 18 : 9)
                  );
                  applyVehicleDamageVisuals(v.rig, v.health);
                  hitCar = true;
                  cameraShakeTimer = 0.12;
                  cityAudio.playCollision();
                  if (!v.isPersonal) {
                    crimeManager.addCrimeHeat('Vehicle Vandalism', 8, 1);
                  }
                  break;
                }
              }
              if (!hitCar) {
                cityAudio.playPunch(false);
              }
            }
          }
        }

        const inp = inputRef.current;
        const bound = CITY_HALF_SIZE - 4;
        const latestProfNow = profileRef.current;

        if (isOnFoot) {
          // 1A. ON-FOOT LOCOMOTION, STAMINA & PROTAGONIST ANIMATION
          let turnInput = 0;
          if (inp.left) turnInput += 1;
          if (inp.right) turnInput -= 1;
          heading += turnInput * 3.1 * dt;

          const moveDir = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
          const wantsSprint = inp.sprint && moveDir !== 0 && playerStamina > 2;
          if (wantsSprint) {
            playerStamina = Math.max(0, playerStamina - 16 * dt);
          } else {
            playerStamina = Math.min(100, playerStamina + 14 * dt);
          }
          const walkOrRun = wantsSprint ? 8.6 : 4.0;
          const targetFootSpeed = moveDir * walkOrRun;
          speed = THREE.MathUtils.damp(speed, targetFootSpeed, 14, dt);

          if (inp.jump && isGrounded) {
            footVy = 7.2;
            isGrounded = false;
            playerStamina = Math.max(0, playerStamina - 8);
          }

          const prevX = px;
          const prevZ = pz;
          px += Math.sin(heading) * speed * dt;
          pz += Math.cos(heading) * speed * dt;
          px = Math.max(-bound, Math.min(bound, px));
          pz = Math.max(-bound, Math.min(bound, pz));

          const groundSample = getCityGroundHeight(px, pz, py);
          if (!isGrounded) {
            footVy -= 20.0 * dt;
            py += footVy * dt;
            if (py <= groundSample.y) {
              py = groundSample.y;
              footVy = 0;
              isGrounded = true;
            }
          } else {
            py = THREE.MathUtils.damp(py, groundSample.y, 18, dt);
          }

          const resolved = resolveBuildingCollisions(
            px,
            pz,
            0.45,
            groundSample.mode
          );
          px = resolved.x;
          pz = resolved.z;

          const rbResolved = crimeManager.resolveRoadblockCollision(
            px,
            py,
            pz,
            0.45
          );
          px = rbResolved.x;
          pz = rbResolved.z;

          // Push out smoothly around parked vehicles
          for (const v of worldVehicles) {
            const r = v.rig.isTwoWheeler ? 0.72 : 1.38;
            const dx = px - v.x;
            const dz = pz - v.z;
            const dSq = dx * dx + dz * dz;
            if (Math.abs(py - v.y) < 2.0 && dSq < r * r) {
              const d = Math.sqrt(dSq) || 0.01;
              px += (dx / d) * (r - d);
              pz += (dz / d) * (r - d);
            }
          }

          distanceMeters += Math.hypot(px - prevX, pz - prevZ);

          let animState: ProtagonistAnimState = 'IDLE';
          if (playerMeleeTimer > 0) animState = playerMeleeKind;
          else if (playerHitTimer > 0) animState = 'HIT';
          else if (reloadTimer > 0) animState = 'RELOAD';
          else if (interactAnimTimer > 0) animState = 'INTERACT';
          else if (!isGrounded) animState = 'JUMP';
          else if (Math.abs(speed) > 5.8) animState = 'RUN';
          else if (Math.abs(speed) > 0.35) animState = 'WALK';
          else if (!curWeapon.isMelee) {
            animState =
              curWeapon.id === 'pistol' ? 'AIM_PISTOL' : 'AIM_RIFLE';
          }

          const meleeProg =
            playerMeleeTimer > 0
              ? Math.max(0, Math.min(1, 1 - playerMeleeTimer / 0.38))
              : 0.5;
          updateProtagonistAnimation(
            onFootRig,
            animState,
            dt,
            elapsed,
            interactAnimTimer,
            meleeProg
          );
          onFootRig.root.position.set(px, py, pz);
          onFootRig.root.rotation.y = heading;
          cityAudio.updateEngineRpm(0, false);
        } else {
          // 1B. VEHICLE DRIVING PHYSICS & DAMAGE
          playerStamina = Math.min(100, playerStamina + 18 * dt);
          const isPers = currentVehicle.isPersonal;
          const engLvl = isPers ? latestProfNow.upgrades.engine : 0;
          const handLvl = isPers ? latestProfNow.upgrades.handling : 0;
          const armorLvl = isPers ? latestProfNow.upgrades.armor : 0;

          const durabilityScore =
            currentVehicle.spec.durability +
            currentVehicle.wheelSpec.durabilityBonus +
            armorLvl * 14;
          let topSpeedMs =
            (currentVehicle.spec.topSpeedKmh +
              currentVehicle.wheelSpec.speedBonusKmh +
              engLvl * 6) /
            3.6;
          if (currentVehicle.health <= 8) {
            topSpeedMs = Math.min(topSpeedMs, 6.5); // Engine limp mode
          }
          const accelRate =
            10 +
            (currentVehicle.spec.acceleration + engLvl * 4) * 0.14;
          const baseTurnRate =
            1.65 +
            (currentVehicle.spec.handling +
              currentVehicle.wheelSpec.handlingBonus +
              handLvl * 4) *
              0.011;

          const canAccel = currentVehicle.fuel > 0.2;
          const throttle = inp.up && canAccel;
          const braking = inp.down || inp.brake;

          if (throttle) {
            speed += accelRate * dt;
          } else if (inp.brake) {
            speed -= Math.sign(speed) * Math.min(Math.abs(speed), 25 * dt);
          } else if (inp.down) {
            if (speed > 0.8) {
              speed -= 20 * dt;
            } else {
              speed -= 5.8 * dt;
            }
          } else {
            const drag = 4.2 * dt;
            if (Math.abs(speed) <= drag) speed = 0;
            else speed -= Math.sign(speed) * drag;
          }

          const effectiveTopSpeed = isRainy ? topSpeedMs * 0.92 : topSpeedMs;
          speed = Math.max(-5.2, Math.min(effectiveTopSpeed, speed));

          if (throttle && Math.abs(speed) > 1) {
            currentVehicle.fuel = Math.max(0, currentVehicle.fuel - dt * 0.52);
          }

          let steerInput = 0;
          if (inp.left) steerInput += 1;
          if (inp.right) steerInput -= 1;

          const speedFactor = Math.min(1, Math.abs(speed) / 4.5);
          const reverseSign = speed < -0.2 ? -1 : 1;
          const wetGrip = isRainy ? 0.84 : 1.0;
          const driftBoost = inp.brake && Math.abs(speed) > 6 ? 1.25 : 1.0;

          heading +=
            steerInput *
            baseTurnRate *
            wetGrip *
            driftBoost *
            (0.35 + 0.65 * speedFactor) *
            reverseSign *
            dt;

          const targetLean = currentVehicle.rig.isTwoWheeler
            ? -steerInput * 0.34 * speedFactor
            : steerInput * 0.048 * speedFactor;
          leanAngle = THREE.MathUtils.damp(leanAngle, targetLean, 9, dt);
          forkAngle = THREE.MathUtils.damp(forkAngle, steerInput * 0.36, 12, dt);
          suspOffset = THREE.MathUtils.damp(suspOffset, 0, 14, dt);

          const vx = Math.sin(heading) * speed;
          const vz = Math.cos(heading) * speed;
          const prevX = px;
          const prevZ = pz;
          px += vx * dt;
          pz += vz * dt;
          px = Math.max(-bound, Math.min(bound, px));
          pz = Math.max(-bound, Math.min(bound, pz));

          const groundSample = getCityGroundHeight(px, pz, py);
          py = THREE.MathUtils.damp(py, groundSample.y, 16, dt);
          pitchAngle = THREE.MathUtils.damp(pitchAngle, groundSample.pitch, 10, dt);

          const vehicleRadius = currentVehicle.rig.isTwoWheeler ? 0.85 : 1.48;
          const resolved = resolveBuildingCollisions(
            px,
            pz,
            vehicleRadius,
            groundSample.mode
          );
          if (resolved.hit) {
            px = resolved.x;
            pz = resolved.z;
            const impact = Math.abs(speed);
            if (impact > 4.2 && collisionCooldown <= 0) {
              collisionsCount += 1;
              collisionCooldown = 0.95;
              suspOffset = -0.14;
              cityAudio.playCollision();
              const dmgFactor = Math.max(0.35, 110 / Math.max(40, durabilityScore));
              const dmgLost = Math.max(2, (impact - 3.8) * 2.1 * dmgFactor);
              currentVehicle.health = Math.max(0, currentVehicle.health - dmgLost);
              applyVehicleDamageVisuals(currentVehicle.rig, currentVehicle.health);
              if (currentVehicle.health <= 8) {
                showToast(
                  'Engine wrecked! Visit a Customs Garage (purple marker) to repair.',
                  3.8
                );
              }
            }
            speed *= 0.42;
          }

          const rbHit = crimeManager.resolveRoadblockCollision(
            px,
            py,
            pz,
            vehicleRadius
          );
          if (rbHit.hit) {
            px = rbHit.x;
            pz = rbHit.z;
            if (Math.abs(speed) > 4.0 && collisionCooldown <= 0) {
              collisionCooldown = 0.85;
              cityAudio.playCollision();
              currentVehicle.health = Math.max(0, currentVehicle.health - 9);
              applyVehicleDamageVisuals(currentVehicle.rig, currentVehicle.health);
              crimeManager.addCrimeHeat('Smashed Police Roadblock', 14, 3);
            }
            speed *= 0.35;
          }

          // Collide with other parked world vehicles
          for (const other of worldVehicles) {
            if (other === currentVehicle) continue;
            if (Math.abs(py - other.y) > 2.2) continue;
            const minSep =
              (currentVehicle.rig.isTwoWheeler ? 0.9 : 1.55) +
              (other.rig.isTwoWheeler ? 0.75 : 1.45);
            const dx = px - other.x;
            const dz = pz - other.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < minSep * minSep) {
              const d = Math.sqrt(dSq) || 0.01;
              px += (dx / d) * (minSep - d);
              pz += (dz / d) * (minSep - d);
              speed *= 0.55;
            }
          }

          distanceMeters += Math.hypot(px - prevX, pz - prevZ);

          // Sync WorldVehicle coordinates & apply rig transforms
          currentVehicle.x = px;
          currentVehicle.y = py;
          currentVehicle.z = pz;
          currentVehicle.heading = heading;

          const rig = currentVehicle.rig;
          rig.root.position.set(px, py + Math.max(-0.04, suspOffset), pz);
          rig.root.rotation.y = heading;
          rig.leanGroup.rotation.z = leanAngle;
          rig.leanGroup.rotation.x = pitchAngle;
          for (let p = 0; p < rig.frontWheelSteerPivots.length; p++) {
            rig.frontWheelSteerPivots[p].rotation.y = forkAngle;
          }
          const wheelDelta = (speed * dt) / rig.wheelRadius;
          for (let w = 0; w < rig.allSpinWheels.length; w++) {
            rig.allSpinWheels[w].rotation.x += wheelDelta;
          }
          rig.brakeLightMat.emissiveIntensity = braking ? 2.5 : 0.45;
          rig.headlightCone.intensity =
            isNight || groundSample.mode === 'UNDERGROUND'
              ? 30
              : isRainy
              ? 14
              : 0;
          rig.headlightBulbMat.emissiveIntensity =
            isNight || isRainy || groundSample.mode === 'UNDERGROUND'
              ? 2.6
              : 0.7;

          if (rig.policeSirens) {
            const flashOn = playerPoliceSirenOn && Math.floor(elapsed * 8) % 2 === 0;
            rig.policeSirens.red.emissiveIntensity = playerPoliceSirenOn
              ? flashOn
                ? 2.8
                : 0.15
              : 0.25;
            rig.policeSirens.blue.emissiveIntensity = playerPoliceSirenOn
              ? flashOn
                ? 0.15
                : 2.8
              : 0.25;
          }

          if (rig.driverRig) {
            updateProtagonistAnimation(
              rig.driverRig,
              rig.isTwoWheeler ? 'DRIVE_BIKE' : 'DRIVE_CAR',
              dt,
              elapsed,
              0
            );
          }

          cityAudio.updateEngineRpm(
            Math.min(1, Math.abs(speed) / Math.max(8, topSpeedMs)),
            throttle
          );
        }

        // Update Engine Damage Smoke Particles
        if (!isOnFoot && currentVehicle.health < 50) {
          smokeEmitTimer -= dt;
          if (smokeEmitTimer <= 0) {
            smokeEmitTimer = currentVehicle.health < 20 ? 0.06 : 0.14;
            const pt = smokePool[smokeCursor % smokePool.length];
            smokeCursor += 1;
            _smokeWorld.copy(currentVehicle.rig.damageAnchorLocal);
            currentVehicle.rig.root.localToWorld(_smokeWorld);
            pt.mesh.position.copy(_smokeWorld);
            pt.mesh.scale.setScalar(0.55);
            pt.mesh.visible = true;
            pt.life = pt.maxLife;
            pt.vx = (Math.random() - 0.5) * 0.7;
            pt.vy = 1.5 + Math.random() * 0.9;
            pt.vz = (Math.random() - 0.5) * 0.7;
            pt.mat.color.setHex(currentVehicle.health < 20 ? 0x18181b : 0x475569);
          }
        }
        for (let i = 0; i < smokePool.length; i++) {
          const sp = smokePool[i];
          if (sp.life <= 0) continue;
          sp.life -= dt;
          if (sp.life <= 0) {
            sp.mesh.visible = false;
            sp.mat.opacity = 0;
          } else {
            sp.mesh.position.x += sp.vx * dt;
            sp.mesh.position.y += sp.vy * dt;
            sp.mesh.position.z += sp.vz * dt;
            const t = 1 - sp.life / sp.maxLife;
            sp.mesh.scale.setScalar(0.6 + t * 2.1);
            sp.mat.opacity = (1 - t) * 0.52;
          }
        }

        // 2. Traffic Signals Cycle
        signalTimer = (signalTimer + dt) % 12;
        const nsGreenActive = signalTimer < 6;
        for (let i = 0; i < world.signals.length; i++) {
          const sig = world.signals[i];
          sig.nsGreen.emissiveIntensity = nsGreenActive ? 1.8 : 0.0;
          sig.nsRed.emissiveIntensity = nsGreenActive ? 0.0 : 1.8;
          sig.ewGreen.emissiveIntensity = nsGreenActive ? 0.0 : 1.8;
          sig.ewRed.emissiveIntensity = nsGreenActive ? 1.8 : 0.0;
        }

        // 3. AI Traffic Update & Player Collision
        for (let i = 0; i < trafficAgents.length; i++) {
          const ag = trafficAgents[i];
          let targetSpd = ag.baseSpeed;

          for (let s = 0; s < world.signals.length; s++) {
            const sig = world.signals[s];
            const isRedForAgent =
              ag.axis === 'NS' ? !nsGreenActive : nsGreenActive;
            if (!isRedForAgent) continue;
            const sameRoad =
              ag.axis === 'NS'
                ? Math.abs(ag.roadCoord - sig.x) < 2
                : Math.abs(ag.roadCoord - sig.z) < 2;
            if (!sameRoad) continue;

            const sigCoord = ag.axis === 'NS' ? sig.z : sig.x;
            const distAhead = (sigCoord - ag.posAlong) * ag.dir;
            if (distAhead > 7.5 && distAhead < 17) {
              targetSpd = 0;
              break;
            }
          }

          for (let j = 0; j < trafficAgents.length; j++) {
            if (i === j) continue;
            const other = trafficAgents[j];
            if (
              other.axis === ag.axis &&
              other.dir === ag.dir &&
              Math.abs(other.roadCoord - ag.roadCoord) < 2
            ) {
              const gap = (other.posAlong - ag.posAlong) * ag.dir;
              if (gap > 0 && gap < ag.halfLen + other.halfLen + 5.5) {
                targetSpd = Math.min(targetSpd, other.curSpeed * 0.7);
                if (gap < ag.halfLen + other.halfLen + 2.5) targetSpd = 0;
              }
            }
          }

          ag.curSpeed = THREE.MathUtils.damp(ag.curSpeed, targetSpd, 4.5, dt);
          ag.posAlong += ag.curSpeed * ag.dir * dt;
          if (ag.yOffset > 2) {
            if (ag.posAlong > 145) ag.posAlong = -185;
            if (ag.posAlong < -185) ag.posAlong = 145;
          } else {
            if (ag.posAlong > 260) ag.posAlong = -260;
            if (ag.posAlong < -260) ag.posAlong = 260;
          }

          const tx =
            ag.axis === 'NS' ? ag.roadCoord + ag.laneOffset : ag.posAlong;
          const tz =
            ag.axis === 'EW' ? ag.roadCoord + ag.laneOffset : ag.posAlong;
          let ty = ag.yOffset;
          if (ty === 0 && ag.axis === 'EW' && tx >= 179 && tx <= 221) {
            ty = Math.sin(((tx - 179) / 42) * Math.PI) * 0.85;
          }
          ag.mesh.position.set(tx, ty, tz);

          // Check player collision with traffic vehicle
          const dx = px - tx;
          const dz = pz - tz;
          const dy = Math.abs(py - ty);
          const extraR = isOnFoot ? -0.35 : currentVehicle.rig.isTwoWheeler ? 0 : 0.45;
          const hitDist =
            (ag.kind === 'bus' || ag.kind === 'truck' || ag.kind === 'ambulance'
              ? 2.5
              : ag.kind === 'car' ||
                ag.kind === 'taxi' ||
                ag.kind === 'sports' ||
                ag.kind === 'police' ||
                ag.kind === 'suv' ||
                ag.kind === 'sedan' ||
                ag.kind === 'offroad' ||
                ag.kind === 'supercar'
              ? 1.95
              : 1.65) + extraR;

          if (dy < 2.2 && dx * dx + dz * dz < hitDist * hitDist) {
            const d = Math.hypot(dx, dz) || 0.01;
            px += (dx / d) * (hitDist - d + 0.15);
            pz += (dz / d) * (hitDist - d + 0.15);
            if (!isOnFoot && collisionCooldown <= 0) {
              collisionsCount += 1;
              collisionCooldown = 1.1;
              suspOffset = -0.16;
              cityAudio.playCollision();
              cityAudio.playHorn();

              const armorBonus = currentVehicle.isPersonal
                ? latestProfNow.upgrades.armor * 14
                : 0;
              const dur =
                currentVehicle.spec.durability +
                currentVehicle.wheelSpec.durabilityBonus +
                armorBonus;
              const dmgFactor = Math.max(0.35, 110 / Math.max(40, dur));
              const impact = Math.max(Math.abs(speed), ag.curSpeed * 0.6);
              const dmgLost = Math.max(3, impact * 1.45 * dmgFactor);
              currentVehicle.health = Math.max(0, currentVehicle.health - dmgLost);
              applyVehicleDamageVisuals(currentVehicle.rig, currentVehicle.health);
              if (Math.abs(speed) > 8.5) {
                crimeManager.addCrimeHeat(
                  ag.kind === 'police' ? 'Rammed Police Cruiser' : 'Reckless Ramming',
                  ag.kind === 'police' ? 28 : 12,
                  ag.kind === 'police' ? 2 : 1
                );
              }
              showToast(
                currentVehicle.health <= 8
                  ? 'Engine wrecked! Visit a Customs Garage to repair.'
                  : 'Watch out for traffic! Vehicle took impact damage.',
                2.5
              );
            }
            speed *= 0.25;
            ag.curSpeed = 0;
          }
        }

        // 4. Vehicle Hit-and-Run check on Pedestrians + Police/Combat AI Update
        if (!isOnFoot && Math.abs(speed) > 3.5) {
          for (let i = 0; i < pedAgents.length; i++) {
            const p = pedAgents[i];
            if (p.state === 'KO' || Math.abs(py - p.y) > 2.2) continue;
            const d = Math.hypot(px - p.x, pz - p.z);
            if (d < (currentVehicle.rig.isTwoWheeler ? 1.15 : 1.75)) {
              p.hp = 0;
              p.state = 'KO';
              p.koTimer = 15;
              crimeManager.spawnCashDrop(p.x, p.y, p.z, 40 + ((i * 17) % 60));
              cityAudio.playCollision();
              crimeManager.addCrimeHeat('Hit Civilian', 18, 1);
              alertNearbyPeds(px, py, pz, pedAgents, 24, false);
              showToast('Civilian hit! Police alerted!', 2.4);
            }
          }
        }

        const crimeRes = crimeManager.update({
          dt,
          elapsed,
          px,
          py,
          pz,
          playerHeading: heading,
          playerSpeed: speed,
          isOnFoot,
          playerFighting: playerMeleeTimer > 0 || fireCooldown > 0 || reloadTimer > 0,
          pedAgents,
          onPlayerDamaged: (dmg, source) => {
            if (bustedOrWastedState !== null || bustProtectionTimer > 0) return;

            const curArmor = profileRef.current.armorPct;
            const absorbed =
              curArmor > 0 ? Math.min(curArmor, dmg * 0.72) : 0;
            if (absorbed > 0) {
              const nextArmor = Math.max(0, curArmor - absorbed);
              profileRef.current = {
                ...profileRef.current,
                armorPct: nextArmor,
              };
              onUpdateProfileRef.current((prev) => ({
                ...prev,
                armorPct: Math.max(0, prev.armorPct - absorbed),
              }));
            }
            const hpLoss = Math.max(1, dmg - absorbed);
            playerHp = Math.max(0, playerHp - hpLoss);
            playerHitTimer = 0.28;
            cameraShakeTimer = 0.2;
            if (isOnFoot && (source === 'PED' || source === 'COP') && playerMeleeTimer <= 0.1) {
              speed = -2.2;
            }
            if (source === 'CRUISER') {
              cityAudio.playCollision();
              if (!isOnFoot) {
                currentVehicle.health = Math.max(0, currentVehicle.health - 7);
                applyVehicleDamageVisuals(currentVehicle.rig, currentVehicle.health);
              }
            } else if (source === 'COP_SHOT') {
              cityAudio.playGunshot('pistol');
            } else {
              cityAudio.playPunch(true);
            }
            if (playerHp <= 0 && bustedOrWastedState === null) {
              const fine = isFreeRide
                ? 0
                : Math.min(profileRef.current.coins, 120);
              triggerBustedOrWasted('WASTED', fine, 'Metro City Hospital');
            }
          },
          onCashCollected: (amount) => {
            cityAudio.playCashPickup();
            earningsSoFar += amount;
            onUpdateProfileRef.current((prev) => ({
              ...prev,
              coins: prev.coins + amount,
            }));
            showToast(`Picked up +₹${amount} street cash!`, 2.0);
          },
          onSnitchCalledPolice: () => {
            showToast('Witness called 100 Police! Wanted level raised!', 2.6);
          },
          onWantedStarDropped: (newStars) => {
            showToast(`Losing police heat... ${newStars}★ remaining`, 2.2);
          },
          onWantedCleared: () => {
            showToast('Evaded the police! Wanted stars cleared.', 2.8);
          },
          onBusted: () => {
            if (bustedOrWastedState !== null || bustProtectionTimer > 0) return;
            const fine = isFreeRide
              ? 0
              : Math.min(
                  profileRef.current.coins,
                  100 + wantedStarsLive * 50
                );
            triggerBustedOrWasted('BUSTED', fine, 'Central Police HQ');
          },
        });
        wantedStarsLive = crimeRes.wantedStars;
        wantedEvadeLive = crimeRes.evadeSec;
        bustedProgLive = crimeRes.bustedProgress;
        cityAudio.setPoliceSiren(
          !pausedRef.current &&
            !cutsceneState &&
            !finishTriggered &&
            bustedOrWastedState === null &&
            (wantedStarsLive > 0 ||
              (!isOnFoot &&
                Boolean(currentVehicle.rig.isPoliceCruiser) &&
                playerPoliceSirenOn)),
          elapsed
        );

        // 5. Rain Particle Motion
        if (world.rainPoints.visible) {
          world.rainPoints.position.set(px, 0, pz);
          const rp = world.rainPositions;
          for (let i = 0; i < rp.length; i += 3) {
            rp[i + 1] -= 26 * dt;
            if (rp[i + 1] < 0) rp[i + 1] = 24;
          }
          world.rainPoints.geometry.attributes.position.needsUpdate = true;
        }

        // 6. Active Target POI, Story Objectives, Pickup/Dropoff, Fuel & Garage
        let currentStoryObj: StoryObjective | null =
          storyChapter ? storyChapter.objectives[storyObjIdx] ?? null : null;
        let activeStoryRivalsLeft = 0;
        let nearestStoryUnit = null;
        let activeHeatCount = 0;

        const advanceStoryObjective = () => {
          if (!storyChapter || !storyDirector) return;
          storyObjIdx += 1;
          const nextObj = storyChapter.objectives[storyObjIdx] ?? null;
          if (!nextObj) {
            // Launch Finale / Outro Cutscene!
            speed = 0;
            cityAudio.updateEngineRpm(0, false);
            storyDirector.syncObjective(null, px, pz);
            cutsceneState = {
              cutscene: storyChapter.outroCutscene,
              phase: 'OUTRO',
              beatIdx: 0,
              beatTimer: 0,
            };
            setCutsceneUi({
              cutscene: storyChapter.outroCutscene,
              beatIdx: 0,
            });
          } else {
            storyDirector.syncObjective(nextObj, px, pz);
            showToast(nextObj.hint, 4.5);
          }
        };

        if (storyChapter && storyDirector && currentStoryObj) {
          const dirRes = storyDirector.update({
            dt,
            elapsed,
            px,
            py,
            pz,
            playerSpeed: speed,
            isOnFoot,
            playerRadius: isOnFoot
              ? 0.5
              : currentVehicle.rig.isTwoWheeler
              ? 0.9
              : 1.55,
            onRivalHit: (remaining, disabledNow) => {
              collisionsCount += 1;
              cityAudio.playCollision();
              cityAudio.playHorn();
              speed *= 0.55;
              if (disabledNow) {
                if (remaining <= 0) {
                  cityAudio.playDeliver();
                  showToast('All rival vehicles neutralized!', 3.0);
                  advanceStoryObjective();
                } else {
                  showToast(
                    `Rival disabled! ${remaining} target${remaining > 1 ? 's' : ''} remaining.`,
                    3.0
                  );
                }
              } else {
                showToast('Solid ram! Hit that rival vehicle again!', 2.2);
              }
            },
            onPoliceBump: () => {
              if (collisionCooldown <= 0) {
                collisionCooldown = 1.0;
                collisionsCount += 1;
                suspOffset = -0.14;
                cityAudio.playCollision();
                speed *= 0.45;
                showToast('Police cruiser rammed you! Shake them off!', 2.2);
              }
            },
          });
          activeStoryRivalsLeft = dirRes.activeTargetsRemaining;
          nearestStoryUnit = dirRes.nearestUnit;
          activeHeatCount = storyDirector.units.filter(
            (u) => !u.disabled
          ).length;
          currentStoryObj = storyChapter.objectives[storyObjIdx] ?? null;
        }

        // Auto-clear Skyway checkpoint when speeding onto elevated highway
        if (
          storyChapter &&
          currentStoryObj &&
          currentStoryObj.kind === 'ESCAPE_PURSUIT' &&
          currentStoryObj.targetY !== undefined &&
          currentStoryObj.targetY > 4.0 &&
          py > 4.2 &&
          Math.hypot(px - currentStoryObj.targetX, pz - currentStoryObj.targetZ) <= 32
        ) {
          cityAudio.playPickup();
          advanceStoryObjective();
          currentStoryObj = storyChapter.objectives[storyObjIdx] ?? null;
        }

        const storyPoi: CityPOI | null =
          storyChapter && currentStoryObj
            ? {
                id: currentStoryObj.id,
                name:
                  currentStoryObj.kind === 'INTERCEPT_TARGETS' && nearestStoryUnit
                    ? 'Rival Vehicle Target'
                    : currentStoryObj.locationName,
                type:
                  currentStoryObj.pursuitMode === 'POLICE'
                    ? 'FUEL'
                    : currentStoryObj.kind === 'BREACH_ON_FOOT'
                    ? 'PICKUP'
                    : 'DROPOFF',
                neighborhood: 'dadar_bazaar',
                x:
                  currentStoryObj.kind === 'INTERCEPT_TARGETS' && nearestStoryUnit
                    ? nearestStoryUnit.x
                    : currentStoryObj.targetX,
                z:
                  currentStoryObj.kind === 'INTERCEPT_TARGETS' && nearestStoryUnit
                    ? nearestStoryUnit.z
                    : currentStoryObj.targetZ,
                roadX: currentStoryObj.targetX,
                roadZ: currentStoryObj.targetZ,
                districtLabel: storyChapter.districtName,
              }
            : null;

        const targetPoi: CityPOI | null = storyPoi
          ? storyPoi
          : isFreeRide
          ? freeRideTargetRef.current
          : activeStop
          ? activeStop.pickedUp
            ? activeStop.dropoff
            : activeStop.pickup
          : null;

        world.poiRings.forEach((ring, id) => {
          const mat = ring.material as THREE.MeshBasicMaterial;
          const poi = CITY_POIS.find((p) => p.id === id);
          if (targetPoi && id === targetPoi.id) {
            mat.opacity = 0.75 + Math.sin(elapsed * 5) * 0.2;
          } else if (
            poi?.type === 'FUEL' ||
            poi?.type === 'GARAGE' ||
            poi?.type === 'WEAPON_SHOP'
          ) {
            mat.opacity = 0.6;
          } else {
            mat.opacity = 0;
          }
        });

        if (targetPoi) {
          beaconMesh.visible = true;
          const beaconBaseY =
            storyChapter && currentStoryObj?.targetY !== undefined
              ? currentStoryObj.targetY
              : targetPoi.id === 'drop_underground_parking'
              ? -4.1
              : 0;
          beaconMesh.position.set(targetPoi.x, beaconBaseY + 7, targetPoi.z);
          beaconMesh.rotation.y += dt * 1.2;
          beaconMat.color.setHex(
            targetPoi.type === 'PICKUP'
              ? 0xf59e0b
              : targetPoi.type === 'DROPOFF'
              ? 0x10b981
              : targetPoi.type === 'GARAGE'
              ? 0xa855f7
              : 0x38bdf8
          );
        } else {
          beaconMesh.visible = false;
        }

        const nav = targetPoi
          ? computeCityNavigation(
              px,
              pz,
              heading,
              targetPoi.x,
              targetPoi.z,
              targetPoi.name
            )
          : {
              waypoints: [],
              distanceMeters: 0,
              instruction: 'Cruise freely across the city',
            };

        const ptsCount = Math.min(MAX_NAV_PTS, nav.waypoints.length);
        for (let i = 0; i < ptsCount; i++) {
          navLinePos[i * 3] = nav.waypoints[i].x;
          navLinePos[i * 3 + 1] = 0.16;
          navLinePos[i * 3 + 2] = nav.waypoints[i].z;
        }
        navGeo.attributes.position.needsUpdate = true;
        navGeo.setDrawRange(0, ptsCount);

        mapSnapRef.current = {
          x: px,
          z: pz,
          heading,
          targetPoiId: targetPoi?.id ?? null,
          waypoints: nav.waypoints,
        };

        // Check nearest enterable or hijackable vehicle prompt while on foot
        let enterPrompt: string | null = null;
        if (isOnFoot) {
          let closestV: WorldVehicle | null = null;
          let minD = 5.8;
          for (const v of worldVehicles) {
            const d = Math.hypot(v.x - px, v.z - pz);
            if (d < minD && Math.abs(v.y - py) < 2.6) {
              minD = d;
              closestV = v;
            }
          }
          let closestT: TrafficAgent | null = null;
          let minTD = 6.8;
          for (const ag of trafficAgents) {
            const d = Math.hypot(
              ag.mesh.position.x - px,
              ag.mesh.position.z - pz
            );
            if (d < minTD && Math.abs(ag.mesh.position.y - py) < 2.6) {
              minTD = d;
              closestT = ag;
            }
          }
          let closestC: (typeof crimeManager.cruisers)[number] | null = null;
          let minCD = 6.8;
          for (const c of crimeManager.cruisers) {
            if (!c.active) continue;
            const d = Math.hypot(c.x - px, c.z - pz);
            if (d < minCD && Math.abs(c.y - py) < 2.6) {
              minCD = d;
              closestC = c;
            }
          }
          let closestSC: NonNullable<typeof storyDirector>['units'][number] | null = null;
          let minSCD = 6.8;
          if (storyDirector) {
            for (const u of storyDirector.units) {
              if (u.role !== 'POLICE' || u.disabled) continue;
              const d = Math.hypot(u.x - px, u.z - pz);
              if (d < minSCD && Math.abs(u.y - py) < 2.6) {
                minSCD = d;
                closestSC = u;
              }
            }
          }

          let closestRBC = false;
          let minRBCD = 6.8;
          if (Math.abs(py) < 2.6) {
            for (const rb of crimeManager.roadblocks) {
              if (!rb.active) continue;
              const cosH = Math.cos(rb.heading);
              const sinH = Math.sin(rb.heading);
              for (const [lx, lz] of [
                [-2.55, 0.35],
                [2.55, -0.35],
              ] as const) {
                const d = Math.hypot(
                  rb.x + lx * cosH + lz * sinH - px,
                  rb.z - lx * sinH + lz * cosH - pz
                );
                if (d < minRBCD) {
                  minRBCD = d;
                  closestRBC = true;
                }
              }
            }
          }

          let bestPromptDist = Infinity;
          if (closestV && minD < bestPromptDist) {
            bestPromptDist = minD;
            enterPrompt = `Press F · Enter ${closestV.spec.name}`;
          }
          if (closestT && minTD < bestPromptDist) {
            bestPromptDist = minTD;
            const hijackedSpec = mapTrafficKindToVehicleSpec(closestT.kind).spec;
            enterPrompt = `Press F · Hijack ${hijackedSpec.name}`;
          }
          if (closestC && minCD < bestPromptDist) {
            bestPromptDist = minCD;
            enterPrompt = 'Press F · Hijack Police Cruiser';
          }
          if (closestSC && minSCD < bestPromptDist) {
            bestPromptDist = minSCD;
            enterPrompt = 'Press F · Hijack Police Cruiser';
          }
          if (closestRBC && minRBCD < bestPromptDist) {
            enterPrompt = 'Press F · Hijack Police Cruiser';
          }
        }

        // Determine nearby interactable zone (Story Objective, Delivery Target, Garage, Weapon Shop, or Fuel)
        let prompt: {
          label: string;
          kind: 'PICKUP' | 'DROPOFF' | 'FUEL' | 'GARAGE' | 'WEAPON_SHOP';
        } | null = null;
        let nearStoryReady = false;
        let nearFuelStation = false;
        let nearGaragePoi: CityPOI | null = null;
        let nearWeaponShopPoi: CityPOI | null = null;

        if (
          storyChapter &&
          currentStoryObj &&
          currentStoryObj.kind !== 'INTERCEPT_TARGETS' &&
          Math.hypot(
            px - currentStoryObj.targetX,
            pz - currentStoryObj.targetZ
          ) <= (currentStoryObj.kind === 'ESCAPE_PURSUIT' ? 13 : 10.5)
        ) {
          const depthMismatch =
            currentStoryObj.targetY !== undefined &&
            currentStoryObj.targetY < -1.5 &&
            py > -1.5;

          if (depthMismatch) {
            prompt = {
              label: 'Drive down Underground Ramp (-1 Level)',
              kind: 'FUEL',
            };
          } else if (currentStoryObj.requireOnFoot && !isOnFoot) {
            prompt = {
              label: `Press F to exit vehicle & approach ${currentStoryObj.locationName}`,
              kind: 'PICKUP',
            };
          } else {
            nearStoryReady = true;
            prompt = {
              label: `Press E · ${currentStoryObj.locationName}`,
              kind:
                currentStoryObj.kind === 'ESCAPE_PURSUIT'
                  ? 'DROPOFF'
                  : 'PICKUP',
            };
          }
        } else if (
          targetPoi &&
          Math.hypot(px - targetPoi.x, pz - targetPoi.z) <= 10.5 &&
          !isFreeRide &&
          !storyChapter &&
          activeStop
        ) {
          prompt = activeStop.pickedUp
            ? {
                label: `Press E · Deliver to ${activeStop.customerName}`,
                kind: 'DROPOFF',
              }
            : {
                label: `Press E · Collect ${activeStop.dish}`,
                kind: 'PICKUP',
              };
        } else {
          for (const poi of CITY_POIS) {
            if (
              poi.type === 'WEAPON_SHOP' &&
              Math.hypot(px - poi.x, pz - poi.z) <= 10.5
            ) {
              nearWeaponShopPoi = poi;
              prompt = {
                label: `Press E · Enter ${poi.name}`,
                kind: 'WEAPON_SHOP',
              };
              break;
            }
            if (
              poi.type === 'GARAGE' &&
              Math.hypot(px - poi.x, pz - poi.z) <= 11.5
            ) {
              nearGaragePoi = poi;
              prompt = {
                label: `Press E · Enter ${poi.name}`,
                kind: 'GARAGE',
              };
              break;
            }
            if (
              poi.type === 'FUEL' &&
              !isOnFoot &&
              Math.hypot(px - poi.x, pz - poi.z) <= 11 &&
              currentVehicle.fuel < currentVehicle.fuelMax * 0.95
            ) {
              nearFuelStation = true;
              prompt = {
                label: isFreeRide
                  ? 'Press E · Free Fuel Top-Up'
                  : 'Press E · Refuel Tank (₹20)',
                kind: 'FUEL',
              };
              break;
            }
          }
        }

        // Process E / Interact trigger
        if (interactTriggerRef.current) {
          interactTriggerRef.current = false;
          if (isOnFoot) {
            interactAnimTimer = 0.6;
          }

          if (nearStoryReady && storyChapter && currentStoryObj) {
            cityAudio.playPickup();
            advanceStoryObjective();
          } else if (
            prompt?.kind === 'PICKUP' &&
            activeStop &&
            !activeStop.pickedUp
          ) {
            activeStop.pickedUp = true;
            currentVehicle.rig.tiffinPackage.visible = true;
            cityAudio.playPickup();
            showToast(
              `Tiffin stowed! Deliver ${activeStop.dish} to ${activeStop.dropoff.name}.`,
              4
            );
          } else if (
            prompt?.kind === 'DROPOFF' &&
            activeStop &&
            activeStop.pickedUp
          ) {
            activeStop.delivered = true;
            for (const v of worldVehicles) {
              v.rig.tiffinPackage.visible = false;
            }
            cityAudio.playDeliver();
            if (Math.abs(speed) * 3.6 < 10) {
              perfectParkCount += 1;
            }

            if (currentStopIdx + 1 < stops.length) {
              currentStopIdx += 1;
              earningsSoFar += Math.round(mission!.basePay / stops.length);
              showToast(
                `Delivered! Next pickup: ${stops[currentStopIdx].pickup.name}`,
                4
              );
            } else {
              finishTriggered = true;
              cityAudio.stopContinuous();
              const timeBonus = Math.round(
                timeRemaining * 1.4 * (1 + activeBox.heatBonusPct / 100)
              );
              const safeDrivingBonus =
                collisionsCount === 0
                  ? 90
                  : collisionsCount === 1
                  ? 40
                  : 0;
              const perfectParkingBonus = perfectParkCount * 45;
              const totalCoinsEarned =
                mission!.basePay +
                timeBonus +
                safeDrivingBonus +
                perfectParkingBonus;
              const rating = Number(
                Math.max(
                  3.0,
                  Math.min(
                    5.0,
                    5.0 - collisionsCount * 0.25 - (timeRemaining < 10 ? 0.3 : 0)
                  )
                ).toFixed(1)
              );

              onFinishMissionRef.current({
                missionTitle: mission!.title,
                category: mission!.category,
                completed: true,
                timeTakenSec: timeElapsed,
                timeRemainingSec: timeRemaining,
                distanceMeters: Math.round(distanceMeters),
                customerRating: rating,
                basePayment: mission!.basePay,
                timeBonus,
                safeDrivingBonus,
                perfectParkingBonus,
                totalCoinsEarned,
                xpGained:
                  mission!.xpReward + (collisionsCount === 0 ? 35 : 0),
                collisionsCount,
              });
              return;
            }
          } else if (prompt?.kind === 'WEAPON_SHOP' && nearWeaponShopPoi) {
            speed = 0;
            cityAudio.updateEngineRpm(0, false);
            cityAudio.playUiClick();
            setWeaponShopModal({ shopName: nearWeaponShopPoi.name });
          } else if (prompt?.kind === 'GARAGE' && nearGaragePoi) {
            speed = 0;
            cityAudio.updateEngineRpm(0, false);
            cityAudio.playUiClick();
            setGarageModal({
              garageName: nearGaragePoi.name,
              vehicleName: currentVehicle.spec.name,
              vehicleCategory: currentVehicle.spec.category,
              healthPct: currentVehicle.health,
              fuelPct: (currentVehicle.fuel / currentVehicle.fuelMax) * 100,
              isPersonal: currentVehicle.isPersonal,
            });
          } else if (prompt?.kind === 'FUEL' && nearFuelStation) {
            if (isFreeRide || storyChapter || onSpendFuelCoinsRef.current(20)) {
              currentVehicle.fuel = currentVehicle.fuelMax;
              cityAudio.playRefuel();
              showToast('Tank filled to 100%!', 2.5);
            } else {
              showToast('Not enough coins for fuel (₹20)!', 2.5);
            }
          }
        }

        // 7. Smooth 3rd-Person Chase Camera (Adapts smoothly for On-Foot, Bike, and Cars!)
        const chaseDist = isOnFoot
          ? 4.2
          : (currentVehicle.rig.isTwoWheeler ? 6.6 : 7.8) +
            Math.min(2.0, Math.abs(speed) * 0.075);
        const chaseHeight =
          py +
          (py < -1.5
            ? 2.3
            : isOnFoot
            ? 2.25
            : 3.3 + Math.min(0.6, Math.abs(speed) * 0.02));

        _camTarget.set(
          px - Math.sin(heading) * chaseDist,
          chaseHeight,
          pz - Math.cos(heading) * chaseDist
        );
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _camTarget.x,
          6.8,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _camTarget.y,
          7.8,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _camTarget.z,
          6.8,
          dt
        );

        const shakeX =
          cameraShakeTimer > 0 ? Math.sin(elapsed * 55) * 0.12 : 0;
        const shakeY =
          cameraShakeTimer > 0 ? Math.cos(elapsed * 64) * 0.08 : 0;
        _camLookAt.set(
          px + Math.sin(heading) * (isOnFoot ? 2.4 : 4.5) + shakeX,
          py + (isOnFoot ? 1.25 : 1.15) + shakeY,
          pz + Math.cos(heading) * (isOnFoot ? 2.4 : 4.5)
        );
        camera.lookAt(_camLookAt);

        const targetFov = isOnFoot
          ? 52
          : 56 + Math.min(13, Math.abs(speed) * 0.42);
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }

        // 8. Draw Minimap & Throttle React HUD Updates
        drawMinimap(targetPoi, nav.waypoints);
        hudTimer += dt;
        if (hudTimer >= 0.09) {
          hudTimer = 0;
          const liveRating = Number(
            Math.max(3.2, 5.0 - collisionsCount * 0.25).toFixed(1)
          );
          const hh = Math.floor(timeOfDayHours) % 24;
          const mm = Math.floor((timeOfDayHours % 1) * 60);
          const clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(
            2,
            '0'
          )}`;
          const activeStoryObj = storyChapter
            ? storyChapter.objectives[storyObjIdx] ?? null
            : null;
          const activeAmmoNow =
            profileRef.current.weaponAmmo[profileRef.current.equippedWeaponId] ?? {
              mag: 0,
              reserve: 0,
            };
          setHudState({
            stopIndex: currentStopIdx,
            pickedUp: activeStop?.pickedUp ?? false,
            timeRemaining,
            speedKmh: Math.abs(speed) * 3.6,
            fuelPct: (currentVehicle.fuel / currentVehicle.fuelMax) * 100,
            vehicleHealthPct: currentVehicle.health,
            playerHealthPct: playerHp,
            staminaPct: playerStamina,
            isReloading: reloadTimer > 0,
            magAmmo: activeAmmoNow.mag,
            reserveAmmo: activeAmmoNow.reserve,
            isPoliceVehicle: Boolean(currentVehicle.rig.isPoliceCruiser),
            policeSirenOn: playerPoliceSirenOn,
            wantedStars: wantedStarsLive,
            wantedEvadeSec: wantedEvadeLive,
            bustedProgress: bustedProgLive,
            bustedOrWasted: bustedOrWastedState,
            isOnFoot,
            vehicleName: currentVehicle.spec.name,
            vehicleCategory: currentVehicle.spec.category,
            canEnterPrompt: enterPrompt,
            earningsSoFar,
            customerRating: liveRating,
            districtLabel: getCityDistrictLabel(px, pz, py),
            clockLabel,
            navInstruction: nav.instruction,
            distanceMeters: nav.distanceMeters,
            storyBanner:
              storyChapter && activeStoryObj
                ? {
                    chapterNumber: storyChapter.chapterNumber,
                    chapterTitle: storyChapter.title,
                    objectiveIndex: storyObjIdx,
                    totalObjectives: storyChapter.objectives.length,
                    objectiveLabel:
                      activeStoryObj.kind === 'INTERCEPT_TARGETS'
                        ? `${activeStoryObj.label} (${activeStoryRivalsLeft} left)`
                        : activeStoryObj.label,
                    objectiveHint: activeStoryObj.hint,
                    heatCount: activeHeatCount,
                  }
                : null,
            interactPrompt: prompt,
            toastMessage: toastMsg,
          });
        }
      } else {
        cityAudio.setPoliceSiren(false, elapsed);
        if (bustedOrWastedState !== null) {
          hudTimer += dt;
          if (hudTimer >= 0.09) {
            hudTimer = 0;
            setHudState((prev) => ({
              ...prev,
              playerHealthPct: playerHp,
              wantedStars: wantedStarsLive,
              bustedOrWasted: bustedOrWastedState,
            }));
          }
        }
      }

      renderer.render(scene, camera);
      if (!firstFrameRendered) {
        firstFrameRendered = true;
        requestAnimationFrame(() => {
          if (!disposed) setIsWorldLoading(false);
        });
      }
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      cityAudio.stopContinuous();
      envTex.dispose();
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isFreeRide, mission, storyChapter]);

  const ownedPersonalVehicles = BIKES_CATALOG.filter((b) =>
    profile.ownedBikes.includes(b.id)
  );
  const ownedWheels = WHEEL_CATALOG.filter((w) =>
    profile.ownedWheels.includes(w.id)
  );

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950">
      {/* Isolated 3D City Viewport */}
      <div
        ref={mountRef}
        onMouseDown={(e) => {
          if (pausedRef.current || cutsceneUi) return;
          if (e.button === 0) meleeTriggerRef.current = 'PUNCH';
          else if (e.button === 2) meleeTriggerRef.current = 'KICK';
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 z-0"
      />

      {/* World Loading Overlay */}
      {isWorldLoading && (
        <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-3 text-center px-6">
          <div className="w-10 h-10 rounded-full border-4 border-amber-400 border-t-transparent animate-spin" />
          <div className="font-display text-lg font-extrabold text-white tracking-wide">
            Loading Metro City...
          </div>
          <p className="text-xs text-slate-400">
            Streaming streets, vehicles &amp; district lights
          </p>
        </div>
      )}

      {/* Cutscene Letterbox Overlay (hides normal HUD while playing cinematics) */}
      {cutsceneUi && hudState.bustedOrWasted === null && (
        <CutsceneOverlay
          cutscene={cutsceneUi.cutscene}
          beatIndex={cutsceneUi.beatIdx}
          onAdvanceBeat={() => {
            cutsceneControlRef.current = 'NEXT';
          }}
          onSkip={() => {
            cutsceneControlRef.current = 'SKIP';
          }}
        />
      )}

      {/* Live Gameplay HUD */}
      {(!cutsceneUi || hudState.bustedOrWasted !== null) && (
        <GameplayHUD3D
          isFreeRide={isFreeRide}
          mission={mission}
          storyBanner={hudState.storyBanner}
          currentStopIndex={hudState.stopIndex}
          timeRemaining={hudState.timeRemaining}
          speedKmh={hudState.speedKmh}
          fuelPct={hudState.fuelPct}
          vehicleHealthPct={hudState.vehicleHealthPct}
          playerHealthPct={hudState.playerHealthPct}
          armorPct={profile.armorPct}
          staminaPct={hudState.staminaPct}
          coins={profile.coins}
          equippedWeaponId={profile.equippedWeaponId}
          weaponMagAmmo={
            profile.weaponAmmo[profile.equippedWeaponId]?.mag ?? hudState.magAmmo
          }
          weaponReserveAmmo={
            profile.weaponAmmo[profile.equippedWeaponId]?.reserve ??
            hudState.reserveAmmo
          }
          isReloading={hudState.isReloading}
          ownedWeapons={profile.ownedWeapons}
          wantedStars={hudState.wantedStars}
          wantedEvadeSec={hudState.wantedEvadeSec}
          bustedProgress={hudState.bustedProgress}
          bustedOrWasted={hudState.bustedOrWasted}
          isOnFoot={hudState.isOnFoot}
          isPoliceVehicle={hudState.isPoliceVehicle}
          policeSirenOn={hudState.policeSirenOn}
          vehicleName={hudState.vehicleName}
          vehicleCategory={hudState.vehicleCategory}
          canEnterPrompt={hudState.canEnterPrompt}
          earningsSoFar={hudState.earningsSoFar}
          customerRating={hudState.customerRating}
          weather={weather}
          districtLabel={hudState.districtLabel}
          clockLabel={hudState.clockLabel}
          navInstruction={hudState.navInstruction}
          distanceMeters={hudState.distanceMeters}
          interactPrompt={hudState.interactPrompt}
          toastMessage={hudState.toastMessage}
          isPaused={isPaused}
          showMobileControls={profile.showMobileControls}
          minimapCanvasRef={minimapCanvasRef}
          onInteract={() => {
            interactTriggerRef.current = true;
          }}
          onMeleeAttack={(kind) => {
            meleeTriggerRef.current = kind;
          }}
          onSelectWeapon={(weaponId) => {
            selectWeaponTriggerRef.current = weaponId;
          }}
          onCycleWeapon={() => {
            cycleWeaponTriggerRef.current = true;
          }}
          onReloadWeapon={() => {
            reloadTriggerRef.current = true;
          }}
          onToggleSiren={() => {
            toggleSirenTriggerRef.current = true;
          }}
          onDismissBustWaste={() => {
            inputRef.current.up = false;
            inputRef.current.down = false;
            inputRef.current.left = false;
            inputRef.current.right = false;
            inputRef.current.brake = false;
            inputRef.current.sprint = false;
            inputRef.current.jump = false;
            dismissBustWasteTriggerRef.current = true;
            setIsPaused(false);
            setHudState((prev) => ({
              ...prev,
              bustedOrWasted: null,
              wantedStars: 0,
              wantedEvadeSec: 0,
              bustedProgress: 0,
              playerHealthPct: 100,
              staminaPct: 100,
            }));
          }}
          onToggleEnterExit={() => {
            enterExitTriggerRef.current = true;
          }}
          onToggleMap={() => setMapOpen((prev) => !prev)}
          onTogglePause={() => setIsPaused((prev) => !prev)}
          onRestart={() => {
            inputRef.current.up = false;
            inputRef.current.down = false;
            inputRef.current.left = false;
            inputRef.current.right = false;
            inputRef.current.brake = false;
            inputRef.current.sprint = false;
            inputRef.current.jump = false;
            inputRef.current.horn = false;
            setIsPaused(false);
            setMapOpen(false);
            setGarageModal(null);
            setWeaponShopModal(null);
            pausedRef.current = false;
            instantRestartTriggerRef.current = true;
            setHudState((prev) => ({
              ...prev,
              bustedOrWasted: null,
              wantedStars: 0,
              wantedEvadeSec: 0,
              bustedProgress: 0,
              playerHealthPct: 100,
              vehicleHealthPct: 100,
              staminaPct: 100,
              isOnFoot: false,
            }));
          }}
          onExitToMenu={onExitToMenu}
          onCycleWeather={handleCycleWeather}
          onControlInput={handleControlInput}
        />
      )}

      {/* Functional In-World Customs Garage Overlay */}
      {garageModal && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inworld-garage-title"
        >
          <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-purple-500/40 p-6 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-purple-300 text-xs font-extrabold uppercase tracking-wider">
                  <Wrench className="w-4 h-4" />
                  <span>CUSTOMS GARAGE BAY</span>
                </div>
                <h2
                  id="inworld-garage-title"
                  className="font-display text-2xl font-extrabold text-white mt-0.5"
                >
                  {garageModal.garageName}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Active: {garageModal.vehicleName} ({garageModal.vehicleCategory}) · Balance: ₹
                  {profile.coins}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGarageModal(null)}
                aria-label="Close garage"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Repair & Refuel Section */}
            <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Body & Engine Condition
                  </span>
                  <span className="font-tabular text-white">
                    {Math.round(garageModal.healthPct)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      garageModal.healthPct > 60
                        ? 'bg-emerald-400'
                        : garageModal.healthPct > 30
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.round(garageModal.healthPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-bold pt-1">
                  <span className="text-amber-300 flex items-center gap-1.5">
                    <Fuel className="w-4 h-4" />
                    Fuel Level
                  </span>
                  <span className="font-tabular text-white">
                    {Math.round(garageModal.fuelPct)}%
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const repairCost = isFreeRide ? 0 : 50;
                  if (repairCost > 0 && !onSpendFuelCoins(repairCost)) {
                    return;
                  }
                  pendingGarageActionRef.current = { type: 'REPAIR' };
                  setGarageModal((prev) =>
                    prev ? { ...prev, healthPct: 100, fuelPct: 100 } : null
                  );
                }}
                disabled={!isFreeRide && profile.coins < 50}
                className="arcade-btn px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 border-b-[4px] border-emerald-800 text-slate-950 font-extrabold text-xs uppercase tracking-wide shrink-0 cursor-pointer"
              >
                {isFreeRide
                  ? 'Free Full Repair & Fuel'
                  : 'Repair & Fuel (₹50)'}
              </button>
            </div>

            {/* Swap Owned Vehicle Live */}
            <div className="space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Car className="w-4 h-4 text-sky-400" />
                <span>Swap Owned Vehicle</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ownedPersonalVehicles.map((v) => {
                  const isActive = profile.activeBikeId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        onUpdateProfile((prev) => ({
                          ...prev,
                          activeBikeId: v.id,
                          activeBikeColor: v.defaultColor,
                        }));
                        pendingGarageActionRef.current = {
                          type: 'REBUILD_PERSONAL',
                          bikeId: v.id,
                        };
                        setGarageModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                vehicleName: v.name,
                                vehicleCategory: v.category,
                                healthPct: 100,
                                fuelPct: 100,
                                isPersonal: true,
                              }
                            : null
                        );
                      }}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-purple-500/15 border-purple-400 text-white'
                          : 'bg-slate-800/70 border-slate-700 hover:border-slate-500 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm truncate">
                          {v.name}
                        </span>
                        {isActive && (
                          <Check className="w-4 h-4 text-purple-300 shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-sky-300">
                        {v.category} · {v.topSpeedKmh} km/h
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Paint & Wheels */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block">
                  Quick Respray
                </span>
                <div className="flex flex-wrap gap-2">
                  {BIKE_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      onClick={() => {
                        onUpdateProfile((prev) => ({
                          ...prev,
                          activeBikeColor: sw.hex,
                        }));
                        pendingGarageActionRef.current = {
                          type: 'REPAINT',
                          colorHex: sw.hex,
                        };
                      }}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                        profile.activeBikeColor === sw.hex
                          ? 'border-white scale-110'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block">
                  Owned Rims
                </span>
                <div className="flex flex-wrap gap-2">
                  {ownedWheels.map((wh) => (
                    <button
                      key={wh.id}
                      type="button"
                      onClick={() => {
                        onUpdateProfile((prev) => ({
                          ...prev,
                          activeWheelId: wh.id,
                        }));
                        pendingGarageActionRef.current = {
                          type: 'REBUILD_PERSONAL',
                          wheelId: wh.id,
                        };
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        profile.activeWheelId === wh.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {wh.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGarageModal(null)}
              className="arcade-btn w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              DRIVE OUT OF GARAGE
            </button>
          </div>
        </div>
      )}

      {/* Shakti Arms Weapon Shop Modal */}
      {weaponShopModal && (
        <WeaponShopModal
          shopName={weaponShopModal.shopName}
          profile={profile}
          onBuyWeapon={(w: WeaponSpec) => {
            if (profile.coins < w.price || profile.ownedWeapons.includes(w.id)) {
              return;
            }
            cityAudio.playShopPurchase();
            onUpdateProfile((prev) => ({
              ...prev,
              coins: prev.coins - w.price,
              ownedWeapons: [...prev.ownedWeapons, w.id],
              equippedWeaponId: w.id,
              weaponAmmo: {
                ...prev.weaponAmmo,
                [w.id]: {
                  mag: w.magSize,
                  reserve: Math.min(w.maxReserve, w.magSize * 3),
                },
              },
            }));
          }}
          onEquipWeapon={(weaponId) => {
            cityAudio.playUiClick();
            onUpdateProfile((prev) => ({ ...prev, equippedWeaponId: weaponId }));
          }}
          onBuyAmmo={(w: WeaponSpec) => {
            const pack = w.ammoPackCount || Math.max(w.magSize * 2, 12);
            const cur = profile.weaponAmmo[w.id] ?? { mag: w.magSize, reserve: 0 };
            if (profile.coins < w.ammoPackPrice || cur.reserve >= w.maxReserve) {
              return;
            }
            cityAudio.playShopPurchase();
            onUpdateProfile((prev) => ({
              ...prev,
              coins: prev.coins - w.ammoPackPrice,
              weaponAmmo: {
                ...prev.weaponAmmo,
                [w.id]: {
                  mag: prev.weaponAmmo[w.id]?.mag ?? w.magSize,
                  reserve: Math.min(
                    w.maxReserve,
                    (prev.weaponAmmo[w.id]?.reserve ?? 0) + pack
                  ),
                },
              },
            }));
          }}
          onBuyArmor={() => {
            if (profile.coins < ARMOR_VEST_PRICE || profile.armorPct >= 99) {
              return;
            }
            cityAudio.playShopPurchase();
            onUpdateProfile((prev) => ({
              ...prev,
              coins: prev.coins - ARMOR_VEST_PRICE,
              armorPct: 100,
            }));
          }}
          onClose={() => setWeaponShopModal(null)}
        />
      )}

      {/* Full Interactive City Map Modal (M key or Map button) */}
      {mapOpen && (
        <CityMapModal
          playerX={mapSnapRef.current.x}
          playerZ={mapSnapRef.current.z}
          playerHeadingRad={mapSnapRef.current.heading}
          targetPoiId={mapSnapRef.current.targetPoiId}
          waypoints={mapSnapRef.current.waypoints}
          isFreeRide={isFreeRide}
          onSelectFreeRidePin={(poi) => setFreeRideTarget(poi)}
          onClose={() => setMapOpen(false)}
        />
      )}
    </div>
  );
};
