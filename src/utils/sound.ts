import type { Lang } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  delay = 0,
  type: OscillatorType = 'sine',
  volume = 0.08,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playSlideTone(
  startFreq: number,
  endFreq: number,
  duration: number,
  delay = 0,
  type: OscillatorType = 'sine',
  volume = 0.08,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playCrunchNoise(delay = 0, duration = 0.06, filterFreq = 1200, volume = 0.07): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const now = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.Q.setValueAtTime(1.2, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
  source.stop(now + duration + 0.02);
}

export function playTreatSound(enabled: boolean, treatId: string): void {
  if (!enabled) return;

  switch (treatId) {
    case 'oran-berry':
    case 'malasada':
      playCrunchNoise(0, 0.065, 1300, 0.08);
      playCrunchNoise(0.11, 0.065, 1600, 0.08);
      playSlideTone(420, 740, 0.14, 0.2, 'triangle', 0.09);
      break;
    case 'poke-puff':
      playTone(523.25, 0.12, 0, 'sine', 0.08);
      playTone(659.25, 0.12, 0.07, 'sine', 0.08);
      playTone(783.99, 0.14, 0.14, 'triangle', 0.09);
      playTone(1046.5, 0.22, 0.21, 'sine', 0.08);
      break;
    case 'golden-razz':
      playTone(880, 0.16, 0, 'sine', 0.07);
      playTone(1174.66, 0.18, 0.07, 'sine', 0.07);
      playTone(1567.98, 0.26, 0.14, 'sine', 0.08);
      playTone(2093, 0.3, 0.22, 'triangle', 0.05);
      break;
    case 'rare-candy':
      playTone(523.25, 0.07, 0, 'square', 0.04);
      playTone(659.25, 0.07, 0.06, 'square', 0.04);
      playTone(783.99, 0.07, 0.12, 'square', 0.04);
      playTone(1046.5, 0.09, 0.18, 'square', 0.045);
      playTone(1318.51, 0.22, 0.25, 'triangle', 0.09);
      break;
    case 'pokemon-curry':
      playCrunchNoise(0, 0.09, 2400, 0.045);
      playTone(392, 0.2, 0.06, 'triangle', 0.08);
      playTone(493.88, 0.2, 0.06, 'triangle', 0.07);
      playTone(587.33, 0.24, 0.06, 'sine', 0.08);
      playSlideTone(520, 780, 0.14, 0.24, 'sine', 0.08);
      break;
    default:
      if (treatId.startsWith('advent-')) {
        playTone(659.25, 0.12, 0, 'sine', 0.075);
        playTone(880, 0.12, 0.06, 'sine', 0.075);
        playTone(1046.5, 0.2, 0.12, 'triangle', 0.08);
      } else {
        playFeedSound(enabled);
      }
  }
}

export function playFeedSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.12, 0, 'triangle', 0.09);
  playTone(659.25, 0.12, 0.08, 'triangle', 0.09);
  playTone(783.99, 0.18, 0.16, 'sine', 0.09);
}

export function playLevelUpSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.11, 0, 'triangle', 0.1);
  playTone(659.25, 0.11, 0.08, 'triangle', 0.1);
  playTone(783.99, 0.11, 0.16, 'triangle', 0.1);
  playTone(987.77, 0.12, 0.24, 'triangle', 0.1);
  playTone(1046.5, 0.36, 0.33, 'sine', 0.12);
}

export function playLevelDownSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(783.99, 0.11, 0, 'triangle', 0.09);
  playTone(659.25, 0.11, 0.09, 'triangle', 0.09);
  playTone(523.25, 0.22, 0.18, 'sine', 0.1);
}

export function playPlaySound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(280, 620, 0.16, 0, 'triangle', 0.09);
  playSlideTone(360, 780, 0.18, 0.14, 'sine', 0.09);
}

export function playTabSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(520, 720, 0.08, 0, 'triangle', 0.06);
}

export function playSelectSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.08, 0, 'triangle', 0.07);
  playTone(783.99, 0.11, 0.06, 'sine', 0.07);
}

export function playClickSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(660, 0.055, 0, 'sine', 0.05);
}

export function playCloseSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(560, 320, 0.1, 0, 'sine', 0.06);
}

export function playLanguageSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(587.33, 0.09, 0, 'sine', 0.075);
  playTone(880, 0.14, 0.08, 'triangle', 0.08);
}

