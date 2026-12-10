# Tiffin Trail: Lunch Rush

An immersive 3D open-world Indian motorcycle food delivery game built with Three.js, React, TypeScript, Tailwind CSS, and Vite.

## Features

- **3D Open-World Indian City**: Explore four distinct districts (*Dadar Food Bazaar*, *Gulmohar Apartments*, *Cyberabad IT Park*, *Colaba Heritage Chowk*) featuring local tiffin centres, restaurants, residential blocks, glass IT towers, roadside awnings, petrol pumps, streetlights, and trees.
- **Realistic Motorcycle Physics & Controls**: Lean-angle steering, suspension bumps, braking, handbrake drifts, fuel consumption & refueling, and responsive desktop (`WASD`/Arrows, `Space`, `E`, `H`, `M`, `ESC`) plus on-screen mobile touch controls.
- **Dynamic City Traffic & Weather**: Moving auto-rickshaws, cars, buses, motorcycles, bicycles, and sidewalk pedestrians obeying intersection traffic signals, plus Sunny, Golden Hour Sunset, Monsoon Rain (with wet road reflections and puddles), and Night headlight driving.
- **6 Delivery Challenge Types & Free Ride**: *Lunch Rush*, *Express Delivery*, *Multi-Stop Delivery*, *Office Lunch*, *Rainy Day Rush*, *VIP Delivery*, and open *Free Ride* cruising.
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
