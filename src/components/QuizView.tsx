import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { Lang, PokemonEntry, QuizMode } from '../types';
import {
  TYPE_COLORS,
  formatDexNumber,
  getPokemonDisplayName,
  getTypeLabel,
} from '../utils/pokemonAssets';
import {
  playClickSound,
  playFoundSound,
  playLevelUpSound,
  playMissSound,
  speakPokemonName,
  speakSequence,
  speakText,
  stopSpeaking,
} from '../utils/sound';
import {
  FeedTabIcon,
  LightbulbIcon,
  QuizTabIcon,
  SparkleIcon,
  SpeakerIcon,
  StarIcon,
  StopIcon,
  TrophyIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';
import { PokemonTypeIcon, TypeChip } from './TypeChip';

interface QuizViewProps {
  pokemonList: PokemonEntry[];
  activeBuddy: PokemonEntry;
  buddyIds: number[];
  discoveredIds: number[];
  quizBestStreak: number;
  quizTotalCorrect: number;
  lang: Lang;
  soundEnabled: boolean;
  onEnableSound: () => void;
  onDiscovered: (id: number) => void;
  onQuizWin: (streak: number) => void;
  onQuizStreakReward: () => { leveledUp: boolean; newLevel: number };
  onFeedPokemon: (id: number) => void;
}

type QuizPoolKind = 'classic' | 'all';

interface QuizRound {
  target: PokemonEntry;
  pokemonOptions: PokemonEntry[];
  typeOptions: string[];
  correctType: string;
}

const ALL_TYPES = Object.keys(TYPE_COLORS);

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizRound(
  pool: PokemonEntry[],
  mode: QuizMode,
  prevTargetId?: number,
): QuizRound {
  const candidates =
    pool.length > 1 && prevTargetId !== undefined
      ? pool.filter((p) => p.id !== prevTargetId)
      : pool;
  const target = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];

  const distractorPool = shuffle(pool.filter((p) => p.id !== target.id));
  const pokemonOptions = shuffle([target, ...distractorPool.slice(0, 3)]);

  const correctType = target.types[0] ?? 'normal';
  const targetTypeSet = new Set(target.types.map((t) => t.toLowerCase()));
  const wrongTypes = shuffle(ALL_TYPES.filter((t) => !targetTypeSet.has(t)));
  const typeOptions =
    mode === 'type' ? shuffle([correctType, ...wrongTypes.slice(0, 3)]) : [];

  return { target, pokemonOptions, typeOptions, correctType };
}

