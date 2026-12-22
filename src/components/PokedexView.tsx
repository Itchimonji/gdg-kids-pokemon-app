import { useMemo, useRef, useState } from 'react';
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
  playSelectSound,
  playShinySound,
  speakPokemonName,
} from '../utils/sound';
import {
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
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

const PAGE_SIZE = 60;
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
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const voiceSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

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

  const handleResetPage = (update: () => void, playTick = false) => {
    if (playTick) playClickSound(soundEnabled);
    update();
    setVisibleCount(PAGE_SIZE);
  };

  const handleVoiceSearch = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    playClickSound(soundEnabled);
    const recognition = new Ctor();
    recognition.lang = lang === 'de' ? 'de-DE' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript ?? '';
      const cleaned = spoken.trim().replace(/[.,!?]+$/g, '');
      if (cleaned) {
        setQuery(cleaned);
        setVisibleCount(PAGE_SIZE);
        playFoundSound(soundEnabled);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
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
    playSelectSound(soundEnabled);
    setSelectedSpecies(item.species);
    setSelectedFormId(item.form ? item.form.formId : null);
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
    <div className="pokedex-view">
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

      <section className="pokedex-controls-card">
        <div className="search-row">
          <input
            type="search"
            className="pokedex-search"
            value={query}
            onChange={(e) => handleResetPage(() => setQuery(e.target.value))}
            placeholder={isListening ? t.voiceListening : t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
          />
          <button
            type="button"
            className={`voice-search-btn ${isListening ? 'listening' : ''}`}
            onClick={handleVoiceSearch}
            disabled={!voiceSupported}
            title={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
            aria-label={voiceSupported ? t.voiceSearchLabel : t.voiceNotSupported}
            aria-pressed={isListening}
          >
            <MicIcon className="inline-icon" />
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
              />
              <span>{t.generationLabel(gen)}</span>
            </button>
          ))}
        </div>

        <p className="showing-count">
          {t.showingCount(shown.length, filtered.length)} · {t.typeSearchHint}
        </p>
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
