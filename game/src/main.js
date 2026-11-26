// Island Courier — boot and the one loop. Input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between six screens: title, play, paused, leg
// complete, game over and course complete.
//
// ?seed=N fixes the archipelago. ?shot=cover|ring|approach|landed (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LEG_LENGTH, LEGS, SCORE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTerrain } from './terrain.js';
import { createPlane, groundHitDamage, stepPlane } from './plane.js';
import { createMissions } from './rings.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_PAUSED = 'paused';
const SCREEN_LEG = 'leg';
const SCREEN_OVER = 'over';
const SCREEN_WIN = 'win';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const terrain = createTerrain(seed);
const plane = createPlane();
const missions = createMissions(seed);
const audio = createAudio();
const renderer = createRenderer(canvas);
const world = { terrain, plane, missions, score: 0, best: 0 };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

world.best = readBest();

function runShot(name) {
  const scene = stageShot(name, world);
  const overlay = scene.banner
    ? { legTitle: scene.banner.title, legSub: scene.banner.sub, overTitle: scene.banner.title, overSub: scene.banner.sub }
    : {};
  let painted = 0;
  function paint() {
    renderer.draw({ ...world, ...overlay }, scene.screen, 12);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let time = 0;
  let accumulator = 0;
  let last = performance.now();
  let legTitle = '';
  let legSub = '';
  let overTitle = '';
  let overSub = '';
  let winSub = '';

  function startRun() {
    plane.x = 120;
    plane.y = 150;
    plane.speed = 180;
    plane.pitch = 0;
    plane.roll = 0;
    plane.throttle = 0.55;
    plane.heading = 90;
    plane.fuel = 100;
    plane.damage = 0;
    plane.vy = 0;
    plane.crashed = false;
    plane.landed = false;
    missions.legIndex = 0;
    for (const leg of missions.legs) {
      for (const ring of leg.rings) ring.passed = false;
    }
    world.score = 0;
    screen = SCREEN_PLAY;
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    const stick = input.read();
    if (input.action(ACTION_MUTE)) audio.setMuted(!audio.isMuted());
    if (input.action(ACTION_CONFIRM)) audio.unlock();

    if (screen === SCREEN_TITLE) {
      if (input.action(ACTION_CONFIRM)) {
        audio.unlock();
        startRun();
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.action(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        audio.engineOff();
      } else {
        accumulator += dt;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const engineOut = plane.fuel <= 0;
          const vy = stepPlane(plane, stick, engineOut);
          missions.tick(STEP);
          const passed = missions.checkRing(plane);
          if (passed) {
            world.score += SCORE.ring;
            audio.ring();
            renderer.popup('+150', 380, 380);
          }
          const ground = terrain.heightAt(plane.x);
          if (plane.y <= ground + 1) {
            const strip = terrain.stripAt(plane.x);
            if (strip && Math.abs(vy) < 55 && plane.speed > 60 && plane.speed < 260 && !engineOut) {
              // A gentle touchdown on the strip: leg complete.
              plane.y = ground;
              plane.landed = true;
              audio.touchdown();
              audio.legComplete();
              const bonus = missions.legScore(plane.fuel, plane.damage);
              world.score += bonus;
              plane.fuel = 100;
              plane.damage = Math.max(0, plane.damage - 25);
              if (!missions.advance()) {
                screen = SCREEN_WIN;
                winSub = `Final score ${world.score}  •  Best ${Math.max(world.best, world.score)}`;
                if (world.score > world.best) {
                  world.best = world.score;
                  saveBest(world.best);
                }
              } else {
                legTitle = `LEG ${missions.legIndex} COMPLETE`;
                legSub = `+${bonus}  •  Fuel topped up  •  Press Enter for leg ${missions.legIndex + 1}`;
                screen = SCREEN_LEG;
              }
              audio.engineOff();
            } else {
              // Terrain, water or a hard landing: damage, and a crash at 100%.
              plane.y = ground;
              const dealt = strip ? groundHitDamage(vy) : 42;
              plane.damage = Math.min(100, plane.damage + dealt);
              plane.speed *= 0.3;
              audio.crash();
              renderer.burst(380, 470, '#ff8a7a');
              if (plane.damage >= 100) {
                plane.crashed = true;
                overTitle = 'CRASHED';
                overSub = `Score ${world.score}  •  Best ${Math.max(world.best, world.score)}\nPress Enter to fly again`;
                if (world.score > world.best) {
                  world.best = world.score;
                  saveBest(world.best);
                }
                screen = SCREEN_OVER;
                audio.engineOff();
              } else {
                // A survivable scrape: bounce back into the air, hurt.
                plane.y = ground + 26;
                plane.vy = 40;
                plane.pitch = 0.12;
              }
            }
          }
          if (plane.fuel <= 0 && plane.speed < 40 && plane.y <= terrain.heightAt(plane.x) + 2) {
            overTitle = 'OUT OF FUEL';
            overSub = `Score ${world.score}  •  Best ${Math.max(world.best, world.score)}\nPress Enter to fly again`;
            if (world.score > world.best) {
              world.best = world.score;
              saveBest(world.best);
            }
            screen = SCREEN_OVER;
            audio.engineOff();
          }
          if (plane.x >= LEG_LENGTH * LEGS) {
            plane.x = LEG_LENGTH * LEGS;
          }
        }
        if (screen === SCREEN_PLAY) audio.engine(plane.throttle, plane.speed);
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.action(ACTION_PAUSE) || input.action(ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_LEG) {
      if (input.action(ACTION_CONFIRM)) {
        plane.x = missions.current.startX + 120;
        plane.y = 150;
        plane.speed = 180;
        plane.pitch = 0;
        plane.throttle = 0.55;
        plane.landed = false;
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (input.action(ACTION_CONFIRM)) {
        audio.unlock();
        startRun();
      }
    }

    status.textContent =
      screen === SCREEN_TITLE
        ? 'Island Courier. Press Enter to fly.'
        : screen === SCREEN_PLAY
          ? `Leg ${missions.legIndex + 1} of 3, score ${world.score}, fuel ${Math.round(plane.fuel)} percent`
          : screen === SCREEN_PAUSED
            ? 'Paused.'
            : screen === SCREEN_LEG
              ? legTitle
              : screen === SCREEN_OVER
                ? overTitle
                : 'Course complete.';
    renderer.draw(
      { ...world, legTitle, legSub, overTitle, overSub, winSub },
      screen,
      time,
    );
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
