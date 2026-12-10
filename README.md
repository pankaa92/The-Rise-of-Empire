# Street Rise: City Empire

An immersive 3D open-world Indian city action game built with Three.js, React, TypeScript, Tailwind CSS, and Vite.

## Features

- **3D Open-World Indian City**: Explore bustling districts (*Dadar Food Bazaar*, *Gulmohar Apartments*, *Cyberabad IT Park*, *Colaba Heritage Chowk*, *Redline Gang Neighbourhood*, and *Harbour Docks*) with weapon shops, garages, traffic signals, and interactive neighborhoods.
- **Vehicles, Combat & Wanted System**: Drive cars, motorcycles, SUVs, taxis, and police vehicles; purchase and equip weapons; engage in dynamic melee and gun combat; and outrun a 5-level police pursuit and roadblock system.
- **Dynamic City Traffic & Weather**: Moving auto-rickshaws, cars, buses, motorcycles, and pedestrians reacting to combat and police sirens across Sunny, Sunset, Monsoon Rain, and Night cycles.
- **Story Campaign & Free Ride**: Play through the full story progression or roam freely across the city.
- **3D Garage Showroom & Progression**: Unlockable scooters and motorcycles, paint swatches, thermal delivery boxes, rider helmets/outfits, performance upgrades, and `localStorage` career persistence.
- **Procedural 3D & Web Audio**: Zero external asset dependencies; all textures, vehicles, and motorcycle RPM/horn/rain sounds are generated in code.

## Running Locally

```bash
npm install
npm run dev
npm run lint
npm run build
```

## Deploying to Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- `public/_redirects` is included for SPA routing.