export function playSoundOnChime(): void {
  playTone(523.25, 0.08, 0, 'sine', 0.07);
  playTone(659.25, 0.1, 0.07, 'sine', 0.07);
  playTone(783.99, 0.14, 0.14, 'triangle', 0.08);
}

export function playScanSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(520, 980, 0.16, 0, 'sine', 0.05);
  playSlideTone(640, 1180, 0.18, 0.18, 'sine', 0.05);
}

export function playFoundSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(587.33, 0.12, 0, 'triangle', 0.09);
  playTone(783.99, 0.12, 0.09, 'triangle', 0.09);
  playTone(987.77, 0.14, 0.18, 'triangle', 0.09);
  playTone(1174.66, 0.34, 0.27, 'sine', 0.11);
}

export function playMissSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(420, 320, 0.14, 0, 'triangle', 0.07);
  playSlideTone(310, 230, 0.2, 0.14, 'sine', 0.07);
}

export function playShinySound(enabled: boolean): void {
  if (!enabled) return;
  playTone(1046.5, 0.12, 0, 'sine', 0.065);
  playTone(1318.51, 0.14, 0.06, 'sine', 0.065);
  playTone(1567.98, 0.18, 0.12, 'triangle', 0.07);
  playTone(2093, 0.3, 0.18, 'sine', 0.06);
}

export function playEvolutionSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(392, 0.1, 0, 'triangle', 0.09);
  playTone(493.88, 0.1, 0.08, 'triangle', 0.09);
  playTone(587.33, 0.1, 0.16, 'triangle', 0.09);
  playTone(783.99, 0.12, 0.24, 'triangle', 0.1);
  playTone(987.77, 0.14, 0.33, 'sine', 0.11);
  playTone(1174.66, 0.42, 0.43, 'sine', 0.12);
}

export function playPetSound(enabled: boolean, streak = 0): void {
  if (!enabled) return;
  const semitoneBoost = Math.pow(2, (streak % 5) / 12);
  playSlideTone(460 * semitoneBoost, 560 * semitoneBoost, 0.1, 0, 'sine', 0.065);
  playTone(690 * semitoneBoost, 0.12, 0.06, 'triangle', 0.055);
}

export function playHolidayDoorSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.12, 0, 'sine', 0.08);
  playTone(659.25, 0.12, 0.08, 'sine', 0.08);
  playTone(783.99, 0.14, 0.16, 'sine', 0.08);
  playTone(1046.5, 0.2, 0.24, 'triangle', 0.09);
  playTone(1318.51, 0.34, 0.33, 'sine', 0.08);
}

export function playOrnamentSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(1174.66, 0.1, 0, 'sine', 0.07);
  playTone(1760, 0.22, 0.05, 'triangle', 0.06);
}

export function playMazeStepSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(430, 0.045, 0, 'sine', 0.038);
}

export function playMazeBumpSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(190, 115, 0.09, 0, 'triangle', 0.06);
}

export function playMazeBerrySound(enabled: boolean): void {
  if (!enabled) return;
  playTone(783.99, 0.08, 0, 'sine', 0.065);
  playTone(1046.5, 0.13, 0.055, 'triangle', 0.07);
}

export function playMazeTrapSound(enabled: boolean): void {
  if (!enabled) return;
  playSlideTone(520, 260, 0.14, 0, 'sawtooth', 0.055);
  playSlideTone(310, 120, 0.22, 0.12, 'triangle', 0.085);
}

export type CryMood = 'normal' | 'happy' | 'playful' | 'cozy' | 'sad';

export interface PokemonCryOptions {
  id: number;
  fallbackId?: number;
  primaryType?: string;
  mood?: CryMood;
  enabled: boolean;
  throttleMs?: number;
}

const MOOD_RATE: Record<CryMood, number> = {
  normal: 1.0,
  happy: 1.08,
  playful: 1.1,
  cozy: 1.12,
  sad: 0.9,
};

let currentCryAudio: HTMLAudioElement | null = null;
let lastCryTimeMs = 0;

