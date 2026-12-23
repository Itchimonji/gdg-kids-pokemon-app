import { useMemo, useState } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import type { Lang, PokemonEntry, StoryChapterResponse } from '../../types';
import { playClickSound, playFoundSound, speakText, stopSpeaking } from '../../utils/sound';
import { SparkleIcon, SpeakerIcon, StarIcon } from '../Icons';
import { PokemonArtwork } from '../PokemonArtwork';

interface StorytimeViewProps {
  pokemonList: PokemonEntry[];
  buddyIds: number[];
  activePokemon: PokemonEntry;
  lang: Lang;
  soundEnabled: boolean;
  onComplete: () => void;
}

type StoryPlace = 'forest' | 'beach' | 'snow' | 'castle';

const PLACES: Array<{ id: StoryPlace; emoji: string; bg: string }> = [
  { id: 'forest', emoji: '🌲', bg: 'linear-gradient(135deg, #166534 0%, #22c55e 100%)' },
  { id: 'beach', emoji: '🏖️', bg: 'linear-gradient(135deg, #0284c7 0%, #facc15 100%)' },
  { id: 'snow', emoji: '❄️', bg: 'linear-gradient(135deg, #334155 0%, #38bdf8 100%)' },
  { id: 'castle', emoji: '🏰', bg: 'linear-gradient(135deg, #6d28d9 0%, #f472b6 100%)' },
];

const CHOICE_EMOJI: Record<string, string> = {
  berry: '🍓',
  star: '⭐',
  music: '🎵',
  sparkles: '✨',
  heart: '💖',
  rainbow: '🌈',
  gift: '🎁',
  leaf: '🍃',
};

