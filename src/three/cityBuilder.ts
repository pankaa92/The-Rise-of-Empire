import * as THREE from 'three';
import {
  CITY_HALF_SIZE,
  CITY_POIS,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROAD_LINES,
  ROAD_WIDTH,
  SKYWAY_Y,
  SKYWAY_Z,
} from '../data/worldData';
import {
  createAsphaltRoughnessMap,
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createContainerTexture,
  createCurbHazardTexture,
  createEmissiveWindowTexture,
  createGraffitiWallTexture,
  createNeonSignTexture,
  createShopSignTexture,
  createSidewalkTexture,
} from './proceduralTextures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  layer?: 'GROUND' | 'UNDERGROUND' | 'SKYWAY' | 'ALL';
}

export interface ParkedVehicleSpawn {
  bikeId: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  colorHex?: string;
}

export interface SignalLightUnit {
  x: number;
  z: number;
  nsRed: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

export interface CityWorldHandles {
  root: THREE.Group;
  colliders: BoxCollider[];
  parkedVehicleSpawns: ParkedVehicleSpawn[];
  signals: SignalLightUnit[];
  roadMat: THREE.MeshStandardMaterial;
  puddleMat: THREE.MeshStandardMaterial;
  puddlesGroup: THREE.Group;
  streetLampMat: THREE.MeshStandardMaterial;
  rainPoints: THREE.Points;
  rainPositions: Float32Array;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  poiRings: Map<string, THREE.Mesh>;
  windowEmissiveMats: THREE.MeshStandardMaterial[];
  neonMats: THREE.MeshStandardMaterial[];
  policeRedMat: THREE.MeshStandardMaterial;
  policeBlueMat: THREE.MeshStandardMaterial;
  waterMesh: THREE.Mesh;
}

export interface GroundHeightSample {
  y: number;
  pitch: number;
  mode: 'GROUND' | 'UNDERGROUND' | 'SKYWAY';
}

/**
 * Resolves exact rideable elevation across street level (0m),
 * Downtown Underground Parking ramp & deck (-4.2m),
 * Midtown Express Skyway ramps & deck (+6.6m),
 * and East River arched bridges (+0.85m crown).
 */
export function getCityGroundHeight(
  x: number,
  z: number,
  curY: number
): GroundHeightSample {
  // 1. Midtown Express Skyway (along z = -80, x = -230..180)
  const inSkywayBand = Math.abs(z - SKYWAY_Z) <= 5.6 && x >= -230 && x <= 180;
  const nearSkywayMouth =
    Math.abs(z - SKYWAY_Z) <= 5.0 &&
    ((x >= -232 && x <= -222) || (x >= 172 && x <= 182));

  if (inSkywayBand && (curY > 2.2 || nearSkywayMouth)) {
    if (x < -185) {
      const t = Math.max(0, Math.min(1, (x + 230) / 45));
      return { y: t * SKYWAY_Y, pitch: -0.145, mode: 'SKYWAY' };
    }
    if (x <= 145) {
      return { y: SKYWAY_Y, pitch: 0, mode: 'SKYWAY' };
    }
    const t = Math.max(0, Math.min(1, 1 - (x - 145) / 35));
    return { y: t * SKYWAY_Y, pitch: 0.185, mode: 'SKYWAY' };
  }

  // 2. Downtown Underground Parking Ramp & -1 Subterranean Deck (x: 7..68, z: -66..-14)
  const inRampCorridor = x >= 7 && x <= 27 && z >= -46.5 && z <= -33.5;
  const inUndergroundDeck = x > 27 && x <= 68 && z >= -66 && z <= -14;

  if (inRampCorridor && (curY < 0.8 || x <= 14)) {
    const t = Math.max(0, Math.min(1, (x - 7) / 20));
    return { y: -4.2 * t, pitch: 0.205, mode: 'UNDERGROUND' };
  }
  if (inUndergroundDeck && curY < -1.2) {
    return { y: -4.2, pitch: 0, mode: 'UNDERGROUND' };
  }

  // 3. East River Bridges (x = 179..221 along every E-W avenue)
  if (x >= 179 && x <= 221) {
    for (let i = 0; i < ROAD_LINES.length; i++) {
      if (Math.abs(z - ROAD_LINES[i]) <= 7.2) {
        const t = (x - 179) / 42;
        const arch = Math.sin(t * Math.PI) * 0.85;
        return { y: arch, pitch: 0, mode: 'GROUND' };
      }
    }
  }

  // 4. Elevated sidewalk top vs asphalt street level
  return { y: 0, pitch: 0, mode: 'GROUND' };
}

function buildStreetFoodCart(maxAnisotropy: number): THREE.Group {
  const cart = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.78,
    roughness: 0.35,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.5,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.45,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.15), bodyMat);
  body.position.set(0, 0.72, 0);
  body.castShadow = true;
  cart.add(body);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.06, 1.24),
    metalMat
  );
  counter.position.set(0, 1.19, 0);
  cart.add(counter);

  const displayCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.48, 0.56),
    glassMat
  );
  displayCase.position.set(-0.55, 1.46, 0);
  cart.add(displayCase);

  const kettle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.34, 12),
    metalMat
  );
  kettle.position.set(0.62, 1.38, 0);
  cart.add(kettle);

  for (const sx of [-1.08, 1.08]) {
    for (const sz of [-0.52, 0.52]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6),
        metalMat
      );
      post.position.set(sx, 1.75, sz);
      cart.add(post);
    }
  }

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.1, 1.45),
    canopyMat
  );
  roof.position.set(0, 2.34, 0);
  roof.castShadow = true;
  cart.add(roof);

  const signTex = createShopSignTexture(
    'CHAI & VADA PAV',
    '#B45309',
    '#FEF08A',
    maxAnisotropy
  );
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.28, 0.06),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  banner.position.set(0, 2.15, 0.6);
  cart.add(banner);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.85,
  });
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-0.58, 0.58]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(sx, 0.24, sz);
      cart.add(w);
    }
  }

  const stoolMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.5,
  });
  for (const sx of [-0.6, 0.5]) {
    const stool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.42, 10),
      stoolMat
    );
    stool.position.set(sx, 0.21, 1.05);
    cart.add(stool);
  }

  return cart;
}

