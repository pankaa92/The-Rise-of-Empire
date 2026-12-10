import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowLeft,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Lock,
  User,
  Zap,
} from 'lucide-react';
import {
  BIKE_COLOR_SWATCHES,
  BIKES_CATALOG,
  BOX_CATALOG,
  CHARACTER_COLOR_SWATCHES,
  CHARACTER_SKIN_TONES,
  OUTFIT_CATALOG,
  WHEEL_CATALOG,
} from '../data/worldData';
import { cityAudio } from '../three/audioEngine';
import {
  buildProtagonistRig,
  ProtagonistAnimState,
  updateProtagonistAnimation,
} from '../three/characterRig';
import {
  attachRoomEnvironment,
  createConfiguredRenderer,
  detectSoftwareWebGL,
  disposeSceneResources,
  scheduleAfterDraw,
} from '../three/rendererUtils';
import { buildPlayerBikeRig } from '../three/vehicleModels';
import {
  BodyBuildId,
  ChainAccessoryId,
  CharacterAppearance,
  HairStyleId,
  PlayerProfile,
  ShoeStyleId,
  SunglassesStyleId,
  TopStyleId,
  WatchStyleId,
} from '../types/game';

interface Garage3DProps {
  profile: PlayerProfile;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
  onBack: () => void;
}

type StudioMode = 'vehicle' | 'character';
type VehicleTab = 'vehicles' | 'paint' | 'wheels' | 'tuning' | 'boxes';
type CharTab = 'look' | 'jackets' | 'jeans_shoes' | 'accessories';
type CategoryFilter = 'all' | 'two' | 'sport' | 'suv_sedan' | 'offroad';

