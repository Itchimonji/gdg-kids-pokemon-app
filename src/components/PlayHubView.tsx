import { Suspense, lazy } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, PlacedOrnament, PlayActivity, PokemonEntry, Treat } from '../types';
import type { SeasonalPhase } from '../utils/christmas';
import { playClickSound } from '../utils/sound';
import {
  AdventTabIcon,
  BackArrowIcon,
  BadgeMedalIcon,
  BattleSwordIcon,
  ChristmasTreeTabIcon,
  GiftBoxIcon,
  LabyrinthTabIcon,
  MemoryIcon,
  PaintBrushIcon,
  QuizTabIcon,
  StoryBookIcon,
} from './Icons';

const HolidayView = lazy(() =>
  import('./HolidayView').then((m) => ({ default: m.HolidayView })),
);
const LabyrinthView = lazy(() =>
  import('./LabyrinthView').then((m) => ({ default: m.LabyrinthView })),
);
const QuizView = lazy(() =>
  import('./QuizView').then((m) => ({ default: m.QuizView })),
);
const MemoryGame = lazy(() =>
  import('./play/MemoryGame').then((m) => ({ default: m.MemoryGame })),
);
const BadgeAlbum = lazy(() =>
  import('./play/BadgeAlbum').then((m) => ({ default: m.BadgeAlbum })),
);
const TypeBattleGame = lazy(() =>
  import('./play/TypeBattleGame').then((m) => ({ default: m.TypeBattleGame })),
);
const StorytimeView = lazy(() =>
  import('./play/StorytimeView').then((m) => ({ default: m.StorytimeView })),
);
const DrawingStudio = lazy(() =>
  import('./play/DrawingStudio').then((m) => ({ default: m.DrawingStudio })),
);
const GiftBoxView = lazy(() =>
  import('./play/GiftBoxView').then((m) => ({ default: m.GiftBoxView })),
);

interface PlayHubViewProps {
  activity: PlayActivity;
  onChangeActivity: (next: PlayActivity) => void;
  seasonalPhase: SeasonalPhase;
  pokemonList: PokemonEntry[];
  activePokemon: PokemonEntry;
  activeFormId: number | null;
  activeShiny: boolean;
  buddyIds: number[];
  discoveredIds: number[];
  totalFeeds: number;
  quizBestStreak: number;
  quizTotalCorrect: number;
  labyrinthUnlockedLevel: number;
  labyrinthCompletedCount: number;
  openedAdventDoors: number[];
  treeOrnaments: PlacedOrnament[];
  treeLightsOn: boolean;
  memoryWins: number;
  memoryBestFlips: Record<number, number>;
  battleWins: number;
  storiesCompleted: number;
  drawingsShared: number;
  giftsSent: number;
  syncCode: string | null;
  trainerName: string;
  redisConnected: boolean;
  lang: Lang;
  soundEnabled: boolean;
  onEnableSound: () => void;
  onDiscovered: (id: number) => void;
  onQuizWin: (streak: number) => void;
  onQuizStreakReward: () => { leveledUp: boolean; newLevel: number };
  onFeedPokemon: (id: number) => void;
  onSelectBuddy: (id: number) => void;
  onCompleteLabyrinthLevel: (
    level: number,
    pokemonId: number,
    berriesCollected: number,
    mazeSteps?: number,
  ) => { leveledUp: boolean; newLevel: number; xpEarned: number; unlockedNewLevel: boolean };
  onGoToFeed: () => void;
  onOpenDoor: (door: number) => boolean;
  onAddOrnament: (ornament: Omit<PlacedOrnament, 'id'>) => void;
  onMoveOrnament: (id: string, x: number, y: number) => void;
  onRemoveOrnament: (id: string) => void;
  onClearTree: () => void;
  onAutoDecorate: () => void;
  onToggleLights: () => void;
  onMemoryWin: (level: number, flips: number) => void;
  onBattleWin: (wildPokemonId: number) => { isNewDiscovery: boolean; leveledUp: boolean; newLevel: number };
  onStoryComplete: () => void;
  onDrawingJudged: () => void;
  onGiftSent: () => void;
  onCreateSyncCode: () => Promise<void>;
  onClaimPokemonGift: (pokemonId: number) => void;
  onClaimTreatGift: (treat: Treat) => void;
}

