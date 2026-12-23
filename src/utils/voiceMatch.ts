import type { Lang, PokemonEntry } from '../types';
import { TYPE_COLORS, TYPE_LABELS_DE } from './pokemonAssets';

const FILLER_PREFIXES = [
  'zeig mir',
  'zeige mir',
  'suche nach',
  'such nach',
  'suche',
  'such',
  'finde',
  'nummer',
  'show me',
  'search for',
  'search',
  'find',
  'number',
  'pokemon',
];

export function normalizeSpeechText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripFillerWords(text: string): string {
  let result = normalizeSpeechText(text);
  let changed = true;
  while (changed && result.length > 0) {
    changed = false;
    for (const prefix of FILLER_PREFIXES) {
      if (result.startsWith(`${prefix} `)) {
        result = result.slice(prefix.length + 1).trim();
        changed = true;
      }
    }
  }
  return result;
}

function collapseSpaces(value: string): string {
  return value.replace(/[\s-]+/g, '');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function maxAllowedDistance(len: number): number {
  if (len <= 2) return 0;
  if (len <= 4) return 1;
  if (len <= 8) return 2;
  return 3;
}

interface SearchCandidate {
  norm: string;
  compact: string;
  label: string;
}

function buildCandidates(pokemonList: PokemonEntry[], lang: Lang): SearchCandidate[] {
  const result: SearchCandidate[] = [];
  for (const species of pokemonList) {
    const label = lang === 'de' ? species.nameDe : species.nameEn;
    for (const raw of [species.nameDe, species.nameEn]) {
      const norm = normalizeSpeechText(raw);
      if (norm) {
        result.push({ norm, compact: collapseSpaces(norm), label });
      }
    }
    if (species.forms) {
      for (const form of species.forms) {
        const formLabel = lang === 'de' ? form.nameDe : form.nameEn;
        for (const raw of [form.nameDe, form.nameEn]) {
          const norm = normalizeSpeechText(raw);
          if (norm) {
            result.push({ norm, compact: collapseSpaces(norm), label: formLabel });
          }
        }
      }
    }
  }
  return result;
}

export function resolveSpokenPokemonQuery(
  alternatives: string[],
  pokemonList: PokemonEntry[],
  lang: Lang,
): { query: string; matchedLabel: string | null } {
  const cleanedList = alternatives
    .slice(0, 5)
    .map((raw) => stripFillerWords(raw))
    .filter((v) => v.length > 0);

  if (cleanedList.length === 0) {
    return { query: '', matchedLabel: null };
  }

  const candidates = buildCandidates(pokemonList, lang);
  const typeKeys = Object.keys(TYPE_COLORS);

  // 1. Exact Pokédex number
  for (const spoken of cleanedList) {
    const numMatch = spoken.match(/^(\d{1,4})$/);
    if (numMatch) {
      const num = Number(numMatch[1]);
      if (num >= 1 && num <= pokemonList.length) {
        return { query: String(num), matchedLabel: `#${num}` };
      }
    }
  }

  // 2. Exact normalized or space/hyphen-collapsed match on Pokémon/form names
  for (const spoken of cleanedList) {
    const compactSpoken = collapseSpaces(spoken);
    const exact = candidates.find(
      (c) => c.norm === spoken || (compactSpoken.length >= 3 && c.compact === compactSpoken),
    );
    if (exact) {
      return { query: exact.label, matchedLabel: exact.label };
    }
  }

  // 3. Exact match on EN or DE type names
  for (const spoken of cleanedList) {
    const compactSpoken = collapseSpaces(spoken);
    for (const typeKey of typeKeys) {
      const enNorm = normalizeSpeechText(typeKey);
      const deLabel = TYPE_LABELS_DE[typeKey] ?? typeKey;
      const deNorm = normalizeSpeechText(deLabel);
      if (compactSpoken === enNorm || compactSpoken === deNorm) {
        const localized = lang === 'de' ? deLabel : typeKey.charAt(0).toUpperCase() + typeKey.slice(1);
        return { query: localized, matchedLabel: localized };
      }
    }
  }

  // 4. Prefix match (len >= 4) on species/form names
  for (const spoken of cleanedList) {
    const compactSpoken = collapseSpaces(spoken);
    if (compactSpoken.length < 4) continue;
    const prefixHit = candidates.find((c) => c.compact.startsWith(compactSpoken));
    if (prefixHit) {
      return { query: prefixHit.label, matchedLabel: prefixHit.label };
    }
  }

  // 5. Fuzzy Levenshtein match on space-collapsed names
  let bestLabel: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  let bestSim = 0;

  for (const spoken of cleanedList) {
    const compactSpoken = collapseSpaces(spoken);
    if (compactSpoken.length < 3) continue;
    for (const candidate of candidates) {
      const maxLen = Math.max(compactSpoken.length, candidate.compact.length);
      if (Math.abs(compactSpoken.length - candidate.compact.length) > 3) continue;
      const dist = levenshtein(compactSpoken, candidate.compact);
      const allowed = maxAllowedDistance(maxLen);
      const similarity = maxLen > 0 ? 1 - dist / maxLen : 0;
      if (dist <= allowed && similarity >= 0.72) {
        if (dist < bestDist || (dist === bestDist && similarity > bestSim)) {
          bestDist = dist;
          bestSim = similarity;
          bestLabel = candidate.label;
        }
      }
    }
  }

  if (bestLabel) {
    return { query: bestLabel, matchedLabel: bestLabel };
  }

  // 6. Fallback to cleaned first alternative
  return { query: cleanedList[0], matchedLabel: null };
}
