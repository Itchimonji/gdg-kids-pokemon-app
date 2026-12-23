export interface GridPos {
  row: number;
  col: number;
}

export type MoveDir = 'up' | 'down' | 'left' | 'right';

export interface LabyrinthTheme {
  id: string;
  nameEn: string;
  nameDe: string;
  wallColor: string;
  wallTop: string;
  floorColor: string;
  floorAlt: string;
  trailColor: string;
  accentColor: string;
}

export interface LabyrinthLevelConfig {
  level: number;
  rows: number;
  cols: number;
  berryCount: number;
  trapCount: number;
  visionRadius: number;
  theme: LabyrinthTheme;
}

export interface GeneratedMaze {
  level: number;
  variant: number;
  rows: number;
  cols: number;
  grid: number[][];
  start: GridPos;
  exit: GridPos;
  berries: GridPos[];
  traps: GridPos[];
  visionRadius: number;
  theme: LabyrinthTheme;
}

export const LABYRINTH_THEMES: LabyrinthTheme[] = [
  {
    id: 'meadow',
    nameEn: 'Emerald Meadow',
    nameDe: 'Grüne Wiese',
    wallColor: '#14532d',
    wallTop: '#22c55e',
    floorColor: '#c9d7bd',
    floorAlt: '#bfd0b2',
    trailColor: '#166534',
    accentColor: '#facc15',
  },
  {
    id: 'beach',
    nameEn: 'Sunny Beach',
    nameDe: 'Sonnenstrand',
    wallColor: '#14532d',
    wallTop: '#16a34a',
    floorColor: '#d9d2b0',
    floorAlt: '#cfc7a1',
    trailColor: '#854d0e',
    accentColor: '#f97316',
  },
  {
    id: 'forest',
    nameEn: 'Mystic Forest',
    nameDe: 'Zauberwald',
    wallColor: '#14532d',
    wallTop: '#15803d',
    floorColor: '#bfd1b4',
    floorAlt: '#b4c8a8',
    trailColor: '#3f6212',
    accentColor: '#fbbf24',
  },
  {
    id: 'snow',
    nameEn: 'Frosty Peak',
    nameDe: 'Schneegipfel',
    wallColor: '#14532d',
    wallTop: '#16a34a',
    floorColor: '#c3d5d1',
    floorAlt: '#b6cbc6',
    trailColor: '#0f766e',
    accentColor: '#f43f5e',
  },
  {
    id: 'crystal',
    nameEn: 'Crystal Cave',
    nameDe: 'Kristallhöhle',
    wallColor: '#14532d',
    wallTop: '#15803d',
    floorColor: '#c6cad6',
    floorAlt: '#babfd0',
    trailColor: '#4c1d95',
    accentColor: '#22d3ee',
  },
  {
    id: 'volcano',
    nameEn: 'Volcano Trail',
    nameDe: 'Vulkanpfad',
    wallColor: '#14532d',
    wallTop: '#166534',
    floorColor: '#d6c6b5',
    floorAlt: '#cbb9a6',
    trailColor: '#9a3412',
    accentColor: '#facc15',
  },
  {
    id: 'starlight',
    nameEn: 'Starlight Ruins',
    nameDe: 'Sternenruinen',
    wallColor: '#14532d',
    wallTop: '#15803d',
    floorColor: '#c2ced6',
    floorAlt: '#b5c4ce',
    trailColor: '#1e3a8a',
    accentColor: '#fde047',
  },
];

const DIR_DELTAS: Record<MoveDir, GridPos> = {
  up: { row: -1, col: 0 },
  down: { row: 1, col: 0 },
  left: { row: 0, col: -1 },
  right: { row: 0, col: 1 },
};