export const Garage3D: React.FC<Garage3DProps> = ({
  profile,
  onUpdateProfile,
  onBack,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [studioMode, setStudioMode] = useState<StudioMode>('vehicle');
  const [selectedBikeId, setSelectedBikeId] = useState(profile.activeBikeId);
  const [vehicleTab, setVehicleTab] = useState<VehicleTab>('vehicles');
  const [charTab, setCharTab] = useState<CharTab>('look');
  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [charPose, setCharPose] = useState<ProtagonistAnimState>('IDLE');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const charPoseRef = useRef<ProtagonistAnimState>(charPose);
  charPoseRef.current = charPose;

  const previewBike =
    BIKES_CATALOG.find((b) => b.id === selectedBikeId) ?? BIKES_CATALOG[0];
  const activeBox =
    BOX_CATALOG.find((b) => b.id === profile.activeBoxId) ?? BOX_CATALOG[0];
  const activeOutfit =
    OUTFIT_CATALOG.find((o) => o.id === profile.activeOutfitId) ??
    OUTFIT_CATALOG[0];
  const activeWheel =
    WHEEL_CATALOG.find((w) => w.id === profile.activeWheelId) ??
    WHEEL_CATALOG[0];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createConfiguredRenderer(container, isSoftwareGl);
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.032);
    const envTex = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );

    const isCharMode = studioMode === 'character';
    const isFourWheel =
      previewBike.style === 'sports_car' ||
      previewBike.style === 'luxury_sedan' ||
      previewBike.style === 'suv' ||
      previewBike.style === 'supercar' ||
      previewBike.style === 'offroad';

    if (isCharMode) {
      camera.position.set(1.65, 1.55, 2.55);
    } else if (isFourWheel) {
      camera.position.set(3.8, 2.2, 4.4);
    } else {
      camera.position.set(2.8, 1.8, 3.1);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = isCharMode ? 1.5 : 2.2;
    controls.maxDistance = isCharMode ? 4.4 : 7.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, isCharMode ? 1.05 : 0.8, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = !isSoftwareGl && !isCharMode;
    controls.autoRotateSpeed = 1.0;

    // Showroom 3-point lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.78);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 2.3);
    key.position.set(5, 8, 5);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.4,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthRadius = isCharMode ? 1.15 : isFourWheel ? 2.6 : 1.95;
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(plinthRadius, plinthRadius + 0.18, 0.14, 40),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.25,
        metalness: 0.75,
      })
    );
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(plinthRadius - 0.08, plinthRadius, 44),
      new THREE.MeshBasicMaterial({
        color: isCharMode ? 0x38bdf8 : 0xf59e0b,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.145;
    scene.add(ring);

    const charRig = isCharMode ? buildProtagonistRig(profile.character) : null;
    if (charRig) {
      charRig.root.position.y = 0.14;
      scene.add(charRig.root);
    } else {
      const vehicleRig = buildPlayerBikeRig({
        style: previewBike.style,
        bodyColorHex:
          selectedBikeId === profile.activeBikeId
            ? profile.activeBikeColor
            : previewBike.defaultColor,
        boxSpec: activeBox,
        outfitSpec: activeOutfit,
        wheelSpec: activeWheel,
        characterAppearance: profile.character,
        maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
        enableSpotlight: false,
      });
      vehicleRig.root.position.y = 0.14;
      scene.add(vehicleRig.root);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (charRig) {
        updateProtagonistAnimation(charRig, charPoseRef.current, dt, elapsed, 0);
        if (charPoseRef.current === 'JUMP') {
          charRig.root.position.y = 0.14 + Math.abs(Math.sin(elapsed * 3.8)) * 0.42;
        } else {
          charRig.root.position.y = THREE.MathUtils.damp(
            charRig.root.position.y,
            0.14,
            12,
            dt
          );
        }
      }

      controls.update();
      renderer.render(scene, camera);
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
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    studioMode,
    previewBike,
    selectedBikeId,
    profile.activeBikeId,
    profile.activeBikeColor,
    profile.character,
    activeBox,
    activeOutfit,
    activeWheel,
  ]);

  const isBikeOwned = profile.ownedBikes.includes(previewBike.id);
  const isBikeActive = profile.activeBikeId === previewBike.id;

  const handleSelectOrBuyBike = () => {
    if (isBikeOwned) {
      cityAudio.playUiClick();
      onUpdateProfile((prev) => ({
        ...prev,
        activeBikeId: previewBike.id,
        activeBikeColor: previewBike.defaultColor,
      }));
      return;
    }
    if (
      profile.level >= previewBike.unlockLevel &&
      profile.coins >= previewBike.price
    ) {
      cityAudio.playPickup();
      onUpdateProfile((prev) => ({
        ...prev,
        coins: prev.coins - previewBike.price,
        ownedBikes: [...prev.ownedBikes, previewBike.id],
        activeBikeId: previewBike.id,
        activeBikeColor: previewBike.defaultColor,
      }));
    }
  };

  const upgradeCost = (lvl: number) => (lvl + 1) * 220;

  const buyUpgrade = (key: 'engine' | 'handling' | 'fuel' | 'armor') => {
    const cur = profile.upgrades[key];
    if (cur >= 5) return;
    const cost = upgradeCost(cur);
    if (profile.coins < cost) return;
    cityAudio.playPickup();
    onUpdateProfile((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      upgrades: {
        ...prev.upgrades,
        [key]: prev.upgrades[key] + 1,
      },
    }));
  };

  const updateChar = (patch: Partial<CharacterAppearance>) => {
    cityAudio.playUiClick();
    onUpdateProfile((prev) => ({
      ...prev,
      character: {
        ...prev.character,
        ...patch,
      },
    }));
  };

  const effectiveTopSpeed =
    previewBike.topSpeedKmh +
    profile.upgrades.engine * 6 +
    activeWheel.speedBonusKmh;
  const effectiveAccel = Math.min(
    100,
    previewBike.acceleration + profile.upgrades.engine * 4
  );
  const effectiveHandling = Math.min(
    100,
    previewBike.handling +
      profile.upgrades.handling * 4 +
      activeWheel.handlingBonus
  );
  const effectiveDurability = Math.min(
    100,
    previewBike.durability +
      profile.upgrades.armor * 6 +
      activeWheel.durabilityBonus
  );
  const effectiveFuel = previewBike.fuelCapacity + profile.upgrades.fuel * 20;

  const filteredVehicles = BIKES_CATALOG.filter((v) => {
    if (catFilter === 'all') return true;
    if (catFilter === 'two')
      return v.category === 'Scooter' || v.category === 'Motorcycle';
    if (catFilter === 'sport')
      return v.category === 'Sports Car' || v.category === 'Supercar';
    if (catFilter === 'suv_sedan')
      return v.category === 'Luxury Sedan' || v.category === 'SUV';
    return v.category === 'Off-Road';
  });

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0B1220] text-slate-50 select-none">
      {/* Isolated 3D Showroom Viewport */}
      <div ref={mountRef} className="absolute inset-0 z-0" />

      {/* Minimal Top Bar */}
      <header className="relative z-20 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 pointer-events-none">
        <button
          type="button"
          onClick={onBack}
          className="arcade-btn pointer-events-auto min-h-[42px] px-4 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 border-b-[3px] border-b-slate-950 text-white font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Main Menu</span>
        </button>

        {/* Studio Mode Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900/92 border border-slate-700 pointer-events-auto">
          <button
            type="button"
            onClick={() => setStudioMode('vehicle')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              studioMode === 'vehicle'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            <span>Vehicles ({profile.ownedBikes.length}/{BIKES_CATALOG.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('character')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              studioMode === 'character'
                ? 'bg-sky-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Character Studio</span>
          </button>
        </div>

        <div className="px-4 py-2 rounded-xl bg-slate-900/90 border border-white/10 font-tabular font-bold text-sm text-amber-400 flex items-center gap-1.5 pointer-events-auto">
          <Coins className="w-4 h-4" />
          <span>₹{profile.coins.toLocaleString()}</span>
        </div>
      </header>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(980px,95vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="px-4 py-1 rounded-t-xl bg-slate-900 border border-b-0 border-slate-700 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Customization Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && studioMode === 'vehicle' && (
          <div className="w-full bg-slate-900/95 border border-slate-700 rounded-2xl p-4 shadow-2xl space-y-3">
            {/* Tabs & Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['vehicles', 'Vehicles'],
                    ['paint', 'Paint'],
                    ['wheels', 'Wheels & Rims'],
                    ['tuning', 'Performance'],
                    ['boxes', 'Tiffin Boxes'],
                  ] as [VehicleTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVehicleTab(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      vehicleTab === key
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-extrabold text-white">
                    {previewBike.name}
                  </div>
                  <div className="text-[11px] text-amber-300">
                    {previewBike.category}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    !isBikeOwned &&
                    (profile.level < previewBike.unlockLevel ||
                      profile.coins < previewBike.price)
                  }
                  onClick={handleSelectOrBuyBike}
                  className={`arcade-btn min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-b-[3px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isBikeActive
                      ? 'bg-emerald-500 border-emerald-800 text-slate-950'
                      : isBikeOwned
                      ? 'bg-amber-400 border-amber-700 text-slate-950'
                      : 'bg-sky-500 border-sky-800 text-slate-950'
                  }`}
                >
                  {isBikeActive ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>EQUIPPED</span>
                    </>
                  ) : isBikeOwned ? (
                    <span>EQUIP RIDE</span>
                  ) : profile.level < previewBike.unlockLevel ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>UNLOCK LVL {previewBike.unlockLevel}</span>
                    </>
                  ) : (
                    <span>BUY ₹{previewBike.price}</span>
                  )}
                </button>
              </div>
            </div>

            {/* Stats Bar Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Top Speed</span>
                  <span className="font-tabular font-bold text-white">
                    {effectiveTopSpeed} km/h
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{
                      width: `${Math.min(100, (effectiveTopSpeed / 195) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Acceleration</span>
                  <span className="font-tabular font-bold text-white">
                    {effectiveAccel}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${effectiveAccel}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Handling</span>
                  <span className="font-tabular font-bold text-white">
                    {effectiveHandling}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${effectiveHandling}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Durability</span>
                  <span className="font-tabular font-bold text-white">
                    {effectiveDurability}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-purple-400"
                    style={{ width: `${effectiveDurability}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Fuel Tank</span>
                  <span className="font-tabular font-bold text-white">
                    {effectiveFuel} L
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-orange-400"
                    style={{
                      width: `${Math.min(100, (effectiveFuel / 350) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {vehicleTab === 'vehicles' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'All Categories'],
                      ['two', 'Scooters & Motorcycles'],
                      ['sport', 'Sports & Supercars'],
                      ['suv_sedan', 'Luxury Sedans & SUVs'],
                      ['offroad', 'Off-Road 4x4'],
                    ] as [CategoryFilter, string][]
                  ).map(([fk, fl]) => (
                    <button
                      key={fk}
                      type="button"
                      onClick={() => setCatFilter(fk)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        catFilter === fk
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-300 hover:text-white'
                      }`}
                    >
                      {fl}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-[145px] overflow-y-auto pr-1">
                  {filteredVehicles.map((bike) => {
                    const owned = profile.ownedBikes.includes(bike.id);
                    const selected = selectedBikeId === bike.id;
                    return (
                      <button
                        key={bike.id}
                        type="button"
                        onClick={() => setSelectedBikeId(bike.id)}
                        className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                          {bike.category}
                        </div>
                        <div className="text-xs font-bold text-white truncate">
                          {bike.name}
                        </div>
                        <div className="text-[11px] font-tabular text-amber-300 mt-0.5">
                          {owned
                            ? profile.activeBikeId === bike.id
                              ? 'Equipped'
                              : 'Owned'
                            : `₹${bike.price} · Lvl ${bike.unlockLevel}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {vehicleTab === 'paint' && (
              <div className="flex flex-wrap items-center gap-2.5">
                {BIKE_COLOR_SWATCHES.map((sw) => {
                  const active = profile.activeBikeColor === sw.hex;
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => {
                        cityAudio.playUiClick();
                        onUpdateProfile((prev) => ({
                          ...prev,
                          activeBikeColor: sw.hex,
                        }));
                      }}
                      className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold cursor-pointer ${
                        active
                          ? 'bg-slate-800 border-amber-400 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/30"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {vehicleTab === 'wheels' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {WHEEL_CATALOG.map((wh) => {
                  const owned = profile.ownedWheels.includes(wh.id);
                  const active = profile.activeWheelId === wh.id;
                  return (
                    <button
                      key={wh.id}
                      type="button"
                      disabled={!owned && profile.coins < wh.price}
                      onClick={() => {
                        if (owned) {
                          cityAudio.playUiClick();
                          onUpdateProfile((p) => ({ ...p, activeWheelId: wh.id }));
                        } else if (profile.coins >= wh.price) {
                          cityAudio.playPickup();
                          onUpdateProfile((p) => ({
                            ...p,
                            coins: p.coins - wh.price,
                            ownedWheels: [...p.ownedWheels, wh.id],
                            activeWheelId: wh.id,
                          }));
                        }
                      }}
                      className={`text-left p-2.5 rounded-xl border cursor-pointer disabled:opacity-45 ${
                        active
                          ? 'bg-slate-800 border-amber-400'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                        <span className="truncate">{wh.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: wh.rimColor }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        +{wh.handlingBonus} Grip · +{wh.durabilityBonus} Armor
                      </div>
                      <div className="text-[11px] font-tabular text-amber-400 mt-1">
                        {active ? 'Equipped' : owned ? 'Equip' : `₹${wh.price}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {vehicleTab === 'tuning' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ['engine', 'Engine Tune', '+6 km/h top speed'],
                    ['handling', 'Suspension', '+4 cornering grip'],
                    ['armor', 'Reinforced Body', '-damage on impact'],
                    ['fuel', 'Fuel Reserve', '+20L tank capacity'],
                  ] as const
                ).map(([key, label, desc]) => {
                  const lvl = profile.upgrades[key];
                  const cost = upgradeCost(lvl);
                  const maxed = lvl >= 5;
                  return (
                    <div
                      key={key}
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {label} ({lvl}/5)
                        </div>
                        <div className="text-[11px] text-slate-400">{desc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || profile.coins < cost}
                        onClick={() => buyUpgrade(key)}
                        className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-1"
                      >
                        <Zap className="w-3 h-3" />
                        <span>{maxed ? 'MAXED' : `₹${cost}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {vehicleTab === 'boxes' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {BOX_CATALOG.map((box) => {
                  const owned = profile.ownedBoxes.includes(box.id);
                  const active = profile.activeBoxId === box.id;
                  return (
                    <button
                      key={box.id}
                      type="button"
                      disabled={!owned && profile.coins < box.price}
                      onClick={() => {
                        if (owned) {
                          onUpdateProfile((p) => ({ ...p, activeBoxId: box.id }));
                        } else if (profile.coins >= box.price) {
                          cityAudio.playPickup();
                          onUpdateProfile((p) => ({
                            ...p,
                            coins: p.coins - box.price,
                            ownedBoxes: [...p.ownedBoxes, box.id],
                            activeBoxId: box.id,
                          }));
                        }
                      }}
                      className={`text-left p-3 rounded-xl border cursor-pointer disabled:opacity-45 ${
                        active
                          ? 'bg-slate-800 border-amber-400'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex justify-between text-xs font-bold text-white">
                        <span>{box.name}</span>
                        <span className="text-amber-400 font-tabular">
                          {active ? 'Equipped' : owned ? 'Equip' : `₹${box.price}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {box.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!dockCollapsed && studioMode === 'character' && (
          <div className="w-full bg-slate-900/95 border border-slate-700 rounded-2xl p-4 shadow-2xl space-y-3.5">
            {/* Character Sub-Tabs & Animation Pose Preview */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['look', 'Appearance & Hair'],
                    ['jackets', 'Jackets & T-Shirts'],
                    ['jeans_shoes', 'Jeans & Shoes'],
                    ['accessories', 'Sunglasses & Watches'],
                  ] as [CharTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCharTab(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      charTab === key
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 mr-1">
                  Preview Action:
                </span>
                {(
                  [
                    ['IDLE', 'Idle'],
                    ['WALK', 'Walk'],
                    ['RUN', 'Run'],
                    ['JUMP', 'Jump'],
                  ] as [ProtagonistAnimState, string][]
                ).map(([pose, label]) => (
                  <button
                    key={pose}
                    type="button"
                    onClick={() => setCharPose(pose)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      charPose === pose
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {charTab === 'look' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Skin Tone & Build</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_SKIN_TONES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => updateChar({ skinTone: st.id })}
                        className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.skinTone === st.id
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: st.hex }}
                        />
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    {(
                      [
                        ['lean', 'Lean'],
                        ['athletic', 'Athletic'],
                        ['broad', 'Heavy Boss'],
                      ] as [BodyBuildId, string][]
                    ).map(([bId, bLab]) => (
                      <button
                        key={bId}
                        type="button"
                        onClick={() => updateChar({ build: bId })}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                          profile.character.build === bId
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {bLab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Hairstyle & Headwear</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['pompadour', 'Pompadour'],
                        ['fade', 'Taper Fade'],
                        ['cornrows', 'Cornrows'],
                        ['quiff', 'Spiky Quiff'],
                        ['beanie', 'Beanie'],
                        ['cap', 'Street Cap'],
                      ] as [HairStyleId, string][]
                    ).map(([hid, hLabel]) => (
                      <button
                        key={hid}
                        type="button"
                        onClick={() => updateChar({ hairStyle: hid })}
                        className={`px-2 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer ${
                          profile.character.hairStyle === hid
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {hLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Hair Color</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_COLOR_SWATCHES.hair.map((hc) => (
                      <button
                        key={hc.hex}
                        type="button"
                        onClick={() => updateChar({ hairColor: hc.hex })}
                        className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.hairColor === hc.hex
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: hc.hex }}
                        />
                        <span>{hc.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {charTab === 'jackets' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Outerwear Style</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['leather_jacket', 'Leather Jacket'],
                        ['bomber', 'Street Bomber'],
                        ['hoodie', 'Pullover Hoodie'],
                        ['vest', 'Tactical Vest'],
                        ['tshirt', 'Fitted T-Shirt'],
                      ] as [TopStyleId, string][]
                    ).map(([tid, tLabel]) => (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => updateChar({ topStyle: tid })}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer ${
                          profile.character.topStyle === tid
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {tLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Jacket / Hoodie Color</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_COLOR_SWATCHES.top.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updateChar({ topColor: c.hex })}
                        className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.topColor === c.hex
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Inner T-Shirt Color</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_COLOR_SWATCHES.undershirt.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updateChar({ undershirtColor: c.hex })}
                        className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.undershirtColor === c.hex
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {charTab === 'jeans_shoes' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Jeans & Trousers</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_COLOR_SWATCHES.pants.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updateChar({ pantsColor: c.hex })}
                        className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.pantsColor === c.hex
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Footwear Style</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['high_tops', 'Street High-Tops'],
                        ['sneakers', 'Low Sneakers'],
                        ['boots', 'Leather Boots'],
                      ] as [ShoeStyleId, string][]
                    ).map(([sid, sLabel]) => (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => updateChar({ shoeStyle: sid })}
                        className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          profile.character.shoeStyle === sid
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {sLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Shoe Colorway</div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHARACTER_COLOR_SWATCHES.shoes.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updateChar({ shoeColor: c.hex })}
                        className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          profile.character.shoeColor === c.hex
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {charTab === 'accessories' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Sunglasses</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['none', 'None'],
                        ['aviator', 'Gold Aviators'],
                        ['wayfarer', 'Dark Wayfarer'],
                        ['visor', 'Cyber Visor'],
                      ] as [SunglassesStyleId, string][]
                    ).map(([sgId, sgLab]) => (
                      <button
                        key={sgId}
                        type="button"
                        onClick={() => updateChar({ sunglasses: sgId })}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          profile.character.sunglasses === sgId
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {sgLab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Wrist Watch</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['none', 'None'],
                        ['gold', '24K Gold Link'],
                        ['steel', 'Brushed Steel'],
                        ['chrono', 'Sport Chrono'],
                      ] as [WatchStyleId, string][]
                    ).map(([wId, wLab]) => (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => updateChar({ watchStyle: wId })}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          profile.character.watchStyle === wId
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {wLab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Neck Chain</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(
                      [
                        ['none', 'No Chain'],
                        ['gold_chain', 'Heavy Gold Chain'],
                        ['silver_chain', 'Platinum Cuban Chain'],
                      ] as [ChainAccessoryId, string][]
                    ).map(([chId, chLab]) => (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => updateChar({ chainAccessory: chId })}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          profile.character.chainAccessory === chId
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {chLab}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
