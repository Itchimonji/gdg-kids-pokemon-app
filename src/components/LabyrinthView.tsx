import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, PokemonEntry } from '../types';
import {
  canStep,
  findShortestPath,
  generateLabyrinth,
  getCellsWithinRadius,
  getStraightLineSteps,
  posKey,
  stepPos,
  type GridPos,
  type MoveDir,
} from '../utils/labyrinth';
import {
  TYPE_COLORS,
  formatDexNumber,
  getAllSearchableTypes,
  getTypeLabel,
} from '../utils/pokemonAssets';
import {
  playClickSound,
  playCloseSound,
  playFoundSound,
  playLevelUpSound,
  playMazeBerrySound,
  playMazeBumpSound,
  playMazeStepSound,
  playMazeTrapSound,
  playPokemonCry,
  playSelectSound,
  startSpeechListenDuck,
} from '../utils/sound';
import { resolveSpokenPokemonQuery } from '../utils/voiceMatch';
import {
  ArrowRightIcon,
  DiceIcon,
  DirectionArrowIcon,
  FeedTabIcon,
  HeartIcon,
  HedgeTileSvg,
  LightbulbIcon,
  LockIcon,
  MazeBerryIcon,
  MazeExitIcon,
  MazeTrapIcon,
  MicIcon,
  PokeballIcon,
  ResetLevelIcon,
  SearchIcon,
  SparkleIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';
import { PokemonTypeIcon } from './TypeChip';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  length: number;
  isFinal?: boolean;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

const RUNNER_PAGE_SIZE = 36;
const RUNNER_TYPE_LIST = [
  'grass',
  'fire',
  'water',
  'electric',
  'ice',
  'poison',
  'fighting',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
  'normal',
];

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface LabyrinthViewProps {
  pokemonList: PokemonEntry[];
  activePokemon: PokemonEntry;
  activeFormId: number | null;
  activeShiny: boolean;
  buddyIds: number[];
  unlockedLevel: number;
  completedCount: number;
  lang: Lang;
  soundEnabled: boolean;
  onSelectBuddy: (id: number) => void;
  onCompleteLevel: (
    level: number,
    activePokemonId: number,
    berriesCollected: number,
    steps?: number,
  ) => {
    leveledUp: boolean;
    newLevel: number;
    xpEarned: number;
    unlockedNewLevel: boolean;
  };
  onGoToFeed: () => void;
}

interface WinInfo {
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  berriesCollected: number;
  totalBerries: number;
}

const SWIPE_THRESHOLD_PX = 26;
const WALK_STEP_MS = 75;
const HINT_DURATION_MS = 4500;
const DPAD_HOLD_DELAY_MS = 220;
const DPAD_HOLD_REPEAT_MS = 125;

interface MazeCellMeta {
  isWall: boolean;
  hedgeCornerClasses: string;
  pathShadowClasses: string;
  openTop: boolean;
  openBottom: boolean;
  openLeft: boolean;
  openRight: boolean;
  hedgeVariant: number;
  bloom: boolean;
}

const MemoHedgeWall = memo(function MemoHedgeWall({
  hedgeCornerClasses,
  variant,
  openTop,
  openBottom,
  openLeft,
  openRight,
  bloom,
}: {
  hedgeCornerClasses: string;
  variant: number;
  openTop: boolean;
  openBottom: boolean;
  openLeft: boolean;
  openRight: boolean;
  bloom: boolean;
}) {
  return (
    <span className={`labyrinth-hedge-wrap ${hedgeCornerClasses}`} aria-hidden="true">
      <HedgeTileSvg
        variant={variant}
        openTop={openTop}
        openBottom={openBottom}
        openLeft={openLeft}
        openRight={openRight}
        bloom={bloom}
        className="labyrinth-hedge-svg"
      />
    </span>
  );
});

export function LabyrinthView({
  pokemonList,
  activePokemon,
  activeFormId,
  activeShiny,
  buddyIds,
  unlockedLevel,
  completedCount,
  lang,
  soundEnabled,
  onSelectBuddy,
  onCompleteLevel,
  onGoToFeed,
}: LabyrinthViewProps) {
  const t = TRANSLATIONS[lang];
  const [currentLevel, setCurrentLevel] = useState(() => Math.max(1, unlockedLevel));
  const [variant, setVariant] = useState(0);

  const maze = useMemo(() => generateLabyrinth(currentLevel, variant), [currentLevel, variant]);
  const mazeMeta = useMemo<MazeCellMeta[][]>(() => {
    return maze.grid.map((rowArr, r) =>
      rowArr.map((val, c) => {
        const isWall = val === 1;
        const wallAbove = r === 0 || maze.grid[r - 1][c] === 1;
        const wallBelow = r === maze.rows - 1 || maze.grid[r + 1][c] === 1;
        const wallLeft = c === 0 || maze.grid[r][c - 1] === 1;
        const wallRight = c === maze.cols - 1 || maze.grid[r][c + 1] === 1;
        const openTop = !wallAbove;
        const openBottom = !wallBelow;
        const openLeft = !wallLeft;
        const openRight = !wallRight;
        const hedgeCornerClasses = isWall
          ? [
              openTop && openLeft ? 'hedge-corner-tl' : '',
              openTop && openRight ? 'hedge-corner-tr' : '',
              openBottom && openLeft ? 'hedge-corner-bl' : '',
              openBottom && openRight ? 'hedge-corner-br' : '',
              openBottom ? 'hedge-open-bottom' : '',
            ]
              .filter(Boolean)
              .join(' ')
          : '';
        const pathShadowClasses = !isWall
          ? [
              wallAbove ? 'path-below-hedge' : '',
              wallLeft ? 'path-right-hedge' : '',
            ]
              .filter(Boolean)
              .join(' ')
          : '';
        return {
          isWall,
          hedgeCornerClasses,
          pathShadowClasses,
          openTop,
          openBottom,
          openLeft,
          openRight,
          hedgeVariant: (r * 7 + c * 13) % 4,
          bloom: (r * 11 + c * 5) % 6 === 0,
        };
      }),
    );
  }, [maze]);
  const berryKeySet = useMemo(() => new Set(maze.berries.map(posKey)), [maze.berries]);
  const trapKeySet = useMemo(() => new Set(maze.traps.map(posKey)), [maze.traps]);
  const exitKey = useMemo(() => posKey(maze.exit), [maze.exit]);
  const startKey = useMemo(() => posKey(maze.start), [maze.start]);

  const [playerPos, setPlayerPos] = useState<GridPos>(maze.start);
  const [facingLeft, setFacingLeft] = useState(false);
  const [visitedKeys, setVisitedKeys] = useState<Set<string>>(() => new Set([posKey(maze.start)]));
  const [exploredKeys, setExploredKeys] = useState<Set<string>>(
    () => new Set(getCellsWithinRadius(maze.rows, maze.cols, maze.start, maze.visionRadius)),
  );
  const [collectedBerryKeys, setCollectedBerryKeys] = useState<Set<string>>(() => new Set());
  const [steps, setSteps] = useState(0);
  const [hintKeys, setHintKeys] = useState<Set<string>>(() => new Set());
  const [bumping, setBumping] = useState(false);
  const [trapToast, setTrapToast] = useState(false);
  const [trapShaking, setTrapShaking] = useState(false);
  const [winInfo, setWinInfo] = useState<WinInfo | null>(null);
  const [showRunnerModal, setShowRunnerModal] = useState(false);
  const [runnerQuery, setRunnerQuery] = useState('');
  const [runnerTypeFilter, setRunnerTypeFilter] = useState<string | null>(null);
  const [runnerScope, setRunnerScope] = useState<'buddies' | 'all'>('buddies');
  const [runnerVisibleCount, setRunnerVisibleCount] = useState(RUNNER_PAGE_SIZE);
  const [isRunnerListening, setIsRunnerListening] = useState(false);
  const [runnerInterimTranscript, setRunnerInterimTranscript] = useState('');
  const [runnerVoiceError, setRunnerVoiceError] = useState<string | null>(null);
  const [canScrollRunnersLeft, setCanScrollRunnersLeft] = useState(false);
  const [canScrollRunnersRight, setCanScrollRunnersRight] = useState(false);

  const showRunnerModalRef = useRef(showRunnerModal);
  showRunnerModalRef.current = showRunnerModal;
  const runnerStripRef = useRef<HTMLDivElement | null>(null);
  const runnerRecRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const releaseRunnerMicDuckRef = useRef<(() => void) | null>(null);
  const runnerStopFallbackRef = useRef<number | null>(null);
  const runnerMicPressStartRef = useRef(0);
  const runnerStartedOnPressRef = useRef(false);
  const runnerHandledByPointerRef = useRef(false);
  const runnerLatestInterimRef = useRef('');
  const runnerReceivedFinalRef = useRef(false);

  const voiceSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const mazeRef = useRef(maze);
  mazeRef.current = maze;
  const playerPosRef = useRef(playerPos);
  playerPosRef.current = playerPos;
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const exploredKeysRef = useRef(exploredKeys);
  exploredKeysRef.current = exploredKeys;
  const collectedBerriesRef = useRef(collectedBerryKeys);
  collectedBerriesRef.current = collectedBerryKeys;
  const winInfoRef = useRef(winInfo);
  winInfoRef.current = winInfo;
  const berryKeySetRef = useRef(berryKeySet);
  berryKeySetRef.current = berryKeySet;
  const trapKeySetRef = useRef(trapKeySet);
  trapKeySetRef.current = trapKeySet;
  const activePokemonRef = useRef(activePokemon);
  activePokemonRef.current = activePokemon;
  const activeFormIdRef = useRef(activeFormId);
  activeFormIdRef.current = activeFormId;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const currentLevelRef = useRef(currentLevel);
  currentLevelRef.current = currentLevel;
  const onCompleteLevelRef = useRef(onCompleteLevel);
  onCompleteLevelRef.current = onCompleteLevel;

  const walkTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const bumpTimerRef = useRef<number | null>(null);
  const trapResetTimerRef = useRef<number | null>(null);
  const trapToastTimerRef = useRef<number | null>(null);
  const holdStartTimerRef = useRef<number | null>(null);
  const holdRepeatTimerRef = useRef<number | null>(null);
  const trapLockRef = useRef(false);
  const swipeAnchorRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const stopDpadHold = useCallback(() => {
    if (holdStartTimerRef.current !== null) {
      window.clearTimeout(holdStartTimerRef.current);
      holdStartTimerRef.current = null;
    }
    if (holdRepeatTimerRef.current !== null) {
      window.clearInterval(holdRepeatTimerRef.current);
      holdRepeatTimerRef.current = null;
    }
  }, []);

  const clearTrapResetTimer = useCallback(() => {
    if (trapResetTimerRef.current !== null) {
      window.clearTimeout(trapResetTimerRef.current);
      trapResetTimerRef.current = null;
    }
    trapLockRef.current = false;
  }, []);

  const clearTrapToastTimer = useCallback(() => {
    if (trapToastTimerRef.current !== null) {
      window.clearTimeout(trapToastTimerRef.current);
      trapToastTimerRef.current = null;
    }
  }, []);

  const clearWalkTimer = useCallback(() => {
    if (walkTimerRef.current !== null) {
      window.clearInterval(walkTimerRef.current);
      walkTimerRef.current = null;
    }
  }, []);

  const clearHintTimer = useCallback(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const clearBumpTimer = useCallback(() => {
    if (bumpTimerRef.current !== null) {
      window.clearTimeout(bumpTimerRef.current);
      bumpTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearWalkTimer();
    clearHintTimer();
    clearBumpTimer();
    clearTrapResetTimer();
    stopDpadHold();
    setPlayerPos(maze.start);
    playerPosRef.current = maze.start;
    setFacingLeft(false);
    const initialVisited = new Set([posKey(maze.start)]);
    setVisitedKeys(initialVisited);
    const initialExplored = new Set(
      getCellsWithinRadius(maze.rows, maze.cols, maze.start, maze.visionRadius),
    );
    setExploredKeys(initialExplored);
    exploredKeysRef.current = initialExplored;
    const emptyBerries = new Set<string>();
    setCollectedBerryKeys(emptyBerries);
    collectedBerriesRef.current = emptyBerries;
    stepsRef.current = 0;
    setSteps(0);
    setHintKeys(new Set());
    setBumping(false);
    setTrapShaking(false);
    setWinInfo(null);
    winInfoRef.current = null;
  }, [maze, clearWalkTimer, clearHintTimer, clearBumpTimer, clearTrapResetTimer]);

  const releaseRunnerVoiceSession = useCallback(() => {
    if (runnerStopFallbackRef.current !== null) {
      window.clearTimeout(runnerStopFallbackRef.current);
      runnerStopFallbackRef.current = null;
    }
    if (releaseRunnerMicDuckRef.current) {
      releaseRunnerMicDuckRef.current();
      releaseRunnerMicDuckRef.current = null;
    }
    runnerRecRef.current = null;
    setIsRunnerListening(false);
    setRunnerInterimTranscript('');
    runnerLatestInterimRef.current = '';
  }, []);

  const stopRunnerVoiceListening = useCallback(() => {
    const rec = runnerRecRef.current;
    if (!rec) {
      releaseRunnerVoiceSession();
      return;
    }
    try {
      rec.stop();
    } catch {
      releaseRunnerVoiceSession();
      return;
    }
    if (runnerStopFallbackRef.current !== null) {
      window.clearTimeout(runnerStopFallbackRef.current);
    }
    runnerStopFallbackRef.current = window.setTimeout(() => {
      runnerStopFallbackRef.current = null;
      releaseRunnerVoiceSession();
    }, 1500);
  }, [releaseRunnerVoiceSession]);

  const startRunnerVoiceListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || runnerRecRef.current) return;

    playClickSound(soundEnabledRef.current);
    setRunnerVoiceError(null);
    setRunnerInterimTranscript('');
    runnerLatestInterimRef.current = '';
    runnerReceivedFinalRef.current = false;

    const recognition = new Ctor();
    recognition.lang = lang === 'de' ? 'de-DE' : 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    recognition.onresult = (event) => {
      const startIndex = event.resultIndex ?? 0;
      let latestInterim = '';
      const finalAlternatives: string[] = [];

      for (let i = startIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        if (result.isFinal) {
          for (let j = 0; j < result.length; j += 1) {
            const alt = result[j]?.transcript?.trim();
            if (alt) finalAlternatives.push(alt);
          }
        } else {
          const text = result[0]?.transcript?.trim();
          if (text) latestInterim += (latestInterim ? ' ' : '') + text;
        }
      }

      if (finalAlternatives.length > 0) {
        runnerReceivedFinalRef.current = true;
        runnerLatestInterimRef.current = '';
        const resolved = resolveSpokenPokemonQuery(finalAlternatives, pokemonList, lang);
        setRunnerInterimTranscript('');
        if (resolved.query) {
          setRunnerQuery(resolved.query);
          setRunnerScope('all');
          setRunnerVisibleCount(RUNNER_PAGE_SIZE);
          setRunnerVoiceError(null);
          playFoundSound(soundEnabledRef.current);
        }
      } else if (latestInterim) {
        runnerLatestInterimRef.current = latestInterim;
        setRunnerInterimTranscript(latestInterim);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setRunnerVoiceError(t.voiceDeniedHint);
      } else if (code === 'no-speech' && !runnerLatestInterimRef.current) {
        setRunnerVoiceError(t.voiceNoSpeechHint);
      }
      releaseRunnerVoiceSession();
    };

    recognition.onend = () => {
      if (!runnerReceivedFinalRef.current && runnerLatestInterimRef.current) {
        const resolved = resolveSpokenPokemonQuery(
          [runnerLatestInterimRef.current],
          pokemonList,
          lang,
        );
        if (resolved.query) {
          setRunnerQuery(resolved.query);
          setRunnerScope('all');
          setRunnerVisibleCount(RUNNER_PAGE_SIZE);
          setRunnerVoiceError(null);
          playFoundSound(soundEnabledRef.current);
        }
      }
      releaseRunnerVoiceSession();
    };

    if (releaseRunnerMicDuckRef.current) {
      releaseRunnerMicDuckRef.current();
    }
    releaseRunnerMicDuckRef.current = startSpeechListenDuck();
    runnerRecRef.current = recognition;
    setIsRunnerListening(true);
    try {
      recognition.start();
    } catch {
      releaseRunnerVoiceSession();
    }
  }, [lang, pokemonList, releaseRunnerVoiceSession, t.voiceDeniedHint, t.voiceNoSpeechHint]);

  const handleRunnerMicPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!voiceSupported) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    runnerHandledByPointerRef.current = true;
    runnerMicPressStartRef.current = Date.now();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    if (!isRunnerListening && !runnerRecRef.current) {
      runnerStartedOnPressRef.current = true;
      startRunnerVoiceListening();
    } else {
      runnerStartedOnPressRef.current = false;
    }
  };

  const handleRunnerMicPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!voiceSupported) return;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore pointer capture errors
    }
    const holdMs = Date.now() - runnerMicPressStartRef.current;
    if (!runnerStartedOnPressRef.current || holdMs >= 350) {
      stopRunnerVoiceListening();
    }
  };

  const handleRunnerMicClick = () => {
    if (runnerHandledByPointerRef.current) {
      runnerHandledByPointerRef.current = false;
      return;
    }
    if (!voiceSupported) return;
    if (isRunnerListening || runnerRecRef.current) {
      stopRunnerVoiceListening();
    } else {
      startRunnerVoiceListening();
    }
  };

  const closeRunnerDialog = useCallback(() => {
    if (runnerRecRef.current) {
      try {
        runnerRecRef.current.abort?.();
      } catch {
        // Ignore abort errors
      }
    }
    releaseRunnerVoiceSession();
    setShowRunnerModal(false);
  }, [releaseRunnerVoiceSession]);

  const openRunnerDialog = useCallback(() => {
    playClickSound(soundEnabled);
    setRunnerQuery('');
    setRunnerTypeFilter(null);
    setRunnerVoiceError(null);
    setRunnerVisibleCount(RUNNER_PAGE_SIZE);
    setRunnerScope('buddies');
    setShowRunnerModal(true);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      clearWalkTimer();
      clearHintTimer();
      clearBumpTimer();
      clearTrapResetTimer();
      clearTrapToastTimer();
      stopDpadHold();
      if (runnerRecRef.current) {
        try {
          runnerRecRef.current.abort?.();
        } catch {
          // Ignore abort errors
        }
      }
      releaseRunnerVoiceSession();
    };
  }, [
    clearWalkTimer,
    clearHintTimer,
    clearBumpTimer,
    clearTrapResetTimer,
    clearTrapToastTimer,
    releaseRunnerVoiceSession,
  ]);

  const visibleKeySet = useMemo(
    () => new Set(getCellsWithinRadius(maze.rows, maze.cols, playerPos, maze.visionRadius)),
    [maze.rows, maze.cols, maze.visionRadius, playerPos],
  );

  const activeName = lang === 'de' ? activePokemon.nameDe : activePokemon.nameEn;
  const activeArtId = activeFormId ?? activePokemon.id;
  const themeName = lang === 'de' ? maze.theme.nameDe : maze.theme.nameEn;

  const buddyIdSet = useMemo(() => new Set(buddyIds), [buddyIds]);

  const runnerBuddies = useMemo(() => {
    const resolved = buddyIds
      .map((id) => pokemonList.find((p) => p.id === id))
      .filter((entry): entry is PokemonEntry => Boolean(entry));
    const withoutActive = resolved.filter((p) => p.id !== activePokemon.id);
    return [activePokemon, ...withoutActive];
  }, [buddyIds, pokemonList, activePokemon]);

  const trimmedRunnerQuery = runnerQuery.trim().toLowerCase();
  const effectiveRunnerScope: 'buddies' | 'all' =
    runnerScope === 'all' || trimmedRunnerQuery !== '' || runnerTypeFilter !== null
      ? 'all'
      : 'buddies';

  const filteredModalRunners = useMemo(() => {
    const basePool =
      effectiveRunnerScope === 'all'
        ? [
            ...runnerBuddies,
            ...pokemonList.filter(
              (p) => p.id !== activePokemon.id && !buddyIdSet.has(p.id),
            ),
          ]
        : runnerBuddies;

    const numericQuery = trimmedRunnerQuery.replace(/^#/, '').trim();
    const isNumeric = numericQuery.length > 0 && /^\d+$/.test(numericQuery);

    return basePool.filter((species) => {
      if (runnerTypeFilter) {
        const matchesBase = species.types.includes(runnerTypeFilter);
        const matchesForm = Boolean(
          species.forms?.some((f) => f.types.includes(runnerTypeFilter)),
        );
        if (!matchesBase && !matchesForm) return false;
      }

      if (!trimmedRunnerQuery) return true;

      if (isNumeric) {
        const padded = String(species.id).padStart(4, '0');
        if (String(species.id).includes(numericQuery) || padded.includes(numericQuery)) {
          return true;
        }
      }

      if (
        species.nameDe.toLowerCase().includes(trimmedRunnerQuery) ||
        species.nameEn.toLowerCase().includes(trimmedRunnerQuery)
      ) {
        return true;
      }

      const allTypes = new Set<string>(species.types);
      if (species.forms) {
        for (const form of species.forms) {
          if (
            form.nameDe.toLowerCase().includes(trimmedRunnerQuery) ||
            form.nameEn.toLowerCase().includes(trimmedRunnerQuery)
          ) {
            return true;
          }
          for (const ft of form.types) allTypes.add(ft);
        }
      }

      const searchableTypes = getAllSearchableTypes(Array.from(allTypes));
      return searchableTypes.some((typeWord) => typeWord.includes(trimmedRunnerQuery));
    });
  }, [
    effectiveRunnerScope,
    runnerBuddies,
    pokemonList,
    activePokemon.id,
    buddyIdSet,
    runnerTypeFilter,
    trimmedRunnerQuery,
  ]);

  const handleSurpriseRunner = () => {
    const source = filteredModalRunners.length > 0 ? filteredModalRunners : pokemonList;
    if (source.length === 0) return;
    const pick = source[Math.floor(Math.random() * source.length)];
    playFoundSound(soundEnabled);
    onSelectBuddy(pick.id);
    playPokemonCry({
      id: pick.id,
      primaryType: pick.types[0],
      mood: 'playful',
      enabled: soundEnabled,
    });
    closeRunnerDialog();
  };

  const hasRunnerFilter = trimmedRunnerQuery.length > 0 || runnerTypeFilter !== null;
  const visibleModalRunners = filteredModalRunners.slice(0, runnerVisibleCount);
  const remainingModalRunners = Math.max(0, filteredModalRunners.length - runnerVisibleCount);

  const updateRunnerScrollState = useCallback(() => {
    const el = runnerStripRef.current;
    if (!el) return;
    setCanScrollRunnersLeft(el.scrollLeft > 2);
    setCanScrollRunnersRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    updateRunnerScrollState();
    const el = runnerStripRef.current;
    const handleResize = () => updateRunnerScrollState();
    window.addEventListener('resize', handleResize);
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updateRunnerScrollState());
      observer.observe(el);
    }
    const timer = window.setTimeout(updateRunnerScrollState, 120);
    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
      window.clearTimeout(timer);
    };
  }, [runnerBuddies.length, updateRunnerScrollState]);

  const handleScrollRunners = (direction: -1 | 1) => {
    playClickSound(soundEnabled);
    runnerStripRef.current?.scrollBy({ left: direction * 168, behavior: 'smooth' });
  };

  const triggerBump = useCallback(() => {
    playMazeBumpSound(soundEnabledRef.current);
    clearBumpTimer();
    setBumping(true);
    bumpTimerRef.current = window.setTimeout(() => {
      setBumping(false);
      bumpTimerRef.current = null;
    }, 180);
  }, [clearBumpTimer]);

  const applyMoveTo = useCallback(
    (nextPos: GridPos) => {
      if (winInfoRef.current || trapLockRef.current) return;
      const currentMaze = mazeRef.current;
      const prevPos = playerPosRef.current;

      if (nextPos.col < prevPos.col) setFacingLeft(true);
      else if (nextPos.col > prevPos.col) setFacingLeft(false);

      playerPosRef.current = nextPos;
      setPlayerPos(nextPos);
      const nextSteps = stepsRef.current + 1;
      stepsRef.current = nextSteps;
      setSteps(nextSteps);

      const nextKey = posKey(nextPos);
      setVisitedKeys((prev) => {
        if (prev.has(nextKey)) return prev;
        const copy = new Set(prev);
        copy.add(nextKey);
        return copy;
      });

      const newlyVisible = getCellsWithinRadius(
        currentMaze.rows,
        currentMaze.cols,
        nextPos,
        currentMaze.visionRadius,
      );
      let addedExplored = false;
      for (const cellKey of newlyVisible) {
        if (!exploredKeysRef.current.has(cellKey)) {
          addedExplored = true;
          break;
        }
      }
      if (addedExplored) {
        const nextExplored = new Set(exploredKeysRef.current);
        for (const cellKey of newlyVisible) {
          nextExplored.add(cellKey);
        }
        exploredKeysRef.current = nextExplored;
        setExploredKeys(nextExplored);
      }

      setHintKeys((prev) => {
        if (prev.size === 0) return prev;
        clearHintTimer();
        return new Set();
      });

      if (trapKeySetRef.current.has(nextKey)) {
        trapLockRef.current = true;
        clearWalkTimer();
        clearHintTimer();
        stopDpadHold();
        setTrapShaking(true);
        setTrapToast(true);
        clearTrapToastTimer();
        trapToastTimerRef.current = window.setTimeout(() => {
          setTrapToast(false);
          trapToastTimerRef.current = null;
        }, 2400);

        const poke = activePokemonRef.current;
        const formId = activeFormIdRef.current;
        const soundOn = soundEnabledRef.current;
        playMazeTrapSound(soundOn);
        window.setTimeout(() => {
          playPokemonCry({
            id: formId ?? poke.id,
            fallbackId: poke.id,
            primaryType: poke.types[0],
            mood: 'sad',
            enabled: soundOn,
          });
        }, 120);

        trapResetTimerRef.current = window.setTimeout(() => {
          trapResetTimerRef.current = null;
          setTrapShaking(false);
          setVariant((prev) => prev + 1);
        }, 650);
        return;
      }

      let nextBerriesCount = collectedBerriesRef.current.size;
      if (berryKeySetRef.current.has(nextKey) && !collectedBerriesRef.current.has(nextKey)) {
        const nextBerries = new Set(collectedBerriesRef.current);
        nextBerries.add(nextKey);
        collectedBerriesRef.current = nextBerries;
        setCollectedBerryKeys(nextBerries);
        nextBerriesCount = nextBerries.size;
        playMazeBerrySound(soundEnabledRef.current);
      } else {
        playMazeStepSound(soundEnabledRef.current);
      }

      if (nextPos.row === currentMaze.exit.row && nextPos.col === currentMaze.exit.col) {
        clearWalkTimer();
        clearHintTimer();
        stopDpadHold();
        const poke = activePokemonRef.current;
        const formId = activeFormIdRef.current;
        const soundOn = soundEnabledRef.current;
        const result = onCompleteLevelRef.current(
          currentLevelRef.current,
          poke.id,
          nextBerriesCount,
          nextSteps,
        );
        const info: WinInfo = {
          xpEarned: result.xpEarned,
          leveledUp: result.leveledUp,
          newLevel: result.newLevel,
          berriesCollected: nextBerriesCount,
          totalBerries: currentMaze.berries.length,
        };
        winInfoRef.current = info;
        setWinInfo(info);
        playLevelUpSound(soundOn);
        window.setTimeout(() => {
          playPokemonCry({
            id: formId ?? poke.id,
            fallbackId: poke.id,
            primaryType: poke.types[0],
            mood: 'happy',
            enabled: soundOn,
          });
        }, 260);
      }
    },
    [clearHintTimer, clearTrapToastTimer, clearWalkTimer],
  );

  const attemptStep = useCallback(
    (dir: MoveDir, cancelWalk = true) => {
      if (winInfoRef.current || trapLockRef.current) return false;
      if (cancelWalk) clearWalkTimer();
      const currentMaze = mazeRef.current;
      const currentPos = playerPosRef.current;
      if (!canStep(currentMaze.grid, currentPos, dir)) {
        triggerBump();
        return false;
      }
      const next = stepPos(currentPos, dir);
      applyMoveTo(next);
      return true;
    },
    [applyMoveTo, clearWalkTimer, triggerBump],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showRunnerModalRef.current) {
        if (event.key === 'Escape') {
          playCloseSound(soundEnabledRef.current);
          closeRunnerDialog();
        }
        return;
      }
      if (winInfoRef.current) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      let dir: MoveDir | null = null;
      switch (event.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          dir = 'up';
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          dir = 'down';
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          dir = 'left';
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          dir = 'right';
          break;
        default:
          break;
      }

      if (!dir) return;
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
      }
      attemptStep(dir);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [attemptStep]);

  const startDpadHold = useCallback(
    (dir: MoveDir, event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      stopDpadHold();
      attemptStep(dir);
      holdStartTimerRef.current = window.setTimeout(() => {
        holdStartTimerRef.current = null;
        if (winInfoRef.current || trapLockRef.current) return;
        holdRepeatTimerRef.current = window.setInterval(() => {
          if (winInfoRef.current || trapLockRef.current) {
            stopDpadHold();
            return;
          }
          attemptStep(dir);
        }, DPAD_HOLD_REPEAT_MS);
      }, DPAD_HOLD_DELAY_MS);
    },
    [attemptStep, stopDpadHold],
  );

  const handleCellClick = (row: number, col: number) => {
    if (winInfoRef.current || trapLockRef.current) return;
    const currentMaze = mazeRef.current;
    if (currentMaze.grid[row]?.[col] !== 0) return;

    const lineSteps = getStraightLineSteps(currentMaze.grid, playerPosRef.current, { row, col });
    if (lineSteps.length === 0) return;

    const allExplored = lineSteps.every((step) => exploredKeysRef.current.has(posKey(step)));
    if (!allExplored) return;

    clearWalkTimer();
    const first = lineSteps.shift();
    if (first) {
      applyMoveTo(first);
    }
    if (lineSteps.length === 0 || winInfoRef.current || trapLockRef.current) return;

    let idx = 0;
    walkTimerRef.current = window.setInterval(() => {
      if (winInfoRef.current || trapLockRef.current || idx >= lineSteps.length) {
        clearWalkTimer();
        return;
      }
      applyMoveTo(lineSteps[idx]);
      idx += 1;
      if (idx >= lineSteps.length || winInfoRef.current || trapLockRef.current) {
        clearWalkTimer();
      }
    }, WALK_STEP_MS);
  };

  const handleGridPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (winInfoRef.current || trapLockRef.current) return;
    swipeAnchorRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
  };

  const handleGridPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const anchor = swipeAnchorRef.current;
    if (!anchor || anchor.pointerId !== event.pointerId || winInfoRef.current || trapLockRef.current) {
      return;
    }

    const dx = event.clientX - anchor.x;
    const dy = event.clientY - anchor.y;
    if (Math.hypot(dx, dy) < SWIPE_THRESHOLD_PX) return;

    const dir: MoveDir =
      Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';

    swipeAnchorRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    attemptStep(dir);
  };

  const handleGridPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (swipeAnchorRef.current?.pointerId === event.pointerId) {
      swipeAnchorRef.current = null;
    }
  };

  const handleShowHint = () => {
    if (winInfoRef.current || trapLockRef.current) return;
    playClickSound(soundEnabled);
    clearHintTimer();
    const path = findShortestPath(maze.grid, playerPosRef.current, maze.exit);
    const nextHint = new Set(path.slice(1, 5).map(posKey));
    setHintKeys(nextHint);
    hintTimerRef.current = window.setTimeout(() => {
      setHintKeys(new Set());
      hintTimerRef.current = null;
    }, HINT_DURATION_MS);
  };

  const handleRestart = () => {
    playClickSound(soundEnabled);
    clearWalkTimer();
    clearHintTimer();
    clearBumpTimer();
    clearTrapResetTimer();
    stopDpadHold();
    setPlayerPos(maze.start);
    playerPosRef.current = maze.start;
    setFacingLeft(false);
    setVisitedKeys(new Set([posKey(maze.start)]));
    const initialExplored = new Set(
      getCellsWithinRadius(maze.rows, maze.cols, maze.start, maze.visionRadius),
    );
    setExploredKeys(initialExplored);
    exploredKeysRef.current = initialExplored;
    const emptyBerries = new Set<string>();
    setCollectedBerryKeys(emptyBerries);
    collectedBerriesRef.current = emptyBerries;
    stepsRef.current = 0;
    setSteps(0);
    setHintKeys(new Set());
    setBumping(false);
    setTrapShaking(false);
    setWinInfo(null);
    winInfoRef.current = null;
  };

  const handleNewMaze = () => {
    playClickSound(soundEnabled);
    clearTrapResetTimer();
    setTrapShaking(false);
    setVariant((prev) => prev + 1);
  };

  const handleSelectLevel = (level: number) => {
    if (level > unlockedLevel) return;
    playSelectSound(soundEnabled);
    clearTrapResetTimer();
    setTrapShaking(false);
    if (level === currentLevel) {
      handleRestart();
      return;
    }
    setCurrentLevel(level);
    setVariant(0);
  };

  const handleNextLevel = () => {
    playSelectSound(soundEnabled);
    setCurrentLevel((prev) => prev + 1);
    setVariant(0);
  };

  const handlePickRunner = (id: number) => {
    if (id === activePokemon.id) return;
    playSelectSound(soundEnabled);
    onSelectBuddy(id);
    const entry = pokemonList.find((p) => p.id === id);
    playPokemonCry({
      id,
      primaryType: entry?.types[0],
      mood: 'playful',
      enabled: soundEnabled,
    });
  };

  const maxListedLevel = Math.max(unlockedLevel + 1, 5);
  const levelNumbers = useMemo(
    () => Array.from({ length: maxListedLevel }, (_, idx) => idx + 1),
    [maxListedLevel],
  );

  const boardStyle = {
    '--maze-wall': maze.theme.wallColor,
    '--maze-wall-top': maze.theme.wallTop,
    '--maze-floor': maze.theme.floorColor,
    '--maze-floor-alt': maze.theme.floorAlt,
    '--maze-trail': maze.theme.trailColor,
    '--maze-accent': maze.theme.accentColor,
    gridTemplateColumns: `repeat(${maze.cols}, 1fr)`,
    aspectRatio: `${maze.cols} / ${maze.rows}`,
  } as CSSProperties;

  return (
    <section className="labyrinth-view">
      <div className="labyrinth-header-card">
        <div className="labyrinth-header-top">
          <div>
            <h2 className="labyrinth-title">{t.labyrinthTitle}</h2>
            <p className="labyrinth-subtitle">{t.labyrinthSubtitle}</p>
          </div>
          <div className="labyrinth-stats">
            <span
              className="labyrinth-biome-badge"
              style={{ backgroundColor: maze.theme.wallTop }}
            >
              {themeName}
            </span>
            <span className="stat-pill">
              <strong>{t.labyrinthLevelLabel(currentLevel)}</strong>
            </span>
            <span className="stat-pill labyrinth-berry-pill">
              <MazeBerryIcon className="labyrinth-stat-icon" />
              <strong>
                {collectedBerryKeys.size}/{maze.berries.length}
              </strong>
              <span>{t.labyrinthBerriesLabel}</span>
            </span>
            <span className="stat-pill">
              <strong>{steps}</strong>
              <span>{t.labyrinthStepsLabel}</span>
            </span>
            <span className="stat-pill">
              <strong>{completedCount}</strong>
              <span>{t.labyrinthSolvedStat}</span>
            </span>
          </div>
        </div>

        <div className="labyrinth-level-strip" role="group" aria-label={t.labyrinthUnlockedStat}>
          {levelNumbers.map((lvl) => {
            const locked = lvl > unlockedLevel;
            const active = lvl === currentLevel;
            const solved = lvl < unlockedLevel;
            return (
              <button
                key={lvl}
                type="button"
                disabled={locked}
                className={`labyrinth-level-btn ${active ? 'active' : ''} ${solved ? 'solved' : ''} ${locked ? 'locked' : ''}`}
                onClick={() => handleSelectLevel(lvl)}
                aria-pressed={active}
                data-level-btn={lvl}
              >
                {locked ? (
                  <LockIcon className="labyrinth-level-lock" />
                ) : (
                  <span>{lvl}</span>
                )}
                {solved && !active && (
                  <span className="labyrinth-level-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="labyrinth-stage-layout">
        <div className="labyrinth-board-card">
          {trapToast && (
            <div className="labyrinth-trap-banner" role="alert" aria-live="assertive">
              <MazeTrapIcon className="labyrinth-trap-banner-icon" />
              <span>{t.labyrinthTrapToast}</span>
            </div>
          )}
          <div
            className={`labyrinth-grid ${trapShaking ? 'is-trap-shaking' : ''}`}
            data-level={maze.level}
            data-variant={maze.variant}
            style={boardStyle}
            onPointerDown={handleGridPointerDown}
            onPointerMove={handleGridPointerMove}
            onPointerUp={handleGridPointerEnd}
            onPointerCancel={handleGridPointerEnd}
            role="grid"
            aria-label={t.labyrinthTitle}
          >
            {mazeMeta.map((rowMeta, r) =>
              rowMeta.map((meta, c) => {
                const key = `${r},${c}`;
                const { isWall, hedgeCornerClasses, pathShadowClasses } = meta;
                const isExit = key === exitKey;
                const isStart = key === startKey;
                const hasBerry = berryKeySet.has(key) && !collectedBerryKeys.has(key);
                const hasTrap = trapKeySet.has(key);
                const isHint = hintKeys.has(key);
                const isVisited = visitedKeys.has(key) && !isWall;
                const isAltFloor = (r + c) % 2 === 1;

                const isVisible = visibleKeySet.has(key) || isHint;
                const isExplored = exploredKeys.has(key);
                const fogState = isVisible ? 'visible' : isExplored ? 'explored' : 'hidden';

                const cellKind = isWall
                  ? 'wall'
                  : isExit
                    ? 'exit'
                    : isStart
                      ? 'start'
                      : 'path';

                return (
                  <div
                    key={key}
                    role="gridcell"
                    className={`labyrinth-cell ${isWall ? 'is-wall' : 'is-path'} ${pathShadowClasses} ${isAltFloor && !isWall ? 'is-alt' : ''} ${isStart ? 'is-start' : ''} ${isExit ? 'is-exit' : ''} ${isHint ? 'is-hint' : ''} fog-${fogState}`}
                    data-row={r}
                    data-col={c}
                    data-cell={cellKind}
                    data-fog={fogState}
                    data-trap={hasTrap ? 'true' : undefined}
                    data-berry={hasBerry ? 'true' : undefined}
                    data-hint={isHint ? 'true' : undefined}
                    onClick={!isWall ? () => handleCellClick(r, c) : undefined}
                  >
                    {isWall && (
                      <MemoHedgeWall
                        hedgeCornerClasses={hedgeCornerClasses}
                        variant={meta.hedgeVariant}
                        openTop={meta.openTop}
                        openBottom={meta.openBottom}
                        openLeft={meta.openLeft}
                        openRight={meta.openRight}
                        bloom={meta.bloom}
                      />
                    )}
                    {!isWall && isVisited && !isExit && !hasBerry && !hasTrap && (
                      <span className="labyrinth-trail-dot" aria-hidden="true" />
                    )}
                    {isHint && !isExit && (
                      <span className="labyrinth-hint-dot" aria-hidden="true" />
                    )}
                    {hasBerry && (
                      <span className="labyrinth-berry" aria-hidden="true">
                        <MazeBerryIcon className="labyrinth-berry-svg" />
                      </span>
                    )}
                    {hasTrap && (
                      <span className="labyrinth-trap" aria-hidden="true">
                        <MazeTrapIcon className="labyrinth-trap-svg" />
                      </span>
                    )}
                    {isExit && (
                      <span className="labyrinth-exit-badge" aria-label={t.labyrinthExitLabel}>
                        <MazeExitIcon className="labyrinth-exit-svg" />
                      </span>
                    )}
                    {fogState !== 'visible' && (
                      <span className="labyrinth-fog-veil" aria-hidden="true" />
                    )}
                  </div>
                );
              }),
            )}

            <div
              className={`labyrinth-player ${bumping ? 'is-bumping' : ''} ${facingLeft ? 'is-flipped' : ''}`}
              data-player-row={playerPos.row}
              data-player-col={playerPos.col}
              style={{
                left: `${(playerPos.col / maze.cols) * 100}%`,
                top: `${(playerPos.row / maze.rows) * 100}%`,
                width: `${100 / maze.cols}%`,
                height: `${100 / maze.rows}%`,
              }}
              aria-label={activeName}
            >
              <PokemonArtwork
                id={activeArtId}
                fallbackId={activePokemon.id}
                shiny={activeShiny}
                name={activeName}
                className="labyrinth-player-art"
              />
            </div>
          </div>

          {winInfo && (
            <div className="labyrinth-win-overlay" role="status" aria-live="polite">
              <div className="labyrinth-win-card">
                <div className="labyrinth-win-art-wrap">
                  <div className="quiz-reveal-rays" aria-hidden="true" />
                  <SparkleIcon className="labyrinth-win-sparkle s1" />
                  <SparkleIcon className="labyrinth-win-sparkle s2" />
                  <PokemonArtwork
                    id={activeArtId}
                    fallbackId={activePokemon.id}
                    shiny={activeShiny}
                    name={activeName}
                    className="labyrinth-win-art"
                  />
                </div>
                <h3 className="labyrinth-win-title">{t.labyrinthWinTitle(currentLevel)}</h3>
                <p className="labyrinth-win-reward">
                  {t.labyrinthWinReward(activeName, winInfo.xpEarned)}
                </p>
                {winInfo.leveledUp && (
                  <span className="labyrinth-levelup-badge">
                    <SparkleIcon className="inline-icon" />
                    <span>
                      {t.levelUpToast} {t.levelLabel} {winInfo.newLevel}!
                    </span>
                  </span>
                )}
                <div className="labyrinth-win-actions">
                  <button
                    type="button"
                    className="btn-primary icon-btn-inline labyrinth-next-btn"
                    onClick={handleNextLevel}
                  >
                    <span>{t.labyrinthNextLevelBtn(currentLevel + 1)}</span>
                    <ArrowRightIcon className="btn-inline-icon" />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary icon-btn-inline"
                    onClick={handleRestart}
                  >
                    <ResetLevelIcon className="btn-inline-icon" />
                    <span>{t.labyrinthPlayAgainBtn}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary icon-btn-inline"
                    onClick={onGoToFeed}
                  >
                    <FeedTabIcon className="btn-inline-icon" />
                    <span>{t.labyrinthGoFeedBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="labyrinth-controls-card">
          <div className="labyrinth-runner-section">
            <div className="labyrinth-runner-header">
              <span className="labyrinth-section-label">{t.labyrinthRunnerLabel}</span>
              <button
                type="button"
                className="labyrinth-runner-all-btn"
                onClick={openRunnerDialog}
              >
                <SearchIcon className="labyrinth-runner-all-icon" />
                <span>{t.labyrinthAllRunnersBtn(runnerBuddies.length)}</span>
              </button>
            </div>
            <div className="labyrinth-runner-carousel">
              <button
                type="button"
                className="labyrinth-runner-arrow"
                data-runner-scroll="left"
                aria-label={t.labyrinthScrollLeft}
                onClick={() => handleScrollRunners(-1)}
                disabled={!canScrollRunnersLeft}
              >
                <DirectionArrowIcon dir="left" className="labyrinth-runner-arrow-icon" />
              </button>
              <div
                ref={runnerStripRef}
                className="labyrinth-runner-strip"
                onScroll={updateRunnerScrollState}
              >
                {runnerBuddies.map((buddy) => {
                  const isSelected = buddy.id === activePokemon.id;
                  const bName = lang === 'de' ? buddy.nameDe : buddy.nameEn;
                  return (
                    <button
                      key={buddy.id}
                      type="button"
                      className={`labyrinth-runner-btn ${isSelected ? 'active' : ''}`}
                      onClick={() => handlePickRunner(buddy.id)}
                      aria-label={bName}
                      aria-pressed={isSelected}
                      title={bName}
                    >
                      <PokemonArtwork
                        id={isSelected ? activeArtId : buddy.id}
                        fallbackId={buddy.id}
                        shiny={isSelected ? activeShiny : false}
                        name={bName}
                        className="labyrinth-runner-art"
                      />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="labyrinth-runner-arrow"
                data-runner-scroll="right"
                aria-label={t.labyrinthScrollRight}
                onClick={() => handleScrollRunners(1)}
                disabled={!canScrollRunnersRight}
              >
                <DirectionArrowIcon dir="right" className="labyrinth-runner-arrow-icon" />
              </button>
            </div>
          </div>

          <div className="labyrinth-dpad" role="group" aria-label={t.labyrinthControlsHint}>
            <div className="labyrinth-dpad-spacer" />
            <button
              type="button"
              className="labyrinth-dpad-btn"
              data-dir="up"
              aria-label="Up"
              onPointerDown={(e) => startDpadHold('up', e)}
              onPointerUp={stopDpadHold}
              onPointerLeave={stopDpadHold}
              onPointerCancel={stopDpadHold}
              onBlur={stopDpadHold}
              onClick={(e) => {
                if (e.detail === 0) attemptStep('up');
              }}
              disabled={Boolean(winInfo)}
            >
              <DirectionArrowIcon dir="up" className="labyrinth-dpad-icon" />
            </button>
            <div className="labyrinth-dpad-spacer" />

            <button
              type="button"
              className="labyrinth-dpad-btn"
              data-dir="left"
              aria-label="Left"
              onPointerDown={(e) => startDpadHold('left', e)}
              onPointerUp={stopDpadHold}
              onPointerLeave={stopDpadHold}
              onPointerCancel={stopDpadHold}
              onBlur={stopDpadHold}
              onClick={(e) => {
                if (e.detail === 0) attemptStep('left');
              }}
              disabled={Boolean(winInfo)}
            >
              <DirectionArrowIcon dir="left" className="labyrinth-dpad-icon" />
            </button>
            <div className="labyrinth-dpad-center" aria-hidden="true">
              <PokeballIcon className="labyrinth-dpad-ball" />
            </div>
            <button
              type="button"
              className="labyrinth-dpad-btn"
              data-dir="right"
              aria-label="Right"
              onPointerDown={(e) => startDpadHold('right', e)}
              onPointerUp={stopDpadHold}
              onPointerLeave={stopDpadHold}
              onPointerCancel={stopDpadHold}
              onBlur={stopDpadHold}
              onClick={(e) => {
                if (e.detail === 0) attemptStep('right');
              }}
              disabled={Boolean(winInfo)}
            >
              <DirectionArrowIcon dir="right" className="labyrinth-dpad-icon" />
            </button>

            <div className="labyrinth-dpad-spacer" />
            <button
              type="button"
              className="labyrinth-dpad-btn"
              data-dir="down"
              aria-label="Down"
              onPointerDown={(e) => startDpadHold('down', e)}
              onPointerUp={stopDpadHold}
              onPointerLeave={stopDpadHold}
              onPointerCancel={stopDpadHold}
              onBlur={stopDpadHold}
              onClick={(e) => {
                if (e.detail === 0) attemptStep('down');
              }}
              disabled={Boolean(winInfo)}
            >
              <DirectionArrowIcon dir="down" className="labyrinth-dpad-icon" />
            </button>
            <div className="labyrinth-dpad-spacer" />
          </div>

          <div className="labyrinth-action-row">
            <button
              type="button"
              className="btn-secondary icon-btn-inline labyrinth-action-btn"
              onClick={handleShowHint}
              disabled={Boolean(winInfo)}
            >
              <LightbulbIcon className="btn-inline-icon" />
              <span>{t.labyrinthHintBtn}</span>
            </button>
            <button
              type="button"
              className="btn-secondary icon-btn-inline labyrinth-action-btn"
              onClick={handleRestart}
            >
              <ResetLevelIcon className="btn-inline-icon" />
              <span>{t.labyrinthRestartBtn}</span>
            </button>
            <button
              type="button"
              className="btn-secondary icon-btn-inline labyrinth-action-btn"
              onClick={handleNewMaze}
            >
              <DiceIcon className="btn-inline-icon" />
              <span>{t.labyrinthNewMazeBtn}</span>
            </button>
          </div>

          <p className="labyrinth-controls-hint">{t.labyrinthControlsHint}</p>
          <div className="labyrinth-trap-legend">
            <MazeTrapIcon className="labyrinth-trap-legend-icon" />
            <span>{t.labyrinthTrapLegend}</span>
          </div>
        </aside>
      </div>

      {showRunnerModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.labyrinthRunnerDialogTitle}
          onClick={() => {
            playCloseSound(soundEnabled);
            closeRunnerDialog();
          }}
        >
          <div
            className="modal-card labyrinth-runner-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => {
                playCloseSound(soundEnabled);
                closeRunnerDialog();
              }}
              aria-label={t.closeLabel}
            >
              ×
            </button>
            <h3 className="modal-name">{t.labyrinthRunnerDialogTitle}</h3>

            <div className="labyrinth-runner-search-row">
              <div className="search-input-wrap">
                <SearchIcon className="labyrinth-runner-input-icon" />
                <input
                  type="text"
                  className="pokedex-search labyrinth-runner-search-input"
                  value={isRunnerListening && runnerInterimTranscript ? runnerInterimTranscript : runnerQuery}
                  onChange={(e) => {
                    setRunnerVoiceError(null);
                    setRunnerQuery(e.target.value);
                    setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                  }}
                  placeholder={isRunnerListening ? t.voiceListening : t.labyrinthSearchPlaceholder}
                  aria-label={t.labyrinthSearchPlaceholder}
                />
                {hasRunnerFilter && !isRunnerListening && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRunnerQuery('');
                      setRunnerTypeFilter(null);
                      setRunnerVoiceError(null);
                      setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                    }}
                    aria-label={t.clearAllBtn}
                    title={t.clearAllBtn}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`voice-search-btn ${isRunnerListening ? 'listening' : ''}`}
                onPointerDown={handleRunnerMicPointerDown}
                onPointerUp={handleRunnerMicPointerUp}
                onPointerCancel={handleRunnerMicPointerUp}
                onClick={handleRunnerMicClick}
                onContextMenu={(e) => e.preventDefault()}
                disabled={!voiceSupported}
                title={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
                aria-label={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
                aria-pressed={isRunnerListening}
              >
                <MicIcon className="inline-icon" />
              </button>
              <button
                type="button"
                className="labyrinth-runner-dice-btn"
                onClick={handleSurpriseRunner}
                title={t.surpriseBtn}
                aria-label={t.surpriseBtn}
              >
                <DiceIcon className="inline-icon" />
              </button>
            </div>

            {runnerVoiceError && (
              <p className="labyrinth-runner-voice-error" role="status" aria-live="polite">
                {runnerVoiceError}
              </p>
            )}

            <div className="labyrinth-runner-scope-row" role="group">
              <button
                type="button"
                className={`labyrinth-runner-scope-btn ${effectiveRunnerScope === 'buddies' ? 'active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  setRunnerScope('buddies');
                  setRunnerQuery('');
                  setRunnerTypeFilter(null);
                  setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                }}
                aria-pressed={effectiveRunnerScope === 'buddies'}
              >
                <HeartIcon className="labyrinth-runner-scope-icon" />
                <span>
                  {t.labyrinthScopeBuddies} ({runnerBuddies.length})
                </span>
              </button>
              <button
                type="button"
                className={`labyrinth-runner-scope-btn ${effectiveRunnerScope === 'all' ? 'active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  setRunnerScope('all');
                  setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                }}
                aria-pressed={effectiveRunnerScope === 'all'}
              >
                <PokeballIcon className="labyrinth-runner-scope-icon" />
                <span>
                  {t.labyrinthScopeAll} ({pokemonList.length})
                </span>
              </button>
            </div>

            <div className="labyrinth-runner-type-strip" role="group" aria-label={t.allTypesLabel}>
              {RUNNER_TYPE_LIST.map((type) => {
                const active = runnerTypeFilter === type;
                const label = getTypeLabel(type, lang);
                return (
                  <button
                    key={type}
                    type="button"
                    className={`labyrinth-runner-type-btn ${active ? 'active' : ''}`}
                    style={{ backgroundColor: TYPE_COLORS[type] || '#64748b' }}
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRunnerTypeFilter(active ? null : type);
                      setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                    }}
                    aria-label={label}
                    title={label}
                    aria-pressed={active}
                    data-runner-type={type}
                  >
                    <PokemonTypeIcon type={type} className="labyrinth-runner-type-icon" />
                  </button>
                );
              })}
            </div>

            <div className="labyrinth-runner-modal-grid">
              {visibleModalRunners.map((buddy) => {
                const isSelected = buddy.id === activePokemon.id;
                const bName = lang === 'de' ? buddy.nameDe : buddy.nameEn;
                return (
                  <button
                    key={buddy.id}
                    type="button"
                    className={`labyrinth-runner-modal-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      handlePickRunner(buddy.id);
                      closeRunnerDialog();
                    }}
                    aria-pressed={isSelected}
                  >
                    <span className="labyrinth-runner-modal-meta">
                      {formatDexNumber(buddy.id)}
                    </span>
                    <PokemonArtwork
                      id={isSelected ? activeArtId : buddy.id}
                      fallbackId={buddy.id}
                      shiny={isSelected ? activeShiny : false}
                      name={bName}
                      className="labyrinth-runner-modal-art"
                      lazy
                    />
                    <span className="labyrinth-runner-modal-name">{bName}</span>
                  </button>
                );
              })}
              {filteredModalRunners.length === 0 && (
                <div className="labyrinth-runner-empty">
                  <p>{t.emptySearch}</p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRunnerQuery('');
                      setRunnerTypeFilter(null);
                      setRunnerVisibleCount(RUNNER_PAGE_SIZE);
                    }}
                  >
                    {t.clearAllBtn}
                  </button>
                </div>
              )}
              {remainingModalRunners > 0 && (
                <button
                  type="button"
                  className="btn-secondary labyrinth-runner-load-more"
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setRunnerVisibleCount((prev) => prev + RUNNER_PAGE_SIZE);
                  }}
                >
                  {t.loadMore(remainingModalRunners)}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
