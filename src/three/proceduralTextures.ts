import * as THREE from 'three';

const _texCache = new Map<string, THREE.CanvasTexture>();

function markShared(tex: THREE.CanvasTexture, key?: string): THREE.CanvasTexture {
  tex.userData.shared = true;
  if (key) _texCache.set(key, tex);
  return tex;
}

export function createAsphaltTexture(
  maxAnisotropy: number,
  isCrosswalk = false
): THREE.CanvasTexture {
  const cacheKey = `asphalt_${isCrosswalk ? 'cw' : 'road'}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  // Base weathered dark tarmac
  ctx.fillStyle = '#262B35';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker tire-track wear bands along left/right lanes
  const gradL = ctx.createLinearGradient(70, 0, 190, 0);
  gradL.addColorStop(0, 'rgba(15, 20, 28, 0)');
  gradL.addColorStop(0.5, 'rgba(12, 16, 24, 0.32)');
  gradL.addColorStop(1, 'rgba(15, 20, 28, 0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(70, 0, 120, 512);

  const gradR = ctx.createLinearGradient(322, 0, 442, 0);
  gradR.addColorStop(0, 'rgba(15, 20, 28, 0)');
  gradR.addColorStop(0.5, 'rgba(12, 16, 24, 0.32)');
  gradR.addColorStop(1, 'rgba(15, 20, 28, 0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(322, 0, 120, 512);

  // Fine mineral aggregate speckle
  for (let i = 0; i < 1200; i++) {
    const x = (i * 131 + (i % 17) * 29) % 512;
    const y = (i * 257 + (i % 13) * 43) % 512;
    const v = 30 + (i % 34);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tar crack lines for weathered realism
  ctx.strokeStyle = 'rgba(12, 15, 22, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 20);
  ctx.lineTo(118, 95);
  ctx.lineTo(108, 165);
  ctx.moveTo(390, 260);
  ctx.lineTo(415, 340);
  ctx.lineTo(400, 430);
  ctx.stroke();

  if (isCrosswalk) {
    // Weathered zebra crossing stripes + subtle stop line
    ctx.fillStyle = '#E2E8F0';
    for (let x = 28; x < 486; x += 68) {
      ctx.fillRect(x, 40, 38, 432);
    }
    ctx.fillStyle = 'rgba(38, 43, 53, 0.25)';
    for (let y = 60; y < 480; y += 90) {
      ctx.fillRect(20, y, 472, 6);
    }
  } else {
    // Crisp shoulder white lines
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(16, 0, 8, 512);
    ctx.fillRect(488, 0, 8, 512);

    // Center Indian highway amber double-dashed divider
    ctx.fillStyle = '#F59E0B';
    for (let y = 22; y < 512; y += 128) {
      ctx.fillRect(247, y, 7, 74);
      ctx.fillRect(258, y, 7, 74);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createAsphaltRoughnessMap(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `asphalt_rough_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = '#D4D4D4';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#9E9E9E';
  ctx.fillRect(48, 0, 44, 256);
  ctx.fillRect(164, 0, 44, 256);

  for (let i = 0; i < 600; i++) {
    const x = (i * 97) % 256;
    const y = (i * 193) % 256;
    const v = 140 + (i % 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createSidewalkTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `sidewalk_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(0, 0, 512, 512);

  const tileW = 64;
  const tileH = 32;
  for (let row = 0; row < 512 / tileH; row++) {
    const offset = (row % 2) * (tileW / 2);
    for (let col = -1; col < 512 / tileW + 1; col++) {
      const tx = col * tileW + offset;
      const ty = row * tileH;
      const tint = (row * 5 + col * 3) % 4;
      ctx.fillStyle =
        tint === 0
          ? '#9BA6B5'
          : tint === 1
          ? '#A89F96'
          : tint === 2
          ? '#8E99A8'
          : '#A1ACB9';
      ctx.fillRect(tx + 2, ty + 2, tileW - 4, tileH - 4);
    }
  }

  for (let i = 0; i < 450; i++) {
    const x = (i * 89) % 512;
    const y = (i * 173) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createCurbHazardTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `curb_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  for (let x = 0; x < 256; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#FACC15' : '#1E293B';
    ctx.fillRect(x, 0, 64, 64);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(15,23,42,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createBuildingFacadeTexture(
  wallColor: string,
  windowLitColor: string,
  isGlassOffice: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `facade_${wallColor}_${windowLitColor}_${isGlassOffice}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 24; i++) {
    const x = (i * 37) % 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(15,23,42,0.035)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, 0, 14, 1024);
  }

  for (let y = 128; y < 1024; y += 128) {
    ctx.fillStyle = isGlassOffice ? '#0F172A' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, y - 10, 512, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, y - 12, 512, 2);
  }

  const cols = isGlassOffice ? 5 : 4;
  const rows = 7;
  const padX = isGlassOffice ? 20 : 32;
  const gapX = (512 - padX * 2) / cols;

  for (let r = 0; r < rows; r++) {
    const wy = 34 + r * 128;
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * gapX + 8;
      const ww = gapX - 16;
      const wh = isGlassOffice ? 92 : 68;

      ctx.fillStyle = 'rgba(15,23,42,0.32)';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      const isLit = (r * 7 + c * 11) % 3 !== 0;
      const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (isGlassOffice) {
        glassGrad.addColorStop(0, isLit ? '#7DD3FC' : '#0F172A');
        glassGrad.addColorStop(0.5, isLit ? '#38BDF8' : '#1E293B');
        glassGrad.addColorStop(1, isLit ? '#0284C7' : '#090E1A');
      } else {
        glassGrad.addColorStop(0, isLit ? windowLitColor : '#334155');
        glassGrad.addColorStop(1, isLit ? '#F59E0B' : '#0F172A');
      }
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx, wy, ww, wh);

      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.55, wy);
      ctx.lineTo(wx, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isGlassOffice ? '#94A3B8' : '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.stroke();

      if (!isGlassOffice) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(wx - 5, wy - 8, ww + 10, 6);
        if ((r + c * 2) % 4 === 0) {
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(wx + ww - 26, wy + wh + 6, 24, 15);
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.arc(wx + ww - 17, wy + wh + 13.5, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 904, 512, 120);
  if (isGlassOffice) {
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(36, 922, 440, 94);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(244, 922, 24, 94);
  } else {
    for (let s = 0; s < 3; s++) {
      const sx = 24 + s * 162;
      ctx.fillStyle = s === 1 ? '#FDE68A' : '#64748B';
      ctx.fillRect(sx, 924, 138, 92);
      if (s !== 1) {
        ctx.fillStyle = 'rgba(15,23,42,0.35)';
        for (let ry = 930; ry < 1012; ry += 10) {
          ctx.fillRect(sx, ry, 138, 3);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createBoxLogoTexture(
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `box_${accentHex}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 650; i++) {
    const x = (i * 113) % 512;
    const y = (i * 229) % 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillRect(0, 444, 512, 68);

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 88, 512, 10);
  ctx.strokeStyle = '#090D16';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 492);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.setLineDash([10, 7]);
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 106, 468, 326);
  ctx.setLineDash([]);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(74, 0, 24, 152);
  ctx.fillRect(414, 0, 24, 152);
  ctx.fillStyle = '#475569';
  ctx.fillRect(70, 96, 32, 24);
  ctx.fillRect(410, 96, 32, 24);

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(256, 134);
  ctx.lineTo(372, 174);
  ctx.lineTo(346, 344);
  ctx.lineTo(256, 404);
  ctx.lineTo(166, 344);
  ctx.lineTo(140, 174);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(256, 232, 34, 0, Math.PI);
  ctx.fill();
  ctx.fillRect(222, 214, 68, 12);
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(238, 198);
  ctx.quadraticCurveTo(230, 180, 242, 168);
  ctx.moveTo(256, 196);
  ctx.quadraticCurveTo(248, 176, 260, 164);
  ctx.moveTo(274, 198);
  ctx.quadraticCurveTo(266, 180, 278, 168);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STREET', 256, 304);
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('RUNNER', 256, 340);

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(156, 36, 200, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createShopSignTexture(
  title: string,
  bgHex: string,
  textHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `shop_${title}_${bgHex}_${textHex}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#1E293B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = textHex;
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createNumberPlateTexture(
  plateText: string,
  isCommercial: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `plate_${plateText}_${isCommercial}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = isCommercial ? '#FACC15' : '#F8FAFC';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, 22, 64);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 138, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createGraffitiWallTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `graffiti_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = '#3F3A36';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 32; row++) {
    const y = row * 16;
    const offset = (row % 2) * 18;
    for (let x = -18; x < 512; x += 36) {
      const shade = 48 + ((row * 7 + x) % 24);
      ctx.fillStyle = `rgb(${shade + 10}, ${shade}, ${shade - 4})`;
      ctx.fillRect(x + offset + 1, y + 1, 34, 14);
    }
  }

  const sprayTags = [
    { x: 110, y: 310, r: 65, col: 'rgba(239, 68, 68, 0.72)' },
    { x: 260, y: 270, r: 80, col: 'rgba(245, 158, 11, 0.72)' },
    { x: 390, y: 330, r: 58, col: 'rgba(168, 85, 247, 0.72)' },
    { x: 190, y: 375, r: 50, col: 'rgba(34, 211, 238, 0.68)' },
  ];
  for (const tag of sprayTags) {
    const g = ctx.createRadialGradient(tag.x, tag.y, 4, tag.x, tag.y, tag.r);
    g.addColorStop(0, tag.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tag.x, tag.y, tag.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(256, 315);
  ctx.rotate(-0.08);
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeText('REDLINE', 0, 0);
  ctx.fillText('REDLINE', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createContainerTexture(
  baseHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `cont_${baseHex}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createNeonSignTexture(
  title: string,
  subtitle: string,
  glowHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `neon_${title}_${subtitle}_${glowHex}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = glowHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 256, 72);

  ctx.fillStyle = glowHex;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 256, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

export function createEmissiveWindowTexture(
  isGlassOffice: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cacheKey = `emissive_win_${isGlassOffice}_${maxAnisotropy}`;
  const cached = _texCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 512, 1024);

  const cols = isGlassOffice ? 5 : 4;
  const rows = 7;
  const padX = isGlassOffice ? 20 : 32;
  const gapX = (512 - padX * 2) / cols;

  for (let r = 0; r < rows; r++) {
    const wy = 34 + r * 128;
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * gapX + 8;
      const ww = gapX - 16;
      const wh = isGlassOffice ? 92 : 68;
      const isLit = (r * 7 + c * 11) % 3 !== 0;
      if (!isLit) continue;
      ctx.fillStyle = isGlassOffice
        ? (r + c) % 2 === 0
          ? '#7DD3FC'
          : '#BAE6FD'
        : (r + c) % 2 === 0
        ? '#FDE68A'
        : '#FDBA74';
      ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return markShared(tex, cacheKey);
}

