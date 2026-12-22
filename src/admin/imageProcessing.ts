export interface Point2D {
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
}

export interface RectCrop {
  x: number; // normalized [0..1]
  y: number;
  w: number;
  h: number;
}

export type QuadCorners = [Point2D, Point2D, Point2D, Point2D]; // TL, TR, BR, BL

export interface LightAdjustments {
  brightness: number; // -30..+30 (percentage offset)
  contrast: number; // -25..+35 (percentage offset)
  saturation: number; // -20..+20 (percentage offset)
}

export interface PreparedPhoto {
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
  ratio: number;
}

export const DEFAULT_LIGHT: LightAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
};

export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossible de lire cette photo. Essayez un fichier JPG, PNG ou WebP.'));
    };
    img.src = url;
  });
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Impossible de charger l’image existante.'));
    img.src = url;
  });
}

/**
 * Renders the source image rotated by a multiple of 90° onto a canvas (clamped to maxSide for speed/memory).
 */
export function renderRotatedCanvas(
  img: HTMLImageElement,
  rotationDeg: number,
  maxSide = 2200,
): HTMLCanvasElement {
  const norm = ((rotationDeg % 360) + 360) % 360;
  const swap = norm === 90 || norm === 270;
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxSide / Math.max(natW, natH));
  const dw = Math.max(1, Math.round(natW * scale));
  const dh = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = swap ? dh : dw;
  canvas.height = swap ? dw : dh;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width * 0.5, canvas.height * 0.5);
  ctx.rotate((norm * Math.PI) / 180);
  ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
  return canvas;
}

/**
 * Gentle edge detection for plain wall/table margins around a photographed painting.
 * Returns a conservative normalized rectangle crop (leaves original if no clear margin exists).
 */
export function detectPaintingBounds(sourceCanvas: HTMLCanvasElement): RectCrop {
  const probeMax = 240;
  const scale = Math.min(1, probeMax / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(24, Math.round(sourceCanvas.width * scale));
  const h = Math.max(24, Math.round(sourceCanvas.height * scale));
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Estimate background color from the 4 outer corner patches (5x5 pixels each)
  let br = 0;
  let bg = 0;
  let bb = 0;
  let count = 0;
  const samplePatch = (x0: number, y0: number) => {
    for (let y = y0; y < Math.min(h, y0 + 5); y++) {
      for (let x = x0; x < Math.min(w, x0 + 5); x++) {
        const i = (y * w + x) * 4;
        br += data[i];
        bg += data[i + 1];
        bb += data[i + 2];
        count++;
      }
    }
  };
  samplePatch(0, 0);
  samplePatch(Math.max(0, w - 5), 0);
  samplePatch(0, Math.max(0, h - 5));
  samplePatch(Math.max(0, w - 5), Math.max(0, h - 5));
  br /= count || 1;
  bg /= count || 1;
  bb /= count || 1;

  const isForeground = (x: number, y: number): boolean => {
    const i = (y * w + x) * 4;
    const dr = data[i] - br;
    const dg = data[i + 1] - bg;
    const db = data[i + 2] - bb;
    const colorDist = Math.hypot(dr, dg, db);
    // Also detect strong local horizontal/vertical gradient (canvas/frame edge)
    let grad = 0;
    if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
      const iL = (y * w + (x - 1)) * 4;
      const iR = (y * w + (x + 1)) * 4;
      const iU = ((y - 1) * w + x) * 4;
      const iD = ((y + 1) * w + x) * 4;
      const gx = Math.abs(data[iR] - data[iL]) + Math.abs(data[iR + 1] - data[iL + 1]) + Math.abs(data[iR + 2] - data[iL + 2]);
      const gy = Math.abs(data[iD] - data[iU]) + Math.abs(data[iD + 1] - data[iU + 1]) + Math.abs(data[iD + 2] - data[iU + 2]);
      grad = (gx + gy) / 6;
    }
    return colorDist > 26 || grad > 18;
  };

  const rowRatio = (y: number): number => {
    let fg = 0;
    for (let x = 2; x < w - 2; x++) if (isForeground(x, y)) fg++;
    return fg / Math.max(1, w - 4);
  };
  const colRatio = (x: number): number => {
    let fg = 0;
    for (let y = 2; y < h - 2; y++) if (isForeground(x, y)) fg++;
    return fg / Math.max(1, h - 4);
  };

  const minFg = 0.22;
  let top = 0;
  while (top < h * 0.32 && rowRatio(top) < minFg) top++;
  let bottom = h - 1;
  while (bottom > h * 0.68 && rowRatio(bottom) < minFg) bottom--;
  let left = 0;
  while (left < w * 0.32 && colRatio(left) < minFg) left++;
  let right = w - 1;
  while (right > w * 0.68 && colRatio(right) < minFg) right--;

  // Slight inward trim of 1% to shave off residual wall sliver when a border was actually detected
  const detectedW = (right - left) / w;
  const detectedH = (bottom - top) / h;
  if (detectedW < 0.35 || detectedH < 0.35 || (detectedW > 0.96 && detectedH > 0.96)) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }
  const padX = left > 2 ? 0.006 : 0;
  const padY = top > 2 ? 0.006 : 0;
  const x = Math.min(0.4, Math.max(0, left / w + padX));
  const y = Math.min(0.4, Math.max(0, top / h + padY));
  const cw = Math.max(0.25, Math.min(1 - x, (right - left) / w - padX * 2));
  const ch = Math.max(0.25, Math.min(1 - y, (bottom - top) / h - padY * 2));
  return { x, y, w: cw, h: ch };
}

