import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import type { Lang, PokemonEntry } from '../../types';
import { TYPE_COLORS, getTypeLabel } from '../../utils/pokemonAssets';
import {
  playLevelUpSound,
  playMissSound,
  playPokemonCry,
  playSelectSound,
} from '../../utils/sound';
import { HeartIcon, SparkleIcon } from '../Icons';
import { PokemonArtwork } from '../PokemonArtwork';
import { PokemonTypeIcon } from '../TypeChip';

interface TypeBattleGameProps {
  pokemonList: PokemonEntry[];
  activePokemon: PokemonEntry;
  activeFormId: number | null;
  activeShiny: boolean;
  discoveredIds: number[];
  lang: Lang;
  soundEnabled: boolean;
  onWin: (wildPokemonId: number) => { isNewDiscovery: boolean; leveledUp: boolean; newLevel: number };
}

const STRONG_AGAINST: Record<string, string[]> = {
  fire: ['grass', 'ice', 'bug', 'steel'],
  water: ['fire', 'ground', 'rock'],
  grass: ['water', 'ground', 'rock'],
  electric: ['water', 'flying'],
  ice: ['grass', 'ground', 'flying', 'dragon'],
  ground: ['fire', 'electric', 'poison', 'rock', 'steel'],
  psychic: ['fighting', 'poison'],
  fairy: ['fighting', 'dragon', 'dark'],
};

const WEAK_AGAINST: Record<string, string[]> = {
  fire: ['water', 'rock', 'dragon'],
  water: ['grass', 'dragon'],
  grass: ['fire', 'flying', 'poison', 'bug', 'steel'],
  electric: ['ground', 'grass', 'dragon'],
  ice: ['fire', 'water', 'steel'],
  ground: ['grass', 'bug'],
  psychic: ['steel', 'dark'],
  fairy: ['fire', 'poison', 'steel'],
};

const BASE_MOVES = ['fire', 'water', 'grass', 'electric'];

function pickWildPokemon(pokemonList: PokemonEntry[], discoveredIds: number[], excludeId: number): PokemonEntry {
  const discovered = new Set(discoveredIds);
  const undiscovered = pokemonList.filter((p) => !discovered.has(p.id) && p.id !== excludeId);
  const pool = undiscovered.length > 0 ? undiscovered : pokemonList.filter((p) => p.id !== excludeId);
  return pool[Math.floor(Math.random() * pool.length)] ?? pokemonList[0];
}

function pickMoveTypes(wild: PokemonEntry): string[] {
  const allKeys = Object.keys(STRONG_AGAINST);
  const primary = wild.types[0];
  const superType = allKeys.find((atk) => STRONG_AGAINST[atk]?.includes(primary));
  const moves = new Set<string>(BASE_MOVES);
  if (superType && !moves.has(superType)) {
    const arr = Array.from(moves);
    arr[arr.length - 1] = superType;
    return arr;
  }
  return Array.from(moves);
}

