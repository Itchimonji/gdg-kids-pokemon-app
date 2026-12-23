import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import rawPokemonData from './data/pokemon.json';
import { TRANSLATIONS } from './data/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedView } from './components/FeedView';
import {
  CameraTabIcon,
  DownloadIcon,
  FeedTabIcon,
  FlagDeIcon,
  FlagEnIcon,
  GlobeIcon,
  MusicNoteIcon,
  PlayHubTabIcon,
  PokeballIcon,
  PokedexTabIcon,
  SaveBackupIcon,
  SpeakerIcon,
  TrophyIcon,
  UploadIcon,
} from './components/Icons';
import { usePokemonStore } from './hooks/usePokemonStore';

const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal })),
);
const PlayHubView = lazy(() =>
  import('./components/PlayHubView').then((m) => ({ default: m.PlayHubView })),
);
const PokedexView = lazy(() =>
  import('./components/PokedexView').then((m) => ({ default: m.PokedexView })),
);
const ScannerView = lazy(() =>
  import('./components/ScannerView').then((m) => ({ default: m.ScannerView })),
);
import type { EvolutionEvent, Lang, PlayActivity, PokemonEntry, SeasonalFlagValue, Tab } from './types';
import { getSeasonalPhase } from './utils/christmas';
import {
  playClickSound,
  playEvolutionSound,
  playFoundSound,
  playLanguageSound,
  playMissSound,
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
  const [playActivity, setPlayActivity] = useState<PlayActivity>('hub');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [recentEvolution, setRecentEvolution] = useState<EvolutionEvent | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [syncInputCode, setSyncInputCode] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [redisConnected, setRedisConnected] = useState(false);
  const [runtimeSeasonalFlag, setRuntimeSeasonalFlag] = useState<SeasonalFlagValue>('auto');
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const evoBannerTimerRef = useRef<number | null>(null);
  const skipAutoSyncRef = useRef(false);
  const store = usePokemonStore();
  const t = TRANSLATIONS[store.lang];
  const seasonalPhase = useMemo(
    () => getSeasonalPhase(new Date(), undefined, runtimeSeasonalFlag),
    [runtimeSeasonalFlag],
  );

  const fetchFlags = useCallback(async () => {
    try {
      const res = await fetch('/api/flags');
      if (!res.ok) return;
      const data = (await res.json()) as {
        seasonalPhase?: SeasonalFlagValue;
        redisConnected?: boolean;
      };
      setRedisConnected(Boolean(data.redisConnected));
      if (
        data.seasonalPhase === 'auto' ||
        data.seasonalPhase === 'advent' ||
        data.seasonalPhase === 'tree' ||
        data.seasonalPhase === 'labyrinth'
      ) {
        setRuntimeSeasonalFlag(data.seasonalPhase);
      }
    } catch {
      // Ignore network errors — fall back to local calendar logic
    }
  }, []);

  useEffect(() => {
    void fetchFlags();
  }, [fetchFlags]);

  useEffect(() => {
    if (showBackupModal) {
      void fetchFlags();
    }
  }, [showBackupModal, fetchFlags]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('sync')?.trim().toUpperCase();
    if (!codeParam || !/^[A-Z0-9-]{4,16}$/.test(codeParam)) return;

    params.delete('sync');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);

    void fetch(`/api/sync/${encodeURIComponent(codeParam)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { code: string; data: unknown } | null) => {
        if (!json) return;
        const ok = store.importProgressObject(json.data);
        if (ok) {
          skipAutoSyncRef.current = true;
          store.setSyncCode(json.code);
          playFoundSound(store.soundEnabled);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!redisConnected || !store.syncCode || store.revision <= 0) return;
    if (skipAutoSyncRef.current) {
      skipAutoSyncRef.current = false;
      return;
    }
    const targetCode = store.syncCode;
    const timer = window.setTimeout(() => {
      void fetch(`/api/sync/${encodeURIComponent(targetCode)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: store.getProgressSnapshot() }),
      }).catch(() => {});
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [redisConnected, store.syncCode, store.revision, store.getProgressSnapshot]);

  const handleCopySyncLink = async () => {
    if (!store.syncCode) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?sync=${encodeURIComponent(store.syncCode)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      playFoundSound(store.soundEnabled);
      setBackupStatus({ kind: 'success', text: t.syncCopiedMsg });
    } catch {
      try {
        await navigator.clipboard.writeText(store.syncCode);
        playFoundSound(store.soundEnabled);
        setBackupStatus({ kind: 'success', text: t.syncCopiedMsg });
      } catch {
        setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
      }
    }
  };

  useEffect(() => {
    document.documentElement.lang = store.lang;
    document.title = t.pageTitle;
  }, [store.lang, t.pageTitle]);

  useEffect(() => {
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    const preventMultiTouchZoom = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };
    const preventWheelZoom = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };

    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });
    document.addEventListener('gestureend', preventGesture, { passive: false });
    document.addEventListener('touchmove', preventMultiTouchZoom, { passive: false });
    document.addEventListener('wheel', preventWheelZoom, { passive: false });

    return () => {
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      document.removeEventListener('touchmove', preventMultiTouchZoom);
      document.removeEventListener('wheel', preventWheelZoom);
    };
  }, []);

  useEffect(() => {
    if (store.christmasMusicEnabled) {
      startChristmasMusic();
    } else {
      stopChristmasMusic();
    }
    return () => {
      stopChristmasMusic();
    };
  }, [store.christmasMusicEnabled]);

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
    setPlayActivity('hub');
    setActiveTab('feed');
  };

  const handleTabChange = (tab: Tab) => {
    if (tab !== activeTab) {
      playTabSound(store.soundEnabled);
      setActiveTab(tab);
      setPlayActivity('hub');
    } else if (tab === 'play' && playActivity !== 'hub') {
      playTabSound(store.soundEnabled);
      setPlayActivity('hub');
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

  const handleEnableSound = () => {
    if (!store.soundEnabled) {
      store.toggleSound();
      playSoundOnChime();
    }
  };

  const handleExportBackup = () => {
    const payload = store.exportProgressJson();
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `pokebuddy-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    playFoundSound(store.soundEnabled);
    setBackupStatus({ kind: 'success', text: t.backupExportedMsg });
  };

  const handleImportBackupFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = store.importProgressJson(String(reader.result ?? ''));
      if (ok) {
        playFoundSound(store.soundEnabled);
        setBackupStatus({ kind: 'success', text: t.backupImportedMsg });
      } else {
        playMissSound(store.soundEnabled);
        setBackupStatus({ kind: 'error', text: t.backupInvalidMsg });
      }
    };
    reader.onerror = () => {
      playMissSound(store.soundEnabled);
      setBackupStatus({ kind: 'error', text: t.backupInvalidMsg });
    };
    reader.readAsText(file);
  };

  const submitLeaderboardScore = (
    category: 'quizStreak' | 'labyrinthLevel' | 'labyrinthSteps' | 'memoryFlips',
    score: number,
    level?: number,
  ) => {
    if (score <= 0) return;
    void fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: store.playerId,
        nickname: store.trainerName || (store.lang === 'de' ? 'Trainer' : 'Trainer'),
        avatarPokemonId: activePokemon.id,
        category,
        score,
        level,
      }),
    }).catch(() => {});
  };

  const handleCreateOrPushSync = async () => {
    setSyncBusy(true);
    setBackupStatus(null);
    try {
      const snapshot = store.getProgressSnapshot();
      const targetCode = store.syncCode;
      const res = await fetch(targetCode ? `/api/sync/${targetCode}` : '/api/sync', {
        method: targetCode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: snapshot }),
      });
      if (!res.ok) {
        playMissSound(store.soundEnabled);
        setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
        return;
      }
      const json = (await res.json()) as { code: string };
      store.setSyncCode(json.code);
      playFoundSound(store.soundEnabled);
      setBackupStatus({
        kind: 'success',
        text: targetCode ? t.syncSavedMsg(json.code) : t.syncCreatedMsg(json.code),
      });
    } catch {
      playMissSound(store.soundEnabled);
      setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLoadSyncCode = async () => {
    const code = syncInputCode.trim().toUpperCase();
    if (!code) return;
    setSyncBusy(true);
    setBackupStatus(null);
    try {
      const res = await fetch(`/api/sync/${encodeURIComponent(code)}`);
      if (!res.ok) {
        playMissSound(store.soundEnabled);
        setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
        return;
      }
      const json = (await res.json()) as { code: string; data: unknown };
      const ok = store.importProgressObject(json.data);
      if (ok) {
        store.setSyncCode(json.code);
        setSyncInputCode('');
        playFoundSound(store.soundEnabled);
        setBackupStatus({ kind: 'success', text: t.syncLoadedMsg(json.code) });
      } else {
        playMissSound(store.soundEnabled);
        setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
      }
    } catch {
      playMissSound(store.soundEnabled);
      setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleUpdateSeasonalFlag = async (nextFlag: SeasonalFlagValue) => {
    playClickSound(store.soundEnabled);
    try {
      const res = await fetch('/api/flags', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seasonalPhase: nextFlag }),
      });
      if (!res.ok) {
        setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
        return;
      }
      setRuntimeSeasonalFlag(nextFlag);
      setBackupStatus({ kind: 'success', text: t.seasonalFlagUpdated });
    } catch {
      setBackupStatus({ kind: 'error', text: t.syncErrorMsg });
    }
  };

  const handleToggleMusic = () => {
    playClickSound(store.soundEnabled);
    store.toggleChristmasMusic();
  };

  const isMusicPlaying = store.christmasMusicEnabled;
  const isAdventPage = activeTab === 'play' && playActivity === 'seasonal' && seasonalPhase === 'advent';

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

          <button
            type="button"
            className="toggle-chip leaderboard-chip"
            onClick={() => {
              playClickSound(store.soundEnabled);
              setShowLeaderboardModal(true);
            }}
            aria-label={t.leaderboardOpenLabel}
            title={t.leaderboardOpenLabel}
          >
            <TrophyIcon className="inline-icon" />
          </button>

          <button
            type="button"
            className="toggle-chip backup-chip"
            onClick={() => {
              playClickSound(store.soundEnabled);
              setBackupStatus(null);
              setShowBackupModal(true);
            }}
            aria-label={t.backupTitle}
            title={t.backupTitle}
          >
            <SaveBackupIcon className="inline-icon" />
          </button>
        </div>
      </header>

      <nav className="main-nav" aria-label="Primary">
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
        <button
          type="button"
          className={`nav-btn play-tab ${activeTab === 'play' ? 'active' : ''}`}
          onClick={() => handleTabChange('play')}
        >
          <span className="nav-icon-badge" aria-hidden="true">
            <PlayHubTabIcon className="nav-tab-svg" />
          </span>
          <span>{t.tabPlay}</span>
        </button>
      </nav>

      <main className="main-content">
        <ErrorBoundary
          resetKey={`${activeTab}:${playActivity}`}
          title={t.errorBoundaryTitle}
          body={t.errorBoundaryBody}
          retryLabel={t.errorBoundaryRetry}
        >
        <Suspense fallback={<div className="view-loading-fallback">{t.loadingViewLabel}</div>}>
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
            onRestoreBuddy={store.restoreBuddy}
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
            discoveredIds={store.discoveredIds}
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

        {activeTab === 'play' && (
          <PlayHubView
            activity={playActivity}
            onChangeActivity={setPlayActivity}
            seasonalPhase={seasonalPhase}
            pokemonList={POKEMON_LIST}
            activePokemon={activePokemon}
            activeFormId={store.activeFormId}
            activeShiny={store.activeShiny}
            buddyIds={store.buddyIds}
            discoveredIds={store.discoveredIds}
            totalFeeds={store.totalFeeds}
            quizBestStreak={store.quizBestStreak}
            quizTotalCorrect={store.quizTotalCorrect}
            labyrinthUnlockedLevel={store.labyrinthUnlockedLevel}
            labyrinthCompletedCount={store.labyrinthCompletedCount}
            openedAdventDoors={store.openedAdventDoors}
            treeOrnaments={store.treeOrnaments}
            treeLightsOn={store.treeLightsOn}
            memoryWins={store.memoryWins}
            memoryBestFlips={store.memoryBestFlips}
            battleWins={store.battleWins}
            storiesCompleted={store.storiesCompleted}
            drawingsShared={store.drawingsShared}
            giftsSent={store.giftsSent}
            syncCode={store.syncCode}
            trainerName={store.trainerName}
            redisConnected={redisConnected}
            lang={store.lang}
            soundEnabled={store.soundEnabled}
            onEnableSound={handleEnableSound}
            onDiscovered={store.markDiscovered}
            onQuizWin={(streak) => {
              store.recordQuizWin(streak);
              submitLeaderboardScore('quizStreak', streak);
            }}
            onQuizStreakReward={() => store.grantQuizReward(activePokemon.id, 100)}
            onFeedPokemon={(id) => handleJumpToFeed(id)}
            onSelectBuddy={(id) => store.selectPokemon(id, null, false)}
            onCompleteLabyrinthLevel={(level, pokemonId, berriesCollected, mazeSteps) => {
              const res = store.completeLabyrinthLevel(level, pokemonId, berriesCollected);
              submitLeaderboardScore('labyrinthLevel', level + 1);
              if (typeof mazeSteps === 'number' && mazeSteps >= 1) {
                submitLeaderboardScore('labyrinthSteps', mazeSteps, level);
              }
              return res;
            }}
            onGoToFeed={() => handleTabChange('feed')}
            onOpenDoor={store.openAdventDoor}
            onAddOrnament={store.addTreeOrnament}
            onMoveOrnament={store.moveTreeOrnament}
            onRemoveOrnament={store.removeTreeOrnament}
            onClearTree={store.clearTreeOrnaments}
            onAutoDecorate={store.autoDecorateTree}
            onToggleLights={store.toggleTreeLights}
            onMemoryWin={(level, flips) => {
              store.recordMemoryWin(level, flips, activePokemon.id);
              submitLeaderboardScore('memoryFlips', flips, level);
            }}
            onBattleWin={(wildId) => store.recordBattleWin(wildId, activePokemon.id)}
            onStoryComplete={() => store.recordStoryCompleted(activePokemon.id)}
            onDrawingJudged={() => store.recordDrawingJudged(activePokemon.id)}
            onGiftSent={store.recordGiftSent}
            onCreateSyncCode={handleCreateOrPushSync}
            onClaimPokemonGift={(pokemonId) => {
              store.recordGiftOpened();
              store.selectPokemon(pokemonId, null, false);
            }}
            onClaimTreatGift={(treat) => {
              store.recordGiftOpened();
              store.feedPokemon(activePokemon.id, treat);
            }}
          />
        )}
        </Suspense>
        </ErrorBoundary>
      </main>

      {showBackupModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.backupTitle}
          onClick={() => setShowBackupModal(false)}
        >
          <div
            className="modal-card backup-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowBackupModal(false)}
              aria-label={t.closeLabel}
            >
              ×
            </button>
            <SaveBackupIcon className="backup-modal-hero" />
            <h3 className="modal-name">{t.backupTitle}</h3>
            <p className="backup-subtitle">{t.backupSubtitle}</p>

            <div className="sync-section">
              <div className="sync-section-head">
                <strong>{t.syncSectionTitle}</strong>
                <span className={`sync-dot ${redisConnected ? 'online' : 'offline'}`} aria-hidden="true" />
              </div>
              {redisConnected ? (
                <>
                  {store.syncCode && (
                    <div className="sync-code-group">
                      <div className="sync-code-pill">
                        <span>{t.syncCodeLabel}:</span>
                        <strong>{store.syncCode}</strong>
                      </div>
                      <button
                        type="button"
                        className="sync-copy-btn"
                        onClick={() => void handleCopySyncLink()}
                      >
                        {t.syncCopyLinkBtn}
                      </button>
                      <span className="sync-auto-hint">{t.syncAutoSavedHint}</span>
                    </div>
                  )}
                  <div className="sync-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={syncBusy}
                      onClick={() => void handleCreateOrPushSync()}
                    >
                      {store.syncCode ? t.syncNowBtn : t.syncCreateBtn}
                    </button>
                  </div>
                  <div className="sync-join-row">
                    <input
                      type="text"
                      className="pokedex-search sync-code-input"
                      value={syncInputCode}
                      onChange={(e) => setSyncInputCode(e.target.value.toUpperCase())}
                      placeholder={t.syncCodePlaceholder}
                      maxLength={16}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={syncBusy || !syncInputCode.trim()}
                      onClick={() => void handleLoadSyncCode()}
                    >
                      {t.syncLoadBtn}
                    </button>
                  </div>
                  <div className="flag-switcher">
                    <span className="flag-switcher-label">{t.seasonalFlagTitle}</span>
                    <div className="flag-switcher-row">
                      {(['auto', 'labyrinth', 'advent', 'tree'] as SeasonalFlagValue[]).map((flagVal) => (
                        <button
                          key={flagVal}
                          type="button"
                          className={`flag-pill-btn ${runtimeSeasonalFlag === flagVal ? 'active' : ''}`}
                          onClick={() => void handleUpdateSeasonalFlag(flagVal)}
                        >
                          {flagVal === 'auto'
                            ? t.seasonalFlagAuto
                            : flagVal === 'labyrinth'
                              ? t.tabLabyrinth
                              : flagVal === 'advent'
                                ? t.tabAdvent
                                : t.tabTree}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="sync-offline-note">{t.syncOfflineHint}</p>
              )}
            </div>

            <div className="backup-actions">
              <button
                type="button"
                className="btn-primary icon-btn-inline"
                onClick={handleExportBackup}
              >
                <DownloadIcon className="btn-inline-icon" />
                <span>{t.exportBackupBtn}</span>
              </button>
              <button
                type="button"
                className="btn-secondary icon-btn-inline"
                onClick={() => {
                  playClickSound(store.soundEnabled);
                  backupInputRef.current?.click();
                }}
              >
                <UploadIcon className="btn-inline-icon" />
                <span>{t.importBackupBtn}</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden-input"
                onChange={handleImportBackupFile}
              />
            </div>
            {backupStatus && (
              <p
                className={`backup-status ${backupStatus.kind}`}
                role="status"
                aria-live="polite"
              >
                {backupStatus.text}
              </p>
            )}
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <LeaderboardModal
          open={showLeaderboardModal}
          onClose={() => setShowLeaderboardModal(false)}
          lang={store.lang}
          soundEnabled={store.soundEnabled}
          trainerName={store.trainerName}
          onChangeTrainerName={store.setTrainerName}
          currentPlayerId={store.playerId}
          activePokemonId={activePokemon.id}
          defaultLabyrinthLevel={store.labyrinthUnlockedLevel}
        />
      </Suspense>
    </div>
  );
}

export default App;
