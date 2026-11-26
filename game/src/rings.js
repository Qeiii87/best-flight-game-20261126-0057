// Island Courier — the missions. Each leg asks the pilot to thread three glowing rings
// and then land on the next airstrip. Rings and legs are seeded, so every seed flies
// the same course; the pilot's line through them is what changes.
import { LEG_LENGTH, LEGS, RING_RADIUS, RINGS_PER_LEG, SCORE } from './config.js';
import { createRandom } from './random.js';

export function createMissions(seed) {
  const rng = createRandom(seed ^ 0x51ab3c);
  const legs = [];
  for (let leg = 0; leg < LEGS; leg += 1) {
    const base = leg * LEG_LENGTH;
    const rings = [];
    for (let r = 0; r < RINGS_PER_LEG; r += 1) {
      const x = base + 1800 + r * 1400 + rng.range(-160, 160);
      rings.push({
        x,
        y: rng.range(150, 330),
        radius: RING_RADIUS,
        passed: false,
        missed: false,
        flash: 0,
      });
    }
    legs.push({
      index: leg,
      startX: base,
      endX: base + LEG_LENGTH,
      runwayX: base + LEG_LENGTH,
      rings,
    });
  }
  return {
    legs,
    legIndex: 0,
    get current() {
      return legs[this.legIndex];
    },
    /** Rings still to fly in the current leg. */
    ringsLeft() {
      return this.current.rings.filter((r) => !r.passed && !r.missed).length;
    },
    /** The next ring the pilot should aim for, or null when the leg is all rings. */
    nextRing() {
      return this.current.rings.find((r) => !r.passed && !r.missed) ?? null;
    },
    /** Check the plane against the next ring. Returns the ring passed, or null. */
    checkRing(plane) {
      const ring = this.nextRing();
      if (!ring) return null;
      // A ring left behind is missed: the course only flies forward.
      if (ring.x < plane.x - 40) {
        ring.missed = true;
        return this.checkRing(plane);
      }
      const dx = plane.x - ring.x;
      const dy = plane.y - ring.y;
      // The hoop is RING_RADIUS wide: crossing its x within the hoop counts.
      if (Math.abs(dx) < 30 && Math.abs(dy) < RING_RADIUS + 8) {
        ring.passed = true;
        ring.flash = 1;
        return ring;
      }
      return null;
    },
    /** Score for finishing a leg, with landing bonuses for fuel and health. */
    legScore(fuel, damage) {
      return SCORE.leg + Math.round(fuel * SCORE.fuelBonus) + Math.round((100 - damage) * SCORE.healthBonus);
    },
    /** Move on to the next leg. Returns false when the course is finished. */
    advance() {
      if (this.legIndex + 1 >= LEGS) return false;
      this.legIndex += 1;
      return true;
    },
    finished() {
      return this.legIndex >= LEGS - 1 && this.ringsLeft() === 0;
    },
    /** Fade ring flashes so the glow does not linger. */
    tick(dt) {
      for (const leg of legs) {
        for (const ring of leg.rings) {
          if (ring.flash > 0) ring.flash = Math.max(0, ring.flash - dt * 2.2);
        }
      }
    },
  };
}