export function PlayHubView(props: PlayHubViewProps) {
  const { activity, onChangeActivity, seasonalPhase, lang, soundEnabled } = props;
  const t = TRANSLATIONS[lang];

  const openActivity = (next: PlayActivity) => {
    playClickSound(soundEnabled);
    onChangeActivity(next);
  };

  if (activity !== 'hub') {
    return (
      <section className="play-hub-view">
        <button
          type="button"
          className="btn-secondary icon-btn-inline play-back-btn"
          onClick={() => openActivity('hub')}
        >
          <BackArrowIcon className="btn-inline-icon" />
          <span>{t.playBackBtn}</span>
        </button>

        <Suspense fallback={<div className="view-loading-fallback">{t.loadingViewLabel}</div>}>
          {activity === 'quiz' && (
            <QuizView
              pokemonList={props.pokemonList}
              activeBuddy={props.activePokemon}
              buddyIds={props.buddyIds}
              discoveredIds={props.discoveredIds}
              quizBestStreak={props.quizBestStreak}
              quizTotalCorrect={props.quizTotalCorrect}
              lang={lang}
              soundEnabled={soundEnabled}
              onEnableSound={props.onEnableSound}
              onDiscovered={props.onDiscovered}
              onQuizWin={props.onQuizWin}
              onQuizStreakReward={props.onQuizStreakReward}
              onFeedPokemon={props.onFeedPokemon}
            />
          )}
          {activity === 'seasonal' &&
            (seasonalPhase === 'labyrinth' ? (
              <LabyrinthView
                pokemonList={props.pokemonList}
                activePokemon={props.activePokemon}
                activeFormId={props.activeFormId}
                activeShiny={props.activeShiny}
                buddyIds={props.buddyIds}
                unlockedLevel={props.labyrinthUnlockedLevel}
                completedCount={props.labyrinthCompletedCount}
                lang={lang}
                soundEnabled={soundEnabled}
                onSelectBuddy={props.onSelectBuddy}
                onCompleteLevel={props.onCompleteLabyrinthLevel}
                onGoToFeed={props.onGoToFeed}
              />
            ) : (
              <HolidayView
                phase={seasonalPhase}
                openedAdventDoors={props.openedAdventDoors}
                onOpenDoor={props.onOpenDoor}
                treeOrnaments={props.treeOrnaments}
                treeLightsOn={props.treeLightsOn}
                onAddOrnament={props.onAddOrnament}
                onMoveOrnament={props.onMoveOrnament}
                onRemoveOrnament={props.onRemoveOrnament}
                onClearTree={props.onClearTree}
                onAutoDecorate={props.onAutoDecorate}
                onToggleLights={props.onToggleLights}
                lang={lang}
                soundEnabled={soundEnabled}
                onGoToFeed={props.onGoToFeed}
              />
            ))}
          {activity === 'memory' && (
            <MemoryGame
              pokemonList={props.pokemonList}
              activePokemon={props.activePokemon}
              bestFlips={props.memoryBestFlips}
              lang={lang}
              soundEnabled={soundEnabled}
              onWin={props.onMemoryWin}
            />
          )}
          {activity === 'badges' && (
            <BadgeAlbum
              pokemonList={props.pokemonList}
              discoveredIds={props.discoveredIds}
              totalFeeds={props.totalFeeds}
              quizBestStreak={props.quizBestStreak}
              labyrinthCompletedCount={props.labyrinthCompletedCount}
              memoryWins={props.memoryWins}
              battleWins={props.battleWins}
              creativeCount={props.storiesCompleted + props.drawingsShared + props.giftsSent}
              lang={lang}
              soundEnabled={soundEnabled}
            />
          )}
          {activity === 'battle' && (
            <TypeBattleGame
              pokemonList={props.pokemonList}
              activePokemon={props.activePokemon}
              activeFormId={props.activeFormId}
              activeShiny={props.activeShiny}
              discoveredIds={props.discoveredIds}
              lang={lang}
              soundEnabled={soundEnabled}
              onWin={props.onBattleWin}
            />
          )}
          {activity === 'story' && (
            <StorytimeView
              pokemonList={props.pokemonList}
              buddyIds={props.buddyIds}
              activePokemon={props.activePokemon}
              lang={lang}
              soundEnabled={soundEnabled}
              onComplete={props.onStoryComplete}
            />
          )}
          {activity === 'draw' && (
            <DrawingStudio
              activePokemon={props.activePokemon}
              activeFormId={props.activeFormId}
              lang={lang}
              soundEnabled={soundEnabled}
              onJudged={props.onDrawingJudged}
            />
          )}
          {activity === 'gifts' && (
            <GiftBoxView
              pokemonList={props.pokemonList}
              buddyIds={props.buddyIds}
              syncCode={props.syncCode}
              trainerName={props.trainerName}
              redisConnected={props.redisConnected}
              lang={lang}
              soundEnabled={soundEnabled}
              onCreateSyncCode={props.onCreateSyncCode}
              onClaimPokemonGift={props.onClaimPokemonGift}
              onClaimTreatGift={props.onClaimTreatGift}
              onGiftSent={props.onGiftSent}
            />
          )}
        </Suspense>
      </section>
    );
  }

  const seasonalLabel =
    seasonalPhase === 'labyrinth'
      ? t.tabLabyrinth
      : seasonalPhase === 'tree'
        ? t.tabTree
        : t.tabAdvent;
  const seasonalBg =
    seasonalPhase === 'labyrinth'
      ? 'linear-gradient(135deg, #16a34a 0%, #4ade80 100%)'
      : 'linear-gradient(135deg, #15803d 0%, #dc2626 100%)';
  const seasonalIcon =
    seasonalPhase === 'labyrinth' ? (
      <LabyrinthTabIcon className="play-hub-svg" />
    ) : seasonalPhase === 'tree' ? (
      <ChristmasTreeTabIcon className="play-hub-svg" />
    ) : (
      <AdventTabIcon className="play-hub-svg" />
    );

  const tiles: Array<{
    id: Exclude<PlayActivity, 'hub'>;
    label: string;
    bg: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'quiz',
      label: t.tabQuiz,
      bg: 'linear-gradient(135deg, #4f46e5 0%, #818cf8 100%)',
      icon: <QuizTabIcon className="play-hub-svg" />,
    },
    {
      id: 'seasonal',
      label: seasonalLabel,
      bg: seasonalBg,
      icon: seasonalIcon,
    },
    {
      id: 'memory',
      label: t.playCardMemory,
      bg: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)',
      icon: <MemoryIcon className="play-hub-svg" />,
    },
    {
      id: 'badges',
      label: t.playCardBadges,
      bg: 'linear-gradient(135deg, #eab308 0%, #f97316 100%)',
      icon: <BadgeMedalIcon className="play-hub-svg" />,
    },
    {
      id: 'battle',
      label: t.playCardBattle,
      bg: 'linear-gradient(135deg, #dc2626 0%, #fb7185 100%)',
      icon: <BattleSwordIcon className="play-hub-svg" />,
    },
    {
      id: 'story',
      label: t.playCardStory,
      bg: 'linear-gradient(135deg, #7c3aed 0%, #c084fc 100%)',
      icon: <StoryBookIcon className="play-hub-svg" />,
    },
    {
      id: 'draw',
      label: t.playCardDraw,
      bg: 'linear-gradient(135deg, #db2777 0%, #f472b6 100%)',
      icon: <PaintBrushIcon className="play-hub-svg" />,
    },
    {
      id: 'gifts',
      label: t.playCardGifts,
      bg: 'linear-gradient(135deg, #059669 0%, #34d399 100%)',
      icon: <GiftBoxIcon className="play-hub-svg" />,
    },
  ];

  return (
    <section className="play-hub-view">
      <div className="play-hub-header">
        <h2 className="labyrinth-title">{t.playHubTitle}</h2>
        <p className="labyrinth-subtitle">{t.playHubSubtitle}</p>
      </div>
      <div className="play-hub-grid">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            className="play-hub-tile"
            data-play-tile={tile.id}
            style={{ background: tile.bg }}
            onClick={() => openActivity(tile.id)}
          >
            <span className="play-hub-icon-bubble">{tile.icon}</span>
            <strong className="play-hub-tile-label">{tile.label}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
