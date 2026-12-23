import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang, PlacedOrnament, PokemonCareState, PokemonEntry, Treat, TreeOrnamentKind } from '../types';

const STORAGE_KEY = 'pokebuddy-v1';
const STARTER_BUDDY_IDS = [25, 1, 4, 7, 133];
const FIRST_EVO_MIN_MS = 60_000;
const FIRST_EVO_JITTER_MS = 35_000;
const MIN_GAP_BETWEEN_EVOS_MS = 90_000;
const EXTRA_JITTER_MS = 60_000;

interface StoredState {
  activePokemonId: number;
  activeFormId: number | null;
  activeShiny: boolean;
  buddyIds: number[];
  discoveredIds: number[];
  evolutionSchedule: Record<number, number>;
  careById: Record<number, PokemonCareState>;
  openedAdventDoors: number[];
  treeOrnaments: PlacedOrnament[];
  treeLightsOn: boolean;
  treePlainResetDone: boolean;
  christmasMusicEnabled: boolean;
  quizBestStreak: number;
  quizTotalCorrect: number;
  lang: Lang;
  soundEnabled: boolean;
}

const DEFAULT_CARE: PokemonCareState = {
  fullness: 45,
  happiness: 60,
  xp: 0,
  level: 1,
  timesFed: 0,
};

const DEFAULT_STATE: StoredState = {
  activePokemonId: 25, // Pikachu
  activeFormId: null,
  activeShiny: false,
  buddyIds: [...STARTER_BUDDY_IDS],
  discoveredIds: [25],
  evolutionSchedule: {},
  careById: {
    25: { ...DEFAULT_CARE },
  },
  openedAdventDoors: [],
  treeOrnaments: [],
  treeLightsOn: true,
  treePlainResetDone: true,
  christmasMusicEnabled: true,
  quizBestStreak: 0,
  quizTotalCorrect: 0,
  lang: 'en',
  soundEnabled: true,
};

const DEFAULT_AUTO_ORNAMENTS: Array<{ kind: TreeOrnamentKind; x: number; y: number }> = [
  { kind: 'star', x: 50, y: 12 },
  { kind: 'garland-gold', x: 50, y: 38 },
  { kind: 'garland-red', x: 50, y: 54 },
  { kind: 'garland-gold', x: 50, y: 70 },
  { kind: 'pokeball', x: 50, y: 28 },
  { kind: 'light', x: 38, y: 34 },
  { kind: 'light', x: 62, y: 34 },
  { kind: 'candycane', x: 44, y: 46 },
  { kind: 'greatball', x: 58, y: 45 },
  { kind: 'snowflake', x: 31, y: 50 },
  { kind: 'bell', x: 68, y: 52 },
  { kind: 'pokeball', x: 33, y: 66 },
  { kind: 'light', x: 63, y: 65 },
  { kind: 'candycane', x: 25, y: 74 },
  { kind: 'snowflake', x: 74, y: 74 },
  { kind: 'gift', x: 36, y: 88 },
  { kind: 'gift', x: 64, y: 88 },
];

function randomJitterMs(maxMs: number): number {
  return Math.floor(Math.random() * maxMs);
}

