import type { Lang, PokemonEntry, PokemonFormTag } from '../types';

export function getOfficialArtworkUrl(id: number): string {
  return `/api/assets/sprite/artwork/${id}.png`;
}

export function getShinyArtworkUrl(id: number): string {
  return `/api/assets/sprite/artwork-shiny/${id}.png`;
}

export function getSpriteFallbackUrl(id: number): string {
  return `/api/assets/sprite/sprite/${id}.png`;
}

export function getShinySpriteUrl(id: number): string {
  return `/api/assets/sprite/sprite-shiny/${id}.png`;
}

export function getFormTagLabel(tag: PokemonFormTag, lang: Lang): string {
  switch (tag) {
    case 'alola':
      return 'Alola';
    case 'galar':
      return 'Galar';
    case 'hisui':
      return 'Hisui';
    case 'paldea':
      return 'Paldea';
    case 'mega':
      return 'Mega';
    default:
      return lang === 'de' ? 'Form' : 'Form';
  }
}

export function getAllSearchableTypes(types: string[]): string[] {
  const result: string[] = [];
  for (const type of types) {
    result.push(type.toLowerCase());
    const deLabel = TYPE_LABELS_DE[type];
    if (deLabel) result.push(deLabel.toLowerCase());
  }
  return result;
}

export function formatDexNumber(id: number): string {
  return `#${String(id).padStart(4, '0')}`;
}

export function getPokemonDisplayName(pokemon: PokemonEntry, lang: Lang): string {
  return lang === 'de' ? pokemon.nameDe : pokemon.nameEn;
}

export const TYPE_COLORS: Record<string, string> = {
  normal: '#94a3b8',
  fire: '#f97316',
  water: '#3b82f6',
  electric: '#eab308',
  grass: '#22c55e',
  ice: '#06b6d4',
  fighting: '#dc2626',
  poison: '#a855f7',
  ground: '#ca8a04',
  flying: '#6366f1',
  psychic: '#ec4899',
  bug: '#84cc16',
  rock: '#a8a29e',
  ghost: '#7c3aed',
  dragon: '#4f46e5',
  dark: '#475569',
  steel: '#64748b',
  fairy: '#f472b6',
};

export const TYPE_LABELS_DE: Record<string, string> = {
  normal: 'Normal',
  fire: 'Feuer',
  water: 'Wasser',
  electric: 'Elektro',
  grass: 'Pflanze',
  ice: 'Eis',
  fighting: 'Kampf',
  poison: 'Gift',
  ground: 'Boden',
  flying: 'Flug',
  psychic: 'Psycho',
  bug: 'Käfer',
  rock: 'Gestein',
  ghost: 'Geist',
  dragon: 'Drache',
  dark: 'Unlicht',
  steel: 'Stahl',
  fairy: 'Fee',
};

export function getTypeLabel(type: string, lang: Lang): string {
  if (lang === 'de') return TYPE_LABELS_DE[type] || type;
  return type.charAt(0).toUpperCase() + type.slice(1);
}
