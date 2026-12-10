import {
  ActiveMission,
  BikeSpec,
  CityPOI,
  DeliveryBoxSpec,
  MissionCategory,
  NeighborhoodId,
  RiderOutfitSpec,
  SkinToneId,
  WeatherMode,
  WeaponId,
  WeaponSpec,
  WheelSpec,
} from '../types/game';

/**
 * Road network coordinates:
 * 7 North-South avenues & 7 East-West avenues at:
 * -240, -160, -80, 0, 80, 160, 240 (total playable city: -280 to +280 meters)
 * East River Canal occupies x = 181..219 with bridges along every E-W avenue.
 * Midtown Express Skyway runs elevated along z = -80 (x = -195..145 at y = 6.6m).
 */
export const ROAD_LINES = [-240, -160, -80, 0, 80, 160, 240] as const;
export const ROAD_WIDTH = 14;
export const SIDEWALK_WIDTH = 2.6;
export const CITY_HALF_SIZE = 280;
export const RIVER_CENTER_X = 200;
export const RIVER_HALF_WIDTH = 19;
export const SKYWAY_Z = -80;
export const SKYWAY_Y = 6.6;

export function getCityDistrictLabel(x: number, z: number, y = 0): string {
  if (y < -1.5 && x >= 15 && x <= 72 && z >= -72 && z <= -8) {
    return 'Underground Parking Garage';
  }
  if (y > 3.2 && Math.abs(z - SKYWAY_Z) < 8) {
    return 'Midtown Express Skyway';
  }
  if (x >= 176 && x <= 224) {
    return 'East River Bridges';
  }
  if (x >= 225) {
    return z < 40 ? 'Luxury Waterfront Estates' : 'Harbour Gang Docks';
  }
  if (x >= 7 && x <= 73 && z >= -73 && z <= -7) {
    return 'Underground Parking Plaza';
  }
  if (x >= -73 && x <= -7 && z >= -153 && z <= -87) {
    return 'Central Police HQ';
  }
  if (x >= 87 && x <= 153 && z >= -153 && z <= -87) {
    return 'City Care General Hospital';
  }
  if (x >= 7 && x <= 73 && z >= 7 && z <= 73) {
    return 'Grand Atrium Shopping Mall';
  }
  if (x >= -73 && x <= -7 && z >= 7 && z <= 153) {
    return 'Neon Nightclubs & Bistro Strip';
  }
  if (x >= 87 && x <= 153 && z >= -7 && z <= 153) {
    return 'Malabar Luxury Residential';
  }
  if (x <= -87 && z >= -153 && z <= -7) {
    return 'Old Bazaar Slums & Gullies';
  }
  if (x <= -87 && z >= 7 && z <= 153) {
    return 'Dockyard Industrial Zone';
  }
  if (z >= 167) {
    return 'Redline Gang Neighbourhood';
  }
  if (x >= -73 && x <= 153 && z <= -7) {
    return 'Downtown Skyscrapers';
  }
  return 'Metro Central Boulevard';
}

export const NEIGHBORHOOD_META: Record<
  NeighborhoodId,
  { name: string; vibe: string; unlockCost: number; color: string }
> = {
  dadar_bazaar: {
    name: 'Dadar Food Bazaar',
    vibe: 'Bustling tiffin centres, chai corners & lively local lanes',
    unlockCost: 0,
    color: '#F59E0B',
  },
  gulmohar_homes: {
    name: 'Gulmohar Apartments',
    vibe: 'Tree-lined residential towers, balconies & neighborhood parks',
    unlockCost: 0,
    color: '#10B981',
  },
  cyberabad_it: {
    name: 'Cyberabad IT Park',
    vibe: 'Glass office towers, corporate lobbies & express boulevards',
    unlockCost: 600,
    color: '#0EA5E9',
  },
  colaba_market: {
    name: 'Colaba Heritage Chowk',
    vibe: 'Busy markets, restaurants, clocktower & waterfront plaza',
    unlockCost: 1100,
    color: '#8B5CF6',
  },
};

