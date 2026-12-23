import { useCallback, useEffect, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, LeaderboardEntry, LeaderboardResponse } from '../types';
import { playClickSound, playCloseSound } from '../utils/sound';
import { TrophyIcon } from './Icons';
import { PokemonArtwork } from './PokemonArtwork';

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  soundEnabled: boolean;
  trainerName: string;
  onChangeTrainerName: (name: string) => void;
  currentPlayerId: string;
  activePokemonId: number;
  defaultLabyrinthLevel: number;
}

type LeaderboardTab = 'quizStreak' | 'labyrinthLevel' | 'labyrinthSteps' | 'memoryFlips';

export function LeaderboardModal({
  open,
  onClose,
  lang,
  soundEnabled,
  trainerName,
  onChangeTrainerName,
  currentPlayerId,
  activePokemonId,
  defaultLabyrinthLevel,
}: LeaderboardModalProps) {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<LeaderboardTab>('quizStreak');
  const [level, setLevel] = useState(() => Math.max(1, defaultLabyrinthLevel));
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const lastSyncedNameRef = useRef<string>(trainerName);

  const loadLeaderboard = useCallback(async (targetLevel: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/leaderboard?level=${targetLevel}`);
      if (!res.ok) {
        setData({
          enabled: false,
          level: targetLevel,
          quizStreak: [],
          labyrinthLevel: [],
          labyrinthSteps: [],
          memoryFlips: [],
        });
        return;
      }
      const json = (await res.json()) as LeaderboardResponse;
      setData(json);
    } catch {
      setData({
        enabled: false,
        level: targetLevel,
        quizStreak: [],
        labyrinthLevel: [],
        labyrinthSteps: [],
        memoryFlips: [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    lastSyncedNameRef.current = trainerName;
    setLevel(Math.max(1, defaultLabyrinthLevel));
    void loadLeaderboard(Math.max(1, defaultLabyrinthLevel));
  }, [open, defaultLabyrinthLevel, loadLeaderboard]);

  useEffect(() => {
    if (!open || !data?.enabled) return;
    if (trainerName === lastSyncedNameRef.current) return;
    const timer = window.setTimeout(() => {
      lastSyncedNameRef.current = trainerName;
      void fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: 'profile',
          playerId: currentPlayerId,
          nickname: trainerName,
          avatarPokemonId: activePokemonId,
        }),
      })
        .then((res) => {
          if (res.ok) return loadLeaderboard(level);
          return undefined;
        })
        .catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [open, data?.enabled, trainerName, currentPlayerId, activePokemonId, level, loadLeaderboard]);

  if (!open) return null;

  const entries: LeaderboardEntry[] =
    tab === 'quizStreak'
      ? data?.quizStreak ?? []
      : tab === 'labyrinthLevel'
        ? data?.labyrinthLevel ?? []
        : tab === 'memoryFlips'
          ? data?.memoryFlips ?? []
          : data?.labyrinthSteps ?? [];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.leaderboardTitle}
      onClick={() => {
        playCloseSound(soundEnabled);
        onClose();
      }}
    >
      <div
        className="modal-card leaderboard-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={() => {
            playCloseSound(soundEnabled);
            onClose();
          }}
          aria-label={t.closeLabel}
        >
          ×
        </button>

        <div className="leaderboard-hero">
          <TrophyIcon className="leaderboard-hero-icon" />
          <h3 className="modal-name">{t.leaderboardTitle}</h3>
        </div>

        <label className="leaderboard-trainer-row">
          <span>{t.leaderboardTrainerLabel}</span>
          <input
            type="text"
            className="pokedex-search leaderboard-trainer-input"
            value={trainerName}
            maxLength={18}
            onChange={(e) => onChangeTrainerName(e.target.value)}
            placeholder={t.leaderboardTrainerPlaceholder}
          />
        </label>

        <div className="leaderboard-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quizStreak'}
            className={`leaderboard-tab-btn ${tab === 'quizStreak' ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setTab('quizStreak');
            }}
          >
            {t.leaderboardTabQuiz}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'labyrinthLevel'}
            className={`leaderboard-tab-btn ${tab === 'labyrinthLevel' ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setTab('labyrinthLevel');
            }}
          >
            {t.leaderboardTabLevel}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'labyrinthSteps'}
            className={`leaderboard-tab-btn ${tab === 'labyrinthSteps' ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setTab('labyrinthSteps');
            }}
          >
            {t.leaderboardTabSteps}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'memoryFlips'}
            className={`leaderboard-tab-btn ${tab === 'memoryFlips' ? 'active' : ''}`}
            onClick={() => {
              playClickSound(soundEnabled);
              setTab('memoryFlips');
            }}
          >
            {t.leaderboardTabMemory}
          </button>
        </div>

        {(tab === 'labyrinthSteps' || tab === 'memoryFlips') && (
          <div className="leaderboard-level-row">
            <button
              type="button"
              className="btn-secondary leaderboard-level-step"
              disabled={level <= 1}
              onClick={() => {
                const next = Math.max(1, level - 1);
                setLevel(next);
                void loadLeaderboard(next);
              }}
            >
              −
            </button>
            <strong>{t.labyrinthLevelLabel(level)}</strong>
            <button
              type="button"
              className="btn-secondary leaderboard-level-step"
              onClick={() => {
                const next = level + 1;
                setLevel(next);
                void loadLeaderboard(next);
              }}
            >
              +
            </button>
          </div>
        )}

        <div className="leaderboard-list">
          {loading ? (
            <p className="leaderboard-status">…</p>
          ) : !data?.enabled ? (
            <p className="leaderboard-status">{t.leaderboardOffline}</p>
          ) : entries.length === 0 ? (
            <p className="leaderboard-status">{t.leaderboardEmpty}</p>
          ) : (
            entries.map((entry) => (
              <div
                key={`${tab}-${entry.playerId}`}
                className={`leaderboard-row ${entry.playerId === currentPlayerId ? 'is-me' : ''}`}
              >
                <span className={`leaderboard-rank rank-${entry.rank <= 3 ? entry.rank : 'other'}`}>
                  {entry.rank}
                </span>
                <PokemonArtwork
                  id={entry.avatarPokemonId}
                  name={entry.nickname}
                  className="leaderboard-avatar"
                  lazy
                />
                <span className="leaderboard-name">{entry.nickname}</span>
                <strong className="leaderboard-score">
                  {entry.score}
                </strong>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