function seededValue(seed: number, offset: number): number {
  const x = Math.sin(seed * 12.9898 + offset * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function playSynthesizedPokemonCry(
  pokemonId: number,
  primaryType = 'normal',
  mood: CryMood = 'normal',
): void {
  const pitchFactor = MOOD_RATE[mood];
  const r1 = seededValue(pokemonId, 1);
  const r2 = seededValue(pokemonId, 2);
  const baseScale = 0.85 + r1 * 0.45;
  const t = primaryType.toLowerCase();

  if (t === 'electric') {
    playSlideTone(720 * baseScale * pitchFactor, 1180 * baseScale * pitchFactor, 0.09, 0, 'square', 0.035);
    playSlideTone(1120 * baseScale * pitchFactor, 820 * baseScale * pitchFactor, 0.11, 0.08, 'triangle', 0.06);
    playTone(1320 * baseScale * pitchFactor, 0.08, 0.18, 'sine', 0.055);
  } else if (t === 'fire') {
    playSlideTone(300 * baseScale * pitchFactor, 580 * baseScale * pitchFactor, 0.15, 0, 'sawtooth', 0.035);
    playSlideTone(540 * baseScale * pitchFactor, 260 * baseScale * pitchFactor, 0.18, 0.13, 'triangle', 0.065);
  } else if (t === 'water' || t === 'ice') {
    playSlideTone(460 * baseScale * pitchFactor, 680 * baseScale * pitchFactor, 0.12, 0, 'sine', 0.07);
    playSlideTone(660 * baseScale * pitchFactor, 520 * baseScale * pitchFactor, 0.1, 0.1, 'triangle', 0.06);
    playSlideTone(540 * baseScale * pitchFactor, 780 * baseScale * pitchFactor, 0.14, 0.19, 'sine', 0.065);
  } else if (t === 'dragon' || t === 'rock' || t === 'ground' || t === 'steel') {
    playSlideTone(170 * baseScale * pitchFactor, 115 * baseScale * pitchFactor, 0.24, 0, 'sawtooth', 0.045);
    playSlideTone(230 * baseScale * pitchFactor, 145 * baseScale * pitchFactor, 0.2, 0.12, 'triangle', 0.07);
  } else if (t === 'fairy' || t === 'grass' || t === 'psychic') {
    const f = (580 + r2 * 220) * pitchFactor;
    playTone(f, 0.1, 0, 'sine', 0.07);
    playTone(f * 1.26, 0.1, 0.08, 'sine', 0.07);
    playTone(f * 1.5, 0.16, 0.16, 'triangle', 0.07);
  } else if (t === 'ghost' || t === 'dark') {
    playSlideTone(520 * baseScale * pitchFactor, 320 * baseScale * pitchFactor, 0.2, 0, 'triangle', 0.065);
    playSlideTone(380 * baseScale * pitchFactor, 260 * baseScale * pitchFactor, 0.22, 0.14, 'sine', 0.065);
  } else {
    const start = (380 + r2 * 240) * pitchFactor;
    playSlideTone(start, start * 1.38, 0.12, 0, 'triangle', 0.07);
    playSlideTone(start * 1.25, start * 0.92, 0.14, 0.1, 'sine', 0.065);
  }
}

export function playPokemonCry({
  id,
  fallbackId,
  primaryType,
  mood = 'normal',
  enabled,
  throttleMs = 0,
}: PokemonCryOptions): void {
  if (!enabled || typeof window === 'undefined') return;

  const now = Date.now();
  if (throttleMs > 0 && now - lastCryTimeMs < throttleMs) return;
  lastCryTimeMs = now;

  if (currentCryAudio) {
    try {
      currentCryAudio.pause();
      currentCryAudio.currentTime = 0;
    } catch {
      // Ignore audio reset errors
    }
    currentCryAudio = null;
  }
  if (releaseActiveCryDuck) {
    releaseActiveCryDuck();
    releaseActiveCryDuck = null;
  }

  const baseId = fallbackId ?? id;
  const probe = new Audio();
  if (!probe.canPlayType || !probe.canPlayType('audio/ogg')) {
    const releaseSynthDuck = beginMusicDuck(750);
    releaseActiveCryDuck = releaseSynthDuck;
    window.setTimeout(() => {
      releaseSynthDuck();
      if (releaseActiveCryDuck === releaseSynthDuck) releaseActiveCryDuck = null;
    }, 700);
    playSynthesizedPokemonCry(id, primaryType, mood);
    return;
  }

  const releaseCryDuck = beginMusicDuck(3500);
  releaseActiveCryDuck = releaseCryDuck;

  const urls = Array.from(
    new Set([
      `/api/assets/cry/latest/${id}.ogg`,
      `/api/assets/cry/latest/${baseId}.ogg`,
      `/api/assets/cry/legacy/${baseId}.ogg`,
    ]),
  );

  const tryPlayIndex = (index: number) => {
    if (index >= urls.length) {
      playSynthesizedPokemonCry(id, primaryType, mood);
      window.setTimeout(() => {
        releaseCryDuck();
        if (releaseActiveCryDuck === releaseCryDuck) releaseActiveCryDuck = null;
      }, 700);
      return;
    }

    const audio = new Audio(urls[index]);
    audio.volume = 0.35;
    audio.playbackRate = MOOD_RATE[mood];
    audio.preload = 'auto';
    currentCryAudio = audio;

    let failed = false;
    const handleFallback = () => {
      if (failed) return;
      failed = true;
      if (currentCryAudio === audio) currentCryAudio = null;
      tryPlayIndex(index + 1);
    };

    audio.addEventListener('error', handleFallback, { once: true });
    audio.addEventListener(
      'ended',
      () => {
        if (currentCryAudio === audio) currentCryAudio = null;
        releaseCryDuck();
        if (releaseActiveCryDuck === releaseCryDuck) releaseActiveCryDuck = null;
      },
      { once: true },
    );

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(handleFallback);
    }
  };

  tryPlayIndex(0);
}

const NOVELTY_VOICE_NAMES = new Set([
  'eddy',
  'flo',
  'grandma',
  'grandpa',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'good news',
  'jester',
  'organ',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
]);

const PREFERRED_VOICES: Record<Lang, string[]> = {
  de: ['google deutsch', 'anna', 'petra', 'markus', 'helena', 'katja', 'yannick', 'stefan', 'vicki'],
  en: ['google us english', 'google uk english', 'samantha', 'daniel', 'karen', 'moira', 'tessa', 'alex'],
};

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const synth = window.speechSynthesis;
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    synth.addEventListener?.('voiceschanged', () => {
      const next = synth.getVoices();
      if (next.length > 0) cachedVoices = next;
    });
  }
  const current = synth.getVoices();
  if (current.length > 0) {
    cachedVoices = current;
  }
  return cachedVoices;
}

