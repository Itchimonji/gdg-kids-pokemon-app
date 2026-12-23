import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  getOfficialArtworkUrl,
  getShinyArtworkUrl,
  getShinySpriteUrl,
  getSpriteFallbackUrl,
} from '../utils/pokemonAssets';

interface PokemonArtworkProps {
  id: number;
  fallbackId?: number;
  shiny?: boolean;
  name: string;
  className?: string;
  style?: CSSProperties;
  lazy?: boolean;
}

const MAX_REMEMBERED_URLS = 1500;
const loadedImageUrls = new Set<string>();

function rememberLoadedUrl(url: string): void {
  if (loadedImageUrls.has(url)) return;
  loadedImageUrls.add(url);
  if (loadedImageUrls.size > MAX_REMEMBERED_URLS) {
    const oldest = loadedImageUrls.values().next().value;
    if (oldest !== undefined) {
      loadedImageUrls.delete(oldest);
    }
  }
}

export function PokemonArtwork({
  id,
  fallbackId,
  shiny = false,
  name,
  className,
  style,
  lazy = false,
}: PokemonArtworkProps) {
  const baseId = fallbackId ?? id;

  const candidates = useMemo(() => {
    const urls = shiny
      ? [
          getShinyArtworkUrl(id),
          getShinySpriteUrl(id),
          getOfficialArtworkUrl(id),
          getSpriteFallbackUrl(baseId),
        ]
      : [
          getOfficialArtworkUrl(id),
          getSpriteFallbackUrl(id),
          getSpriteFallbackUrl(baseId),
        ];
    return Array.from(new Set(urls));
  }, [id, baseId, shiny]);

  const [step, setStep] = useState(0);
  const src = candidates[step];
  const alreadyCached = Boolean(src && loadedImageUrls.has(src));

  const [shouldLoad, setShouldLoad] = useState(() => !lazy || alreadyCached);
  const [isLoaded, setIsLoaded] = useState(() => alreadyCached);
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    setStep(0);
  }, [id, baseId, shiny]);

  useEffect(() => {
    if (!src) return;
    const cached = loadedImageUrls.has(src);
    setIsLoaded(cached);
    if (!lazy || cached) {
      setShouldLoad(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const node = wrapRef.current;
    if (!node) {
      setShouldLoad(true);
      return;
    }

    setShouldLoad(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '180px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [src, lazy]);

  if (step >= candidates.length) {
    return (
      <svg
        viewBox="0 0 64 64"
        role="img"
        aria-label={name}
        className={`artwork-fallback-svg ${className ?? ''}`}
        style={style}
      >
        <circle cx="32" cy="32" r="28" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="3" />
        <path d="M4 32a28 28 0 0 1 56 0H4Z" fill="#ef4444" fillOpacity="0.4" />
        <line x1="4" y1="32" x2="60" y2="32" stroke="#94a3b8" strokeWidth="4" />
        <circle cx="32" cy="32" r="9" fill="#ffffff" stroke="#94a3b8" strokeWidth="4" />
        <circle cx="32" cy="32" r="4" fill="#cbd5e1" />
      </svg>
    );
  }

  if (lazy) {
    return (
      <span
        ref={wrapRef}
        className={`artwork-progressive-wrap ${className ?? ''}`}
        style={style}
      >
        {!isLoaded && <span className="artwork-skeleton" aria-hidden="true" />}
        {shouldLoad && (
          <img
            src={src}
            alt={name}
            className={`artwork-progressive-img ${isLoaded ? 'is-loaded' : ''}`}
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => {
              rememberLoadedUrl(src);
              setIsLoaded(true);
            }}
            onError={() => {
              setIsLoaded(false);
              setStep((prev) => (prev < candidates.length ? prev + 1 : prev));
            }}
          />
        )}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className={className}
      style={style}
      decoding="async"
      draggable={false}
      onLoad={() => rememberLoadedUrl(src)}
      onError={() => {
        setStep((prev) => (prev < candidates.length ? prev + 1 : prev));
      }}
    />
  );
}