export function rectToQuad(rect: RectCrop): QuadCorners {
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ];
}

/**
 * Computes gentle one-click brightness/contrast improvements from luminance histogram percentiles.
 */
export function computeAutoLight(sourceCanvas: HTMLCanvasElement, rect: RectCrop): LightAdjustments {
  const probe = 160;
  const sx = Math.floor(rect.x * sourceCanvas.width);
  const sy = Math.floor(rect.y * sourceCanvas.height);
  const sw = Math.max(8, Math.floor(rect.w * sourceCanvas.width));
  const sh = Math.max(8, Math.floor(rect.h * sourceCanvas.height));
  const sc = Math.min(1, probe / Math.max(sw, sh));
  const dw = Math.max(8, Math.round(sw * sc));
  const dh = Math.max(8, Math.round(sh * sc));

  const tmp = document.createElement('canvas');
  tmp.width = dw;
  tmp.height = dh;
  const ctx = tmp.getContext('2d')!;
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, dw, dh);
  const px = ctx.getImageData(0, 0, dw, dh).data;

  const hist = new Uint32Array(256);
  const total = dw * dh;
  for (let i = 0; i < px.length; i += 4) {
    const l = Math.min(255, Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]));
    hist[l]++;
  }

  let acc = 0;
  let mean = 0;
  let p05 = 0;
  let p95 = 255;
  let got05 = false;
  let got95 = false;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    mean += i * hist[i];
    if (!got05 && acc >= total * 0.05) {
      p05 = i;
      got05 = true;
    }
    if (!got95 && acc >= total * 0.95) {
      p95 = i;
      got95 = true;
    }
  }
  mean /= total || 1;

  // Gentle conservative adjustments so pigment fidelity stays faithful to the real painting
  const rawBrightness = Math.round(((136 - mean) / 255) * 32);
  const span = Math.max(80, p95 - p05);
  const rawContrast = Math.round(((218 - span) / 218) * 28);
  return {
    brightness: Math.max(-14, Math.min(18, rawBrightness)),
    contrast: Math.max(-6, Math.min(20, rawContrast)),
    saturation: 4,
  };
}

/**
 * Solves an 8x8 linear system (Gaussian elimination with partial pivoting) for projective homography.
 */
function solveLinear8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col] || 1e-12;
    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

function buildHomography(
  src: QuadCorners,
  dstW: number,
  dstH: number,
): number[] {
  // Map destination rectangle (0,0)-(dstW,0)-(dstW,dstH)-(0,dstH) -> source pixel quad
  const dst: Array<[number, number]> = [
    [0, 0],
    [dstW, 0],
    [dstW, dstH],
    [0, dstH],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = dst[i];
    const sx = src[i].x;
    const sy = src[i].y;
    A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]);
    b.push(sx);
    A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]);
    b.push(sy);
  }
  return solveLinear8(A, b);
}

function applyLightFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  light: LightAdjustments,
) {
  if (light.brightness === 0 && light.contrast === 0 && light.saturation === 0) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  const brightShift = (light.brightness / 100) * 255 * 0.72;
  const contrastFactor = Math.pow(1 + light.contrast / 100, 1.35);
  const satFactor = 1 + light.saturation / 100;

  for (let i = 0; i < d.length; i += 4) {
    let r = (d[i] + brightShift - 128) * contrastFactor + 128;
    let g = (d[i + 1] + brightShift - 128) * contrastFactor + 128;
    let b = (d[i + 2] + brightShift - 128) * contrastFactor + 128;
    if (satFactor !== 1) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = luma + (r - luma) * satFactor;
      g = luma + (g - luma) * satFactor;
      b = luma + (b - luma) * satFactor;
    }
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Generates the final crisp prepared JPEG (max 2000px) from either a simple rectangle crop
 * or a 4-corner perspective warp, plus brightness/contrast/saturation adjustments.
 */
export function exportPreparedPhoto(
  sourceCanvas: HTMLCanvasElement,
  mode: 'rect' | 'perspective',
  rect: RectCrop,
  quad: QuadCorners,
  light: LightAdjustments,
  maxOutputSide = 2000,
): PreparedPhoto {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const out = document.createElement('canvas');

  if (mode === 'rect') {
    const px = Math.max(0, Math.round(rect.x * sw));
    const py = Math.max(0, Math.round(rect.y * sh));
    const pw = Math.max(16, Math.min(sw - px, Math.round(rect.w * sw)));
    const ph = Math.max(16, Math.min(sh - py, Math.round(rect.h * sh)));
    const scale = Math.min(1, maxOutputSide / Math.max(pw, ph));
    out.width = Math.max(16, Math.round(pw * scale));
    out.height = Math.max(16, Math.round(ph * scale));
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, px, py, pw, ph, 0, 0, out.width, out.height);
    applyLightFilter(ctx, out.width, out.height, light);
  } else {
    const qPx: QuadCorners = [
      { x: quad[0].x * sw, y: quad[0].y * sh },
      { x: quad[1].x * sw, y: quad[1].y * sh },
      { x: quad[2].x * sw, y: quad[2].y * sh },
      { x: quad[3].x * sw, y: quad[3].y * sh },
    ];
    const topLen = Math.hypot(qPx[1].x - qPx[0].x, qPx[1].y - qPx[0].y);
    const botLen = Math.hypot(qPx[2].x - qPx[3].x, qPx[2].y - qPx[3].y);
    const leftLen = Math.hypot(qPx[3].x - qPx[0].x, qPx[3].y - qPx[0].y);
    const rightLen = Math.hypot(qPx[2].x - qPx[1].x, qPx[2].y - qPx[1].y);
    const rawW = Math.max(topLen, botLen, 16);
    const rawH = Math.max(leftLen, rightLen, 16);
    const scale = Math.min(1, maxOutputSide / Math.max(rawW, rawH));
    const dw = Math.max(16, Math.round(rawW * scale));
    const dh = Math.max(16, Math.round(rawH * scale));
    out.width = dw;
    out.height = dh;

    const srcCtx = sourceCanvas.getContext('2d')!;
    const srcImg = srcCtx.getImageData(0, 0, sw, sh);
    const sData = srcImg.data;
    const dstCtx = out.getContext('2d')!;
    const dstImg = dstCtx.createImageData(dw, dh);
    const dData = dstImg.data;

    const H = buildHomography(qPx, dw, dh);
    const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

    for (let y = 0; y < dh; y++) {
      const hy1 = h1 * y + h2;
      const hy4 = h4 * y + h5;
      const hy7 = h7 * y + 1;
      for (let x = 0; x < dw; x++) {
        const denom = h6 * x + hy7;
        const fx = (h0 * x + hy1) / denom;
        const fy = (h3 * x + hy4) / denom;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const cx0 = x0 < 0 ? 0 : x0 >= sw - 1 ? sw - 2 : x0;
        const cy0 = y0 < 0 ? 0 : y0 >= sh - 1 ? sh - 2 : y0;
        const tx = Math.max(0, Math.min(1, fx - cx0));
        const ty = Math.max(0, Math.min(1, fy - cy0));

        const i00 = (cy0 * sw + cx0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;
        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const outIdx = (y * dw + x) * 4;
        dData[outIdx] = sData[i00] * w00 + sData[i10] * w10 + sData[i01] * w01 + sData[i11] * w11;
        dData[outIdx + 1] = sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11;
        dData[outIdx + 2] = sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11;
        dData[outIdx + 3] = 255;
      }
    }
    dstCtx.putImageData(dstImg, 0, 0);
    applyLightFilter(dstCtx, dw, dh, light);
  }

  const dataUrl = out.toDataURL('image/jpeg', 0.9);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return {
    dataUrl,
    base64,
    width: out.width,
    height: out.height,
    ratio: out.width / out.height,
  };
}
