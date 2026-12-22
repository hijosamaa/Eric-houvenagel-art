import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve(process.cwd(), 'blender', 'textures');
await mkdir(OUT, { recursive: true });

// Deterministic PRNG for reproducible seamless textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Seamless periodic 2D value noise (period = freq)
function makePeriodicNoise(size, freq, seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(freq * freq);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * freq;
    const y0 = Math.floor(gy) % freq;
    const y1 = (y0 + 1) % freq;
    const fy = gy - Math.floor(gy);
    const sy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * freq;
      const x0 = Math.floor(gx) % freq;
      const x1 = (x0 + 1) % freq;
      const fx = gx - Math.floor(gx);
      const sx = fx * fx * (3 - 2 * fx);
      const v00 = grid[y0 * freq + x0];
      const v10 = grid[y0 * freq + x1];
      const v01 = grid[y1 * freq + x0];
      const v11 = grid[y1 * freq + x1];
      const top = v00 + (v10 - v00) * sx;
      const bot = v01 + (v11 - v01) * sx;
      out[y * size + x] = top + (bot - top) * sy;
    }
  }
  return out;
}

function fbm(size, octaves, baseSeed) {
  const acc = new Float32Array(size * size);
  let amp = 0.5;
  let totalAmp = 0;
  for (const freq of octaves) {
    const layer = makePeriodicNoise(size, freq, baseSeed + freq * 97);
    for (let i = 0; i < acc.length; i++) acc[i] += layer[i] * amp;
    totalAmp += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < acc.length; i++) acc[i] /= totalAmp;
  return acc;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function heightToNormal(height, size, strength) {
  const buf = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * size + x) * 3;
      buf[idx] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      buf[idx + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      buf[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
    }
  }
  return buf;
}