const CARDINAL_DIRS: MoveDir[] = ['up', 'down', 'left', 'right'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(items: T[], rng: () => number): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

export function getLabyrinthLevelConfig(level: number): LabyrinthLevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  let rows = 9;
  let cols = 9;
  let berryCount = 2;
  let trapCount = 1;
  let visionRadius = 2.6;

  if (safeLevel === 1) {
    rows = 9;
    cols = 9;
    berryCount = 2;
    trapCount = 1;
    visionRadius = 2.6;
  } else if (safeLevel === 2) {
    rows = 11;
    cols = 11;
    berryCount = 3;
    trapCount = 2;
    visionRadius = 2.5;
  } else if (safeLevel === 3) {
    rows = 11;
    cols = 11;
    berryCount = 3;
    trapCount = 2;
    visionRadius = 2.3;
  } else if (safeLevel === 4) {
    rows = 13;
    cols = 13;
    berryCount = 4;
    trapCount = 3;
    visionRadius = 2.3;
  } else if (safeLevel === 5) {
    rows = 13;
    cols = 13;
    berryCount = 4;
    trapCount = 3;
    visionRadius = 2.2;
  } else if (safeLevel <= 7) {
    rows = 15;
    cols = 15;
    berryCount = 5;
    trapCount = 4;
    visionRadius = 2.1;
  } else if (safeLevel <= 9) {
    rows = 15;
    cols = 17;
    berryCount = 5;
    trapCount = 5;
    visionRadius = 2.0;
  } else {
    rows = 17;
    cols = 19;
    berryCount = 6;
    trapCount = 6;
    visionRadius = 2.0;
  }

  return {
    level: safeLevel,
    rows,
    cols,
    berryCount,
    trapCount,
    visionRadius,
    theme: LABYRINTH_THEMES[(safeLevel - 1) % LABYRINTH_THEMES.length],
  };
}

export function getCellsWithinRadius(
  rows: number,
  cols: number,
  center: GridPos,
  radius: number,
): string[] {
  const keys: string[] = [];
  const rMin = Math.max(0, Math.floor(center.row - radius));
  const rMax = Math.min(rows - 1, Math.ceil(center.row + radius));
  const cMin = Math.max(0, Math.floor(center.col - radius));
  const cMax = Math.min(cols - 1, Math.ceil(center.col + radius));

  for (let r = rMin; r <= rMax; r += 1) {
    for (let c = cMin; c <= cMax; c += 1) {
      if (Math.hypot(r - center.row, c - center.col) <= radius) {
        keys.push(`${r},${c}`);
      }
    }
  }
  return keys;
}

export function posKey(pos: GridPos): string {
  return `${pos.row},${pos.col}`;
}

export function stepPos(pos: GridPos, dir: MoveDir): GridPos {
  const delta = DIR_DELTAS[dir];
  return { row: pos.row + delta.row, col: pos.col + delta.col };
}

export function canStep(grid: number[][], pos: GridPos, dir: MoveDir): boolean {
  const next = stepPos(pos, dir);
  if (next.row < 0 || next.row >= grid.length) return false;
  if (next.col < 0 || next.col >= (grid[0]?.length ?? 0)) return false;
  return grid[next.row][next.col] === 0;
}

