export type ScreenMode =
  | 'MENU'
  | 'PLAYING'
  | 'FREE_RIDE'
  | 'STORY'
  | 'GARAGE'
  | 'EARNINGS'
  | 'MISSIONS'
  | 'SETTINGS';

export type WeatherMode = 'SUNNY' | 'GOLDEN_HOUR' | 'RAINY' | 'NIGHT';

export type MissionCategory =
  | 'LUNCH_RUSH'
  | 'EXPRESS'
  | 'MULTI_STOP'
  | 'OFFICE_LUNCH'
  | 'RAINY_RUSH'
  | 'VIP';

export type NeighborhoodId =
  | 'dadar_bazaar'
  | 'cyberabad_it'
  | 'gulmohar_homes'
  | 'colaba_market';

export type CityZoneId =
  | 'DOWNTOWN'
  | 'UNDERGROUND_PARKING'
  | 'SKYWAY'
  | 'LUXURY_ESTATES'
  | 'SLUMS'
  | 'SHOPPING_MALL'
  | 'NIGHTLIFE'
  | 'INDUSTRIAL'
  | 'POLICE_HQ'
  | 'HOSPITAL'
  | 'GANG_TURF'
  | 'RIVERFRONT';

export type BikeVisualStyle =
  | 'scooter'
  | 'commuter'
  | 'cruiser'
  | 'sport'
  | 'sports_car'
  | 'luxury_sedan'
  | 'suv'
  | 'supercar'
  | 'offroad'
  | 'police_cruiser'
  | 'taxi';

export type VehicleCategory =
  | 'Scooter'
  | 'Motorcycle'
  | 'Sports Car'
  | 'Luxury Sedan'
  | 'SUV'
  | 'Supercar'
  | 'Off-Road'
  | 'Police Cruiser'
  | 'Taxi';

export type WeaponId =
  | 'unarmed'
  | 'lathi'
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'Melee' | 'Handgun' | 'SMG' | 'Shotgun' | 'Assault Rifle';
  description: string;
  price: number;
  ammoPackPrice: number;
  ammoPackCount: number;
  magSize: number;
  maxReserve: number;
  damage: number;
  range: number;
  fireCooldownSec: number;
  reloadSec: number;
  pellets?: number;
  spreadRad?: number;
  isMelee: boolean;
  driveByAllowed: boolean;
}

export interface BikeSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  style: BikeVisualStyle;
  description: string;
  topSpeedKmh: number;
  acceleration: number; // 1..100 rating
  handling: number; // 1..100 rating
  durability: number; // 1..100 armor/toughness rating
  fuelCapacity: number; // liters / units
  deliveryCapacity: number; // max tiffins carried at once
  price: number;
  unlockLevel: number;
  defaultColor: string;
}

export interface WheelSpec {
  id: string;
  name: string;
  style: 'classic' | 'chrome' | 'gold' | 'carbon' | 'offroad';
  rimColor: string;
  accentColor: string;
  handlingBonus: number;
  speedBonusKmh: number;
  durabilityBonus: number;
  price: number;
  description: string;
}

export type SkinToneId = 'fair' | 'tan' | 'medium' | 'deep';
export type HairStyleId =
  | 'fade'
  | 'pompadour'
  | 'cornrows'
  | 'quiff'
  | 'beanie'
  | 'cap';
export type TopStyleId =
  | 'leather_jacket'
  | 'bomber'
  | 'hoodie'
  | 'tshirt'
  | 'vest';
export type ShoeStyleId = 'sneakers' | 'boots' | 'high_tops';
export type SunglassesStyleId = 'none' | 'aviator' | 'wayfarer' | 'visor';
export type WatchStyleId = 'none' | 'gold' | 'steel' | 'chrono';
export type ChainAccessoryId = 'none' | 'gold_chain' | 'silver_chain';
export type BodyBuildId = 'lean' | 'athletic' | 'broad';

export interface CharacterAppearance {
  skinTone: SkinToneId;
  build: BodyBuildId;
  hairStyle: HairStyleId;
  hairColor: string;
  topStyle: TopStyleId;
  topColor: string;
  undershirtColor: string;
  pantsColor: string;
  shoeStyle: ShoeStyleId;
  shoeColor: string;
  sunglasses: SunglassesStyleId;
  watchStyle: WatchStyleId;
  chainAccessory: ChainAccessoryId;
}

export interface DeliveryBoxSpec {
  id: string;
  name: string;
  tier: number;
  capacityBonus: number;
  heatBonusPct: number;
  price: number;
  accentColor: string;
  description: string;
}

export interface RiderOutfitSpec {
  id: string;
  name: string;
  jacketColor: string;
  helmetColor: string;
  visorColor: string;
  price: number;
  description: string;
}

export interface CityPOI {
  id: string;
  name: string;
  type: 'PICKUP' | 'DROPOFF' | 'FUEL' | 'GARAGE' | 'WEAPON_SHOP';
  neighborhood: NeighborhoodId;
  x: number;
  z: number;
  roadX: number;
  roadZ: number;
  districtLabel: string;
  specialty?: string;
}

export interface DeliveryStop {
  pickup: CityPOI;
  dropoff: CityPOI;
  dish: string;
  customerName: string;
  pickedUp: boolean;
  delivered: boolean;
}

