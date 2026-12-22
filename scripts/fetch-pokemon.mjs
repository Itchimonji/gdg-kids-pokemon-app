import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../src/data/pokemon.json');
const TOTAL = 1025;

function getGenerationFromId(id) {
  if (id <= 151) return 1;
  if (id <= 251) return 2;
  if (id <= 386) return 3;
  if (id <= 493) return 4;
  if (id <= 649) return 5;
  if (id <= 721) return 6;
  if (id <= 809) return 7;
  if (id <= 905) return 8;
  return 9;
}

function formatSlugName(slug) {
  const specialNames = {
    'nidoran-f': 'Nidoran♀',
    'nidoran-m': 'Nidoran♂',
    'farfetchd': "Farfetch'd",
    'mr-mime': 'Mr. Mime',
    'ho-oh': 'Ho-Oh',
    'mime-jr': 'Mime Jr.',
    'porygon-z': 'Porygon-Z',
    'type-null': 'Type: Null',
    'jangmo-o': 'Jangmo-o',
    'hakamo-o': 'Hakamo-o',
    'kommo-o': 'Kommo-o',
    'tapu-koko': 'Tapu Koko',
    'tapu-lele': 'Tapu Lele',
    'tapu-bulu': 'Tapu Bulu',
    'tapu-fini': 'Tapu Fini',
    'sirfetchd': "Sirfetch'd",
    'mr-rime': 'Mr. Rime',
    'great-tusk': 'Great Tusk',
    'scream-tail': 'Scream Tail',
    'brute-bonnet': 'Brute Bonnet',
    'flutter-mane': 'Flutter Mane',
    'slither-wing': 'Slither Wing',
    'sandy-shocks': 'Sandy Shocks',
    'iron-treads': 'Iron Treads',
    'iron-bundle': 'Iron Bundle',
    'iron-hands': 'Iron Hands',
    'iron-jugulis': 'Iron Jugulis',
    'iron-moth': 'Iron Moth',
    'iron-thorns': 'Iron Thorns',
    'wo-chien': 'Wo-Chien',
    'chien-pao': 'Chien-Pao',
    'ting-lu': 'Ting-Lu',
    'chi-yu': 'Chi-Yu',
    'roaring-moon': 'Roaring Moon',
    'iron-valiant': 'Iron Valiant',
    'walking-wake': 'Walking Wake',
    'iron-leaves': 'Iron Leaves',
    'gouging-fire': 'Gouging Fire',
    'raging-bolt': 'Raging Bolt',
    'iron-boulder': 'Iron Boulder',
    'iron-crown': 'Iron Crown',
    'flabebe': 'Flabébé',
  };

  if (specialNames[slug]) return specialNames[slug];
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const EXCLUDED_FORM_SUBSTRINGS = [
  '-totem',
  '-starter',
  '-cap',
  '-cosplay',
  '-gmax',
  '-busted',
  '-hangry',
  '-gulping',
  '-gorging',
  '-eternamax',
];

function sameTypes(a, b) {
  const sa = [...a].sort().join(',');
  const sb = [...b].sort().join(',');
  return sa === sb;
}

function detectFormTag(slug) {
  if (slug.includes('-alola')) return 'alola';
  if (slug.includes('-galar')) return 'galar';
  if (slug.includes('-hisui')) return 'hisui';
  if (slug.includes('-paldea')) return 'paldea';
  if (slug.includes('-mega')) return 'mega';
  return 'form';
}

function buildFallbackFormNames(baseEn, baseDe, slug, tag) {
  if (tag === 'alola') {
    return { nameEn: `Alolan ${baseEn}`, nameDe: `Alola-${baseDe}` };
  }
  if (tag === 'galar') {
    return { nameEn: `Galarian ${baseEn}`, nameDe: `Galar-${baseDe}` };
  }
  if (tag === 'hisui') {
    return { nameEn: `Hisuian ${baseEn}`, nameDe: `Hisui-${baseDe}` };
  }
  if (tag === 'paldea') {
    const extra = slug.split('-paldea-')[1];
    if (extra) {
      const label = formatSlugName(extra);
      return { nameEn: `Paldean ${baseEn} (${label})`, nameDe: `Paldea-${baseDe} (${label})` };
    }
    return { nameEn: `Paldean ${baseEn}`, nameDe: `Paldea-${baseDe}` };
  }
  if (tag === 'mega') {
    if (slug.endsWith('-mega-x')) {
      return { nameEn: `Mega ${baseEn} X`, nameDe: `Mega-${baseDe} X` };
    }
    if (slug.endsWith('-mega-y')) {
      return { nameEn: `Mega ${baseEn} Y`, nameDe: `Mega-${baseDe} Y` };
    }
    return { nameEn: `Mega ${baseEn}`, nameDe: `Mega-${baseDe}` };
  }
  const formatted = formatSlugName(slug);
  return { nameEn: formatted, nameDe: formatted };
}

async function fetchViaGraphQL() {
  const query = `
    query AllPokemon {
      pokemonspecies(
        where: { id: { _lte: ${TOTAL} } }
        order_by: { id: asc }
      ) {
        id
        generation_id
        evolves_from_species_id
        name
        pokemonspeciesnames(where: { language_id: { _in: [6, 9] } }) {
          language_id
          name
        }
        pokemons {
          id
          name
          is_default
          pokemontypes(order_by: { slot: asc }) {
            type {
              name
            }
          }
          pokemonforms {
            pokemonformnames(where: { language_id: { _in: [6, 9] } }) {
              language_id
              name
              pokemon_name
            }
          }
        }
      }
    }
  `;

  const response = await fetch('https://graphql.pokeapi.co/v1beta2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (payload.errors || !payload.data?.pokemonspecies) {
    throw new Error(`GraphQL payload error: ${JSON.stringify(payload.errors ?? 'missing data')}`);
  }

  const speciesList = payload.data.pokemonspecies;
  const evolvesToMap = new Map();
  for (const species of speciesList) {
    const parentId = species.evolves_from_species_id;
    if (typeof parentId === 'number' && parentId >= 1 && parentId <= TOTAL) {
      const existing = evolvesToMap.get(parentId) ?? [];
      existing.push(species.id);
      evolvesToMap.set(parentId, existing);
    }
  }

  return speciesList.map((species) => {
    const names = species.pokemonspeciesnames ?? [];
    const nameEn =
      names.find((n) => n.language_id === 9)?.name || formatSlugName(species.name);
    const nameDe =
      names.find((n) => n.language_id === 6)?.name || nameEn;
    const allMons = species.pokemons ?? [];
    const defaultMon = allMons.find((p) => p.is_default) ?? allMons[0];
    const baseTypes = (defaultMon?.pokemontypes ?? [])
      .map((entry) => entry.type?.name)
      .filter(Boolean);

    const forms = [];
    for (const mon of allMons) {
      if (mon.is_default) continue;
      const slug = mon.name || '';
      if (EXCLUDED_FORM_SUBSTRINGS.some((token) => slug.includes(token))) continue;

      const formTypes = (mon.pokemontypes ?? [])
        .map((entry) => entry.type?.name)
        .filter(Boolean);

      const tag = detectFormTag(slug);
      const isRegionalOrMega = tag !== 'form';
      const hasDifferentTypes = !sameTypes(baseTypes, formTypes);

      if (!isRegionalOrMega && !hasDifferentTypes) continue;

      const formNames = mon.pokemonforms?.[0]?.pokemonformnames ?? [];
      const enEntry = formNames.find((n) => n.language_id === 9);
      const deEntry = formNames.find((n) => n.language_id === 6);
      const fallback = buildFallbackFormNames(nameEn, nameDe, slug, tag);

      const formNameEn =
        (enEntry?.pokemon_name && enEntry.pokemon_name.trim()) ||
        fallback.nameEn;
      const formNameDe =
        (deEntry?.pokemon_name && deEntry.pokemon_name.trim()) ||
        fallback.nameDe;

      forms.push({
        formId: mon.id,
        slug,
        nameEn: formNameEn,
        nameDe: formNameDe,
        tag,
        types: formTypes,
      });
    }

    const entry = {
      id: species.id,
      nameEn,
      nameDe,
      types: baseTypes,
      generation: species.generation_id || getGenerationFromId(species.id),
    };

    if (forms.length > 0) {
      entry.forms = forms;
    }

    const evolutions = evolvesToMap.get(species.id);
    if (evolutions && evolutions.length > 0) {
      entry.evolvesTo = [...evolutions].sort((a, b) => a - b);
    }

    return entry;
  });
}

async function fetchViaRestFallback() {
  const response = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${TOTAL}&offset=0`);
  if (!response.ok) {
    throw new Error(`REST HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (!Array.isArray(payload.results)) {
    throw new Error('REST payload missing results array');
  }

  return payload.results.slice(0, TOTAL).map((item, idx) => {
    const id = idx + 1;
    const nameEn = formatSlugName(item.name);
    return {
      id,
      nameEn,
      nameDe: nameEn,
      types: [],
      generation: getGenerationFromId(id),
    };
  });
}

async function main() {
  let list;
  let source;

  try {
    console.log('Fetching all 1,025 Pokémon via PokeAPI GraphQL...');
    list = await fetchViaGraphQL();
    source = 'PokeAPI GraphQL (EN + DE + types)';
  } catch (err) {
    console.warn(`GraphQL fetch failed (${err.message}). Falling back to REST list...`);
    list = await fetchViaRestFallback();
    source = 'PokeAPI REST fallback (EN only)';
  }

  if (list.length !== TOTAL) {
    throw new Error(`Expected ${TOTAL} Pokémon, received ${list.length}`);
  }

  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(list, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${list.length} Pokémon to ${OUT_FILE} using ${source}.`);
}

main().catch((err) => {
  console.error('Failed to fetch Pokémon data:', err);
  process.exit(1);
});
