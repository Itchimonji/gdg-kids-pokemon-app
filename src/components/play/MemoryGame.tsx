import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import type { Lang, PokemonEntry } from '../../types';
import {
  playClickSound,
  playLevelUpSound,
  playMissSound,
  playPokemonCry,
  playSelectSound,
} from '../../utils/sound';
import { PokeballIcon, ResetLevelIcon, SparkleIcon } from '../Icons';
import { PokemonArtwork } from '../PokemonArtwork';

interface MemoryGameProps {
  pokemonList: PokemonEntry[];
  activePokemon: PokemonEntry;
  bestFlips: Record<number, number>;
  lang: Lang;
  soundEnabled: boolean;
  onWin: (level: number, flips: number) => void;
}

interface MemoryCard {
  uid: string;
  pairKey: string;
  pokemonId: number;
  nameEn: string;
  nameDe: string;
  primaryType: string;
}

const LEVELS: Array<{ level: number; pairs: number; cols: number }> = [
  { level: 1, pairs: 3, cols: 3 },
  { level: 2, pairs: 6, cols: 4 },
  { level: 3, pairs: 8, cols: 4 },
  { level: 4, pairs: 12, cols: 6 },
];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(
  pokemonList: PokemonEntry[],
  pairs: number,
  mode: 'classic' | 'evo',
): MemoryCard[] {
  const byId = new Map<number, PokemonEntry>();
  for (const p of pokemonList) byId.set(p.id, p);

  if (mode === 'evo') {
    const evolvable = shuffle(
      pokemonList.filter(
        (p) => p.evolvesTo && p.evolvesTo.some((tid) => byId.has(tid)),
      ),
    );
    const chosen: MemoryCard[] = [];
    const usedIds = new Set<number>();
    let pairCount = 0;

    for (const base of evolvable) {
      if (pairCount >= pairs) break;
      const targetId = base.evolvesTo?.find((tid) => byId.has(tid) && !usedIds.has(tid));
      if (!targetId || usedIds.has(base.id)) continue;
      const evo = byId.get(targetId)!;
      usedIds.add(base.id);
      usedIds.add(evo.id);
      const pairKey = `evo-${base.id}-${evo.id}`;
      chosen.push(
        {
          uid: `${pairKey}-a`,
          pairKey,
          pokemonId: base.id,
          nameEn: base.nameEn,
          nameDe: base.nameDe,
          primaryType: base.types[0] || 'normal',
        },
        {
          uid: `${pairKey}-b`,
          pairKey,
          pokemonId: evo.id,
          nameEn: evo.nameEn,
          nameDe: evo.nameDe,
          primaryType: evo.types[0] || 'normal',
        },
      );
      pairCount += 1;
    }
    return shuffle(chosen);
  }

  const picked = shuffle(pokemonList).slice(0, pairs);
  const cards: MemoryCard[] = [];
  for (const p of picked) {
    const pairKey = `pair-${p.id}`;
    cards.push(
      {
        uid: `${pairKey}-a`,
        pairKey,
        pokemonId: p.id,
        nameEn: p.nameEn,
        nameDe: p.nameDe,
        primaryType: p.types[0] || 'normal',
      },
      {
        uid: `${pairKey}-b`,
        pairKey,
        pokemonId: p.id,
        nameEn: p.nameEn,
        nameDe: p.nameDe,
        primaryType: p.types[0] || 'normal',
      },
    );
  }
  return shuffle(cards);
}

