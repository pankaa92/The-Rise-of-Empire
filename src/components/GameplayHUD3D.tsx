import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  ChevronUp,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Footprints,
  Fuel,
  Heart,
  Home,
  LogOut,
  Map as MapIcon,
  Moon,
  Navigation,
  Octagon,
  PackageCheck,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  Siren,
  Star,
  Sun,
  Sunset,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import { WEAPON_MAP, WEAPONS_CATALOG } from '../data/worldData';
import { ActiveMission, WeaponId, WeatherMode } from '../types/game';

export type GameControlKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'brake'
  | 'horn'
  | 'sprint'
  | 'jump';

export interface StoryHudBanner {
  chapterNumber: number;
  chapterTitle: string;
  objectiveIndex: number;
  totalObjectives: number;
  objectiveLabel: string;
  objectiveHint: string;
  heatCount: number;
}

interface GameplayHUD3DProps {
  isFreeRide: boolean;
  mission: ActiveMission | null;
  storyBanner?: StoryHudBanner | null;
  currentStopIndex: number;
  timeRemaining: number;
  speedKmh: number;
  fuelPct: number;
  vehicleHealthPct: number;
  playerHealthPct: number;
  armorPct: number;
  staminaPct: number;
  coins: number;
  equippedWeaponId: WeaponId;
  weaponMagAmmo: number;
  weaponReserveAmmo: number;
  isReloading: boolean;
  ownedWeapons: WeaponId[];
  wantedStars: number;
  wantedEvadeSec: number;
  bustedProgress: number;
  bustedOrWasted: {
    kind: 'BUSTED' | 'WASTED';
    finePaid: number;
    respawnSpot: string;
  } | null;
  isOnFoot: boolean;
  isPoliceVehicle: boolean;
  policeSirenOn: boolean;
  vehicleName: string;
  vehicleCategory: string;
  canEnterPrompt: string | null;
  earningsSoFar: number;
  customerRating: number;
  weather: WeatherMode;
  districtLabel: string;
  clockLabel: string;
  navInstruction: string;
  distanceMeters: number;
  interactPrompt: {
    label: string;
    kind: 'PICKUP' | 'DROPOFF' | 'FUEL' | 'GARAGE' | 'WEAPON_SHOP';
  } | null;
  toastMessage: string | null;
  isPaused: boolean;
  showMobileControls: 'AUTO' | 'ALWAYS' | 'OFF';
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onInteract: () => void;
  onMeleeAttack: (kind: 'PUNCH' | 'KICK') => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onCycleWeapon: () => void;
  onReloadWeapon: () => void;
  onToggleSiren: () => void;
  onDismissBustWaste: () => void;
  onToggleEnterExit: () => void;
  onToggleMap: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onCycleWeather: () => void;
  onControlInput: (control: GameControlKey, pressed: boolean) => void;
}

