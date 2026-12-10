import * as THREE from 'three';
import { CHARACTER_SKIN_TONES } from '../data/worldData';
import { CharacterAppearance, WeaponId } from '../types/game';

export type ProtagonistAnimState =
  | 'IDLE'
  | 'WALK'
  | 'RUN'
  | 'JUMP'
  | 'DRIVE_BIKE'
  | 'DRIVE_CAR'
  | 'INTERACT'
  | 'PUNCH_L'
  | 'PUNCH_R'
  | 'KICK'
  | 'MELEE_BAT'
  | 'AIM_PISTOL'
  | 'AIM_RIFLE'
  | 'SHOOT'
  | 'RELOAD'
  | 'HIT'
  | 'KO';

export interface ProtagonistRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  calfL: THREE.Group;
  calfR: THREE.Group;
  weaponMeshes: Partial<Record<WeaponId, THREE.Group>>;
}

// ---------------------------------------------------------------------------
// Cached procedural PBR textures (created once per session, zero per-frame alloc)
// ---------------------------------------------------------------------------

interface CharTexCache {
  skinBump?: THREE.CanvasTexture;
  skinMicro?: THREE.CanvasTexture;
  faceMaps: Map<string, THREE.CanvasTexture>;
  denimAlbedo?: THREE.CanvasTexture;
  denimBump?: THREE.CanvasTexture;
  leatherBump?: THREE.CanvasTexture;
  cottonAlbedo?: THREE.CanvasTexture;
  cottonBump?: THREE.CanvasTexture;
  irisMap?: THREE.CanvasTexture;
}

const TEX_CACHE: CharTexCache = {
  faceMaps: new Map(),
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function getSkinBumpTex(): THREE.CanvasTexture {
  if (TEX_CACHE.skinBump) return TEX_CACHE.skinBump;
  const [c, ctx] = makeCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle organic skin pore micro-grain
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % 128;
      const y = ((i * 137) + Math.floor(i / 128) * 19) % 128;
      const v = i % 3 === 0 ? 112 : i % 2 === 0 ? 142 : 126;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  TEX_CACHE.skinBump = tex;
  return tex;
}

function getSkinMicroTex(): THREE.CanvasTexture {
  if (TEX_CACHE.skinMicro) return TEX_CACHE.skinMicro;
  const [c, ctx] = makeCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1200; i++) {
      const x = (i * 53) % 128;
      const y = (i * 97) % 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(180,120,90,0.045)' : 'rgba(255,245,235,0.05)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  TEX_CACHE.skinMicro = tex;
  return tex;
}

/**
 * Generates a UV-aligned facial detail texture for a LatheGeometry head
 * starting at phiStart = -PI (so u = 0.5 is dead-center +Z front face).
 * Uses neutral white base + subtle anatomical shading so skinMat.color tints accurately.
 */
function getFaceDetailTex(skinHex: string): THREE.CanvasTexture {
  const cached = TEX_CACHE.faceMaps.get(skinHex);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  if (ctx) {
    const base = new THREE.Color(skinHex);
    const r = Math.round(base.r * 255);
    const g = Math.round(base.g * 255);
    const b = Math.round(base.b * 255);

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle pore micro-variation
    for (let i = 0; i < 1800; i++) {
      const x = (i * 61) % 256;
      const y = (i * 113) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.028)' : 'rgba(255,255,255,0.025)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Note: canvas y=0 is UV v=1 (top of cranium), y=256 is UV v=0 (chin/neck).
    // Center front face is x = 128 (u = 0.5).

    // Warm cheek & nasal bridge flush
    for (const cx of [104, 152]) {
      const cheekGrad = ctx.createRadialGradient(cx, 146, 2, cx, 146, 22);
      cheekGrad.addColorStop(0, 'rgba(185,78,62,0.18)');
      cheekGrad.addColorStop(1, 'rgba(185,78,62,0)');
      ctx.fillStyle = cheekGrad;
      ctx.fillRect(cx - 24, 122, 48, 48);
    }

    // Subtle orbital socket shadow under brow (around y ~ 118..134)
    for (const ex of [111, 145]) {
      const eyeSocket = ctx.createRadialGradient(ex, 126, 2, ex, 126, 17);
      eyeSocket.addColorStop(0, 'rgba(32,16,12,0.24)');
      eyeSocket.addColorStop(0.65, 'rgba(32,16,12,0.10)');
      eyeSocket.addColorStop(1, 'rgba(32,16,12,0)');
      ctx.fillStyle = eyeSocket;
      ctx.fillRect(ex - 18, 108, 36, 36);
    }

    // Subtle nose-bridge highlight
    const noseHl = ctx.createLinearGradient(128, 114, 128, 152);
    noseHl.addColorStop(0, 'rgba(255,245,230,0.08)');
    noseHl.addColorStop(0.5, 'rgba(255,245,230,0.14)');
    noseHl.addColorStop(1, 'rgba(255,245,230,0.0)');
    ctx.fillStyle = noseHl;
    ctx.fillRect(123, 114, 10, 38);

    // Light natural 5-o'clock jaw/chin stubble gradient (y = 175..242)
    const jawGrad = ctx.createRadialGradient(128, 206, 8, 128, 204, 52);
    jawGrad.addColorStop(0, 'rgba(20,16,18,0.18)');
    jawGrad.addColorStop(0.7, 'rgba(20,16,18,0.10)');
    jawGrad.addColorStop(1, 'rgba(20,16,18,0)');
    ctx.fillStyle = jawGrad;
    ctx.fillRect(70, 165, 116, 86);

    // Subtle stubble dots along lower jaw & upper lip
    ctx.fillStyle = 'rgba(18,14,16,0.12)';
    for (let i = 0; i < 420; i++) {
      const sx = 92 + ((i * 37) % 72);
      const sy = 178 + ((i * 53) % 58);
      // Skip mouth slit region
      if (sy > 176 && sy < 188 && sx > 116 && sx < 140) continue;
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Soft under-chin occlusion shadow
    const neckShadow = ctx.createLinearGradient(0, 224, 0, 256);
    neckShadow.addColorStop(0, 'rgba(15,10,10,0)');
    neckShadow.addColorStop(1, 'rgba(15,10,10,0.22)');
    ctx.fillStyle = neckShadow;
    ctx.fillRect(0, 224, 256, 32);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX_CACHE.faceMaps.set(skinHex, tex);
  return tex;
}

function getDenimTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (TEX_CACHE.denimAlbedo && TEX_CACHE.denimBump) {
    return { map: TEX_CACHE.denimAlbedo, bumpMap: TEX_CACHE.denimBump };
  }
  const [ac, actx] = makeCanvas(128, 128);
  const [bc, bctx] = makeCanvas(128, 128);

  if (actx && bctx) {
    actx.fillStyle = '#f4f6f9';
    actx.fillRect(0, 0, 128, 128);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 128, 128);

    // Diagonal denim twill weave
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const diag = ((x + y) % 8) < 4;
        actx.fillStyle = diag ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.11)';
        actx.fillRect(x, y, 2, 2);
        bctx.fillStyle = diag ? '#969696' : '#686868';
        bctx.fillRect(x, y, 2, 2);
      }
    }
    // Subtle vertical slub streaks
    for (let i = 0; i < 70; i++) {
      const sx = (i * 19) % 128;
      const sy = (i * 31) % 128;
      actx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      actx.fillRect(sx, sy, 1, 14);
    }
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 4);

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 4);

  TEX_CACHE.denimAlbedo = map;
  TEX_CACHE.denimBump = bumpMap;
  return { map, bumpMap };
}

