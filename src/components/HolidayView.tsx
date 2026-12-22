import { useEffect, useRef, useState } from 'react';
import { ADVENT_TREATS } from '../data/adventTreats';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, PlacedOrnament, Treat, TreeOrnamentKind } from '../types';
import { getMaxOpenableDoor, type ChristmasPhase } from '../utils/christmas';
import {
  playClickSound,
  playCloseSound,
  playHolidayDoorSound,
  playMissSound,
  playOrnamentSound,
  playPokemonCry,
  playShinySound,
} from '../utils/sound';
import {
  AdventTabIcon,
  ChristmasTreeTabIcon,
  FeedTabIcon,
  LightBulbIcon,
  LockIcon,
  MagicWandIcon,
  PlainTreeIcon,
  SparkleIcon,
  TrashBinIcon,
  TreeOrnamentSvg,
  TreatIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';

interface HolidayViewProps {
  phase: ChristmasPhase;
  openedAdventDoors: number[];
  onOpenDoor: (door: number) => boolean;
  treeOrnaments: PlacedOrnament[];
  treeLightsOn: boolean;
  onAddOrnament: (ornament: Omit<PlacedOrnament, 'id'>) => void;
  onMoveOrnament: (id: string, x: number, y: number) => void;
  onRemoveOrnament: (id: string) => void;
  onClearTree: () => void;
  onAutoDecorate: () => void;
  onToggleLights: () => void;
  lang: Lang;
  soundEnabled: boolean;
  onGoToFeed: () => void;
}

const ORNAMENT_KINDS: TreeOrnamentKind[] = [
  'pokeball',
  'greatball',
  'star',
  'candycane',
  'snowflake',
  'gift',
  'bell',
  'light',
  'garland-gold',
  'garland-red',
];

type DragState =
  | { source: 'tray'; kind: TreeOrnamentKind; clientX: number; clientY: number }
  | { source: 'placed'; id: string; kind: TreeOrnamentKind; clientX: number; clientY: number };

function isPointInRect(x: number, y: number, rect: DOMRect, pad = 0): boolean {
  return (
    x >= rect.left - pad &&
    x <= rect.right + pad &&
    y >= rect.top - pad &&
    y <= rect.bottom + pad
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// Fixed mixed layout like a real printed Advent calendar so kids hunt for each door number
const MIXED_DOOR_ORDER = [
  14, 3, 21, 8, 17, 1,
  23, 11, 5, 19, 12, 24,
  2, 16, 9, 20, 6, 15,
  22, 4, 18, 10, 7, 13,
];

const DOOR_COVER_POKEMON: Record<number, { id: number; fallbackId?: number; heightM: number }> = {
  1: { id: 25, heightM: 0.4 }, // Pikachu
  2: { id: 1, heightM: 0.7 }, // Bulbasaur
  3: { id: 133, heightM: 0.3 }, // Eevee
  4: { id: 393, heightM: 0.4 }, // Piplup
  5: { id: 4, heightM: 0.6 }, // Charmander
  6: { id: 225, heightM: 0.9 }, // Delibird (St. Nicholas!)
  7: { id: 7, heightM: 0.5 }, // Squirtle
  8: { id: 10103, fallbackId: 37, heightM: 0.6 }, // Alolan Vulpix
  9: { id: 175, heightM: 0.3 }, // Togepi
  10: { id: 363, heightM: 0.8 }, // Spheal
  11: { id: 39, heightM: 0.5 }, // Jigglypuff
  12: { id: 613, heightM: 0.5 }, // Cubchoo
  13: { id: 131, heightM: 2.5 }, // Lapras
  14: { id: 10102, fallbackId: 28, heightM: 1.2 }, // Alolan Sandslash
  15: { id: 143, heightM: 2.1 }, // Snorlax
  16: { id: 872, heightM: 0.3 }, // Snom
  17: { id: 234, heightM: 1.4 }, // Stantler
  18: { id: 471, heightM: 0.8 }, // Glaceon
  19: { id: 172, heightM: 0.3 }, // Pichu
  20: { id: 974, heightM: 1.2 }, // Cetoddle
  21: { id: 447, heightM: 0.7 }, // Riolu
  22: { id: 728, heightM: 0.4 }, // Popplio
  23: { id: 151, heightM: 0.4 }, // Mew
  24: { id: 385, heightM: 0.3 }, // Jirachi
};

// Combine official Pokédex height with continuous perspective scaling (big front -> small back)
function getSpatialHeightPx(
  heightM: number,
  bottom: number,
  depth: 'sky' | 'back' | 'front',
): number {
  const realBase = Math.max(84, Math.min(255, 50 + Math.sqrt(heightM) * 130));
  if (depth === 'sky') {
    return Math.round(realBase * 0.72);
  }
  const depthT = clamp((bottom - 6) / 260, 0, 1);
  const perspective = 1.22 - depthT * 0.76; // 1.22x close front -> 0.46x far hills
  return Math.round(realBase * perspective);
}

// Spread all 24 Pokémon across 4 vertical snowfield tiers + 1 starry sky layer
const FLOOR_SPOTS: Record<
  number,
  { left: number; bottom: number; depth: 'sky' | 'back' | 'front'; flip?: boolean }
> = {
  // Row 1 — Closest Foreground (biggest, brightest buddies)
  1: { left: 9, bottom: 14, depth: 'front' }, // Pikachu
  2: { left: 29, bottom: 6, depth: 'front', flip: true }, // Bulbasaur
  4: { left: 51, bottom: 10, depth: 'front', flip: true }, // Piplup
  7: { left: 72, bottom: 8, depth: 'front' }, // Squirtle
  9: { left: 91, bottom: 18, depth: 'front' }, // Togepi
  // Row 2 — Lower-Mid Snow Meadow
  11: { left: 6, bottom: 102, depth: 'front' }, // Jigglypuff
  19: { left: 19, bottom: 78, depth: 'front' }, // Pichu
  3: { left: 40, bottom: 72, depth: 'front' }, // Eevee
  5: { left: 62, bottom: 82, depth: 'front' }, // Charmander
  16: { left: 82, bottom: 76, depth: 'front', flip: true }, // Snom
  // Row 3 — Upper-Mid Snow Meadow
  20: { left: 15, bottom: 158, depth: 'front' }, // Cetoddle
  12: { left: 28, bottom: 142, depth: 'front', flip: true }, // Cubchoo
  21: { left: 50, bottom: 148, depth: 'front', flip: true }, // Riolu
  22: { left: 71, bottom: 138, depth: 'front' }, // Popplio
  8: { left: 90, bottom: 146, depth: 'front', flip: true }, // Alolan Vulpix
  // Row 4 — Far Snowy Hills (smaller, softer atmospheric haze behind the snowdrift crest)
  10: { left: 8, bottom: 256, depth: 'back', flip: true }, // Spheal
  14: { left: 24, bottom: 222, depth: 'back', flip: true }, // Alolan Sandslash
  13: { left: 41, bottom: 208, depth: 'back' }, // Lapras
  15: { left: 61, bottom: 214, depth: 'back' }, // Snorlax
  17: { left: 78, bottom: 246, depth: 'back' }, // Stantler
  18: { left: 92, bottom: 232, depth: 'back', flip: true }, // Glaceon
  // Sky Flyers — hovering gently in the starry night sky
  6: { left: 28, bottom: 355, depth: 'sky', flip: true }, // Delibird (Ice/Flying)
  23: { left: 54, bottom: 395, depth: 'sky', flip: true }, // Mew (Psychic flyer)
  24: { left: 74, bottom: 375, depth: 'sky' }, // Jirachi (starry sky floater)
};

export function HolidayView({
  phase,
  openedAdventDoors,
  onOpenDoor,
  treeOrnaments,
  treeLightsOn,
  onAddOrnament,
  onMoveOrnament,
  onRemoveOrnament,
  onClearTree,
  onAutoDecorate,
  onToggleLights,
  lang,
  soundEnabled,
  onGoToFeed,
}: HolidayViewProps) {
  const t = TRANSLATIONS[lang];
  const maxOpenableDoor = getMaxOpenableDoor(new Date());
  const [selectedTreat, setSelectedTreat] = useState<Treat | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [shakingDoor, setShakingDoor] = useState<number | null>(null);
  const [recentlyOpenedDoors, setRecentlyOpenedDoors] = useState<number[]>([]);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [overTarget, setOverTarget] = useState<'none' | 'tree' | 'bin'>('none');
  const treeCanvasRef = useRef<HTMLDivElement | null>(null);
  const trashBinRef = useRef<HTMLDivElement | null>(null);
  const fadeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      fadeTimersRef.current.forEach((id) => window.clearTimeout(id));
      fadeTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const binRect = trashBinRef.current?.getBoundingClientRect();
      const treeRect = treeCanvasRef.current?.getBoundingClientRect();
      let nextTarget: 'none' | 'tree' | 'bin' = 'none';
      if (dragState.source === 'placed' && binRect && isPointInRect(e.clientX, e.clientY, binRect, 18)) {
        nextTarget = 'bin';
      } else if (treeRect && isPointInRect(e.clientX, e.clientY, treeRect, 0)) {
        nextTarget = 'tree';
      }
      setOverTarget(nextTarget);
      setDragState((prev) => (prev ? { ...prev, clientX: e.clientX, clientY: e.clientY } : null));
    };

    const handleUp = (e: PointerEvent) => {
      const binRect = trashBinRef.current?.getBoundingClientRect();
      const treeRect = treeCanvasRef.current?.getBoundingClientRect();

      if (dragState.source === 'placed' && binRect && isPointInRect(e.clientX, e.clientY, binRect, 18)) {
        playCloseSound(soundEnabled);
        onRemoveOrnament(dragState.id);
      } else if (treeRect && isPointInRect(e.clientX, e.clientY, treeRect, 0)) {
        const rawX = ((e.clientX - treeRect.left) / treeRect.width) * 100;
        const rawY = ((e.clientY - treeRect.top) / treeRect.height) * 100;
        const x = Math.round(clamp(rawX, 8, 92) * 10) / 10;
        const y = Math.round(clamp(rawY, 8, 94) * 10) / 10;
        playOrnamentSound(soundEnabled);
        if (dragState.source === 'tray') {
          onAddOrnament({ kind: dragState.kind, x, y });
        } else {
          onMoveOrnament(dragState.id, x, y);
        }
      }

      setDragState(null);
      setOverTarget('none');
    };

    const handleCancel = () => {
      setDragState(null);
      setOverTarget('none');
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
    };
  }, [dragState, onAddOrnament, onMoveOrnament, onRemoveOrnament, soundEnabled]);

  const handleDoorClick = (door: number) => {
    const treat = ADVENT_TREATS.find((item) => item.adventDoor === door);
    if (!treat) return;

    const alreadyOpen = openedAdventDoors.includes(door);
    if (alreadyOpen) {
      const cover = DOOR_COVER_POKEMON[door] ?? { id: door };
      playPokemonCry({ id: cover.id, fallbackId: cover.fallbackId, mood: 'happy', enabled: soundEnabled });
      setLockedMessage(null);
      setSelectedTreat(treat);
      return;
    }

    if (door > maxOpenableDoor) {
      playMissSound(soundEnabled);
      setSelectedTreat(null);
      setLockedMessage(t.doorLockedHint(door));
      setShakingDoor(door);
      window.setTimeout(() => setShakingDoor(null), 500);
      return;
    }

    const newlyOpened = onOpenDoor(door);
    if (newlyOpened) {
      playHolidayDoorSound(soundEnabled);
      setRecentlyOpenedDoors((prev) => (prev.includes(door) ? prev : [...prev, door]));
      const timerId = window.setTimeout(() => {
        setRecentlyOpenedDoors((prev) => prev.filter((d) => d !== door));
        const cover = DOOR_COVER_POKEMON[door] ?? { id: door };
        playPokemonCry({ id: cover.id, fallbackId: cover.fallbackId, mood: 'normal', enabled: soundEnabled });
      }, 2200);
      fadeTimersRef.current.push(timerId);
    }
    setLockedMessage(null);
    setSelectedTreat(treat);
  };

  const startTrayDrag = (kind: TreeOrnamentKind) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    playClickSound(soundEnabled);
    setDragState({ source: 'tray', kind, clientX: e.clientX, clientY: e.clientY });
    setOverTarget('none');
  };

  const startPlacedDrag = (ornament: PlacedOrnament) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    playClickSound(soundEnabled);
    setDragState({
      source: 'placed',
      id: ornament.id,
      kind: ornament.kind,
      clientX: e.clientX,
      clientY: e.clientY,
    });
    setOverTarget('none');
  };

  const fadedDoors = openedAdventDoors.filter((door) => !recentlyOpenedDoors.includes(door));

  const renderFloorPokemon = (layer: 'sky' | 'back' | 'front') =>
    fadedDoors
      .filter((door) => (FLOOR_SPOTS[door]?.depth ?? 'front') === layer)
      .map((door) => {
        const cover = DOOR_COVER_POKEMON[door] ?? { id: door, heightM: 0.6 };
        const spot = FLOOR_SPOTS[door] ?? { left: 50, bottom: 16, depth: 'front' as const };
        const px = getSpatialHeightPx(cover.heightM, spot.bottom, spot.depth);
        const isSky = spot.depth === 'sky';
        const depthClass = isSky
          ? 'depth-sky'
          : spot.depth === 'back'
            ? 'depth-back'
            : spot.bottom >= 70
              ? 'depth-mid'
              : 'depth-front';
        const treat = ADVENT_TREATS.find((item) => item.adventDoor === door);
        const name = treat ? (lang === 'de' ? treat.nameDe : treat.nameEn) : `Door ${door}`;
        return (
          <div
            key={`floor-${door}`}
            className={`floor-pokemon-slot ${depthClass}`}
            style={{
              left: `${spot.left}%`,
              bottom: `${spot.bottom}px`,
              zIndex: isSky ? 10 : Math.round(400 - spot.bottom),
            }}
          >
            {!isSky && (
              <div
                className="floor-pokemon-cast-shadow"
                style={{ width: `${px}px`, height: `${px}px` }}
                aria-hidden="true"
              >
                <PokemonArtwork
                  id={cover.id}
                  fallbackId={cover.fallbackId}
                  name=""
                  className="floor-pokemon-shadow-img"
                  style={{
                    width: `${px}px`,
                    height: `${px}px`,
                    transform: spot.flip ? 'scaleX(-1)' : undefined,
                  }}
                />
              </div>
            )}
            <div
              className="floor-pokemon-body"
              style={isSky ? { animationDelay: `${(door % 3) * 0.8}s` } : undefined}
            >
              <PokemonArtwork
                id={cover.id}
                fallbackId={cover.fallbackId}
                name={name}
                className="floor-pokemon-img"
                style={{
                  width: `${px}px`,
                  height: `${px}px`,
                  transform: spot.flip ? 'scaleX(-1)' : undefined,
                }}
              />
            </div>
          </div>
        );
      });

  if (phase === 'tree') {
    const isDraggingPlaced = dragState?.source === 'placed';
    return (
      <div className="holiday-view">
        <section className="holiday-header-card tree-header">
          <div className="holiday-header-copy">
            <ChristmasTreeTabIcon className="holiday-hero-icon" />
            <div>
              <h2>{t.treeTitle}</h2>
              <p>{t.treeSubtitle}</p>
            </div>
          </div>
        </section>

        <div className="tree-layout-grid">
          <section className="tree-stage-card">
            <div
              ref={treeCanvasRef}
              className={`tree-canvas ${overTarget === 'tree' ? 'drop-active' : ''}`}
              role="application"
              aria-label={t.tapTreeHint}
            >
              <svg viewBox="0 0 100 100" className="tree-svg" aria-hidden="true">
                {/* Snowy ground */}
                <ellipse cx="50" cy="91" rx="44" ry="8" fill="#e0f2fe" />
                <ellipse cx="50" cy="92" rx="38" ry="6" fill="#ffffff" />
                {/* Trunk */}
                <rect x="44" y="76" width="12" height="15" rx="2.5" fill="#92400e" />
                {/* Bare tree layers */}
                <path d="M50 38 14 82h72L50 38Z" fill="#14532d" />
                <path d="M50 26 19 64h62L50 26Z" fill="#15803d" />
                <path d="M50 15 26 44h48L50 15Z" fill="#16a34a" />
              </svg>

              {treeOrnaments.map((ornament) => {
                const isGarland = ornament.kind === 'garland-gold' || ornament.kind === 'garland-red';
                const isLight = ornament.kind === 'light';
                const isBeingDragged = dragState?.source === 'placed' && dragState.id === ornament.id;
                const garlandWidth = Math.round(Math.max(24, Math.min(70, (ornament.y - 10) * 0.92)));
                return (
                  <button
                    key={ornament.id}
                    type="button"
                    className={`placed-ornament ${isGarland ? 'is-garland' : ''} ${isBeingDragged ? 'dragging-source' : ''} ${isLight ? (treeLightsOn ? 'light-on' : 'light-off') : ''}`}
                    style={{
                      left: `${ornament.x}%`,
                      top: `${ornament.y}%`,
                      width: isGarland ? `${garlandWidth}%` : undefined,
                    }}
                    onPointerDown={startPlacedDrag(ornament)}
                    aria-label={t.removeOrnamentHint}
                  >
                    <TreeOrnamentSvg
                      kind={ornament.kind}
                      placed={isGarland}
                      className="placed-ornament-svg"
                    />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="ornament-panel-card">
            <div className="ornament-tray" aria-label={t.pickOrnamentHint}>
              {ORNAMENT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="ornament-pick-btn"
                  onPointerDown={startTrayDrag(kind)}
                  aria-label={kind}
                >
                  <TreeOrnamentSvg kind={kind} className="ornament-pick-svg" />
                </button>
              ))}
            </div>

            <div
              ref={trashBinRef}
              className={`tree-trash-zone ${isDraggingPlaced ? 'drop-ready' : ''} ${overTarget === 'bin' ? 'drop-hover' : ''}`}
              aria-label={t.trashBinLabel}
            >
              <TrashBinIcon open={overTarget === 'bin'} className="tree-trash-icon" />
              <span className="tree-trash-label">{t.trashBinLabel}</span>
            </div>

            <div className="tree-action-row">
              <button
                type="button"
                className="tree-icon-action-btn action-magic"
                onClick={() => {
                  playShinySound(soundEnabled);
                  onAutoDecorate();
                }}
              >
                <MagicWandIcon className="tree-action-svg" />
                <span>{t.autoDecorateBtn}</span>
              </button>

              <button
                type="button"
                className={`tree-icon-action-btn action-lights ${treeLightsOn ? 'lights-active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  onToggleLights();
                }}
                aria-pressed={treeLightsOn}
              >
                <LightBulbIcon on={treeLightsOn} className="tree-action-svg" />
                <span>{treeLightsOn ? t.lightsOffBtn : t.lightsOnBtn}</span>
              </button>

              <button
                type="button"
                className="tree-icon-action-btn action-clear"
                onClick={() => {
                  playCloseSound(soundEnabled);
                  onClearTree();
                }}
                disabled={treeOrnaments.length === 0}
              >
                <PlainTreeIcon className="tree-action-svg" />
                <span>{t.clearTreeBtn}</span>
              </button>
            </div>
          </section>
        </div>

        {dragState && (
          <div
            className="tree-drag-ghost"
            style={{ left: `${dragState.clientX}px`, top: `${dragState.clientY}px` }}
            aria-hidden="true"
          >
            <TreeOrnamentSvg
              kind={dragState.kind}
              className="tree-drag-ghost-svg"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="holiday-view advent-scene">
      <div className="advent-fullpage-bg" aria-hidden="true">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="advent-scene-svg"
        >
          <defs>
            <linearGradient id="adventSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#070d1f" />
              <stop offset="28%" stopColor="#122352" />
              <stop offset="68%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#bae6fd" />
            </linearGradient>
            <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#fde047" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1440" height="900" fill="url(#adventSky)" />
          <circle cx="1320" cy="245" r="110" fill="url(#moonGlow)" />
          <circle cx="1320" cy="245" r="42" fill="#fef9c3" />
          <circle cx="120" cy="90" r="3.2" fill="#fef08a" opacity="0.9" />
          <circle cx="320" cy="60" r="2.6" fill="#ffffff" opacity="0.85" />
          <circle cx="540" cy="95" r="3.2" fill="#fde047" opacity="0.9" />
          <circle cx="780" cy="52" r="2.6" fill="#ffffff" opacity="0.8" />
          <circle cx="980" cy="88" r="3" fill="#fef08a" opacity="0.9" />
          <circle cx="1110" cy="175" r="2.5" fill="#ffffff" opacity="0.7" />
          <circle cx="220" cy="210" r="2.5" fill="#bae6fd" opacity="0.75" />
          <path d="M0 535 Q 320 480 680 530 T 1440 500 L 1440 900 L 0 900 Z" fill="#dbeafe" opacity="0.58" />
          <g fill="#064e3b" opacity="0.88">
            <polygon points="75,615 28,615 52,528" />
            <polygon points="135,622 72,622 104,505" />
            <polygon points="198,628 148,628 173,544" />
            <polygon points="1250,620 1192,620 1221,515" />
            <polygon points="1325,616 1256,616 1290,498" />
            <polygon points="1405,626 1348,626 1376,535" />
          </g>
        </svg>

        <div className="advent-floor-pokemon floor-layer-sky">
          {renderFloorPokemon('sky')}
        </div>

        <div className="advent-floor-pokemon floor-layer-back">
          {renderFloorPokemon('back')}
        </div>

        <svg
          viewBox="0 0 1440 235"
          preserveAspectRatio="none"
          className="advent-snow-ridge"
        >
          <defs>
            <linearGradient id="snowRidgeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#eff6ff" stopOpacity="0.96" />
              <stop offset="45%" stopColor="#e0f2fe" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#dbeafe" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            d="M0 52 Q 280 28 560 62 T 1080 38 T 1440 54 L 1440 235 L 0 235 Z"
            fill="url(#snowRidgeGrad)"
          />
          <path
            d="M0 84 Q 360 56 720 88 T 1440 72 L 1440 235 L 0 235 Z"
            fill="#f8fafc"
            opacity="0.88"
          />
        </svg>

        <div className="advent-floor-pokemon floor-layer-front">
          {renderFloorPokemon('front')}
        </div>

        <div className="advent-snow-layer">
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              className="advent-snow-dot"
              style={{
                left: `${(i * 17 + 4) % 100}%`,
                animationDelay: `${(i % 8) * 0.75}s`,
                animationDuration: `${7 + (i % 5) * 1.4}s`,
                width: `${4 + (i % 3) * 3}px`,
                height: `${4 + (i % 3) * 3}px`,
              }}
            />
          ))}
        </div>
      </div>

      <section className="holiday-header-card advent-header">
        <div className="holiday-header-copy">
          <AdventTabIcon className="holiday-hero-icon" />
          <div>
            <h2>{t.adventTitle}</h2>
            <p>{t.adventSubtitle}</p>
          </div>
        </div>
        <div className="holiday-header-actions">
          <span className="status-badge ready">
            {t.unlockedCountLabel(openedAdventDoors.length)}
          </span>
        </div>
      </section>

      {selectedTreat && (
        <section className="advent-reveal-card" role="status" aria-live="polite">
          <div className="advent-reveal-icon">
            <TreatIcon treatId={selectedTreat.id} iconKind={selectedTreat.iconKind} />
          </div>
          <div className="advent-reveal-copy">
            <strong>
              {t.doorUnlockedBanner(
                selectedTreat.adventDoor ?? 1,
                lang === 'de' ? selectedTreat.nameDe : selectedTreat.nameEn,
              )}
            </strong>
            <span>
              {lang === 'de' ? selectedTreat.reactionDe : selectedTreat.reactionEn}
            </span>
          </div>
          <button type="button" className="btn-primary icon-btn-inline" onClick={onGoToFeed}>
            <FeedTabIcon className="btn-inline-icon" />
            <span>{t.feedNewTreatBtn}</span>
          </button>
        </section>
      )}

      {lockedMessage && (
        <div className="inline-error advent-locked-banner" role="alert">
          <LockIcon className="inline-icon" />
          <span>{lockedMessage}</span>
        </div>
      )}

      <div className="advent-board">
        <svg
          viewBox="0 0 1120 68"
          preserveAspectRatio="xMidYMid meet"
          className="advent-garland-svg"
          aria-hidden="true"
        >
          <path
            d="M0 14 Q 280 54 560 14 Q 840 54 1120 14"
            fill="none"
            stroke="#fde047"
            strokeWidth="2.8"
            opacity="0.88"
          />
          <g transform="translate(140,29)">
            <circle r="13" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
            <path d="M-13 0a13 13 0 0 0 26 0Z" fill="#ffffff" />
            <line x1="-13" y1="0" x2="13" y2="0" stroke="#1e293b" strokeWidth="2.4" />
            <circle r="4" fill="#fde047" stroke="#1e293b" strokeWidth="1.9" />
          </g>
          <g transform="translate(420,29)">
            <circle r="12" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
            <path d="M-12 0a12 12 0 0 0 24 0Z" fill="#ffffff" />
            <line x1="-12" y1="0" x2="12" y2="0" stroke="#1e293b" strokeWidth="2.3" />
            <circle r="3.8" fill="#fef08a" stroke="#1e293b" strokeWidth="1.9" />
          </g>
          <g transform="translate(700,29)">
            <circle r="13" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
            <path d="M-13 0a13 13 0 0 0 26 0Z" fill="#ffffff" />
            <line x1="-13" y1="0" x2="13" y2="0" stroke="#1e293b" strokeWidth="2.4" />
            <circle r="4" fill="#38bdf8" stroke="#1e293b" strokeWidth="1.9" />
          </g>
          <g transform="translate(980,29)">
            <circle r="12" fill="#eab308" stroke="#ffffff" strokeWidth="2" />
            <path d="M-12 0a12 12 0 0 0 24 0Z" fill="#ffffff" />
            <line x1="-12" y1="0" x2="12" y2="0" stroke="#1e293b" strokeWidth="2.2" />
            <circle r="3.6" fill="#fde047" stroke="#1e293b" strokeWidth="1.8" />
          </g>
        </svg>
        <section className="advent-grid">
          {MIXED_DOOR_ORDER.map((door) => {
            const treat = ADVENT_TREATS.find((item) => item.adventDoor === door);
            if (!treat) return null;
            const cover = DOOR_COVER_POKEMON[door] ?? { id: door };
            const isOpen = openedAdventDoors.includes(door);
            const isJustOpened = isOpen && recentlyOpenedDoors.includes(door);
            const isFadedAway = isOpen && !isJustOpened;
            const isUnlocked = door <= maxOpenableDoor;
            const isShaking = shakingDoor === door;
            const name = lang === 'de' ? treat.nameDe : treat.nameEn;

            return (
              <button
                key={treat.id}
                type="button"
                className={`advent-door ${isFadedAway ? 'faded-away' : isJustOpened ? 'opened just-opened' : isUnlocked ? 'ready' : 'locked'} ${isShaking ? 'shake' : ''} ${door === 24 ? 'door-24' : ''}`}
                onClick={() => handleDoorClick(door)}
                aria-label={`${t.adventBadgeLabel} ${door}${isOpen ? `: ${name}` : ''}`}
              >
                {!isFadedAway && <span className="door-number">{door}</span>}
                {!isOpen && (
                  <span className="door-status-corner" aria-hidden="true">
                    {isUnlocked ? (
                      <SparkleIcon className="door-sparkle" />
                    ) : (
                      <LockIcon className="door-lock-icon" />
                    )}
                  </span>
                )}
                {isJustOpened ? (
                  <>
                    <TreatIcon treatId={treat.id} iconKind={treat.iconKind} />
                    <span className="door-treat-name">{name}</span>
                  </>
                ) : isFadedAway ? null : (
                  <PokemonArtwork
                    id={cover.id}
                    fallbackId={cover.fallbackId}
                    name={`${t.adventBadgeLabel} ${door}`}
                    className="door-pokemon-img"
                    lazy
                  />
                )}
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