export function StorytimeView({
  pokemonList,
  buddyIds,
  activePokemon,
  lang,
  soundEnabled,
  onComplete,
}: StorytimeViewProps) {
  const t = TRANSLATIONS[lang];
  const [selectedIds, setSelectedIds] = useState<number[]>([activePokemon.id]);
  const [place, setPlace] = useState<StoryPlace>('forest');
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [chapter, setChapter] = useState<StoryChapterResponse | null>(null);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);

  const buddyOptions = useMemo(() => {
    const resolved = buddyIds
      .map((id) => pokemonList.find((p) => p.id === id))
      .filter((p): p is PokemonEntry => Boolean(p));
    const list = resolved.some((p) => p.id === activePokemon.id)
      ? resolved
      : [activePokemon, ...resolved];
    return list.slice(0, 12);
  }, [buddyIds, pokemonList, activePokemon]);

  const heroes = useMemo(
    () =>
      selectedIds
        .map((id) => pokemonList.find((p) => p.id === id))
        .filter((p): p is PokemonEntry => Boolean(p)),
    [selectedIds, pokemonList],
  );

  const activePlace = PLACES.find((p) => p.id === place) ?? PLACES[0];

  const getPlaceLabel = (id: StoryPlace) =>
    id === 'forest'
      ? t.storyPlaceForest
      : id === 'beach'
        ? t.storyPlaceBeach
        : id === 'snow'
          ? t.storyPlaceSnow
          : t.storyPlaceCastle;

  const toggleHero = (id: number) => {
    playClickSound(soundEnabled);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const requestChapter = async (targetStep: 1 | 2 | 3, chosenOption = '') => {
    setLoading(true);
    stopSpeaking();
    try {
      const res = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buddies: heroes.map((h) => ({
            id: h.id,
            nameEn: h.nameEn,
            nameDe: h.nameDe,
            types: h.types,
          })),
          place,
          step: targetStep,
          previousSummary: summary,
          chosenOption,
        }),
      });
      const json = (await res.json()) as StoryChapterResponse;
      setChapter(json);
      setStep(targetStep);
      const text = lang === 'de' ? json.textDe : json.textEn;
      const title = lang === 'de' ? json.titleDe : json.titleEn;
      setSummary((prev) => `${prev} ${json.textEn}`.trim().slice(-380));
      playFoundSound(soundEnabled);
      speakText(`${title}. ${text}`, lang, soundEnabled);
      if (targetStep === 3 || json.isEnding) {
        onComplete();
      }
    } catch {
      setChapter({
        titleEn: 'Sunny Picnic',
        titleDe: 'Sonniges Picknick',
        textEn: 'Your Pokémon friends shared sweet berries and laughed together!',
        textDe: 'Deine Pokémon-Freunde teilten süße Beeren und lachten zusammen!',
        choices: [],
        isEnding: true,
        isFallback: true,
      });
      setStep(3);
      onComplete();
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = () => {
    stopSpeaking();
    setStep(0);
    setChapter(null);
    setSummary('');
  };

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <h3 className="play-activity-title">{t.storyTitle}</h3>
        {step > 0 && (
          <button type="button" className="btn-secondary" onClick={handleRestart}>
            {t.storyPlayAgainBtn}
          </button>
        )}
      </div>

      {step === 0 ? (
        <div className="story-setup">
          <div className="story-setup-block">
            <span className="labyrinth-section-label">{t.storyPickBuddies}</span>
            <div className="story-buddy-strip">
              {buddyOptions.map((p) => {
                const picked = selectedIds.includes(p.id);
                const name = lang === 'de' ? p.nameDe : p.nameEn;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`labyrinth-runner-btn story-buddy-btn ${picked ? 'active' : ''}`}
                    onClick={() => toggleHero(p.id)}
                    aria-label={name}
                    aria-pressed={picked}
                  >
                    <PokemonArtwork id={p.id} name={name} className="labyrinth-runner-art" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="story-setup-block">
            <span className="labyrinth-section-label">{t.storyPickPlace}</span>
            <div className="story-places-grid">
              {PLACES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`story-place-btn ${place === p.id ? 'active' : ''}`}
                  style={{ background: p.bg }}
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setPlace(p.id);
                  }}
                >
                  <span className="story-place-emoji" aria-hidden="true">{p.emoji}</span>
                  <span>{getPlaceLabel(p.id)}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn-primary story-start-btn"
            disabled={loading}
            onClick={() => void requestChapter(1)}
          >
            {loading ? t.storyLoadingLabel : t.storyStartBtn}
          </button>
        </div>
      ) : (
        <div className="story-stage">
          <div className="story-scene-banner" style={{ background: activePlace.bg }}>
            <span className="story-scene-emoji" aria-hidden="true">{activePlace.emoji}</span>
            <div className="story-hero-row">
              {heroes.map((h) => (
                <PokemonArtwork
                  key={h.id}
                  id={h.id}
                  name={lang === 'de' ? h.nameDe : h.nameEn}
                  className="story-hero-art"
                />
              ))}
            </div>
          </div>

          {loading ? (
            <p className="story-loading">{t.storyLoadingLabel}</p>
          ) : (
            chapter && (
              <>
                <div className="story-chapter-head">
                  <h4 className="story-chapter-title">
                    {lang === 'de' ? chapter.titleDe : chapter.titleEn}
                  </h4>
                  <button
                    type="button"
                    className="speak-btn"
                    onClick={() =>
                      speakText(
                        lang === 'de' ? chapter.textDe : chapter.textEn,
                        lang,
                        soundEnabled,
                      )
                    }
                  >
                    <SpeakerIcon className="inline-icon" />
                    <span>{t.speakName}</span>
                  </button>
                </div>
                <p className="story-chapter-text">
                  {lang === 'de' ? chapter.textDe : chapter.textEn}
                </p>

                {chapter.isEnding ? (
                  <div className="play-win-banner" role="status">
                    <SparkleIcon className="play-win-icon" />
                    <strong>+40 {t.xpLabel}</strong>
                    <button type="button" className="btn-primary" onClick={handleRestart}>
                      {t.storyPlayAgainBtn}
                    </button>
                  </div>
                ) : (
                  <div className="story-choices-row">
                    {chapter.choices.map((choice, idx) => {
                      const label = lang === 'de' ? choice.labelDe : choice.labelEn;
                      const emoji = CHOICE_EMOJI[choice.icon] || '✨';
                      return (
                        <button
                          key={idx}
                          type="button"
                          className="btn-primary story-choice-btn"
                          onClick={() =>
                            void requestChapter((step === 1 ? 2 : 3) as 2 | 3, choice.labelEn)
                          }
                        >
                          <span aria-hidden="true">{emoji}</span>
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )
          )}

          <div className="story-dots" aria-hidden="true">
            {[1, 2, 3].map((dot) => (
              <StarIcon
                key={dot}
                className={`story-dot-star ${step >= dot ? 'active' : ''}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
