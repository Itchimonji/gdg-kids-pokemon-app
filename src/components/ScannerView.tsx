import { useEffect, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';
import type { HealthResponse, Lang, PokemonEntry, ScanResult } from '../types';
import {
  formatDexNumber,
  getFormTagLabel,
  getPokemonDisplayName,
} from '../utils/pokemonAssets';
import {
  playClickSound,
  playFoundSound,
  playMissSound,
  playScanSound,
  speakPokemonName,
  speakPokemonWithFact,
} from '../utils/sound';
import {
  CameraTabIcon,
  FeedTabIcon,
  FlipCameraIcon,
  MagnifierIcon,
  PhotoUploadIcon,
  ResetLevelIcon,
  ShutterIcon,
  SparkleIcon,
  SpeakerIcon,
  StopIcon,
} from './Icons';
import { PokemonArtwork } from './PokemonArtwork';
import { TypeChip } from './TypeChip';

interface ScannerViewProps {
  pokemonList: PokemonEntry[];
  discoveredIds: number[];
  lang: Lang;
  soundEnabled: boolean;
  onDiscovered: (id: number) => void;
  onFeedPokemon: (id: number, formId?: number | null, shiny?: boolean) => void;
}

const DEMO_PICKS: Array<{ id: number; funFactEn: string; funFactDe: string }> = [
  {
    id: 25,
    funFactEn: 'Pikachu stores electricity in its cute red cheek pouches!',
    funFactDe: 'Pikachu speichert Strom in seinen süßen roten Backentaschen!',
  },
  {
    id: 1,
    funFactEn: 'Bulbasaur carries a plant seed on its back that grows with sunlight.',
    funFactDe: 'Bisasam trägt einen Pflanzensamen auf dem Rücken, der in der Sonne wächst.',
  },
  {
    id: 4,
    funFactEn: 'The flame on Charmander’s tail glows brighter when it is happy.',
    funFactDe: 'Die Flamme an Glumandas Schwanz leuchtet heller, wenn es fröhlich ist.',
  },
  {
    id: 7,
    funFactEn: 'Squirtle pulls inside its strong shell to stay super safe.',
    funFactDe: 'Schiggy zieht sich in seinen starken Panzer zurück, um sicher zu sein.',
  },
  {
    id: 133,
    funFactEn: 'Eevee can evolve into eight different awesome Pokémon!',
    funFactDe: 'Evoli kann sich in acht verschiedene coole Pokémon entwickeln!',
  },
  {
    id: 143,
    funFactEn: 'Snorlax loves taking giant naps right after eating a huge meal.',
    funFactDe: 'Relaxo liebt riesige Nickerchen direkt nach einer großen Mahlzeit.',
  },
];

function resizeImageToBase64(source: HTMLVideoElement | HTMLImageElement): string {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  const maxWidth = 768;
  const scale = srcWidth > maxWidth ? maxWidth / srcWidth : 1;
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function ScannerView({
  pokemonList,
  discoveredIds,
  lang,
  soundEnabled,
  onDiscovered,
  onFeedPokemon,
}: ScannerViewProps) {
  const t = TRANSLATIONS[lang];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const discoveredIdsRef = useRef<number[]>(discoveredIds);
  discoveredIdsRef.current = discoveredIds;

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth({ ok: false, geminiConfigured: false, model: 'gemini-3.5-flash' });
      });
    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    playClickSound(soundEnabled);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCapturedPreviewUrl(null);
    setCameraActive(false);
  };

  const startCamera = async (requestedFacing?: 'environment' | 'user') => {
    playClickSound(soundEnabled);
    setCameraError(null);
    setScanError(null);
    setResult(null);
    setCapturedPreviewUrl(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.cameraDenied);
      return;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    const targetFacing = requestedFacing ?? facingMode;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: targetFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setFacingMode(targetFacing);
      setCameraActive(true);
    } catch {
      setCameraError(t.cameraDenied);
      setCameraActive(false);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    void startCamera(nextFacing);
  };

  const sendImageToGemini = async (imageBase64: string) => {
    setScanning(true);
    setScanError(null);
    setResult(null);
    playScanSound(soundEnabled);

    const isLocalDev = import.meta.env.DEV;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30_000);

    try {
      const response = await fetch('/api/identify-pokemon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType: 'image/jpeg' }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as ScanResult & { error?: string; message?: string };

      if (!response.ok) {
        playMissSound(soundEnabled);
        const errorMap: Record<string, string> = isLocalDev
          ? {
              GEMINI_TIMEOUT: t.scanTimeoutError,
              GEMINI_BILLING_DEPLETED: t.scanBillingError,
              GEMINI_QUOTA_EXCEEDED: t.scanQuotaError,
              GEMINI_INVALID_KEY: t.scanAuthError,
              GEMINI_MODEL_NOT_FOUND: t.scanModelError,
            }
          : {
              GEMINI_TIMEOUT: t.scanTimeoutError,
              GEMINI_QUOTA_EXCEEDED: t.scanQuotaError,
            };
        setScanError(
          (payload.error && errorMap[payload.error]) || payload.message || t.scanGenericError,
        );
        return;
      }

      if (payload.found) {
        const isNewDiscovery = !discoveredIdsRef.current.includes(payload.pokemon.id);
        onDiscovered(payload.pokemon.id);
        playFoundSound(soundEnabled);
        const foundName = payload.form
          ? lang === 'de'
            ? payload.form.nameDe
            : payload.form.nameEn
          : getPokemonDisplayName(payload.pokemon, lang);
        window.setTimeout(() => {
          speakPokemonName(foundName, lang, soundEnabled);
        }, 350);
        setResult({ ...payload, isNewDiscovery });
      } else {
        playMissSound(soundEnabled);
        setResult(payload);
      }
    } catch (err) {
      playMissSound(soundEnabled);
      if (err instanceof DOMException && err.name === 'AbortError') {
        setScanError(t.scanTimeoutError);
      } else {
        setScanError(isLocalDev ? t.scanNetworkError : t.scanProdNetworkError);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setScanning(false);
    }
  };

  const handleCaptureScan = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    try {
      const base64 = resizeImageToBase64(video);
      setCapturedPreviewUrl(base64);
      await sendImageToGemini(base64);
    } catch {
      playMissSound(soundEnabled);
      setScanError(t.scanCaptureError);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const base64 = resizeImageToBase64(img);
          setCapturedPreviewUrl(base64);
          void sendImageToGemini(base64);
        } catch {
          playMissSound(soundEnabled);
          setScanError(t.scanFileError);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleDemoScan = () => {
    setScanning(true);
    setScanError(null);
    setResult(null);
    setCapturedPreviewUrl(null);
    playScanSound(soundEnabled);

    const pick = DEMO_PICKS[Math.floor(Math.random() * DEMO_PICKS.length)];
    const pokemon = pokemonList.find((p) => p.id === pick.id) ?? pokemonList[24];

    window.setTimeout(() => {
      if (pokemon) {
        const isNewDiscovery = !discoveredIdsRef.current.includes(pokemon.id);
        onDiscovered(pokemon.id);
        playFoundSound(soundEnabled);
        const foundName = getPokemonDisplayName(pokemon, lang);
        window.setTimeout(() => {
          speakPokemonName(foundName, lang, soundEnabled);
        }, 350);
        setResult({
          found: true,
          pokemon,
          confidence: 'high',
          funFactEn: pick.funFactEn,
          funFactDe: pick.funFactDe,
          isDemo: true,
          isNewDiscovery,
        });
      }
      setScanning(false);
    }, 900);
  };

  return (
    <div className="scanner-view">
      <section className="scanner-header-card">
        <div>
          <h2>{t.scanTitle}</h2>
          <p>{t.scanSubtitle}</p>
        </div>
        {health?.geminiConfigured ? (
          <span className="status-badge ready">
            {t.geminiReadyBadge} ({health.model})
          </span>
        ) : (
          <span className="status-badge demo">{t.demoBadge}</span>
        )}
      </section>

      {health && !health.geminiConfigured && (
        <div className="parent-tip-banner" role="note">
          <strong>{import.meta.env.DEV ? t.geminiSetupTitle : t.geminiUnavailableTitle}</strong>
          <p>{import.meta.env.DEV ? t.geminiSetupBody : t.geminiUnavailableBody}</p>
        </div>
      )}

      <div className="scanner-grid">
        <section className="camera-card">
          <div className={`camera-frame ${scanning ? 'is-scanning' : ''}`}>
            <video
              ref={videoRef}
              playsInline
              muted
              className={`camera-video ${cameraActive ? 'visible' : ''} ${
                facingMode === 'user' ? 'mirrored' : ''
              }`}
            />
            {capturedPreviewUrl && (scanning || result) && (
              <img
                src={capturedPreviewUrl}
                alt={t.capturedPreviewLabel}
                className="camera-freeze-preview"
              />
            )}
            {!cameraActive && !capturedPreviewUrl && (
              <div className="camera-placeholder">
                <svg viewBox="0 0 64 64" width="68" height="68" fill="none" aria-hidden="true">
                  <rect x="8" y="16" width="48" height="34" rx="8" stroke="#64748b" strokeWidth="3.5" />
                  <circle cx="32" cy="33" r="9" stroke="#38bdf8" strokeWidth="3.5" />
                  <path d="M22 16l4-6h12l4 6" stroke="#64748b" strokeWidth="3.5" strokeLinejoin="round" />
                </svg>
                <p>{t.cameraHint}</p>
              </div>
            )}
            <div className="scanner-corners" aria-hidden="true">
              <span className="corner tl" />
              <span className="corner tr" />
              <span className="corner bl" />
              <span className="corner br" />
            </div>
            {scanning && (
              <div className="scan-overlay">
                <div className="scan-laser" />
                <span>{t.scanningLabel}</span>
              </div>
            )}
          </div>

          {cameraError && <p className="inline-error">{cameraError}</p>}
          {scanError && <p className="inline-error">{scanError}</p>}

          <div className="scanner-controls">
            {!cameraActive ? (
              <button
                type="button"
                className="btn-primary icon-btn-inline"
                onClick={() => void startCamera()}
              >
                <CameraTabIcon className="btn-inline-icon" />
                <span>{t.startCamera}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-primary scan-trigger icon-btn-inline"
                  onClick={handleCaptureScan}
                  disabled={scanning}
                >
                  <ShutterIcon className="btn-inline-icon" />
                  <span>{scanning ? t.scanningLabel : t.captureScan}</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary icon-btn-inline"
                  onClick={handleFlipCamera}
                  disabled={scanning}
                  title={t.flipCamera}
                  aria-label={t.flipCamera}
                >
                  <FlipCameraIcon className="btn-inline-icon" />
                  <span>{t.flipCamera}</span>
                </button>
                <button type="button" className="btn-secondary icon-btn-inline" onClick={stopCamera}>
                  <StopIcon className="btn-inline-icon" />
                  <span>{t.stopCamera}</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="btn-secondary icon-btn-inline"
              onClick={() => {
                playClickSound(soundEnabled);
                fileInputRef.current?.click();
              }}
              disabled={scanning}
            >
              <PhotoUploadIcon className="btn-inline-icon" />
              <span>{t.uploadPhoto}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden-input"
              onChange={handleFileChange}
            />

            <button
              type="button"
              className="btn-accent icon-btn-inline"
              onClick={handleDemoScan}
              disabled={scanning}
            >
              <SparkleIcon className="btn-inline-icon" />
              <span>{t.tryDemoScan}</span>
            </button>
          </div>
        </section>

        <section className="scan-result-card">
          {!result && !scanning && (
            <div className="result-empty">
              <MagnifierIcon className="empty-state-svg" />
              <h3>{t.readyTitle}</h3>
              <p>{t.readySubtitle}</p>
            </div>
          )}

          {scanning && (
            <div className="result-empty">
              <div className="pulse-spinner" aria-hidden="true" />
              <h3>{t.scanningLabel}</h3>
            </div>
          )}

          {result && result.found && (() => {
            const matchedForm = result.form ?? null;
            const resName = matchedForm
              ? lang === 'de'
                ? matchedForm.nameDe
                : matchedForm.nameEn
              : getPokemonDisplayName(result.pokemon, lang);
            const resAltName = matchedForm
              ? lang === 'de'
                ? matchedForm.nameEn
                : matchedForm.nameDe
              : lang === 'de'
                ? result.pokemon.nameEn
                : result.pokemon.nameDe;
            const resTypes = matchedForm ? matchedForm.types : result.pokemon.types;
            const resArtworkId = matchedForm ? matchedForm.formId : result.pokemon.id;
            const resShiny = Boolean(result.shiny);

            return (
              <div className="result-found">
                {result.isNewDiscovery && (
                  <div className="new-pokedex-badge" role="status" aria-live="polite">
                    <SparkleIcon className="tiny-sparkle" />
                    <span>{t.newInPokedexBadge}</span>
                  </div>
                )}
                <div className="result-top-row">
                  <span className="found-label">{t.foundTitle}</span>
                  {result.isDemo ? (
                    <span className="status-badge demo">{t.demoBadge}</span>
                  ) : (
                    <span className="status-badge ready">
                      {t.confidenceLabel}: {result.confidence}
                    </span>
                  )}
                </div>

                <PokemonArtwork
                  id={resArtworkId}
                  fallbackId={result.pokemon.id}
                  shiny={resShiny}
                  name={resName}
                  className="result-artwork"
                />

                <div className="modal-pill-row">
                  <span className="dex-pill">{formatDexNumber(result.pokemon.id)}</span>
                  {matchedForm && (
                    <span className="mini-badge form">
                      {getFormTagLabel(matchedForm.tag, lang)}
                    </span>
                  )}
                  {resShiny && (
                    <span className="mini-badge shiny">
                      <SparkleIcon className="tiny-sparkle" /> {t.shinyBadge}
                    </span>
                  )}
                </div>

                <div className="name-speak-row centered">
                  <h3 className="result-name">{resName}</h3>
                  <button
                    type="button"
                    className="speak-btn"
                    onClick={() =>
                      speakPokemonWithFact(
                        resName,
                        lang === 'de' ? result.funFactDe : result.funFactEn,
                        lang,
                        soundEnabled,
                      )
                    }
                    disabled={!soundEnabled}
                    aria-label={`${t.speakName}: ${resName}`}
                  >
                    <SpeakerIcon muted={!soundEnabled} className="inline-icon" />
                    <span>{t.speakName}</span>
                  </button>
                </div>
                {resAltName !== resName && (
                  <p className="result-alt-name">{resAltName}</p>
                )}

                <div className="type-row centered">
                  {resTypes.map((type) => (
                    <TypeChip key={type} type={type} lang={lang} size="md" />
                  ))}
                </div>

                <button
                  type="button"
                  className="fun-fact fun-fact-btn"
                  onClick={() =>
                    speakPokemonWithFact(
                      resName,
                      lang === 'de' ? result.funFactDe : result.funFactEn,
                      lang,
                      soundEnabled,
                    )
                  }
                  disabled={!soundEnabled}
                  title={t.tapToHear}
                  aria-label={`${t.tapToHear}: ${resName}`}
                >
                  <SpeakerIcon muted={!soundEnabled} className="fun-fact-speaker" />
                  <span>{lang === 'de' ? result.funFactDe : result.funFactEn}</span>
                </button>

                <div className="result-actions">
                  <button
                    type="button"
                    className="btn-primary icon-btn-inline"
                    onClick={() =>
                      onFeedPokemon(
                        result.pokemon.id,
                        matchedForm ? matchedForm.formId : null,
                        resShiny,
                      )
                    }
                  >
                    <FeedTabIcon className="btn-inline-icon" />
                    <span>
                      {t.feedThisPokemon} {resName}!
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary icon-btn-inline"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setResult(null);
                      setCapturedPreviewUrl(null);
                    }}
                  >
                    <ResetLevelIcon className="btn-inline-icon" />
                    <span>{t.scanAnother}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {result && !result.found && (
            <div className="result-empty">
              <MagnifierIcon className="empty-state-svg" />
              <h3>{t.missTitle}</h3>
              <p>{lang === 'de' ? result.hintDe : result.hintEn}</p>
              <button
                type="button"
                className="btn-primary icon-btn-inline"
                onClick={() => {
                  playClickSound(soundEnabled);
                  setResult(null);
                  setCapturedPreviewUrl(null);
                }}
              >
                <ResetLevelIcon className="btn-inline-icon" />
                <span>{t.tryAgain}</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
