import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'public/og/eric-houvenagel-1200x630.jpg');

const CANDIDATE_SOURCES = [
  path.join(ROOT, 'public/data/images/marina-bleue.jpg'),
  path.join(ROOT, 'data/images/marina-bleue.jpg'),
];

const sourcePath = CANDIDATE_SOURCES.find((p) => fs.existsSync(p));
if (!sourcePath) {
  throw new Error(`Image source introuvable pour marina-bleue.jpg (${CANDIDATE_SOURCES.join(', ')})`);
}

const WIDTH = 1200;
const HEIGHT = 630;
const ART_SIZE = 480;
const ART_X = 75;
const ART_Y = 75;

const meta = await sharp(sourcePath).metadata();
const srcW = meta.width ?? 1000;
const srcH = meta.height ?? 1000;

// Trim ~3.2% from each edge to cleanly remove the outer wooden canvas frame border
const cropFrac = 0.032;
const trimX = Math.round(srcW * cropFrac);
const trimY = Math.round(srcH * cropFrac);
const cropW = srcW - trimX * 2;
const cropH = srcH - trimY * 2;

const artworkBuf = await sharp(sourcePath)
  .extract({ left: trimX, top: trimY, width: cropW, height: cropH })
  .resize(ART_SIZE, ART_SIZE, { fit: 'cover', position: 'center' })
  .toBuffer();

// White gallery backdrop with soft shadow under painting + crisp typography on the right
const layoutSvg = Buffer.from(`
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="frameShadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#111111" flood-opacity="0.16" />
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#111111" flood-opacity="0.08" />
    </filter>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="#FFFFFF" />

  <!-- Shadow plane directly behind artwork -->
  <rect x="${ART_X}" y="${ART_Y}" width="${ART_SIZE}" height="${ART_SIZE}" fill="#FFFFFF" filter="url(#frameShadow)" />

  <!-- Typographic lockup -->
  <text
    x="615"
    y="248"
    font-family="Liberation Sans, DejaVu Sans, sans-serif"
    font-size="15"
    font-weight="500"
    letter-spacing="3"
    fill="#595956"
  >GALERIE &amp; CATALOGUE 3D</text>

  <text
    x="615"
    y="318"
    font-family="Liberation Sans, DejaVu Sans, sans-serif"
    font-size="56"
    font-weight="700"
    letter-spacing="-1"
    fill="#111111"
  >Eric Houvenagel</text>

  <rect x="615" y="352" width="72" height="1" fill="#D8D8D2" />

  <text
    x="615"
    y="396"
    font-family="Liberation Sans, DejaVu Sans, sans-serif"
    font-size="23"
    font-weight="400"
    fill="#595956"
  >Huiles, acryliques et aquarelles</text>

  <text
    x="615"
    y="540"
    font-family="Liberation Sans, DejaVu Sans, sans-serif"
    font-size="15"
    font-weight="400"
    letter-spacing="0.5"
    fill="#8A8A85"
  >Visite virtuelle 3D · Catalogue HD</text>
</svg>
`);

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

await sharp(layoutSvg)
  .composite([{ input: artworkBuf, left: ART_X, top: ART_Y }])
  .jpeg({ quality: 90, progressive: true, mozjpeg: true })
  .toFile(OUT_PATH);

const stats = fs.statSync(OUT_PATH);
console.log(`[generate-og] Wrote ${OUT_PATH} (${Math.round(stats.size / 1024)} KB)`);
