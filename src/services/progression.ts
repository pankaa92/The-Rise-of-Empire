import { BIKES_CATALOG } from '../data/worldData';
import {
  CharacterAppearance,
  DeliveryResult,
  PlayerProfile,
  StoryChapterSpec,
  StoryProgress,
  StoryResult,
  WeaponId,
} from '../types/game';

const ALL_VEHICLE_IDS = BIKES_CATALOG.map((b) => b.id);

const SAVE_KEY = 'tiffin_trail_3d_openworld_v1';

export const DEFAULT_WEAPON_AMMO: Record<
  WeaponId,
  { mag: number; reserve: number }
> = {
  unarmed: { mag: 0, reserve: 0 },
  lathi: { mag: 0, reserve: 0 },
  pistol: { mag: 12, reserve: 36 },
  smg: { mag: 28, reserve: 84 },
  shotgun: { mag: 6, reserve: 18 },
  rifle: { mag: 24, reserve: 72 },
};

export const DEFAULT_STORY_PROGRESS: StoryProgress = {
  completedChapters: [],
  unlockedRank: 'Street Rider',
  ownedBusinesses: [],
  empirePassiveIncome: 0,
};

export const DEFAULT_CHARACTER: CharacterAppearance = {
  skinTone: 'tan',
  build: 'athletic',
  hairStyle: 'pompadour',
  hairColor: '#111827',
  topStyle: 'leather_jacket',
  topColor: '#18181B',
  undershirtColor: '#DC2626',
  pantsColor: '#1E3A5F',
  shoeStyle: 'high_tops',
  shoeColor: '#F8FAFC',
  sunglasses: 'aviator',
  watchStyle: 'gold',
  chainAccessory: 'gold_chain',
};

