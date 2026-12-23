import { useCallback, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../../data/i18n';
import { TREATS } from '../../data/treats';
import type { GiftItem, Lang, PokemonEntry, Treat } from '../../types';
import { playClickSound, playFoundSound, playLevelUpSound, playMissSound } from '../../utils/sound';
import { GiftBoxIcon, TreatIcon } from '../Icons';
import { PokemonArtwork } from '../PokemonArtwork';

interface GiftBoxViewProps {
  pokemonList: PokemonEntry[];
  buddyIds: number[];
  syncCode: string | null;
  trainerName: string;
  redisConnected: boolean;
  lang: Lang;
  soundEnabled: boolean;
  onCreateSyncCode: () => Promise<void>;
  onClaimPokemonGift: (pokemonId: number) => void;
  onClaimTreatGift: (treat: Treat) => void;
  onGiftSent: () => void;
}

export function GiftBoxView({
  pokemonList,
  buddyIds,
  syncCode,
  trainerName,
  redisConnected,
  lang,
  soundEnabled,
  onCreateSyncCode,
  onClaimPokemonGift,
  onClaimTreatGift,
  onGiftSent,
}: GiftBoxViewProps) {
  const t = TRANSLATIONS[lang];
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [toCode, setToCode] = useState('');
  const [kind, setKind] = useState<'pokemon' | 'treat'>('pokemon');
  const [selectedPokemonId, setSelectedPokemonId] = useState<number>(buddyIds[0] ?? 25);
  const [selectedTreatId, setSelectedTreatId] = useState<string>(TREATS[0]?.id ?? 'oran-berry');
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadInbox = useCallback(async () => {
    if (!redisConnected || !syncCode) {
      setGifts([]);
      return;
    }
    try {
      const res = await fetch(`/api/gifts/${encodeURIComponent(syncCode)}`);
      if (!res.ok) return;
      const json = (await res.json()) as { enabled: boolean; gifts: GiftItem[] };
      setGifts(Array.isArray(json.gifts) ? json.gifts : []);
    } catch {
      setGifts([]);
    }
  }, [redisConnected, syncCode]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleSendGift = async () => {
    const cleanCode = toCode.trim().toUpperCase();
    if (!cleanCode) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toCode: cleanCode,
          fromName: trainerName || 'Trainer',
          kind,
          pokemonId: kind === 'pokemon' ? selectedPokemonId : undefined,
          treatId: kind === 'treat' ? selectedTreatId : undefined,
        }),
      });
      if (!res.ok) {
        playMissSound(soundEnabled);
        setStatus({ kind: 'error', text: t.syncErrorMsg });
        return;
      }
      playFoundSound(soundEnabled);
      onGiftSent();
      setStatus({ kind: 'success', text: t.giftSentMsg });
      if (cleanCode === syncCode) {
        void loadInbox();
      }
    } catch {
      playMissSound(soundEnabled);
      setStatus({ kind: 'error', text: t.syncErrorMsg });
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (gift: GiftItem) => {
    if (!syncCode) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/gifts/${encodeURIComponent(syncCode)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ giftId: gift.id }),
      });
      if (!res.ok) return;
      setGifts((prev) => prev.filter((item) => item.id !== gift.id));
      playLevelUpSound(soundEnabled);
      if (gift.kind === 'pokemon' && gift.pokemonId) {
        const entry = pokemonList.find((p) => p.id === gift.pokemonId);
        onClaimPokemonGift(gift.pokemonId);
        const label = entry ? (lang === 'de' ? entry.nameDe : entry.nameEn) : `#${gift.pokemonId}`;
        setStatus({ kind: 'success', text: t.giftClaimedMsg(label) });
      } else if (gift.kind === 'treat' && gift.treatId) {
        const treat = TREATS.find((tr) => tr.id === gift.treatId) ?? TREATS[0];
        if (treat) {
          onClaimTreatGift(treat);
          setStatus({ kind: 'success', text: t.giftClaimedMsg(lang === 'de' ? treat.nameDe : treat.nameEn) });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const senderBuddies = buddyIds
    .map((id) => pokemonList.find((p) => p.id === id))
    .filter((p): p is PokemonEntry => Boolean(p))
    .slice(0, 12);

  return (
    <div className="play-activity-card">
      <div className="play-activity-header">
        <h3 className="play-activity-title">{t.giftTitle}</h3>
        {syncCode && (
          <span className="sync-code-pill">
            <span>{t.syncCodeLabel}:</span>
            <strong>{syncCode}</strong>
          </span>
        )}
      </div>

      {!redisConnected ? (
        <p className="leaderboard-status">{t.giftOfflineMsg}</p>
      ) : (
        <div className="gift-layout">
          <div className="gift-panel">
            <h4>{t.giftInboxTitle}</h4>
            {!syncCode ? (
              <div className="gift-empty-box">
                <p>{t.giftNeedSyncHint}</p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void onCreateSyncCode()}
                >
                  {t.syncCreateBtn}
                </button>
              </div>
            ) : gifts.length === 0 ? (
              <p className="gift-empty-text">{t.giftEmptyInbox}</p>
            ) : (
              <div className="gift-inbox-grid">
                {gifts.map((gift) => (
                  <button
                    key={gift.id}
                    type="button"
                    className="gift-box-btn"
                    disabled={busy}
                    onClick={() => void handleClaim(gift)}
                  >
                    <GiftBoxIcon className="gift-box-svg" />
                    <strong>{t.giftFromLabel(gift.fromName)}</strong>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="gift-panel">
            <h4>{t.giftSendTitle}</h4>
            <input
              type="text"
              className="pokedex-search sync-code-input"
              value={toCode}
              onChange={(e) => setToCode(e.target.value.toUpperCase())}
              placeholder={t.giftToCodePlaceholder}
              maxLength={16}
            />
            <div className="gift-kind-row">
              <button
                type="button"
                className={`flag-pill-btn ${kind === 'pokemon' ? 'active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  setKind('pokemon');
                }}
              >
                {t.giftKindPokemon}
              </button>
              <button
                type="button"
                className={`flag-pill-btn ${kind === 'treat' ? 'active' : ''}`}
                onClick={() => {
                  playClickSound(soundEnabled);
                  setKind('treat');
                }}
              >
                {t.giftKindTreat}
              </button>
            </div>

            {kind === 'pokemon' ? (
              <div className="gift-pick-strip">
                {senderBuddies.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`labyrinth-runner-btn ${selectedPokemonId === p.id ? 'active' : ''}`}
                    onClick={() => setSelectedPokemonId(p.id)}
                    aria-label={lang === 'de' ? p.nameDe : p.nameEn}
                  >
                    <PokemonArtwork
                      id={p.id}
                      name={lang === 'de' ? p.nameDe : p.nameEn}
                      className="labyrinth-runner-art"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className="gift-pick-strip">
                {TREATS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    className={`labyrinth-runner-btn ${selectedTreatId === tr.id ? 'active' : ''}`}
                    onClick={() => setSelectedTreatId(tr.id)}
                    aria-label={lang === 'de' ? tr.nameDe : tr.nameEn}
                  >
                    <TreatIcon treatId={tr.id} iconKind={tr.iconKind} />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              disabled={busy || !toCode.trim()}
              onClick={() => void handleSendGift()}
            >
              {t.giftSendBtn}
            </button>
          </div>
        </div>
      )}

      {status && (
        <p className={`backup-status ${status.kind}`} role="status">
          {status.text}
        </p>
      )}
    </div>
  );
}
