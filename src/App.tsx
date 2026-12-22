import { useEffect, useMemo, useRef, useState } from 'react';
import rawPokemonData from './data/pokemon.json';
import { TRANSLATIONS } from './data/i18n';
import { FeedView } from './components/FeedView';
import { HolidayView } from './components/HolidayView';
import {
  AdventTabIcon,
  CameraTabIcon,
  ChristmasTreeTabIcon,
  FeedTabIcon,
  FlagDeIcon,
  FlagEnIcon,
  GlobeIcon,
  MusicNoteIcon,
  PokeballIcon,
  PokedexTabIcon,
  SpeakerIcon,
} from './components/Icons';
import { PokedexView } from './components/PokedexView';
import { ScannerView } from './components/ScannerView';
import { usePokemonStore } from './hooks/usePokemonStore';
import type { EvolutionEvent, Lang, PokemonEntry, Tab } from './types';
import { getChristmasPhase } from './utils/christmas';
import {
  playClickSound,
  playEvolutionSound,
  playLanguageSound,
  playPokemonCry,
  playSelectSound,
  playSoundOnChime,
  playTabSound,
  startChristmasMusic,
  stopChristmasMusic,
} from './utils/sound';

const POKEMON_LIST = rawPokemonData as PokemonEntry[];

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('feed');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [recentEvolution, setRecentEvolution] = useState<EvolutionEvent | null>(null);
  const evoBannerTimerRef = useRef<number | null>(null);
  const store = usePokemonStore();
  const t = TRANSLATIONS[store.lang];
  const christmasPhase = useMemo(() => getChristmasPhase(new Date()), []);

  useEffect(() => {
    document.documentElement.lang = store.lang;
    document.title = t.pageTitle;
  }, [store.lang, t.pageTitle]);

  useEffect(() => {
    if (store.soundEnabled && store.christmasMusicEnabled) {
      startChristmasMusic();
    } else {
      stopChristmasMusic();
    }
    return () => {
      stopChristmasMusic();
    };
  }, [store.soundEnabled, store.christmasMusicEnabled]);

  useEffect(() => {
    store.ensureEvolutionSchedules(POKEMON_LIST);
  }, [store.buddyIds, store.ensureEvolutionSchedules]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      for (const id of store.buddyIds) {
        const evolveAt = store.evolutionSchedule[id];
        if (typeof evolveAt !== 'number' || now < evolveAt) continue;
        const entry = POKEMON_LIST.find((p) => p.id === id);
        if (!entry?.evolvesTo || entry.evolvesTo.length === 0) continue;

        const targetId = entry.evolvesTo[Math.floor(Math.random() * entry.evolvesTo.length)];
        const evolvedEntry = POKEMON_LIST.find((p) => p.id === targetId);
        store.evolveBuddy(id, targetId);
        playEvolutionSound(store.soundEnabled);
        window.setTimeout(() => {
          playPokemonCry({
            id: targetId,
            primaryType: evolvedEntry?.types[0],
            mood: 'happy',
            enabled: store.soundEnabled,
          });
        }, 450);
        setRecentEvolution({ fromId: id, toId: targetId, at: now });

        if (evoBannerTimerRef.current !== null) {
          window.clearTimeout(evoBannerTimerRef.current);
        }
        evoBannerTimerRef.current = window.setTimeout(() => {
          setRecentEvolution(null);
        }, 9000);
        break;
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [store.buddyIds, store.evolutionSchedule, store.evolveBuddy, store.soundEnabled]);

  useEffect(() => {
    return () => {
      if (evoBannerTimerRef.current !== null) {
        window.clearTimeout(evoBannerTimerRef.current);
      }
    };
  }, []);

  const activePokemon = useMemo(
    () =>
      POKEMON_LIST.find((p) => p.id === store.activePokemonId) ??
      POKEMON_LIST[24] ??
      POKEMON_LIST[0],
    [store.activePokemonId],
  );

  const handleJumpToFeed = (id: number, formId: number | null = null, shiny = false) => {
    playSelectSound(store.soundEnabled);
    store.selectPokemon(id, formId, shiny);
    setActiveTab('feed');
  };

  const handleTabChange = (tab: Tab) => {
    if (tab !== activeTab) {
      playTabSound(store.soundEnabled);
      setActiveTab(tab);
    }
  };

  const handleLanguageChange = (nextLang: Lang) => {
    if (nextLang !== store.lang) {
      playLanguageSound(store.soundEnabled);
      store.setLang(nextLang);
    }
  };

  const handleToggleSound = () => {
    const turningOn = !store.soundEnabled;
    store.toggleSound();
    if (turningOn) {
      playSoundOnChime();
    }
  };

  const handleToggleMusic = () => {
    if (!store.soundEnabled) {
      store.toggleSound();
      store.setChristmasMusicEnabled(true);
      playSoundOnChime();
      return;
    }
    playClickSound(store.soundEnabled);
    store.toggleChristmasMusic();
  };

  const isMusicPlaying = store.soundEnabled && store.christmasMusicEnabled;
  const isAdventPage = activeTab === 'holiday' && christmasPhase === 'advent';

  return (
    <div className={`app-shell ${isAdventPage ? 'advent-page-mode' : ''}`}>
      {!isAdventPage && (
        <div className="global-snow-layer" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              className="advent-snow-dot"
              style={{
                left: `${(i * 19 + 5) % 100}%`,
                animationDelay: `${(i % 9) * 0.85}s`,
                animationDuration: `${8 + (i % 5) * 1.6}s`,
                width: `${3 + (i % 3) * 2.5}px`,
                height: `${3 + (i % 3) * 2.5}px`,
              }}
            />
          ))}
        </div>
      )}
      <header className="app-header">
        <div className="brand-block">
          <PokeballIcon className="brand-logo" />
          <div>
            <h1 className="brand-title">{t.appName}</h1>
            <p className="brand-tagline">{t.tagline}</p>
          </div>
        </div>

        <div className="header-toggles">
          <div className="lang-picker" role="group" aria-label={t.languageLabel}>
            <span className="lang-picker-label">
              <GlobeIcon className="inline-icon" />
              <span>{t.languageLabel}</span>
            </span>
            <div className="lang-options">
              <button
                type="button"
                className={`lang-option ${store.lang === 'en' ? 'active' : ''}`}
                onClick={() => handleLanguageChange('en')}
                aria-pressed={store.lang === 'en'}
              >
                <FlagEnIcon className="flag-svg" />
                <span>English</span>
              </button>
              <button
                type="button"
                className={`lang-option ${store.lang === 'de' ? 'active' : ''}`}
                onClick={() => handleLanguageChange('de')}
                aria-pressed={store.lang === 'de'}
              >
                <FlagDeIcon className="flag-svg" />
                <span>Deutsch</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            className={`toggle-chip music-chip ${isMusicPlaying ? 'active' : ''}`}
            onClick={handleToggleMusic}
            aria-pressed={isMusicPlaying}
          >
            <MusicNoteIcon muted={!isMusicPlaying} className="inline-icon music-note-svg" />
            <span>{isMusicPlaying ? t.musicOn : t.musicOff}</span>
          </button>

          <button
            type="button"
            className={`toggle-chip sound-chip ${store.soundEnabled ? 'active' : ''}`}
            onClick={handleToggleSound}
            aria-pressed={store.soundEnabled}
          >
            <SpeakerIcon muted={!store.soundEnabled} className="inline-icon" />
            <span>{store.soundEnabled ? t.soundOn : t.soundOff}</span>
          </button>
        </div>
      </header>

      <nav
        className={`main-nav ${christmasPhase !== 'none' ? 'has-holiday' : ''}`}
        aria-label="Primary"
      >
        <button
          type="button"
          className={`nav-btn ${activeTab === 'feed' ? 'active' : ''}`}
          onClick={() => handleTabChange('feed')}
        >
          <span className="nav-icon-badge" aria-hidden="true">
            <FeedTabIcon className="nav-tab-svg" />
          </span>
          <span>{t.tabFeed}</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${activeTab === 'scan' ? 'active' : ''}`}
          onClick={() => handleTabChange('scan')}
        >
          <span className="nav-icon-badge" aria-hidden="true">
            <CameraTabIcon className="nav-tab-svg" />
          </span>
          <span>{t.tabScan}</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${activeTab === 'pokedex' ? 'active' : ''}`}
          onClick={() => handleTabChange('pokedex')}
        >
          <span className="nav-icon-badge" aria-hidden="true">
            <PokedexTabIcon className="nav-tab-svg" />
          </span>
          <span>
            {t.tabPokedex} ({POKEMON_LIST.length})
          </span>
        </button>
        {christmasPhase !== 'none' && (
          <button
            type="button"
            className={`nav-btn holiday-tab ${activeTab === 'holiday' ? 'active' : ''}`}
            onClick={() => handleTabChange('holiday')}
          >
            <span className="nav-icon-badge" aria-hidden="true">
              {christmasPhase === 'tree' ? (
                <ChristmasTreeTabIcon className="nav-tab-svg" />
              ) : (
                <AdventTabIcon className="nav-tab-svg" />
              )}
            </span>
            <span>
              {christmasPhase === 'tree' ? t.tabTree : t.tabAdvent}
            </span>
          </button>
        )}
      </nav>

      <main className="main-content">
        {activeTab === 'feed' && (
          <FeedView
            pokemonList={POKEMON_LIST}
            activePokemon={activePokemon}
            activeFormId={store.activeFormId}
            activeShiny={store.activeShiny}
            care={store.getCare(activePokemon.id)}
            buddyIds={store.buddyIds}
            openedAdventDoors={store.openedAdventDoors}
            evolutionSchedule={store.evolutionSchedule}
            nowMs={nowMs}
            recentEvolution={recentEvolution}
            onDismissEvolution={() => setRecentEvolution(null)}
            lang={store.lang}
            soundEnabled={store.soundEnabled}
            onSelectPokemon={store.selectPokemon}
            onRemoveBuddy={store.removeBuddy}
            onSelectForm={store.setActiveForm}
            onToggleShiny={store.toggleActiveShiny}
            onFeedPokemon={store.feedPokemon}
            onPetPokemon={store.petPokemon}
            onPlayPokemon={store.resetHungry}
            onLevelDownPokemon={store.levelDownPokemon}
            onResetLevelPokemon={store.resetLevelPokemon}
          />
        )}

        {activeTab === 'scan' && (
          <ScannerView
            pokemonList={POKEMON_LIST}
            lang={store.lang}
            soundEnabled={store.soundEnabled}
            onDiscovered={store.markDiscovered}
            onFeedPokemon={handleJumpToFeed}
          />
        )}

        {activeTab === 'pokedex' && (
          <PokedexView
            pokemonList={POKEMON_LIST}
            discoveredIds={store.discoveredIds}
            careById={store.careById}
            totalFeeds={store.totalFeeds}
            lang={store.lang}
            soundEnabled={store.soundEnabled}
            onFeedPokemon={handleJumpToFeed}
          />
        )}

        {activeTab === 'holiday' && christmasPhase !== 'none' && (
          <HolidayView
            phase={christmasPhase}
            openedAdventDoors={store.openedAdventDoors}
            onOpenDoor={store.openAdventDoor}
            treeOrnaments={store.treeOrnaments}
            treeLightsOn={store.treeLightsOn}
            onAddOrnament={store.addTreeOrnament}
            onMoveOrnament={store.moveTreeOrnament}
            onRemoveOrnament={store.removeTreeOrnament}
            onClearTree={store.clearTreeOrnaments}
            onAutoDecorate={store.autoDecorateTree}
            onToggleLights={store.toggleTreeLights}
            lang={store.lang}
            soundEnabled={store.soundEnabled}
            onGoToFeed={() => handleTabChange('feed')}
          />
        )}
      </main>
    </div>
  );
}

export default App;
