import { useEffect, useMemo, useState, type CSSProperties } from 'react';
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

  useEffect(() => {
    setStep(0);
  }, [id, baseId, shiny]);

  const src = candidates[Math.min(step, candidates.length - 1)];

  return (
    <img
      src={src}
      alt={name}
      className={className}
      style={style}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      onError={() => {
        if (step < candidates.length - 1) {
          setStep((prev) => prev + 1);
        }
      }}
    />
  );
}