export function buildIndianCityWorld(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CityWorldHandles {
  const root = new THREE.Group();
  scene.add(root);

  const colliders: BoxCollider[] = [];
  const parkedVehicleSpawns: ParkedVehicleSpawn[] = [];
  const signals: SignalLightUnit[] = [];
  const poiRings = new Map<string, THREE.Mesh>();
  const windowEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const neonMats: THREE.MeshStandardMaterial[] = [];

  // Balanced 3-point sky/sun lighting rig
  const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x475569, 0.85);
  hemiLight.position.set(0, 80, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
  sunLight.position.set(70, 95, 55);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    const d = 85;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Outer perimeter ground extending far beyond city limits (with cutout safe)
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.95,
    metalness: 0.0,
  });
  const addOuterQuad = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), outerMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, -0.06, z);
    m.receiveShadow = true;
    root.add(m);
  };
  addOuterQuad(1500, 420, 0, -(CITY_HALF_SIZE + 240));
  addOuterQuad(1500, 420, 0, CITY_HALF_SIZE + 240);
  addOuterQuad(420, CITY_HALF_SIZE * 2 + 60, -(CITY_HALF_SIZE + 240), 0);
  addOuterQuad(420, CITY_HALF_SIZE * 2 + 60, CITY_HALF_SIZE + 240, 0);

  // City ground base with clean openings for Underground Parking (x: 7..73, z: -73..-7)
  // and East River Canal (x: 181..219)
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x20252f,
    roughness: 0.9,
    metalness: 0.05,
  });
  const addBaseQuad = (x1: number, x2: number, z1: number, z2: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), baseMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) * 0.5, -0.02, (z1 + z2) * 0.5);
    m.receiveShadow = true;
    root.add(m);
  };
  // Mainland west of river (-310..181), surrounding underground parking cutout (7..73, -73..-7)
  addBaseQuad(-310, 7, -310, 310);
  addBaseQuad(73, 181, -310, 310);
  addBaseQuad(7, 73, -310, -73);
  addBaseQuad(7, 73, -7, 310);
  // East Bank ground (219..310)
  addBaseQuad(219, 310, -310, 310);

  // === EAST RIVER CANAL & 7 BRIDGES (x = 181..219) ===
  const riverBed = new THREE.Mesh(
    new THREE.PlaneGeometry(RIVER_HALF_WIDTH * 2 + 4, 660),
    new THREE.MeshStandardMaterial({ color: 0x082f49, roughness: 0.95 })
  );
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.set(RIVER_CENTER_X, -2.2, 0);
  root.add(riverBed);

  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(RIVER_HALF_WIDTH * 2, 660),
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.12,
      metalness: 0.45,
      transparent: true,
      opacity: 0.86,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(RIVER_CENTER_X, -1.15, 0);
  root.add(waterMesh);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.82,
  });
  for (const wallX of [
    RIVER_CENTER_X - RIVER_HALF_WIDTH,
    RIVER_CENTER_X + RIVER_HALF_WIDTH,
  ]) {
    const quay = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 640), concreteMat);
    quay.position.set(wallX, -0.95, 0);
    root.add(quay);
  }
  // Riverbank safety colliders between bridges
  for (let bz = 0; bz < ROAD_LINES.length - 1; bz++) {
    const zStart = ROAD_LINES[bz] + 7.4;
    const zEnd = ROAD_LINES[bz + 1] - 7.4;
    colliders.push({
      minX: RIVER_CENTER_X - RIVER_HALF_WIDTH - 0.8,
      maxX: RIVER_CENTER_X - RIVER_HALF_WIDTH + 0.8,
      minZ: zStart,
      maxZ: zEnd,
      layer: 'GROUND',
    });
    colliders.push({
      minX: RIVER_CENTER_X + RIVER_HALF_WIDTH - 0.8,
      maxX: RIVER_CENTER_X + RIVER_HALF_WIDTH + 0.8,
      minZ: zStart,
      maxZ: zEnd,
      layer: 'GROUND',
    });
  }

  // Weathered Asphalt with Roughness Variation
  const asphaltTex = createAsphaltTexture(maxAnisotropy, false);
  asphaltTex.repeat.set(1, 24);
  const asphaltRoughMap = createAsphaltRoughnessMap(maxAnisotropy);
  asphaltRoughMap.repeat.set(1, 24);

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughnessMap: asphaltRoughMap,
    roughness: 0.86,
    metalness: 0.08,
  });

  const roadLen = CITY_HALF_SIZE * 2 + 40;
  for (const rx of ROAD_LINES) {
    const nsRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, roadLen),
      roadMat
    );
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(rx, 0.01, 0);
    nsRoad.receiveShadow = true;
    root.add(nsRoad);
  }
  // E-W Roads split cleanly on either side of River Canal (bridges handle x = 179..221)
  for (const rz of ROAD_LINES) {
    const westW = RIVER_CENTER_X - RIVER_HALF_WIDTH - (-CITY_HALF_SIZE - 20);
    const westRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, westW),
      roadMat
    );
    westRoad.rotation.x = -Math.PI / 2;
    westRoad.rotation.z = Math.PI / 2;
    westRoad.position.set(-CITY_HALF_SIZE - 20 + westW * 0.5, 0.015, rz);
    westRoad.receiveShadow = true;
    root.add(westRoad);

    const eastStart = RIVER_CENTER_X + RIVER_HALF_WIDTH;
    const eastW = CITY_HALF_SIZE + 20 - eastStart;
    const eastRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, eastW),
      roadMat
    );
    eastRoad.rotation.x = -Math.PI / 2;
    eastRoad.rotation.z = Math.PI / 2;
    eastRoad.position.set(eastStart + eastW * 0.5, 0.015, rz);
    eastRoad.receiveShadow = true;
    root.add(eastRoad);
  }

  // 7 River Bridges + Monumental Cable-Stayed Central Bridge at z = 0
  const bridgePylonMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.55,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.8,
    roughness: 0.25,
  });
  const bridgeDeckSegments = 10;
  for (const rz of ROAD_LINES) {
    for (let s = 0; s < bridgeDeckSegments; s++) {
      const t0 = s / bridgeDeckSegments;
      const t1 = (s + 1) / bridgeDeckSegments;
      const tMid = (t0 + t1) * 0.5;
      const x0 = 179 + t0 * 42;
      const x1 = 179 + t1 * 42;
      const y0 = Math.sin(t0 * Math.PI) * 0.85;
      const y1 = Math.sin(t1 * Math.PI) * 0.85;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.15;
      const angle = Math.atan2(y1 - y0, x1 - x0);

      const deckSeg = new THREE.Mesh(
        new THREE.BoxGeometry(segLen, 0.45, ROAD_WIDTH + 0.6),
        concreteMat
      );
      deckSeg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.22, rz);
      deckSeg.rotation.z = angle;
      deckSeg.receiveShadow = true;
      root.add(deckSeg);

      const asphaltTop = new THREE.Mesh(
        new THREE.PlaneGeometry(segLen, ROAD_WIDTH),
        roadMat
      );
      asphaltTop.rotation.x = -Math.PI / 2;
      asphaltTop.rotation.z = Math.PI / 2;
      asphaltTop.position.set(
        (x0 + x1) * 0.5,
        Math.sin(tMid * Math.PI) * 0.85 + 0.02,
        rz
      );
      asphaltTop.rotation.y = 0;
      root.add(asphaltTop);
    }

    // Bridge side concrete railings + colliders
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(42, 0.95, 0.45),
        bridgePylonMat
      );
      rail.position.set(RIVER_CENTER_X, 0.95, rz + side * 7.2);
      root.add(rail);
      colliders.push({
        minX: 179,
        maxX: 221,
        minZ: rz + side * 7.2 - 0.4,
        maxZ: rz + side * 7.2 + 0.4,
        layer: 'GROUND',
      });
    }

    // Twin Cable-Stayed Pylons & Fan Cables on Central Bridge (z = 0)
    if (rz === 0) {
      for (const px of [188, 212]) {
        for (const pzSide of [-7.2, 7.2]) {
          const pylon = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 24, 1.4),
            bridgePylonMat
          );
          pylon.position.set(px, 11.5, pzSide);
          pylon.castShadow = true;
          root.add(pylon);
        }
        const crossTie = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 1.2, 15.8),
          bridgePylonMat
        );
        crossTie.position.set(px, 21.5, 0);
        root.add(crossTie);

        for (const anchorX of [-10, -5, 5, 10]) {
          for (const pzSide of [-7.1, 7.1]) {
            const cableCurve = new THREE.LineCurve3(
              new THREE.Vector3(px, 21.2, pzSide),
              new THREE.Vector3(px + anchorX, 0.9, pzSide)
            );
            const cable = new THREE.Mesh(
              new THREE.TubeGeometry(cableCurve, 2, 0.06, 5, false),
              cableMat
            );
            root.add(cable);
          }
        }
      }
    }
  }

  // === MIDTOWN EXPRESS ELEVATED SKYWAY HIGHWAY (z = -80, x = -230..180) ===
  const skywayGroup = new THREE.Group();
  root.add(skywayGroup);
  const skywayRoadMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: asphaltTex,
    roughnessMap: asphaltRoughMap,
    roughness: 0.78,
  });

  // Main flat elevated highway deck (x = -185..145, y = 6.6)
  const skywayLen = 330;
  const skywayDeck = new THREE.Mesh(
    new THREE.BoxGeometry(skywayLen, 0.85, 11.4),
    concreteMat
  );
  skywayDeck.position.set(-20, SKYWAY_Y - 0.43, SKYWAY_Z);
  skywayDeck.castShadow = true;
  skywayDeck.receiveShadow = true;
  skywayGroup.add(skywayDeck);

  const skywayAsphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(skywayLen, 10.6),
    skywayRoadMat
  );
  skywayAsphalt.rotation.x = -Math.PI / 2;
  skywayAsphalt.position.set(-20, SKYWAY_Y + 0.02, SKYWAY_Z);
  skywayAsphalt.receiveShadow = true;
  skywayGroup.add(skywayAsphalt);

  // West & East inclined highway ramps
  const buildSkywayRamp = (
    xStart: number,
    xEnd: number,
    yStart: number,
    yEnd: number
  ) => {
    const dx = xEnd - xStart;
    const dy = yEnd - yStart;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.7, 11.2),
      concreteMat
    );
    ramp.position.set((xStart + xEnd) * 0.5, (yStart + yEnd) * 0.5 - 0.35, SKYWAY_Z);
    ramp.rotation.z = angle;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    skywayGroup.add(ramp);
  };
  buildSkywayRamp(-230, -185, 0, SKYWAY_Y);
  buildSkywayRamp(145, 180, SKYWAY_Y, 0);

  // Skyway concrete jersey barriers + skyway-layer colliders
  for (const side of [-1, 1]) {
    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(skywayLen, 0.9, 0.4),
      bridgePylonMat
    );
    barrier.position.set(-20, SKYWAY_Y + 0.45, SKYWAY_Z + side * 5.5);
    skywayGroup.add(barrier);
    colliders.push({
      minX: -186,
      maxX: 146,
      minZ: SKYWAY_Z + side * 5.5 - 0.35,
      maxZ: SKYWAY_Z + side * 5.5 + 0.35,
      layer: 'SKYWAY',
    });
  }

  // Skyway Center T-Piers (placed cleanly between intersections so avenues remain open)
  for (const px of [-152, -112, -40, 40, 112]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.82, SKYWAY_Y - 0.6, 10),
      concreteMat
    );
    col.position.set(px, (SKYWAY_Y - 0.6) * 0.5, SKYWAY_Z);
    col.castShadow = true;
    skywayGroup.add(col);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.9, 9.5),
      concreteMat
    );
    cap.position.set(px, SKYWAY_Y - 1.1, SKYWAY_Z);
    skywayGroup.add(cap);

    colliders.push({
      minX: px - 0.85,
      maxX: px + 0.85,
      minZ: SKYWAY_Z - 0.85,
      maxZ: SKYWAY_Z + 0.85,
      layer: 'GROUND',
    });
  }

  // Zebra Crosswalks & 25 Traffic Signals
  const crosswalkTex = createAsphaltTexture(maxAnisotropy, true);
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.32,
  });

  for (const ix of ROAD_LINES) {
    for (const iz of ROAD_LINES) {
      if (ix === 240) continue; // Single N-S avenue on East Bank
      const box = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH),
        crosswalkMat
      );
      box.rotation.x = -Math.PI / 2;
      box.position.set(ix, 0.024, iz);
      box.receiveShadow = true;
      root.add(box);

      if (Math.abs(ix) <= 160 && Math.abs(iz) <= 160) {
        const sigGroup = new THREE.Group();
        sigGroup.position.set(ix + 8.3, 0, iz + 8.3);

        const plinth = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.36, 0.45, 8),
          concreteMat
        );
        plinth.position.y = 0.22;
        sigGroup.add(plinth);

        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.16, 5.4, 10),
          poleMat
        );
        post.position.y = 2.7;
        sigGroup.add(post);

        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8),
          poleMat
        );
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-1.7, 5.15, 0);
        sigGroup.add(arm);

        const housing = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 1.55, 0.75),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48 })
        );
        housing.position.set(-2.6, 4.9, 0);
        sigGroup.add(housing);

        const nsRed = new THREE.MeshStandardMaterial({
          color: 0x7f1d1d,
          emissive: 0xef4444,
          emissiveIntensity: 0.0,
        });
        const nsGreen = new THREE.MeshStandardMaterial({
          color: 0x14532d,
          emissive: 0x22c55e,
          emissiveIntensity: 1.6,
        });
        const ewRed = new THREE.MeshStandardMaterial({
          color: 0x7f1d1d,
          emissive: 0xef4444,
          emissiveIntensity: 1.6,
        });
        const ewGreen = new THREE.MeshStandardMaterial({
          color: 0x14532d,
          emissive: 0x22c55e,
          emissiveIntensity: 0.0,
        });
        const amberMat = new THREE.MeshStandardMaterial({
          color: 0x78350f,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.12,
        });

        const bulbGeo = new THREE.SphereGeometry(0.15, 10, 10);
        const addBulb = (mat: THREE.Material, x: number, y: number, z: number) => {
          const b = new THREE.Mesh(bulbGeo, mat);
          b.position.set(x, y, z);
          sigGroup.add(b);
        };
        addBulb(nsRed, -2.6, 5.38, 0.39);
        addBulb(amberMat, -2.6, 4.9, 0.39);
        addBulb(nsGreen, -2.6, 4.42, 0.39);

        addBulb(ewRed, -2.21, 5.38, 0);
        addBulb(amberMat, -2.21, 4.9, 0);
        addBulb(ewGreen, -2.21, 4.42, 0);

        root.add(sigGroup);
        signals.push({ x: ix, z: iz, nsRed, nsGreen, ewRed, ewGreen });
      }
    }
  }

  // Overhead Road Gantry Arch
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(0, 0, -40);
  const gPillarGeo = new THREE.CylinderGeometry(0.22, 0.25, 6.4, 8);
  for (const gx of [-8.2, 8.2]) {
    const gp = new THREE.Mesh(gPillarGeo, poleMat);
    gp.position.set(gx, 3.2, 0);
    gantryGroup.add(gp);
  }
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.35, 0.35), poleMat);
  gBeam.position.set(0, 6.2, 0);
  gantryGroup.add(gBeam);
  const gantrySignTex = createShopSignTexture(
    'DOWNTOWN  |  MALL  |  HOSPITAL  |  EAST BRIDGE',
    '#065F46',
    '#FFFFFF',
    maxAnisotropy
  );
  const gBoard = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 1.5, 0.18),
    new THREE.MeshStandardMaterial({ map: gantrySignTex, roughness: 0.42 })
  );
  gBoard.position.set(0, 5.7, 0);
  gantryGroup.add(gBoard);
  root.add(gantryGroup);

  // Shared Textures & Materials
  const sidewalkTex = createSidewalkTexture(maxAnisotropy);
  sidewalkTex.repeat.set(7, 7);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.88,
  });
  const curbTex = createCurbHazardTexture(maxAnisotropy);
  curbTex.repeat.set(16, 1);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.78,
  });

  const dadarFacade = createBuildingFacadeTexture('#FDE68A', '#FEF08A', false, maxAnisotropy);
  const coralFacade = createBuildingFacadeTexture('#FDBA74', '#FEF9C3', false, maxAnisotropy);
  const mintFacade = createBuildingFacadeTexture('#A7F3D0', '#FEF08A', false, maxAnisotropy);
  const sandstoneFacade = createBuildingFacadeTexture('#E7D3B8', '#FDE68A', false, maxAnisotropy);
  const luxuryFacade = createBuildingFacadeTexture('#FAF5EB', '#FEF3C7', false, maxAnisotropy);
  const itGlassFacade = createBuildingFacadeTexture('#1E293B', '#7DD3FC', true, maxAnisotropy);
  const towerGlassDark = createBuildingFacadeTexture('#0F172A', '#38BDF8', true, maxAnisotropy);
  const graffitiTex = createGraffitiWallTexture(maxAnisotropy);
  const emissiveResTex = createEmissiveWindowTexture(false, maxAnisotropy);
  const emissiveGlassTex = createEmissiveWindowTexture(true, maxAnisotropy);

  const facades = [dadarFacade, coralFacade, mintFacade, sandstoneFacade];

  const makeBuildingMat = (
    tex: THREE.CanvasTexture,
    isGlass: boolean
  ): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: isGlass ? emissiveGlassTex : emissiveResTex,
      emissive: new THREE.Color(isGlass ? 0xbae6fd : 0xfde68a),
      emissiveIntensity: 0.05,
      roughness: isGlass ? 0.16 : 0.74,
      metalness: isGlass ? 0.76 : 0.04,
    });
    windowEmissiveMats.push(mat);
    return mat;
  };

  const glassTowerMats = [
    makeBuildingMat(itGlassFacade, true),
    makeBuildingMat(towerGlassDark, true),
  ];
  const resBuildingMats = facades.map((f) => makeBuildingMat(f, false));
  const luxuryBuildingMat = makeBuildingMat(luxuryFacade, false);

  const tankBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.52,
  });
  const balconySlabMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.72,
  });
  const railingMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.75,
    roughness: 0.35,
  });
  const policeRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });
  const policeBlueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.8,
  });

  const blockSize = 80 - ROAD_WIDTH; // 66m
  const treePositions: { x: number; z: number; scale: number }[] = [];
  const lampPositions: { x: number; z: number; rotY: number; y: number }[] = [];

  // Add elevated streetlights along Skyway & River Bridges
  for (let x = -180; x <= 140; x += 40) {
    lampPositions.push({ x, z: SKYWAY_Z - 5.1, rotY: Math.PI * 0.5, y: SKYWAY_Y });
  }
  for (const rz of ROAD_LINES) {
    lampPositions.push({ x: RIVER_CENTER_X - 10, z: rz - 6.8, rotY: Math.PI * 0.5, y: 0.65 });
    lampPositions.push({ x: RIVER_CENTER_X + 10, z: rz + 6.8, rotY: -Math.PI * 0.5, y: 0.65 });
  }

  // === BUILD ALL 30 MAINLAND BLOCKS BY DISTRICT ARCHETYPE ===
  for (let bx = 0; bx < 5; bx++) {
    for (let bz = 0; bz < 6; bz++) {
      const cx = (ROAD_LINES[bx] + ROAD_LINES[bx + 1]) * 0.5;
      const cz = (ROAD_LINES[bz] + ROAD_LINES[bz + 1]) * 0.5;

      const isUndergroundBlock = cx === 40 && cz === -40;
      const isPoliceBlock = cx === -40 && cz === -120;
      const isHospitalBlock = cx === 120 && cz === -120;
      const isMallBlock = cx === 40 && cz === 40;
      const isNightlifeBlock = cx === -40 && (cz === 40 || cz === 120);
      const isLuxuryBlock =
        cx === 120 && (cz === 40 || cz === 120 || cz === -200);
      const isSlumBlock = cx <= -120 && (cz === -120 || cz === -40);
      const isIndustrialBlock =
        (cx === -200 && cz >= 40) || (cx === -120 && cz === 120);
      const isGangBlock = cz === 200 && cx >= -120;
      const isDowntownBlock =
        (cx === -40 && (cz === -40 || cz === -200)) ||
        (cx === 40 && (cz === -200 || cz === -120)) ||
        (cx === 120 && cz === -40);

      // Streetlights around every block
      for (const s of [-1, 1]) {
        lampPositions.push({
          x: cx + s * (blockSize * 0.5 - 1.1),
          z: cz - s * (blockSize * 0.5 - 8),
          rotY: s > 0 ? 0 : Math.PI,
          y: 0.2,
        });
      }

      // 1. UNDERGROUND PARKING GARAGE BLOCK (cx = 40, cz = -40)
      if (isUndergroundBlock) {
        // West ramp trench floor + side retaining walls + -4.2m subterranean deck
        const rampFloor = new THREE.Mesh(
          new THREE.BoxGeometry(21, 0.4, 12.6),
          concreteMat
        );
        rampFloor.position.set(17, -2.2, -40);
        rampFloor.rotation.z = -0.205;
        rampFloor.receiveShadow = true;
        root.add(rampFloor);

        for (const side of [-1, 1]) {
          const trenchWall = new THREE.Mesh(
            new THREE.BoxGeometry(22, 4.8, 0.8),
            concreteMat
          );
          trenchWall.position.set(17, -2.0, -40 + side * 6.7);
          root.add(trenchWall);
          colliders.push({
            minX: 7,
            maxX: 28,
            minZ: -40 + side * 6.7 - 0.5,
            maxZ: -40 + side * 6.7 + 0.5,
            layer: 'ALL',
          });
        }

        // Subterranean -1 Deck Floor (x: 27..68, z: -66..-14, y = -4.2)
        const ugFloor = new THREE.Mesh(
          new THREE.BoxGeometry(42, 0.4, 54),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
        );
        ugFloor.position.set(47.5, -4.4, -40);
        ugFloor.receiveShadow = true;
        root.add(ugFloor);

        // Underground Perimeter Walls
        const ugBack = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.6, 54), concreteMat);
        ugBack.position.set(68.2, -2.0, -40);
        root.add(ugBack);
        for (const sz of [-66.5, -13.5]) {
          const sideW = new THREE.Mesh(new THREE.BoxGeometry(42, 4.6, 0.8), concreteMat);
          sideW.position.set(47.5, -2.0, sz);
          root.add(sideW);
        }
        colliders.push(
          { minX: 67.6, maxX: 69, minZ: -67, maxZ: -13, layer: 'UNDERGROUND' },
          { minX: 27, maxX: 68, minZ: -67.2, maxZ: -65.8, layer: 'UNDERGROUND' },
          { minX: 27, maxX: 68, minZ: -14.2, maxZ: -12.8, layer: 'UNDERGROUND' }
        );

        // Concrete structural columns + glowing fluorescent strips + parked cars underground
        const neonCeilingMat = new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x7dd3fc,
          emissiveIntensity: 2.0,
        });
        for (const px of [36, 48, 60]) {
          for (const pz of [-54, -26]) {
            const pillar = new THREE.Mesh(
              new THREE.BoxGeometry(1.0, 4.4, 1.0),
              concreteMat
            );
            pillar.position.set(px, -2.0, pz);
            root.add(pillar);
            colliders.push({
              minX: px - 0.6,
              maxX: px + 0.6,
              minZ: pz - 0.6,
              maxZ: pz + 0.6,
              layer: 'UNDERGROUND',
            });
          }
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(0.35, 0.14, 16),
            neonCeilingMat
          );
          strip.position.set(px, -0.25, -40);
          root.add(strip);
        }
        for (const czCar of [-59, -21]) {
          for (const cxCar of [38, 52]) {
            parkedVehicleSpawns.push({
              bikeId: cxCar === 52 ? 'car_sports' : 'car_sedan',
              x: cxCar,
              y: -4.2,
              z: czCar,
              heading: czCar < -40 ? 0 : Math.PI,
            });
          }
        }

        // Overhead Rooftop Park Deck (covers x: 27..73, z: -73..-7 at y = 0.24)
        const roofDeck = new THREE.Mesh(
          new THREE.BoxGeometry(46, 0.35, 66),
          sidewalkMat
        );
        roofDeck.position.set(50, 0.08, -40);
        roofDeck.receiveShadow = true;
        root.add(roofDeck);

        // Entrance "P UNDERGROUND" Portal Sign Arch
        const ugSignTex = createNeonSignTexture(
          'P  UNDERGROUND',
          'OPEN 24H · CLEARANCE 2.6M',
          '#38BDF8',
          maxAnisotropy
        );
        const ugPortal = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 1.4, 11.5),
          new THREE.MeshStandardMaterial({
            map: ugSignTex,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.7,
          })
        );
        ugPortal.position.set(10.5, 3.2, -40);
        root.add(ugPortal);
        for (const pz of [-46.2, -33.8]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.2, 3.8, 8),
            poleMat
          );
          post.position.set(10.5, 1.9, pz);
          root.add(post);
          treePositions.push({ x: 50, z: pz - 16 * Math.sign(pz + 40), scale: 1.0 });
        }
        continue;
      }

      // Standard sidewalk slab & curb collar for all other blocks
      const curbCollar = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize, 0.2, blockSize),
        curbMat
      );
      curbCollar.position.set(cx, 0.1, cz);
      curbCollar.receiveShadow = true;
      root.add(curbCollar);

      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize - 0.35, 0.24, blockSize - 0.35),
        sidewalkMat
      );
      plat.position.set(cx, 0.12, cz);
      plat.receiveShadow = true;
      root.add(plat);

      // Perimeter trees (skip industrial/gang density so industrial yards feel clear)
      if (!isIndustrialBlock && !isSlumBlock) {
        for (const s of [-1, 1]) {
          treePositions.push({
            x: cx + s * (blockSize * 0.5 - 2.3),
            z: cz + s * (blockSize * 0.5 - 12),
            scale: 0.9 + ((bx + bz) % 3) * 0.12,
          });
        }
      }

      // 2. POLICE STATION HQ (cx = -40, cz = -120)
      if (isPoliceBlock) {
        const hqMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.6,
        });
        const navyBandMat = new THREE.MeshStandardMaterial({
          color: 0x1e3a8a,
          roughness: 0.45,
        });
        const hq = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 28), hqMat);
        hq.position.set(cx, 6.24, cz - 4);
        hq.castShadow = true;
        hq.receiveShadow = true;
        root.add(hq);

        const navyBand = new THREE.Mesh(
          new THREE.BoxGeometry(36.4, 2.2, 28.4),
          navyBandMat
        );
        navyBand.position.set(cx, 11.4, cz - 4);
        root.add(navyBand);

        const policeSignTex = createNeonSignTexture(
          'POLICE HQ',
          'EMERGENCY 100 · CITY PATROL',
          '#3B82F6',
          maxAnisotropy
        );
        const policeSignMat = new THREE.MeshStandardMaterial({
          map: policeSignTex,
          emissive: 0x3b82f6,
          emissiveIntensity: 0.8,
        });
        neonMats.push(policeSignMat);
        const pSign = new THREE.Mesh(new THREE.BoxGeometry(14, 2.6, 0.4), policeSignMat);
        pSign.position.set(cx, 13.8, cz + 10.2);
        root.add(pSign);

        // Twin flashing roof beacons + helipad
        const beaconR = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), policeRedMat);
        beaconR.position.set(cx - 8, 12.9, cz + 9);
        const beaconB = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), policeBlueMat);
        beaconB.position.set(cx + 8, 12.9, cz + 9);
        root.add(beaconR, beaconB);
        colliders.push({
          minX: cx - 18.2,
          maxX: cx + 18.2,
          minZ: cz - 18.2,
          maxZ: cz + 10.2,
        });
        continue;
      }

      // 3. CITY CARE GENERAL HOSPITAL (cx = 120, cz = -120)
      if (isHospitalBlock) {
        const hospMat = new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.45,
        });
        const tealBandMat = new THREE.MeshStandardMaterial({
          color: 0x0d9488,
          roughness: 0.4,
        });
        const redCrossMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 1.5,
        });
        neonMats.push(redCrossMat);

        const mainWing = new THREE.Mesh(new THREE.BoxGeometry(38, 16, 26), hospMat);
        mainWing.position.set(cx, 8.24, cz - 4);
        mainWing.castShadow = true;
        mainWing.receiveShadow = true;
        root.add(mainWing);

        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(16, 0.6, 8),
          tealBandMat
        );
        canopy.position.set(cx, 4.2, cz + 12);
        root.add(canopy);

        // Bold 3D Glowing Red Cross Emblem
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 0.4), redCrossMat);
        crossH.position.set(cx, 13.5, cz + 9.2);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 0.4), redCrossMat);
        crossV.position.set(cx, 13.5, cz + 9.2);
        root.add(crossH, crossV);

        const hospSignTex = createNeonSignTexture(
          'CITY HOSPITAL',
          '24/7 TRAUMA & EMERGENCY',
          '#10B981',
          maxAnisotropy
        );
        const hospSignMat = new THREE.MeshStandardMaterial({
          map: hospSignTex,
          emissive: 0x10b981,
          emissiveIntensity: 0.75,
        });
        neonMats.push(hospSignMat);
        const hSign = new THREE.Mesh(new THREE.BoxGeometry(15, 2.5, 0.35), hospSignMat);
        hSign.position.set(cx, 6.2, cz + 15.8);
        root.add(hSign);

        for (const ax of [cx - 12, cx + 12]) {
          parkedVehicleSpawns.push({
            bikeId: 'car_suv',
            x: ax,
            y: 0.24,
            z: cz + 17,
            heading: -Math.PI * 0.2,
            colorHex: '#F8FAFC',
          });
        }
        colliders.push({
          minX: cx - 19.2,
          maxX: cx + 19.2,
          minZ: cz - 17.2,
          maxZ: cz + 9.4,
        });
        continue;
      }

      // 4. GRAND ATRIUM SHOPPING MALL (cx = 40, cz = 40)
      if (isMallBlock) {
        const mallBase = new THREE.Mesh(
          new THREE.BoxGeometry(46, 15, 42),
          glassTowerMats[0]
        );
        mallBase.position.set(cx, 7.74, cz);
        mallBase.castShadow = true;
        mallBase.receiveShadow = true;
        root.add(mallBase);

        // Barrel-vault glass skylight roof
        const skylight = new THREE.Mesh(
          new THREE.CylinderGeometry(8.5, 8.5, 34, 16, 1, false, 0, Math.PI),
          new THREE.MeshStandardMaterial({
            color: 0xbae6fd,
            roughness: 0.14,
            metalness: 0.35,
          })
        );
        skylight.rotation.z = Math.PI / 2;
        skylight.position.set(cx, 15.2, cz);
        root.add(skylight);

        const mallSignTex = createNeonSignTexture(
          'GRAND ATRIUM MALL',
          'LUXURY SHOPS · FOOD COURT · CINEMA',
          '#F59E0B',
          maxAnisotropy
        );
        const mallSignMat = new THREE.MeshStandardMaterial({
          map: mallSignTex,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.85,
        });
        neonMats.push(mallSignMat);
        for (const sideZ of [-21.3, 21.3]) {
          const mSign = new THREE.Mesh(
            new THREE.BoxGeometry(20, 3.2, 0.35),
            mallSignMat
          );
          mSign.position.set(cx, 11.2, cz + sideZ);
          root.add(mSign);
        }
        colliders.push({
          minX: cx - 23.3,
          maxX: cx + 23.3,
          minZ: cz - 21.3,
          maxZ: cz + 21.3,
        });
        continue;
      }

      // 5. SLUMS & NARROW STREETS (explorable 4.6m alleys cutting through block!)
      if (isSlumBlock) {
        const tinPalette = [0x92400e, 0x78716c, 0x1d4ed8, 0xb45309, 0x3f6212];
        const tarpMat = new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.85,
        });
        // 4 quadrant sub-clusters leaving a narrow cross-alley through x=cx & z=cz!
        const quads = [
          [-16, -16],
          [16, -16],
          [-16, 16],
          [16, 16],
        ];
        quads.forEach(([qx, qz], qIdx) => {
          const qCenterX = cx + qx;
          const qCenterZ = cz + qz;
          const shantyW = 20;
          const shantyD = 20;
          const h = 3.6 + ((bx + bz + qIdx) % 3) * 1.4;
          const wallMat = new THREE.MeshStandardMaterial({
            color: tinPalette[(bx + bz + qIdx) % tinPalette.length],
            roughness: 0.88,
          });
          const hut = new THREE.Mesh(
            new THREE.BoxGeometry(shantyW, h, shantyD),
            wallMat
          );
          hut.position.set(qCenterX, 0.24 + h * 0.5, qCenterZ);
          hut.castShadow = true;
          hut.receiveShadow = true;
          root.add(hut);

          // Blue tarpaulin or corrugated tin pitched cap
          const tarp = new THREE.Mesh(
            new THREE.BoxGeometry(shantyW + 0.6, 0.28, shantyD + 0.6),
            qIdx % 2 === 0 ? tarpMat : tankBlackMat
          );
          tarp.position.set(qCenterX, 0.24 + h + 0.14, qCenterZ);
          tarp.rotation.z = (qIdx % 2 === 0 ? 1 : -1) * 0.04;
          root.add(tarp);

          colliders.push({
            minX: qCenterX - shantyW * 0.5 - 0.3,
            maxX: qCenterX + shantyW * 0.5 + 0.3,
            minZ: qCenterZ - shantyD * 0.5 - 0.3,
            maxZ: qCenterZ + shantyD * 0.5 + 0.3,
          });
        });

        // Overhead wires/clotheslines spanning the narrow slum alley
        for (const wireZ of [-12, 0, 12]) {
          const wireCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(cx - 6.5, 4.2, cz + wireZ),
            new THREE.Vector3(cx, 3.65, cz + wireZ),
            new THREE.Vector3(cx + 6.5, 4.2, cz + wireZ),
          ]);
          root.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(wireCurve, 8, 0.03, 5, false),
              tankBlackMat
            )
          );
        }
        continue;
      }

      // 6. INDUSTRIAL AREAS (Factories, Smokestacks, Shipping Containers & Cranes)
      if (isIndustrialBlock) {
        const warehouseMat = new THREE.MeshStandardMaterial({
          color: 0x475569,
          roughness: 0.72,
          metalness: 0.35,
        });
        const warehouse = new THREE.Mesh(
          new THREE.BoxGeometry(28, 10, 22),
          warehouseMat
        );
        warehouse.position.set(cx - 10, 5.24, cz - 10);
        warehouse.castShadow = true;
        warehouse.receiveShadow = true;
        root.add(warehouse);
        colliders.push({
          minX: cx - 24.3,
          maxX: cx + 4.3,
          minZ: cz - 21.3,
          maxZ: cz + 1.3,
        });

        // Tall Red & White Factory Smokestack
        const stack = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.5, 24, 14),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 })
        );
        stack.position.set(cx + 14, 12.24, cz - 14);
        stack.castShadow = true;
        root.add(stack);
        const stackBand = new THREE.Mesh(
          new THREE.CylinderGeometry(1.16, 1.19, 3.2, 14),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
        );
        stackBand.position.set(cx + 14, 21.5, cz - 14);
        root.add(stackBand);
        colliders.push({
          minX: cx + 12.2,
          maxX: cx + 15.8,
          minZ: cz - 15.8,
          maxZ: cz - 12.2,
        });

        // Stacked Corrugated Shipping Containers
        const cColors = ['#DC2626', '#0284C7', '#D97706'];
        for (let c = 0; c < 3; c++) {
          const cMat = new THREE.MeshStandardMaterial({
            map: createContainerTexture(cColors[c], maxAnisotropy),
            roughness: 0.65,
            metalness: 0.25,
          });
          const cont = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 3.2, 3.4),
            cMat
          );
          cont.position.set(cx + 11, 1.84 + (c === 2 ? 3.2 : 0), cz + 12 + (c === 1 ? 4.4 : 0));
          cont.castShadow = true;
          root.add(cont);
        }
        colliders.push({
          minX: cx + 6.4,
          maxX: cx + 15.6,
          minZ: cz + 10,
          maxZ: cz + 18.5,
        });

        // Drivable Industrial Off-Road Utility Rig
        parkedVehicleSpawns.push({
          bikeId: 'car_offroad',
          x: cx - 12,
          y: 0.24,
          z: cz + 16,
          heading: Math.PI * 0.5,
          colorHex: '#DC2626',
        });
        continue;
      }

      // 7. GANG-CONTROLLED NEIGHBOURHOODS (Graffiti Walls, Burn Barrels & Muscle Cars)
      if (isGangBlock) {
        const graffitiMat = new THREE.MeshStandardMaterial({
          map: graffitiTex,
          roughness: 0.85,
        });
        for (const [ox, oz] of [
          [-14, -13],
          [14, -13],
          [-14, 13],
          [14, 13],
        ]) {
          const h = 8.5 + ((bx + ox) % 3) * 2.5;
          const blockMesh = new THREE.Mesh(
            new THREE.BoxGeometry(17, h, 16),
            graffitiMat
          );
          blockMesh.position.set(cx + ox, 0.24 + h * 0.5, cz + oz);
          blockMesh.castShadow = true;
          blockMesh.receiveShadow = true;
          root.add(blockMesh);
          colliders.push({
            minX: cx + ox - 8.8,
            maxX: cx + ox + 8.8,
            minZ: cz + oz - 8.3,
            maxZ: cz + oz + 8.3,
          });
        }

        // Glowing Street Burn Barrel + Neon Turf Banner + Sports Car
        const fireMat = new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xf97316,
          emissiveIntensity: 2.2,
        });
        neonMats.push(fireMat);
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 1.05, 10),
          tankBlackMat
        );
        drum.position.set(cx, 0.76, cz);
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), fireMat);
        ember.position.set(cx, 1.28, cz);
        root.add(drum, ember);

        parkedVehicleSpawns.push({
          bikeId: 'car_sports',
          x: cx + 3,
          y: 0.24,
          z: cz + 25,
          heading: -0.35,
          colorHex: '#18181B',
        });
        continue;
      }

      // 8. LUXURY RESIDENTIAL ESTATES (Gated Villas, Pools & Palm Driveways)
      if (isLuxuryBlock) {
        for (const [ox, oz] of [
          [-14, -14],
          [14, -14],
          [-14, 14],
          [14, 14],
        ]) {
          const px = cx + ox;
          const pz = cz + oz;
          const villaH = 9.5 + ((bx + bz) % 2) * 3;
          const villa = new THREE.Mesh(
            new THREE.BoxGeometry(16, villaH, 15),
            luxuryBuildingMat
          );
          villa.position.set(px, 0.24 + villaH * 0.5, pz);
          villa.castShadow = true;
          villa.receiveShadow = true;
          root.add(villa);

          const terracottaRoof = new THREE.Mesh(
            new THREE.BoxGeometry(17.2, 0.9, 16.2),
            new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 })
          );
          terracottaRoof.position.set(px, 0.24 + villaH + 0.45, pz);
          root.add(terracottaRoof);

          // Courtyard turquoise pool
          const pool = new THREE.Mesh(
            new THREE.BoxGeometry(6.5, 0.14, 4.2),
            new THREE.MeshStandardMaterial({
              color: 0x22d3ee,
              roughness: 0.1,
              metalness: 0.2,
            })
          );
          pool.position.set(px, 0.3, pz + (oz < 0 ? 10.2 : -10.2));
          root.add(pool);

          colliders.push({
            minX: px - 8.3,
            maxX: px + 8.3,
            minZ: pz - 7.8,
            maxZ: pz + 7.8,
          });
        }
        parkedVehicleSpawns.push({
          bikeId: 'car_super',
          x: cx + blockSize * 0.5 - 2.3,
          y: 0.24,
          z: cz,
          heading: 0,
        });
        continue;
      }

      // 9. NIGHTCLUBS, RESTAURANTS, DOWNTOWN SKYSCRAPERS & BAZAARS
      const offsets = [
        [-14, -14],
        [14, -14],
        [-14, 14],
        [14, 14],
      ];

      offsets.forEach(([ox, oz], pIdx) => {
        const px = cx + ox;
        const pz = cz + oz;

        // Drive-In Functional Customs Garages (Downtown & Redline)
        if (
          (cx === 40 && cz === -120 && pIdx === 2) ||
          (cx === -40 && cz === 120 && pIdx === 2)
        ) {
          const isDowntownGar = cx === 40;
          const bayShellMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.55,
            metalness: 0.45,
          });
          const neonGarMat = new THREE.MeshStandardMaterial({
            color: 0xa855f7,
            emissive: 0xa855f7,
            emissiveIntensity: 1.5,
          });
          neonMats.push(neonGarMat);

          const gRoof = new THREE.Mesh(
            new THREE.BoxGeometry(16, 0.8, 14),
            bayShellMat
          );
          gRoof.position.set(px, 4.9, pz);
          gRoof.castShadow = true;
          root.add(gRoof);

          const gTrim = new THREE.Mesh(
            new THREE.BoxGeometry(16.2, 0.25, 14.2),
            neonGarMat
          );
          gTrim.position.set(px, 5.2, pz);
          root.add(gTrim);

          const gSignTex = createNeonSignTexture(
            isDowntownGar ? 'DOWNTOWN CUSTOMS' : 'REDLINE GARAGE',
            'REPAIR · WHEELS · SWAP RIDE (E)',
            '#C084FC',
            maxAnisotropy
          );
          const gSign = new THREE.Mesh(
            new THREE.BoxGeometry(11, 1.8, 0.35),
            new THREE.MeshStandardMaterial({
              map: gSignTex,
              emissive: 0xa855f7,
              emissiveIntensity: 0.85,
            })
          );
          gSign.position.set(
            isDowntownGar ? px - 8.1 : px,
            6.3,
            isDowntownGar ? pz : pz + 7.1
          );
          if (isDowntownGar) gSign.rotation.y = -Math.PI / 2;
          root.add(gSign);

          // Rear work wall & tool cabinets (leaving road-facing bay open!)
          const backWall = new THREE.Mesh(
            new THREE.BoxGeometry(isDowntownGar ? 0.9 : 16, 4.7, isDowntownGar ? 14 : 0.9),
            bayShellMat
          );
          backWall.position.set(
            isDowntownGar ? px + 7.6 : px,
            2.5,
            isDowntownGar ? pz : pz - 6.6
          );
          root.add(backWall);

          const toolChest = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 1.5, 1.1),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
          );
          toolChest.position.set(
            isDowntownGar ? px + 6.4 : px - 4.5,
            0.98,
            isDowntownGar ? pz + 4.2 : pz - 5.2
          );
          root.add(toolChest);

          for (const sx of [-6.5, 6.5]) {
            const post = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.28, 4.7, 8),
              poleMat
            );
            post.position.set(px + sx, 2.5, pz + (isDowntownGar ? -6.2 : 6.2));
            root.add(post);
          }

          colliders.push(
            isDowntownGar
              ? { minX: px + 6.8, maxX: px + 8.4, minZ: pz - 7.2, maxZ: pz + 7.2 }
              : { minX: px - 8.2, maxX: px + 8.2, minZ: pz - 7.3, maxZ: pz - 5.9 }
          );
          return;
        }

        // Petrol Pump Stations
        if (
          (cx === 40 && cz === 120 && pIdx === 2) ||
          (cx === -40 && cz === -40 && pIdx === 3)
        ) {
          const canopy = new THREE.Mesh(
            new THREE.BoxGeometry(16, 0.95, 12),
            new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32 })
          );
          canopy.position.set(px, 4.9, pz);
          canopy.castShadow = true;
          root.add(canopy);

          const fascia = new THREE.Mesh(
            new THREE.BoxGeometry(16.1, 0.35, 12.1),
            new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
          );
          fascia.position.set(px, 5.2, pz);
          root.add(fascia);

          const pillarGeo = new THREE.CylinderGeometry(0.28, 0.32, 4.6, 10);
          const pillarMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.38,
          });
          for (const sx of [-5.5, 5.5]) {
            const p = new THREE.Mesh(pillarGeo, pillarMat);
            p.position.set(px + sx, 2.4, pz);
            root.add(p);
          }

          const pumpGeo = new THREE.BoxGeometry(1.1, 1.9, 0.9);
          const pumpMat = new THREE.MeshStandardMaterial({
            color: 0x0284c7,
            roughness: 0.28,
          });
          for (const dx of [-1.4, 1.4]) {
            const pump = new THREE.Mesh(pumpGeo, pumpMat);
            pump.position.set(px + dx, 1.05, pz);
            root.add(pump);
          }
          colliders.push({
            minX: px - 2.3,
            maxX: px + 2.3,
            minZ: pz - 1.1,
            maxZ: pz + 1.1,
          });
          return;
        }

        const bw = isDowntownBlock ? 20 : 17 + ((bx + pIdx) % 3) * 2;
        const bd = isDowntownBlock ? 20 : 16 + ((bz + pIdx) % 2) * 3;
        const bh = isDowntownBlock
          ? 34 + ((bx + bz + pIdx) % 4) * 9
          : isNightlifeBlock
          ? 12 + ((bx + pIdx) % 2) * 4
          : 13 + ((bz + pIdx) % 3) * 4;

        const bMat = isDowntownBlock
          ? glassTowerMats[(bx + bz + pIdx) % glassTowerMats.length]
          : resBuildingMats[(bx + bz + pIdx) % resBuildingMats.length];

        const building = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          bMat
        );
        building.position.set(px, 0.22 + bh * 0.5, pz);
        building.castShadow = true;
        building.receiveShadow = true;
        root.add(building);

        if (isDowntownBlock) {
          // Stepped skyscraper crown + beacon spire
          const setback = new THREE.Mesh(
            new THREE.BoxGeometry(bw * 0.65, 6.5, bd * 0.65),
            bMat
          );
          setback.position.set(px, 0.22 + bh + 3.25, pz);
          root.add(setback);

          const crownLightMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 1.4,
          });
          neonMats.push(crownLightMat);
          const crownRing = new THREE.Mesh(
            new THREE.BoxGeometry(bw * 0.67, 0.45, bd * 0.67),
            crownLightMat
          );
          crownRing.position.set(px, 0.22 + bh + 6.5, pz);
          root.add(crownRing);

          if (pIdx % 2 === 0) {
            const spire = new THREE.Mesh(
              new THREE.CylinderGeometry(0.12, 0.35, 9, 8),
              poleMat
            );
            spire.position.set(px, 0.22 + bh + 11, pz);
            root.add(spire);
          }
        } else if (isNightlifeBlock) {
          // Nightclub & Restaurant Neon Strips + Outdoor Patio Umbrellas
          const neonHex = pIdx % 2 === 0 ? '#EC4899' : '#06B6D4';
          const clubSignTex = createNeonSignTexture(
            pIdx % 2 === 0 ? 'CLUB ECLIPSE' : 'MIDNIGHT BISTRO',
            pIdx % 2 === 0 ? 'DJ LOUNGE · ROOFTOP BAR' : 'TANDOOR & LIVE MUSIC',
            neonHex,
            maxAnisotropy
          );
          const clubSignMat = new THREE.MeshStandardMaterial({
            map: clubSignTex,
            emissive: new THREE.Color(neonHex),
            emissiveIntensity: 1.25,
          });
          neonMats.push(clubSignMat);

          const dirZ = oz < 0 ? -1 : 1;
          const clubBoard = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 2.2, 0.28),
            clubSignMat
          );
          clubBoard.position.set(px, 4.4, pz + dirZ * (bd * 0.5 + 0.25));
          root.add(clubBoard);

          // Outdoor restaurant umbrellas
          const umbMat = new THREE.MeshStandardMaterial({
            color: pIdx % 2 === 0 ? 0xf59e0b : 0xec4899,
            roughness: 0.7,
          });
          for (const ux of [-3.8, 3.8]) {
            const uPole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6),
              poleMat
            );
            uPole.position.set(px + ux, 1.35, pz + dirZ * (bd * 0.5 + 2.4));
            const uTop = new THREE.Mesh(
              new THREE.ConeGeometry(1.3, 0.55, 10),
              umbMat
            );
            uTop.position.set(px + ux, 2.6, pz + dirZ * (bd * 0.5 + 2.4));
            root.add(uPole, uTop);
          }
        } else {
          // Standard Indian residential/commercial details
          const mumty = new THREE.Mesh(
            new THREE.BoxGeometry(3.8, 2.2, 3.8),
            balconySlabMat
          );
          mumty.position.set(px - 2.4, 0.22 + bh + 1.4, pz - 1.5);
          root.add(mumty);

          const tank = new THREE.Mesh(
            new THREE.CylinderGeometry(1.05, 1.05, 1.9, 14),
            tankBlackMat
          );
          tank.position.set(px + 2.6, 0.22 + bh + 1.55, pz + 1.5);
          root.add(tank);

          const dirZ = oz < 0 ? -1 : 1;
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(bw * 0.8, 0.28, 2.5),
            new THREE.MeshStandardMaterial({
              color: (bx + pIdx) % 2 === 0 ? 0xd97706 : 0x0d9488,
              roughness: 0.78,
            })
          );
          awning.position.set(px, 3.3, pz + dirZ * (bd * 0.5 + 1.15));
          awning.rotation.x = dirZ * 0.24;
          root.add(awning);

          if (bh >= 14) {
            for (const by of [6.4, 10.2]) {
              const balc = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 0.58, 0.24, 1.5),
                balconySlabMat
              );
              balc.position.set(px, by, pz + dirZ * (bd * 0.5 + 0.7));
              root.add(balc);
              const rail = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 0.58, 0.75, 0.08),
                railingMat
              );
              rail.position.set(px, by + 0.5, pz + dirZ * (bd * 0.5 + 1.4));
              root.add(rail);
            }
          }
        }

        colliders.push({
          minX: px - bw * 0.5 - 0.3,
          maxX: px + bw * 0.5 + 0.3,
          minZ: pz - bd * 0.5 - 0.3,
          maxZ: pz + bd * 0.5 + 0.3,
        });
      });

      // Roadside street food carts & parked vehicles
      if (isNightlifeBlock || cx === -120) {
        const cart = buildStreetFoodCart(maxAnisotropy);
        cart.position.set(cx + blockSize * 0.5 - 2.3, 0.24, cz - 7);
        cart.rotation.y = -Math.PI / 2;
        root.add(cart);
      }
      if (isDowntownBlock) {
        parkedVehicleSpawns.push({
          bikeId: 'car_taxi',
          x: cx - blockSize * 0.5 + 2.0,
          y: 0.24,
          z: cz + 11,
          heading: Math.PI,
        });
      }
    }
  }

  // === EAST BANK WATERFRONT MANSIONS & HARBOUR DOCKS (x = 247..280) ===
  for (const ez of [-200, -120, -40, 40, 120, 200]) {
    const isLuxuryEast = ez < 40;
    if (isLuxuryEast) {
      const mansion = new THREE.Mesh(
        new THREE.BoxGeometry(22, 11, 28),
        luxuryBuildingMat
      );
      mansion.position.set(264, 5.74, ez);
      mansion.castShadow = true;
      root.add(mansion);
      treePositions.push({ x: 250, z: ez - 16, scale: 1.1 });
      treePositions.push({ x: 250, z: ez + 16, scale: 1.0 });
      colliders.push({ minX: 252.5, maxX: 275.5, minZ: ez - 14.5, maxZ: ez + 14.5 });
    } else {
      const dockMat = new THREE.MeshStandardMaterial({
        map: graffitiTex,
        roughness: 0.85,
      });
      const shed = new THREE.Mesh(new THREE.BoxGeometry(20, 9, 26), dockMat);
      shed.position.set(264, 4.74, ez);
      shed.castShadow = true;
      root.add(shed);
      colliders.push({ minX: 253.5, maxX: 274.5, minZ: ez - 13.5, maxZ: ez + 13.5 });
    }
  }

  // === INSTANCED TREES & COASTAL PALMS ===
  const palmPositions: { x: number; z: number; scale: number; yaw: number }[] = [];
  const shadePositions: { x: number; z: number; scale: number }[] = [];
  treePositions.forEach((tp, idx) => {
    if (idx % 2 === 0) {
      palmPositions.push({ x: tp.x, z: tp.z, scale: tp.scale * 1.08, yaw: idx * 1.17 });
    } else {
      shadePositions.push(tp);
    }
  });

  const dummy = new THREE.Object3D();
  if (shadePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.3, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
    const canopyGeo = new THREE.IcosahedronGeometry(1.75, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, shadePositions.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, shadePositions.length * 3);
    canopyInst.castShadow = false;

    const foliagePalette = [
      new THREE.Color(0x16a34a),
      new THREE.Color(0x15803d),
      new THREE.Color(0x22c55e),
      new THREE.Color(0xea580c),
    ];
    shadePositions.forEach((tp, idx) => {
      dummy.position.set(tp.x, 0.22 + 1.6 * tp.scale, tp.z);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.setScalar(tp.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      const baseCol = foliagePalette[idx % foliagePalette.length];
      const clusterOffsets = [
        [0, 4.1, 0, 1.15],
        [-0.85, 3.55, 0.55, 0.88],
        [0.85, 3.6, -0.45, 0.92],
      ];
      clusterOffsets.forEach(([ox, oy, oz, sMul], cIdx) => {
        dummy.position.set(
          tp.x + ox * tp.scale,
          0.22 + oy * tp.scale,
          tp.z + oz * tp.scale
        );
        dummy.scale.set(tp.scale * sMul, tp.scale * sMul * 0.82, tp.scale * sMul);
        dummy.updateMatrix();
        const flatIdx = idx * 3 + cIdx;
        canopyInst.setMatrixAt(flatIdx, dummy.matrix);
        canopyInst.setColorAt(flatIdx, baseCol);
      });
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    root.add(trunkInst, canopyInst);
  }

  if (palmPositions.length > 0) {
    const palmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 2.2, 0),
      new THREE.Vector3(0.55, 4.4, 0.08),
      new THREE.Vector3(0.72, 6.4, 0.14),
    ]);
    const palmTrunkGeo = new THREE.TubeGeometry(palmCurve, 12, 0.18, 8, false);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
    const frondShape = new THREE.Shape();
    frondShape.moveTo(0, 0);
    frondShape.quadraticCurveTo(1.2, 0.42, 2.65, -0.35);
    frondShape.quadraticCurveTo(1.3, 0.12, 0, -0.14);
    frondShape.closePath();
    const palmFrondGeo = new THREE.ExtrudeGeometry(frondShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 8,
    });
    palmFrondGeo.translate(0, 0, -0.21);
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x228b22, roughness: 0.72 });

    const frondsPerPalm = 7;
    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmPositions.length);
    palmTrunkInst.castShadow = true;
    const palmFrondInst = new THREE.InstancedMesh(
      palmFrondGeo,
      palmFrondMat,
      palmPositions.length * frondsPerPalm
    );
    palmFrondInst.castShadow = false;
    const palmLeafPalette = [
      new THREE.Color(0x16a34a),
      new THREE.Color(0x15803d),
      new THREE.Color(0x22c55e),
    ];

    palmPositions.forEach((pp, pIdx) => {
      dummy.position.set(pp.x, 0.24, pp.z);
      dummy.rotation.set(0, pp.yaw, 0);
      dummy.scale.setScalar(pp.scale);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(pIdx, dummy.matrix);

      const cosY = Math.cos(pp.yaw);
      const sinY = Math.sin(pp.yaw);
      const crownX = pp.x + (0.72 * cosY + 0.14 * sinY) * pp.scale;
      const crownY = 0.24 + 6.4 * pp.scale;
      const crownZ = pp.z + (-0.72 * sinY + 0.14 * cosY) * pp.scale;

      for (let f = 0; f < frondsPerPalm; f++) {
        const angle = pp.yaw + (f / frondsPerPalm) * Math.PI * 2;
        dummy.position.set(crownX, crownY, crownZ);
        dummy.rotation.set(0, angle, f % 2 === 0 ? 0.12 : -0.14);
        dummy.scale.setScalar(pp.scale);
        dummy.updateMatrix();
        const flatIdx = pIdx * frondsPerPalm + f;
        palmFrondInst.setMatrixAt(flatIdx, dummy.matrix);
        palmFrondInst.setColorAt(flatIdx, palmLeafPalette[(pIdx + f) % palmLeafPalette.length]);
      }
    });
    palmTrunkInst.computeBoundingSphere();
    palmFrondInst.computeBoundingSphere();
    root.add(palmTrunkInst, palmFrondInst);
  }

  // === INSTANCED SWAN-NECK STREETLIGHTS ===
  const lampPoleGeo = new THREE.CylinderGeometry(0.085, 0.13, 6.0, 8);
  const lampArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 5.8, 0),
    new THREE.Vector3(0.5, 6.45, 0),
    new THREE.Vector3(1.5, 6.4, 0),
  ]);
  const lampArmGeo = new THREE.TubeGeometry(lampArmCurve, 10, 0.055, 6, false);
  const lampBulbGeo = new THREE.BoxGeometry(0.45, 0.14, 0.26);
  const streetLampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  const lampPoleInst = new THREE.InstancedMesh(lampPoleGeo, poleMat, lampPositions.length);
  const lampArmInst = new THREE.InstancedMesh(lampArmGeo, poleMat, lampPositions.length);
  const lampBulbInst = new THREE.InstancedMesh(lampBulbGeo, streetLampMat, lampPositions.length);

  lampPositions.forEach((lp, idx) => {
    dummy.position.set(lp.x, lp.y + 2.9, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lp.x, lp.y, lp.z);
    dummy.updateMatrix();
    lampArmInst.setMatrixAt(idx, dummy.matrix);

    const bulbOffsetX = Math.cos(lp.rotY) * 1.5;
    const bulbOffsetZ = -Math.sin(lp.rotY) * 1.5;
    dummy.position.set(lp.x + bulbOffsetX, lp.y + 6.32, lp.z + bulbOffsetZ);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(idx, dummy.matrix);
  });
  lampPoleInst.computeBoundingSphere();
  lampArmInst.computeBoundingSphere();
  lampBulbInst.computeBoundingSphere();
  root.add(lampPoleInst, lampArmInst, lampBulbInst);

  // Reflective Monsoon Puddles
  const puddlesGroup = new THREE.Group();
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.06,
    metalness: 0.45,
    transparent: true,
    opacity: 0.58,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const puddleGeo = new THREE.CircleGeometry(3.4, 20);
  for (let i = 0; i < 32; i++) {
    const px = ROAD_LINES[i % ROAD_LINES.length] + ((i % 3) - 1) * 3;
    const pz = -215 + ((i * 47) % 430);
    if (px >= 175 && px <= 225) continue;
    const p = new THREE.Mesh(puddleGeo, puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.03, pz);
    p.scale.set(1 + (i % 2) * 0.4, 0.8 + (i % 3) * 0.25, 1);
    puddlesGroup.add(p);
  }
  root.add(puddlesGroup);

  // Rain Particle System
  const rainCount = 1100;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 95;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 95;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.24,
      transparent: true,
      opacity: 0.68,
    })
  );
  rainPoints.visible = false;
  scene.add(rainPoints);

  // Distant Outer Horizon City Skyline
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
  });
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const dist = 330 + (i % 4) * 28;
    const h = 24 + (i % 5) * 14;
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(20 + (i % 3) * 6, h, 20),
      skylineMat
    );
    tower.position.set(Math.cos(angle) * dist, h * 0.5, Math.sin(angle) * dist);
    root.add(tower);
  }

  // POI Rings & Shop Signboards
  CITY_POIS.forEach((poi) => {
    const color =
      poi.type === 'PICKUP'
        ? 0xf59e0b
        : poi.type === 'DROPOFF'
        ? 0x10b981
        : poi.type === 'GARAGE'
        ? 0xa855f7
        : poi.type === 'WEAPON_SHOP'
        ? 0xf43f5e
        : 0x38bdf8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity:
          poi.type === 'FUEL' ||
          poi.type === 'GARAGE' ||
          poi.type === 'WEAPON_SHOP'
            ? 0.68
            : 0.0,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    const ringY = poi.id === 'drop_underground_parking' ? -4.14 : 0.06;
    ring.position.set(poi.x, ringY, poi.z);
    root.add(ring);
    poiRings.set(poi.id, ring);

    if (
      poi.type === 'PICKUP' ||
      poi.type === 'FUEL' ||
      poi.type === 'WEAPON_SHOP'
    ) {
      const signTex = createShopSignTexture(
        poi.type === 'WEAPON_SHOP' ? 'SHAKTI ARMS · AMMO' : poi.name,
        poi.type === 'PICKUP'
          ? '#D97706'
          : poi.type === 'WEAPON_SHOP'
          ? '#9F1239'
          : '#0284C7',
        poi.type === 'WEAPON_SHOP' ? '#FEF08A' : '#FFFFFF',
        maxAnisotropy
      );
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 1.3, 0.2),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
      );
      sign.position.set(poi.x, 4.1, poi.z);
      root.add(sign);
    }
  });

  return {
    root,
    colliders,
    parkedVehicleSpawns,
    signals,
    roadMat,
    puddleMat,
    puddlesGroup,
    streetLampMat,
    rainPoints,
    rainPositions,
    sunLight,
    hemiLight,
    poiRings,
    windowEmissiveMats,
    neonMats,
    policeRedMat,
    policeBlueMat,
    waterMesh,
  };
}