export interface ActiveMission {
  id: string;
  title: string;
  category: MissionCategory;
  description: string;
  weather: WeatherMode;
  timeLimitSec: number;
  basePay: number;
  xpReward: number;
  stops: DeliveryStop[];
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Expert';
}

export interface DeliveryResult {
  missionTitle: string;
  category: MissionCategory;
  completed: boolean;
  timeTakenSec: number;
  timeRemainingSec: number;
  distanceMeters: number;
  customerRating: number; // 1.0 - 5.0
  basePayment: number;
  timeBonus: number;
  safeDrivingBonus: number;
  perfectParkingBonus: number;
  totalCoinsEarned: number;
  xpGained: number;
  collisionsCount: number;
}

export interface EarningsRecord {
  id: string;
  title: string;
  category: MissionCategory;
  coins: number;
  rating: number;
  timestamp: number;
}


export type EmpireRank =
  | 'Street Rider'
  | 'Alley Runner'
  | 'Turf Enforcer'
  | 'Syndicate Captain'
  | 'Metro Mogul'
  | 'City Kingpin';

export type StoryChapterId =
  | 'ch1_first_deal'
  | 'ch2_street_rival'
  | 'ch3_midnight_escape'
  | 'ch4_city_business'
  | 'ch5_the_heist'
  | 'ch6_final_empire';

export type StoryObjectiveKind =
  | 'GO_TO'
  | 'MEET_ON_FOOT'
  | 'COLLECT'
  | 'INTERCEPT_TARGETS'
  | 'ESCAPE_PURSUIT'
  | 'BREACH_ON_FOOT';

export type CutsceneShotKind =
  | 'HERO_LOW'
  | 'CONTACT_DUO'
  | 'GARAGE_CREW'
  | 'SIREN_REVEAL'
  | 'SKYLINE_PAN'
  | 'WATERFRONT_FINALE';

export interface CutsceneBeat {
  speaker: string;
  role: string;
  line: string;
  shot: CutsceneShotKind;
  durationSec: number;
}

export interface StoryCutscene {
  title: string;
  subtitle: string;
  focusX: number;
  focusZ: number;
  focusY?: number;
  beats: CutsceneBeat[];
}

export interface StoryObjective {
  id: string;
  kind: StoryObjectiveKind;
  label: string;
  hint: string;
  targetX: number;
  targetZ: number;
  targetY?: number;
  locationName: string;
  requiredCount?: number;
  requireOnFoot?: boolean;
  spawnPursuit?: boolean;
  pursuitCount?: number;
  pursuitMode?: 'POLICE' | 'RIVAL';
  triggerMidCutscene?: StoryCutscene;
}

export interface StoryChapterSpec {
  id: StoryChapterId;
  chapterNumber: number;
  title: string;
  tagline: string;
  contactName: string;
  contactRole: string;
  districtName: string;
  briefing: string;
  weather: WeatherMode;
  timeOfDayHour: number;
  timeLimitSec: number;
  spawnX: number;
  spawnZ: number;
  spawnHeading: number;
  rewardCoins: number;
  rewardXp: number;
  rewardRank: EmpireRank;
  rewardUnlockText: string;
  unlockBikeId?: string;
  unlockBusinessName?: string;
  introCutscene: StoryCutscene;
  outroCutscene: StoryCutscene;
  objectives: StoryObjective[];
}

export interface StoryResult {
  chapterId: StoryChapterId;
  chapterNumber: number;
  chapterTitle: string;
  completed: boolean;
  failReason?: string;
  timeTakenSec: number;
  distanceMeters: number;
  collisionsCount: number;
  rewardCoins: number;
  rewardXp: number;
  newRank: EmpireRank;
  unlockedRewardText: string;
}

export interface StoryProgress {
  completedChapters: StoryChapterId[];
  unlockedRank: EmpireRank;
  ownedBusinesses: string[];
  empirePassiveIncome: number;
}

export interface PlayerProfile {
  riderName: string;
  level: number;
  xp: number;
  coins: number;
  totalEarnings: number;
  totalDeliveries: number;
  averageRating: number;
  soundEnabled: boolean;
  weatherPref: WeatherMode | 'AUTO';
  showMobileControls: 'AUTO' | 'ALWAYS' | 'OFF';
  activeBikeId: string;
  activeBikeColor: string;
  activeWheelId: string;
  activeBoxId: string;
  activeOutfitId: string;
  ownedBikes: string[];
  ownedWheels: string[];
  ownedBoxes: string[];
  ownedOutfits: string[];
  unlockedNeighborhoods: NeighborhoodId[];
  character: CharacterAppearance;
  upgrades: {
    engine: number; // 0..5
    handling: number; // 0..5
    fuel: number; // 0..5
    armor: number; // 0..5
  };
  armorPct: number; // 0..100 body armor vest
  equippedWeaponId: WeaponId;
  ownedWeapons: WeaponId[];
  weaponAmmo: Record<WeaponId, { mag: number; reserve: number }>;
  dailyMissionsDone: string[];
  recentEarnings: EarningsRecord[];
  storyProgress: StoryProgress;
}