function getLeatherBumpTex(): THREE.CanvasTexture {
  if (TEX_CACHE.leatherBump) return TEX_CACHE.leatherBump;
  const [c, ctx] = makeCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#7e7e7e';
    ctx.fillRect(0, 0, 128, 128);
    // Pebbled leather grain
    for (let i = 0; i < 950; i++) {
      const x = (i * 47) % 128;
      const y = (i * 89) % 128;
      const shade = 104 + ((i * 29) % 52);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  TEX_CACHE.leatherBump = tex;
  return tex;
}

function getCottonTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (TEX_CACHE.cottonAlbedo && TEX_CACHE.cottonBump) {
    return { map: TEX_CACHE.cottonAlbedo, bumpMap: TEX_CACHE.cottonBump };
  }
  const [ac, actx] = makeCanvas(64, 64);
  const [bc, bctx] = makeCanvas(64, 64);
  if (actx && bctx) {
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, 64, 64);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const checker = ((x + y) & 2) === 0;
        actx.fillStyle = checker ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.045)';
        actx.fillRect(x, y, 2, 2);
        bctx.fillStyle = checker ? '#8c8c8c' : '#747474';
        bctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);

  TEX_CACHE.cottonAlbedo = map;
  TEX_CACHE.cottonBump = bumpMap;
  return { map, bumpMap };
}

