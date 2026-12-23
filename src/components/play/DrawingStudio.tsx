import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import type { DrawingJudgeResponse, Lang, PokemonEntry } from '../../types';
import { playClickSound, playFoundSound, speakText } from '../../utils/sound';
import { SparkleIcon, StarIcon } from '../Icons';
import { PokemonArtwork } from '../PokemonArtwork';

interface DrawingStudioProps {
  activePokemon: PokemonEntry;
  activeFormId: number | null;
  lang: Lang;
  soundEnabled: boolean;
  onJudged: () => void;
}

const BRUSH_COLORS = [
  '#0f172a',
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#38bdf8',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#92400e',
];

const BRUSH_SIZES = [5, 11, 20];

export function DrawingStudio({
  activePokemon,
  activeFormId,
  lang,
  soundEnabled,
  onJudged,
}: DrawingStudioProps) {
  const t = TRANSLATIONS[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState(BRUSH_COLORS[0]);
  const [size, setSize] = useState(BRUSH_SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const [showTrace, setShowTrace] = useState(true);
  const [judging, setJudging] = useState(false);
  const [result, setResult] = useState<DrawingJudgeResponse | null>(null);

  const activeName = lang === 'de' ? activePokemon.nameDe : activePokemon.nameEn;

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    drawingRef.current = true;
    lastPosRef.current = pt;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getCanvasPoint(e);
    const prev = lastPosRef.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!pt || !prev || !ctx) return;

    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPosRef.current = pt;
  };

  const handlePointerEnd = () => {
    drawingRef.current = false;
    lastPosRef.current = null;
  };

  const handleClear = () => {
    playClickSound(soundEnabled);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setResult(null);
  };

  const handleJudge = async () => {
    const srcCanvas = canvasRef.current;
    if (!srcCanvas) return;
    setJudging(true);
    setResult(null);

    try {
      // Composite transparent drawing onto white background so JPEG strokes stay crisp
      const temp = document.createElement('canvas');
      temp.width = srcCanvas.width;
      temp.height = srcCanvas.height;
      const tctx = temp.getContext('2d');
      if (tctx) {
        tctx.fillStyle = '#ffffff';
        tctx.fillRect(0, 0, temp.width, temp.height);
        tctx.drawImage(srcCanvas, 0, 0);
      }
      const dataUrl = temp.toDataURL('image/jpeg', 0.85);

      const res = await fetch('/api/judge-drawing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          targetPokemon: {
            id: activePokemon.id,
            nameEn: activePokemon.nameEn,
            nameDe: activePokemon.nameDe,
          },
        }),
      });
      const json = (await res.json()) as DrawingJudgeResponse;
      setResult(json);
      playFoundSound(soundEnabled);
      onJudged();
      speakText(lang === 'de' ? json.praiseDe : json.praiseEn, lang, soundEnabled);
    } catch {
      const fallback: DrawingJudgeResponse = {
        guessedNameEn: activePokemon.nameEn,
        guessedNameDe: activePokemon.nameDe,
        pokemonId: activePokemon.id,
        praiseEn: 'Awesome drawing! So colorful and creative!',
        praiseDe: 'Super schönes Bild! So bunt und kreativ!',
        stars: 5,
        isFallback: true,
      };
      setResult(fallback);
      onJudged();
    } finally {
      setJudging(false);
    }
  };

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <h3 className="play-activity-title">{t.drawTitle}</h3>
        <div className="draw-header-actions">
          <button
            type="button"
            className={`flag-pill-btn ${showTrace ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setShowTrace((prev) => !prev);
            }}
          >
            {t.drawTraceToggle}
          </button>
          <button type="button" className="btn-secondary" onClick={handleClear}>
            {t.drawClearBtn}
          </button>
        </div>
      </div>

      <div className="draw-stage">
        {showTrace && (
          <PokemonArtwork
            id={activeFormId ?? activePokemon.id}
            fallbackId={activePokemon.id}
            name={activeName}
            className="draw-trace-guide"
          />
        )}
        <canvas
          ref={canvasRef}
          width={560}
          height={420}
          className="draw-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
        />
      </div>

      <div className="draw-toolbar">
        <div className="draw-colors">
          {BRUSH_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              className={`draw-swatch ${!eraser && color === swatch ? 'active' : ''}`}
              style={{ backgroundColor: swatch }}
              aria-label={swatch}
              onClick={() => {
                playClickSound(soundEnabled);
                setEraser(false);
                setColor(swatch);
              }}
            />
          ))}
        </div>

        <div className="draw-brush-row">
          {BRUSH_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              className={`draw-size-btn ${size === s ? 'active' : ''}`}
              onClick={() => setSize(s)}
              aria-label={`Brush ${s}`}
            >
              <span
                className="draw-size-dot"
                style={{ width: `${Math.min(22, s + 4)}px`, height: `${Math.min(22, s + 4)}px` }}
              />
            </button>
          ))}
          <button
            type="button"
            className={`flag-pill-btn ${eraser ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setEraser((prev) => !prev);
            }}
          >
            {t.drawEraserBtn}
          </button>
        </div>

        <button
          type="button"
          className="btn-primary icon-btn-inline"
          disabled={judging}
          onClick={() => void handleJudge()}
        >
          <SparkleIcon className="btn-inline-icon" />
          <span>{judging ? t.drawJudgingLabel : t.drawJudgeBtn}</span>
        </button>
      </div>

      {result && (
        <div className="play-win-banner draw-result" role="status">
          <div className="draw-stars">
            {Array.from({ length: result.stars }, (_, i) => (
              <StarIcon key={i} className="draw-star-icon" />
            ))}
          </div>
          <div>
            <strong>{lang === 'de' ? result.guessedNameDe : result.guessedNameEn}</strong>
            <p className="draw-praise">
              {lang === 'de' ? result.praiseDe : result.praiseEn} (+50 {t.xpLabel})
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