function parseStoredState(input: unknown): StoredState | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const parsed = input as Partial<StoredState>;
  const hasKnownKey =
    'activePokemonId' in parsed ||
    'buddyIds' in parsed ||
    'discoveredIds' in parsed ||
    'careById' in parsed;
  if (!hasKnownKey) return null;

  const activePokemonId =
    typeof parsed.activePokemonId === 'number' && parsed.activePokemonId >= 1
      ? parsed.activePokemonId
      : 25;
  const activeFormId =
    typeof parsed.activeFormId === 'number' && parsed.activeFormId >= 1
      ? parsed.activeFormId
      : null;
  const activeShiny = Boolean(parsed.activeShiny);
  const discoveredIds = Array.isArray(parsed.discoveredIds)
    ? Array.from(new Set(parsed.discoveredIds.filter((n) => typeof n === 'number')))
    : [25];
  if (!discoveredIds.includes(activePokemonId)) {
    discoveredIds.unshift(activePokemonId);
  }

  const buddyIds = Array.isArray(parsed.buddyIds)
    ? Array.from(new Set(parsed.buddyIds.filter((n) => typeof n === 'number')))
    : Array.from(new Set([...discoveredIds, ...STARTER_BUDDY_IDS]));
  if (!buddyIds.includes(activePokemonId)) {
    buddyIds.unshift(activePokemonId);
  }

  const evolutionSchedule: Record<number, number> = {};
  if (parsed.evolutionSchedule && typeof parsed.evolutionSchedule === 'object') {
    for (const [k, v] of Object.entries(parsed.evolutionSchedule)) {
      const id = Number(k);
      if (Number.isFinite(id) && typeof v === 'number' && Number.isFinite(v)) {
        evolutionSchedule[id] = v;
      }
    }
  }

  const openedAdventDoors = Array.isArray(parsed.openedAdventDoors)
    ? Array.from(
        new Set(
          parsed.openedAdventDoors.filter((n) => typeof n === 'number' && n >= 1 && n <= 24),
        ),
      ).sort((a, b) => a - b)
    : [];

  const treePlainResetDone = parsed.treePlainResetDone === true;
  const treeOrnaments =
    treePlainResetDone && Array.isArray(parsed.treeOrnaments)
      ? parsed.treeOrnaments.filter(
          (o): o is PlacedOrnament =>
            typeof o === 'object' &&
            o !== null &&
            typeof o.id === 'string' &&
            typeof o.kind === 'string' &&
            typeof o.x === 'number' &&
            typeof o.y === 'number',
        )
      : [];

  const treeLightsOn = typeof parsed.treeLightsOn === 'boolean' ? parsed.treeLightsOn : true;
  const christmasMusicEnabled =
    typeof parsed.christmasMusicEnabled === 'boolean' ? parsed.christmasMusicEnabled : true;
  const quizBestStreak =
    typeof parsed.quizBestStreak === 'number' && parsed.quizBestStreak > 0
      ? Math.floor(parsed.quizBestStreak)
      : 0;
  const quizTotalCorrect =
    typeof parsed.quizTotalCorrect === 'number' && parsed.quizTotalCorrect > 0
      ? Math.floor(parsed.quizTotalCorrect)
      : 0;

  return {
    activePokemonId,
    activeFormId,
    activeShiny,
    buddyIds,
    discoveredIds,
    evolutionSchedule,
    careById: parsed.careById && typeof parsed.careById === 'object' ? parsed.careById : {},
    openedAdventDoors,
    treeOrnaments,
    treeLightsOn,
    treePlainResetDone: true,
    christmasMusicEnabled,
    quizBestStreak,
    quizTotalCorrect,
    lang: parsed.lang === 'de' ? 'de' : 'en',
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
  };
}

function loadInitialState(): StoredState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return parseStoredState(JSON.parse(raw)) ?? DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