export const GameplayHUD3D: React.FC<GameplayHUD3DProps> = ({
  isFreeRide,
  mission,
  storyBanner,
  currentStopIndex,
  timeRemaining,
  speedKmh,
  fuelPct,
  vehicleHealthPct,
  playerHealthPct,
  armorPct,
  staminaPct,
  coins,
  equippedWeaponId,
  weaponMagAmmo,
  weaponReserveAmmo,
  isReloading,
  ownedWeapons,
  wantedStars,
  wantedEvadeSec,
  bustedProgress,
  bustedOrWasted,
  isOnFoot,
  isPoliceVehicle,
  policeSirenOn,
  vehicleName,
  vehicleCategory,
  canEnterPrompt,
  earningsSoFar,
  customerRating,
  weather,
  districtLabel,
  clockLabel,
  navInstruction,
  distanceMeters,
  interactPrompt,
  toastMessage,
  isPaused,
  showMobileControls,
  minimapCanvasRef,
  onInteract,
  onMeleeAttack,
  onSelectWeapon,
  onCycleWeapon,
  onReloadWeapon,
  onToggleSiren,
  onDismissBustWaste,
  onToggleEnterExit,
  onToggleMap,
  onTogglePause,
  onRestart,
  onExitToMenu,
  onCycleWeather,
  onControlInput,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      setIsTouchDevice(Boolean(coarse) || window.innerWidth < 820);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    if (!bustedOrWasted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onRestart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bustedOrWasted, onRestart]);

  const renderTouch =
    showMobileControls === 'ALWAYS' ||
    (showMobileControls === 'AUTO' && isTouchDevice);

  const isStoryMode = Boolean(storyBanner);
  const currentStop = mission?.stops[currentStopIndex] ?? null;
  const deliveryPhaseLabel = storyBanner
    ? `CH 0${storyBanner.chapterNumber}: ${storyBanner.chapterTitle} (${
        storyBanner.objectiveIndex + 1
      }/${storyBanner.totalObjectives})`
    : isFreeRide
    ? 'FREE RIDE EXPLORATION'
    : currentStop
    ? currentStop.pickedUp
      ? `DELIVERING (${currentStopIndex + 1}/${mission!.stops.length})`
      : `PICKUP (${currentStopIndex + 1}/${mission!.stops.length})`
    : 'STORY MODE';

  const orderSummary = storyBanner
    ? storyBanner.objectiveLabel
    : isFreeRide
    ? 'Explore & drive any vehicle · Tap Map (M) for GPS pin'
    : currentStop
    ? currentStop.pickedUp
      ? `${currentStop.dish} → ${currentStop.dropoff.name} (${currentStop.customerName})`
      : `Collect ${currentStop.dish} at ${currentStop.pickup.name}`
    : '';

  const lowTime = (!isFreeRide || isStoryMode) && timeRemaining <= 25;
  const lowFuel = fuelPct <= 20;
  const lowHealth = vehicleHealthPct <= 35;
  const equippedWeapon = WEAPON_MAP[equippedWeaponId] ?? WEAPONS_CATALOG[0];
  const isFirearm = !equippedWeapon.isMelee;

  const WeatherIcon =
    weather === 'RAINY'
      ? CloudRain
      : weather === 'NIGHT'
      ? Moon
      : weather === 'GOLDEN_HOUR'
      ? Sunset
      : Sun;

  const bindTouchControl = (control: GameControlKey) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlInput(control, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlInput(control, false);
    },
    onPointerLeave: () => onControlInput(control, false),
    onPointerCancel: () => onControlInput(control, false),
  });

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* TOP BAR: Mission/Nav Banner + GTA Cash, Weapon, Wanted Stars & Mini-Map */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2 max-w-[60vw] sm:max-w-md pointer-events-auto">
          <div className="rounded-2xl bg-slate-950/92 border border-slate-700/80 px-3.5 py-2.5 shadow-lg">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
              <span
                className={
                  storyBanner
                    ? 'text-amber-400'
                    : isFreeRide
                    ? 'text-sky-400'
                    : currentStop?.pickedUp
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }
              >
                {deliveryPhaseLabel}
              </span>
              {(!isFreeRide || isStoryMode) && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    |
                  </span>
                  <span
                    className={`font-tabular text-sm ${
                      lowTime ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {Math.floor(timeRemaining / 60)}:
                    {String(Math.max(0, Math.floor(timeRemaining % 60))).padStart(
                      2,
                      '0'
                    )}
                  </span>
                </>
              )}
              {storyBanner && storyBanner.heatCount > 0 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    |
                  </span>
                  <span className="text-rose-400 font-extrabold">
                    PURSUIT ({storyBanner.heatCount})
                  </span>
                </>
              )}
              {!isStoryMode && earningsSoFar > 0 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    |
                  </span>
                  <span className="text-emerald-400 font-tabular flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+₹{earningsSoFar}
                  </span>
                </>
              )}
              {!isFreeRide && !isStoryMode && (
                <span className="text-amber-300 font-tabular flex items-center gap-0.5">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {customerRating.toFixed(1)}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-100 mt-1 truncate">
              {orderSummary}
            </p>
            {storyBanner && (
              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                {storyBanner.objectiveHint}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1 text-[11px] font-medium text-sky-300">
              <span className="truncate">{districtLabel}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-tabular text-amber-300 shrink-0">
                {clockLabel}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/94 border border-sky-500/40 px-3.5 py-2 flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <Navigation className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {navInstruction}
              </span>
            </div>
            <span className="font-tabular text-xs font-extrabold text-sky-300 shrink-0">
              {distanceMeters > 0 ? `${distanceMeters} m` : 'GPS'}
            </span>
          </div>
        </div>

        {/* Right: Cash, Utility Buttons, Weapon Slot, Wanted Stars + Live Mini-Map */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/92 border border-emerald-500/40 text-emerald-400 font-tabular font-extrabold text-xs sm:text-sm flex items-center gap-1 shadow-md">
              <Coins className="w-3.5 h-3.5" />
              <span>₹{coins.toLocaleString()}</span>
            </div>
            {isFreeRide && (
              <button
                type="button"
                onClick={onCycleWeather}
                title="Cycle Weather & Time of Day"
                className="px-2.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <WeatherIcon className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {weather.replace('_', ' ')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMap}
              title="Open City Map (M)"
              className="px-2.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <MapIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Map</span>
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              title="Pause (ESC)"
              aria-label="Pause Game"
              className="p-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-white cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* GTA Equipped Weapon & Ammo Card */}
          <div className="rounded-xl bg-slate-950/92 border border-slate-700/90 px-2.5 py-1.5 shadow-lg flex flex-col items-end gap-1 min-w-[148px]">
            <div className="flex items-center justify-between gap-3 w-full">
              <button
                type="button"
                onClick={onCycleWeapon}
                title="Switch Weapon (Tab or 1-6)"
                className="flex items-center gap-1.5 text-left cursor-pointer hover:text-amber-300 transition-colors"
              >
                <Crosshair className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="text-[11px] font-extrabold text-white truncate max-w-[96px]">
                  {equippedWeapon.shortName}
                </span>
              </button>
              <div className="flex items-center gap-1.5">
                {isFirearm ? (
                  <span className="font-tabular text-xs font-extrabold text-amber-300">
                    {isReloading
                      ? 'RELOAD...'
                      : `${weaponMagAmmo}/${weaponReserveAmmo}`}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    MELEE
                  </span>
                )}
                {isFirearm && !isReloading && (
                  <button
                    type="button"
                    onClick={onReloadWeapon}
                    title="Reload (R)"
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {WEAPONS_CATALOG.map((w, idx) => {
                const owned = ownedWeapons.includes(w.id);
                if (!owned) return null;
                const active = w.id === equippedWeaponId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onSelectWeapon(w.id)}
                    title={`${w.name} (${idx + 1})`}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* GTA Wanted Stars Strip */}
          {wantedStars > 0 && (
            <div className="rounded-xl bg-slate-950/92 border border-rose-500/50 px-3 py-1.5 flex items-center gap-2 shadow-lg">
              <div
                className="flex items-center gap-0.5"
                aria-label={`Wanted level ${wantedStars} of 5`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-3.5 h-3.5 ${
                      n <= wantedStars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400 font-tabular">
                {wantedEvadeSec > 0 ? `COOL ${wantedEvadeSec}s` : 'WANTED'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleMap}
            aria-label="Open full city map"
            className="rounded-2xl overflow-hidden border-2 border-slate-700 bg-slate-950/95 shadow-xl cursor-pointer hover:border-sky-400 transition-colors"
          >
            <canvas
              ref={minimapCanvasRef}
              width={148}
              height={148}
              className="w-[104px] h-[104px] sm:w-[148px] sm:h-[148px] block"
            />
          </button>
        </div>
      </div>

      {/* TOAST, ARREST WARNING & INTERACTION BANNERS */}
      <div className="flex flex-col items-center gap-2.5 my-auto pointer-events-none">
        {bustedProgress > 0.08 && !bustedOrWasted && (
          <div className="w-64 rounded-xl bg-slate-950/95 border border-rose-500/70 px-3.5 py-2 shadow-xl space-y-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
              <span>POLICE CLOSING IN</span>
              <span className="font-tabular">
                {Math.round(bustedProgress * 100)}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${Math.round(bustedProgress * 100)}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-300 font-semibold text-center">
              Fight (Click/K) or Run/Drive to break free!
            </div>
          </div>
        )}

        {toastMessage && (
          <div className="px-4 py-2 rounded-xl bg-slate-950/94 border border-amber-400/60 text-amber-300 text-xs sm:text-sm font-extrabold shadow-lg text-center">
            {toastMessage}
          </div>
        )}

        {interactPrompt && !isPaused && (
          <button
            type="button"
            onClick={onInteract}
            className={`arcade-btn pointer-events-auto px-5 py-3 rounded-2xl border-b-[4px] font-display font-extrabold text-sm sm:text-base flex items-center gap-2.5 shadow-2xl cursor-pointer ${
              interactPrompt.kind === 'DROPOFF'
                ? 'bg-emerald-400 hover:bg-emerald-300 border-emerald-700 text-slate-950'
                : interactPrompt.kind === 'GARAGE'
                ? 'bg-purple-400 hover:bg-purple-300 border-purple-700 text-slate-950'
                : interactPrompt.kind === 'WEAPON_SHOP'
                ? 'bg-rose-500 hover:bg-rose-400 border-rose-800 text-white'
                : interactPrompt.kind === 'FUEL'
                ? 'bg-sky-400 hover:bg-sky-300 border-sky-700 text-slate-950'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950'
            }`}
          >
            {interactPrompt.kind === 'GARAGE' ? (
              <Wrench className="w-5 h-5" />
            ) : interactPrompt.kind === 'WEAPON_SHOP' ? (
              <Crosshair className="w-5 h-5" />
            ) : (
              <PackageCheck className="w-5 h-5" />
            )}
            <span>{interactPrompt.label}</span>
          </button>
        )}

        {isOnFoot && canEnterPrompt && !isPaused && (
          <button
            type="button"
            onClick={onToggleEnterExit}
            className="arcade-btn pointer-events-auto px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-[3px] border-sky-800 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-xl cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>{canEnterPrompt}</span>
          </button>
        )}
      </div>

      {/* BOTTOM BAR: GTA Health / Armor / Stamina + Speedometer + Controls */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-end gap-3 pointer-events-auto">
          {renderTouch && (
            <div className="flex items-center gap-2 touch-none">
              <button
                type="button"
                aria-label="Steer Left"
                {...bindTouchControl('left')}
                className="w-13 h-13 rounded-2xl bg-slate-900/90 active:bg-amber-400 active:text-slate-950 border border-slate-600 text-white flex items-center justify-center shadow-lg"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                {...bindTouchControl('right')}
                className="w-13 h-13 rounded-2xl bg-slate-900/90 active:bg-amber-400 active:text-slate-950 border border-slate-600 text-white flex items-center justify-center shadow-lg"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          )}

          {/* Speedometer + GTA Vitals Cluster */}
          <div className="rounded-2xl bg-slate-950/92 border border-slate-700/80 px-3.5 py-2.5 shadow-lg min-w-[186px]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1 truncate max-w-[138px]">
                {isOnFoot ? (
                  <>
                    <Footprints className="w-3 h-3 text-amber-400" />
                    <span>ON FOOT</span>
                  </>
                ) : (
                  <>
                    <Car className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{vehicleName}</span>
                  </>
                )}
              </span>
              {!isOnFoot && (
                <button
                  type="button"
                  onClick={onToggleEnterExit}
                  title="Exit Vehicle (F)"
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-2.5 h-2.5" />
                  <span>Exit (F)</span>
                </button>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-tabular text-2xl sm:text-3xl font-extrabold text-white leading-none">
                  {Math.round(speedKmh)}
                </span>
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  km/h {!isOnFoot && `· ${vehicleCategory}`}
                </span>
              </div>
              {!isOnFoot && isPoliceVehicle && (
                <button
                  type="button"
                  onClick={onToggleSiren}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold flex items-center gap-1 cursor-pointer ${
                    policeSirenOn
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-sky-300 hover:bg-slate-700'
                  }`}
                >
                  <Siren className="w-2.5 h-2.5" />
                  <span>{policeSirenOn ? 'SIREN ON' : 'SIREN (H)'}</span>
                </button>
              )}
            </div>

            {/* Health + Armor + Stamina */}
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center justify-between text-[9px] font-bold">
                    <span
                      className={`flex items-center gap-0.5 ${
                        playerHealthPct <= 30 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      <Heart className="w-2.5 h-2.5" />
                      HP
                    </span>
                    <span className="font-tabular text-slate-300">
                      {Math.round(playerHealthPct)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        playerHealthPct > 55
                          ? 'bg-emerald-400'
                          : playerHealthPct > 28
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      style={{
                        width: `${Math.max(0, Math.min(100, playerHealthPct))}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[9px] font-bold">
                    <span className="flex items-center gap-0.5 text-sky-400">
                      <Shield className="w-2.5 h-2.5" />
                      ARMOR
                    </span>
                    <span className="font-tabular text-slate-300">
                      {Math.round(armorPct)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, armorPct))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {isOnFoot ? (
                <div>
                  <div className="flex items-center justify-between text-[9px] font-bold">
                    <span className="text-amber-400">STAMINA</span>
                    <span className="font-tabular text-slate-300">
                      {Math.round(staminaPct)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, staminaPct))}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center justify-between text-[9px] font-bold">
                      <span
                        className={`flex items-center gap-0.5 ${
                          lowHealth ? 'text-rose-400' : 'text-sky-400'
                        }`}
                      >
                        <ShieldAlert className="w-2.5 h-2.5" />
                        CAR
                      </span>
                      <span className="font-tabular text-slate-300">
                        {Math.round(vehicleHealthPct)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          vehicleHealthPct > 60
                            ? 'bg-sky-400'
                            : vehicleHealthPct > 30
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                        }`}
                        style={{
                          width: `${Math.max(0, Math.min(100, vehicleHealthPct))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[9px] font-bold">
                      <span
                        className={`flex items-center gap-0.5 ${
                          lowFuel ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        <Fuel className="w-2.5 h-2.5" />
                        FUEL
                      </span>
                      <span className="font-tabular text-slate-300">
                        {Math.round(fuelPct)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          lowFuel ? 'bg-rose-500' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, fuelPct))}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom-Right: Controls Hint or Touch Action Buttons */}
        <div className="pointer-events-auto">
          {renderTouch ? (
            <div className="flex items-end gap-1.5 touch-none flex-wrap justify-end">
              <button
                type="button"
                onClick={onCycleWeapon}
                className="w-11 h-11 rounded-2xl bg-slate-900/90 active:bg-amber-400 active:text-slate-950 border border-slate-600 text-amber-300 flex flex-col items-center justify-center shadow-lg"
              >
                <Crosshair className="w-4 h-4" />
                <span className="text-[8px] font-extrabold">SWAP</span>
              </button>
              <button
                type="button"
                onClick={onToggleEnterExit}
                className="w-11 h-11 rounded-2xl bg-slate-900/90 active:bg-sky-400 active:text-slate-950 border border-slate-600 text-sky-300 flex flex-col items-center justify-center shadow-lg"
              >
                <Car className="w-4 h-4" />
                <span className="text-[8px] font-bold">
                  {isOnFoot ? 'STEAL' : 'EXIT'}
                </span>
              </button>
              {isOnFoot ? (
                <>
                  {isFirearm && (
                    <button
                      type="button"
                      onClick={onReloadWeapon}
                      className="w-11 h-11 rounded-2xl bg-slate-800/90 active:bg-sky-400 border border-slate-600 text-sky-300 flex flex-col items-center justify-center shadow-lg"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span className="text-[8px] font-bold">RELOAD</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onMeleeAttack('PUNCH')}
                    className="w-13 h-13 rounded-2xl bg-amber-500/90 active:bg-amber-300 border border-amber-300 text-slate-950 flex flex-col items-center justify-center shadow-lg"
                  >
                    <Zap className="w-4 h-4" />
                    <span className="text-[9px] font-extrabold">
                      {isFirearm ? 'FIRE' : equippedWeaponId === 'lathi' ? 'HIT' : 'PUNCH'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onMeleeAttack('KICK')}
                    className="w-12 h-12 rounded-2xl bg-rose-600/90 active:bg-rose-400 border border-rose-400 text-white flex flex-col items-center justify-center shadow-lg"
                  >
                    <Zap className="w-4 h-4" />
                    <span className="text-[9px] font-extrabold">KICK</span>
                  </button>
                  <button
                    type="button"
                    {...bindTouchControl('sprint')}
                    className="w-11 h-11 rounded-2xl bg-slate-800/90 active:bg-amber-400 border border-slate-600 text-amber-200 flex flex-col items-center justify-center shadow-lg"
                  >
                    <Footprints className="w-4 h-4" />
                    <span className="text-[8px] font-bold">RUN</span>
                  </button>
                  <button
                    type="button"
                    {...bindTouchControl('jump')}
                    className="w-11 h-11 rounded-2xl bg-sky-600/90 active:bg-sky-400 border border-sky-400 text-white flex flex-col items-center justify-center shadow-lg"
                  >
                    <ChevronUp className="w-5 h-5" />
                    <span className="text-[8px] font-extrabold">JUMP</span>
                  </button>
                </>
              ) : (
                <>
                  {isFirearm && (
                    <button
                      type="button"
                      onClick={() => onMeleeAttack('PUNCH')}
                      className="w-12 h-12 rounded-2xl bg-amber-500/90 active:bg-amber-300 border border-amber-300 text-slate-950 flex flex-col items-center justify-center shadow-lg"
                    >
                      <Crosshair className="w-4 h-4" />
                      <span className="text-[8px] font-extrabold">FIRE</span>
                    </button>
                  )}
                  {isPoliceVehicle ? (
                    <button
                      type="button"
                      onClick={onToggleSiren}
                      className={`w-12 h-12 rounded-2xl border flex flex-col items-center justify-center shadow-lg ${
                        policeSirenOn
                          ? 'bg-rose-500 border-rose-300 text-white'
                          : 'bg-slate-900/90 border-slate-600 text-sky-300'
                      }`}
                    >
                      <Siren className="w-4 h-4" />
                      <span className="text-[8px] font-bold">SIREN</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Horn"
                      {...bindTouchControl('horn')}
                      className="w-12 h-12 rounded-2xl bg-slate-900/90 active:bg-sky-400 active:text-slate-950 border border-slate-600 text-sky-300 flex items-center justify-center shadow-lg"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Brake or Reverse"
                    {...bindTouchControl('down')}
                    className="w-13 h-13 rounded-2xl bg-rose-950/90 active:bg-rose-500 border border-rose-500/60 text-rose-200 flex flex-col items-center justify-center shadow-lg"
                  >
                    <Octagon className="w-5 h-5" />
                    <span className="text-[8px] font-bold mt-0.5">BRAKE</span>
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Move Forward / Accelerate"
                {...bindTouchControl('up')}
                className="w-15 h-15 rounded-2xl bg-emerald-600/95 active:bg-emerald-400 active:text-slate-950 border border-emerald-400/70 text-white flex flex-col items-center justify-center shadow-lg"
              >
                <ChevronUp className="w-6 h-6" />
                <span className="text-[9px] font-extrabold">
                  {isOnFoot ? 'WALK' : 'GAS'}
                </span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-950/88 border border-slate-800 px-3 py-1.5 text-[11px] text-slate-300 font-medium hidden sm:flex items-center gap-3">
              {isOnFoot ? (
                <>
                  <span>WASD: Walk · Shift: Run</span>
                  <span>Click / J: Attack/Fire · K: Kick</span>
                  <span>1–6 / Tab: Weapons · R: Reload</span>
                  <span>F: Steal Ride · E: Shop / Interact</span>
                </>
              ) : (
                <>
                  <span>WASD: Drive · Space: Drift</span>
                  <span>Click / J: Drive-By · Tab: Weapon</span>
                  <span>{isPoliceVehicle ? 'H: Police Siren · F: Exit' : 'H: Horn · F: Exit'}</span>
                  <span>E: Garage / Weapon Shop</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PAUSE OVERLAY */}
      {isPaused && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl text-center">
            <Compass className="w-10 h-10 text-amber-400 mx-auto" />
            <div>
              <h2
                id="pause-title"
                className="font-display text-2xl font-extrabold text-white"
              >
                {storyBanner ? 'MISSION PAUSED' : 'GAME PAUSED'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {storyBanner
                  ? `Chapter 0${storyBanner.chapterNumber}: ${storyBanner.chapterTitle}`
                  : 'Free Ride across the city'}
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="arcade-btn w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>RESUME</span>
              </button>

              {(!isFreeRide || isStoryMode) && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="arcade-btn w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-[3px] border-slate-950 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isStoryMode ? 'RESTART CHAPTER' : 'RESTART SHIFT'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onTogglePause();
                  onToggleMap();
                }}
                className="arcade-btn w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-[3px] border-slate-950 text-sky-300 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <MapIcon className="w-4 h-4" />
                <span>OPEN CITY MAP</span>
              </button>

              <button
                type="button"
                onClick={onExitToMenu}
                className="arcade-btn w-full py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-700/50 border-b-[3px] border-b-rose-950 text-rose-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>MAIN MENU</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUSTED / KNOCKED OUT OVERLAY */}
      {bustedOrWasted && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-4 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bust-waste-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-rose-500/50 p-6 space-y-4 shadow-2xl text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-extrabold uppercase tracking-wider mx-auto">
              {bustedOrWasted.kind === 'BUSTED' ? (
                <Siren className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>
                {bustedOrWasted.kind === 'BUSTED'
                  ? 'POLICE ARREST'
                  : 'STREET KNOCKOUT'}
              </span>
            </div>

            <div
              className={`font-display text-4xl sm:text-5xl font-extrabold tracking-tight ${
                bustedOrWasted.kind === 'BUSTED'
                  ? 'text-sky-400'
                  : 'text-rose-500'
              }`}
              id="bust-waste-title"
            >
              {bustedOrWasted.kind === 'BUSTED' ? 'BUSTED!' : 'KNOCKED OUT'}
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {bustedOrWasted.kind === 'BUSTED'
                ? `You were busted by Metro Police and your vehicle was impounded. Bail confiscated: ₹${bustedOrWasted.finePaid}.`
                : `Medics patched you up after a street brawl. Medical fee: ₹${bustedOrWasted.finePaid}.`}
            </p>
            <p className="text-xs font-bold text-amber-400">
              Release point: {bustedOrWasted.respawnSpot}
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onRestart}
                className="arcade-btn w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>RESTART GAME</span>
              </button>

              <button
                type="button"
                onClick={onDismissBustWaste}
                className="arcade-btn w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-[3px] border-slate-950 text-sky-300 font-display font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                {bustedOrWasted.kind === 'BUSTED'
                  ? 'CONTINUE FROM POLICE HQ'
                  : 'CONTINUE FROM HOSPITAL'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