function getIrisTex(): THREE.CanvasTexture {
  if (TEX_CACHE.irisMap) return TEX_CACHE.irisMap;
  const [c, ctx] = makeCanvas(128, 128);
  if (ctx) {
    // Warm ivory sclera base
    ctx.fillStyle = '#f5f1ec';
    ctx.fillRect(0, 0, 128, 128);

    const cx = 64;
    const cy = 64;

    // Outer limbal dark ring
    const irisGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 34);
    irisGrad.addColorStop(0, '#5c3a21');
    irisGrad.addColorStop(0.55, '#3b2313');
    irisGrad.addColorStop(0.88, '#1e120a');
    irisGrad.addColorStop(1, 'rgba(30,18,10,0)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    // Fine radial iris fibers
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      ctx.strokeStyle = a % 2 === 0 ? 'rgba(146,96,52,0.45)' : 'rgba(28,16,8,0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12);
      ctx.lineTo(cx + Math.cos(ang) * 29, cy + Math.sin(ang) * 29);
      ctx.stroke();
    }

    // Crisp pupil
    ctx.fillStyle = '#070709';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();

    // Subtle corneal catchlight
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(cx + 7, cy - 7, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX_CACHE.irisMap = tex;
  return tex;
}

/**
 * Builds a realistic, anatomically contoured, customizable protagonist rig
 * with sculpted facial anatomy (eyes, irises, eyelids, brows, nose, lips, ears),
 * procedural skin/denim/leather/cotton textures, curved open jacket shells,
 * sculpted hands, and detailed laced footwear. Root pivot is grounded at feet y=0.
 */
export function buildProtagonistRig(
  appearance: CharacterAppearance
): ProtagonistRig {
  const root = new THREE.Group();

  const skinHex =
    CHARACTER_SKIN_TONES.find((s) => s.id === appearance.skinTone)?.hex ??
    '#C68642';
  const buildMul =
    appearance.build === 'broad'
      ? 1.11
      : appearance.build === 'lean'
      ? 0.92
      : 1.0;

  const skinBump = getSkinBumpTex();
  const skinMicro = getSkinMicroTex();
  const denimTex = getDenimTextures();
  const cottonTex = getCottonTextures();
  const leatherBump = getLeatherBumpTex();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(skinHex),
    map: skinMicro,
    bumpMap: skinBump,
    bumpScale: 0.0022,
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(skinHex).offsetHSL(0, 0.08, 0.14),
  });

  // Face material uses UV-aligned shading (cheek warmth, orbital occlusion, light stubble)
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getFaceDetailTex(skinHex),
    bumpMap: skinBump,
    bumpScale: 0.002,
    roughness: 0.52,
    sheen: 0.24,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(skinHex).offsetHSL(0, 0.06, 0.12),
  });

  const lipColor = new THREE.Color(skinHex).lerp(new THREE.Color('#8c433e'), 0.36);
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColor,
    roughness: 0.42,
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.hairColor),
    bumpMap: skinBump,
    bumpScale: 0.004,
    roughness: 0.74,
    sheen: 0.32,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(appearance.hairColor).offsetHSL(0, 0, 0.22),
  });

  const isLeather = appearance.topStyle === 'leather_jacket';
  const topMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.topColor),
    map: isLeather ? undefined : cottonTex.map,
    bumpMap: isLeather ? leatherBump : cottonTex.bumpMap,
    bumpScale: isLeather ? 0.0042 : 0.0028,
    roughness: isLeather ? 0.34 : 0.78,
    metalness: isLeather ? 0.08 : 0.02,
    clearcoat: isLeather ? 0.42 : 0.0,
    clearcoatRoughness: 0.36,
    sheen: isLeather ? 0.08 : 0.38,
    sheenRoughness: 0.75,
  });

  const undershirtMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.undershirtColor),
    map: cottonTex.map,
    bumpMap: cottonTex.bumpMap,
    bumpScale: 0.0024,
    roughness: 0.84,
    sheen: 0.35,
    sheenRoughness: 0.8,
  });

  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.pantsColor),
    map: denimTex.map,
    bumpMap: denimTex.bumpMap,
    bumpScale: 0.004,
    roughness: 0.86,
    sheen: 0.32,
    sheenRoughness: 0.78,
  });

  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.shoeColor),
    bumpMap: appearance.shoeStyle === 'boots' ? leatherBump : cottonTex.bumpMap,
    bumpScale: 0.0032,
    roughness: appearance.shoeStyle === 'boots' ? 0.44 : 0.62,
    clearcoat: appearance.shoeStyle === 'boots' ? 0.28 : 0.08,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: appearance.shoeStyle === 'boots' ? 0x18181b : 0xf1f5f9,
    bumpMap: cottonTex.bumpMap,
    bumpScale: 0.003,
    roughness: 0.78,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    bumpMap: leatherBump,
    bumpScale: 0.003,
    roughness: 0.48,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.92,
  });

  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.92,
  });

  // -------------------------------------------------------------------------
  // 1. Pelvis & Stitched Leather Belt (y = 0.90m standing height)
  // -------------------------------------------------------------------------
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9, 0);
  root.add(pelvis);

  const hipProfile = [
    new THREE.Vector2(0.0, -0.08),
    new THREE.Vector2(0.118 * buildMul, -0.072),
    new THREE.Vector2(0.148 * buildMul, -0.015),
    new THREE.Vector2(0.144 * buildMul, 0.045),
    new THREE.Vector2(0.138 * buildMul, 0.078),
    new THREE.Vector2(0.0, 0.078),
  ];
  const hipGeo = new THREE.LatheGeometry(hipProfile, 20);
  hipGeo.scale(1.06, 1, 0.74);
  const hipMesh = new THREE.Mesh(hipGeo, pantsMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Subtle front denim fly seam
  const flySeam = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.007, 0.09, 4, 6),
    pantsMat
  );
  flySeam.position.set(0, -0.012, 0.106 * 0.98);
  pelvis.add(flySeam);

  // Leather belt + metallic buckle + tongue loop
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.144 * buildMul, 0.147 * buildMul, 0.044, 20),
    trimMat
  );
  belt.scale.set(1.06, 1, 0.76);
  belt.position.y = 0.058;
  pelvis.add(belt);

  const buckleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.062, 0.048, 0.018),
    goldMat
  );
  buckleFrame.position.set(0, 0.058, 0.114);
  pelvis.add(buckleFrame);

  const buckleCenter = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.028, 0.02),
    trimMat
  );
  buckleCenter.position.set(0, 0.058, 0.115);
  pelvis.add(buckleCenter);

  // -------------------------------------------------------------------------
  // 2. Anatomical Torso, Open Curved Jackets, Lapels & Chains
  // -------------------------------------------------------------------------
  const torso = new THREE.Group();
  torso.position.set(0, 0.07, 0);
  pelvis.add(torso);

  const isOpenJacket =
    appearance.topStyle === 'leather_jacket' ||
    appearance.topStyle === 'bomber' ||
    appearance.topStyle === 'vest';

  // Sculpted Lathe Torso (tapered waist -> ribs -> full pecs -> deltoid traps -> collar)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.138 * buildMul, 0.015),
    new THREE.Vector2(0.133 * buildMul, 0.11),
    new THREE.Vector2(0.156 * buildMul, 0.24),
    new THREE.Vector2(0.178 * buildMul, 0.35),
    new THREE.Vector2(0.184 * buildMul, 0.43),
    new THREE.Vector2(0.135 * buildMul, 0.485),
    new THREE.Vector2(0.075 * buildMul, 0.51),
    new THREE.Vector2(0.0, 0.51),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.scale(1.16, 1.0, 0.72);
  const torsoMesh = new THREE.Mesh(
    torsoGeo,
    isOpenJacket ? undershirtMat : topMat
  );
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Crew-neck collar ring for undershirt / t-shirt
  const crewCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.078, 0.014, 8, 20),
    isOpenJacket ? undershirtMat : topMat
  );
  crewCollar.rotation.x = Math.PI / 2 + 0.14;
  crewCollar.scale.set(1.06, 0.92, 1);
  crewCollar.position.set(0, 0.495, 0.012);
  torso.add(crewCollar);

  if (isOpenJacket) {
    // Curved open-front Lathe outer shell (phiStart = 0.26 leaves center V-opening on +Z)
    const jacketProfile = [
      new THREE.Vector2(0.148 * buildMul, 0.008),
      new THREE.Vector2(0.144 * buildMul, 0.12),
      new THREE.Vector2(0.168 * buildMul, 0.25),
      new THREE.Vector2(0.19 * buildMul, 0.36),
      new THREE.Vector2(0.195 * buildMul, 0.44),
      new THREE.Vector2(0.144 * buildMul, 0.49),
      new THREE.Vector2(0.088 * buildMul, 0.505),
    ];
    const openAngle = appearance.topStyle === 'vest' ? 0.58 : 0.48;
    const jacketShellGeo = new THREE.LatheGeometry(
      jacketProfile,
      24,
      openAngle * 0.5,
      Math.PI * 2 - openAngle
    );
    jacketShellGeo.scale(1.17, 1.0, 0.74);
    // Render BackSide slightly darkened or DoubleSide so inside of open lapels looks solid
    const jacketShellMat = topMat.clone();
    jacketShellMat.side = THREE.DoubleSide;

    const jacketShell = new THREE.Mesh(jacketShellGeo, jacketShellMat);
    jacketShell.castShadow = true;
    torso.add(jacketShell);

    // Front vertical trim / zipper track along left & right open edges
    const edgeRadius = 0.162 * buildMul;
    for (const side of [-1, 1]) {
      const edgeAngle = side * (openAngle * 0.5);
      const ex = Math.sin(edgeAngle) * edgeRadius * 1.17;
      const ez = Math.cos(edgeAngle) * edgeRadius * 0.74;

      const zipTrack = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.008, 0.43, 4, 8),
        appearance.topStyle === 'leather_jacket' ? silverMat : trimMat
      );
      zipTrack.position.set(ex, 0.24, ez);
      zipTrack.rotation.z = side * -0.05;
      torso.add(zipTrack);

      if (appearance.topStyle === 'leather_jacket') {
        // Beveled notched biker lapel
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0);
        lapelShape.lineTo(side * 0.068, 0.02);
        lapelShape.lineTo(side * 0.054, 0.155);
        lapelShape.lineTo(0, 0.13);
        lapelShape.closePath();

        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 0.012,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2,
        });
        const lapel = new THREE.Mesh(lapelGeo, topMat);
        lapel.position.set(side * 0.042 * buildMul, 0.32, 0.122);
        lapel.rotation.y = side * -0.26;
        lapel.rotation.x = -0.14;
        torso.add(lapel);

        // Chrome snap buttons
        for (const sy of [0.43, 0.35]) {
          const stud = new THREE.Mesh(
            new THREE.CylinderGeometry(0.009, 0.009, 0.008, 10),
            silverMat
          );
          stud.rotation.x = Math.PI / 2;
          stud.position.set(side * 0.088 * buildMul, sy, 0.138);
          torso.add(stud);
        }
      }

      // Angled chest/side pocket welts
      const pocketWelt = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.018, 0.014),
        appearance.topStyle === 'leather_jacket' ? silverMat : trimMat
      );
      pocketWelt.position.set(side * 0.115 * buildMul, 0.14, 0.105);
      pocketWelt.rotation.z = side * 0.32;
      pocketWelt.rotation.y = side * 0.35;
      torso.add(pocketWelt);
    }

    // Bomber ribbed hem & collar
    if (appearance.topStyle === 'bomber') {
      const hemTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.152 * buildMul, 0.022, 8, 24, Math.PI * 2 - openAngle),
        trimMat
      );
      hemTrim.rotation.x = Math.PI / 2;
      hemTrim.rotation.z = Math.PI / 2 + openAngle * 0.5;
      hemTrim.scale.set(1.16, 0.74, 1);
      hemTrim.position.y = 0.018;
      torso.add(hemTrim);
    }

    // Sculpted jacket collar
    const jacketCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.024, 10, 20, Math.PI * 1.38),
      appearance.topStyle === 'bomber' ? trimMat : topMat
    );
    jacketCollar.rotation.x = Math.PI / 2;
    jacketCollar.rotation.z = Math.PI * 0.81;
    jacketCollar.position.set(0, 0.485, -0.004);
    torso.add(jacketCollar);
  } else if (appearance.topStyle === 'hoodie') {
    // Contoured kangaroo pocket
    const pouchShape = new THREE.Shape();
    pouchShape.moveTo(-0.085 * buildMul, 0);
    pouchShape.lineTo(0.085 * buildMul, 0);
    pouchShape.lineTo(0.11 * buildMul, 0.125);
    pouchShape.lineTo(-0.11 * buildMul, 0.125);
    pouchShape.closePath();
    const pouchGeo = new THREE.ExtrudeGeometry(pouchShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const pouch = new THREE.Mesh(pouchGeo, topMat);
    pouch.position.set(0, 0.045, 0.098);
    torso.add(pouch);

    // Draped back hood + collar fold
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      topMat
    );
    hood.scale.set(1.02, 0.7, 1.12);
    hood.position.set(0, 0.485, -0.075);
    hood.rotation.x = -0.68;
    torso.add(hood);

    // Drawstrings + metallic aglets
    for (const sx of [-1, 1]) {
      const cord = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.005, 0.12, 4, 6),
        soleMat
      );
      cord.position.set(sx * 0.036, 0.405, 0.118);
      cord.rotation.z = sx * -0.06;
      torso.add(cord);

      const aglet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.016, 6),
        silverMat
      );
      aglet.position.set(sx * 0.04, 0.34, 0.118);
      torso.add(aglet);
    }
  }

  // Optional Chain Necklace (follows chest curve)
  if (appearance.chainAccessory !== 'none') {
    const chainMat =
      appearance.chainAccessory === 'gold_chain' ? goldMat : silverMat;
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.011, 10, 24),
      chainMat
    );
    chain.rotation.x = Math.PI / 2 + 0.38;
    chain.position.set(0, 0.44, 0.046);
    torso.add(chain);

    const pendant = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.018, 0),
      chainMat
    );
    pendant.scale.set(0.85, 1.25, 0.45);
    pendant.position.set(0, 0.365, 0.126);
    torso.add(pendant);
  }

  // -------------------------------------------------------------------------
  // 3. Sculpted Neck, Lifelike Face (Eyes, Irises, Lids, Brows, Nose, Lips)
  // -------------------------------------------------------------------------
  const neckProfile = [
    new THREE.Vector2(0.076, -0.02),
    new THREE.Vector2(0.058, 0.03),
    new THREE.Vector2(0.052, 0.09),
    new THREE.Vector2(0.054, 0.13),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 16), skinMat);
  neck.position.set(0, 0.48, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.58, 0.01);
  torso.add(head);

  // Anatomical Lathe cranium + cheeks + tapered jaw (phiStart=-PI puts front +Z at u=0.5)
  const headProfile = [
    new THREE.Vector2(0.0, 0.006),
    new THREE.Vector2(0.046, 0.016),
    new THREE.Vector2(0.076, 0.042),
    new THREE.Vector2(0.094, 0.078),
    new THREE.Vector2(0.101, 0.116),
    new THREE.Vector2(0.099, 0.155),
    new THREE.Vector2(0.086, 0.188),
    new THREE.Vector2(0.056, 0.21),
    new THREE.Vector2(0.0, 0.218),
  ];
  const headGeo = new THREE.LatheGeometry(headProfile, 26, -Math.PI, Math.PI * 2);
  headGeo.scale(0.87, 1.0, 0.96);
  const cranium = new THREE.Mesh(headGeo, faceMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Subtle sculpted chin prominence (replaces old boxy jaw cube)
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), skinMat);
  chin.scale.set(1.12, 0.72, 0.95);
  chin.position.set(0, 0.03, 0.036);
  head.add(chin);

  // Sculpted nasal bridge + rounded nasal tip + nostril wings
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.009, 0.026, 6, 10),
    skinMat
  );
  noseBridge.position.set(0, 0.098, 0.092);
  noseBridge.rotation.x = -0.26;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 10), skinMat);
  noseTip.scale.set(1.05, 0.85, 1.0);
  noseTip.position.set(0, 0.078, 0.096);
  head.add(noseTip);

  for (const sx of [-1, 1]) {
    const ala = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 8, 8), skinMat);
    ala.position.set(sx * 0.01, 0.076, 0.091);
    head.add(ala);
  }

  // Lifelike Eyes (Sclera + Radial Iris/Pupil + Upper Eyelid + Expressive Brow)
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f3ee,
    roughness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.08,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getIrisTex(),
    roughness: 0.08,
    clearcoat: 0.95,
    clearcoatRoughness: 0.04,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).multiplyScalar(0.84),
    roughness: 0.55,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x111114,
    roughness: 0.75,
  });

  for (const sx of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(sx * 0.032, 0.114, 0.084);
    eyeGrp.rotation.y = sx * 0.14;

    // Eyeball sphere
    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 14, 12), scleraMat);
    eyeball.scale.set(1.0, 0.88, 0.85);
    eyeGrp.add(eyeball);

    // Textured Iris/Pupil dome on front of eye
    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(0.01, 18),
      irisMat
    );
    iris.position.set(0, 0, 0.0121);
    eyeGrp.add(iris);

    // Upper eyelid hood + subtle lash line
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
      lidMat
    );
    upperLid.rotation.x = -0.28;
    eyeGrp.add(upperLid);

    const lashRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.0138, 0.0016, 6, 12, Math.PI * 0.9),
      lashMat
    );
    lashRim.rotation.z = Math.PI * 0.05;
    lashRim.rotation.x = 0.25;
    lashRim.position.set(0, 0.002, 0.004);
    eyeGrp.add(lashRim);

    head.add(eyeGrp);

    // Sculpted eyebrow arch
    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0045, 0.024, 4, 8),
      hairMat
    );
    brow.rotation.z = Math.PI / 2 + sx * -0.14;
    brow.rotation.y = sx * -0.22;
    brow.position.set(sx * 0.033, 0.133, 0.09);
    head.add(brow);
  }

  // Sculpted Lips & Subtle Mouth Line
  const upperLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0045, 0.023, 5, 8),
    lipMat
  );
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(0.8, 1, 0.82);
  upperLip.position.set(0, 0.057, 0.08);
  head.add(upperLip);

  const lowerLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0048, 0.019, 5, 8),
    lipMat
  );
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(0.85, 1, 0.82);
  lowerLip.position.set(0, 0.05, 0.076);
  head.add(lowerLip);

  // Detailed Ears (outer helix rim + recessed inner concha)
  for (const sx of [-1, 1]) {
    const earOuter = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 10),
      skinMat
    );
    earOuter.scale.set(0.45, 1.08, 0.72);
    earOuter.position.set(sx * 0.084, 0.1, -0.006);
    earOuter.rotation.y = sx * 0.22;
    head.add(earOuter);

    const earInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 8, 8),
      lidMat
    );
    earInner.scale.set(0.4, 0.9, 0.65);
    earInner.position.set(sx * 0.086, 0.1, -0.005);
    head.add(earInner);
  }

  // -------------------------------------------------------------------------
  // 4. Sculpted Hairstyles & Hats
  // -------------------------------------------------------------------------
  const hs = appearance.hairStyle;
  if (hs === 'fade') {
    // Tapered close-cropped fade sides + textured multi-lobed top hair
    const sideFade = new THREE.Mesh(
      new THREE.SphereGeometry(0.104, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    sideFade.scale.set(0.87, 1.0, 0.95);
    sideFade.position.set(0, 0.122, -0.008);
    sideFade.rotation.x = -0.22;
    head.add(sideFade);

    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.028, 0.085 - Math.abs(i) * 0.01, 6, 10),
        hairMat
      );
      tuft.rotation.x = Math.PI / 2 - 0.1;
      tuft.position.set(i * 0.024, 0.198 - Math.abs(i) * 0.007, 0.006);
      tuft.castShadow = true;
      head.add(tuft);
    }
  } else if (hs === 'pompadour') {
    const pompBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    pompBase.scale.set(0.88, 1.02, 0.98);
    pompBase.position.set(0, 0.12, -0.01);
    pompBase.rotation.x = -0.26;
    head.add(pompBase);

    const wave = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.12, 8, 12),
      hairMat
    );
    wave.rotation.x = Math.PI / 2 - 0.18;
    wave.scale.set(1.1, 1.0, 0.95);
    wave.position.set(0, 0.205, 0.024);
    wave.castShadow = true;
    head.add(wave);
  } else if (hs === 'cornrows') {
    const scalpCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.101, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      lidMat
    );
    scalpCap.scale.set(0.87, 0.98, 0.95);
    scalpCap.position.set(0, 0.122, -0.008);
    scalpCap.rotation.x = -0.2;
    head.add(scalpCap);

    const rowGeo = new THREE.CapsuleGeometry(0.014, 0.15, 6, 10);
    for (const rx of [-0.054, -0.027, 0, 0.027, 0.054]) {
      const braid = new THREE.Mesh(rowGeo, hairMat);
      braid.rotation.x = Math.PI / 2 + 0.18;
      braid.position.set(rx, 0.19 - Math.abs(rx) * 0.35, -0.015);
      head.add(braid);
    }
  } else if (hs === 'quiff') {
    const baseHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    baseHair.scale.set(0.88, 1.0, 0.96);
    baseHair.position.set(0, 0.122, -0.008);
    baseHair.rotation.x = -0.22;
    head.add(baseHair);

    for (let s = 0; s < 5; s++) {
      const offset = s - 2;
      const tuft = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.058, 6, 10),
        hairMat
      );
      tuft.position.set(offset * 0.025, 0.212 - Math.abs(offset) * 0.008, 0.03 - Math.abs(offset) * 0.01);
      tuft.rotation.x = 0.52;
      tuft.rotation.z = offset * -0.14;
      head.add(tuft);
    }
  } else if (hs === 'beanie') {
    const beanieMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(appearance.topColor),
      map: cottonTex.map,
      bumpMap: cottonTex.bumpMap,
      bumpScale: 0.005,
      roughness: 0.92,
      sheen: 0.4,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      beanieMat
    );
    dome.scale.set(0.92, 1.18, 0.99);
    dome.position.set(0, 0.13, -0.008);
    dome.rotation.x = -0.22;
    head.add(dome);
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.021, 10, 24),
      beanieMat
    );
    cuff.rotation.x = Math.PI / 2 - 0.16;
    cuff.scale.set(0.92, 1.02, 1);
    cuff.position.set(0, 0.148, 0.0);
    head.add(cuff);
  } else if (hs === 'cap') {
    const capMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(appearance.topColor),
      map: cottonTex.map,
      bumpMap: cottonTex.bumpMap,
      bumpScale: 0.003,
      roughness: 0.78,
      sheen: 0.25,
    });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    crown.scale.set(0.92, 0.98, 1.02);
    crown.position.set(0, 0.136, 0);
    head.add(crown);

    const button = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 8, 8),
      capMat
    );
    button.position.set(0, 0.244, 0);
    head.add(button);

    // Curved beveled snapback visor (backwards-facing street style)
    const brimShape = new THREE.Shape();
    brimShape.absarc(0, 0, 0.125, -Math.PI * 0.36, Math.PI * 0.36, false);
    brimShape.absarc(0, 0, 0.065, Math.PI * 0.36, -Math.PI * 0.36, true);
    brimShape.closePath();
    const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    brimGeo.rotateX(Math.PI / 2);
    brimGeo.rotateY(Math.PI / 2);
    const brim = new THREE.Mesh(brimGeo, capMat);
    brim.rotation.x = 0.08;
    brim.position.set(0, 0.144, -0.055);
    head.add(brim);
  }

  // Sunglasses (crafted rims + tinted reflective lenses)
  if (appearance.sunglasses !== 'none') {
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: appearance.sunglasses === 'visor' ? 0x0ea5e9 : 0x09090b,
      roughness: 0.06,
      metalness: 0.75,
      clearcoat: 1.0,
      transparent: appearance.sunglasses === 'aviator',
      opacity: appearance.sunglasses === 'aviator' ? 0.86 : 0.96,
    });
    const frameMat = appearance.sunglasses === 'aviator' ? goldMat : trimMat;

    if (appearance.sunglasses === 'visor') {
      const visorMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.104, 0.104, 0.04, 18, 1, true, -0.76, 1.52),
        lensMat
      );
      visorMesh.position.set(0, 0.114, 0.004);
      head.add(visorMesh);
    } else {
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.006, 0.008),
        frameMat
      );
      bridge.position.set(0, 0.12, 0.105);
      head.add(bridge);

      for (const sx of [-1, 1]) {
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.032, 0.008),
          frameMat
        );
        frame.position.set(sx * 0.036, 0.114, 0.101);
        frame.rotation.y = sx * -0.16;
        head.add(frame);

        const lens = new THREE.Mesh(
          new THREE.BoxGeometry(
            appearance.sunglasses === 'aviator' ? 0.042 : 0.044,
            appearance.sunglasses === 'aviator' ? 0.032 : 0.026,
            0.01
          ),
          lensMat
        );
        lens.position.set(sx * 0.036, 0.114, 0.102);
        lens.rotation.y = sx * -0.16;
        head.add(lens);

        const temple = new THREE.Mesh(
          new THREE.BoxGeometry(0.006, 0.007, 0.1),
          frameMat
        );
        temple.position.set(sx * 0.084, 0.118, 0.052);
        head.add(temple);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5. Anatomical Arms, Short/Long Sleeves, Sculpted Hands & Detailed Watch
  // -------------------------------------------------------------------------
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.215 * buildMul, 0.43, 0);

    const isShortSleeve = appearance.topStyle === 'tshirt';
    const isSleeveless = appearance.topStyle === 'vest';

    // Deltoid shoulder cap + bicep anatomical Lathe profile
    const upperProfile = [
      new THREE.Vector2(0.038 * buildMul, -0.24),
      new THREE.Vector2(0.045 * buildMul, -0.16),
      new THREE.Vector2(0.05 * buildMul, -0.09),
      new THREE.Vector2(0.055 * buildMul, -0.02),
      new THREE.Vector2(0.048 * buildMul, 0.035),
      new THREE.Vector2(0.0, 0.045),
    ];
    const upperArmGeo = new THREE.LatheGeometry(upperProfile, 14);

    if (isShortSleeve) {
      // Sleeve from shoulder down to mid-bicep, bare skin elbow below
      const sleeveMesh = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.054 * buildMul, -0.12),
            new THREE.Vector2(0.054 * buildMul, -0.02),
            new THREE.Vector2(0.05 * buildMul, 0.036),
            new THREE.Vector2(0.0, 0.046),
          ],
          14
        ),
        undershirtMat
      );
      sleeveMesh.castShadow = true;
      shoulder.add(sleeveMesh);

      const bareUpper = new THREE.Mesh(upperArmGeo, skinMat);
      bareUpper.castShadow = true;
      shoulder.add(bareUpper);
    } else {
      const upperArm = new THREE.Mesh(
        upperArmGeo,
        isSleeveless ? skinMat : topMat
      );
      upperArm.castShadow = true;
      shoulder.add(upperArm);
    }

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.25, 0);
    shoulder.add(forearmPivot);

    const lowerMat = isShortSleeve || isSleeveless ? skinMat : topMat;

    // Anatomical forearm tapering from elbow muscle swell to wrist
    const forearmProfile = [
      new THREE.Vector2(0.028 * buildMul, -0.215),
      new THREE.Vector2(0.034 * buildMul, -0.15),
      new THREE.Vector2(0.043 * buildMul, -0.075),
      new THREE.Vector2(0.041 * buildMul, -0.015),
      new THREE.Vector2(0.034 * buildMul, 0.02),
      new THREE.Vector2(0.0, 0.025),
    ];
    const forearm = new THREE.Mesh(
      new THREE.LatheGeometry(forearmProfile, 14),
      lowerMat
    );
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    // Ribbed sleeve cuff on long-sleeve jackets/hoodies
    if (!isShortSleeve && !isSleeveless) {
      const wristCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.031 * buildMul, 0.008, 8, 14),
        appearance.topStyle === 'bomber' ? trimMat : topMat
      );
      wristCuff.rotation.x = Math.PI / 2;
      wristCuff.position.y = -0.2;
      forearmPivot.add(wristCuff);
    }

    // Sculpted Hand (Palm + Knuckle Ridge + Curled Fingers + Angled Thumb)
    const handGrp = new THREE.Group();
    handGrp.position.set(0, -0.228, 0.004);

    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.048, 0.042),
      skinMat
    );
    palm.castShadow = true;
    handGrp.add(palm);

    const fingers = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.014, 0.026, 4, 8),
      skinMat
    );
    fingers.rotation.x = Math.PI / 2;
    fingers.scale.set(1.05, 1.0, 0.72);
    fingers.position.set(0, -0.032, 0.005);
    handGrp.add(fingers);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0085, 0.022, 4, 8),
      skinMat
    );
    thumb.position.set(-side * 0.016, -0.01, 0.022);
    thumb.rotation.x = 0.52;
    thumb.rotation.z = side * 0.25;
    handGrp.add(thumb);

    forearmPivot.add(handGrp);

    // Watch on left wrist (side === -1)
    if (side === -1 && appearance.watchStyle !== 'none') {
      const watchMetal =
        appearance.watchStyle === 'gold'
          ? goldMat
          : appearance.watchStyle === 'steel'
          ? silverMat
          : trimMat;
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035 * buildMul, 0.035 * buildMul, 0.022, 14),
        watchMetal
      );
      watchBand.position.set(0, -0.19, 0);
      forearmPivot.add(watchBand);

      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.021, 0.012, 14),
        watchMetal
      );
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(-0.032 * buildMul, -0.19, 0.006);
      forearmPivot.add(bezel);

      const dialFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.014, 14),
        appearance.watchStyle === 'chrono'
          ? new THREE.MeshStandardMaterial({
              color: 0x0f172a,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.45,
            })
          : new THREE.MeshPhysicalMaterial({
              color: 0x0f172a,
              roughness: 0.1,
              clearcoat: 1.0,
            })
      );
      dialFace.rotation.z = Math.PI / 2;
      dialFace.position.set(-0.033 * buildMul, -0.19, 0.006);
      forearmPivot.add(dialFace);
    }

    torso.add(shoulder);
    return { shoulder, forearmPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // -------------------------------------------------------------------------
  // 6. Anatomical Legs, Rolled Denim Hem & Contoured Laced Footwear
  // -------------------------------------------------------------------------
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095 * buildMul, 0, 0);

    // Thigh profile (hip joint -> quad muscle -> tapered knee)
    const thighProfile = [
      new THREE.Vector2(0.052 * buildMul, -0.41),
      new THREE.Vector2(0.061 * buildMul, -0.3),
      new THREE.Vector2(0.074 * buildMul, -0.16),
      new THREE.Vector2(0.076 * buildMul, -0.04),
      new THREE.Vector2(0.062 * buildMul, 0.02),
      new THREE.Vector2(0.0, 0.03),
    ];
    const thigh = new THREE.Mesh(
      new THREE.LatheGeometry(thighProfile, 16),
      pantsMat
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const calfPivot = new THREE.Group();
    calfPivot.position.set(0, -0.41, 0);
    hip.add(calfPivot);

    // Calf profile (knee -> gastrocnemius swell -> tapered ankle cuff)
    const calfProfile = [
      new THREE.Vector2(0.044 * buildMul, -0.39),
      new THREE.Vector2(0.048 * buildMul, -0.28),
      new THREE.Vector2(0.058 * buildMul, -0.16),
      new THREE.Vector2(0.053 * buildMul, -0.04),
      new THREE.Vector2(0.047 * buildMul, 0.01),
      new THREE.Vector2(0.0, 0.02),
    ];
    const calf = new THREE.Mesh(
      new THREE.LatheGeometry(calfProfile, 16),
      pantsMat
    );
    calf.castShadow = true;
    calfPivot.add(calf);

    // Denim trouser hem ring right above shoe collar
    const pantCuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.046 * buildMul, 0.009, 8, 16),
      pantsMat
    );
    pantCuff.rotation.x = Math.PI / 2;
    pantCuff.position.y = -0.382;
    calfPivot.add(pantCuff);

    // Contoured ExtrudeGeometry Sneaker / High-Top / Boot Upper
    const shoeGrp = new THREE.Group();
    const isBoot = appearance.shoeStyle === 'boots';
    const isHighTop = appearance.shoeStyle === 'high_tops';
    const collarH = isBoot ? 0.115 : isHighTop ? 0.092 : 0.062;

    const upperShape = new THREE.Shape();
    upperShape.moveTo(-0.068, 0.0);
    upperShape.lineTo(0.145, 0.0);
    upperShape.quadraticCurveTo(0.168, 0.024, 0.132, 0.044); // curved toe cap
    upperShape.lineTo(0.045, 0.062); // instep lace slope
    upperShape.lineTo(0.025, collarH); // tongue peak
    upperShape.lineTo(-0.055, collarH * 0.92); // ankle collar
    upperShape.quadraticCurveTo(-0.075, collarH * 0.45, -0.068, 0.0);
    upperShape.closePath();

    const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
      depth: 0.082,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    // Center width along X, align Z forward (+Z)
    upperGeo.center();
    upperGeo.rotateY(-Math.PI / 2);

    const upperMesh = new THREE.Mesh(upperGeo, shoeMat);
    upperMesh.position.set(0, -0.462 + collarH * 0.48, 0.042);
    upperMesh.castShadow = true;
    shoeGrp.add(upperMesh);

    // Textured midsole + rubber outsole
    const soleShape = new THREE.Shape();
    soleShape.moveTo(-0.072, 0.0);
    soleShape.lineTo(0.155, 0.0);
    soleShape.quadraticCurveTo(0.168, 0.015, 0.15, 0.024);
    soleShape.lineTo(-0.07, 0.024);
    soleShape.closePath();

    const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.092,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    soleGeo.center();
    soleGeo.rotateY(-Math.PI / 2);
    const soleMesh = new THREE.Mesh(soleGeo, soleMat);
    soleMesh.position.set(0, -0.476, 0.042);
    shoeGrp.add(soleMesh);

    // Lace bars across instep
    for (let l = 0; l < 3; l++) {
      const lace = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.004, 0.042, 4, 6),
        soleMat
      );
      lace.rotation.z = Math.PI / 2;
      lace.position.set(0, -0.415 + l * 0.014, 0.082 - l * 0.016);
      shoeGrp.add(lace);
    }

    calfPivot.add(shoeGrp);

    pelvis.add(hip);
    return { hip, calfPivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // -------------------------------------------------------------------------
  // 7. Attached 3D Weapons on Right Hand (toggled by setEquippedWeaponMesh)
  // -------------------------------------------------------------------------
  const gunSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.72,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
  });

  const weaponMeshes: Partial<Record<WeaponId, THREE.Group>> = {};

  // 1. Bamboo Police Lathi
  const lathiGrp = new THREE.Group();
  const lathiShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.78, 8),
    woodMat
  );
  lathiShaft.rotation.x = Math.PI / 2;
  lathiShaft.position.set(0, -0.24, 0.32);
  const lathiGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8),
    gripMat
  );
  lathiGrip.rotation.x = Math.PI / 2;
  lathiGrip.position.set(0, -0.24, 0.02);
  lathiGrp.add(lathiShaft, lathiGrip);
  lathiGrp.visible = false;
  rightArm.forearmPivot.add(lathiGrp);
  weaponMeshes.lathi = lathiGrp;

  // 2. 9mm Street Pistol
  const pistolGrp = new THREE.Group();
  const pistolSlide = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.044, 0.2),
    gunSteelMat
  );
  pistolSlide.position.set(0, -0.21, 0.09);
  const pistolGrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.095, 0.042),
    gripMat
  );
  pistolGrip.position.set(0, -0.26, 0.02);
  pistolGrip.rotation.x = 0.18;
  pistolGrp.add(pistolSlide, pistolGrip);
  pistolGrp.visible = false;
  rightArm.forearmPivot.add(pistolGrp);
  weaponMeshes.pistol = pistolGrp;

  // 3. Compact Micro SMG
  const smgGrp = new THREE.Group();
  const smgBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.06, 0.28),
    gunSteelMat
  );
  smgBody.position.set(0, -0.21, 0.12);
  const smgMag = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.13, 0.035),
    gripMat
  );
  smgMag.position.set(0, -0.29, 0.14);
  const smgBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.12, 8),
    gunSteelMat
  );
  smgBarrel.rotation.x = Math.PI / 2;
  smgBarrel.position.set(0, -0.21, 0.29);
  smgGrp.add(smgBody, smgMag, smgBarrel);
  smgGrp.visible = false;
  rightArm.forearmPivot.add(smgGrp);
  weaponMeshes.smg = smgGrp;

  // 4. Pump Shotgun
  const sgGrp = new THREE.Group();
  const sgReceiver = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.062, 0.24),
    gunSteelMat
  );
  sgReceiver.position.set(0, -0.21, 0.08);
  const sgBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8),
    gunSteelMat
  );
  sgBarrel.rotation.x = Math.PI / 2;
  sgBarrel.position.set(0, -0.2, 0.36);
  const sgPump = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.04, 0.18),
    woodMat
  );
  sgPump.position.set(0, -0.23, 0.3);
  const sgStock = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.075, 0.2),
    woodMat
  );
  sgStock.position.set(0, -0.23, -0.1);
  sgGrp.add(sgReceiver, sgBarrel, sgPump, sgStock);
  sgGrp.visible = false;
  rightArm.forearmPivot.add(sgGrp);
  weaponMeshes.shotgun = sgGrp;

  // 5. Tactical Assault Rifle
  const rifleGrp = new THREE.Group();
  const rifleBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.065, 0.36),
    gunSteelMat
  );
  rifleBody.position.set(0, -0.21, 0.14);
  const rifleBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.32, 8),
    gunSteelMat
  );
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(0, -0.205, 0.46);
  const rifleMag = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.15, 0.042),
    gripMat
  );
  rifleMag.position.set(0, -0.3, 0.19);
  rifleMag.rotation.x = 0.16;
  const rifleStock = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.085, 0.2),
    gripMat
  );
  rifleStock.position.set(0, -0.22, -0.12);
  rifleGrp.add(rifleBody, rifleBarrel, rifleMag, rifleStock);
  rifleGrp.visible = false;
  rightArm.forearmPivot.add(rifleGrp);
  weaponMeshes.rifle = rifleGrp;

  return {
    root,
    pelvis,
    torso,
    head,
    armL: leftArm.shoulder,
    armR: rightArm.shoulder,
    forearmL: leftArm.forearmPivot,
    forearmR: rightArm.forearmPivot,
    legL: leftLeg.hip,
    legR: rightLeg.hip,
    calfL: leftLeg.calfPivot,
    calfR: rightLeg.calfPivot,
    weaponMeshes,
  };
}

