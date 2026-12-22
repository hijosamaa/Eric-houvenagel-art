import { stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';

const dir = path.resolve(process.argv[2] || 'public/models');

async function fileKb(p) {
  try {
    return `${((await stat(p)).size / 1024).toFixed(1)} Ko`;
  } catch {
    return 'missing';
  }
}

// Mask-aware separable Gaussian blur: eliminates Monte Carlo speckle cleanly
// without EVER bleeding black UV gutters into valid lightmap islands!
function maskedGaussianBlur(src, mask, w, h, channels, radius) {
  const sigma = radius * 0.52;
  const kernel = [];
  let sum = 0;
  for (let k = -radius; k <= radius; k++) {
    const g = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel.push(g);
    sum += g;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  const tmp = new Float32Array(w * h * channels);
  const tmpM = new Float32Array(w * h);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      let mw = 0;
      const acc = [0, 0, 0];
      for (let k = -radius; k <= radius; k++) {
        const xx = Math.max(0, Math.min(w - 1, x + k));
        const idx = rowOff + xx;
        const m = mask[idx];
        if (m <= 0) continue;
        const wt = kernel[k + radius] * m;
        mw += wt;
        const p = idx * channels;
        for (let c = 0; c < channels; c++) acc[c] += src[p + c] * wt;
      }
      const o = rowOff + x;
      tmpM[o] = mw > 1e-4 ? 1 : 0;
      const op = o * channels;
      if (mw > 1e-4) {
        for (let c = 0; c < channels; c++) tmp[op + c] = acc[c] / mw;
      }
    }
  }

  // Vertical pass
  const out = new Float32Array(w * h * channels);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let mw = 0;
      const acc = [0, 0, 0];
      for (let k = -radius; k <= radius; k++) {
        const yy = Math.max(0, Math.min(h - 1, y + k));
        const idx = yy * w + x;
        const m = tmpM[idx];
        if (m <= 0) continue;
        const wt = kernel[k + radius] * m;
        mw += wt;
        const p = idx * channels;
        for (let c = 0; c < channels; c++) acc[c] += tmp[p + c] * wt;
      }
      const o = (y * w + x) * channels;
      if (mw > 1e-4) {
        for (let c = 0; c < channels; c++) out[o + c] = acc[c] / mw;
      } else {
        for (let c = 0; c < channels; c++) out[o + c] = src[o + c];
      }
    }
  }
  return out;
}

// Simple 4-pass dilation of non-zero island edges into black gutters (prevents mipmap seams!)
function dilateGutters(buf, mask, w, h, channels, passes = 6) {
  let cur = Float32Array.from(buf);
  let curM = Uint8Array.from(mask);
  for (let p = 0; p < passes; p++) {
    const next = Float32Array.from(cur);
    const nextM = Uint8Array.from(curM);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (curM[idx]) continue;
        let cnt = 0;
        const acc = [0, 0, 0];
        const neighbors = [idx - 1, idx + 1, idx - w, idx + w];
        for (const n of neighbors) {
          if (curM[n]) {
            cnt++;
            const np = n * channels;
            for (let c = 0; c < channels; c++) acc[c] += cur[np + c];
          }
        }
        if (cnt > 0) {
          const op = idx * channels;
          for (let c = 0; c < channels; c++) next[op + c] = acc[c] / cnt;
          nextM[idx] = 1;
        }
      }
    }
    cur = next;
    curM = nextM;
  }
  return cur;
}

async function processLightmap(rawLmPath, rawAoPath, outWebpPath, { blurRadius = 5, aoStrength = 0.28, exposure = 1.0, minLum = 0.0 } = {}) {
  const { data: lmRaw, info } = await sharp(rawLmPath).toColorspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const ch = info.channels;

  const { data: aoRaw, info: aoInfo } = await sharp(rawAoPath).resize(w, h).toColorspace('srgb').raw().toBuffer({ resolveWithObject: true });

  const lmFloat = new Float32Array(w * h * 3);
  const aoFloat = new Float32Array(w * h);
  const mask = new Uint8Array(w * h);

  for (let i = 0; i < w * h; i++) {
    const r = lmRaw[i * ch] / 255;
    const g = lmRaw[i * ch + 1] / 255;
    const b = lmRaw[i * ch + 2] / 255;
    const aoV = aoRaw[i * aoInfo.channels] / 255;
    // Valid island pixel if either LM or AO has baked energy (> 0.008)
    const valid = r > 0.008 || g > 0.008 || b > 0.008;
    mask[i] = valid ? 1 : 0;
    lmFloat[i * 3] = r;
    lmFloat[i * 3 + 1] = g;
    lmFloat[i * 3 + 2] = b;
    aoFloat[i] = aoV;
  }

  // Smooth Cycles Monte Carlo grain twice with mask-aware Gaussian blur
  let lmSmooth = maskedGaussianBlur(lmFloat, mask, w, h, 3, blurRadius);
  lmSmooth = maskedGaussianBlur(lmSmooth, mask, w, h, 3, Math.max(2, Math.round(blurRadius * 0.65)));
  const aoSmooth = maskedGaussianBlur(aoFloat, mask, w, h, 1, 2);

  // Blend crisp subtle crevice AO into smoothed irradiance
  const combined = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const aoMul = 1.0 - aoStrength * (1.0 - aoSmooth[i]);
    for (let c = 0; c < 3; c++) {
      let v = lmSmooth[i * 3 + c] * exposure * aoMul;
      if (mask[i]) v = Math.max(minLum, v);
      combined[i * 3 + c] = Math.max(0, Math.min(1, v));
    }
  }

  const dilated = dilateGutters(combined, mask, w, h, 3, 8);
  const outBuf = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h * 3; i++) {
    outBuf[i] = Math.max(0, Math.min(255, Math.round(dilated[i] * 255)));
  }

  await sharp(outBuf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 88, effort: 5 })
    .toFile(outWebpPath);

  console.log(`[pack] ${path.basename(outWebpPath)} -> ${await fileKb(outWebpPath)}`);
}

const rawGlb = path.join(dir, 'rotunda-raw.glb');
const finalGlb = path.join(dir, 'rotunda.glb');
const lmDayRaw = path.join(dir, 'lightmap-day-raw.png');
const lmAoRaw = path.join(dir, 'lightmap-ao-raw.png');

await processLightmap(lmDayRaw, lmAoRaw, path.join(dir, 'lightmap-day.webp'), {
  blurRadius: 6,
  aoStrength: 0.22,
  exposure: 1.12,
  minLum: 0.14,
});

console.log(`[pack] Compressing ${path.basename(rawGlb)} (${await fileKb(rawGlb)}) -> ${path.basename(finalGlb)} ...`);
execFileSync(
  'gltf-transform',
  [
    'optimize',
    rawGlb,
    finalGlb,
    '--compress', 'quantize',
    '--texture-compress', 'webp',
    '--texture-size', '1024',
  ],
  { stdio: 'inherit' },
);
console.log(`[pack] ${path.basename(finalGlb)} -> ${await fileKb(finalGlb)}`);
