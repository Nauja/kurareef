export const GRID_W = 240;
export const GRID_H = 135;

export const MAX_HERBIVORE_POP = 28;
export const MAX_PREDATOR_POP = 7;
export const MAX_ALGAE_NODES = 175;
/** Dissolved nutrients always drifting through; anything above comes from the food web. */
export const BASE_NUTRIENTS = 28;
export const MAX_NUTRIENTS = 56;
export const MIN_PLANKTON = 4;
export const MAX_PLANKTON = 24;
export const MAX_BRANCH_DEPTH = 13;
export const MAX_PULSE_WAVES = 45;
export const HISTORY_LENGTH = 84;

// Swimming area, in grid pixels.
export const SURFACE_LIMIT = 14;
export const FLOOR_LIMIT = GRID_H - 20;
export const LEFT_LIMIT = 10;
export const RIGHT_LIMIT = GRID_W - 10;
