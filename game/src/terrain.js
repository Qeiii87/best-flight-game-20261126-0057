// Island Courier — the archipelago. Terrain is a seeded value-noise heightfield over the
// sea, with flat runway strips at each leg boundary. Everything here is pure and
// deterministic: the same seed builds the same islands every run.
import { LEG_LENGTH, LEGS, WORLD_LENGTH } from './config.js';
import { createRandom, smooth } from './random.js';

const NOISE_STEP = 360;
/** Runway strips: one at the start of each leg and one at the finish. */
const STRIP_LENGTH = 460;
const STRIP_HEIGHT = 60;

export function createTerrain(seed) {
  const rng = createRandom(seed ^ 0x9e3779b9);
  // Control heights every NOISE_STEP px, from sea level up to mountain tops.
  const points = [];
  const count = Math.ceil(WORLD_LENGTH / NOISE_STEP) + 2;
  for (let i = 0; i < count; i += 1) {
    const roll = rng.next();
    // Most stretches are low green islands; some rise into mountains.
    points.push(roll < 0.28 ? rng.range(0, 26) : roll < 0.72 ? rng.range(26, 130) : rng.range(130, 250));
  }
  // Sea gaps: a few stretches sink back to open water between islands.
  const gaps = [];
  for (let g = 0; g < 5; g += 1) {
    gaps.push({ at: rng.range(1500, WORLD_LENGTH - 1500), half: rng.range(260, 520) });
  }

  const strips = [];
  for (let leg = 0; leg <= LEGS; leg += 1) {
    const x0 = leg * LEG_LENGTH - STRIP_LENGTH / 2;
    strips.push({ x0, x1: x0 + STRIP_LENGTH, y: STRIP_HEIGHT, leg });
  }

  function rawHeight(x) {
    if (x <= 0) return points[0];
    const fi = x / NOISE_STEP;
    const i = Math.min(Math.floor(fi), points.length - 2);
    const t = smooth(fi - i);
    let h = points[i] + (points[i + 1] - points[i]) * t;
    for (const gap of gaps) {
      const d = Math.abs(x - gap.at) / gap.half;
      if (d < 1) h *= smooth(d);
    }
    return Math.max(0, h);
  }

  function stripAt(x) {
    for (const s of strips) {
      if (x >= s.x0 && x <= s.x1) return s;
    }
    return null;
  }

  function heightAt(x) {
    const strip = stripAt(x);
    if (strip) {
      // Flat runway in the middle, blending out to the island at the edges:
      // at the strip boundary the ground is the island's own height, and 120 px
      // in it is the flat strip, so a landing never meets a hill mid-runway.
      const edge = Math.min(x - strip.x0, strip.x1 - x);
      const blend = smooth(Math.min(1, edge / 120));
      return rawHeight(x) + (strip.y - rawHeight(x)) * blend;
    }
    return rawHeight(x);
  }

  // Palm trees on low ground, seeded once so they never move between runs.
  const palms = [];
  for (let x = 300; x < WORLD_LENGTH; x += 90) {
    const h = rawHeight(x);
    if (h > 12 && h < 110 && rng.next() < 0.5) {
      palms.push({ x, y: h, lean: rng.range(-0.22, 0.22), scale: rng.range(0.8, 1.3) });
    }
  }
  // Clouds drift with time but their seeds are fixed.
  const clouds = [];
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: rng.range(0, WORLD_LENGTH),
      y: rng.range(330, 560),
      scale: rng.range(0.7, 1.9),
      speed: rng.range(4, 11),
    });
  }

  return {
    heightAt,
    stripAt,
    strips,
    palms,
    clouds,
    /** Height of the ground under the plane, in world units above the sea. */
    groundAt(x) {
      return heightAt(x);
    },
  };
}