async function saveRGB(name, buf, size) {
  await sharp(buf, { raw: { width: size, height: size, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, name));
}

async function saveGray(name, buf, size) {
  await sharp(buf, { raw: { width: size, height: size, channels: 1 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, name));
}

// 1) Silky Alabaster Gallery Lime-Plaster (#F7F6F2)
async function buildWallPlaster() {
  const size = 1024;
  const broad = fbm(size, [4, 8, 16], 11);
  const micro = fbm(size, [32, 64, 128], 37);
  const trowel = makePeriodicNoise(size, 6, 91);

  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const b = broad[i] - 0.5;
    const m = micro[i] - 0.5;
    const t = trowel[i] - 0.5;
    // Subtle warm alabaster-stone #F4F0E8 (+/- 1.8% mineral clouding, never clinical white or grey)
    const lum = 1.0 + b * 0.026 + m * 0.014 + t * 0.010;
    const idx = i * 3;
    albedo[idx] = clampByte(244 * lum);
    albedo[idx + 1] = clampByte(240 * lum);
    albedo[idx + 2] = clampByte(232 * lum);

    height[i] = 0.5 + b * 0.25 + m * 0.45 + t * 0.3;
    rough[i] = clampByte((0.86 + m * 0.09 + b * 0.05) * 255);
  }

  await saveRGB('wall_albedo.png', albedo, size);
  await saveGray('wall_roughness.png', rough, size);
  await saveRGB('wall_normal.png', heightToNormal(height, size, 1.35), size);
  console.log('[textures] wall_albedo/roughness/normal ready');
}

// Helper: smooth bilinear sample from periodic 2D Float32Array
function samplePeriodic(buf, size, fx, fy) {
  const x = ((fx % size) + size) % size;
  const y = ((fy % size) + size) % size;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = (x0 + 1) % size;
  const y1 = (y0 + 1) % size;
  const tx = x - x0;
  const ty = y - y0;
  const top = buf[y0 * size + x0] * (1 - tx) + buf[y0 * size + x1] * tx;
  const bot = buf[y1 * size + x0] * (1 - tx) + buf[y1 * size + x1] * tx;
  return top * (1 - ty) + bot * ty;
}

// 2) Pale Bleached Matte European Light-Oak Parquet (photorealistic wide staggered planks)
async function buildParquet() {
  const size = 1024;
  const planksY = 8; // 8 planks per 2.2m => ~27.5cm wide boards
  const planksX = 2;
  const plankH = size / planksY;
  const plankW = size / planksX;
  const rng = mulberry32(420);

  const plankMeta = [];
  for (let r = 0; r < planksY; r++) {
    const offX = ((r * 0.41 + (r % 2) * 0.5) % 1) * size;
    const cols = [];
    for (let c = 0; c < planksX; c++) {
      cols.push({
        tone: 0.94 + rng() * 0.11,
        warm: (rng() - 0.45) * 0.55,
        sx: rng() * size,
        sy: rng() * size,
        cathedralY: (rng() - 0.5) * plankH * 1.4,
        cathedralScale: 0.35 + rng() * 0.65,
        knotX: rng() > 0.72 ? (0.18 + rng() * 0.64) * plankW : -1,
        knotY: (0.25 + rng() * 0.5) * plankH,
        knotR: 4 + rng() * 6,
      });
    }
    plankMeta.push({ offX, cols });
  }

  // Organic multi-scale noises
  const macro = fbm(size, [4, 8, 16], 202);
  const medium = fbm(size, [16, 32, 64], 303);
  const finePores = makePeriodicNoise(size, 256, 404);
  const microFibers = makePeriodicNoise(size, 128, 505);

  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / plankH);
    const lyPx = y - row * plankH;
    const lyNorm = lyPx / plankH;
    const edgeY = Math.min(lyPx, plankH - lyPx);
    const offX = plankMeta[row].offX;

    for (let x = 0; x < size; x++) {
      const sx = (x + offX) % size;
      const col = Math.floor(sx / plankW) % planksX;
      const lxPx = sx - col * plankW;
      const edgeX = Math.min(lxPx, plankW - lxPx);
      const p = plankMeta[row].cols[col];

      // Domain-warped organic wood growth rings (very subtle European oak)
      const warp = samplePeriodic(macro, size, (lxPx + p.sx) * 0.45, (lyPx + p.sy) * 1.1) - 0.5;
      const fineWarp = samplePeriodic(medium, size, (lxPx + p.sx) * 1.2, (lyPx + p.sy) * 2.5) - 0.5;

      // Very stretched horizontal wood fibers (20:1 aspect ratio)
      const streakA = samplePeriodic(medium, size, (lxPx + p.sx) * 0.14, (lyPx + p.sy) * 3.8);
      const streakB = samplePeriodic(microFibers, size, (lxPx + p.sx) * 0.08, (lyPx + p.sy) * 6.5);
      const pore = samplePeriodic(finePores, size, (lxPx + p.sx) * 0.35, (lyPx + p.sy) * 2.2);

      // Gentle cathedral arc distortion near plank center
      const dxC = (lxPx - plankW * 0.5) / plankW;
      const dyC = (lyPx - plankH * 0.5 - p.cathedralY) / plankH;
      const ringDist = Math.sqrt(dyC * dyC * 16.0 + dxC * dxC * 0.35 * p.cathedralScale) + warp * 0.38 + fineWarp * 0.09;
      const ringFrac = ringDist * 5.2 - Math.floor(ringDist * 5.2);
      // Soft latewood/earlywood transition (sharp-ish dark side, broad pale side)
      const ring = Math.pow(Math.sin(ringFrac * Math.PI), 0.65);

      // Premier-grade museum oak (no dark knot spots)
      const knotDark = 1.0;

      // Very fine dark oak pore flecks
      const poreMark = pore < 0.16 ? 0.935 : 1.0;

      // Combine subtly for warm luminous natural European oak
      const grainShade =
        p.tone *
        (0.88 + ring * 0.08 + streakA * 0.065 + streakB * 0.035) *
        poreMark *
        knotDark;

      // Subtle bevelled hairline plank seam
      const seamY = edgeY < 1.5 ? edgeY / 1.5 : 1.0;
      const seamX = edgeX < 1.3 ? edgeX / 1.3 : 1.0;
      const seam = Math.min(seamY, seamX);
      const seamDark = 0.74 + seam * 0.26;

      // Slightly darker edge vignette inside plank for tactile realism
      const plankCrown = 0.98 + 0.02 * Math.sin(lyNorm * Math.PI);

      // Warm luminous natural European oak (#DFD0BA mean — inviting contrast against alabaster walls)
      const rCol = (224 + p.warm * 12) * grainShade * seamDark * plankCrown;
      const gCol = (206 + p.warm * 8) * grainShade * seamDark * plankCrown;
      const bCol = (182 - p.warm * 6) * grainShade * seamDark * plankCrown;

      const idx = (y * size + x) * 3;
      albedo[idx] = clampByte(rCol);
      albedo[idx + 1] = clampByte(gCol);
      albedo[idx + 2] = clampByte(bCol);

      height[y * size + x] = seam * 0.72 + streakA * 0.14 + (poreMark < 1 ? -0.14 : 0.08) + ring * 0.06;
      const rVal = seam < 0.75 ? 0.86 : poreMark < 1 ? 0.72 : 0.48 + (1 - ring) * 0.08 + (1 - streakA) * 0.06;
      rough[y * size + x] = clampByte(rVal * 255);
    }
  }

  await saveRGB('floor_albedo.png', albedo, size);
  await saveGray('floor_roughness.png', rough, size);
  await saveRGB('floor_normal.png', heightToNormal(height, size, 2.1), size);
  console.log('[textures] floor_albedo/roughness/normal ready');
}

