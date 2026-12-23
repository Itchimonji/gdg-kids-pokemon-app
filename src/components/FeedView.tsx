import { useEffect, useMemo, useRef, useState } from 'react';
import { ADVENT_TREATS } from '../data/adventTreats';
import { TRANSLATIONS } from '../data/i18n';
import { TREATS } from '../data/treats';
import type { EvolutionEvent, Lang, PokemonCareState, PokemonEntry, Treat } from '../types';
import {
  TYPE_COLORS,
  formatDexNumber,
  getFormTagLabel,
  getPokemonDisplayName,
} from '../utils/pokemonAssets';
import {
  playClickSound,
  playCloseSound,
  playLevelDownSound,
  playLevelUpSound,
  playPetSound,
  playPlaySound,
  playPokemonCry,
  playSelectSound,
  playShinySound,
  playTreatSound,
  speakPokemonName,
  speakText,
} from '../utils/sound';
import {
  ChevronIcon,
  EvoSparkIcon,
  FeedTabIcon,
  GridIcon,
  HeartIcon,
  LevelDownIcon,
  MoodIcon,
  PetHandIcon,
  PlayToyIcon,
  ResetLevelIcon,
  SparkleIcon,
  SpeakerIcon,
  StarIcon,
  TreatIcon,
  UndoIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';
import { TypeChip } from './TypeChip';

interface FeedViewProps {
  pokemonList: PokemonEntry[];
  activePokemon: PokemonEntry;
  activeFormId: number | null;
  activeShiny: boolean;
  care: PokemonCareState;
  buddyIds: number[];
  openedAdventDoors: number[];
  evolutionSchedule: Record<number, number>;
  nowMs: number;
  recentEvolution: EvolutionEvent | null;
  onDismissEvolution: () => void;
  lang: Lang;
  soundEnabled: boolean;
  onSelectPokemon: (id: number, formId?: number | null, shiny?: boolean) => void;
  onRemoveBuddy: (id: number) => void;
  onRestoreBuddy: (id: number, index: number) => void;
  onSelectForm: (formId: number | null) => void;
  onToggleShiny: () => void;
  onFeedPokemon: (id: number, treat: Treat) => { leveledUp: boolean };
  onPetPokemon: (id: number) => { leveledUp: boolean };
  onPlayPokemon: (id: number) => void;
  onLevelDownPokemon: (id: number) => boolean;
  onResetLevelPokemon: (id: number) => void;
}

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface BurstParticle {
  id: number;
  x: number;
  y: number;
  kind: 'heart' | 'star' | 'spark';
  color: string;
}

const LEVELUP_SPARKLES: Array<{
  left: string;
  top: string;
  delay: string;
  size: number;
  color: string;
}> = [
  { left: '16%', top: '18%', delay: '0s', size: 28, color: '#facc15' },
  { left: '80%', top: '16%', delay: '0.12s', size: 26, color: '#fde047' },
  { left: '10%', top: '52%', delay: '0.24s', size: 20, color: '#38bdf8' },
  { left: '86%', top: '50%', delay: '0.08s', size: 24, color: '#fb7185' },
  { left: '26%', top: '8%', delay: '0.18s', size: 18, color: '#ffffff' },
  { left: '70%', top: '10%', delay: '0.28s', size: 20, color: '#4ade80' },
  { left: '22%', top: '76%', delay: '0.2s', size: 22, color: '#facc15' },
  { left: '76%', top: '74%', delay: '0.05s', size: 20, color: '#38bdf8' },
];

export function FeedView({
  pokemonList,
  activePokemon,
  activeFormId,
  activeShiny,
  care,
  buddyIds,
  openedAdventDoors,
  evolutionSchedule,
  nowMs,
  recentEvolution,
  onDismissEvolution,
  lang,
  soundEnabled,
  onSelectPokemon,
  onRemoveBuddy,
  onRestoreBuddy,
  onSelectForm,
  onToggleShiny,
  onFeedPokemon,
  onPetPokemon,
  onPlayPokemon,
  onLevelDownPokemon,
  onResetLevelPokemon,
}: FeedViewProps) {
  const t = TRANSLATIONS[lang];
  const [speech, setSpeech] = useState<string>(t.idleLines[0]);
  const [animMode, setAnimMode] = useState<'idle' | 'eat' | 'levelup' | 'play' | 'leveldown' | 'pet'>('idle');
  const [particles, setParticles] = useState<BurstParticle[]>([]);
  const [showLevelToast, setShowLevelToast] = useState(false);
  const [showAllBuddies, setShowAllBuddies] = useState(false);
  const [isPetting, setIsPetting] = useState(false);
  const [removedBuddyUndo, setRemovedBuddyUndo] = useState<{
    buddy: PokemonEntry;
    index: number;
  } | null>(null);
  const [pendingRemoveBuddy, setPendingRemoveBuddy] = useState<PokemonEntry | null>(null);
  const [treatFilter, setTreatFilter] = useState<'all' | 'standard' | 'advent'>('all');
  const [draggingTreatId, setDraggingTreatId] = useState<string | null>(null);
  const [isDropOverStage, setIsDropOverStage] = useState(false);
  const timerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const particleIdRef = useRef(0);
  const lastPetPosRef = useRef<{ x: number; y: number } | null>(null);
  const strokeDistRef = useRef(0);
  const lastPetTimeRef = useRef(0);
  const petStreakRef = useRef(0);

  useEffect(() => {
    setSpeech(t.idleLines[activePokemon.id % t.idleLines.length]);
    setAnimMode('idle');
    setShowLevelToast(false);
  }, [activePokemon.id, lang, t.idleLines]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!pendingRemoveBuddy) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingRemoveBuddy(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingRemoveBuddy]);

  const handleConfirmRemoveBuddy = () => {
    const buddy = pendingRemoveBuddy;
    if (!buddy) return;
    const idx = Math.max(0, buddyIds.indexOf(buddy.id));
    setPendingRemoveBuddy(null);
    playCloseSound(soundEnabled);
    onRemoveBuddy(buddy.id);
    setRemovedBuddyUndo({ buddy, index: idx });
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setRemovedBuddyUndo(null);
      undoTimerRef.current = null;
    }, 5500);
  };

  const allBuddies = useMemo(() => {
    return buddyIds
      .map((id) => pokemonList.find((p) => p.id === id))
      .filter((p): p is PokemonEntry => Boolean(p));
  }, [buddyIds, pokemonList]);

  const unlockedAdventTreats = useMemo(() => {
    return ADVENT_TREATS.filter((treat) =>
      typeof treat.adventDoor === 'number' && openedAdventDoors.includes(treat.adventDoor),
    ).sort((a, b) => (a.adventDoor ?? 0) - (b.adventDoor ?? 0));
  }, [openedAdventDoors]);

  const availableTreats = useMemo(() => {
    return [...TREATS, ...unlockedAdventTreats];
  }, [unlockedAdventTreats]);

  const displayedTreats = useMemo(() => {
    if (unlockedAdventTreats.length === 0 || treatFilter === 'all') return availableTreats;
    if (treatFilter === 'standard') return TREATS;
    return unlockedAdventTreats;
  }, [availableTreats, unlockedAdventTreats, treatFilter]);

  const evoFrom = recentEvolution
    ? pokemonList.find((p) => p.id === recentEvolution.fromId) ?? null
    : null;
  const evoTo = recentEvolution
    ? pokemonList.find((p) => p.id === recentEvolution.toId) ?? null
    : null;

  const visibleBuddies = showAllBuddies ? allBuddies : allBuddies.slice(0, 8);
  const hiddenBuddies = allBuddies.slice(8);
  const hiddenCount = hiddenBuddies.length;
  const previewBuddies = hiddenBuddies.slice(0, 3);

  const activeForm =
    activeFormId !== null
      ? activePokemon.forms?.find((f) => f.formId === activeFormId) ?? null
      : null;

  const activeTypes = activeForm ? activeForm.types : activePokemon.types;
  const primaryType = activeTypes[0] || 'electric';
  const stageAccent = TYPE_COLORS[primaryType] || '#38bdf8';
  const artworkId = activeForm ? activeForm.formId : activePokemon.id;

  const spawnParticles = (count: number, colors: string[]) => {
    const next: BurstParticle[] = Array.from({ length: count }, (_, idx) => {
      particleIdRef.current += 1;
      const angle = (Math.PI * 2 * idx) / count + Math.random() * 0.4;
      const distance = 75 + Math.random() * 55;
      return {
        id: particleIdRef.current,
        x: Math.round(Math.cos(angle) * distance),
        y: Math.round(Math.sin(angle) * distance - 20),
        kind: idx % 3 === 0 ? 'heart' : idx % 3 === 1 ? 'star' : 'spark',
        color: colors[idx % colors.length],
      };
    });
    setParticles(next);
    window.setTimeout(() => setParticles([]), 900);
  };

  const handleFeed = (treat: Treat) => {
    const { leveledUp } = onFeedPokemon(activePokemon.id, treat);
    setSpeech(lang === 'de' ? treat.reactionDe : treat.reactionEn);

    if (leveledUp) {
      playLevelUpSound(soundEnabled);
      setAnimMode('levelup');
      setShowLevelToast(true);
      setSpeech(`${t.levelUpToast} ${t.levelLabel} ${care.level + 1}!`);
      spawnParticles(18, ['#facc15', '#fde047', '#fb7185', '#38bdf8', '#4ade80', '#ffffff']);
      window.setTimeout(() => {
        playPokemonCry({
          id: artworkId,
          fallbackId: activePokemon.id,
          primaryType,
          mood: 'happy',
          enabled: soundEnabled,
        });
      }, 280);
    } else {
      playTreatSound(soundEnabled, treat.id);
      setAnimMode('eat');
      spawnParticles(8, [treat.color, '#fb7185', '#facc15']);
      window.setTimeout(() => {
        playPokemonCry({
          id: artworkId,
          fallbackId: activePokemon.id,
          primaryType,
          mood: 'happy',
          enabled: soundEnabled,
        });
      }, 140);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
      setShowLevelToast(false);
    }, leveledUp ? 1700 : 950);
  };

  const handlePlay = () => {
    onPlayPokemon(activePokemon.id);
    playPlaySound(soundEnabled);
    playPokemonCry({
      id: artworkId,
      fallbackId: activePokemon.id,
      primaryType,
      mood: 'playful',
      enabled: soundEnabled,
    });
    const line = t.playLines[Math.floor(Math.random() * t.playLines.length)];
    setSpeech(line);
    setAnimMode('play');
    spawnParticles(9, ['#38bdf8', '#facc15', '#4ade80']);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
    }, 950);
  };

  const handleLevelDown = () => {
    if (care.level <= 1) return;
    onLevelDownPokemon(activePokemon.id);
    playLevelDownSound(soundEnabled);
    playPokemonCry({
      id: artworkId,
      fallbackId: activePokemon.id,
      primaryType,
      mood: 'sad',
      enabled: soundEnabled,
    });
    const line = t.levelDownLines[Math.floor(Math.random() * t.levelDownLines.length)];
    setSpeech(line);
    setAnimMode('leveldown');
    setShowLevelToast(false);
    spawnParticles(8, ['#6366f1', '#38bdf8', '#a5b4fc']);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
    }, 900);
  };

  const handleResetLevel = () => {
    if (care.level <= 1) return;
    onResetLevelPokemon(activePokemon.id);
    playLevelDownSound(soundEnabled);
    playPokemonCry({
      id: artworkId,
      fallbackId: activePokemon.id,
      primaryType,
      mood: 'sad',
      enabled: soundEnabled,
    });
    setSpeech(t.levelResetLine);
    setAnimMode('leveldown');
    setShowLevelToast(false);
    spawnParticles(10, ['#6366f1', '#38bdf8', '#c4b5fd']);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
    }, 950);
  };

  const triggerPetTick = () => {
    const now = Date.now();
    if (now - lastPetTimeRef.current < 280) return;
    lastPetTimeRef.current = now;

    const { leveledUp } = onPetPokemon(activePokemon.id);
    const streak = petStreakRef.current;
    petStreakRef.current = (streak + 1) % 5;

    if (leveledUp) {
      playLevelUpSound(soundEnabled);
      setAnimMode('levelup');
      setShowLevelToast(true);
      setSpeech(`${t.levelUpToast} ${t.levelLabel} ${care.level + 1}!`);
      spawnParticles(18, ['#facc15', '#fde047', '#fb7185', '#38bdf8', '#4ade80', '#ffffff']);
      playPokemonCry({
        id: artworkId,
        fallbackId: activePokemon.id,
        primaryType,
        mood: 'happy',
        enabled: soundEnabled,
      });
    } else {
      playPetSound(soundEnabled, streak);
      playPokemonCry({
        id: artworkId,
        fallbackId: activePokemon.id,
        primaryType,
        mood: 'cozy',
        enabled: soundEnabled,
        throttleMs: 1600,
      });
      const line = t.petLines[streak % t.petLines.length];
      setSpeech(line);
      setAnimMode('pet');
      spawnParticles(6, ['#fb7185', '#f472b6', '#fda4af']);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
      setShowLevelToast(false);
      setIsPetting(false);
    }, leveledUp ? 1700 : 750);
  };

  const handlePetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lastPetPosRef.current;
    lastPetPosRef.current = { x: e.clientX, y: e.clientY };
    if (!prev) return;

    const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
    strokeDistRef.current += dist;
    if (strokeDistRef.current >= 75) {
      strokeDistRef.current = 0;
      setIsPetting(true);
      triggerPetTick();
    }
  };

  const handlePetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPetPosRef.current = { x: e.clientX, y: e.clientY };
    strokeDistRef.current = 0;
    setIsPetting(true);
    triggerPetTick();
  };

  const handlePetPointerLeave = () => {
    lastPetPosRef.current = null;
    strokeDistRef.current = 0;
    setIsPetting(false);
  };

  const displayName = activeForm
    ? lang === 'de'
      ? activeForm.nameDe
      : activeForm.nameEn
    : getPokemonDisplayName(activePokemon, lang);
  const altName = activeForm
    ? lang === 'de'
      ? activeForm.nameEn
      : activeForm.nameDe
    : lang === 'de'
      ? activePokemon.nameEn
      : activePokemon.nameDe;
  const isFull = care.fullness >= 100;

  return (
    <div className="feed-view">
      {recentEvolution && evoFrom && evoTo && (
        <section className="evo-banner" role="status" aria-live="polite">
          <div className="evo-banner-art">
            <PokemonArtwork
              id={evoFrom.id}
              name={getPokemonDisplayName(evoFrom, lang)}
              className="evo-mini-img"
            />
            <span className="evo-arrow" aria-hidden="true">→</span>
            <PokemonArtwork
              id={evoTo.id}
              name={getPokemonDisplayName(evoTo, lang)}
              className="evo-mini-img evolved"
            />
          </div>
          <div className="evo-banner-copy">
            <strong>{t.evolvedBannerTitle}</strong>
            <span>
              {t.evolvedBannerText(
                getPokemonDisplayName(evoFrom, lang),
                getPokemonDisplayName(evoTo, lang),
              )}
            </span>
          </div>
          <div className="evo-banner-actions">
            <button
              type="button"
              className="btn-primary evo-feed-btn"
              onClick={() => {
                playSelectSound(soundEnabled);
                onSelectPokemon(evoTo.id);
                onDismissEvolution();
              }}
            >
              {t.feedThisPokemon} {getPokemonDisplayName(evoTo, lang)}
            </button>
            <button
              type="button"
              className="evo-close-btn"
              onClick={onDismissEvolution}
              aria-label={t.closeLabel}
            >
              ×
            </button>
          </div>
        </section>
      )}

      <section className="buddy-strip-card">
        <div className="buddy-strip-header">
          <span className="buddy-strip-title">{t.buddyStripTitle}</span>
          {removedBuddyUndo && (
            <div className="buddy-undo-toast" role="status" aria-live="polite">
              <PokemonArtwork
                id={removedBuddyUndo.buddy.id}
                name={getPokemonDisplayName(removedBuddyUndo.buddy, lang)}
                className="buddy-undo-img"
              />
              <span>
                {t.removedBuddyToast(getPokemonDisplayName(removedBuddyUndo.buddy, lang))}
              </span>
              <button
                type="button"
                className="buddy-undo-btn"
                onClick={() => {
                  playSelectSound(soundEnabled);
                  onRestoreBuddy(removedBuddyUndo.buddy.id, removedBuddyUndo.index);
                  setRemovedBuddyUndo(null);
                  if (undoTimerRef.current !== null) {
                    window.clearTimeout(undoTimerRef.current);
                    undoTimerRef.current = null;
                  }
                }}
              >
                <UndoIcon className="inline-icon" />
                <span>{t.undoBtn}</span>
              </button>
            </div>
          )}
        </div>
        <div className={`buddy-strip ${showAllBuddies ? 'expanded' : ''}`}>
          {visibleBuddies.map((buddy) => {
            const buddyName = getPokemonDisplayName(buddy, lang);
            const isSelected = buddy.id === activePokemon.id;
            const evolveAt = evolutionSchedule[buddy.id];
            const remainingMs = typeof evolveAt === 'number' ? evolveAt - nowMs : null;
            const isSoon = remainingMs !== null && remainingMs <= 10_000;
            const justEvolved = recentEvolution?.toId === buddy.id;
            return (
              <div key={buddy.id} className="buddy-chip-wrap">
                {buddyIds.length > 1 && (
                  <button
                    type="button"
                    className="buddy-remove-btn"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setPendingRemoveBuddy(buddy);
                    }}
                    title={t.removeBuddyLabel(buddyName)}
                    aria-label={t.removeBuddyLabel(buddyName)}
                  >
                    ×
                  </button>
                )}
                <button
                  type="button"
                  className={`buddy-chip ${isSelected ? 'active' : ''} ${justEvolved ? 'just-evolved' : ''}`}
                  onClick={() => {
                    playSelectSound(soundEnabled);
                    playPokemonCry({
                      id: buddy.id,
                      primaryType: buddy.types[0],
                      mood: 'normal',
                      enabled: soundEnabled,
                    });
                    onSelectPokemon(buddy.id);
                  }}
                >
                  {remainingMs !== null && (
                    <span
                      className={`buddy-evo-timer ${isSoon ? 'soon' : ''}`}
                      title={t.evolvingSoon}
                    >
                      <EvoSparkIcon className="evo-timer-icon" />
                      <span>{formatCountdown(remainingMs)}</span>
                    </span>
                  )}
                  <PokemonArtwork
                    id={buddy.id}
                    name={buddyName}
                    className="buddy-chip-img"
                  />
                  <span className="buddy-chip-name">{buddyName}</span>
                  {buddy.types.length > 0 && (
                    <div className="buddy-chip-types">
                      {buddy.types.map((type) => (
                        <TypeChip key={type} type={type} lang={lang} size="sm" iconOnly />
                      ))}
                    </div>
                  )}
                </button>
              </div>
            );
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              className={`buddy-more-card ${showAllBuddies ? 'collapse' : ''}`}
              onClick={() => {
                playClickSound(soundEnabled);
                setShowAllBuddies((prev) => !prev);
              }}
              aria-expanded={showAllBuddies}
              aria-label={showAllBuddies ? t.showRecentBuddies : t.showAllBuddies(allBuddies.length)}
            >
              {!showAllBuddies ? (
                <>
                  <div className="buddy-preview-stack" aria-hidden="true">
                    {previewBuddies.map((buddy) => (
                      <PokemonArtwork
                        key={buddy.id}
                        id={buddy.id}
                        name={getPokemonDisplayName(buddy, lang)}
                        className="buddy-preview-img"
                      />
                    ))}
                  </div>
                  <span className="buddy-more-count">+{hiddenCount}</span>
                  <ChevronIcon className="buddy-more-chevron" />
                </>
              ) : (
                <>
                  <span className="buddy-collapse-icon" aria-hidden="true">
                    <ChevronIcon className="chevron-icon rotated" />
                  </span>
                  <GridIcon className="inline-icon" />
                  <span className="buddy-more-label">{t.showRecentBuddies}</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      <div className="feed-main-grid">
        <section
          className={`stage-card ${activeShiny ? 'is-shiny' : ''} ${showLevelToast ? 'levelup-celebrating' : ''}`}
          style={{ ['--stage-accent' as string]: stageAccent }}
        >
          <div className="stage-top">
            <div>
              <div className="modal-pill-row left">
                <span className="dex-pill">{formatDexNumber(activePokemon.id)}</span>
                <button
                  type="button"
                  className={`shiny-toggle compact ${activeShiny ? 'active' : ''}`}
                  onClick={() => {
                    if (!activeShiny) playShinySound(soundEnabled);
                    else playClickSound(soundEnabled);
                    onToggleShiny();
                  }}
                  aria-pressed={activeShiny}
                >
                  <SparkleIcon className="inline-icon" />
                  <span>{activeShiny ? t.shinyLabel : t.normalLabel}</span>
                </button>
              </div>
              <div className="name-speak-row">
                <h2 className="stage-pokemon-name">{displayName}</h2>
                <button
                  type="button"
                  className="speak-btn"
                  onClick={() => speakPokemonName(displayName, lang, soundEnabled)}
                  disabled={!soundEnabled}
                  aria-label={`${t.speakName}: ${displayName}`}
                  title={t.speakName}
                >
                  <SpeakerIcon muted={!soundEnabled} className="inline-icon" />
                  <span>{t.speakName}</span>
                </button>
              </div>
              {altName !== displayName && (
                <p className="stage-alt-name">{altName}</p>
              )}
            </div>
            <div className={`level-badge ${showLevelToast ? 'level-up-flash' : ''}`}>
              <span>{t.levelLabel}</span>
              <strong>{care.level}</strong>
            </div>
          </div>

          <div className="type-row">
            {activeTypes.length > 0 ? (
              activeTypes.map((type) => (
                <TypeChip key={type} type={type} lang={lang} size="md" />
              ))
            ) : (
              <span className="type-pill" style={{ backgroundColor: '#64748b' }}>
                {t.generationLabel(activePokemon.generation)}
              </span>
            )}
            <span className="fed-counter">
              {t.timesFedLabel}: <strong>{care.timesFed}</strong>
            </span>
          </div>

          {activePokemon.forms && activePokemon.forms.length > 0 && (
            <div className="form-switcher left">
              <span className="form-switcher-label">{t.formsLabel}:</span>
              <div className="form-switcher-pills">
                <button
                  type="button"
                  className={`filter-pill ${activeFormId === null ? 'active' : ''}`}
                  onClick={() => {
                    playClickSound(soundEnabled);
                    playPokemonCry({
                      id: activePokemon.id,
                      primaryType: activePokemon.types[0],
                      mood: 'normal',
                      enabled: soundEnabled,
                    });
                    onSelectForm(null);
                  }}
                >
                  {t.normalFormLabel}
                </button>
                {activePokemon.forms.map((form) => (
                  <button
                    key={form.formId}
                    type="button"
                    className={`filter-pill ${activeFormId === form.formId ? 'active' : ''}`}
                    onClick={() => {
                      playSelectSound(soundEnabled);
                      playPokemonCry({
                        id: form.formId,
                        fallbackId: activePokemon.id,
                        primaryType: form.types[0],
                        mood: 'normal',
                        enabled: soundEnabled,
                      });
                      onSelectForm(form.formId);
                    }}
                  >
                    {getFormTagLabel(form.tag, lang)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(() => {
            const bubbleText = showLevelToast
              ? `${t.levelUpToast} ${t.levelLabel} ${care.level}!`
              : speech;
            const mood: 'hungry' | 'happy' | 'excited' =
              showLevelToast || animMode === 'levelup' || care.happiness >= 90
                ? 'excited'
                : care.fullness < 35
                  ? 'hungry'
                  : 'happy';
            return (
              <button
                type="button"
                className="speech-bubble speech-bubble-btn"
                onClick={() => speakText(bubbleText, lang, soundEnabled)}
                disabled={!soundEnabled}
                title={t.tapToHear}
                role="status"
                aria-live="polite"
              >
                <MoodIcon mood={mood} className="bubble-mood-icon" />
                <span>{bubbleText}</span>
                <SpeakerIcon muted={!soundEnabled} className="bubble-speaker-icon" />
              </button>
            );
          })()}

          <div
            className={`pokemon-stage ${animMode} ${activeShiny ? 'is-shiny' : ''} ${
              draggingTreatId ? 'drop-ready' : ''
            } ${isDropOverStage ? 'drop-active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!isDropOverStage) setIsDropOverStage(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsDropOverStage(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              const treatId = e.dataTransfer.getData('text/plain') || draggingTreatId;
              setDraggingTreatId(null);
              setIsDropOverStage(false);
              const found = availableTreats.find((item) => item.id === treatId);
              if (found) handleFeed(found);
            }}
          >
            <div className="stage-halo" />
            {draggingTreatId && (
              <div className="drop-treat-banner" role="status" aria-live="polite">
                {t.dropTreatHint}
              </div>
            )}
            {showLevelToast && (
              <>
                <div className="levelup-shine-rays" aria-hidden="true" />
                <div className="levelup-ring" aria-hidden="true" />
                <div className="levelup-banner-pop" aria-hidden="true">
                  +1 {t.levelLabel}!
                </div>
                <div className="levelup-sparkles" aria-hidden="true">
                  {LEVELUP_SPARKLES.map((s, idx) => (
                    <svg
                      key={idx}
                      viewBox="0 0 24 24"
                      width={s.size}
                      height={s.size}
                      fill={s.color}
                      className="levelup-sparkle"
                      style={{
                        left: s.left,
                        top: s.top,
                        animationDelay: s.delay,
                      }}
                    >
                      <path d="M12 1.5l2.6 7.9L22.5 12l-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6L12 1.5Z" />
                    </svg>
                  ))}
                </div>
              </>
            )}
            <div
              className={`pokemon-pet-zone ${isPetting ? 'is-petting' : ''}`}
              onPointerMove={handlePetPointerMove}
              onPointerDown={handlePetPointerDown}
              onPointerLeave={handlePetPointerLeave}
              title={t.petHint}
              aria-label={t.petHint}
            >
              <PokemonArtwork
                id={artworkId}
                fallbackId={activePokemon.id}
                shiny={activeShiny}
                name={displayName}
                className="stage-artwork"
              />
            </div>
            {particles.map((particle) => (
              <span
                key={particle.id}
                className={`burst-particle ${particle.kind}`}
                style={{
                  ['--tx' as string]: `${particle.x}px`,
                  ['--ty' as string]: `${particle.y}px`,
                  color: particle.color,
                }}
                aria-hidden="true"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                  {particle.kind === 'heart' ? (
                    <path d="M12 21s-7.5-4.7-9.6-9.1C.8 8.3 3.2 4.5 7 4.5c2 0 3.7 1.1 5 2.8 1.3-1.7 3-2.8 5-2.8 3.8 0 6.2 3.8 4.6 7.4C19.5 16.3 12 21 12 21Z" />
                  ) : particle.kind === 'spark' ? (
                    <path d="M12 1.5l2.5 7.9L22.5 12l-8 2.6L12 22.5l-2.5-7.9L1.5 12l8-2.6L12 1.5Z" />
                  ) : (
                    <path d="M12 2l2.9 6.2L22 9.2l-5 4.8 1.2 7L12 17.6 5.8 21l1.2-7-5-4.8 7.1-1L12 2Z" />
                  )}
                </svg>
              </span>
            ))}
          </div>

          <div className="pet-hint-wrap">
            <span className="pet-hint-pill">
              <PetHandIcon className="pet-hint-icon" />
              <span>{t.petHint}</span>
            </span>
          </div>

          <div className="meters-grid">
            <div className="meter-item">
              <div className="meter-label-row">
                <span className="meter-label-with-icon">
                  <FeedTabIcon className="meter-icon" />
                  <span>{t.fullnessLabel}</span>
                </span>
                <strong>{care.fullness}%</strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill belly"
                  style={{ width: `${care.fullness}%` }}
                />
              </div>
            </div>

            <div className="meter-item">
              <div className="meter-label-row">
                <span className="meter-label-with-icon">
                  <HeartIcon className="meter-icon heart" />
                  <span>{t.happinessLabel}</span>
                </span>
                <strong>{care.happiness}%</strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill happy"
                  style={{ width: `${care.happiness}%` }}
                />
              </div>
            </div>

            <div className="meter-item">
              <div className="meter-label-row">
                <span className="meter-label-with-icon">
                  <StarIcon className="meter-icon star" />
                  <span>{t.xpLabel}</span>
                </span>
                <strong>{care.xp} / 100</strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill xp"
                  style={{ width: `${care.xp}%` }}
                />
              </div>
            </div>
          </div>

          <div className="stage-actions">
            <div className="action-btn-row">
              <button type="button" className="action-btn action-play" onClick={handlePlay}>
                <span className="action-icon-badge" aria-hidden="true">
                  <PlayToyIcon className="action-svg" />
                </span>
                <span className="action-label">{t.playTogether}</span>
              </button>
              <button
                type="button"
                className="action-btn action-level-down"
                onClick={handleLevelDown}
                disabled={care.level <= 1}
              >
                <span className="action-icon-badge" aria-hidden="true">
                  <LevelDownIcon className="action-svg" />
                </span>
                <span className="action-label">{t.levelDownBtn}</span>
                <span className="action-chip" aria-hidden="true">-1</span>
              </button>
              {care.level > 2 && (
                <button
                  type="button"
                  className="action-btn action-reset-level"
                  onClick={handleResetLevel}
                >
                  <span className="action-icon-badge" aria-hidden="true">
                    <ResetLevelIcon className="action-svg" />
                  </span>
                  <span className="action-label">{t.resetLevelBtn}</span>
                </button>
              )}
            </div>
            <p className="play-hint">
              {isFull ? t.fullBellyHint : t.playHint}
            </p>
          </div>
        </section>

        <section className="treats-card">
          <div className="treats-header-row">
            <h3 className="treats-heading">{t.feedHeading}</h3>
            {unlockedAdventTreats.length > 0 && (
              <div className="treats-filter-pills" role="group" aria-label={t.feedHeading}>
                <button
                  type="button"
                  className={`treats-filter-pill ${treatFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setTreatFilter('all');
                  }}
                  aria-pressed={treatFilter === 'all'}
                >
                  {t.treatsFilterAll} ({availableTreats.length})
                </button>
                <button
                  type="button"
                  className={`treats-filter-pill ${treatFilter === 'standard' ? 'active' : ''}`}
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setTreatFilter('standard');
                  }}
                  aria-pressed={treatFilter === 'standard'}
                >
                  {t.treatsFilterStandard} ({TREATS.length})
                </button>
                <button
                  type="button"
                  className={`treats-filter-pill ${treatFilter === 'advent' ? 'active' : ''}`}
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setTreatFilter('advent');
                  }}
                  aria-pressed={treatFilter === 'advent'}
                >
                  {t.treatsFilterAdvent} ({unlockedAdventTreats.length})
                </button>
              </div>
            )}
          </div>
          <div className="treats-grid-scroll">
            <div className="treats-grid">
              {displayedTreats.map((treat) => {
                const bellyPips = treat.fullnessDelta >= 35 ? 3 : treat.fullnessDelta >= 20 ? 2 : 1;
                const xpPips = treat.xpDelta >= 100 ? 0 : treat.xpDelta >= 45 ? 3 : treat.xpDelta >= 30 ? 2 : 1;
                return (
                  <button
                    key={treat.id}
                    type="button"
                    draggable
                    className={`treat-btn ${treat.adventDoor ? 'advent-treat' : ''} ${
                      draggingTreatId === treat.id ? 'is-dragging' : ''
                    }`}
                    style={{
                      backgroundColor: treat.bgColor,
                      borderColor: treat.color,
                    }}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', treat.id);
                      e.dataTransfer.effectAllowed = 'copy';
                      setDraggingTreatId(treat.id);
                    }}
                    onDragEnd={() => {
                      setDraggingTreatId(null);
                      setIsDropOverStage(false);
                    }}
                    onClick={() => handleFeed(treat)}
                  >
                    {treat.adventDoor && (
                      <span className="treat-advent-badge">{treat.adventDoor}</span>
                    )}
                    <TreatIcon treatId={treat.id} iconKind={treat.iconKind} />
                    <span className="treat-name" style={{ color: '#0f172a' }}>
                      {lang === 'de' ? treat.nameDe : treat.nameEn}
                    </span>
                    <div className="treat-pips" aria-label={`+${treat.fullnessDelta} ${t.fullnessLabel}, +${treat.xpDelta} ${t.xpLabel}`}>
                      <span className="pip-group">
                        {Array.from({ length: bellyPips }, (_, i) => (
                          <FeedTabIcon key={i} className="pip-icon" />
                        ))}
                      </span>
                      {treat.xpDelta >= 100 ? (
                        <span className="pip-level-badge">
                          <StarIcon className="pip-star" />
                          <span>+1</span>
                        </span>
                      ) : (
                        <span className="pip-group">
                          {Array.from({ length: xpPips }, (_, i) => (
                            <StarIcon key={i} className="pip-star" />
                          ))}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {pendingRemoveBuddy && (() => {
        const buddyName = getPokemonDisplayName(pendingRemoveBuddy, lang);
        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t.confirmRemoveBuddyTitle(buddyName)}
            onClick={() => setPendingRemoveBuddy(null)}
          >
            <div
              className="modal-card confirm-remove-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close"
                onClick={() => {
                  playClickSound(soundEnabled);
                  setPendingRemoveBuddy(null);
                }}
                aria-label={t.closeLabel}
              >
                ×
              </button>
              <PokemonArtwork
                id={pendingRemoveBuddy.id}
                name={buddyName}
                className="confirm-remove-artwork"
              />
              <h3 className="modal-name">{t.confirmRemoveBuddyTitle(buddyName)}</h3>
              <p className="confirm-remove-body">{t.confirmRemoveBuddyBody}</p>
              <div className="confirm-remove-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setPendingRemoveBuddy(null);
                  }}
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleConfirmRemoveBuddy}
                >
                  {t.confirmRemoveBtn}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
