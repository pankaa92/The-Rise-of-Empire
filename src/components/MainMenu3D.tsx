import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Coins,
  Compass,
  Crown,
  Play,
  Settings,
  Star,
  TrendingUp,
  User,
  Wrench,
} from 'lucide-react';
import {
  BIKES_CATALOG,
  BOX_CATALOG,
  OUTFIT_CATALOG,
  WHEEL_CATALOG,
} from '../data/worldData';
import { xpForNextLevel } from '../services/progression';
import {
  buildProtagonistRig,
  updateProtagonistAnimation,
} from '../three/characterRig';
import {
  createAsphaltRoughnessMap,
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createCurbHazardTexture,
  createShopSignTexture,
  createSidewalkTexture,
} from '../three/proceduralTextures';
import {
  attachRoomEnvironment,
  createConfiguredRenderer,
  detectSoftwareWebGL,
  disposeSceneResources,
  scheduleAfterDraw,
} from '../three/rendererUtils';
import {
  buildPedestrian,
  buildPlayerBikeRig,
  buildTrafficVehicle,
  PedestrianRig,
} from '../three/vehicleModels';
import { PlayerProfile } from '../types/game';

interface MainMenu3DProps {
  profile: PlayerProfile;
  onContinueStory: () => void;
  onOpenChapters: () => void;
  onFreeRide: () => void;
  onOpenGarage: () => void;
  onOpenEarnings: () => void;
  onOpenSettings: () => void;
}