// 3) Natural Pale Oak for Sculptural Benches (fine straight organic grain)
async function buildOak() {
  const size = 512;
  const macro = fbm(size, [4, 8, 16], 511);
  const medium = fbm(size, [16, 32, 64], 612);
  const fine = makePeriodicNoise(size, 128, 713);

  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idxPix = y * size + x;
      const w = samplePeriodic(macro, size, x * 0.35, y * 1.4) - 0.5;
      const streak = samplePeriodic(medium, size, x * 0.12, y * 4.2);
      const fiber = samplePeriodic(fine, size, x * 0.25, y * 6.0);
      const ring = Math.pow(0.5 + 0.5 * Math.sin((y * 0.075 + w * 2.2) * Math.PI * 2), 0.7);
      const pore = fiber < 0.18 ? 0.94 : 1.0;
      const f = (0.91 + streak * 0.07 + ring * 0.055) * pore;

      const idx = idxPix * 3;
      albedo[idx] = clampByte(212 * f);
      albedo[idx + 1] = clampByte(197 * f);
      albedo[idx + 2] = clampByte(174 * f);
      height[idxPix] = 0.5 + streak * 0.25 + ring * 0.15 + (pore < 1 ? -0.15 : 0.05);
      rough[idxPix] = clampByte((pore < 1 ? 0.72 : 0.54 + (1 - ring) * 0.1) * 255);
    }
  }
  await saveRGB('oak_albedo.png', albedo, size);
  await saveGray('oak_roughness.png', rough, size);
  await saveRGB('oak_normal.png', heightToNormal(height, size, 1.7), size);
  console.log('[textures] oak_albedo/roughness/normal ready');
}

// 4) Cream Bouclé Linen for Bench Cushions
async function buildLinen() {
  const size = 512;
  const cloud = fbm(size, [8, 24], 777);
  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idxPix = y * size + x;
      const warp = 0.5 + 0.5 * Math.sin(x * 1.1);
      const weft = 0.5 + 0.5 * Math.sin(y * 1.1);
      const weave = ((x + y) & 1) ? warp * 0.65 + weft * 0.35 : weft * 0.65 + warp * 0.35;
      const f = 0.94 + weave * 0.05 + (cloud[idxPix] - 0.5) * 0.04;
      const idx = idxPix * 3;
      albedo[idx] = clampByte(238 * f);
      albedo[idx + 1] = clampByte(233 * f);
      albedo[idx + 2] = clampByte(223 * f);
      height[idxPix] = weave * 0.7 + cloud[idxPix] * 0.3;
      rough[idxPix] = clampByte((0.88 + (1 - weave) * 0.08) * 255);
    }
  }
  await saveRGB('linen_albedo.png', albedo, size);
  await saveGray('linen_roughness.png', rough, size);
  await saveRGB('linen_normal.png', heightToNormal(height, size, 2.2), size);
  console.log('[textures] linen_albedo/roughness/normal ready');
}

