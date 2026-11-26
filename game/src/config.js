// Island Courier — tuning constants. One place for every number the game balances on,
// so a later revision only ever edits this file.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
/** World length in pixels: three legs of 6000 px each. */
export const WORLD_LENGTH = 18000;
export const LEG_LENGTH = 6000;
export const LEGS = 3;
/** Sea level in world units (altitude 0). Terrain height is measured above it. */
export const SEA_LEVEL = 0;

export const PLANE = {
  /** Top speed at full throttle, px/s. */
  maxSpeed: 340,
  /** Speed at idle throttle, px/s. */
  minSpeed: 60,
  /** How fast speed chases its throttle target, px/s^2. */
  accel: 46,
  /** Speed below which the wing stops lifting and the plane sinks. */
  stallSpeed: 150,
  /** Sink rate at a full stall, px/s. */
  stallSink: 130,
  /** Pitch limits, radians (up positive). */
  pitchMax: 0.55,
  /** How fast pitch answers the stick, rad/s. */
  pitchRate: 1.9,
  /** Roll limits, radians; roll is visual and steers the heading. */
  rollMax: 0.65,
  rollRate: 2.4,
  /** Heading drift from bank, degrees per second at full roll and full speed. */
  headingRate: 14,
};

export const FUEL = {
  start: 100,
  /** Burn per second: idle plus throttle share. A leg costs roughly a third. */
  idleBurn: 0.18,
  fullBurn: 0.85,
};

export const DAMAGE = {
  /** Damage from a hard terrain hit, scaled by impact speed. */
  crashBase: 34,
  /** Extra damage per px/s of vertical impact above the gentle threshold. */
  crashPerSpeed: 0.16,
  /** Vertical speed below which a runway touchdown counts as gentle. */
  gentleDescent: 55,
  /** Damage taken for ditching in the sea. */
  ditch: 42,
};

export const SCORE = {
  ring: 150,
  leg: 500,
  /** Bonus per unit of fuel left on landing. */
  fuelBonus: 2,
  /** Bonus per unit of health left on landing. */
  healthBonus: 3,
};

export const RINGS_PER_LEG = 3;
export const RING_RADIUS = 58;
/** A ring counts as passed when the plane is this close to its centre. */
export const RING_CATCH = 46;

export const BEST_KEY = 'island-courier-best';