export const CITY_POIS: CityPOI[] = [
  // PICKUP LOCATIONS (Restaurants, Local Kitchens, Tiffin Centres)
  {
    id: 'pick_annapurna',
    name: 'Annapurna Tiffin Centre',
    type: 'PICKUP',
    neighborhood: 'dadar_bazaar',
    x: -102,
    z: -80,
    roadX: -102,
    roadZ: -80,
    districtLabel: 'Dadar Food Bazaar',
    specialty: 'Home-style Maharashtrian Thali',
  },
  {
    id: 'pick_udupi',
    name: 'Udupi Sagar Kitchen',
    type: 'PICKUP',
    neighborhood: 'dadar_bazaar',
    x: -80,
    z: -120,
    roadX: -80,
    roadZ: -120,
    districtLabel: 'Dadar Food Bazaar',
    specialty: 'Crispy Masala Dosa & Idli',
  },
  {
    id: 'pick_spice_route',
    name: 'Spice Route Biryani',
    type: 'PICKUP',
    neighborhood: 'colaba_market',
    x: 80,
    z: 42,
    roadX: 80,
    roadZ: 42,
    districtLabel: 'Colaba Market',
    specialty: 'Hyderabadi Dum Biryani',
  },
  {
    id: 'pick_ganesh',
    name: 'Shree Ganesh Rasoi',
    type: 'PICKUP',
    neighborhood: 'gulmohar_homes',
    x: -44,
    z: 80,
    roadX: -44,
    roadZ: 80,
    districtLabel: 'Gulmohar Apartments',
    specialty: 'Rajma Chawal & Phulkas',
  },
  {
    id: 'pick_chai_corner',
    name: 'Bombay Chai & Snacks',
    type: 'PICKUP',
    neighborhood: 'cyberabad_it',
    x: 42,
    z: -80,
    roadX: 42,
    roadZ: -80,
    districtLabel: 'Cyberabad IT Park',
    specialty: 'Cutting Chai & Vada Pav',
  },
  {
    id: 'pick_royal_thali',
    name: 'Royal Gujarati Thali',
    type: 'PICKUP',
    neighborhood: 'colaba_market',
    x: 120,
    z: 80,
    roadX: 120,
    roadZ: 80,
    districtLabel: 'Colaba Market',
    specialty: 'Farsan & Dal Dhokli',
  },

  // DROPOFF LOCATIONS (Offices, IT Parks, Apartments)
  {
    id: 'drop_horizon_it',
    name: 'Horizon IT Tower A',
    type: 'DROPOFF',
    neighborhood: 'cyberabad_it',
    x: 80,
    z: -118,
    roadX: 80,
    roadZ: -118,
    districtLabel: 'Cyberabad IT Park',
  },
  {
    id: 'drop_infotech_b',
    name: 'Infotech Park Gate 2',
    type: 'DROPOFF',
    neighborhood: 'cyberabad_it',
    x: 120,
    z: -80,
    roadX: 120,
    roadZ: -80,
    districtLabel: 'Cyberabad IT Park',
  },
  {
    id: 'drop_lotus_apts',
    name: 'Lotus Residency Block C',
    type: 'DROPOFF',
    neighborhood: 'gulmohar_homes',
    x: -80,
    z: 118,
    roadX: -80,
    roadZ: 118,
    districtLabel: 'Gulmohar Apartments',
  },
  {
    id: 'drop_marigold_heights',
    name: 'Marigold Heights',
    type: 'DROPOFF',
    neighborhood: 'gulmohar_homes',
    x: -120,
    z: 80,
    roadX: -120,
    roadZ: 80,
    districtLabel: 'Gulmohar Apartments',
  },
  {
    id: 'drop_emerald_plaza',
    name: 'Emerald Business Plaza',
    type: 'DROPOFF',
    neighborhood: 'colaba_market',
    x: 80,
    z: 118,
    roadX: 80,
    roadZ: 118,
    districtLabel: 'Colaba Market',
  },
  {
    id: 'drop_saffron_studios',
    name: 'Saffron Media Studios',
    type: 'DROPOFF',
    neighborhood: 'dadar_bazaar',
    x: -160,
    z: -42,
    roadX: -160,
    roadZ: -42,
    districtLabel: 'Dadar Food Bazaar',
  },
  {
    id: 'drop_banyan_villa',
    name: 'Banyan Courtyard Homes',
    type: 'DROPOFF',
    neighborhood: 'gulmohar_homes',
    x: 0,
    z: 118,
    roadX: 0,
    roadZ: 118,
    districtLabel: 'Gulmohar Apartments',
  },
  {
    id: 'drop_metro_towers',
    name: 'Metro Financial Hub',
    type: 'DROPOFF',
    neighborhood: 'cyberabad_it',
    x: 160,
    z: -42,
    roadX: 160,
    roadZ: -42,
    districtLabel: 'Cyberabad IT Park',
  },

  // EXPANDED CITY LANDMARK PICKUPS & DROPOFFS
  {
    id: 'pick_neon_bistro',
    name: 'Club Eclipse & Midnight Bistro',
    type: 'PICKUP',
    neighborhood: 'colaba_market',
    x: 0,
    z: 42,
    roadX: 0,
    roadZ: 42,
    districtLabel: 'Nightclubs & Restaurants',
    specialty: 'Late-Night Tandoori & Mocktails',
  },
  {
    id: 'pick_mall_foodcourt',
    name: 'Grand Atrium Mall Food Court',
    type: 'PICKUP',
    neighborhood: 'cyberabad_it',
    x: 80,
    z: 40,
    roadX: 80,
    roadZ: 40,
    districtLabel: 'Shopping Mall',
    specialty: 'Gourmet Thali & Express Bento',
  },
  {
    id: 'drop_hospital',
    name: 'City Care General Hospital',
    type: 'DROPOFF',
    neighborhood: 'cyberabad_it',
    x: 80,
    z: -120,
    roadX: 80,
    roadZ: -120,
    districtLabel: 'Hospital Campus',
  },
  {
    id: 'drop_police_hq',
    name: 'Central City Police HQ',
    type: 'DROPOFF',
    neighborhood: 'dadar_bazaar',
    x: -80,
    z: -120,
    roadX: -80,
    roadZ: -120,
    districtLabel: 'Police Station',
  },
  {
    id: 'drop_luxury_villas',
    name: 'Malabar Crest Luxury Villas',
    type: 'DROPOFF',
    neighborhood: 'gulmohar_homes',
    x: 160,
    z: 40,
    roadX: 160,
    roadZ: 40,
    districtLabel: 'Luxury Residential',
  },
  {
    id: 'drop_east_estates',
    name: 'East Bank Waterfront Mansions',
    type: 'DROPOFF',
    neighborhood: 'gulmohar_homes',
    x: 240,
    z: -40,
    roadX: 240,
    roadZ: -40,
    districtLabel: 'East River Luxury Estates',
  },
  {
    id: 'drop_slum_lane',
    name: 'Old Bazaar Narrow Gullies',
    type: 'DROPOFF',
    neighborhood: 'dadar_bazaar',
    x: -160,
    z: -80,
    roadX: -160,
    roadZ: -80,
    districtLabel: 'Slums & Narrow Streets',
  },
  {
    id: 'drop_industrial_docks',
    name: 'Dockyard Heavy Works Gate',
    type: 'DROPOFF',
    neighborhood: 'colaba_market',
    x: -160,
    z: 120,
    roadX: -160,
    roadZ: 120,
    districtLabel: 'Industrial Area',
  },
  {
    id: 'drop_gang_turf',
    name: 'Redline Corner Garage',
    type: 'DROPOFF',
    neighborhood: 'colaba_market',
    x: 0,
    z: 240,
    roadX: 0,
    roadZ: 240,
    districtLabel: 'Gang-Controlled Turf',
  },
  {
    id: 'drop_underground_parking',
    name: 'Downtown Underground Parking',
    type: 'DROPOFF',
    neighborhood: 'cyberabad_it',
    x: 42,
    z: -40,
    roadX: 0,
    roadZ: -40,
    districtLabel: 'Underground Parking (-1 Level)',
  },

  // PETROL PUMPS
  {
    id: 'fuel_central',
    name: 'Swadesh Petrol Pump (Central)',
    type: 'FUEL',
    neighborhood: 'dadar_bazaar',
    x: 0,
    z: -42,
    roadX: 0,
    roadZ: -42,
    districtLabel: 'Downtown Core',
  },
  {
    id: 'fuel_south',
    name: 'Swadesh Fuels (Colaba)',
    type: 'FUEL',
    neighborhood: 'colaba_market',
    x: 42,
    z: 160,
    roadX: 42,
    roadZ: 160,
    districtLabel: 'Colaba Market',
  },
  {
    id: 'fuel_east_bridge',
    name: 'East Bank Express Fuel',
    type: 'FUEL',
    neighborhood: 'gulmohar_homes',
    x: 240,
    z: 80,
    roadX: 240,
    roadZ: 80,
    districtLabel: 'East River Boulevard',
  },

  // FUNCTIONAL CUSTOMS GARAGES (Repair, Tune & Swap Vehicles Live)
  {
    id: 'garage_downtown',
    name: 'Downtown Customs Garage',
    type: 'GARAGE',
    neighborhood: 'cyberabad_it',
    x: 16,
    z: -106,
    roadX: 0,
    roadZ: -106,
    districtLabel: 'Downtown Core',
    specialty: 'Full Body Repair · Vehicle Swap & Tuning',
  },
  {
    id: 'garage_redline',
    name: 'Redline Street Garage',
    type: 'GARAGE',
    neighborhood: 'colaba_market',
    x: -54,
    z: 146,
    roadX: -54,
    roadZ: 160,
    districtLabel: 'Nightlife & Redline Turf',
    specialty: 'Street Customs · Rim Swap & Repairs',
  },

  // SHAKTI ARMS & ARMOURY (Fictional Indian-City Weapon Shops)
  {
    id: 'weapons_dadar',
    name: 'Shakti Arms & Armoury (Dadar)',
    type: 'WEAPON_SHOP',
    neighborhood: 'dadar_bazaar',
    x: -102,
    z: -42,
    roadX: -80,
    roadZ: -42,
    districtLabel: 'Dadar Food Bazaar',
    specialty: 'Lathis, Handguns, SMGs & Body Armor',
  },
  {
    id: 'weapons_downtown',
    name: 'Metro Tactical Armoury (Downtown)',
    type: 'WEAPON_SHOP',
    neighborhood: 'cyberabad_it',
    x: 42,
    z: -108,
    roadX: 42,
    roadZ: -80,
    districtLabel: 'Downtown Core',
    specialty: 'Shotguns, Tactical Carbines & Kevlar Vests',
  },
  {
    id: 'weapons_redline',
    name: 'Redline Underground Surplus',
    type: 'WEAPON_SHOP',
    neighborhood: 'colaba_market',
    x: -42,
    z: 174,
    roadX: -42,
    roadZ: 160,
    districtLabel: 'Redline Gang Neighbourhood',
    specialty: 'Street Firearms, Shells & Ammo Crates',
  },
];

