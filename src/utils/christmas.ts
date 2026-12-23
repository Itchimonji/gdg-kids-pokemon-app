export type ChristmasPhase = 'advent' | 'tree' | 'none';
export type SeasonalPhase = 'advent' | 'tree' | 'labyrinth';

/**
 * Temporary preview flag: set to `false` to restore automatic calendar switching
 * (Jan 7–Nov 30 -> Labyrinth, Dec 1–23 -> Advent Calendar, Dec 24–Jan 6 -> Christmas Tree).
 */
export const FORCE_LABYRINTH_PREVIEW = false;

/**
 * Determines which seasonal Christmas feature is active for a given date:
 * - Dec 1–23: Advent Calendar ('advent')
 * - Dec 24–Jan 6: Decoratable Christmas Tree ('tree')
 * - Jan 7–Nov 30: Hidden ('none')
 */
export function getChristmasPhase(date: Date = new Date()): ChristmasPhase {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();

  if (month === 11 && day >= 1 && day <= 23) {
    return 'advent';
  }
  if ((month === 11 && day >= 24) || (month === 0 && day <= 6)) {
    return 'tree';
  }
  return 'none';
}

/**
 * Returns the active seasonal 5th-tab feature:
 * - Optional `?phase=advent|tree|labyrinth` query param overrides for testing.
 * - Optional `?date=YYYY-MM-DD` query param previews a specific calendar date.
 * - Otherwise returns 'labyrinth' while FORCE_LABYRINTH_PREVIEW is true,
 *   or maps getChristmasPhase(date) ('none' -> 'labyrinth').
 */
export function getSeasonalPhase(
  date: Date = new Date(),
  search?: string,
  runtimeFlag?: 'auto' | 'advent' | 'tree' | 'labyrinth',
): SeasonalPhase {
  const query = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (query) {
    const params = new URLSearchParams(query);
    const phaseOverride = params.get('phase');
    if (phaseOverride === 'advent' || phaseOverride === 'tree' || phaseOverride === 'labyrinth') {
      return phaseOverride;
    }

    const dateOverride = params.get('date');
    if (dateOverride) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOverride);
      if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const parsed = new Date(year, month - 1, day);
        if (!Number.isNaN(parsed.getTime())) {
          const christmas = getChristmasPhase(parsed);
          return christmas === 'none' ? 'labyrinth' : christmas;
        }
      }
    }
  }

  if (runtimeFlag === 'advent' || runtimeFlag === 'tree' || runtimeFlag === 'labyrinth') {
    return runtimeFlag;
  }

  if (FORCE_LABYRINTH_PREVIEW) {
    return 'labyrinth';
  }

  const christmas = getChristmasPhase(date);
  return christmas === 'none' ? 'labyrinth' : christmas;
}

/**
 * Returns the highest Advent calendar door openable on the given date.
 */
export function getMaxOpenableDoor(date: Date = new Date()): number {
  const month = date.getMonth();
  const day = date.getDate();

  if (month === 11 && day >= 1 && day <= 24) {
    return day;
  }
  if ((month === 11 && day >= 25) || (month === 0 && day <= 6)) {
    return 24;
  }
  return 0;
}