// Pre-allocated scratch colors for zero-GC continuous day/night lighting interpolation
const _skyNight = new THREE.Color(0x070b18);
const _skyDawn = new THREE.Color(0xfdba74);
const _skyDay = new THREE.Color(0x7dd3fc);
const _skyRain = new THREE.Color(0x475569);
const _sunNight = new THREE.Color(0x93c5fd);
const _sunWarm = new THREE.Color(0xfb923c);
const _sunDay = new THREE.Color(0xfff7ed);
const _hemiSkyNight = new THREE.Color(0x1e3a8a);
const _hemiSkyDay = new THREE.Color(0xbae6fd);
const _hemiGndNight = new THREE.Color(0x020617);
const _hemiGndDay = new THREE.Color(0x475569);
const _workSky = new THREE.Color();
const _workSun = new THREE.Color();
const _workHemiSky = new THREE.Color();
const _workHemiGnd = new THREE.Color();

export function applyDayNightAndWeather(
  scene: THREE.Scene,
  world: CityWorldHandles,
  timeOfDayHours: number,
  isRainy: boolean,
  elapsedSec: number
): boolean {
  const h = ((timeOfDayHours % 24) + 24) % 24;
  // Compute daylight factor: 0 = deep night, 0.5 = golden dawn/dusk, 1 = noon
  let dayFactor = 0;
  let warmFactor = 0;
  if (h >= 5.5 && h < 8.5) {
    dayFactor = (h - 5.5) / 3.0;
    warmFactor = Math.sin(dayFactor * Math.PI);
  } else if (h >= 8.5 && h < 16.5) {
    dayFactor = 1.0;
    warmFactor = 0.0;
  } else if (h >= 16.5 && h < 19.5) {
    dayFactor = 1.0 - (h - 16.5) / 3.0;
    warmFactor = Math.sin((1 - dayFactor) * Math.PI);
  } else {
    dayFactor = 0.0;
    warmFactor = 0.0;
  }

  // Sky & Fog interpolation
  _workSky.copy(_skyNight).lerp(_skyDay, dayFactor);
  if (warmFactor > 0.01) {
    _workSky.lerp(_skyDawn, warmFactor * 0.78);
  }
  if (isRainy) {
    _workSky.lerp(_skyRain, 0.72);
  }
  if (!(scene.background instanceof THREE.Color)) {
    scene.background = _workSky.clone();
  } else {
    scene.background.copy(_workSky);
  }
  if (!(scene.fog instanceof THREE.FogExp2)) {
    scene.fog = new THREE.FogExp2(_workSky.getHex(), 0.0036);
  } else {
    scene.fog.color.copy(_workSky);
    scene.fog.density = isRainy ? 0.0064 : 0.0034 + (1 - dayFactor) * 0.002;
  }

  // Sun / Moon arc position
  const sunAngle = ((h - 6) / 12) * Math.PI; // 0 at 6am, PI at 6pm
  const isNight = dayFactor < 0.28;
  const sunX = isNight ? -60 : Math.cos(sunAngle) * -110;
  const sunY = isNight ? 78 : Math.max(18, Math.sin(sunAngle) * 105);
  const sunZ = isNight ? -50 : 52;
  world.sunLight.position.set(sunX, sunY, sunZ);

  _workSun.copy(_sunNight).lerp(_sunDay, dayFactor);
  if (warmFactor > 0.01) _workSun.lerp(_sunWarm, warmFactor * 0.85);
  if (isRainy) _workSun.lerp(_skyRain, 0.55);
  world.sunLight.color.copy(_workSun);
  world.sunLight.intensity = isRainy
    ? 0.85 + dayFactor * 0.45
    : 0.65 + dayFactor * 1.55;

  _workHemiSky.copy(_hemiSkyNight).lerp(_hemiSkyDay, dayFactor);
  _workHemiGnd.copy(_hemiGndNight).lerp(_hemiGndDay, dayFactor);
  world.hemiLight.color.copy(_workHemiSky);
  world.hemiLight.groundColor.copy(_workHemiGnd);
  world.hemiLight.intensity = 0.55 + dayFactor * 0.35;

  // Road Wetness & Monsoon Puddles
  world.roadMat.roughness = isRainy ? 0.16 : 0.84 - warmFactor * 0.12;
  world.roadMat.metalness = isRainy ? 0.38 : 0.08 + warmFactor * 0.06;
  world.puddlesGroup.visible = isRainy;
  world.puddleMat.opacity = isRainy ? 0.74 : 0.0;
  world.rainPoints.visible = isRainy;

  // Night City Illumination: Streetlights, Building Windows, Neon Clubs & Police Beacons
  const nightGlow = 1 - dayFactor;
  world.streetLampMat.emissiveIntensity = 0.1 + nightGlow * 2.5;
  const winIntensity = 0.04 + nightGlow * 0.92;
  for (let i = 0; i < world.windowEmissiveMats.length; i++) {
    world.windowEmissiveMats[i].emissiveIntensity = winIntensity;
  }
  const neonIntensity = 0.55 + nightGlow * 1.35 + Math.sin(elapsedSec * 3.5) * 0.12;
  for (let i = 0; i < world.neonMats.length; i++) {
    world.neonMats[i].emissiveIntensity = neonIntensity;
  }
  const policePulse = Math.sin(elapsedSec * 9.0) > 0;
  world.policeRedMat.emissiveIntensity = policePulse ? 2.6 : 0.25;
  world.policeBlueMat.emissiveIntensity = policePulse ? 0.25 : 2.6;

  return isNight;
}
