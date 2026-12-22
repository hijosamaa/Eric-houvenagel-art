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

  return (
    <div className="space-y-6">
      {/* Friendly action bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleModeSwitch('rect')}
          className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 border px-4 text-[15px] font-medium transition-colors ${
            mode === 'rect'
              ? 'border-ink bg-ink text-white'
              : 'border-line bg-white text-ink hover:border-ink'
          }`}
        >
          <Crop className="h-4 w-4" strokeWidth={1.8} />
          <span>Recadrage simple</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSwitch('perspective')}
          className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 border px-4 text-[15px] font-medium transition-colors ${
            mode === 'perspective'
              ? 'border-ink bg-ink text-white'
              : 'border-line bg-white text-ink hover:border-ink'
          }`}
        >
          <Maximize2 className="h-4 w-4" strokeWidth={1.8} />
          <span>Redresser les bords</span>
        </button>

        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />

        <button
          type="button"
          onClick={() => setRotation((r) => r - 90)}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 border border-line bg-white px-4 text-[15px] text-ink transition-colors hover:border-ink"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.8} />
          <span>Pivoter</span>
        </button>
        <button
          type="button"
          onClick={() => setRotation((r) => r + 90)}
          aria-label="Pivoter à droite"
          className="inline-flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center border border-line bg-white px-3 text-ink transition-colors hover:border-ink"
        >
          <RotateCw className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <button
          type="button"
          onClick={applyAutoDetect}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 border border-line bg-white px-4 text-[15px] text-ink transition-colors hover:border-ink"
        >
          <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.8} />
          <span>Détecter les bords</span>
        </button>

        <button
          type="button"
          onClick={resetCrop}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 border border-line bg-white px-4 text-[15px] text-muted transition-colors hover:border-ink hover:text-ink"
        >
          <Undo2 className="h-4 w-4" strokeWidth={1.8} />
          <span>Tout garder</span>
        </button>
      </div>

      {autoDetectedNote && (
        <p className="border-l-2 border-accent bg-surface px-4 py-2.5 text-[15px] text-ink">
          Nous avons automatiquement resserré le cadre autour du tableau. Ajustez les 4 ronds blancs si besoin.
        </p>
      )}

      {/* Main side-by-side: Interactive crop stage + live result preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="mb-2 text-[14px] text-muted">
            {mode === 'rect'
              ? 'Déplacez les 4 ronds blancs pour encadrer uniquement la peinture.'
              : 'Déplacez chaque rond blanc exactement sur un coin du tableau pour le remettre bien droit.'}
          </p>

          <div className="flex justify-center bg-[#ECEAE4] p-4 sm:p-6">
            <div
              ref={stageRef}
              onPointerMove={onStagePointerMove}
              onPointerUp={onStagePointerUp}
              onPointerCancel={onStagePointerUp}
              style={{ aspectRatio: imgAspect }}
              className="relative w-full max-w-[680px] touch-none select-none overflow-visible"
            >
              <img
                src={previewUrl}
                alt="Photo à recadrer"
                draggable={false}
                className="block h-full w-full select-none object-fill"
              />

              {/* Darkened outer mask with crisp bright cutout */}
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
                <polygon
                  points={polygonPoints}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="0.65"
                />
              </svg>

              {/* Big easy-to-grab corner handles (≥ 44px touch target) */}
              {corners.map((pt, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={HANDLE_LABELS[idx]}
                  onPointerDown={onCornerPointerDown(idx)}
                  style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                  className="absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing"
                >
                  <span className="h-5 w-5 rounded-full border-2 border-ink bg-white shadow-md" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live clean result + simple lighting controls */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="border border-line bg-surface p-4">
            <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
              Résultat sur le site
            </p>
            <div className="flex aspect-square w-full items-center justify-center bg-white p-5">
              <img
                src={miniPreview}
                alt="Aperçu du tableau recadré"
                className="max-h-full max-w-full object-contain shadow-sm"
              />
            </div>
          </div>

          <div className="space-y-4 border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-medium text-ink">
                <SunMedium className="h-4 w-4 text-accent" strokeWidth={1.8} />
                Lumière de la photo
              </span>
              <button
                type="button"
                onClick={applyAutoLight}
                className="min-h-[38px] cursor-pointer bg-surface px-3 text-[13.5px] font-medium text-ink transition-colors hover:bg-[#E8E8E4]"
              >
                Auto-lumière
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="flex justify-between text-[14px] text-muted">
                <span>Luminosité</span>
                <span className="tabular-nums">{light.brightness > 0 ? `+${light.brightness}` : light.brightness}</span>
              </span>
              <input
                type="range"
                min={-30}
                max={30}
                value={light.brightness}
                onChange={(e) => setLight((prev) => ({ ...prev, brightness: Number(e.target.value) }))}
                className="h-2 w-full cursor-pointer accent-ink"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="flex justify-between text-[14px] text-muted">
                <span>Contraste</span>
                <span className="tabular-nums">{light.contrast > 0 ? `+${light.contrast}` : light.contrast}</span>
              </span>
              <input
                type="range"
                min={-20}
                max={35}
                value={light.contrast}
                onChange={(e) => setLight((prev) => ({ ...prev, contrast: Number(e.target.value) }))}
                className="h-2 w-full cursor-pointer accent-ink"
              />
            </label>

            {(light.brightness !== 0 || light.contrast !== 0 || light.saturation !== 0) && (
              <button
                type="button"
                onClick={() => setLight(DEFAULT_LIGHT)}
                className="cursor-pointer text-[13.5px] text-muted underline underline-offset-4 hover:text-ink"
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