export const BIKES_CATALOG: BikeSpec[] = [
  {
    id: 'bike_chetak',
    name: 'Vayu Classic 110',
    category: 'Scooter',
    style: 'scooter',
    description:
      'Nimble urban scooter built for squeezing through crowded markets and narrow gullies.',
    topSpeedKmh: 62,
    acceleration: 65,
    handling: 90,
    durability: 55,
    fuelCapacity: 100,
    deliveryCapacity: 2,
    price: 0,
    unlockLevel: 1,
    defaultColor: '#DC2626',
  },
  {
    id: 'bike_metro',
    name: 'Metro Spark 125',
    category: 'Motorcycle',
    style: 'commuter',
    description:
      'Dependable Indian commuter motorcycle with crisp mid-range torque and great mileage.',
    topSpeedKmh: 78,
    acceleration: 76,
    handling: 84,
    durability: 62,
    fuelCapacity: 130,
    deliveryCapacity: 3,
    price: 450,
    unlockLevel: 1,
    defaultColor: '#EA580C',
  },
  {
    id: 'bike_cruiser',
    name: 'Deccan Cruiser 350',
    category: 'Motorcycle',
    style: 'cruiser',
    description:
      'Heavy-frame thumper with rock-solid wet-road stability and extra luggage capacity.',
    topSpeedKmh: 92,
    acceleration: 82,
    handling: 76,
    durability: 74,
    fuelCapacity: 160,
    deliveryCapacity: 4,
    price: 1100,
    unlockLevel: 2,
    defaultColor: '#1E3A8A',
  },
  {
    id: 'bike_interceptor',
    name: 'Saffron Interceptor 650',
    category: 'Motorcycle',
    style: 'sport',
    description:
      'Twin-cylinder street bike engineered for rapid highway lane-splitting and express drops.',
    topSpeedKmh: 118,
    acceleration: 94,
    handling: 88,
    durability: 68,
    fuelCapacity: 150,
    deliveryCapacity: 4,
    price: 1950,
    unlockLevel: 3,
    defaultColor: '#DC2626',
  },
  {
    id: 'car_sports',
    name: 'Apex GT Coupe',
    category: 'Sports Car',
    style: 'sports_car',
    description:
      'Low-slung twin-turbo street coupe with razor-sharp cornering and aggressive aero.',
    topSpeedKmh: 138,
    acceleration: 91,
    handling: 87,
    durability: 80,
    fuelCapacity: 190,
    deliveryCapacity: 5,
    price: 1400,
    unlockLevel: 1,
    defaultColor: '#F59E0B',
  },
  {
    id: 'car_sedan',
    name: 'Monarch Executive V8',
    category: 'Luxury Sedan',
    style: 'luxury_sedan',
    description:
      'Plush VIP flagship saloon with long-wheelbase stability, chrome trim, and quiet V8 pull.',
    topSpeedKmh: 126,
    acceleration: 84,
    handling: 83,
    durability: 92,
    fuelCapacity: 220,
    deliveryCapacity: 6,
    price: 1850,
    unlockLevel: 2,
    defaultColor: '#1E293B',
  },
  {
    id: 'car_suv',
    name: 'Vajra Armoured SUV',
    category: 'SUV',
    style: 'suv',
    description:
      'Commanding full-size street boss SUV that shrugs off heavy traffic impacts with ease.',
    topSpeedKmh: 116,
    acceleration: 80,
    handling: 75,
    durability: 100,
    fuelCapacity: 250,
    deliveryCapacity: 6,
    price: 2350,
    unlockLevel: 2,
    defaultColor: '#334155',
  },
  {
    id: 'car_offroad',
    name: 'Bison 4x4 Trailblazer',
    category: 'Off-Road',
    style: 'offroad',
    description:
      'Lifted off-road rig with external roll cage, knobby tyres, bull bar, and rugged clearance.',
    topSpeedKmh: 112,
    acceleration: 83,
    handling: 82,
    durability: 100,
    fuelCapacity: 240,
    deliveryCapacity: 5,
    price: 2650,
    unlockLevel: 3,
    defaultColor: '#059669',
  },
  {
    id: 'car_super',
    name: 'Veloce Hyperion V12',
    category: 'Supercar',
    style: 'supercar',
    description:
      'Mid-engine carbon hypercar built for tearing across the Midtown Skyway and East Bridges.',
    topSpeedKmh: 168,
    acceleration: 100,
    handling: 95,
    durability: 76,
    fuelCapacity: 200,
    deliveryCapacity: 4,
    price: 4200,
    unlockLevel: 4,
    defaultColor: '#DC2626',
  },
  {
    id: 'car_taxi',
    name: 'Kaali-Peeli Metro Cab',
    category: 'Taxi',
    style: 'taxi',
    description:
      'Iconic Indian black-and-yellow city taxi with rooftop TAXI sign and tough urban suspension.',
    topSpeedKmh: 118,
    acceleration: 78,
    handling: 84,
    durability: 86,
    fuelCapacity: 190,
    deliveryCapacity: 5,
    price: 950,
    unlockLevel: 1,
    defaultColor: '#18181B',
  },
  {
    id: 'car_police',
    name: 'Metro Police Interceptor',
    category: 'Police Cruiser',
    style: 'police_cruiser',
    description:
      'High-output Metro Police patrol cruiser with working red/blue rooftop lightbar and push bumper (Press H for Siren).',
    topSpeedKmh: 148,
    acceleration: 92,
    handling: 88,
    durability: 96,
    fuelCapacity: 230,
    deliveryCapacity: 4,
    price: 2900,
    unlockLevel: 3,
    defaultColor: '#F8FAFC',
  },
];