export function usePokemonStore() {
  const [state, setState] = useState<StoredState>(loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const getCare = useCallback(
    (id: number): PokemonCareState => state.careById[id] ?? { ...DEFAULT_CARE },
    [state.careById],
  );

  const selectPokemon = useCallback((id: number, formId: number | null = null, shiny = false) => {
    setState((prev) => {
      const nextDiscovered = prev.discoveredIds.includes(id)
        ? prev.discoveredIds
        : [id, ...prev.discoveredIds];
      const nextBuddies = prev.buddyIds.includes(id) ? prev.buddyIds : [id, ...prev.buddyIds];
      return {
        ...prev,
        activePokemonId: id,
        activeFormId: formId,
        activeShiny: shiny,
        buddyIds: nextBuddies,
        discoveredIds: nextDiscovered,
      };
    });
  }, []);

  const removeBuddy = useCallback((id: number) => {
    setState((prev) => {
      if (prev.buddyIds.length <= 1 || !prev.buddyIds.includes(id)) return prev;
      const nextBuddies = prev.buddyIds.filter((b) => b !== id);
      const nextSchedule = { ...prev.evolutionSchedule };
      delete nextSchedule[id];
      const removingActive = prev.activePokemonId === id;
      return {
        ...prev,
        activePokemonId: removingActive ? nextBuddies[0] : prev.activePokemonId,
        activeFormId: removingActive ? null : prev.activeFormId,
        activeShiny: removingActive ? false : prev.activeShiny,
        buddyIds: nextBuddies,
        evolutionSchedule: nextSchedule,
      };
    });
  }, []);

  const restoreBuddy = useCallback((id: number, index?: number) => {
    setState((prev) => {
      if (prev.buddyIds.includes(id)) return prev;
      const nextBuddies = [...prev.buddyIds];
      const insertAt = Math.max(0, Math.min(index ?? 0, nextBuddies.length));
      nextBuddies.splice(insertAt, 0, id);
      return {
        ...prev,
        buddyIds: nextBuddies,
      };
    });
  }, []);

  const setActiveForm = useCallback((formId: number | null) => {
    setState((prev) => ({
      ...prev,
      activeFormId: formId,
    }));
  }, []);

  const toggleActiveShiny = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeShiny: !prev.activeShiny,
    }));
  }, []);

  const markDiscovered = useCallback((id: number) => {
    setState((prev) => {
      if (prev.discoveredIds.includes(id)) return prev;
      return {
        ...prev,
        discoveredIds: [id, ...prev.discoveredIds],
      };
    });
  }, []);

  const ensureEvolutionSchedules = useCallback((catalog: PokemonEntry[]) => {
    setState((prev) => {
      const now = Date.now();
      const evolvableIds = prev.buddyIds.filter((id) => {
        const entry = catalog.find((p) => p.id === id);
        return Boolean(entry?.evolvesTo && entry.evolvesTo.length > 0);
      });

      const scheduled = evolvableIds
        .filter((id) => typeof prev.evolutionSchedule[id] === 'number' && prev.evolutionSchedule[id] > now + 5_000)
        .sort((a, b) => prev.evolutionSchedule[a] - prev.evolutionSchedule[b]);

      const unscheduled = evolvableIds.filter((id) => !scheduled.includes(id));
      const ordered = [...scheduled, ...unscheduled];

      const nextSchedule: Record<number, number> = {};
      let prevSlot: number | null = null;

      for (const id of ordered) {
        const existing = prev.evolutionSchedule[id];
        if (prevSlot === null) {
          if (typeof existing === 'number' && existing > now + 15_000) {
            nextSchedule[id] = existing;
          } else {
            nextSchedule[id] = now + FIRST_EVO_MIN_MS + randomJitterMs(FIRST_EVO_JITTER_MS);
          }
        } else {
          const minAllowed = prevSlot + MIN_GAP_BETWEEN_EVOS_MS;
          if (typeof existing === 'number' && existing >= minAllowed) {
            nextSchedule[id] = existing;
          } else {
            nextSchedule[id] = minAllowed + randomJitterMs(EXTRA_JITTER_MS);
          }
        }
        prevSlot = nextSchedule[id];
      }

      const prevKeys = Object.keys(prev.evolutionSchedule);
      const nextKeys = Object.keys(nextSchedule);
      const unchanged =
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev.evolutionSchedule[Number(key)] === nextSchedule[Number(key)]);

      if (unchanged) return prev;
      return {
        ...prev,
        evolutionSchedule: nextSchedule,
      };
    });
  }, []);

  const evolveBuddy = useCallback((fromId: number, toId: number) => {
    setState((prev) => {
      if (!prev.buddyIds.includes(fromId)) return prev;

      const replaced = prev.buddyIds.map((id) => (id === fromId ? toId : id));
      const nextBuddies = Array.from(new Set(replaced));
      const nextDiscovered = prev.discoveredIds.includes(toId)
        ? prev.discoveredIds
        : [toId, ...prev.discoveredIds];

      const fromCare = prev.careById[fromId];
      const existingToCare = prev.careById[toId];
      const nextCareById = { ...prev.careById };

      if (fromCare) {
        nextCareById[toId] = existingToCare
          ? {
              fullness: Math.max(fromCare.fullness, existingToCare.fullness),
              happiness: Math.max(fromCare.happiness, existingToCare.happiness),
              xp: existingToCare.level >= fromCare.level ? existingToCare.xp : fromCare.xp,
              level: Math.max(fromCare.level, existingToCare.level),
              timesFed: Math.max(fromCare.timesFed, existingToCare.timesFed),
            }
          : { ...fromCare };
      }

      const nextSchedule = { ...prev.evolutionSchedule };
      delete nextSchedule[fromId];

      const evolvingActive = prev.activePokemonId === fromId;

      return {
        ...prev,
        activePokemonId: evolvingActive ? toId : prev.activePokemonId,
        activeFormId: evolvingActive ? null : prev.activeFormId,
        buddyIds: nextBuddies,
        discoveredIds: nextDiscovered,
        careById: nextCareById,
        evolutionSchedule: nextSchedule,
      };
    });
  }, []);

  const feedPokemon = useCallback((id: number, treat: Treat): { leveledUp: boolean } => {
    const snapshot = stateRef.current.careById[id] ?? DEFAULT_CARE;
    const leveledUp = Math.floor((snapshot.xp + treat.xpDelta) / 100) > 0;

    setState((prev) => {
      const current = prev.careById[id] ?? { ...DEFAULT_CARE };
      const totalXp = current.xp + treat.xpDelta;
      const levelsGained = Math.floor(totalXp / 100);

      const updated: PokemonCareState = {
        fullness: Math.min(100, current.fullness + treat.fullnessDelta),
        happiness: Math.min(100, current.happiness + treat.happinessDelta),
        xp: totalXp % 100,
        level: current.level + levelsGained,
        timesFed: current.timesFed + 1,
      };

      const nextDiscovered = prev.discoveredIds.includes(id)
        ? prev.discoveredIds
        : [id, ...prev.discoveredIds];
      const nextBuddies = prev.buddyIds.includes(id) ? prev.buddyIds : [id, ...prev.buddyIds];

      return {
        ...prev,
        activePokemonId: id,
        buddyIds: nextBuddies,
        discoveredIds: nextDiscovered,
        careById: {
          ...prev.careById,
          [id]: updated,
        },
      };
    });
    return { leveledUp };
  }, []);

  const petPokemon = useCallback((id: number): { leveledUp: boolean } => {
    const snapshot = stateRef.current.careById[id] ?? DEFAULT_CARE;
    const leveledUp = Math.floor((snapshot.xp + 20) / 100) > 0;

    setState((prev) => {
      const current = prev.careById[id] ?? { ...DEFAULT_CARE };
      const totalXp = current.xp + 20;
      const levelsGained = Math.floor(totalXp / 100);

      const updated: PokemonCareState = {
        ...current,
        happiness: Math.min(100, current.happiness + 8),
        xp: totalXp % 100,
        level: current.level + levelsGained,
      };

      return {
        ...prev,
        careById: {
          ...prev.careById,
          [id]: updated,
        },
      };
    });
    return { leveledUp };
  }, []);

  const resetHungry = useCallback((id: number) => {
    setState((prev) => {
      const current = prev.careById[id] ?? { ...DEFAULT_CARE };
      const updated: PokemonCareState = {
        ...current,
        fullness: Math.max(15, current.fullness - 45),
        happiness: Math.min(100, current.happiness + 18),
      };
      return {
        ...prev,
        careById: {
          ...prev.careById,
          [id]: updated,
        },
      };
    });
  }, []);

  const levelDownPokemon = useCallback((id: number): boolean => {
    const snapshot = stateRef.current.careById[id] ?? DEFAULT_CARE;
    const changed = snapshot.level > 1;
    if (!changed) return false;

    setState((prev) => {
      const current = prev.careById[id] ?? { ...DEFAULT_CARE };
      if (current.level <= 1) return prev;
      const updated: PokemonCareState = {
        ...current,
        level: Math.max(1, current.level - 1),
        xp: 0,
      };
      return {
        ...prev,
        careById: {
          ...prev.careById,
          [id]: updated,
        },
      };
    });
    return true;
  }, []);

  const resetLevelPokemon = useCallback((id: number) => {
    setState((prev) => {
      const current = prev.careById[id] ?? { ...DEFAULT_CARE };
      if (current.level <= 1 && current.xp === 0) return prev;
      const updated: PokemonCareState = {
        ...current,
        level: 1,
        xp: 0,
      };
      return {
        ...prev,
        careById: {
          ...prev.careById,
          [id]: updated,
        },
      };
    });
  }, []);

  const openAdventDoor = useCallback((door: number): boolean => {
    if (door < 1 || door > 24) return false;
    const alreadyOpen = stateRef.current.openedAdventDoors.includes(door);
    if (alreadyOpen) return false;

    setState((prev) => {
      if (prev.openedAdventDoors.includes(door)) return prev;
      return {
        ...prev,
        openedAdventDoors: [...prev.openedAdventDoors, door].sort((a, b) => a - b),
      };
    });
    return true;
  }, []);

  const addTreeOrnament = useCallback((ornament: Omit<PlacedOrnament, 'id'>) => {
    const id = `orn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setState((prev) => ({
      ...prev,
      treeOrnaments: [...prev.treeOrnaments, { ...ornament, id }],
    }));
  }, []);

  const moveTreeOrnament = useCallback((id: string, x: number, y: number) => {
    setState((prev) => ({
      ...prev,
      treeOrnaments: prev.treeOrnaments.map((o) => (o.id === id ? { ...o, x, y } : o)),
    }));
  }, []);

  const removeTreeOrnament = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      treeOrnaments: prev.treeOrnaments.filter((o) => o.id !== id),
    }));
  }, []);

  const clearTreeOrnaments = useCallback(() => {
    setState((prev) => ({
      ...prev,
      treeOrnaments: [],
    }));
  }, []);

  const autoDecorateTree = useCallback(() => {
    const stamped = Date.now();
    const generated: PlacedOrnament[] = DEFAULT_AUTO_ORNAMENTS.map((item, idx) => ({
      id: `auto-${stamped}-${idx}`,
      kind: item.kind,
      x: item.x,
      y: item.y,
    }));
    setState((prev) => ({
      ...prev,
      treeOrnaments: generated,
      treeLightsOn: true,
    }));
  }, []);

  const toggleTreeLights = useCallback(() => {
    setState((prev) => ({
      ...prev,
      treeLightsOn: !prev.treeLightsOn,
    }));
  }, []);

  const toggleChristmasMusic = useCallback(() => {
    setState((prev) => ({
      ...prev,
      christmasMusicEnabled: !prev.christmasMusicEnabled,
    }));
  }, []);

  const recordQuizWin = useCallback((streak: number) => {
    setState((prev) => ({
      ...prev,
      quizTotalCorrect: prev.quizTotalCorrect + 1,
      quizBestStreak: Math.max(prev.quizBestStreak, streak),
    }));
  }, []);

  const grantQuizReward = useCallback(
    (id: number, xpBonus = 100): { leveledUp: boolean; newLevel: number } => {
      const snapshot = stateRef.current.careById[id] ?? DEFAULT_CARE;
      const totalXp = snapshot.xp + xpBonus;
      const levelsGained = Math.floor(totalXp / 100);
      const newLevel = snapshot.level + levelsGained;

      setState((prev) => {
        const current = prev.careById[id] ?? { ...DEFAULT_CARE };
        const nextTotalXp = current.xp + xpBonus;
        const nextLevelsGained = Math.floor(nextTotalXp / 100);
        return {
          ...prev,
          careById: {
            ...prev.careById,
            [id]: {
              ...current,
              happiness: Math.min(100, current.happiness + 15),
              xp: nextTotalXp % 100,
              level: current.level + nextLevelsGained,
            },
          },
        };
      });

      return { leveledUp: levelsGained > 0, newLevel };
    },
    [],
  );

  const exportProgressJson = useCallback((): string => {
    return JSON.stringify(
      {
        app: 'PokéBuddy',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: stateRef.current,
      },
      null,
      2,
    );
  }, []);

  const importProgressJson = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const candidate =
        parsed && typeof parsed === 'object' && 'data' in parsed
          ? (parsed as { data: unknown }).data
          : parsed;
      const normalized = parseStoredState(candidate);
      if (!normalized) return false;
      setState(normalized);
      return true;
    } catch {
      return false;
    }
  }, []);

  const setLang = useCallback((lang: Lang) => {
    setState((prev) => ({ ...prev, lang }));
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const totalFeeds = useMemo(
    () => Object.values(state.careById).reduce((sum, entry) => sum + (entry.timesFed || 0), 0),
    [state.careById],
  );

  return {
    activePokemonId: state.activePokemonId,
    activeFormId: state.activeFormId,
    activeShiny: state.activeShiny,
    buddyIds: state.buddyIds,
    discoveredIds: state.discoveredIds,
    evolutionSchedule: state.evolutionSchedule,
    careById: state.careById,
    openedAdventDoors: state.openedAdventDoors,
    treeOrnaments: state.treeOrnaments,
    treeLightsOn: state.treeLightsOn,
    christmasMusicEnabled: state.christmasMusicEnabled,
    quizBestStreak: state.quizBestStreak,
    quizTotalCorrect: state.quizTotalCorrect,
    lang: state.lang,
    soundEnabled: state.soundEnabled,
    totalFeeds,
    getCare,
    selectPokemon,
    removeBuddy,
    restoreBuddy,
    setActiveForm,
    toggleActiveShiny,
    markDiscovered,
    ensureEvolutionSchedules,
    evolveBuddy,
    feedPokemon,
    petPokemon,
    resetHungry,
    levelDownPokemon,
    resetLevelPokemon,
    openAdventDoor,
    addTreeOrnament,
    moveTreeOrnament,
    removeTreeOrnament,
    clearTreeOrnaments,
    autoDecorateTree,
    toggleTreeLights,
    toggleChristmasMusic,
    recordQuizWin,
    grantQuizReward,
    exportProgressJson,
    importProgressJson,
    setLang,
    toggleSound,
  };
}