function isNoveltyVoice(name: string): boolean {
  const base = name.toLowerCase().split('(')[0].trim();
  return NOVELTY_VOICE_NAMES.has(base);
}

function pickVoiceForLang(lang: Lang): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  const targetPrefix = lang === 'de' ? 'de' : 'en';
  const preferredExact = lang === 'de' ? ['de-de'] : ['en-us', 'en-gb'];
  const preferredNames = PREFERRED_VOICES[lang];

  const matching = voices.filter((voice) => {
    const normalized = voice.lang.toLowerCase().replace(/_/g, '-');
    return normalized === targetPrefix || normalized.startsWith(`${targetPrefix}-`);
  });

  if (matching.length === 0) return null;

  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    const lowerName = voice.name.toLowerCase();
    const normalizedLang = voice.lang.toLowerCase().replace(/_/g, '-');
    let score = 0;

    if (isNoveltyVoice(lowerName)) {
      score -= 100;
    }

    const prefIdx = preferredNames.findIndex((p) => lowerName.includes(p));
    if (prefIdx !== -1) {
      score += 80 - prefIdx * 3;
    }

    if (preferredExact.includes(normalizedLang)) {
      score += 20;
    }

    if (!voice.localService) {
      score += 5;
    }

    return score;
  };

  return [...matching].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

function speakUtterance(text: string, lang: Lang): void {
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoiceForLang(lang);

  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = lang === 'de' ? 'de-DE' : 'en-US';
  }

  utterance.rate = 0.95;
  utterance.pitch = 1.05;

  if (releaseActiveSpeechDuck) {
    releaseActiveSpeechDuck();
    releaseActiveSpeechDuck = null;
  }

  const releaseSpeechDuck = beginMusicDuck(10_000);
  releaseActiveSpeechDuck = releaseSpeechDuck;
  const handleDone = () => {
    releaseSpeechDuck();
    if (releaseActiveSpeechDuck === releaseSpeechDuck) {
      releaseActiveSpeechDuck = null;
    }
  };
  utterance.onend = handleDone;
  utterance.onerror = handleDone;

  const doSpeak = () => {
    try {
      synth.speak(utterance);
    } catch {
      handleDone();
    }
  };

  if (synth.speaking || synth.pending) {
    synth.cancel();
    window.setTimeout(doSpeak, 40);
  } else {
    doSpeak();
  }
}

