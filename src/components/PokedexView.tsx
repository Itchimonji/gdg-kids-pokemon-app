import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, PokemonCareState, PokemonEntry, PokemonFormEntry } from '../types';
import {
  TYPE_COLORS,
  formatDexNumber,
  getAllSearchableTypes,
  getFormTagLabel,
  getSpriteFallbackUrl,
  getTypeLabel,
} from '../utils/pokemonAssets';
import {
  playClickSound,
  playCloseSound,
  playFoundSound,
  playPokemonCry,
  playSelectSound,
  playShinySound,
  speakPokemonName,
  startSpeechListenDuck,
} from '../utils/sound';
import { resolveSpokenPokemonQuery } from '../utils/voiceMatch';
import {
  DiceIcon,
  EyeIcon,
  FeedTabIcon,
  GridIcon,
  MicIcon,
  SparkleIcon,
  SpeakerIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';
import { PokemonTypeIcon, TypeChip } from './TypeChip';

interface PokedexViewProps {
  pokemonList: PokemonEntry[];
  discoveredIds: number[];
  careById: Record<number, PokemonCareState>;
  totalFeeds: number;
  lang: Lang;
  soundEnabled: boolean;
  onFeedPokemon: (id: number, formId?: number | null, shiny?: boolean) => void;
}

interface CatalogCardItem {
  key: string;
  species: PokemonEntry;
  form: PokemonFormEntry | null;
  artworkId: number;
  nameEn: string;
  nameDe: string;
  types: string[];
  isAlternateForm: boolean;
}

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

const PAGE_SIZE = 24;
const GENERATIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const GEN_STARTER_IDS: Record<number, number> = {
  1: 1,
  2: 152,
  3: 252,
  4: 387,
  5: 495,
  6: 650,
  7: 722,
  8: 810,
  9: 906,
};
const ALL_TYPES = [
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

export function PokedexView({
  pokemonList,
  discoveredIds,
  careById,
  totalFeeds,
  lang,
  soundEnabled,
  onFeedPokemon,
}: PokedexViewProps) {
  const t = TRANSLATIONS[lang];
  const [query, setQuery] = useState('');
  const [genFilter, setGenFilter] = useState<number | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'discovered' | 'fed' | 'forms'>('all');
  const [shinyMode, setShinyMode] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedSpecies, setSelectedSpecies] = useState<PokemonEntry | null>(null);
  const [selectedFormId, setSelectedFormId] = useState<number | null>(null);
  const [modalShiny, setModalShiny] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [filtersForcedOpen, setFiltersForcedOpen] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const releaseMicDuckRef = useRef<(() => void) | null>(null);
  const micPressStartRef = useRef<number>(0);
  const startedOnPressRef = useRef<boolean>(false);
  const handledByPointerRef = useRef<boolean>(false);
  const latestInterimRef = useRef<string>('');
  const receivedFinalRef = useRef<boolean>(false);
  const stopFallbackTimerRef = useRef<number | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const controlsCardRef = useRef<HTMLElement | null>(null);
  const baselineHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 800,
  );
  const lastWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );
  const scrollTimersRef = useRef<number[]>([]);

  const clearScrollTimers = useCallback(() => {
    for (const timerId of scrollTimersRef.current) {
      window.clearTimeout(timerId);
    }
    scrollTimersRef.current = [];
  }, []);

  const scrollResultsIntoView = useCallback(() => {
    const target = controlsCardRef.current;
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    clearScrollTimers();
    for (const delay of [120, 320]) {
      const id = window.setTimeout(() => {
        controlsCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, delay);
      scrollTimersRef.current.push(id);
    }
  }, [clearScrollTimers]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;

    const handleViewportChange = () => {
      if (window.innerWidth !== lastWidthRef.current) {
        lastWidthRef.current = window.innerWidth;
        baselineHeightRef.current = window.innerHeight;
      }

      const visibleHeight = Math.min(window.innerHeight, vv?.height ?? window.innerHeight);
      if (visibleHeight > baselineHeightRef.current) {
        baselineHeightRef.current = visibleHeight;
      }

      const inset = Math.max(0, Math.round(baselineHeightRef.current - visibleHeight));
      const openInset = inset > 120 ? inset : 0;
      setKeyboardInset(openInset);

      if (openInset > 0 && document.activeElement === searchInputRef.current) {
        scrollResultsIntoView();
      }
    };

    window.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('scroll', handleViewportChange);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('scroll', handleViewportChange);
      clearScrollTimers();
    };
  }, [scrollResultsIntoView, clearScrollTimers]);

  const isCoarseShortViewport =
    isSearchFocused &&
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches &&
    (window.visualViewport?.height ?? window.innerHeight) < 520;

  const keyboardSearchActive =
    isSearchFocused && !filtersForcedOpen && (keyboardInset > 120 || isCoarseShortViewport);

  const voiceSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  const { pokemonById, parentById } = useMemo(() => {
    const byId = new Map<number, PokemonEntry>();
    const parents = new Map<number, number>();
    for (const species of pokemonList) {
      byId.set(species.id, species);
      if (species.evolvesTo) {
        for (const nextId of species.evolvesTo) {
          if (!parents.has(nextId)) {
            parents.set(nextId, species.id);
          }
        }
      }
    }
    return { pokemonById: byId, parentById: parents };
  }, [pokemonList]);

  const evolutionStages = useMemo<PokemonEntry[][]>(() => {
    if (!selectedSpecies) return [];
    let rootId = selectedSpecies.id;
    const seenUp = new Set<number>([rootId]);
    while (parentById.has(rootId)) {
      const parentId = parentById.get(rootId)!;
      if (seenUp.has(parentId)) break;
      seenUp.add(parentId);
      rootId = parentId;
    }

    const stages: PokemonEntry[][] = [];
    const visited = new Set<number>([rootId]);
    let frontier = [rootId];
    while (frontier.length > 0 && stages.length < 5) {
      const entries = frontier
        .map((id) => pokemonById.get(id))
        .filter((p): p is PokemonEntry => Boolean(p));
      if (entries.length === 0) break;
      stages.push(entries);

      const nextFrontier: number[] = [];
      for (const entry of entries) {
        for (const targetId of entry.evolvesTo ?? []) {
          if (!visited.has(targetId) && pokemonById.has(targetId)) {
            visited.add(targetId);
            nextFrontier.push(targetId);
          }
        }
      }
      frontier = nextFrontier;
    }

    const totalSpecies = stages.reduce((sum, group) => sum + group.length, 0);
    return totalSpecies >= 2 ? stages : [];
  }, [selectedSpecies, pokemonById, parentById]);

  const catalogItems = useMemo<CatalogCardItem[]>(() => {
    const items: CatalogCardItem[] = [];
    for (const species of pokemonList) {
      items.push({
        key: `${species.id}-base`,
        species,
        form: null,
        artworkId: species.id,
        nameEn: species.nameEn,
        nameDe: species.nameDe,
        types: species.types,
        isAlternateForm: false,
      });

      if (species.forms && species.forms.length > 0) {
        for (const form of species.forms) {
          items.push({
            key: `${species.id}-form-${form.formId}`,
            species,
            form,
            artworkId: form.formId,
            nameEn: form.nameEn,
            nameDe: form.nameDe,
            types: form.types,
            isAlternateForm: true,
          });
        }
      }
    }
    return items;
  }, [pokemonList]);

  const totalFormsCount = catalogItems.length - pokemonList.length;

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase().replace(/^#/, '');
    return catalogItems.filter((item) => {
      if (genFilter !== 'all' && item.species.generation !== genFilter) return false;
      if (typeFilter && !item.types.includes(typeFilter)) return false;
      if (statusFilter === 'discovered' && !discoveredSet.has(item.species.id)) return false;
      if (statusFilter === 'fed' && !(careById[item.species.id]?.timesFed > 0)) return false;
      if (statusFilter === 'forms' && !item.isAlternateForm) return false;

      if (!trimmed) return true;

      const typeTokens = getAllSearchableTypes(item.types);
      return (
        String(item.species.id).includes(trimmed) ||
        item.nameEn.toLowerCase().includes(trimmed) ||
        item.nameDe.toLowerCase().includes(trimmed) ||
        item.species.nameEn.toLowerCase().includes(trimmed) ||
        item.species.nameDe.toLowerCase().includes(trimmed) ||
        (item.form ? item.form.tag.toLowerCase().includes(trimmed) : false) ||
        (item.form ? item.form.slug.toLowerCase().includes(trimmed) : false) ||
        typeTokens.some((tok) => tok.includes(trimmed))
      );
    });
  }, [catalogItems, query, genFilter, typeFilter, statusFilter, discoveredSet, careById]);

  const shown = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - shown.length);

  const hasActiveFilters =
    query.trim().length > 0 ||
    typeFilter !== null ||
    statusFilter !== 'all' ||
    genFilter !== 'all' ||
    shinyMode;

  useEffect(() => {
    return () => {
      if (stopFallbackTimerRef.current !== null) {
        window.clearTimeout(stopFallbackTimerRef.current);
        stopFallbackTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort?.();
        } catch {
          // Ignore abort errors on unmount
        }
        recognitionRef.current = null;
      }
      if (releaseMicDuckRef.current) {
        releaseMicDuckRef.current();
        releaseMicDuckRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (remaining <= 0) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const node = loadMoreSentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + PAGE_SIZE);
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [remaining]);

  const releaseVoiceSession = () => {
    if (stopFallbackTimerRef.current !== null) {
      window.clearTimeout(stopFallbackTimerRef.current);
      stopFallbackTimerRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
    latestInterimRef.current = '';
    receivedFinalRef.current = false;
    if (releaseMicDuckRef.current) {
      releaseMicDuckRef.current();
      releaseMicDuckRef.current = null;
    }
    recognitionRef.current = null;
  };

  const handleResetPage = (update: () => void, playTick = false) => {
    if (playTick) playClickSound(soundEnabled);
    setVoiceError(null);
    update();
    setVisibleCount(PAGE_SIZE);
  };

  const handleClearAll = () => {
    playClickSound(soundEnabled);
    setQuery('');
    setTypeFilter(null);
    setStatusFilter('all');
    setGenFilter('all');
    setShinyMode(false);
    setVoiceError(null);
    setVisibleCount(PAGE_SIZE);
  };

  const stopVoiceListening = () => {
    const rec = recognitionRef.current;
    if (!rec) {
      releaseVoiceSession();
      return;
    }
    try {
      rec.stop();
    } catch {
      releaseVoiceSession();
      return;
    }
    if (stopFallbackTimerRef.current !== null) {
      window.clearTimeout(stopFallbackTimerRef.current);
    }
    stopFallbackTimerRef.current = window.setTimeout(() => {
      stopFallbackTimerRef.current = null;
      releaseVoiceSession();
    }, 1500);
  };

  const startVoiceListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || recognitionRef.current) return;

    playClickSound(soundEnabled);
    setVoiceError(null);
    setInterimTranscript('');
    latestInterimRef.current = '';
    receivedFinalRef.current = false;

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
        receivedFinalRef.current = true;
        latestInterimRef.current = '';
        const resolved = resolveSpokenPokemonQuery(finalAlternatives, pokemonList, lang);
        setInterimTranscript('');
        if (resolved.query) {
          setQuery(resolved.query);
          setVisibleCount(PAGE_SIZE);
          setVoiceError(null);
          playFoundSound(soundEnabled);
        }
      } else if (latestInterim) {
        latestInterimRef.current = latestInterim;
        setInterimTranscript(latestInterim);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError(t.voiceDeniedHint);
      } else if (code === 'no-speech' && !latestInterimRef.current) {
        setVoiceError(t.voiceNoSpeechHint);
      }
      releaseVoiceSession();
    };

    recognition.onend = () => {
      if (!receivedFinalRef.current && latestInterimRef.current) {
        const resolved = resolveSpokenPokemonQuery(
          [latestInterimRef.current],
          pokemonList,
          lang,
        );
        if (resolved.query) {
          setQuery(resolved.query);
          setVisibleCount(PAGE_SIZE);
          setVoiceError(null);
          playFoundSound(soundEnabled);
        }
      }
      releaseVoiceSession();
    };

    if (releaseMicDuckRef.current) {
      releaseMicDuckRef.current();
    }
    releaseMicDuckRef.current = startSpeechListenDuck();
    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      releaseVoiceSession();
    }
  };

  const handleMicPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!voiceSupported) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    handledByPointerRef.current = true;
    micPressStartRef.current = Date.now();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    if (!isListening && !recognitionRef.current) {
      startedOnPressRef.current = true;
      startVoiceListening();
    } else {
      startedOnPressRef.current = false;
    }
  };

  const handleMicPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!voiceSupported) return;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore pointer capture errors
    }
    const holdMs = Date.now() - micPressStartRef.current;
    if (!startedOnPressRef.current || holdMs >= 350) {
      stopVoiceListening();
    }
  };

  const handleMicClick = () => {
    if (handledByPointerRef.current) {
      handledByPointerRef.current = false;
      return;
    }
    if (!voiceSupported) return;
    if (isListening || recognitionRef.current) {
      stopVoiceListening();
    } else {
      startVoiceListening();
    }
  };

  const handleToggleShinyMode = () => {
    const next = !shinyMode;
    setShinyMode(next);
    if (next) {
      playShinySound(soundEnabled);
    } else {
      playClickSound(soundEnabled);
    }
  };

  const handleOpenModal = (item: CatalogCardItem) => {
    searchInputRef.current?.blur();
    playSelectSound(soundEnabled);
    setSelectedSpecies(item.species);
    setSelectedFormId(item.form ? item.form.formId : null);
    setModalShiny(shinyMode);
  };

  const handleSurprisePokemon = () => {
    const source = filtered.length > 0 ? filtered : catalogItems;
    if (source.length === 0) return;
    const pick = source[Math.floor(Math.random() * source.length)];
    playFoundSound(soundEnabled);
    playPokemonCry({
      id: pick.artworkId,
      fallbackId: pick.species.id,
      primaryType: pick.types[0],
      mood: 'playful',
      enabled: soundEnabled,
    });
    setSelectedSpecies(pick.species);
    setSelectedFormId(pick.form ? pick.form.formId : null);
    setModalShiny(shinyMode);
  };

  const handleCloseModal = () => {
    playCloseSound(soundEnabled);
    setSelectedSpecies(null);
    setSelectedFormId(null);
  };

  const activeModalForm =
    selectedSpecies && selectedFormId !== null
      ? selectedSpecies.forms?.find((f) => f.formId === selectedFormId) ?? null
      : null;

  const modalDisplayName = selectedSpecies
    ? activeModalForm
      ? lang === 'de'
        ? activeModalForm.nameDe
        : activeModalForm.nameEn
      : lang === 'de'
        ? selectedSpecies.nameDe
        : selectedSpecies.nameEn
    : '';

  const modalAltName = selectedSpecies
    ? activeModalForm
      ? lang === 'de'
        ? activeModalForm.nameEn
        : activeModalForm.nameDe
      : lang === 'de'
        ? selectedSpecies.nameEn
        : selectedSpecies.nameDe
    : '';

  const modalTypes = activeModalForm ? activeModalForm.types : selectedSpecies?.types ?? [];
  const modalArtworkId = activeModalForm ? activeModalForm.formId : selectedSpecies?.id ?? 1;

  return (
    <div
      className={`pokedex-view ${keyboardSearchActive ? 'keyboard-search-mode' : ''}`}
      data-keyboard-open={keyboardSearchActive ? 'true' : 'false'}
      style={{ ['--kb-inset' as string]: `${keyboardInset}px` }}
    >
      <section className="pokedex-stats-row">
        <div className="stat-card">
          <span className="stat-label-row">
            <EyeIcon className="stat-icon eye" />
            <span className="stat-label">{t.discoveredStat}</span>
          </span>
          <strong className="stat-value">
            {discoveredIds.length} / {pokemonList.length}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label-row">
            <FeedTabIcon className="stat-icon" />
            <span className="stat-label">{t.totalFeedsStat}</span>
          </span>
          <strong className="stat-value">{totalFeeds}</strong>
        </div>
      </section>

      <section ref={controlsCardRef} className="pokedex-controls-card">
        <div className="search-row">
          <div className="search-input-wrap">
            <input
              ref={searchInputRef}
              type="text"
              className="pokedex-search"
              value={isListening && interimTranscript ? interimTranscript : query}
              onChange={(e) => handleResetPage(() => setQuery(e.target.value))}
              onFocus={() => {
                setIsSearchFocused(true);
                setFiltersForcedOpen(false);
                if (
                  keyboardInset > 120 ||
                  (controlsCardRef.current &&
                    controlsCardRef.current.getBoundingClientRect().top > 120 &&
                    window.matchMedia('(pointer: coarse)').matches)
                ) {
                  scrollResultsIntoView();
                }
              }}
              onBlur={() => {
                setIsSearchFocused(false);
                setFiltersForcedOpen(false);
              }}
              placeholder={isListening ? t.voiceListening : t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
            {hasActiveFilters && !isListening && (
              <button
                type="button"
                className="search-clear-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClearAll}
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
            className={`voice-search-btn ${isListening ? 'listening' : ''}`}
            onPointerDown={handleMicPointerDown}
            onPointerUp={handleMicPointerUp}
            onPointerCancel={handleMicPointerUp}
            onClick={handleMicClick}
            onContextMenu={(e) => e.preventDefault()}
            disabled={!voiceSupported}
            title={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
            aria-label={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
            aria-pressed={isListening}
          >
            <MicIcon className="inline-icon" />
          </button>
          <button
            type="button"
            className="surprise-btn"
            onClick={handleSurprisePokemon}
            title={t.surpriseBtn}
            aria-label={t.surpriseBtn}
          >
            <DiceIcon className="inline-icon" />
            <span>{t.surpriseBtn}</span>
          </button>
          <button
            type="button"
            className={`shiny-toggle ${shinyMode ? 'active' : ''}`}
            onClick={handleToggleShinyMode}
            aria-pressed={shinyMode}
          >
            <SparkleIcon className="inline-icon" />
            <span>{t.shinyMode}</span>
          </button>
        </div>

        {voiceError && (
          <p className="voice-feedback-hint" role="status" aria-live="polite">
            {voiceError}
          </p>
        )}

        <div className="pokedex-filters-collapsible">
          <div className="type-filter-bar" role="group" aria-label={t.allTypesLabel}>
          <button
            type="button"
            className={`type-filter-dot all-dot ${typeFilter === null ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setTypeFilter(null), true)}
            title={t.allTypesLabel}
            aria-label={t.allTypesLabel}
            aria-pressed={typeFilter === null}
          >
            <GridIcon className="type-filter-svg" />
          </button>
          {ALL_TYPES.map((type) => {
            const label = getTypeLabel(type, lang);
            const active = typeFilter === type;
            return (
              <button
                key={type}
                type="button"
                className={`type-filter-dot ${active ? 'active' : ''}`}
                style={{ backgroundColor: TYPE_COLORS[type] || '#64748b' }}
                onClick={() =>
                  handleResetPage(() => setTypeFilter(active ? null : type), true)
                }
                title={label}
                aria-label={label}
                aria-pressed={active}
              >
                <PokemonTypeIcon type={type} className="type-filter-svg" />
              </button>
            );
          })}
        </div>

        <div className="status-pills">
          <button
            type="button"
            className={`filter-pill icon-pill ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setStatusFilter('all'), true)}
          >
            <GridIcon className="pill-icon" />
            <span>{t.filterAll}</span>
          </button>
          <button
            type="button"
            className={`filter-pill icon-pill ${statusFilter === 'forms' ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setStatusFilter('forms'), true)}
          >
            <SparkleIcon className="pill-icon" />
            <span>
              {t.filterForms} ({totalFormsCount})
            </span>
          </button>
          <button
            type="button"
            className={`filter-pill icon-pill ${statusFilter === 'discovered' ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setStatusFilter('discovered'), true)}
          >
            <EyeIcon className="pill-icon" />
            <span>{t.filterDiscovered}</span>
          </button>
          <button
            type="button"
            className={`filter-pill icon-pill ${statusFilter === 'fed' ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setStatusFilter('fed'), true)}
          >
            <FeedTabIcon className="pill-icon" />
            <span>{t.filterFed}</span>
          </button>
        </div>

        <div className="gen-pills">
          <button
            type="button"
            className={`filter-pill icon-pill ${genFilter === 'all' ? 'active' : ''}`}
            onClick={() => handleResetPage(() => setGenFilter('all'), true)}
          >
            <GridIcon className="pill-icon" />
            <span>{t.allGens}</span>
          </button>
          {GENERATIONS.map((gen) => (
            <button
              key={gen}
              type="button"
              className={`filter-pill gen-pill ${genFilter === gen ? 'active' : ''}`}
              onClick={() => handleResetPage(() => setGenFilter(gen), true)}
            >
              <img
                src={getSpriteFallbackUrl(GEN_STARTER_IDS[gen])}
                alt=""
                className="gen-starter-img"
                loading="lazy"
                aria-hidden="true"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span>{t.generationLabel(gen)}</span>
            </button>
          ))}
        </div>

        </div>

        <div className="showing-count-row">
          <p className="showing-count">
            {t.showingCount(shown.length, filtered.length)} · {t.typeSearchHint}
          </p>
          {keyboardSearchActive && (
            <button
              type="button"
              className="show-filters-pill"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                playClickSound(soundEnabled);
                setFiltersForcedOpen(true);
                searchInputRef.current?.blur();
              }}
            >
              {t.showFiltersBtn}
            </button>
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="empty-pokedex">
          <p>{t.emptySearch}</p>
        </div>
      ) : (
        <>
          <div className="pokedex-grid">
            {shown.map((item) => {
              const isDiscovered = discoveredSet.has(item.species.id);
              const timesFed = careById[item.species.id]?.timesFed ?? 0;
              const name = lang === 'de' ? item.nameDe : item.nameEn;
              const altName = lang === 'de' ? item.nameEn : item.nameDe;

              return (
                <button
                  key={item.key}
                  type="button"
                  className={`dex-card ${isDiscovered ? 'discovered' : ''} ${shinyMode ? 'is-shiny' : ''}`}
                  onClick={() => handleOpenModal(item)}
                >
                  <div className="dex-card-top">
                    <span className="dex-num">{formatDexNumber(item.species.id)}</span>
                    <div className="dex-badge-group">
                      {item.form && (
                        <span className="mini-badge form">
                          {getFormTagLabel(item.form.tag, lang)}
                        </span>
                      )}
                      {shinyMode && (
                        <span className="mini-badge shiny" aria-label={t.shinyBadge}>
                          <SparkleIcon className="tiny-sparkle" />
                        </span>
                      )}
                      {!item.form && !shinyMode && timesFed > 0 && (
                        <span className="mini-badge fed">{t.fedTag}</span>
                      )}
                      {!item.form && !shinyMode && timesFed === 0 && isDiscovered && (
                        <span className="mini-badge found">{t.discoveredTag}</span>
                      )}
                    </div>
                  </div>
                  <PokemonArtwork
                    id={item.artworkId}
                    fallbackId={item.species.id}
                    shiny={shinyMode}
                    name={name}
                    className="dex-card-img"
                    lazy
                  />
                  <strong className="dex-card-name">{name}</strong>
                  {altName !== name && <span className="dex-card-alt">{altName}</span>}
                  {item.types.length > 0 && (
                    <div className="dex-card-types">
                      {item.types.map((type) => (
                        <TypeChip key={type} type={type} lang={lang} size="sm" />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {remaining > 0 && (
            <>
              <div ref={loadMoreSentinelRef} className="load-more-sentinel" aria-hidden="true" />
              <div className="load-more-wrap">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setVisibleCount((c) => c + PAGE_SIZE);
                  }}
                >
                  {t.loadMore(remaining)}
                </button>
              </div>
            </>
          )}
        </>
      )}

      {selectedSpecies && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={handleCloseModal}
        >
          <div
            className={`modal-card ${modalShiny ? 'is-shiny' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={handleCloseModal}
              aria-label={t.closeLabel}
            >
              ×
            </button>

            <div className="modal-artwork-wrap">
              <PokemonArtwork
                id={modalArtworkId}
                fallbackId={selectedSpecies.id}
                shiny={modalShiny}
                name={modalDisplayName}
                className="modal-artwork"
              />
            </div>

            <div className="modal-pill-row">
              <span className="dex-pill">{formatDexNumber(selectedSpecies.id)}</span>
              <button
                type="button"
                className={`shiny-toggle compact ${modalShiny ? 'active' : ''}`}
                onClick={() => {
                  const next = !modalShiny;
                  setModalShiny(next);
                  if (next) playShinySound(soundEnabled);
                  else playClickSound(soundEnabled);
                }}
                aria-pressed={modalShiny}
              >
                <SparkleIcon className="inline-icon" />
                <span>{modalShiny ? t.shinyLabel : t.normalLabel}</span>
              </button>
            </div>

            <div className="name-speak-row centered">
              <h3 className="modal-name">{modalDisplayName}</h3>
              <button
                type="button"
                className="speak-btn"
                onClick={() => speakPokemonName(modalDisplayName, lang, soundEnabled)}
                disabled={!soundEnabled}
                aria-label={`${t.speakName}: ${modalDisplayName}`}
              >
                <SpeakerIcon muted={!soundEnabled} className="inline-icon" />
                <span>{t.speakName}</span>
              </button>
            </div>
            {modalAltName !== modalDisplayName && (
              <p className="stage-alt-name">{modalAltName}</p>
            )}
            <div className="type-row centered">
              {modalTypes.map((type) => (
                <TypeChip key={type} type={type} lang={lang} size="md" />
              ))}
              <span className="type-pill" style={{ backgroundColor: '#475569' }}>
                {t.generationLabel(selectedSpecies.generation)}
              </span>
            </div>

            {selectedSpecies.forms && selectedSpecies.forms.length > 0 && (
              <div className="form-switcher">
                <span className="form-switcher-label">{t.formsLabel}:</span>
                <div className="form-switcher-pills">
                  <button
                    type="button"
                    className={`filter-pill form-thumb-pill ${selectedFormId === null ? 'active' : ''}`}
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setSelectedFormId(null);
                    }}
                  >
                    <PokemonArtwork
                      id={selectedSpecies.id}
                      shiny={modalShiny}
                      name={t.normalFormLabel}
                      className="form-thumb-img"
                    />
                    <span>{t.normalFormLabel}</span>
                  </button>
                  {selectedSpecies.forms.map((form) => (
                    <button
                      key={form.formId}
                      type="button"
                      className={`filter-pill form-thumb-pill ${selectedFormId === form.formId ? 'active' : ''}`}
                      onClick={() => {
                        playSelectSound(soundEnabled);
                        setSelectedFormId(form.formId);
                      }}
                    >
                      <PokemonArtwork
                        id={form.formId}
                        fallbackId={selectedSpecies.id}
                        shiny={modalShiny}
                        name={getFormTagLabel(form.tag, lang)}
                        className="form-thumb-img"
                      />
                      <span>{getFormTagLabel(form.tag, lang)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {evolutionStages.length > 0 && (
              <div className="evo-chain-section">
                <span className="form-switcher-label">{t.evolutionChainLabel}</span>
                <div className="evo-chain-flow">
                  {evolutionStages.map((stage, stageIdx) => (
                    <div key={stageIdx} className="evo-stage-row">
                      {stageIdx > 0 && (
                        <span className="evo-stage-arrow" aria-hidden="true">→</span>
                      )}
                      <div className="evo-stage-group">
                        {stage.map((entry) => {
                          const entryName = lang === 'de' ? entry.nameDe : entry.nameEn;
                          const isCurrent = entry.id === selectedSpecies.id;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              className={`evo-stage-btn ${isCurrent ? 'active' : ''}`}
                              onClick={() => {
                                if (isCurrent) return;
                                playSelectSound(soundEnabled);
                                playPokemonCry({
                                  id: entry.id,
                                  primaryType: entry.types[0],
                                  mood: 'normal',
                                  enabled: soundEnabled,
                                });
                                setSelectedSpecies(entry);
                                setSelectedFormId(null);
                              }}
                              aria-pressed={isCurrent}
                            >
                              <PokemonArtwork
                                id={entry.id}
                                shiny={modalShiny}
                                name={entryName}
                                className="evo-stage-img"
                              />
                              <span>{entryName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {careById[selectedSpecies.id] && (
              <p className="modal-care-summary">
                {t.levelLabel} {careById[selectedSpecies.id].level} · {t.timesFedLabel}:{' '}
                {careById[selectedSpecies.id].timesFed}
              </p>
            )}

            <button
              type="button"
              className="btn-primary modal-feed-btn icon-btn-inline"
              onClick={() => {
                onFeedPokemon(selectedSpecies.id, selectedFormId, modalShiny);
                setSelectedSpecies(null);
                setSelectedFormId(null);
              }}
            >
              <FeedTabIcon className="btn-inline-icon" />
              <span>
                {t.feedThisPokemon} {modalDisplayName}!
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
