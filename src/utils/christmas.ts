export type ChristmasPhase = 'advent' | 'tree' | 'none';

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