// 5) Matte Warm Travertine / Pale Stone for Sculptural Planters
async function buildTerracotta() {
  const size = 512;
  const macro = fbm(size, [4, 8, 16], 881);
  const fine = fbm(size, [32, 64], 991);
  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idxPix = y * size + x;
      const strata = samplePeriodic(macro, size, x * 0.4, y * 2.2) - 0.5;
      const grain = fine[idxPix] - 0.5;
      const f = 1.0 + strata * 0.08 + grain * 0.05;
      const idx = idxPix * 3;
      // Warm travertine stone #D9CEBF
      albedo[idx] = clampByte(217 * f);
      albedo[idx + 1] = clampByte(206 * f);
      albedo[idx + 2] = clampByte(191 * f);
      height[idxPix] = 0.5 + strata * 0.4 + grain * 0.35;
      rough[idxPix] = clampByte((0.82 + grain * 0.1) * 255);
    }
  }
  await saveRGB('terracotta_albedo.png', albedo, size);
  await saveGray('terracotta_roughness.png', rough, size);
  await saveRGB('terracotta_normal.png', heightToNormal(height, size, 1.5), size);
  console.log('[textures] terracotta_albedo/roughness/normal ready');
}

// 6) Desaturated Sage-Olive Foliage Texture for Sculptural Trees (kept for compatibility)
async function buildFoliage() {
  const size = 256;
  const cloud = fbm(size, [4, 12, 24], 1031);
  const albedo = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const f = 0.86 + cloud[i] * 0.28;
    const idx = i * 3;
    albedo[idx] = clampByte(109 * f);
    albedo[idx + 1] = clampByte(122 * f);
    albedo[idx + 2] = clampByte(99 * f);
  }
  await saveRGB('foliage_albedo.png', albedo, size);
  console.log('[textures] foliage_albedo ready');
}

// 7) Woven Sandy-Linen Architectural Rug (tactile basket weave, subtle tonal depth)
async function buildRug() {
  const size = 512;
  const cloud = fbm(size, [6, 16, 32], 1211);
  const micro = makePeriodicNoise(size, 128, 1299);
  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idxPix = y * size + x;
      const cellX = Math.floor(x / 6);
      const cellY = Math.floor(y / 6);
      const fx = (x % 6) / 6;
      const fy = (y % 6) / 6;
      const isWarp = ((cellX + cellY) & 1) === 0;
      const strand = isWarp ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const twist = isWarp ? 0.5 + 0.5 * Math.sin(y * 1.4) : 0.5 + 0.5 * Math.sin(x * 1.4);
      const weave = 0.55 * strand + 0.45 * strand * twist;
      const tone = 0.90 + weave * 0.13 + (cloud[idxPix] - 0.5) * 0.07 + (micro[idxPix] - 0.5) * 0.04;

      const idx = idxPix * 3;
      // Warm oatmeal-sand #E0D6C6
      albedo[idx] = clampByte(224 * tone);
      albedo[idx + 1] = clampByte(214 * tone);
      albedo[idx + 2] = clampByte(198 * tone);
      height[idxPix] = weave * 0.8 + cloud[idxPix] * 0.2;
      rough[idxPix] = clampByte((0.92 + (1 - weave) * 0.06) * 255);
    }
  }
  await saveRGB('rug_albedo.png', albedo, size);
  await saveGray('rug_roughness.png', rough, size);
  await saveRGB('rug_normal.png', heightToNormal(height, size, 2.8), size);
  console.log('[textures] rug_albedo/roughness/normal ready');
}