export const MainMenu3D: React.FC<MainMenu3DProps> = ({
  profile,
  onContinueStory,
  onOpenChapters,
  onFreeRide,
  onOpenGarage,
  onOpenEarnings,
  onOpenSettings,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const activeBike =
    BIKES_CATALOG.find((b) => b.id === profile.activeBikeId) ?? BIKES_CATALOG[0];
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
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfdba74);
    scene.fog = new THREE.FogExp2(0xfdba74, 0.022);
    const envTex = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      180
    );

    // Warm Golden-Hour Street Lighting
    const hemi = new THREE.HemisphereLight(0xfed7aa, 0x1e293b, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 2.3);
    sun.position.set(16, 22, 12);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -18;
      sun.shadow.camera.right = 18;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -18;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-14, 8, -10);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Indian city street backdrop with roughness variation & paver curb
    const asphalt = createAsphaltTexture(maxAniso, false);
    asphalt.repeat.set(1, 8);
    const asphaltRough = createAsphaltRoughnessMap(maxAniso);
    asphaltRough.repeat.set(1, 8);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 90),
      new THREE.MeshStandardMaterial({
        map: asphalt,
        roughnessMap: asphaltRough,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);

    const curbTex = createCurbHazardTexture(maxAniso);
    curbTex.repeat.set(18, 1);
    const curbBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.22, 90),
      new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.78 })
    );
    curbBorder.position.set(7.1, 0.11, 0);
    curbBorder.receiveShadow = true;
    scene.add(curbBorder);

    const sidewalkTex = createSidewalkTexture(maxAniso);
    sidewalkTex.repeat.set(4, 14);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.2, 90),
      new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88 })
    );
    curb.position.set(19.2, 0.1, 0);
    curb.receiveShadow = true;
    scene.add(curb);

    // Storefronts & Tiffin Centre along the background street
    const facade1 = createBuildingFacadeTexture(
      '#FDE68A',
      '#FEF08A',
      false,
      maxAniso
    );
    const facade2 = createBuildingFacadeTexture(
      '#FDBA74',
      '#FEF9C3',
      false,
      maxAniso
    );
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.35,
    });
    for (let i = -2; i <= 2; i++) {
      const h = 11 + ((i + 4) % 3) * 2.5;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(10, h, 13),
        new THREE.MeshStandardMaterial({
          map: i % 2 === 0 ? facade1 : facade2,
          roughness: 0.72,
        })
      );
      b.position.set(15.5, h * 0.5 + 0.2, i * 15);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.25, 10),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xea580c : 0x0d9488,
          roughness: 0.75,
        })
      );
      awning.position.set(9.4, 3.2, i * 15);
      awning.rotation.z = 0.22;
      scene.add(awning);

      for (const pz of [-4.2, 4.2]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 3.0, 6),
          postMat
        );
        post.position.set(8.3, 1.65, i * 15 + pz);
        scene.add(post);
      }
    }

    const signTex = createShopSignTexture(
      'ANNAPURNA TIFFIN',
      '#D97706',
      '#FFFFFF',
      maxAniso
    );
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 1.35, 6.2),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
    );
    sign.position.set(10.3, 4.4, 0);
    scene.add(sign);

    // Passing background yellow sports coupe, tanker truck & sedan
    const bgSports = buildTrafficVehicle('sports');
    bgSports.position.set(-3.4, 0, -22);
    scene.add(bgSports);

    const bgTruck = buildTrafficVehicle('truck');
    bgTruck.position.set(-0.2, 0, 28);
    bgTruck.rotation.y = Math.PI;
    scene.add(bgTruck);

    const bgAuto = buildTrafficVehicle('auto');
    bgAuto.position.set(-3.2, 0, -48);
    scene.add(bgAuto);

    // Coastal palm trees lining the main menu boulevard
    const palmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 2.2, 0),
      new THREE.Vector3(0.55, 4.4, 0.08),
      new THREE.Vector3(0.72, 6.4, 0.14),
    ]);
    const palmTrunkGeo = new THREE.TubeGeometry(palmCurve, 12, 0.17, 8, false);
    const palmTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x7c5838,
      roughness: 0.92,
    });
    const frondShape = new THREE.Shape();
    frondShape.moveTo(0, 0);
    frondShape.quadraticCurveTo(1.2, 0.42, 2.65, -0.35);
    frondShape.quadraticCurveTo(1.3, 0.12, 0, -0.14);
    frondShape.closePath();
    const palmFrondGeo = new THREE.ExtrudeGeometry(frondShape, {
      depth: 0.4,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 8,
    });
    palmFrondGeo.translate(0, 0, -0.2);
    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.72,
    });
    for (const pz of [-22, -7, 8, 22]) {
      const palm = new THREE.Group();
      palm.position.set(8.2, 0.2, pz);
      palm.rotation.y = pz * 0.4;
      const trunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
      trunk.castShadow = true;
      palm.add(trunk);
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Mesh(palmFrondGeo, palmFrondMat);
        frond.position.set(0.72, 6.4, 0.14);
        frond.rotation.y = (f / 7) * Math.PI * 2;
        frond.rotation.z = f % 2 === 0 ? 0.12 : -0.14;
        palm.add(frond);
      }
      scene.add(palm);
    }

    // Realistic sidewalk pedestrians strolling past the tiffin storefront
    const menuPeds: {
      rig: PedestrianRig;
      z: number;
      dir: 1 | -1;
      phase: number;
    }[] = [];
    for (let i = 0; i < 4; i++) {
      const rig = buildPedestrian();
      const pz = -14 + i * 9;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      rig.root.position.set(8.7 + (i % 2) * 0.7, 0.2, pz);
      rig.root.rotation.y = dir === 1 ? 0 : Math.PI;
      scene.add(rig.root);
      menuPeds.push({ rig, z: pz, dir, phase: i * 1.1 });
    }

    // Hero Protagonist + Equipped Vehicle + Branded Tiffin Box + Custom Wheels
    const bikeRig = buildPlayerBikeRig({
      style: activeBike.style,
      bodyColorHex: profile.activeBikeColor,
      boxSpec: activeBox,
      outfitSpec: activeOutfit,
      wheelSpec: activeWheel,
      characterAppearance: profile.character,
      maxAnisotropy: maxAniso,
      enableSpotlight: false,
    });
    bikeRig.root.position.set(2.5, 0, 0);
    bikeRig.root.rotation.y = -0.58;
    bikeRig.frontWheelSteerPivots.forEach((p) => {
      p.rotation.y = 0.22;
    });
    scene.add(bikeRig.root);

    // If driving a 4-wheeler, showcase protagonist standing confidently beside driver door
    const heroStand = !bikeRig.isTwoWheeler
      ? buildProtagonistRig(profile.character)
      : null;
    if (heroStand) {
      if (bikeRig.driverRig) bikeRig.driverRig.root.visible = false;
      heroStand.root.position.set(1.05, 0, 0.95);
      heroStand.root.rotation.y = -0.45;
      scene.add(heroStand.root);
    }

    // Ground contact shadow plane under vehicle
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(bikeRig.isTwoWheeler ? 1.4 : 2.5, 24),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(2.5, 0.02, 0);
    scene.add(shadowDisc);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Subtle cinematic showcase camera drift around rider & bike
      camera.position.set(
        -2.2 + Math.sin(t * 0.28) * 1.1,
        1.85 + Math.sin(t * 0.4) * 0.12,
        4.4 + Math.cos(t * 0.28) * 0.45
      );
      camera.lookAt(2.2, 0.95, 0);

      // Gentle background traffic driving past
      bgSports.position.z += dt * 11.5;
      if (bgSports.position.z > 34) bgSports.position.z = -38;
      bgTruck.position.z -= dt * 7.8;
      if (bgTruck.position.z < -38) bgTruck.position.z = 36;
      bgAuto.position.z += dt * 8.2;
      if (bgAuto.position.z > 34) bgAuto.position.z = -52;

      for (let i = 0; i < menuPeds.length; i++) {
        const mp = menuPeds[i];
        mp.z += mp.dir * 1.25 * dt;
        if (mp.z > 24 || mp.z < -24) {
          mp.dir = mp.dir === 1 ? -1 : 1;
          mp.rig.root.rotation.y = mp.dir === 1 ? 0 : Math.PI;
        }
        mp.rig.root.position.z = mp.z;
        const swing = Math.sin(t * 4.8 + mp.phase) * 0.4;
        mp.rig.legL.rotation.x = swing;
        mp.rig.legR.rotation.x = -swing;
        mp.rig.armL.rotation.x = -swing * 0.7;
        mp.rig.armR.rotation.x = swing * 0.7;
      }

      if (heroStand) {
        updateProtagonistAnimation(heroStand, 'IDLE', dt, t, 0);
      }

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
      envTex.dispose();
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    activeBike.style,
    activeBox,
    activeOutfit,
    activeWheel,
    profile.activeBikeColor,
    profile.character,
  ]);

  const xpNeeded = xpForNextLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / xpNeeded) * 100));

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950 text-slate-50 select-none">
      {/* Live 3D Showcase Canvas */}
      <div
        ref={mountRef}
        className="absolute inset-0 z-0"
        aria-hidden="true"
      />
      {webglFailed && (
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-slate-900 via-amber-950 to-slate-950" />
      )}

      {/* Left atmospheric gradient scrim for crisp menu legibility while keeping right-side 3D bike clear */}
      <div
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,14,26,0.92) 0%, rgba(9,14,26,0.72) 44%, rgba(9,14,26,0.12) 100%)',
        }}
      />

      {/* Semantic Menu Overlay */}
      <div className="relative z-20 h-full max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col justify-between pointer-events-none">
        {/* Top Player Profile & Wallet Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pointer-events-auto">
          <div className="flex items-center gap-3.5 px-4 py-2.5 rounded-2xl bg-slate-950/85 border border-white/15">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-extrabold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                <span>{profile.riderName}</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-sky-300">
                  {profile.storyProgress.unlockedRank}
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-400 font-tabular">
                  LVL {profile.level}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-tabular text-slate-400">
                  {profile.xp}/{xpNeeded} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-slate-950/85 border border-white/15 text-sm font-tabular font-bold">
            <span className="flex items-center gap-1.5 text-amber-400">
              <Coins className="w-4 h-4" />
              ₹{profile.coins.toLocaleString()}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="text-emerald-400">
              Total: ₹{profile.totalEarnings.toLocaleString()}
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:flex items-center gap-1 text-sky-300">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {profile.averageRating.toFixed(1)}
            </span>
          </div>
        </header>

        {/* Left-aligned Action Menu leaving 3D Rider & Vehicle cleanly visible on right */}
        <div className="my-auto max-w-md space-y-5 pointer-events-auto">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              Open-World City Action · Street Rise
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.03] [text-wrap:balance]">
              Street Rise:{' '}
              <span className="text-amber-400">City Empire</span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Drive {activeBike.name} across bustling city districts, take on rival crews, outrun police pursuits, and build your criminal empire.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onContinueStory}
                className="arcade-btn w-full min-h-[54px] px-4 py-3 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 border border-amber-200/70 border-b-[5px] border-b-amber-700 text-slate-950 font-display font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(245,158,11,0.3)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950 shrink-0" />
                <span>
                  {profile.storyProgress.completedChapters.length > 0
                    ? 'CONTINUE STORY'
                    : 'START STORY'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenChapters}
                className="arcade-btn w-full min-h-[54px] px-4 py-3 rounded-2xl bg-gradient-to-b from-rose-500 via-rose-600 to-rose-700 hover:brightness-110 border border-rose-300/60 border-b-[5px] border-b-rose-950 text-white font-display font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(225,29,72,0.3)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                <span>STORY CHAPTERS</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onFreeRide}
                className="arcade-btn min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/50 border-b-[4px] border-b-emerald-900 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>FREE RIDE</span>
              </button>

              <button
                type="button"
                onClick={onOpenGarage}
                className="arcade-btn min-h-[46px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-400/50 border-b-[4px] border-b-sky-900 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wrench className="w-4 h-4 shrink-0" />
                <span>GARAGE</span>
              </button>

              <button
                type="button"
                onClick={onOpenEarnings}
                className="arcade-btn min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 border-b-[4px] border-b-slate-950 text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>EMPIRE LEDGER</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="arcade-btn min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 border-b-[4px] border-b-slate-950 text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-400 shrink-0" />
                <span>SETTINGS</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom subtle controls hint */}
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pointer-events-none">
          <span>Active Ride: {activeBike.name}</span>
          <span>
            WASD: Move/Drive · F: Steal/Exit Vehicle · Click/J: Punch · K: Kick · Shift: Sprint · Space: Jump/Brake
          </span>
        </footer>
      </div>
    </div>
  );
};
