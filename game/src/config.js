// Desert Mirage — level definitions, palette and tuning.
// One file, one job: every number that shapes difficulty lives here.
export const LEVELS = [
  { cols: 11, rows: 11, scarabs: 3, quicksand: 4, oases: 2, drifts: 2, shiftEvery: 10, water: 100, seed: 1201, note: 'Level 1 — Learn the dunes. Three scarabs wake the pyramid.' },
  { cols: 13, rows: 13, scarabs: 3, quicksand: 6, oases: 2, drifts: 3, shiftEvery: 9, water: 100, seed: 1202, note: 'Level 2 — The sand starts to move. Watch the shift counter.' },
  { cols: 15, rows: 15, scarabs: 4, quicksand: 8, oases: 3, drifts: 3, shiftEvery: 8, water: 100, seed: 1203, note: 'Level 3 — Quicksand thickens. An oasis is never wasted.' },
  { cols: 17, rows: 15, scarabs: 4, quicksand: 10, oases: 3, drifts: 4, shiftEvery: 8, water: 100, seed: 1204, note: 'Level 4 — Longer corridors, restless dunes.' },
  { cols: 19, rows: 17, scarabs: 5, quicksand: 12, oases: 3, drifts: 4, shiftEvery: 7, water: 100, seed: 1205, note: 'Level 5 — Five scarabs. Every wrong turn costs water.' },
  { cols: 21, rows: 19, scarabs: 5, quicksand: 14, oases: 4, drifts: 5, shiftEvery: 6, water: 100, seed: 1206, note: 'Level 6 — The great mirage. The dunes shift almost every breath.' },
];

export const PALETTE = {
  sand: '#e8c98a',
  sandLight: '#f4ddab',
  sandDark: '#c9a45c',
  wall: '#a67c3b',
  wallTop: '#c99a52',
  wallShade: '#7d5a26',
  quicksand: '#b98a3e',
  oasis: '#2e9db4',
  oasisDeep: '#17708a',
  palm: '#3f8a4a',
  gold: '#ffd23f',
  goldDeep: '#d99a16',
  pyramid: '#f7b731',
  player: '#fff3d6',
  hat: '#8a5a1e',
  drift: '#d9b36a',
  driftShade: '#a8842f',
  ink: '#4a2f0e',
  panel: '#2b1c0a',
};

export const TUNING = {
  slideMs: 140,
  shiftMs: 420,
  clickStepMs: 130,
  hintPenaltyMs: 5000,
  revealRadius: 2,
  waterPerStep: 1,
  waterPerQuicksand: 3,
  oasisRestore: 45,
};