let activeSequenceId = 0;
let cancelActiveSequence: (() => void) | null = null;

export function stopSpeaking(): void {
  activeSequenceId += 1;
  if (cancelActiveSequence) {
    const cancel = cancelActiveSequence;
    cancelActiveSequence = null;
    cancel();
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }
  if (releaseActiveSpeechDuck) {
    releaseActiveSpeechDuck();
    releaseActiveSpeechDuck = null;
  }
}

export function speakText(text: string, lang: Lang, enabled: boolean): void {
  const trimmed = text.trim();
  if (!enabled || !trimmed || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  if (cancelActiveSequence) {
    const cancel = cancelActiveSequence;
    cancelActiveSequence = null;
    cancel();
  }

  try {
    const voices = refreshVoices();
    if (voices.length > 0) {
      speakUtterance(trimmed, lang);
      return;
    }

    // Voices can load asynchronously on first interaction in Chromium
    const synth = window.speechSynthesis;
    let spoke = false;
    const handleVoices = () => {
      if (spoke) return;
      spoke = true;
      synth.removeEventListener?.('voiceschanged', handleVoices);
      refreshVoices();
      speakUtterance(trimmed, lang);
    };
    synth.addEventListener?.('voiceschanged', handleVoices);
    window.setTimeout(handleVoices, 250);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}

export function speakSequence(
  items: Array<{ id?: string; text: string }>,
  lang: Lang,
  enabled: boolean,
  callbacks?: { onItemStart?: (id?: string) => void; onDone?: () => void },
): () => void {
  const cleaned = items
    .map((item) => ({ id: item.id, text: item.text.trim() }))
    .filter((item) => item.text.length > 0);

  if (
    !enabled ||
    cleaned.length === 0 ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window)
  ) {
    callbacks?.onDone?.();
    return () => {};
  }

  stopSpeaking();
  const seqId = activeSequenceId;
  let cancelled = false;
  let itemSafetyTimer: number | null = null;
  let nextTimer: number | null = null;

  const releaseDuck = beginMusicDuck(30_000);
  releaseActiveSpeechDuck = releaseDuck;

  const finish = (invokeDone: boolean) => {
    if (cancelled) return;
    cancelled = true;
    if (itemSafetyTimer !== null) {
      window.clearTimeout(itemSafetyTimer);
      itemSafetyTimer = null;
    }
    if (nextTimer !== null) {
      window.clearTimeout(nextTimer);
      nextTimer = null;
    }
    releaseDuck();
    if (releaseActiveSpeechDuck === releaseDuck) {
      releaseActiveSpeechDuck = null;
    }
    if (cancelActiveSequence === cancel) {
      cancelActiveSequence = null;
    }
    if (invokeDone) {
      callbacks?.onDone?.();
    }
  };

  const cancel = () => {
    finish(false);
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  };
  cancelActiveSequence = cancel;

  const synth = window.speechSynthesis;

  const speakAt = (index: number) => {
    if (cancelled || seqId !== activeSequenceId) return;
    if (index >= cleaned.length) {
      finish(true);
      return;
    }

    const item = cleaned[index];
    callbacks?.onItemStart?.(item.id);

    const utterance = new SpeechSynthesisUtterance(item.text);
    const voice = pickVoiceForLang(lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = lang === 'de' ? 'de-DE' : 'en-US';
    }
    utterance.rate = 0.94;
    utterance.pitch = 1.05;

    let advanced = false;
    const advance = () => {
      if (advanced || cancelled || seqId !== activeSequenceId) return;
      advanced = true;
      if (itemSafetyTimer !== null) {
        window.clearTimeout(itemSafetyTimer);
        itemSafetyTimer = null;
      }
      nextTimer = window.setTimeout(() => speakAt(index + 1), 160);
    };

    utterance.onend = advance;
    utterance.onerror = advance;
    itemSafetyTimer = window.setTimeout(advance, 6000);

    try {
      synth.speak(utterance);
    } catch {
      advance();
    }
  };

  const begin = () => {
    if (cancelled || seqId !== activeSequenceId) return;
    speakAt(0);
  };

  try {
    const voices = refreshVoices();
    if (voices.length > 0) {
      begin();
    } else {
      let started = false;
      const handleVoices = () => {
        if (started) return;
        started = true;
        synth.removeEventListener?.('voiceschanged', handleVoices);
        refreshVoices();
        begin();
      };
      synth.addEventListener?.('voiceschanged', handleVoices);
      window.setTimeout(handleVoices, 250);
    }
  } catch {
    finish(true);
  }

  return cancel;
}

export function speakPokemonName(name: string, lang: Lang, enabled: boolean): void {
  speakText(name, lang, enabled);
}

export function speakPokemonWithFact(
  name: string,
  fact: string,
  lang: Lang,
  enabled: boolean,
): void {
  const combined = fact.trim() ? `${name}. ${fact.trim()}` : name;
  speakText(combined, lang, enabled);
}

// Cozy Game Boy / DS-style Pokémon Christmas chiptune & music-box loop (public-domain Jingle Bells)
const CHRISTMAS_BPM = 132;
const CHRISTMAS_STEP_SEC = 60 / CHRISTMAS_BPM / 2; // eighth note
const CHRISTMAS_TOTAL_STEPS = 128; // 16 bars

const NOTE_FREQ: Record<string, number> = {
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
  E6: 1318.51,
  G6: 1567.98,
};

// [startStep, noteName, durationInEighthSteps]
const CHRISTMAS_LEAD: Array<[number, string, number]> = [
  // Bars 1–4
  [0, 'E5', 2], [2, 'E5', 2], [4, 'E5', 4],
  [8, 'E5', 2], [10, 'E5', 2], [12, 'E5', 4],
  [16, 'E5', 2], [18, 'G5', 2], [20, 'C5', 3], [23, 'D5', 1],
  [24, 'E5', 7],
  // Bars 5–8
  [32, 'F5', 2], [34, 'F5', 2], [36, 'F5', 3], [39, 'F5', 1],
  [40, 'F5', 2], [42, 'E5', 2], [44, 'E5', 2], [46, 'E5', 1], [47, 'E5', 1],
  [48, 'E5', 2], [50, 'D5', 2], [52, 'D5', 2], [54, 'E5', 2],
  [56, 'D5', 4], [60, 'G5', 4],
  // Bars 9–12
  [64, 'E5', 2], [66, 'E5', 2], [68, 'E5', 4],
  [72, 'E5', 2], [74, 'E5', 2], [76, 'E5', 4],
  [80, 'E5', 2], [82, 'G5', 2], [84, 'C5', 3], [87, 'D5', 1],
  [88, 'E5', 7],
  // Bars 13–16
  [96, 'F5', 2], [98, 'F5', 2], [100, 'F5', 3], [103, 'F5', 1],
  [104, 'F5', 2], [106, 'E5', 2], [108, 'E5', 2], [110, 'E5', 1], [111, 'E5', 1],
  [112, 'G5', 2], [114, 'G5', 2], [116, 'F5', 2], [118, 'D5', 2],
  [120, 'C5', 6],
];

const CHRISTMAS_LEAD_MAP = new Map<number, [string, number]>(
  CHRISTMAS_LEAD.map(([step, note, dur]) => [step, [note, dur]]),
);

const CHRISTMAS_BASS_BY_BAR: Array<[string, string]> = [
  ['C3', 'G3'], ['C3', 'G3'], ['C3', 'E3'], ['C3', 'G3'],
  ['F2', 'C3'], ['C3', 'G3'], ['D3', 'A3'], ['G2', 'D3'],
  ['C3', 'G3'], ['C3', 'G3'], ['C3', 'E3'], ['C3', 'G3'],
  ['F2', 'C3'], ['C3', 'G3'], ['G2', 'D3'], ['C3', 'G3'],
];

const SPARKLE_ARPEGGIO = ['C6', 'E6', 'G6', 'E6'];

const MUSIC_NORMAL_GAIN = 0.28;
const MUSIC_DUCKED_GAIN = 0.06;

let musicRunning = false;
let musicTimerId: number | null = null;
let musicMasterGain: GainNode | null = null;
let musicLeadFilter: BiquadFilterNode | null = null;
let musicNoiseBuffer: AudioBuffer | null = null;
let musicNextNoteTime = 0;
let musicCurrentStep = 0;
let musicUnlockCleanup: (() => void) | null = null;
let musicDuckCount = 0;
let releaseActiveSpeechDuck: (() => void) | null = null;
let releaseActiveCryDuck: (() => void) | null = null;

function applyMusicGain(fadeSec: number): void {
  if (!musicMasterGain || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const target = musicDuckCount > 0 ? MUSIC_DUCKED_GAIN : MUSIC_NORMAL_GAIN;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setValueAtTime(Math.max(0.0001, musicMasterGain.gain.value), now);
    musicMasterGain.gain.linearRampToValueAtTime(target, now + fadeSec);
  } catch {
    // Ignore audio gain ramp errors
  }
}

function beginMusicDuck(maxMs: number): () => void {
  let released = false;
  musicDuckCount += 1;
  applyMusicGain(0.08);

  const release = () => {
    if (released) return;
    released = true;
    window.clearTimeout(safetyTimer);
    musicDuckCount = Math.max(0, musicDuckCount - 1);
    applyMusicGain(0.35);
  };

  const safetyTimer = window.setTimeout(release, maxMs);
  return release;
}

export function startSpeechListenDuck(): () => void {
  return beginMusicDuck(15_000);
}

function ensureSleighBellBuffer(ctx: AudioContext): AudioBuffer {
  if (musicNoiseBuffer && musicNoiseBuffer.sampleRate === ctx.sampleRate) {
    return musicNoiseBuffer;
  }
  const len = Math.max(1, Math.floor(ctx.sampleRate * 0.045));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  musicNoiseBuffer = buffer;
  return buffer;
}

function scheduleMusicStep(ctx: AudioContext, step: number, time: number): void {
  if (!musicMasterGain || !musicLeadFilter) return;

  // Lead chiptune + subtle music-box octave bell
  const lead = CHRISTMAS_LEAD_MAP.get(step);
  if (lead) {
    const [noteName, durSteps] = lead;
    const freq = NOTE_FREQ[noteName];
    const dur = durSteps * CHRISTMAS_STEP_SEC * 0.92;
    if (freq) {
      const sq = ctx.createOscillator();
      const sqGain = ctx.createGain();
      sq.type = 'square';
      sq.frequency.setValueAtTime(freq, time);
      sqGain.gain.setValueAtTime(0.0001, time);
      sqGain.gain.exponentialRampToValueAtTime(0.11, time + 0.012);
      sqGain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      sq.connect(sqGain);
      sqGain.connect(musicLeadFilter);
      sq.start(time);
      sq.stop(time + dur + 0.03);

      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, time);
      bellGain.gain.setValueAtTime(0.0001, time);
      bellGain.gain.exponentialRampToValueAtTime(0.045, time + 0.008);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(dur * 1.1, 0.36));
      bell.connect(bellGain);
      bellGain.connect(musicMasterGain);
      bell.start(time);
      bell.stop(time + Math.min(dur * 1.1, 0.36) + 0.03);
    }
  }

  // Bouncy Game Boy triangle bass on quarter-note beats
  if (step % 2 === 0) {
    const bar = Math.floor(step / 8);
    const beatInBar = (step % 8) / 2;
    const [root, fifth] = CHRISTMAS_BASS_BY_BAR[bar] ?? ['C3', 'G3'];
    const bassFreq = NOTE_FREQ[beatInBar % 2 === 0 ? root : fifth];
    if (bassFreq) {
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      const dur = CHRISTMAS_STEP_SEC * 1.7;
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(bassFreq, time);
      bassGain.gain.setValueAtTime(0.0001, time);
      bassGain.gain.exponentialRampToValueAtTime(0.16, time + 0.015);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      bass.connect(bassGain);
      bassGain.connect(musicMasterGain);
      bass.start(time);
      bass.stop(time + dur + 0.02);
    }
  }

  // Twinkling music-box sparkles over held bars
  if (step === 26 || step === 28 || step === 30 || step === 90 || step === 92 || step === 94 || step === 124 || step === 126) {
    const sparkleName = SPARKLE_ARPEGGIO[Math.floor(step / 2) % SPARKLE_ARPEGGIO.length];
    const sparkleFreq = NOTE_FREQ[sparkleName];
    if (sparkleFreq) {
      const sp = ctx.createOscillator();
      const spGain = ctx.createGain();
      sp.type = 'sine';
      sp.frequency.setValueAtTime(sparkleFreq, time);
      spGain.gain.setValueAtTime(0.0001, time);
      spGain.gain.exponentialRampToValueAtTime(0.04, time + 0.008);
      spGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
      sp.connect(spGain);
      spGain.connect(musicMasterGain);
      sp.start(time);
      sp.stop(time + 0.26);
    }
  }

  // Soft sleigh-bell shimmer on off-beat eighth notes
  if (step % 2 === 1) {
    const src = ctx.createBufferSource();
    src.buffer = ensureSleighBellBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6500, time);
    filter.Q.setValueAtTime(2.4, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, time);
    nGain.gain.exponentialRampToValueAtTime(0.012, time + 0.006);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(musicMasterGain);
    src.start(time);
    src.stop(time + 0.055);
  }
}