export const ARMOR_VEST_PRICE = 300;

export const WEAPONS_CATALOG: WeaponSpec[] = [
  {
    id: 'unarmed',
    name: 'Street Brawler (Bare Hands)',
    shortName: 'Fists',
    category: 'Melee',
    description: 'Fast alternating left-right street punches and heavy kicks.',
    price: 0,
    ammoPackPrice: 0,
    ammoPackCount: 0,
    magSize: 0,
    maxReserve: 0,
    damage: 26,
    range: 2.6,
    fireCooldownSec: 0.34,
    reloadSec: 0,
    isMelee: true,
    driveByAllowed: false,
  },
  {
    id: 'lathi',
    name: 'Bamboo Lathi Baton',
    shortName: 'Lathi',
    category: 'Melee',
    description:
      'Classic Indian street-patrol hardwood lathi with massive knockback and instant KO punch.',
    price: 150,
    ammoPackPrice: 0,
    ammoPackCount: 0,
    magSize: 0,
    maxReserve: 0,
    damage: 44,
    range: 3.1,
    fireCooldownSec: 0.38,
    reloadSec: 0,
    isMelee: true,
    driveByAllowed: false,
  },
  {
    id: 'pistol',
    name: 'Desi 9mm Compact',
    shortName: '9mm Pistol',
    category: 'Handgun',
    description:
      'Reliable semi-automatic street sidearm. Supports on-foot aim and drive-by firing from vehicles.',
    price: 450,
    ammoPackPrice: 60,
    ammoPackCount: 24,
    magSize: 12,
    maxReserve: 72,
    damage: 34,
    range: 42,
    fireCooldownSec: 0.26,
    reloadSec: 1.15,
    pellets: 1,
    spreadRad: 0.025,
    isMelee: false,
    driveByAllowed: true,
  },
  {
    id: 'smg',
    name: 'Kala-9 Micro SMG',
    shortName: 'Micro SMG',
    category: 'SMG',
    description:
      'High-rate compact submachine gun built for close street skirmishes and fast drive-bys.',
    price: 950,
    ammoPackPrice: 110,
    ammoPackCount: 56,
    magSize: 28,
    maxReserve: 168,
    damage: 22,
    range: 38,
    fireCooldownSec: 0.11,
    reloadSec: 1.35,
    pellets: 1,
    spreadRad: 0.065,
    isMelee: false,
    driveByAllowed: true,
  },
  {
    id: 'shotgun',
    name: 'Bazaar 12G Pump',
    shortName: '12G Pump',
    category: 'Shotgun',
    description:
      'Heavy twin-tube pump shotgun firing a devastating 5-pellet close-range spread.',
    price: 1450,
    ammoPackPrice: 120,
    ammoPackCount: 12,
    magSize: 6,
    maxReserve: 36,
    damage: 24,
    range: 24,
    fireCooldownSec: 0.68,
    reloadSec: 1.65,
    pellets: 5,
    spreadRad: 0.14,
    isMelee: false,
    driveByAllowed: false,
  },
  {
    id: 'rifle',
    name: 'Vajra Tactical Carbine',
    shortName: 'Carbine',
    category: 'Assault Rifle',
    description:
      'Precision long-range syndicate carbine that shreds pursuing police cruisers and roadblocks.',
    price: 2200,
    ammoPackPrice: 150,
    ammoPackCount: 48,
    magSize: 24,
    maxReserve: 144,
    damage: 42,
    range: 64,
    fireCooldownSec: 0.16,
    reloadSec: 1.5,
    pellets: 1,
    spreadRad: 0.02,
    isMelee: false,
    driveByAllowed: false,
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponSpec> = WEAPONS_CATALOG.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<WeaponId, WeaponSpec>
);

export const WHEEL_CATALOG: WheelSpec[] = [
  {
    id: 'wheel_classic',
    name: 'Street 5-Spoke Alloy',
    style: 'classic',
    rimColor: '#D4D4D8',
    accentColor: '#334155',
    handlingBonus: 0,
    speedBonusKmh: 0,
    durabilityBonus: 0,
    price: 0,
    description: 'Clean factory silver 5-spoke street alloys.',
  },
  {
    id: 'wheel_chrome',
    name: 'Deep-Dish Chrome',
    style: 'chrome',
    rimColor: '#F8FAFC',
    accentColor: '#94A3B8',
    handlingBonus: 3,
    speedBonusKmh: 2,
    durabilityBonus: 2,
    price: 350,
    description: 'Mirror-polished multi-spoke rims for luxury cruisers.',
  },
  {
    id: 'wheel_gold',
    name: 'Don Gold Wire Spoke',
    style: 'gold',
    rimColor: '#FBBF24',
    accentColor: '#78350F',
    handlingBonus: 4,
    speedBonusKmh: 3,
    durabilityBonus: 4,
    price: 600,
    description: 'Signature gangster gold-anodized rims with deep lip.',
  },
  {
    id: 'wheel_carbon',
    name: 'Aero Carbon Track',
    style: 'carbon',
    rimColor: '#1E293B',
    accentColor: '#EF4444',
    handlingBonus: 7,
    speedBonusKmh: 6,
    durabilityBonus: 3,
    price: 850,
    description: 'Ultra-lightweight forged carbon blades with red caliper trim.',
  },
  {
    id: 'wheel_offroad',
    name: 'Baja Beadlock 4x4',
    style: 'offroad',
    rimColor: '#475569',
    accentColor: '#F59E0B',
    handlingBonus: 5,
    speedBonusKmh: 1,
    durabilityBonus: 14,
    price: 720,
    description: 'Reinforced beadlock rims & heavy tread for rough curb impacts.',
  },
];

export const CHARACTER_SKIN_TONES: { id: SkinToneId; label: string; hex: string }[] = [
  { id: 'fair', label: 'Fair', hex: '#E5B28A' },
  { id: 'tan', label: 'Warm Tan', hex: '#C68642' },
  { id: 'medium', label: 'Bronze', hex: '#A5693B' },
  { id: 'deep', label: 'Deep Espresso', hex: '#6F4327' },
];

export const CHARACTER_COLOR_SWATCHES = {
  hair: [
    { name: 'Jet Black', hex: '#111827' },
    { name: 'Espresso', hex: '#451A03' },
    { name: 'Ash Blonde', hex: '#CA8A04' },
    { name: 'Platinum', hex: '#E2E8F0' },
    { name: 'Crimson Dye', hex: '#B91C1C' },
  ],
  top: [
    { name: 'Onyx Black', hex: '#18181B' },
    { name: 'Blood Red', hex: '#B91C1C' },
    { name: 'Royal Navy', hex: '#1E3A8A' },
    { name: 'Olive Tactical', hex: '#3F6212' },
    { name: 'Saddle Brown', hex: '#78350F' },
    { name: 'Ivory White', hex: '#F1F5F9' },
    { name: 'Sunset Orange', hex: '#EA580C' },
  ],
  undershirt: [
    { name: 'Crimson Tee', hex: '#DC2626' },
    { name: 'Crisp White', hex: '#F8FAFC' },
    { name: 'Charcoal', hex: '#334155' },
    { name: 'Gold Amber', hex: '#F59E0B' },
    { name: 'Electric Cyan', hex: '#0284C7' },
  ],
  pants: [
    { name: 'Indigo Denim', hex: '#1E3A5F' },
    { name: 'Washed Blue', hex: '#3B82F6' },
    { name: 'Black Selvedge', hex: '#18181B' },
    { name: 'Khaki Cargo', hex: '#92400E' },
    { name: 'Slate Track', hex: '#334155' },
  ],
  shoes: [
    { name: 'Triple White', hex: '#F8FAFC' },
    { name: 'Stealth Black', hex: '#18181B' },
    { name: 'Bred Crimson', hex: '#DC2626' },
    { name: 'Timber Tan', hex: '#B45309' },
    { name: 'Gold Trim', hex: '#D97706' },
  ],
};

export const BIKE_COLOR_SWATCHES = [
  { name: 'Coastal Teal', hex: '#0D9488' },
  { name: 'Marigold Orange', hex: '#EA580C' },
  { name: 'Royal Indigo', hex: '#1E3A8A' },
  { name: 'Crimson Express', hex: '#DC2626' },
  { name: 'Emerald Mint', hex: '#059669' },
  { name: 'Midnight Graphite', hex: '#334155' },
  { name: 'Saffron Gold', hex: '#D97706' },
  { name: 'Pearl White', hex: '#F1F5F9' },
];

export const BOX_CATALOG: DeliveryBoxSpec[] = [
  {
    id: 'box_standard',
    name: 'DabbaCrate Standard',
    tier: 1,
    capacityBonus: 0,
    heatBonusPct: 0,
    price: 0,
    accentColor: '#F59E0B',
    description: 'Branded insulated tiffin box for daily city deliveries.',
  },
  {
    id: 'box_thermo',
    name: 'ThermoGuard Pro',
    tier: 2,
    capacityBonus: 1,
    heatBonusPct: 15,
    price: 400,
    accentColor: '#10B981',
    description: 'Foil-lined box keeping curries piping hot for +15% time tips.',
  },
  {
    id: 'box_vault',
    name: 'LunchRush Twin Vault',
    tier: 3,
    capacityBonus: 2,
    heatBonusPct: 30,
    price: 950,
    accentColor: '#38BDF8',
    description: 'Dual-compartment thermal vault with +2 capacity and +30% tips.',
  },
];

export const OUTFIT_CATALOG: RiderOutfitSpec[] = [
  {
    id: 'outfit_classic',
    name: 'Crimson Express Kit',
    jacketColor: '#DC2626',
    helmetColor: '#B91C1C',
    visorColor: '#1E293B',
    price: 0,
    description: 'Signature crimson delivery polo, denim jeans & riding cap.',
  },
  {
    id: 'outfit_monsoon',
    name: 'Monsoon Teal Gear',
    jacketColor: '#0F766E',
    helmetColor: '#38BDF8',
    visorColor: '#0F172A',
    price: 300,
    description: 'Waterproof monsoon shell with sky-blue protective helmet.',
  },
  {
    id: 'outfit_night',
    name: 'Midnight Reflector Pro',
    jacketColor: '#1E293B',
    helmetColor: '#FACC15',
    visorColor: '#020617',
    price: 650,
    description: 'Sleek charcoal touring jacket paired with neon-amber helmet.',
  },
  {
    id: 'outfit_vip',
    name: 'Royal Express Suit',
    jacketColor: '#4338CA',
    helmetColor: '#F8FAFC',
    visorColor: '#0EA5E9',
    price: 1100,
    description: 'Executive courier uniform for VIP & corporate park runs.',
  },
];

export interface MissionCatalogEntry {
  id: string;
  title: string;
  category: MissionCategory;
  description: string;
  weather: WeatherMode;
  timeLimitSec: number;
  basePay: number;
  xpReward: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Expert';
  stops: {
    pickupId: string;
    dropoffId: string;
    dish: string;
    customerName: string;
  }[];
}

export const MISSION_CATALOG: MissionCatalogEntry[] = [
  {
    id: 'm_lunch_rush_1',
    title: 'Dadar Noon Dabba Rush',
    category: 'LUNCH_RUSH',
    description:
      'Pick up fresh Maharashtrian thalis from Annapurna and deliver to Lotus Residency before noon.',
    weather: 'SUNNY',
    timeLimitSec: 115,
    basePay: 180,
    xpReward: 90,
    difficulty: 'Easy',
    stops: [
      {
        pickupId: 'pick_annapurna',
        dropoffId: 'drop_lotus_apts',
        dish: 'Home-style Puran Poli Thali',
        customerName: 'Asha Deshmukh',
      },
    ],
  },
  {
    id: 'm_express_1',
    title: 'Hot Masala Dosa Express',
    category: 'EXPRESS',
    description:
      'Deliver crispy dosas from Udupi Sagar to Saffron Media Studios on tight express timing.',
    weather: 'SUNNY',
    timeLimitSec: 85,
    basePay: 220,
    xpReward: 110,
    difficulty: 'Easy',
    stops: [
      {
        pickupId: 'pick_udupi',
        dropoffId: 'drop_saffron_studios',
        dish: 'Ghee Roast Masala Dosa',
        customerName: 'Rohan Kulkarni',
      },
    ],
  },
  {
    id: 'm_office_lunch_1',
    title: 'Cyberabad Tech Bulk Lunch',
    category: 'OFFICE_LUNCH',
    description:
      'Deliver stacked corporate lunch boxes from Bombay Chai & Snacks to Horizon IT Tower A.',
    weather: 'GOLDEN_HOUR',
    timeLimitSec: 110,
    basePay: 280,
    xpReward: 140,
    difficulty: 'Medium',
    stops: [
      {
        pickupId: 'pick_chai_corner',
        dropoffId: 'drop_horizon_it',
        dish: 'Executive Tiffin Pack (x4)',
        customerName: 'Meera & Dev Team',
      },
    ],
  },
  {
    id: 'm_multi_stop_1',
    title: 'Twin-Stop Bazaar Circuit',
    category: 'MULTI_STOP',
    description:
      'Complete two consecutive deliveries across Dadar and Gulmohar Apartments in a single shift.',
    weather: 'SUNNY',
    timeLimitSec: 175,
    basePay: 360,
    xpReward: 185,
    difficulty: 'Medium',
    stops: [
      {
        pickupId: 'pick_annapurna',
        dropoffId: 'drop_marigold_heights',
        dish: 'Sabudana Khichdi & Curd',
        customerName: 'Kavita Iyer',
      },
      {
        pickupId: 'pick_ganesh',
        dropoffId: 'drop_banyan_villa',
        dish: 'Rajma Chawal & Jeera Chaas',
        customerName: 'Vikram Mehta',
      },
    ],
  },
  {
    id: 'm_rainy_rush_1',
    title: 'Monsoon Downpour Rush',
    category: 'RAINY_RUSH',
    description:
      'Navigate slick, rain-soaked asphalt and road reflections to deliver hot biryani across town.',
    weather: 'RAINY',
    timeLimitSec: 135,
    basePay: 410,
    xpReward: 210,
    difficulty: 'Hard',
    stops: [
      {
        pickupId: 'pick_spice_route',
        dropoffId: 'drop_emerald_plaza',
        dish: 'Pot Hyderabadi Biryani',
        customerName: 'Farhan Siddiqui',
      },
    ],
  },
  {
    id: 'm_vip_1',
    title: 'Midnight VIP Studio Express',
    category: 'VIP',
    description:
      'Premium night-shift delivery with zero tolerance for delays. Keep your headlight bright and riding clean.',
    weather: 'NIGHT',
    timeLimitSec: 130,
    basePay: 520,
    xpReward: 260,
    difficulty: 'Expert',
    stops: [
      {
        pickupId: 'pick_royal_thali',
        dropoffId: 'drop_metro_towers',
        dish: 'Royal Saffron Feast Box',
        customerName: 'Director Arjun Rao',
      },
      {
        pickupId: 'pick_chai_corner',
        dropoffId: 'drop_infotech_b',
        dish: 'Artisan Filter Coffee & Snacks',
        customerName: 'Priya Menon',
      },
    ],
  },
  {
    id: 'm_emergency_shift',
    title: 'Hospital & Police Night Shift',
    category: 'OFFICE_LUNCH',
    description:
      'Deliver hot dinner boxes from Grand Atrium Mall to City Care Hospital and Central Police HQ.',
    weather: 'NIGHT',
    timeLimitSec: 155,
    basePay: 450,
    xpReward: 220,
    difficulty: 'Hard',
    stops: [
      {
        pickupId: 'pick_mall_foodcourt',
        dropoffId: 'drop_hospital',
        dish: 'Doctors On-Call Meal Pack',
        customerName: 'Dr. Kavya Nair',
      },
      {
        pickupId: 'pick_neon_bistro',
        dropoffId: 'drop_police_hq',
        dish: 'Night Patrol Masala Thali',
        customerName: 'Inspector Deshpande',
      },
    ],
  },
  {
    id: 'm_bridge_estates',
    title: 'East River Bridge Luxury Run',
    category: 'VIP',
    description:
      'Cross the cable-stayed East River Bridge with gourmet orders for Waterfront Mansions.',
    weather: 'GOLDEN_HOUR',
    timeLimitSec: 145,
    basePay: 560,
    xpReward: 280,
    difficulty: 'Expert',
    stops: [
      {
        pickupId: 'pick_neon_bistro',
        dropoffId: 'drop_east_estates',
        dish: 'Chef Tasting Platter',
        customerName: 'Siddharth Kapoor',
      },
    ],
  },
];

export function instantiateMission(
  entry: MissionCatalogEntry,
  overrideWeather?: WeatherMode
): ActiveMission {
  const poiMap = new Map(CITY_POIS.map((p) => [p.id, p]));
  return {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    description: entry.description,
    weather: overrideWeather ?? entry.weather,
    timeLimitSec: entry.timeLimitSec,
    basePay: entry.basePay,
    xpReward: entry.xpReward,
    difficulty: entry.difficulty,
    stops: entry.stops.map((s) => ({
      pickup: poiMap.get(s.pickupId)!,
      dropoff: poiMap.get(s.dropoffId)!,
      dish: s.dish,
      customerName: s.customerName,
      pickedUp: false,
      delivered: false,
    })),
  };
}