export function QuizView({
  pokemonList,
  activeBuddy,
  buddyIds,
  discoveredIds,
  quizBestStreak,
  quizTotalCorrect,
  lang,
  soundEnabled,
  onEnableSound,
  onDiscovered,
  onQuizWin,
  onQuizStreakReward,
  onFeedPokemon,
}: QuizViewProps) {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<QuizMode>('silhouette');
  const [poolKind, setPoolKind] = useState<QuizPoolKind>('classic');
  const [streak, setStreak] = useState(0);
  const [wrongKeys, setWrongKeys] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [eliminatedKeys, setEliminatedKeys] = useState<string[]>([]);
  const [streakRewardLevel, setStreakRewardLevel] = useState<number | null>(null);
  const [isReadingAll, setIsReadingAll] = useState(false);
  const [readingChoiceKey, setReadingChoiceKey] = useState<string | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const cancelReadAllRef = useRef<(() => void) | null>(null);
  const stageCardRef = useRef<HTMLElement | null>(null);

  const stopReadAll = useCallback(() => {
    if (cancelReadAllRef.current) {
      const cancel = cancelReadAllRef.current;
      cancelReadAllRef.current = null;
      cancel();
    }
    stopSpeaking();
    setIsReadingAll(false);
    setReadingChoiceKey(null);
  }, []);

  const pool = useMemo(() => {
    if (poolKind === 'all') return pokemonList;
    const knownSet = new Set<number>([...buddyIds, ...discoveredIds]);
    const classic = pokemonList.filter((p) => p.id <= 151 || knownSet.has(p.id));
    return classic.length >= 4 ? classic : pokemonList;
  }, [poolKind, pokemonList, buddyIds, discoveredIds]);

  const [round, setRound] = useState<QuizRound>(() => buildQuizRound(pool, 'silhouette'));

  const startNextRound = useCallback(
    (nextMode: QuizMode, nextPool: PokemonEntry[], prevTargetId?: number) => {
      stopReadAll();
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
      setRound(buildQuizRound(nextPool, nextMode, prevTargetId));
      setWrongKeys([]);
      setSolved(false);
      setHintLevel(0);
      setEliminatedKeys([]);
      setStreakRewardLevel(null);
    },
    [stopReadAll],
  );

  useEffect(() => {
    return () => {
      stopReadAll();
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
    };
  }, [stopReadAll]);

  const handleModeChange = (nextMode: QuizMode) => {
    if (nextMode === mode) return;
    playClickSound(soundEnabled);
    setMode(nextMode);
    startNextRound(nextMode, pool, round.target.id);
  };

  const handlePoolChange = (nextPoolKind: QuizPoolKind) => {
    if (nextPoolKind === poolKind) return;
    playClickSound(soundEnabled);
    setPoolKind(nextPoolKind);
    const knownSet = new Set<number>([...buddyIds, ...discoveredIds]);
    const nextPool =
      nextPoolKind === 'all'
        ? pokemonList
        : pokemonList.filter((p) => p.id <= 151 || knownSet.has(p.id));
    startNextRound(mode, nextPool.length >= 4 ? nextPool : pokemonList, round.target.id);
  };

  const questionText =
    mode === 'silhouette' ? t.quizQuestionSilhouette : t.quizQuestionType;

  const targetName = getPokemonDisplayName(round.target, lang);
  const maxHints = mode === 'silhouette' ? 3 : 2;
  const hintsLeft = Math.max(0, maxHints - hintLevel);

  const eliminateOneWrongChoice = () => {
    const allWrong =
      mode === 'type'
        ? round.typeOptions.filter((typeKey) => typeKey !== round.correctType)
        : round.pokemonOptions
            .filter((opt) => opt.id !== round.target.id)
            .map((opt) => String(opt.id));
    const remainingWrong = allWrong.filter(
      (k) => !wrongKeys.includes(k) && !eliminatedKeys.includes(k),
    );
    if (remainingWrong.length < 2) return;
    const pick = remainingWrong[Math.floor(Math.random() * remainingWrong.length)];
    if (pick) {
      setEliminatedKeys((prev) => [...prev, pick]);
    }
  };

  const handleUseTip = () => {
    if (solved || hintLevel >= maxHints) return;
    playClickSound(soundEnabled);
    const nextLevel = hintLevel + 1;
    setHintLevel(nextLevel);
    if (mode === 'silhouette') {
      if (nextLevel === 2 || nextLevel === 3) {
        eliminateOneWrongChoice();
      }
    } else {
      eliminateOneWrongChoice();
    }
  };

  const handleReadAll = () => {
    if (isReadingAll) {
      stopReadAll();
      return;
    }
    if (!soundEnabled) {
      onEnableSound();
    }

    const questionItem = {
      id: 'question',
      text: mode === 'type' ? `${questionText} ${targetName}.` : questionText,
    };

    const answerItems =
      mode === 'type'
        ? round.typeOptions
            .filter((typeKey) => !wrongKeys.includes(typeKey) && !eliminatedKeys.includes(typeKey))
            .map((typeKey, idx) => ({
              id: typeKey,
              text: `${idx + 1}: ${getTypeLabel(typeKey, lang)}`,
            }))
        : round.pokemonOptions
            .filter((opt) => {
              const key = String(opt.id);
              return !wrongKeys.includes(key) && !eliminatedKeys.includes(key);
            })
            .map((opt, idx) => ({
              id: String(opt.id),
              text: `${idx + 1}: ${getPokemonDisplayName(opt, lang)}`,
            }));

    stopReadAll();
    setIsReadingAll(true);

    cancelReadAllRef.current = speakSequence([questionItem, ...answerItems], lang, true, {
      onItemStart: (id) => setReadingChoiceKey(id ?? null),
      onDone: () => {
        cancelReadAllRef.current = null;
        setIsReadingAll(false);
        setReadingChoiceKey(null);
      },
    });
  };

  const handleGuess = (key: string, isCorrect: boolean) => {
    if (solved || wrongKeys.includes(key) || eliminatedKeys.includes(key)) return;
    stopReadAll();

    if (!isCorrect) {
      playMissSound(soundEnabled);
      setWrongKeys((prev) => [...prev, key]);
      setStreak(0);
      return;
    }

    const nextStreak = wrongKeys.length === 0 ? streak + 1 : 0;
    setSolved(true);
    setStreak(nextStreak);
    onDiscovered(round.target.id);
    onQuizWin(nextStreak);
    stageCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    if (nextStreak > 0 && nextStreak % 5 === 0) {
      playLevelUpSound(soundEnabled);
      const reward = onQuizStreakReward();
      setStreakRewardLevel(reward.newLevel);
    } else {
      playFoundSound(soundEnabled);
    }

    speakTimerRef.current = window.setTimeout(() => {
      speakPokemonName(targetName, lang, soundEnabled);
    }, 260);
  };

  return (
    <div className="quiz-view">
      <section className="quiz-header-card">
        <div className="quiz-header-copy">
          <QuizTabIcon className="quiz-hero-icon" />
          <div>
            <h2>{t.quizTitle}</h2>
            <p>{t.quizSubtitle}</p>
          </div>
        </div>

        <div className="quiz-stats-row">
          <span className="quiz-stat-pill streak">
            <StarIcon className="quiz-stat-icon" />
            <span>{t.quizStreakLabel}</span>
            <strong>{streak}</strong>
          </span>
          <span className="quiz-stat-pill best">
            <TrophyIcon className="quiz-stat-icon" />
            <span>{t.quizBestLabel}</span>
            <strong>{quizBestStreak}</strong>
          </span>
          <span className="quiz-stat-pill solved">
            <SparkleIcon className="quiz-stat-icon" />
            <span>{t.quizScoreLabel}</span>
            <strong>{quizTotalCorrect}</strong>
          </span>
        </div>
      </section>

      <section className="quiz-controls-bar">
        <div className="quiz-toggle-group" role="group" aria-label={t.quizTitle}>
          <button
            type="button"
            className={`quiz-pill-btn ${mode === 'silhouette' ? 'active' : ''}`}
            onClick={() => handleModeChange('silhouette')}
            aria-pressed={mode === 'silhouette'}
          >
            <QuizTabIcon className="quiz-pill-svg" />
            <span>{t.quizModeSilhouette}</span>
          </button>
          <button
            type="button"
            className={`quiz-pill-btn ${mode === 'type' ? 'active' : ''}`}
            onClick={() => handleModeChange('type')}
            aria-pressed={mode === 'type'}
          >
            <PokemonTypeIcon type="fire" className="quiz-pill-svg type-icon" />
            <span>{t.quizModeType}</span>
          </button>
        </div>

        <div className="quiz-toggle-group">
          <button
            type="button"
            className={`quiz-pool-btn ${poolKind === 'classic' ? 'active' : ''}`}
            onClick={() => handlePoolChange('classic')}
            aria-pressed={poolKind === 'classic'}
          >
            {t.quizPoolClassic}
          </button>
          <button
            type="button"
            className={`quiz-pool-btn ${poolKind === 'all' ? 'active' : ''}`}
            onClick={() => handlePoolChange('all')}
            aria-pressed={poolKind === 'all'}
          >
            {t.quizPoolAll}
          </button>
        </div>
      </section>

      <div className="quiz-main-grid">
        <section ref={stageCardRef} className={`quiz-stage-card ${solved ? 'is-solved' : ''}`}>
          <div className="quiz-question-row">
            <h3 className={`quiz-question-text ${readingChoiceKey === 'question' ? 'is-reading' : ''}`}>
              {questionText}
            </h3>
            <button
              type="button"
              className={`quiz-read-all-btn ${isReadingAll ? 'is-reading' : ''}`}
              onClick={handleReadAll}
              aria-pressed={isReadingAll}
              aria-label={isReadingAll ? t.quizStopReadingBtn : t.quizReadAllBtn}
              title={isReadingAll ? t.quizStopReadingBtn : t.quizReadAllBtn}
            >
              {isReadingAll ? (
                <StopIcon className="inline-icon" />
              ) : (
                <SpeakerIcon className="inline-icon" />
              )}
              <span>{isReadingAll ? t.quizStopReadingBtn : t.quizReadAllBtn}</span>
            </button>
          </div>

          <div className="quiz-visual-stage">
            <div
              className={`quiz-artwork-wrap ${
                mode === 'silhouette' && !solved
                  ? 'shadow-burst'
                  : solved
                    ? 'just-revealed'
                    : ''
              }`}
            >
              {solved && (
                <>
                  <div className="quiz-reveal-rays" aria-hidden="true" />
                  <SparkleIcon className="quiz-reveal-sparkle s1" />
                  <SparkleIcon className="quiz-reveal-sparkle s2" />
                  <SparkleIcon className="quiz-reveal-sparkle s3" />
                  <SparkleIcon className="quiz-reveal-sparkle s4" />
                </>
              )}
              <PokemonArtwork
                id={round.target.id}
                name={mode === 'silhouette' && !solved ? '?' : targetName}
                className={`quiz-artwork ${
                  mode === 'silhouette' && !solved
                    ? `is-silhouette ${hintLevel >= 3 ? 'hint-peek' : ''}`
                    : 'revealed'
                }`}
              />
            </div>

            {(solved || mode === 'type') && (
              <div className="quiz-target-caption">
                <span className="dex-pill">{formatDexNumber(round.target.id)}</span>
                <strong>{targetName}</strong>
              </div>
            )}

            {solved && round.target.types.length > 0 && (
              <div className="quiz-target-types">
                {round.target.types.map((type) => (
                  <TypeChip key={type} type={type} lang={lang} size="sm" />
                ))}
              </div>
            )}

            <div className="quiz-clue-row">
              {!solved && (
                <button
                  type="button"
                  className="speak-btn quiz-hint-btn"
                  onClick={handleUseTip}
                  disabled={hintsLeft === 0}
                >
                  <LightbulbIcon className="inline-icon" />
                  <span>{t.quizHintBtn}</span>
                  <span className="quiz-hint-count" aria-hidden="true">
                    {hintsLeft}
                  </span>
                </button>
              )}
              {(solved || mode === 'type') && (
                <button
                  type="button"
                  className="speak-btn"
                  onClick={() => speakPokemonName(targetName, lang, soundEnabled)}
                  disabled={!soundEnabled}
                >
                  <SpeakerIcon className="inline-icon" />
                  <span>{t.speakName}</span>
                </button>
              )}
            </div>

            {!solved && hintLevel > 0 && (
              <div className="quiz-hints-stack" role="status" aria-live="polite">
                {mode === 'silhouette' && hintLevel >= 1 && (
                  <div className="quiz-hint-chips">
                    <span className="quiz-hint-label">{t.quizHintRevealed}</span>
                    {round.target.types.map((type) => (
                      <TypeChip key={type} type={type} lang={lang} size="sm" />
                    ))}
                    <span className="type-pill" style={{ backgroundColor: '#475569' }}>
                      {t.generationLabel(round.target.generation)}
                    </span>
                  </div>
                )}
                {mode === 'silhouette' && hintLevel >= 2 && (
                  <button
                    type="button"
                    className="quiz-hint-pill letter"
                    onClick={() =>
                      speakText(
                        t.quizTipLetter(targetName.charAt(0).toUpperCase(), targetName.length),
                        lang,
                        soundEnabled,
                      )
                    }
                    disabled={!soundEnabled}
                  >
                    <SpeakerIcon muted={!soundEnabled} className="inline-icon" />
                    <span>
                      {t.quizTipLetter(targetName.charAt(0).toUpperCase(), targetName.length)}
                    </span>
                  </button>
                )}
                {mode === 'silhouette' && hintLevel >= 3 && (
                  <span className="quiz-hint-pill peek">
                    <SparkleIcon className="tiny-sparkle" />
                    <span>{t.quizTipPeek}</span>
                  </span>
                )}
                {mode === 'type' && hintLevel >= 1 && (
                  <span className="quiz-hint-pill elim">{t.quizTipEliminated}</span>
                )}
              </div>
            )}
          </div>

          {solved ? (
            <div className="quiz-result-banner success" role="status" aria-live="polite">
              <div className="quiz-result-copy">
                <SparkleIcon className="quiz-result-icon" />
                <strong>{t.quizCorrectBanner(targetName)}</strong>
              </div>
              {streakRewardLevel !== null && (
                <div className="quiz-reward-pill">
                  <PokemonArtwork
                    id={activeBuddy.id}
                    name={getPokemonDisplayName(activeBuddy, lang)}
                    className="quiz-reward-img"
                  />
                  <span>
                    {t.quizStreakRewardBanner(
                      getPokemonDisplayName(activeBuddy, lang),
                      streakRewardLevel,
                    )}
                  </span>
                </div>
              )}
              <div className="quiz-result-actions">
                <button
                  type="button"
                  className="btn-secondary icon-btn-inline"
                  onClick={() => onFeedPokemon(round.target.id)}
                >
                  <FeedTabIcon className="btn-inline-icon" />
                  <span>{t.tabFeed}</span>
                </button>
                <button
                  type="button"
                  className="btn-primary icon-btn-inline"
                  onClick={() => {
                    playClickSound(soundEnabled);
                    startNextRound(mode, pool, round.target.id);
                  }}
                >
                  <span>{t.quizNextBtn}</span>
                </button>
              </div>
            </div>
          ) : wrongKeys.length > 0 ? (
            <div className="quiz-result-banner retry" role="status" aria-live="polite">
              <strong>{t.quizTryAgainHint}</strong>
            </div>
          ) : null}
        </section>

        <section className="quiz-choices-card">
          <div className={`quiz-choices-grid mode-${mode}`}>
            {mode === 'type' &&
              round.typeOptions.map((typeKey) => {
                const isCorrect = typeKey === round.correctType;
                const isWrong = wrongKeys.includes(typeKey);
                const isEliminated = eliminatedKeys.includes(typeKey);
                const label = getTypeLabel(typeKey, lang);
                return (
                  <button
                    key={typeKey}
                    type="button"
                    className={`quiz-type-btn ${solved && isCorrect ? 'correct' : ''} ${
                      isWrong ? 'wrong' : ''
                    } ${isEliminated ? 'eliminated' : ''} ${
                      solved && !isCorrect ? 'dimmed' : ''
                    } ${readingChoiceKey === typeKey ? 'is-reading' : ''}`}
                    style={{ backgroundColor: TYPE_COLORS[typeKey] || '#64748b' }}
                    onClick={() => handleGuess(typeKey, isCorrect)}
                    disabled={solved || isWrong || isEliminated}
                  >
                    <PokemonTypeIcon type={typeKey} className="quiz-type-btn-icon" />
                    <span>{label}</span>
                  </button>
                );
              })}

            {mode === 'silhouette' &&
              round.pokemonOptions.map((option) => {
                const key = String(option.id);
                const optionName = getPokemonDisplayName(option, lang);
                const isCorrect = option.id === round.target.id;
                const isWrong = wrongKeys.includes(key);
                const isEliminated = eliminatedKeys.includes(key);
                return (
                  <div key={option.id} className="quiz-choice-wrap">
                    <button
                      type="button"
                      className={`quiz-name-btn ${solved && isCorrect ? 'correct' : ''} ${
                        isWrong ? 'wrong' : ''
                      } ${isEliminated ? 'eliminated' : ''} ${
                        solved && !isCorrect ? 'dimmed' : ''
                      } ${readingChoiceKey === key ? 'is-reading' : ''}`}
                      onClick={() => handleGuess(key, isCorrect)}
                      disabled={solved || isWrong || isEliminated}
                    >
                      <span className="quiz-choice-dex">{formatDexNumber(option.id)}</span>
                      <span className="quiz-choice-name">{optionName}</span>
                    </button>
                    <button
                      type="button"
                      className="quiz-choice-speak-btn"
                      onClick={() => speakPokemonName(optionName, lang, soundEnabled)}
                      disabled={!soundEnabled}
                      aria-label={`${t.speakName}: ${optionName}`}
                      title={t.speakName}
                    >
                      <SpeakerIcon className="inline-icon" />
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      </div>
    </div>
  );
}