function beginMusicScheduler(ctx: AudioContext): void {
  if (!musicRunning || musicTimerId !== null) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(
    musicDuckCount > 0 ? MUSIC_DUCKED_GAIN : MUSIC_NORMAL_GAIN,
    ctx.currentTime + 0.35,
  );
  master.connect(ctx.destination);

  const leadFilter = ctx.createBiquadFilter();
  leadFilter.type = 'lowpass';
  leadFilter.frequency.setValueAtTime(2200, ctx.currentTime);
  leadFilter.Q.setValueAtTime(0.8, ctx.currentTime);
  leadFilter.connect(master);

  musicMasterGain = master;
  musicLeadFilter = leadFilter;
  musicNextNoteTime = ctx.currentTime + 0.05;
  musicCurrentStep = 0;

  musicTimerId = window.setInterval(() => {
    if (!musicRunning || !audioCtx || audioCtx.state !== 'running') return;
    while (musicNextNoteTime < audioCtx.currentTime + 0.25) {
      scheduleMusicStep(audioCtx, musicCurrentStep, musicNextNoteTime);
      musicNextNoteTime += CHRISTMAS_STEP_SEC;
      musicCurrentStep = (musicCurrentStep + 1) % CHRISTMAS_TOTAL_STEPS;
    }
  }, 80);
}