export function findShortestPath(grid: number[][], from: GridPos, to: GridPos): GridPos[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (
    from.row < 0 ||
    from.row >= rows ||
    from.col < 0 ||
    from.col >= cols ||
    to.row < 0 ||
    to.row >= rows ||
    to.col < 0 ||
    to.col >= cols
  ) {
    return [];
  }

  const startKey = posKey(from);
  const goalKey = posKey(to);
  if (startKey === goalKey) return [from];

  const queue: GridPos[] = [from];
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridPos>();

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    for (const dir of CARDINAL_DIRS) {
      if (!canStep(grid, current, dir)) continue;
      const next = stepPos(current, dir);
      const nextKey = posKey(next);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      parent.set(nextKey, current);
      if (nextKey === goalKey) {
        const path: GridPos[] = [next];
        let cursorKey = nextKey;
        while (parent.has(cursorKey)) {
          const prev = parent.get(cursorKey)!;
          path.push(prev);
          cursorKey = posKey(prev);
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }

  return [];
}

export function getStraightLineSteps(grid: number[][], from: GridPos, target: GridPos): GridPos[] {
  if (from.row === target.row && from.col === target.col) return [];
  if (from.row !== target.row && from.col !== target.col) return [];

  const dr = Math.sign(target.row - from.row);
  const dc = Math.sign(target.col - from.col);
  const steps: GridPos[] = [];
  let row = from.row + dr;
  let col = from.col + dc;

  while (true) {
    if (row < 0 || row >= grid.length || col < 0 || col >= (grid[0]?.length ?? 0)) {
      return [];
    }
    if (grid[row][col] !== 0) {
      return [];
    }
    steps.push({ row, col });
    if (row === target.row && col === target.col) break;
    row += dr;
    col += dc;
  }

  return steps;
}

export function generateLabyrinth(level: number, variant = 0): GeneratedMaze {
  const config = getLabyrinthLevelConfig(level);
  const { rows, cols, berryCount, trapCount, visionRadius, theme } = config;
  const seed = config.level * 7919 + variant * 104729 + 31337;
  const rng = mulberry32(seed);

  const grid: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(1));
  const start: GridPos = { row: 1, col: 1 };
  grid[start.row][start.col] = 0;

  // Iterative recursive backtracker on odd coordinates guarantees a connected spanning tree.
  const stack: GridPos[] = [start];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors: Array<{ next: GridPos; wall: GridPos }> = [];

    for (const dir of CARDINAL_DIRS) {
      const delta = DIR_DELTAS[dir];
      const nextRow = current.row + delta.row * 2;
      const nextCol = current.col + delta.col * 2;
      if (nextRow > 0 && nextRow < rows - 1 && nextCol > 0 && nextCol < cols - 1) {
        if (grid[nextRow][nextCol] === 1) {
          neighbors.push({
            next: { row: nextRow, col: nextCol },
            wall: { row: current.row + delta.row, col: current.col + delta.col },
          });
        }
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const chosen = neighbors[Math.floor(rng() * neighbors.length)];
    grid[chosen.wall.row][chosen.wall.col] = 0;
    grid[chosen.next.row][chosen.next.col] = 0;
    stack.push(chosen.next);
  }

  // BFS from start to pick the farthest open cell as the exit.
  const dist = new Map<string, number>([[posKey(start), 0]]);
  const queue: GridPos[] = [start];
  const openCells: GridPos[] = [start];
  let exit: GridPos = start;
  let bestDist = -1;

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const currentDist = dist.get(posKey(current)) ?? 0;

    if (
      currentDist > bestDist ||
      (currentDist === bestDist && current.row + current.col > exit.row + exit.col)
    ) {
      bestDist = currentDist;
      exit = current;
    }

    for (const dir of CARDINAL_DIRS) {
      if (!canStep(grid, current, dir)) continue;
      const next = stepPos(current, dir);
      const nextKey = posKey(next);
      if (dist.has(nextKey)) continue;
      dist.set(nextKey, currentDist + 1);
      queue.push(next);
      openCells.push(next);
    }
  }

  // Place berries on open cells spaced apart where possible.
  const startKey = posKey(start);
  const exitKey = posKey(exit);
  const candidates = openCells.filter((cell) => {
    const key = posKey(cell);
    return key !== startKey && key !== exitKey;
  });
  shuffleInPlace(candidates, rng);

  const berries: GridPos[] = [];
  for (const candidate of candidates) {
    if (berries.length >= berryCount) break;
    const farEnough = berries.every(
      (b) => Math.abs(b.row - candidate.row) + Math.abs(b.col - candidate.col) >= 2,
    );
    if (farEnough) {
      berries.push(candidate);
    }
  }

  if (berries.length < berryCount) {
    const used = new Set(berries.map(posKey));
    for (const candidate of candidates) {
      if (berries.length >= berryCount) break;
      const key = posKey(candidate);
      if (!used.has(key)) {
        used.add(key);
        berries.push(candidate);
      }
    }
  }

  // Place traps ONLY on off-path open cells so they never block the winning route.
  const solutionPath = findShortestPath(grid, start, exit);
  const solutionKeySet = new Set(solutionPath.map(posKey));
  const berryKeySet = new Set(berries.map(posKey));

  const trapCandidates = candidates.filter((cell) => {
    const key = posKey(cell);
    if (berryKeySet.has(key)) return false;
    if (solutionKeySet.has(key)) return false;
    const distFromStart = Math.abs(cell.row - start.row) + Math.abs(cell.col - start.col);
    return distFromStart >= 2;
  });
  shuffleInPlace(trapCandidates, rng);

  const traps: GridPos[] = [];
  for (const candidate of trapCandidates) {
    if (traps.length >= trapCount) break;
    const farFromTraps = traps.every(
      (t) => Math.abs(t.row - candidate.row) + Math.abs(t.col - candidate.col) >= 2,
    );
    const farFromBerries = berries.every(
      (b) => Math.abs(b.row - candidate.row) + Math.abs(b.col - candidate.col) >= 2,
    );
    if (farFromTraps && farFromBerries) {
      traps.push(candidate);
    }
  }

  if (traps.length < trapCount) {
    const usedTraps = new Set(traps.map(posKey));
    for (const candidate of trapCandidates) {
      if (traps.length >= trapCount) break;
      const key = posKey(candidate);
      if (!usedTraps.has(key)) {
        usedTraps.add(key);
        traps.push(candidate);
      }
    }
  }

  return {
    level: config.level,
    variant,
    rows,
    cols,
    grid,
    start,
    exit,
    berries,
    traps,
    visionRadius,
    theme,
  };
}
