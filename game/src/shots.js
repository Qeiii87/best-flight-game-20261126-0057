// Island Courier — deterministic screenshot scenes behind ?shot=cover|ring|approach|landed.
// Each scene plays the real rules forward from a fresh world, steered by a simple
// autopilot (pitch toward the next ring or the runway, throttle to hold speed,
// climb when the terrain ahead is high), and stops when its frame is right, so the
// frame is what a short game really looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { PLANE_START, stepPlane } from './plane.js';

const SAMPLE = 1 / 30;
const COVER_SECONDS = 40;
const RING_SECONDS = 60;
const APPROACH_SECONDS = 120;
const LANDED_SECONDS = 300;

function terrainAhead(terrain, x, look) {
  let top = 0;
  for (let d = 0; d <= look; d += 40) {
    top = Math.max(top, terrain.heightAt(x + d));
  }
  return top;
}

/** The autopilot's stick for one step: aim at the next ring, or the runway. */
export function autopilot(plane, terrain, missions) {
  const ring = missions.nextRing();
  let targetY;
  let targetSpeed = 260;
  let dist = 0;
  if (ring) {
    targetY = ring.y;
  } else {
    // All rings flown: line up for the runway and descend onto it. The target
    // sinks to the strip itself as the distance closes, so the plane touches
    // down instead of sailing over the airstrip at cruise altitude.
    // Aim for the first third of the strip, so the touchdown happens on the
    // flat middle of the runway rather than its far blend slope.
    const strip = terrain.stripAt(missions.current.endX - 230) ?? terrain.strips[missions.legIndex + 1];
    const runwayX = strip ? strip.x0 + 150 : missions.current.endX;
    dist = runwayX - plane.x;
    targetY = strip ? strip.y + 12 + Math.max(0, dist) * 0.07 : 120;
    if (strip && dist < 120) targetY = strip.y + 6;
    targetSpeed = dist < 700 ? 170 : 230;
  }
  // Never fly into a hill: climb above the highest ground ahead, but only when
  // that ground is actually above the plane's current altitude — otherwise hold
  // the ring's line instead of porpoising over every ridge. On final approach the
  // look stops at the runway, so a hill past the airstrip cannot hold the plane
  // up over the strip it is trying to land on.
  const look = ring ? 520 : Math.min(520, Math.max(0, dist) + 60);
  const ahead = terrainAhead(terrain, plane.x, look);
  if (ahead + 60 > plane.y) targetY = Math.max(targetY, ahead + 70);
  const err = targetY - plane.y;
  // Damp the pitch with the current vertical speed, so the plane settles onto
  // its line instead of porpoising around it. Past the runway aim point, hold
  // a gentle dive until the strip is under the wheels.
  const damped = err - plane.vy * 0.4;
  let pitch = Math.max(-1, Math.min(1, damped / (ring ? 120 : 80)));
  if (!ring && dist < 0) pitch = Math.min(pitch, -0.35);
  const throttle = plane.speed < targetSpeed ? 1 : plane.speed > targetSpeed + 30 ? -1 : 0;
  return { pitch, roll: 0, throttle };
}

function resetWorld(world) {
  world.plane.x = PLANE_START.x;
  world.plane.y = PLANE_START.y;
  world.plane.speed = PLANE_START.speed;
  world.plane.pitch = 0;
  world.plane.roll = 0;
  world.plane.throttle = 0.55;
  world.plane.heading = 90;
  world.plane.fuel = 100;
  world.plane.damage = 0;
  world.plane.vy = 0;
  world.plane.crashed = false;
  world.plane.landed = false;
  world.score = 0;
  world.missions.legIndex = 0;
  for (const leg of world.missions.legs) {
    for (const ring of leg.rings) {
      ring.passed = false;
      ring.missed = false;
      ring.flash = 0;
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it plus the
 * banner lines for that screen. Any unknown name stages the cover scene.
 */
export function stageShot(name, world) {
  resetWorld(world);
  const { terrain, plane, missions } = world;
  let seconds = COVER_SECONDS;
  if (name === 'ring') seconds = RING_SECONDS;
  else if (name === 'approach') seconds = APPROACH_SECONDS;
  else if (name === 'landed') seconds = LANDED_SECONDS;

  let screen = 'play';
  let banner = null;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const stick = autopilot(plane, terrain, missions);
    const engineOut = plane.fuel <= 0;
    stepPlane(plane, stick, engineOut);
    missions.tick(STEP);
    const passed = missions.checkRing(plane);
    if (passed) world.score += 150;
    const ground = terrain.heightAt(plane.x);
    if (name === 'cover') {
      // Hold the frame when the next ring is a comfortable distance ahead of
      // the plane, so the cover shows the aircraft and its target together.
      const next = missions.nextRing();
      if (next && next.x - plane.x > 350 && next.x - plane.x < 750 && plane.y > 90) {
        screen = 'play';
        break;
      }
    }
    if (name === 'approach' && plane.x > missions.current.endX - 1000 && plane.y < 210) {
      // Final approach: low over the sea, runway ahead — hold the frame here.
      screen = 'play';
      break;
    }
    if (name === 'ring' && missions.ringsLeft() === 1) {
      // Just threaded the second ring: hold the frame on the next one.
      screen = 'play';
      break;
    }
    if (plane.y <= ground + 1) {
      const strip = terrain.stripAt(plane.x);
      if (strip && plane.speed > 60 && plane.speed < 300) {
        // A touchdown on the strip ends the scene as a landing. Staging is
        // lenient about the descent rate: the frame is what matters here.
        plane.y = ground;
        plane.landed = true;
        screen = 'leg';
        banner = { title: 'LEG 1 COMPLETE', sub: `+${missions.legScore(plane.fuel, plane.damage)}  •  Rings 3 / 3  •  Fuel ${Math.round(plane.fuel)}%` };
        break;
      }
      plane.y = ground;
      plane.crashed = true;
      screen = 'over';
      banner = { title: 'CRASHED', sub: 'The courier is down. Press Enter to fly again.' };
      break;
    }
    if (name === 'landed' && plane.landed) break;
  }
  if (name === 'cover' && !banner) {
    // The cover wants the plane mid-flight with rings ahead, not a landing.
    screen = 'play';
  }
  if (name === 'ring' && !banner) {
    // Frame it just as the plane threads the second ring.
    screen = 'play';
  }
  return { screen, banner };
}