export function startChristmasMusic(): void {
  if (typeof window === 'undefined') return;
  if (musicRunning) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  musicRunning = true;

  if (ctx.state === 'running') {
    beginMusicScheduler(ctx);
    return;
  }

  // Resume cleanly on first user gesture if browser autoplay policy suspended AudioContext
  const handleUnlock = () => {
    if (musicUnlockCleanup) {
      musicUnlockCleanup();
      musicUnlockCleanup = null;
    }
    if (!musicRunning) return;
    void ctx
      .resume()
      .then(() => {
        if (musicRunning && ctx.state === 'running') {
          beginMusicScheduler(ctx);
        }
      })
      .catch(() => {});
  };

  window.addEventListener('pointerdown', handleUnlock, { once: true });
  window.addEventListener('keydown', handleUnlock, { once: true });
  musicUnlockCleanup = () => {
    window.removeEventListener('pointerdown', handleUnlock);
    window.removeEventListener('keydown', handleUnlock);
  };
}

export function stopChristmasMusic(): void {
  musicRunning = false;

  if (musicUnlockCleanup) {
    musicUnlockCleanup();
    musicUnlockCleanup = null;
  }

  if (musicTimerId !== null) {
    window.clearInterval(musicTimerId);
    musicTimerId = null;
  }

  const oldMaster = musicMasterGain;
  const oldFilter = musicLeadFilter;
  musicMasterGain = null;
  musicLeadFilter = null;

  if (oldMaster && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      oldMaster.gain.cancelScheduledValues(now);
      oldMaster.gain.setValueAtTime(Math.max(0.0001, oldMaster.gain.value), now);
      oldMaster.gain.linearRampToValueAtTime(0.0001, now + 0.2);
      window.setTimeout(() => {
        try {
          oldFilter?.disconnect();
          oldMaster.disconnect();
        } catch {
          // Ignore already disconnected audio nodes
        }
      }, 260);
    } catch {
      try {
        oldFilter?.disconnect();
        oldMaster.disconnect();
      } catch {
        // Ignore already disconnected audio nodes
      }
    }
  }
}