export function MemoryGame({
  pokemonList,
  activePokemon,
  bestFlips,
  lang,
  soundEnabled,
  onWin,
}: MemoryGameProps) {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<'classic' | 'evo'>('classic');
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState(0);

  const config = LEVELS.find((l) => l.level === level) ?? LEVELS[0];
  const deck = useMemo(
    () => buildDeck(pokemonList, config.pairs, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pokemonList, config.pairs, mode, round],
  );

  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<Set<string>>(() => new Set());
  const [flips, setFlips] = useState(0);
  const [won, setWon] = useState(false);
  const lockRef = useRef(false);
  const mismatchTimerRef = useRef<number | null>(null);

  const resetBoard = useCallback(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    lockRef.current = false;
    setFlippedUids([]);
    setMatchedKeys(new Set());
    setFlips(0);
    setWon(false);
  }, []);

  useEffect(() => {
    resetBoard();
    return () => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
      }
    };
  }, [deck, resetBoard]);

  const handleFlip = (card: MemoryCard) => {
    if (lockRef.current || won) return;
    if (matchedKeys.has(card.pairKey) || flippedUids.includes(card.uid)) return;

    playSelectSound(soundEnabled);
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length < 2) return;

    const nextFlips = flips + 1;
    setFlips(nextFlips);
    lockRef.current = true;

    const firstCard = deck.find((c) => c.uid === nextFlipped[0]);
    if (firstCard && firstCard.pairKey === card.pairKey) {
      const nextMatched = new Set(matchedKeys);
      nextMatched.add(card.pairKey);
      setMatchedKeys(nextMatched);
      setFlippedUids([]);
      lockRef.current = false;

      playPokemonCry({
        id: card.pokemonId,
        primaryType: card.primaryType,
        mood: 'happy',
        enabled: soundEnabled,
      });

      if (nextMatched.size >= config.pairs) {
        setWon(true);
        playLevelUpSound(soundEnabled);
        onWin(level, nextFlips);
      }
    } else {
      playMissSound(soundEnabled);
      mismatchTimerRef.current = window.setTimeout(() => {
        setFlippedUids([]);
        lockRef.current = false;
        mismatchTimerRef.current = null;
      }, 750);
    }
  };

  const bestForLevel = bestFlips[level];

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <div>
          <h3 className="play-activity-title">{t.playCardMemory}</h3>
          <div className="memory-controls-row">
            <button
              type="button"
              className={`flag-pill-btn ${mode === 'classic' ? 'active' : ''}`}
              onClick={() => {
                playClickSound(soundEnabled);
                setMode('classic');
              }}
            >
              {t.memoryModeClassic}
            </button>
            <button
              type="button"
              className={`flag-pill-btn ${mode === 'evo' ? 'active' : ''}`}
              onClick={() => {
                playClickSound(soundEnabled);
                setMode('evo');
              }}
            >
              {t.memoryModeEvo}
            </button>
            {LEVELS.map((l) => (
              <button
                key={l.level}
                type="button"
                className={`memory-level-pill ${level === l.level ? 'active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  setLevel(l.level);
                }}
              >
                L{l.level}
              </button>
            ))}
          </div>
        </div>
        <div className="memory-stats">
          <span className="stat-pill">
            <strong>{flips}</strong> {t.memoryFlipsLabel}
          </span>
          {bestForLevel !== undefined && (
            <span className="stat-pill">
              <strong>{bestForLevel}</strong> {t.memoryBestLabel}
            </span>
          )}
          <button
            type="button"
            className="btn-secondary icon-btn-inline"
            onClick={() => {
              playClickSound(soundEnabled);
              setRound((r) => r + 1);
            }}
          >
            <ResetLevelIcon className="btn-inline-icon" />
          </button>
        </div>
      </div>

      <div
        className="memory-grid"
        style={{ gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))` }}
      >
        {deck.map((card) => {
          const isMatched = matchedKeys.has(card.pairKey);
          const isOpen = isMatched || flippedUids.includes(card.uid);
          const label = lang === 'de' ? card.nameDe : card.nameEn;
          return (
            <button
              key={card.uid}
              type="button"
              className={`memory-card ${isOpen ? 'is-open' : ''} ${isMatched ? 'is-matched' : ''}`}
              onClick={() => handleFlip(card)}
              aria-label={isOpen ? label : 'Card'}
              aria-pressed={isOpen}
            >
              <div className="memory-card-inner">
                <div className="memory-card-back">
                  <PokeballIcon className="memory-back-ball" />
                </div>
                <div className="memory-card-front">
                  <PokemonArtwork
                    id={card.pokemonId}
                    name={label}
                    className="memory-card-art"
                  />
                  <span className="memory-card-name">{label}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {won && (
        <div className="play-win-banner" role="status">
          <SparkleIcon className="play-win-icon" />
          <div>
            <strong>{t.memoryWinTitle}</strong>
            <span>
              {' '}
              {flips} {t.memoryFlipsLabel} • +50 {t.xpLabel} ({lang === 'de' ? activePokemon.nameDe : activePokemon.nameEn})
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              playClickSound(soundEnabled);
              setRound((r) => r + 1);
            }}
          >
            {t.memoryPlayAgainBtn}
          </button>
        </div>
      )}
    </div>
  );
}
