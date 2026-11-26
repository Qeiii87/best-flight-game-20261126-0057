// Island Courier — the bush plane: throttle, pitch, lift, stall, fuel and damage.
// The physics are deliberately readable: speed chases the throttle, pitch trades speed
// for climb, and below the stall speed the wing gives up and the plane sinks.
import { DAMAGE, FUEL, PLANE, STEP } from './config.js';

export const PLANE_START = { x: 120, y: 150, speed: 180, pitch: 0, roll: 0, throttle: 0.55 };

export function createPlane() {
  return {
    x: PLANE_START.x,
    y: PLANE_START.y,
    speed: PLANE_START.speed,
    pitch: PLANE_START.pitch,
    roll: PLANE_START.roll,
    throttle: PLANE_START.throttle,
    heading: 90,
    fuel: FUEL.start,
    damage: 0,
    vy: 0,
    crashed: false,
    landed: false,
  };
}

/**
 * Advance the plane one fixed step. `stick` is { pitch: -1..1, roll: -1..1,
 * throttle: -1..1 } and `engineOut` is true when the tank is dry. Returns the
 * vertical speed for the caller to judge landings and impacts.
 */
export function stepPlane(plane, stick, engineOut) {
  if (plane.crashed) return 0;
  const dt = STEP;
  // Throttle answers the stick in small steps so it feels like a lever, not a switch.
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + stick.throttle * dt * 0.9));
  const targetSpeed = engineOut ? 0 : PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  const pull = Math.max(-PLANE.accel, Math.min(PLANE.accel, targetSpeed - plane.speed));
  plane.speed += pull * dt;
  plane.speed = Math.max(0, plane.speed);

  plane.pitch += stick.pitch * PLANE.pitchRate * dt;
  plane.pitch = Math.max(-PLANE.pitchMax, Math.min(PLANE.pitchMax, plane.pitch));
  plane.roll += stick.roll * PLANE.rollRate * dt;
  plane.roll = Math.max(-PLANE.rollMax, Math.min(PLANE.rollMax, plane.roll));
  plane.heading = (plane.heading + plane.roll * PLANE.headingRate * dt * (plane.speed / PLANE.maxSpeed) + 360) % 360;

  // Lift grows with speed; below the stall the plane sinks no matter the pitch.
  // Pitch up (positive) climbs: the climb term follows sin(pitch).
  const lift = Math.max(0, Math.min(1, plane.speed / (PLANE.stallSpeed + 40)));
  const climb = Math.sin(plane.pitch) * plane.speed * lift;
  const sink = (1 - lift) * PLANE.stallSink;
  plane.vy = climb - sink;
  plane.y += plane.vy * dt;
  plane.x += plane.speed * Math.cos(plane.pitch) * dt;
  if (plane.y < 2) plane.y = 2;

  if (!engineOut) {
    plane.fuel -= (FUEL.idleBurn + plane.throttle * FUEL.fullBurn) * dt;
    if (plane.fuel <= 0) plane.fuel = 0;
  }
  return plane.vy;
}

/** Damage from hitting the ground at the given vertical speed. Returns the damage dealt. */
export function groundHitDamage(vy) {
  const impact = Math.abs(vy);
  return Math.round(DAMAGE.crashBase + Math.max(0, impact - 40) * DAMAGE.crashPerSpeed);
}

export function drawPlane(ctx, screenX, screenY, plane, time) {
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(-plane.pitch * 0.8 + plane.roll * 0.12);
  // A touch larger than life so the aircraft reads at a glance in a screenshot.
  ctx.scale(1.2, 1.2);
  // Shadow of the bank: a slight squash when rolled hard reads as a turn.
  const squash = 1 - Math.abs(plane.roll) * 0.12;
  ctx.scale(1, squash);
  // Tail.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-36, -12);
  ctx.lineTo(-30, -2);
  ctx.closePath();
  ctx.fill();
  // Fuselage: a warm red bush plane with a cream stripe.
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7e8c9';
  ctx.fillRect(-14, -3, 34, 5);
  // Cabin window, lit.
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath();
  ctx.ellipse(8, -4, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a2a26';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Wing: the far wing peeks above the fuselage when banked.
  ctx.fillStyle = '#a93226';
  ctx.fillRect(-8, -13, 22, 5);
  // Propeller: a spinning blur plus two blades that flicker with time.
  ctx.fillStyle = 'rgba(40, 40, 40, 0.35)';
  ctx.beginPath();
  ctx.ellipse(32, 0, 4, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c2c2c';
  ctx.lineWidth = 3;
  const a = time * 28;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32 + Math.cos(a) * 13, Math.sin(a) * 13);
  ctx.moveTo(32, 0);
  ctx.lineTo(32 - Math.cos(a) * 13, -Math.sin(a) * 13);
  ctx.stroke();
  // Navigation lights: red on the left wingtip, green on the right.
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath();
  ctx.arc(-8, -11, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2dff5e';
  ctx.beginPath();
  ctx.arc(14, -11, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
