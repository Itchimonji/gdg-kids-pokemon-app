export type Lang = 'en' | 'de';
export type Tab = 'feed' | 'scan' | 'pokedex' | 'play';
export type PlayActivity =
  | 'hub'
  | 'quiz'
  | 'seasonal'
  | 'memory'
  | 'badges'
  | 'battle'
  | 'story'
  | 'draw'
  | 'gifts';
export type QuizMode = 'silhouette' | 'type';

export type TreeOrnamentKind =
  | 'pokeball'
  | 'greatball'
  | 'star'
  | 'candycane'
  | 'snowflake'
  | 'gift'
  | 'bell'
  | 'light'
  | 'garland-gold'
  | 'garland-red';

export interface PlacedOrnament {
  id: string;
  kind: TreeOrnamentKind;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
}

export type PokemonFormTag = 'alola' | 'galar' | 'hisui' | 'paldea' | 'mega' | 'form';

export interface PokemonFormEntry {
  formId: number;
  slug: string;
  nameEn: string;
  nameDe: string;
  tag: PokemonFormTag;
  types: string[];
}

export interface PokemonEntry {
  id: number;
  nameEn: string;
  nameDe: string;
  types: string[];
  generation: number;
  forms?: PokemonFormEntry[];
  evolvesTo?: number[];
}

export interface EvolutionEvent {
  fromId: number;
  toId: number;
  at: number;
}

export interface Treat {
  id: string;
  nameEn: string;
  nameDe: string;
  fullnessDelta: number;
  happinessDelta: number;
  xpDelta: number;
  color: string;
  bgColor: string;
  reactionEn: string;
  reactionDe: string;
  adventDoor?: number;
  iconKind?: string;
}

export interface PokemonCareState {
  fullness: number; // 0..100
  happiness: number; // 0..100
  xp: number; // 0..99 within level
  level: number; // starts at 1
  timesFed: number;
}

export interface ScanSuccessResult {
  found: true;
  pokemon: PokemonEntry;
  form?: PokemonFormEntry | null;
  formId?: number | null;
  shiny?: boolean;
  confidence: string;
  funFactEn: string;
  funFactDe: string;
  isDemo: boolean;
  isNewDiscovery?: boolean;
}

export interface ScanMissResult {
  found: false;
  hintEn: string;
  hintDe: string;
}

export type ScanResult = ScanSuccessResult | ScanMissResult;

export interface HealthResponse {
  ok: boolean;
  geminiConfigured: boolean;
  authMode?: 'vertexai' | 'api-key' | 'none';
  model: string;
  redis?: {
    enabled: boolean;
    mode: string;
    connected: boolean;
    latencyMs?: number;
  };
}

export type SeasonalFlagValue = 'auto' | 'advent' | 'tree' | 'labyrinth';

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  avatarPokemonId: number;
  score: number;
}

export interface LeaderboardResponse {
  enabled: boolean;
  level: number;
  quizStreak: LeaderboardEntry[];
  labyrinthLevel: LeaderboardEntry[];
  labyrinthSteps: LeaderboardEntry[];
  memoryFlips: LeaderboardEntry[];
}

export interface StoryChoice {
  icon: string;
  labelEn: string;
  labelDe: string;
}

export interface StoryChapterResponse {
  titleEn: string;
  titleDe: string;
  textEn: string;
  textDe: string;
  choices: StoryChoice[];
  isEnding: boolean;
  isFallback?: boolean;
}

export interface DrawingJudgeResponse {
  guessedNameEn: string;
  guessedNameDe: string;
  pokemonId: number | null;
  praiseEn: string;
  praiseDe: string;
  stars: number;
  isFallback?: boolean;
}

export interface GiftItem {
  id: string;
  fromName: string;
  kind: 'pokemon' | 'treat';
  pokemonId?: number;
  treatId?: string;
  sentAt: string;
}
