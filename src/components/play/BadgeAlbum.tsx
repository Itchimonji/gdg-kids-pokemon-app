import { useMemo } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import type { Lang, PokemonEntry } from '../../types';
import { playFoundSound, speakText } from '../../utils/sound';
import {
  BadgeMedalIcon,
  BattleSwordIcon,
  CameraTabIcon,
  FeedTabIcon,
  LabyrinthTabIcon,
  MemoryIcon,
  PaintBrushIcon,
  QuizTabIcon,
  SparkleIcon,
} from '../Icons';
import { PokemonTypeIcon } from '../TypeChip';

interface BadgeAlbumProps {
  pokemonList: PokemonEntry[];
  discoveredIds: number[];
  totalFeeds: number;
  quizBestStreak: number;
  labyrinthCompletedCount: number;
  memoryWins: number;
  battleWins: number;
  creativeCount: number;
  lang: Lang;
  soundEnabled: boolean;
}

export interface BadgeItem {
  id: string;
  labelEn: string;
  labelDe: string;
  current: number;
  target: number;
  color: string;
  renderIcon: () => React.ReactNode;
}

export function computeBadges(props: Omit<BadgeAlbumProps, 'lang' | 'soundEnabled'>): BadgeItem[] {
  const discoveredSet = new Set(props.discoveredIds);
  let fireCount = 0;
  let waterCount = 0;
  let grassCount = 0;
  for (const p of props.pokemonList) {
    if (!discoveredSet.has(p.id)) continue;
    if (p.types.includes('fire')) fireCount += 1;
    if (p.types.includes('water')) waterCount += 1;
    if (p.types.includes('grass')) grassCount += 1;
  }

  return [
    {
      id: 'first-snack',
      labelEn: 'First Snack',
      labelDe: 'Erster Snack',
      current: props.totalFeeds,
      target: 1,
      color: '#3b82f6',
      renderIcon: () => <FeedTabIcon className="badge-svg" />,
    },
    {
      id: 'master-chef',
      labelEn: 'Master Chef',
      labelDe: 'Meister-Koch',
      current: props.totalFeeds,
      target: 15,
      color: '#f59e0b',
      renderIcon: () => <FeedTabIcon className="badge-svg" />,
    },
    {
      id: 'explorer',
      labelEn: 'Explorer',
      labelDe: 'Entdecker',
      current: props.discoveredIds.length,
      target: 10,
      color: '#0ea5e9',
      renderIcon: () => <CameraTabIcon className="badge-svg" />,
    },
    {
      id: 'professor',
      labelEn: 'Professor',
      labelDe: 'Professor',
      current: props.discoveredIds.length,
      target: 50,
      color: '#6366f1',
      renderIcon: () => <BadgeMedalIcon className="badge-svg" />,
    },
    {
      id: 'fire-fan',
      labelEn: 'Fire Fan',
      labelDe: 'Feuer-Fan',
      current: fireCount,
      target: 5,
      color: '#f97316',
      renderIcon: () => <PokemonTypeIcon type="fire" className="badge-type-svg" />,
    },
    {
      id: 'water-wave',
      labelEn: 'Water Wave',
      labelDe: 'Wasser-Welle',
      current: waterCount,
      target: 5,
      color: '#0284c7',
      renderIcon: () => <PokemonTypeIcon type="water" className="badge-type-svg" />,
    },
    {
      id: 'grass-guard',
      labelEn: 'Grass Guard',
      labelDe: 'Pflanzen-Held',
      current: grassCount,
      target: 5,
      color: '#16a34a',
      renderIcon: () => <PokemonTypeIcon type="grass" className="badge-type-svg" />,
    },
    {
      id: 'quiz-star',
      labelEn: 'Quiz Star',
      labelDe: 'Quiz-Star',
      current: props.quizBestStreak,
      target: 5,
      color: '#7c3aed',
      renderIcon: () => <QuizTabIcon className="badge-svg" />,
    },
    {
      id: 'maze-runner',
      labelEn: 'Maze Runner',
      labelDe: 'Labyrinth-Ass',
      current: props.labyrinthCompletedCount,
      target: 3,
      color: '#15803d',
      renderIcon: () => <LabyrinthTabIcon className="badge-svg" />,
    },
    {
      id: 'memory-champ',
      labelEn: 'Memory Champ',
      labelDe: 'Memory-Profi',
      current: props.memoryWins,
      target: 1,
      color: '#2563eb',
      renderIcon: () => <MemoryIcon className="badge-svg" />,
    },
    {
      id: 'arena-hero',
      labelEn: 'Arena Hero',
      labelDe: 'Arena-Held',
      current: props.battleWins,
      target: 3,
      color: '#dc2626',
      renderIcon: () => <BattleSwordIcon className="badge-svg" />,
    },
    {
      id: 'creative-star',
      labelEn: 'Creator',
      labelDe: 'Kreativ-Star',
      current: props.creativeCount,
      target: 1,
      color: '#ec4899',
      renderIcon: () => <PaintBrushIcon className="badge-svg" />,
    },
  ];
}

export function BadgeAlbum(props: BadgeAlbumProps) {
  const { lang, soundEnabled } = props;
  const t = TRANSLATIONS[lang];
  const badges = useMemo(() => computeBadges(props), [
    props.pokemonList,
    props.discoveredIds,
    props.totalFeeds,
    props.quizBestStreak,
    props.labyrinthCompletedCount,
    props.memoryWins,
    props.battleWins,
    props.creativeCount,
  ]);
  const unlockedCount = badges.filter((b) => b.current >= b.target).length;

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <div>
          <h3 className="play-activity-title">{t.badgesTitle}</h3>
          <p className="play-activity-subtitle">{t.badgesSubtitle}</p>
        </div>
        <span className="stat-pill">
          <strong>
            {unlockedCount} / {badges.length}
          </strong>
        </span>
      </div>

      <div className="badges-grid">
        {badges.map((badge) => {
          const unlocked = badge.current >= badge.target;
          const pct = Math.min(100, Math.round((badge.current / badge.target) * 100));
          const title = lang === 'de' ? badge.labelDe : badge.labelEn;
          return (
            <button
              key={badge.id}
              type="button"
              className={`badge-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}
              style={{ ['--badge-color' as string]: badge.color }}
              onClick={() => {
                if (unlocked) {
                  playFoundSound(soundEnabled);
                }
                speakText(title, lang, soundEnabled);
              }}
            >
              <div className="badge-icon-ring">
                {unlocked && <SparkleIcon className="badge-sparkle" />}
                {badge.renderIcon()}
              </div>
              <strong className="badge-name">{title}</strong>
              <div className="badge-progress-track">
                <div className="badge-progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="badge-progress-text">
                {Math.min(badge.current, badge.target)} / {badge.target}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