// 8) Matte Speckled Stoneware Ceramics (cream & soft terracotta)
async function buildCeramics() {
  const size = 256;
  const macro = fbm(size, [4, 12], 1409);
  const speck = makePeriodicNoise(size, 64, 1499);
  const cream = Buffer.alloc(size * size * 3);
  const terra = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const f = 0.95 + (macro[i] - 0.5) * 0.10;
    const isSpeck = speck[i] < 0.06 ? 0.72 : 1.0;
    const idx = i * 3;
    // Matte cream stoneware #EAE3D6
    cream[idx] = clampByte(234 * f * isSpeck);
    cream[idx + 1] = clampByte(227 * f * isSpeck);
    cream[idx + 2] = clampByte(214 * f * isSpeck);
    // Soft muted clay terracotta #B97E62
    terra[idx] = clampByte(185 * f * (isSpeck < 1 ? 0.82 : 1.0));
    terra[idx + 1] = clampByte(126 * f * (isSpeck < 1 ? 0.80 : 1.0));
    terra[idx + 2] = clampByte(98 * f * (isSpeck < 1 ? 0.78 : 1.0));
    height[i] = 0.5 + (macro[i] - 0.5) * 0.25 + (isSpeck < 1 ? -0.18 : 0.0);
    rough[i] = clampByte((0.76 + (macro[i] - 0.5) * 0.12) * 255);
  }
  await saveRGB('ceramic_cream_albedo.png', cream, size);
  await saveRGB('ceramic_terra_albedo.png', terra, size);
  await saveGray('ceramic_roughness.png', rough, size);
  await saveRGB('ceramic_normal.png', heightToNormal(height, size, 1.1), size);
  console.log('[textures] ceramic textures ready');
}

// 9) Pale Mediterranean River Pebbles & Gravel
async function buildPebbles() {
  const size = 256;
  const macro = fbm(size, [8, 24], 1601);
  const fine = makePeriodicNoise(size, 48, 1699);
  const albedo = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const f = 0.84 + macro[i] * 0.24 + (fine[i] - 0.5) * 0.12;
    const idx = i * 3;
    albedo[idx] = clampByte(214 * f);
    albedo[idx + 1] = clampByte(208 * f);
    albedo[idx + 2] = clampByte(196 * f);
  }
  await saveRGB('pebbles_albedo.png', albedo, size);
  console.log('[textures] pebbles_albedo ready');
}

// 10) Gnarled Silvery-Grey Olive Bark
async function buildBark() {
  const size = 256;
  const macro = fbm(size, [4, 8, 16], 1801);
  const fine = makePeriodicNoise(size, 64, 1899);
  const albedo = Buffer.alloc(size * size * 3);
  const rough = Buffer.alloc(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idxPix = y * size + x;
      const ridge = samplePeriodic(macro, size, x * 2.8, y * 0.28);
      const fissure = samplePeriodic(fine, size, x * 3.5, y * 0.45);
      const v = 0.72 + ridge * 0.34 - (fissure < 0.25 ? 0.18 : 0.0);
      const idx = idxPix * 3;
      // Silvery warm olive-grey bark #7F7669
      albedo[idx] = clampByte(127 * v);
      albedo[idx + 1] = clampByte(118 * v);
      albedo[idx + 2] = clampByte(105 * v);
      height[idxPix] = ridge * 0.7 + fissure * 0.3;
      rough[idxPix] = clampByte((0.88 + (1 - ridge) * 0.1) * 255);
    }
  }
  await saveRGB('bark_albedo.png', albedo, size);
  await saveGray('bark_roughness.png', rough, size);
  await saveRGB('bark_normal.png', heightToNormal(height, size, 2.4), size);
  console.log('[textures] bark textures ready');
}

await Promise.all([
  buildWallPlaster(),
  buildParquet(),
  buildOak(),
  buildLinen(),
  buildTerracotta(),
  buildFoliage(),
  buildRug(),
  buildCeramics(),
  buildPebbles(),
  buildBark(),
]);
console.log('[textures] All HD PBR textures generated in', OUT);