export function TypeBattleGame({
  pokemonList,
  activePokemon,
  activeFormId,
  activeShiny,
  discoveredIds,
  lang,
  soundEnabled,
  onWin,
}: TypeBattleGameProps) {
  const t = TRANSLATIONS[lang];
  const [wild, setWild] = useState<PokemonEntry>(() =>
    pickWildPokemon(pokemonList, discoveredIds, activePokemon.id),
  );
  const [myHp, setMyHp] = useState(3);
  const [wildHp, setWildHp] = useState(3);
  const [feedback, setFeedback] = useState<string>('');
  const [attackAnim, setAttackAnim] = useState<'none' | 'player' | 'wild'>('none');
  const [winMeta, setWinMeta] = useState<{ isNewDiscovery: boolean; leveledUp: boolean } | null>(null);
  const timerRef = useRef<number | null>(null);

  const moves = useMemo(() => pickMoveTypes(wild), [wild]);
  const myName = lang === 'de' ? activePokemon.nameDe : activePokemon.nameEn;
  const wildName = lang === 'de' ? wild.nameDe : wild.nameEn;

  const startNextBattle = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setWild(pickWildPokemon(pokemonList, discoveredIds, activePokemon.id));
    setMyHp(3);
    setWildHp(3);
    setFeedback('');
    setAttackAnim('none');
    setWinMeta(null);
  }, [pokemonList, discoveredIds, activePokemon.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleAttack = (moveType: string) => {
    if (winMeta || attackAnim !== 'none') return;

    const isSuper = wild.types.some((def) => STRONG_AGAINST[moveType]?.includes(def));
    const isWeak = wild.types.some((def) => WEAK_AGAINST[moveType]?.includes(def));
    const dmg = isSuper ? 2 : 1;

    setAttackAnim('player');
    playSelectSound(soundEnabled);

    const nextWildHp = Math.max(0, wildHp - dmg);
    setWildHp(nextWildHp);
    setFeedback(
      isSuper ? t.battleSuperEffective : isWeak ? t.battleNotEffective : t.battleHitText,
    );

    if (nextWildHp <= 0) {
      const result = onWin(wild.id);
      setWinMeta({ isNewDiscovery: result.isNewDiscovery, leveledUp: result.leveledUp });
      playLevelUpSound(soundEnabled);
      window.setTimeout(() => {
        playPokemonCry({
          id: wild.id,
          primaryType: wild.types[0],
          mood: 'happy',
          enabled: soundEnabled,
        });
      }, 240);
      timerRef.current = window.setTimeout(() => setAttackAnim('none'), 350);
      return;
    }

    timerRef.current = window.setTimeout(() => {
      setAttackAnim('wild');
      playMissSound(soundEnabled);
      setMyHp((prev) => (prev > 1 ? prev - 1 : 3));
      timerRef.current = window.setTimeout(() => setAttackAnim('none'), 320);
    }, 450);
  };

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <div>
          <h3 className="play-activity-title">{t.battleTitle}</h3>
          <p className="play-activity-subtitle">{feedback || t.battlePickMoveHint}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={startNextBattle}>
          {t.battleNextBtn}
        </button>
      </div>

      <div className="battle-arena">
        <div className={`battle-fighter ${attackAnim === 'player' ? 'is-lunge-right' : ''} ${attackAnim === 'wild' ? 'is-hit' : ''}`}>
          <div className="battle-hearts">
            {Array.from({ length: 3 }, (_, i) => (
              <HeartIcon key={i} className={`battle-heart ${i < myHp ? 'filled' : 'empty'}`} />
            ))}
          </div>
          <PokemonArtwork
            id={activeFormId ?? activePokemon.id}
            fallbackId={activePokemon.id}
            shiny={activeShiny}
            name={myName}
            className="battle-sprite"
          />
          <strong>{myName}</strong>
        </div>

        <span className="battle-vs" aria-hidden="true">VS</span>

        <div className={`battle-fighter ${attackAnim === 'wild' ? 'is-lunge-left' : ''} ${attackAnim === 'player' ? 'is-hit' : ''}`}>
          <div className="battle-hearts">
            {Array.from({ length: 3 }, (_, i) => (
              <HeartIcon key={i} className={`battle-heart ${i < wildHp ? 'filled' : 'empty'}`} />
            ))}
          </div>
          <PokemonArtwork
            id={wild.id}
            name={wildName}
            className="battle-sprite"
          />
          <strong>{wildName}</strong>
          <div className="battle-wild-types">
            {wild.types.map((type) => (
              <span
                key={type}
                className="battle-type-dot"
                style={{ backgroundColor: TYPE_COLORS[type] || '#64748b' }}
                title={getTypeLabel(type, lang)}
              >
                <PokemonTypeIcon type={type} className="battle-type-dot-icon" />
              </span>
            ))}
          </div>
        </div>
      </div>

      {winMeta ? (
        <div className="play-win-banner" role="status">
          <SparkleIcon className="play-win-icon" />
          <div>
            <strong>{t.battleWinTitle(wildName)}</strong>
            <span>
              {' '}
              +60 {t.xpLabel}
              {winMeta.isNewDiscovery ? ` • ${t.newInPokedexBadge}` : ''}
            </span>
          </div>
          <button type="button" className="btn-primary" onClick={startNextBattle}>
            {t.battleNextBtn}
          </button>
        </div>
      ) : (
        <div className="battle-moves-grid">
          {moves.map((type) => (
            <button
              key={type}
              type="button"
              className="battle-move-btn"
              style={{ backgroundColor: TYPE_COLORS[type] || '#3b82f6' }}
              disabled={attackAnim !== 'none'}
              onClick={() => handleAttack(type)}
            >
              <PokemonTypeIcon type={type} className="battle-move-icon" />
              <span>{getTypeLabel(type, lang)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