export function setEquippedWeaponMesh(
  rig: ProtagonistRig,
  weaponId: WeaponId
): void {
  (Object.keys(rig.weaponMeshes) as WeaponId[]).forEach((key) => {
    const m = rig.weaponMeshes[key];
    if (m) m.visible = key === weaponId;
  });
}

/**
 * Smoothly blends all articulated body joints for idle, walking, sprinting,
 * jumping, motorcycle riding, car driving, and interaction poses.
 */
export function updateProtagonistAnimation(
  rig: ProtagonistRig,
  state: ProtagonistAnimState,
  dt: number,
  elapsed: number,
  interactTimer = 0,
  actionProgress = 0.5
): void {
  let pelvisY = 0.9;
  let pelvisTiltX = 0;
  let pelvisYawY = 0;
  let torsoX = 0;
  let torsoY = 0;
  let headX = 0;
  let headY = 0;

  let armLX = 0;
  let armLZ = -0.12;
  let forearmLX = -0.12;

  let armRX = 0;
  let armRZ = 0.12;
  let forearmRX = -0.12;

  let legLX = 0;
  let legLZ = 0;
  let calfLX = 0;

  let legRX = 0;
  let legRZ = 0;
  let calfRX = 0;

  const p = Math.max(0, Math.min(1, actionProgress));

  if (state === 'IDLE') {
    const breathe = Math.sin(elapsed * 2.1);
    pelvisY = 0.9 + breathe * 0.008;
    torsoX = 0.02 + breathe * 0.015;
    armLX = 0.04;
    armRX = 0.04;
    forearmLX = -0.18;
    forearmRX = -0.18;
    headY = Math.sin(elapsed * 0.7) * 0.08;
  } else if (state === 'WALK') {
    const w = elapsed * 7.2;
    const swing = Math.sin(w) * 0.56;
    pelvisY = 0.9 + Math.abs(Math.sin(w)) * 0.032;
    torsoX = 0.07;
    torsoY = swing * 0.1;
    legLX = swing;
    legRX = -swing;
    calfLX = Math.max(0, -Math.cos(w) * 0.55);
    calfRX = Math.max(0, Math.cos(w) * 0.55);
    armLX = -swing * 0.68;
    armRX = swing * 0.68;
    forearmLX = -0.25 - Math.max(0, swing) * 0.35;
    forearmRX = -0.25 - Math.max(0, -swing) * 0.35;
  } else if (state === 'RUN') {
    const r = elapsed * 12.2;
    const swing = Math.sin(r) * 0.92;
    pelvisY = 0.87 + Math.abs(Math.sin(r)) * 0.065;
    torsoX = 0.28;
    torsoY = swing * 0.16;
    headX = -0.16;
    legLX = swing;
    legRX = -swing;
    calfLX = 0.25 + Math.max(0, -Math.cos(r) * 0.95);
    calfRX = 0.25 + Math.max(0, Math.cos(r) * 0.95);
    armLX = -swing * 0.95;
    armRX = swing * 0.95;
    forearmLX = -1.25;
    forearmRX = -1.25;
  } else if (state === 'JUMP') {
    pelvisY = 0.92;
    torsoX = 0.14;
    legLX = -0.58;
    legRX = -0.32;
    calfLX = 0.95;
    calfRX = 0.65;
    armLX = -0.78;
    armRX = -0.62;
    armLZ = -0.35;
    armRZ = 0.35;
    forearmLX = -0.45;
    forearmRX = -0.45;
  } else if (state === 'DRIVE_BIKE') {
    pelvisY = 0.56;
    pelvisTiltX = 0.08;
    torsoX = 0.26;
    headX = -0.18;
    legLX = -1.06;
    legRX = -1.06;
    legLZ = -0.24;
    legRZ = 0.24;
    calfLX = 1.18;
    calfRX = 1.18;
    armLX = -1.06;
    armRX = -1.06;
    armLZ = -0.16;
    armRZ = 0.16;
    forearmLX = -0.34;
    forearmRX = -0.34;
  } else if (state === 'DRIVE_CAR') {
    pelvisY = 0.42;
    pelvisTiltX = -0.08;
    torsoX = -0.08;
    headX = 0.04;
    legLX = -1.42;
    legRX = -1.42;
    legLZ = -0.1;
    legRZ = 0.1;
    calfLX = 1.28;
    calfRX = 1.28;
    armLX = -1.04;
    armRX = -1.04;
    armLZ = 0.06;
    armRZ = -0.06;
    forearmLX = -0.55;
    forearmRX = -0.55;
  } else if (state === 'PUNCH_L') {
    pelvisY = 0.85;
    if (p < 0.24) {
      // Wind-up coil left shoulder back
      pelvisYawY = -0.18;
      torsoY = -0.36;
      torsoX = 0.12;
      armLX = -0.45;
      armLZ = -0.25;
      forearmLX = -1.75;
      armRX = -0.95;
      forearmRX = -1.55;
      legLX = -0.25;
      legRX = 0.25;
      calfLX = 0.35;
      calfRX = 0.25;
    } else if (p < 0.72) {
      // Explosive snap jab/cross with full hip & torso twist
      pelvisYawY = 0.28;
      torsoY = 0.62;
      torsoX = 0.28;
      headX = -0.16;
      headY = -0.35;
      armLX = -1.68;
      armLZ = 0.22;
      forearmLX = -0.06;
      armRX = -0.95;
      armRZ = 0.18;
      forearmRX = -1.65;
      legLX = -0.42;
      legRX = 0.42;
      calfLX = 0.45;
      calfRX = 0.22;
    } else {
      // Boxing guard recovery
      pelvisYawY = 0.1;
      torsoY = 0.18;
      torsoX = 0.16;
      armLX = -1.05;
      armLZ = -0.12;
      forearmLX = -1.45;
      armRX = -0.95;
      forearmRX = -1.55;
      legLX = -0.25;
      legRX = 0.28;
      calfLX = 0.3;
      calfRX = 0.25;
    }
  } else if (state === 'PUNCH_R') {
    pelvisY = 0.85;
    if (p < 0.24) {
      // Wind-up coil right shoulder back
      pelvisYawY = 0.18;
      torsoY = 0.38;
      torsoX = 0.12;
      armRX = -0.42;
      armRZ = 0.28;
      forearmRX = -1.75;
      armLX = -0.98;
      forearmLX = -1.55;
      legLX = 0.28;
      legRX = -0.24;
      calfLX = 0.25;
      calfRX = 0.35;
    } else if (p < 0.72) {
      // Heavy right hook/cross snap
      pelvisYawY = -0.3;
      torsoY = -0.66;
      torsoX = 0.28;
      headX = -0.16;
      headY = 0.38;
      armRX = -1.72;
      armRZ = -0.24;
      forearmRX = -0.05;
      armLX = -0.95;
      armLZ = -0.18;
      forearmLX = -1.65;
      legLX = 0.44;
      legRX = -0.4;
      calfLX = 0.22;
      calfRX = 0.45;
    } else {
      pelvisYawY = -0.1;
      torsoY = -0.18;
      torsoX = 0.16;
      armRX = -1.05;
      armRZ = 0.12;
      forearmRX = -1.45;
      armLX = -0.95;
      forearmLX = -1.55;
      legLX = 0.28;
      legRX = -0.25;
      calfLX = 0.25;
      calfRX = 0.3;
    }
  } else if (state === 'KICK') {
    pelvisY = 0.88;
    if (p < 0.24) {
      // Chamber knee high before kick snap
      pelvisYawY = 0.22;
      torsoY = 0.24;
      torsoX = -0.08;
      legRX = -1.05;
      calfRX = 1.52;
      legLX = 0.12;
      calfLX = 0.22;
      armLX = -0.95;
      armRX = -0.65;
      forearmLX = -1.35;
      forearmRX = -1.25;
    } else if (p < 0.72) {
      // Full-extension snap kick + lean back counter-balance
      pelvisYawY = -0.36;
      torsoY = -0.44;
      torsoX = -0.28;
      headX = 0.18;
      headY = 0.32;
      legRX = -1.68;
      legRZ = 0.14;
      calfRX = 0.06;
      legLX = 0.22;
      calfLX = 0.18;
      armLX = -0.82;
      armLZ = -0.42;
      armRX = 0.58;
      armRZ = 0.42;
      forearmLX = -0.9;
      forearmRX = -0.9;
    } else {
      pelvisYawY = -0.12;
      torsoY = -0.15;
      legRX = -0.75;
      calfRX = 0.95;
      legLX = 0.14;
      calfLX = 0.2;
      armLX = -0.85;
      armRX = -0.75;
      forearmLX = -1.2;
      forearmRX = -1.2;
    }
  } else if (state === 'MELEE_BAT') {
    pelvisY = 0.86;
    if (p < 0.25) {
      // Overhead / side lathi wind-up
      pelvisYawY = 0.26;
      torsoY = 0.56;
      torsoX = 0.08;
      armRX = -2.35;
      armRZ = 0.55;
      forearmRX = -0.65;
      armLX = -0.85;
      forearmLX = -1.35;
      legLX = 0.26;
      legRX = -0.26;
    } else if (p < 0.72) {
      // Hard diagonal slash across torso
      pelvisYawY = -0.38;
      torsoY = -0.74;
      torsoX = 0.3;
      headY = 0.36;
      armRX = -1.32;
      armRZ = -0.68;
      forearmRX = -0.12;
      armLX = -0.68;
      armLZ = -0.34;
      forearmLX = -1.15;
      legLX = 0.42;
      legRX = -0.38;
      calfLX = 0.24;
      calfRX = 0.42;
    } else {
      pelvisYawY = -0.12;
      torsoY = -0.22;
      torsoX = 0.15;
      armRX = -1.15;
      armRZ = 0.18;
      forearmRX = -0.85;
      armLX = -0.85;
      forearmLX = -1.25;
      legLX = 0.22;
      legRX = -0.22;
    }
  } else if (state === 'AIM_PISTOL') {
    pelvisY = 0.88;
    torsoX = 0.08;
    armRX = -1.48;
    armRZ = 0.05;
    forearmRX = -0.05;
    armLX = -1.25;
    armLZ = -0.24;
    forearmLX = -0.42;
  } else if (state === 'AIM_RIFLE') {
    pelvisY = 0.87;
    torsoX = 0.12;
    armRX = -1.38;
    armRZ = 0.08;
    forearmRX = -0.12;
    armLX = -1.32;
    armLZ = -0.35;
    forearmLX = -0.24;
  } else if (state === 'SHOOT') {
    pelvisY = 0.88;
    torsoX = 0.02;
    headX = -0.05;
    armRX = -1.62;
    armRZ = 0.06;
    forearmRX = -0.04;
    armLX = -1.28;
    armLZ = -0.26;
    forearmLX = -0.34;
  } else if (state === 'RELOAD') {
    pelvisY = 0.88;
    torsoX = 0.16;
    headX = 0.24;
    armRX = -0.92;
    armRZ = 0.28;
    forearmRX = -0.78;
    armLX = -0.95;
    armLZ = -0.34;
    forearmLX = -0.82;
  } else if (state === 'HIT') {
    pelvisY = 0.85;
    torsoX = -0.34;
    torsoY = -0.26;
    headX = -0.32;
    armLX = -0.65;
    armRX = -0.65;
    armLZ = -0.52;
    armRZ = 0.52;
    forearmLX = -0.65;
    forearmRX = -0.65;
    legLX = 0.24;
    legRX = -0.2;
    calfLX = 0.28;
    calfRX = 0.28;
  } else if (state === 'KO') {
    pelvisY = 0.14;
    pelvisTiltX = -Math.PI * 0.48;
    torsoX = 0.05;
    armLX = -0.4;
    armRX = -0.3;
    armLZ = -0.55;
    armRZ = 0.65;
    legLX = 0.12;
    legRX = -0.08;
  }

  if (state === 'INTERACT' || interactTimer > 0) {
    armRX = -1.28;
    armRZ = 0.08;
    forearmRX = -0.32;
    torsoX = Math.max(torsoX, 0.16);
  }

  const dampRate =
    state === 'PUNCH_L' ||
    state === 'PUNCH_R' ||
    state === 'KICK' ||
    state === 'MELEE_BAT' ||
    state === 'SHOOT' ||
    state === 'HIT'
      ? 34
      : 14;
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, pelvisY, dampRate, dt);
  rig.pelvis.rotation.x = THREE.MathUtils.damp(rig.pelvis.rotation.x, pelvisTiltX, dampRate, dt);
  rig.pelvis.rotation.y = THREE.MathUtils.damp(rig.pelvis.rotation.y, pelvisYawY, dampRate, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoX, dampRate, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoY, dampRate, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headX, dampRate, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headY, dampRate, dt);

  rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, armLX, dampRate, dt);
  rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, armLZ, dampRate, dt);
  rig.forearmL.rotation.x = THREE.MathUtils.damp(rig.forearmL.rotation.x, forearmLX, dampRate, dt);

  rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, armRX, dampRate, dt);
  rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, armRZ, dampRate, dt);
  rig.forearmR.rotation.x = THREE.MathUtils.damp(rig.forearmR.rotation.x, forearmRX, dampRate, dt);

  rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, legLX, dampRate, dt);
  rig.legL.rotation.z = THREE.MathUtils.damp(rig.legL.rotation.z, legLZ, dampRate, dt);
  rig.calfL.rotation.x = THREE.MathUtils.damp(rig.calfL.rotation.x, calfLX, dampRate, dt);

  rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, legRX, dampRate, dt);
  rig.legR.rotation.z = THREE.MathUtils.damp(rig.legR.rotation.z, legRZ, dampRate, dt);
  rig.calfR.rotation.x = THREE.MathUtils.damp(rig.calfR.rotation.x, calfRX, dampRate, dt);
}