export const DEFAULT_PROFILE: PlayerProfile = {
  riderName: 'Aarav Rider',
  level: 1,
  xp: 0,
  coins: 850,
  totalEarnings: 850,
  totalDeliveries: 0,
  averageRating: 4.9,
  soundEnabled: true,
  weatherPref: 'AUTO',
  showMobileControls: 'AUTO',
  activeBikeId: 'bike_chetak',
  activeBikeColor: '#DC2626',
  activeWheelId: 'wheel_classic',
  activeBoxId: 'box_standard',
  activeOutfitId: 'outfit_classic',
  ownedBikes: [...ALL_VEHICLE_IDS],
  ownedWheels: ['wheel_classic'],
  ownedBoxes: ['box_standard'],
  ownedOutfits: ['outfit_classic'],
  unlockedNeighborhoods: ['dadar_bazaar', 'gulmohar_homes'],
  character: { ...DEFAULT_CHARACTER },
  upgrades: {
    engine: 0,
    handling: 0,
    fuel: 0,
    armor: 0,
  },
  armorPct: 50,
  equippedWeaponId: 'unarmed',
  ownedWeapons: ['unarmed', 'pistol'],
  weaponAmmo: {
    unarmed: { ...DEFAULT_WEAPON_AMMO.unarmed },
    lathi: { ...DEFAULT_WEAPON_AMMO.lathi },
    pistol: { ...DEFAULT_WEAPON_AMMO.pistol },
    smg: { ...DEFAULT_WEAPON_AMMO.smg },
    shotgun: { ...DEFAULT_WEAPON_AMMO.shotgun },
    rifle: { ...DEFAULT_WEAPON_AMMO.rifle },
  },
  dailyMissionsDone: [],
  recentEarnings: [],
  storyProgress: { ...DEFAULT_STORY_PROGRESS },
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROFILE,
        character: { ...DEFAULT_CHARACTER },
        storyProgress: { ...DEFAULT_STORY_PROGRESS },
        weaponAmmo: {
          unarmed: { ...DEFAULT_WEAPON_AMMO.unarmed },
          lathi: { ...DEFAULT_WEAPON_AMMO.lathi },
          pistol: { ...DEFAULT_WEAPON_AMMO.pistol },
          smg: { ...DEFAULT_WEAPON_AMMO.smg },
          shotgun: { ...DEFAULT_WEAPON_AMMO.shotgun },
          rifle: { ...DEFAULT_WEAPON_AMMO.rifle },
        },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      character: {
        ...DEFAULT_CHARACTER,
        ...(parsed.character ?? {}),
      },
      upgrades: {
        ...DEFAULT_PROFILE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      armorPct: parsed.armorPct ?? DEFAULT_PROFILE.armorPct,
      equippedWeaponId: parsed.equippedWeaponId ?? DEFAULT_PROFILE.equippedWeaponId,
      ownedWeapons: parsed.ownedWeapons ?? DEFAULT_PROFILE.ownedWeapons,
      weaponAmmo: {
        unarmed: { ...DEFAULT_WEAPON_AMMO.unarmed, ...(parsed.weaponAmmo?.unarmed ?? {}) },
        lathi: { ...DEFAULT_WEAPON_AMMO.lathi, ...(parsed.weaponAmmo?.lathi ?? {}) },
        pistol: { ...DEFAULT_WEAPON_AMMO.pistol, ...(parsed.weaponAmmo?.pistol ?? {}) },
        smg: { ...DEFAULT_WEAPON_AMMO.smg, ...(parsed.weaponAmmo?.smg ?? {}) },
        shotgun: { ...DEFAULT_WEAPON_AMMO.shotgun, ...(parsed.weaponAmmo?.shotgun ?? {}) },
        rifle: { ...DEFAULT_WEAPON_AMMO.rifle, ...(parsed.weaponAmmo?.rifle ?? {}) },
      },
      storyProgress: {
        ...DEFAULT_STORY_PROGRESS,
        ...(parsed.storyProgress ?? {}),
        completedChapters: parsed.storyProgress?.completedChapters ?? [],
        ownedBusinesses: parsed.storyProgress?.ownedBusinesses ?? [],
      },
      ownedBikes: Array.from(
        new Set([...(parsed.ownedBikes ?? []), ...ALL_VEHICLE_IDS])
      ),
      ownedWheels: parsed.ownedWheels ?? DEFAULT_PROFILE.ownedWheels,
      ownedBoxes: parsed.ownedBoxes ?? DEFAULT_PROFILE.ownedBoxes,
      ownedOutfits: parsed.ownedOutfits ?? DEFAULT_PROFILE.ownedOutfits,
      unlockedNeighborhoods:
        parsed.unlockedNeighborhoods ?? DEFAULT_PROFILE.unlockedNeighborhoods,
      dailyMissionsDone: parsed.dailyMissionsDone ?? [],
      recentEarnings: parsed.recentEarnings ?? [],
    };
  } catch {
    return {
      ...DEFAULT_PROFILE,
      character: { ...DEFAULT_CHARACTER },
      storyProgress: { ...DEFAULT_STORY_PROGRESS },
    };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProfile(): PlayerProfile {
  const fresh: PlayerProfile = {
    ...DEFAULT_PROFILE,
    character: { ...DEFAULT_CHARACTER },
    upgrades: { engine: 0, handling: 0, fuel: 0, armor: 0 },
    weaponAmmo: {
      unarmed: { ...DEFAULT_WEAPON_AMMO.unarmed },
      lathi: { ...DEFAULT_WEAPON_AMMO.lathi },
      pistol: { ...DEFAULT_WEAPON_AMMO.pistol },
      smg: { ...DEFAULT_WEAPON_AMMO.smg },
      shotgun: { ...DEFAULT_WEAPON_AMMO.shotgun },
      rifle: { ...DEFAULT_WEAPON_AMMO.rifle },
    },
    storyProgress: { ...DEFAULT_STORY_PROGRESS },
    recentEarnings: [],
    dailyMissionsDone: [],
  };
  saveProfile(fresh);
  return fresh;
}

export function xpForNextLevel(level: number): number {
  return level * 250;
}

export function applyDeliveryReward(
  prev: PlayerProfile,
  result: DeliveryResult,
  missionId: string
): PlayerProfile {
  let nextXp = prev.xp + result.xpGained;
  let nextLevel = prev.level;
  while (nextXp >= xpForNextLevel(nextLevel)) {
    nextXp -= xpForNextLevel(nextLevel);
    nextLevel += 1;
  }

  const totalDel = prev.totalDeliveries + (result.completed ? 1 : 0);
  const nextAvgRating = result.completed
    ? Number(
        (
          (prev.averageRating * prev.totalDeliveries + result.customerRating) /
          Math.max(1, totalDel)
        ).toFixed(2)
      )
    : prev.averageRating;

  const dailyDone =
    result.completed && !prev.dailyMissionsDone.includes(missionId)
      ? [...prev.dailyMissionsDone, missionId]
      : prev.dailyMissionsDone;

  const newRecord = result.completed
    ? [
        {
          id: `${missionId}-${Date.now()}`,
          title: result.missionTitle,
          category: result.category,
          coins: result.totalCoinsEarned,
          rating: result.customerRating,
          timestamp: Date.now(),
        },
        ...prev.recentEarnings,
      ].slice(0, 12)
    : prev.recentEarnings;

  return {
    ...prev,
    level: nextLevel,
    xp: nextXp,
    coins: prev.coins + result.totalCoinsEarned,
    totalEarnings: prev.totalEarnings + result.totalCoinsEarned,
    totalDeliveries: totalDel,
    averageRating: nextAvgRating,
    dailyMissionsDone: dailyDone,
    recentEarnings: newRecord,
  };
}

export function applyStoryReward(
  prev: PlayerProfile,
  result: StoryResult,
  chapter: StoryChapterSpec
): PlayerProfile {
  if (!result.completed) return prev;

  let nextXp = prev.xp + result.rewardXp;
  let nextLevel = prev.level;
  while (nextXp >= xpForNextLevel(nextLevel)) {
    nextXp -= xpForNextLevel(nextLevel);
    nextLevel += 1;
  }

  const completedChapters = prev.storyProgress.completedChapters.includes(
    chapter.id
  )
    ? prev.storyProgress.completedChapters
    : [...prev.storyProgress.completedChapters, chapter.id];

  const ownedBusinesses =
    chapter.unlockBusinessName &&
    !prev.storyProgress.ownedBusinesses.includes(chapter.unlockBusinessName)
      ? [...prev.storyProgress.ownedBusinesses, chapter.unlockBusinessName]
      : prev.storyProgress.ownedBusinesses;

  const ownedBikes =
    chapter.unlockBikeId && !prev.ownedBikes.includes(chapter.unlockBikeId)
      ? [...prev.ownedBikes, chapter.unlockBikeId]
      : prev.ownedBikes;

  const passiveGain = chapter.unlockBusinessName ? 150 : 0;
  const alreadyCleared = prev.storyProgress.completedChapters.includes(
    chapter.id
  );

  const newRecord = [
    {
      id: `story-${chapter.id}-${Date.now()}`,
      title: `Chapter ${chapter.chapterNumber}: ${chapter.title}`,
      category: 'VIP' as const,
      coins: result.rewardCoins,
      rating: 5.0,
      timestamp: Date.now(),
    },
    ...prev.recentEarnings,
  ].slice(0, 12);

  return {
    ...prev,
    level: nextLevel,
    xp: nextXp,
    coins: prev.coins + result.rewardCoins,
    totalEarnings: prev.totalEarnings + result.rewardCoins,
    ownedBikes,
    recentEarnings: newRecord,
    storyProgress: {
      completedChapters,
      unlockedRank: result.newRank,
      ownedBusinesses,
      empirePassiveIncome: alreadyCleared
        ? prev.storyProgress.empirePassiveIncome
        : prev.storyProgress.empirePassiveIncome + passiveGain,
    },
  };
}
