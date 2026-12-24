import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crop,
  Maximize2,
  RotateCcw,
  RotateCw,
  Sparkles,
  SunMedium,
  Undo2,
} from 'lucide-react';
import {
  DEFAULT_LIGHT,
  computeAutoLight,
  detectPaintingBounds,
  exportPreparedPhoto,
  rectToQuad,
  renderRotatedCanvas,
  type LightAdjustments,
  type PreparedPhoto,
  type QuadCorners,
  type RectCrop,
} from './imageProcessing';

interface PhotoEditorProps {
  sourceImage: HTMLImageElement;
  onChangePrepared: (photo: PreparedPhoto) => void;
}

const HANDLE_LABELS = ['Coin haut gauche', 'Coin haut droit', 'Coin bas droit', 'Coin bas gauche'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function PhotoEditor({ sourceImage, onChangePrepared }: PhotoEditorProps) {
  const [rotation, setRotation] = useState(0);
  const [mode, setMode] = useState<'rect' | 'perspective'>('rect');
  const [rect, setRect] = useState<RectCrop>({ x: 0, y: 0, w: 1, h: 1 });
  const [quad, setQuad] = useState<QuadCorners>(rectToQuad({ x: 0, y: 0, w: 1, h: 1 }));
  const [light, setLight] = useState<LightAdjustments>(DEFAULT_LIGHT);
  const [autoDetectedNote, setAutoDetectedNote] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ corner: number } | null>(null);

  const rotatedCanvas = useMemo(
    () => renderRotatedCanvas(sourceImage, rotation, 2200),
    [sourceImage, rotation],
  );

  const previewUrl = useMemo(() => {
    const thumb = renderRotatedCanvas(sourceImage, rotation, 1100);
    return thumb.toDataURL('image/jpeg', 0.85);
  }, [sourceImage, rotation]);

  // Run gentle automatic wall-margin detection whenever a new photo is loaded or rotated
  useEffect(() => {
    const bounds = detectPaintingBounds(rotatedCanvas);
    setRect(bounds);
    setQuad(rectToQuad(bounds));
    const trimmed = bounds.w < 0.96 || bounds.h < 0.96;
    setAutoDetectedNote(trimmed);
  }, [rotatedCanvas]);

  // Debounced live export so the parent always holds the latest clean JPEG
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const prepared = exportPreparedPhoto(rotatedCanvas, mode, rect, quad, light, 2000);
      onChangePrepared(prepared);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [rotatedCanvas, mode, rect, quad, light, onChangePrepared]);

  // Quick preview of the cropped/straightened result (small 420px canvas for instant feedback)
  const miniPreview = useMemo(
    () => exportPreparedPhoto(rotatedCanvas, mode, rect, quad, light, 420).dataUrl,
    [rotatedCanvas, mode, rect, quad, light],
  );

  const handleModeSwitch = (next: 'rect' | 'perspective') => {
    if (next === 'perspective' && mode === 'rect') {
      setQuad(rectToQuad(rect));
    } else if (next === 'rect' && mode === 'perspective') {
      const xs = quad.map((p) => p.x);
      const ys = quad.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      setRect({
        x: minX,
        y: minY,
        w: Math.max(0.15, Math.max(...xs) - minX),
        h: Math.max(0.15, Math.max(...ys) - minY),
      });
    }
    setMode(next);
  };

  const applyAutoDetect = () => {
    const bounds = detectPaintingBounds(rotatedCanvas);
    setRect(bounds);
    setQuad(rectToQuad(bounds));
    setAutoDetectedNote(bounds.w < 0.96 || bounds.h < 0.96);
  };

  const resetCrop = () => {
    const full = { x: 0, y: 0, w: 1, h: 1 };
    setRect(full);
    setQuad(rectToQuad(full));
    setAutoDetectedNote(false);
  };

  const applyAutoLight = () => {
    setLight(computeAutoLight(rotatedCanvas, rect));
  };

  const onCornerPointerDown = (corner: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { corner };
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !stageRef.current) return;
    const bounds = stageRef.current.getBoundingClientRect();
    const nx = clamp01((e.clientX - bounds.left) / bounds.width);
    const ny = clamp01((e.clientY - bounds.top) / bounds.height);
    const idx = dragRef.current.corner;

    if (mode === 'rect') {
      setRect((prev) => {
        const minSpan = 0.14;
        const left = prev.x;
        const top = prev.y;
        const right = prev.x + prev.w;
        const bottom = prev.y + prev.h;
        if (idx === 0) {
          const nl = Math.min(nx, right - minSpan);
          const nt = Math.min(ny, bottom - minSpan);
          return { x: nl, y: nt, w: right - nl, h: bottom - nt };
        }
        if (idx === 1) {
          const nr = Math.max(nx, left + minSpan);
          const nt = Math.min(ny, bottom - minSpan);
          return { x: left, y: nt, w: nr - left, h: bottom - nt };
        }
        if (idx === 2) {
          const nr = Math.max(nx, left + minSpan);
          const nb = Math.max(ny, top + minSpan);
          return { x: left, y: top, w: nr - left, h: nb - top };
        }
        const nl = Math.min(nx, right - minSpan);
        const nb = Math.max(ny, top + minSpan);
        return { x: nl, y: top, w: right - nl, h: nb - top };
      });
    } else {
      setQuad((prev) => {
        const copy = [...prev] as QuadCorners;
        copy[idx] = { x: nx, y: ny };
        return copy;
      });
    }
  };

  const onStagePointerUp = () => {
    dragRef.current = null;
  };

  const corners: QuadCorners = mode === 'rect' ? rectToQuad(rect) : quad;
  const polygonPoints = corners.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
  const imgAspect = rotatedCanvas.width / Math.max(1, rotatedCanvas.height);

  // Bilinear interpolation inside the 4 corners for perspective-accurate rule-of-thirds guides
  const bilerp = (u: number, v: number) => {
    const [tl, tr, br, bl] = corners;
    const x =
      (1 - u) * (1 - v) * tl.x +
      u * (1 - v) * tr.x +
      u * v * br.x +
      (1 - u) * v * bl.x;
    const y =
      (1 - u) * (1 - v) * tl.y +
      u * (1 - v) * tr.y +
      u * v * br.y +
      (1 - u) * v * bl.y;
    return { x: x * 100, y: y * 100 };
  };
  const gridLines = [1 / 3, 2 / 3].flatMap((t) => [
    { a: bilerp(t, 0), b: bilerp(t, 1), key: `v-${t}` },
    { a: bilerp(0, t), b: bilerp(1, t), key: `h-${t}` },
  ]);

  const lightModified = light.brightness !== 0 || light.contrast !== 0 || light.saturation !== 0;

  return (
    <div className="space-y-4">
      {/* Compact rounded toolbar with 2 clear clusters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-black/[0.08] bg-white p-2.5 shadow-[0_2px_10px_rgba(17,17,17,0.03)]">
        {/* Cluster 1: Segmented mode toggle */}
        <div
          role="group"
          aria-label="Mode de recadrage"
          className="inline-flex w-full rounded-xl bg-[#F3F2EE] p-1 sm:w-auto"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('rect')}
            className={`inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 text-[14.5px] font-medium transition-all sm:flex-none ${
              mode === 'rect'
                ? 'bg-white text-ink shadow-[0_1px_4px_rgba(17,17,17,0.1)]'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Crop className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>Recadrage simple</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('perspective')}
            className={`inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 text-[14.5px] font-medium transition-all sm:flex-none ${
              mode === 'perspective'
                ? 'bg-white text-ink shadow-[0_1px_4px_rgba(17,17,17,0.1)]'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Maximize2 className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>Redresser (4 coins)</span>
          </button>
        </div>

        {/* Cluster 2: Quick actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center overflow-hidden rounded-xl border border-black/[0.08] bg-white">
            <button
              type="button"
              onClick={() => setRotation((r) => r - 90)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3.5 text-[14.5px] font-medium text-ink transition-colors hover:bg-[#F7F6F3]"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.8} />
              <span>Pivoter</span>
            </button>
            <span className="h-5 w-px bg-black/[0.08]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setRotation((r) => r + 90)}
              aria-label="Pivoter à droite"
              title="Pivoter à droite"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center px-2.5 text-ink transition-colors hover:bg-[#F7F6F3]"
            >
              <RotateCw className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>

          <button
            type="button"
            onClick={applyAutoDetect}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-accent/20 bg-[#EEF4F8] px-3.5 text-[14.5px] font-medium text-accent transition-colors hover:bg-[#DFECF4]"
          >
            <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>Détecter les bords</span>
          </button>

          <button
            type="button"
            onClick={resetCrop}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3.5 text-[14.5px] text-muted transition-colors hover:border-black/20 hover:text-ink"
          >
            <Undo2 className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>Tout garder</span>
          </button>
        </div>
      </div>

      {autoDetectedNote && (
        <div className="flex items-center gap-2.5 rounded-xl border border-accent/20 bg-[#EEF4F8] px-4 py-3 text-[15px] text-ink">
          <Sparkles className="h-4 w-4 shrink-0 text-accent" strokeWidth={2} />
          <span>
            Le cadre a été resserré automatiquement autour du tableau. Ajustez les 4 ronds bleus si besoin.
          </span>
        </div>
      )}

      {/* Main side-by-side: Fit-on-screen interactive crop stage + live preview & lighting */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="mb-2 text-[14.5px] text-muted">
            {mode === 'rect'
              ? 'Déplacez les 4 ronds pour encadrer uniquement la peinture.'
              : 'Placez chaque rond exactement sur un coin du tableau pour le remettre bien droit.'}
          </p>

          <div className="flex items-center justify-center rounded-2xl bg-[#EAE7E0] p-4 sm:p-5">
            <div
              ref={stageRef}
              onPointerMove={onStagePointerMove}
              onPointerUp={onStagePointerUp}
              onPointerCancel={onStagePointerUp}
              style={{
                aspectRatio: imgAspect,
                width: `min(100%, 560px, ${Math.round(460 * imgAspect)}px)`,
              }}
              className="relative touch-none select-none overflow-visible rounded-sm shadow-[0_6px_24px_rgba(17,17,17,0.14)]"
            >
              <img
                src={previewUrl}
                alt="Photo à recadrer"
                draggable={false}
                className="block h-full w-full select-none object-fill"
              />

              {/* Darkened outer mask, crisp frame outline, and rule-of-thirds straightness guides */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <mask id="eha-crop-mask">
                    <rect x="0" y="0" width="100" height="100" fill="white" />
                    <polygon points={polygonPoints} fill="black" />
                  </mask>
                </defs>
                <rect
                  x="0"
                  y="0"
                  width="100"
                  height="100"
                  fill="rgba(17,17,17,0.52)"
                  mask="url(#eha-crop-mask)"
                />
                {gridLines.map((line) => (
                  <line
                    key={line.key}
                    x1={line.a.x}
                    y1={line.a.y}
                    x2={line.b.x}
                    y2={line.b.y}
                    stroke="rgba(255,255,255,0.5)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <polygon
                  points={polygonPoints}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {/* High-visibility corner handles (48px touch target) */}
              {corners.map((pt, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={HANDLE_LABELS[idx]}
                  onPointerDown={onCornerPointerDown(idx)}
                  style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                  className="absolute z-10 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-[3px] border-accent bg-white shadow-[0_2px_8px_rgba(0,0,0,0.28)] transition-transform hover:scale-110">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right sidebar: Live result preview + simple lighting controls */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-2xl border border-black/[0.07] bg-white p-4 shadow-[0_2px_10px_rgba(17,17,17,0.04)]">
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
              Aperçu du résultat
            </p>
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-[#F4F2ED] p-4">
              <img
                src={miniPreview}
                alt="Aperçu du tableau recadré"
                className="max-h-full max-w-full object-contain shadow-[0_6px_18px_rgba(17,17,17,0.16)]"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-black/[0.07] bg-white p-4 shadow-[0_2px_10px_rgba(17,17,17,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-ink">
                <SunMedium className="h-4 w-4 text-accent" strokeWidth={2} />
                Lumière de la photo
              </span>
              <button
                type="button"
                onClick={applyAutoLight}
                className="min-h-[38px] cursor-pointer rounded-full bg-[#EEF4F8] px-3.5 text-[13.5px] font-medium text-accent transition-colors hover:bg-[#DFECF4]"
              >
                Auto-lumière
              </button>
            </div>

            <label className="block space-y-2">
              <span className="flex justify-between text-[14px] text-muted">
                <span>Luminosité</span>
                <span className="font-medium tabular-nums text-ink">
                  {light.brightness > 0 ? `+${light.brightness}` : light.brightness}
                </span>
              </span>
              <input
                type="range"
                min={-30}
                max={30}
                value={light.brightness}
                onChange={(e) => setLight((prev) => ({ ...prev, brightness: Number(e.target.value) }))}
                className="h-2.5 w-full cursor-pointer accent-accent"
              />
            </label>

            <label className="block space-y-2">
              <span className="flex justify-between text-[14px] text-muted">
                <span>Contraste</span>
                <span className="font-medium tabular-nums text-ink">
                  {light.contrast > 0 ? `+${light.contrast}` : light.contrast}
                </span>
              </span>
              <input
                type="range"
                min={-20}
                max={35}
                value={light.contrast}
                onChange={(e) => setLight((prev) => ({ ...prev, contrast: Number(e.target.value) }))}
                className="h-2.5 w-full cursor-pointer accent-accent"
              />
            </label>

            {lightModified && (
              <button
                type="button"
                onClick={() => setLight(DEFAULT_LIGHT)}
                className="cursor-pointer text-[13.5px] font-medium text-accent underline underline-offset-4 hover:text-[#16334A]"
              >
                Remettre les couleurs d’origine
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
