import type { Lang } from '../types';
import { TYPE_COLORS, getTypeLabel } from '../utils/pokemonAssets';

interface PokemonTypeIconProps {
  type: string;
  className?: string;
}

export function PokemonTypeIcon({ type, className = 'type-chip-icon' }: PokemonTypeIconProps) {
  switch (type.toLowerCase()) {
    case 'grass':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M19.5 4.5C12.2 4.3 6.2 7.4 4.8 14.3c-.3 1.4-.3 2.8-.1 4.1 1.3.2 2.7.2 4.1-.1 6.9-1.4 10-7.4 10.7-13.8Z" />
          <path d="M4.5 19.5 14 10" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'poison':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="9" cy="14" r="5" />
          <circle cx="16.5" cy="10" r="3.5" />
          <circle cx="13.5" cy="5.5" r="2" />
          <circle cx="7.5" cy="12.5" r="1.3" fill="rgba(255,255,255,0.7)" />
        </svg>
      );
    case 'fire':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12.5 2.5c.6 3.2-.8 5.3-2.1 7-.9-1-1.3-2.3-1.2-3.4C6.5 8 5 10.7 5 13.7 5 17.8 8.1 21 12 21s7-3.2 7-7.3c0-4.4-2.8-8.1-6.5-11.2Zm-.5 15.8c-1.8 0-3.2-1.4-3.2-3.2 0-1.2.6-2.4 1.6-3.3.3 1 .8 1.7 1.5 2.2.8-1 1.4-2.1 1.6-3.3 1.1 1.1 1.7 2.6 1.7 4.4 0 1.8-1.4 3.2-3.2 3.2Z" />
        </svg>
      );
    case 'water':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2.8S5.5 10.2 5.5 14.8a6.5 6.5 0 1 0 13 0C18.5 10.2 12 2.8 12 2.8Z" />
          <path d="M9.5 15a2.6 2.6 0 0 0 2.5 2.5" stroke="rgba(255,255,255,0.75)" strokeWidth="1.9" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'electric':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M13.8 2 5 13.2h5.7L9.8 22 19 10.5h-5.8L13.8 2Z" />
        </svg>
      );
    case 'ice':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'fighting':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M7.5 6A2 2 0 0 1 9.5 8v2h.7V7a2 2 0 0 1 4 0v3h.7V8a2 2 0 0 1 4 0v6.2c0 3.7-2.8 6.8-6.9 6.8S5 18 5 14.3v-4.8a2 2 0 0 1 2.5-1.9V8a2 2 0 0 1 0-2Z" />
          <rect x="7" y="13.2" width="10" height="2" rx="1" fill="rgba(255,255,255,0.45)" />
        </svg>
      );
    case 'ground':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M2 19 8.2 7.5 12 14l3-4.5L22 19H2Z" />
        </svg>
      );
    case 'flying':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M21 5.5c-4.8-.3-9.2 1.8-12 5.4-1.7 2.2-2.7 4.8-3 7.6 3-.3 5.7-1.4 8-3.2-1.4-.2-2.7-.6-3.9-1.2 2.9-.2 5.6-1.4 7.7-3.4-1.4-.1-2.6-.4-3.7-.9 2.7-.5 5.1-2 6.9-4.3Z" />
        </svg>
      );
    case 'psychic':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 5C6.8 5 2.8 9.2 2 12c.8 2.8 4.8 7 10 7s9.2-4.2 10-7c-.8-2.8-4.8-7-10-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case 'bug':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <ellipse cx="12" cy="13.5" rx="5.5" ry="6.5" />
          <circle cx="12" cy="6.2" r="2.8" />
          <path d="M7 10 4 8M17 10l3-2M6.5 14H3M17.5 14H21M7.5 18 4.5 20M16.5 18l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M12 9.5V20" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" />
        </svg>
      );
    case 'rock':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M7.5 4.5 16 4l4.5 6.8L18 19l-7.8 1.5L4 16l-.5-6.5 4-5Z" />
          <path d="M7.5 4.5 11.5 12l9-1.2" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" fill="none" />
        </svg>
      );
    case 'ghost':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 3a7 7 0 0 0-7 7v9.5l2.8-2 2.2 2 2-2 2 2 2.2-2 2.8 2V10a7 7 0 0 0-7-7Z" />
          <circle cx="9.6" cy="10.5" r="1.4" fill="rgba(15,23,42,0.75)" />
          <circle cx="14.4" cy="10.5" r="1.4" fill="rgba(15,23,42,0.75)" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M19 4.5 13 6l-2-2.5L9.5 7 5 9l3.5 2L7 15.5l4-1.5 2 5 2-4.8 4 1.3-2.3-4.3L19 4.5Z" />
        </svg>
      );
    case 'dark':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M16.5 3.5a8.5 8.5 0 1 0 4 13.7A7 7 0 0 1 11 7.7a7 7 0 0 1 5.5-4.2Z" />
        </svg>
      );
    case 'steel':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8Zm0 5.6a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z" />
        </svg>
      );
    case 'fairy':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2.2 14.7 9.3 21.8 12l-7.1 2.7L12 21.8l-2.7-7.1L2.2 12l7.1-2.7L12 2.2Z" />
          <circle cx="12" cy="12" r="2" fill="rgba(255,255,255,0.65)" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

interface TypeChipProps {
  type: string;
  lang: Lang;
  size?: 'sm' | 'md';
  iconOnly?: boolean;
}

export function TypeChip({ type, lang, size = 'md', iconOnly = false }: TypeChipProps) {
  const label = getTypeLabel(type, lang);
  return (
    <span
      className={`type-chip size-${size} ${iconOnly ? 'icon-only' : ''}`}
      style={{ backgroundColor: TYPE_COLORS[type] || '#64748b' }}
      title={iconOnly ? label : undefined}
      aria-label={iconOnly ? label : undefined}
      tabIndex={iconOnly ? 0 : undefined}
    >
      <PokemonTypeIcon type={type} className="type-chip-icon" />
      <span className="type-chip-label">{label}</span>
    </span>
  );
}
