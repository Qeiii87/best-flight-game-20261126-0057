// Island Courier — the renderer. One frame paints the sky, sun, clouds, sea, islands,
// runway, rings, the plane and the HUD, then the screen overlays. All art is drawn
// with the canvas API: no images ship with the game, so nothing loads over the network.
import { VIEW } from './config.js';
import { drawPlane } from './plane.js';
import { drawHud } from './hud.js';

const PLANE_SCREEN_X = 380;
const PLANE_SCREEN_Y = 470;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);
  const particles = [];
  const popups = [];

  function sky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#2f6fb4');
    g.addColorStop(0.45, '#7db8e8');
    g.addColorStop(0.72, '#cfe8f7');
    g.addColorStop(1, '#eef7fd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun with a warm glow, fixed in the sky.
    const sx = 1060;
    const sy = 96;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 220, 130, 0.45)');
    glow.addColorStop(1, 'rgba(255, 220, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function clouds(terrain, camX, planeY, time) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    // Clouds are spread over the whole world and drift at a third of the camera
    // speed, so the sky stays varied without crowding any one frame.
    const span = 18800;
    for (const c of terrain.clouds) {
      const sx = (((c.x - camX * 0.32) % span) + span) % span - 400;
      const sy = PLANE_SCREEN_Y + (planeY - c.y) - 40;
      if (sy < -60 || sy > VIEW.height + 60) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.ellipse(0, 0, 52, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(-38, 8, 34, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(38, 8, 36, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(-14, -10, 30, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(16, -9, 28, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(0, -13, 34, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(-8, 10, 38, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(10, 10, 38, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function sea(planeY, time) {
    const seaY = PLANE_SCREEN_Y + planeY;
    if (seaY >= VIEW.height) return;
    const g = ctx.createLinearGradient(0, Math.max(0, seaY), 0, VIEW.height);
    g.addColorStop(0, '#2f8fc9');
    g.addColorStop(1, '#155a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.max(0, seaY), VIEW.width, VIEW.height - Math.max(0, seaY));
    // Sun glitter and wave lines on the water.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const wx = ((i * 173 + time * 22) % (VIEW.width + 120)) - 60;
      const wy = seaY + 14 + i * 9;
      if (wy > VIEW.height - 8) continue;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 18, wy - 4, wx + 40, wy);
      ctx.stroke();
    }
  }

  function groundY(worldY, planeY) {
    return PLANE_SCREEN_Y + (planeY - worldY);
  }

  function terrain(terrainObj, camX, planeY) {
    // Terrain polygon, sampled every 4 screen pixels.
    ctx.beginPath();
    ctx.moveTo(0, VIEW.height);
    for (let sx = 0; sx <= VIEW.width; sx += 4) {
      const h = terrainObj.heightAt(camX + sx);
      ctx.lineTo(sx, groundY(h, planeY));
    }
    ctx.lineTo(VIEW.width, VIEW.height);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 380, 0, VIEW.height);
    g.addColorStop(0, '#7fae5a');
    g.addColorStop(0.45, '#4f8a44');
    g.addColorStop(0.75, '#8a6b46');
    g.addColorStop(1, '#5d4630');
    ctx.fillStyle = g;
    ctx.fill();
    // Sandy rim where the island meets the sea.
    ctx.strokeStyle = 'rgba(240, 220, 160, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let sx = 0; sx <= VIEW.width; sx += 4) {
      const h = terrainObj.heightAt(camX + sx);
      const gy = groundY(h, planeY);
      if (h < 14) {
        if (sx === 0) ctx.moveTo(sx, gy);
        else ctx.lineTo(sx, gy);
      }
    }
    ctx.stroke();
    // Palm trees.
    for (const palm of terrainObj.palms) {
      const sx = palm.x - camX;
      if (sx < -40 || sx > VIEW.width + 40) continue;
      const gy = groundY(terrainObj.heightAt(palm.x), planeY);
      ctx.save();
      ctx.translate(sx, gy);
      ctx.scale(palm.scale, palm.scale);
      ctx.rotate(palm.lean);
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3, -14, 6, -26);
      ctx.stroke();
      ctx.strokeStyle = '#2f7a3d';
      ctx.lineWidth = 2.5;
      for (let f = 0; f < 5; f += 1) {
        const a = -Math.PI * (0.15 + f * 0.18);
        ctx.beginPath();
        ctx.moveTo(6, -26);
        ctx.quadraticCurveTo(6 + Math.cos(a) * 12, -26 + Math.sin(a) * 8, 6 + Math.cos(a) * 20, -26 + Math.sin(a) * 14);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function runways(terrainObj, camX, planeY) {
    for (const strip of terrainObj.strips) {
      const x0 = strip.x0 - camX;
      const x1 = strip.x1 - camX;
      if (x1 < -80 || x0 > VIEW.width + 80) continue;
      const gy = groundY(strip.y, planeY);
      // Tarmac.
      ctx.fillStyle = '#3a3f46';
      ctx.fillRect(x0, gy - 6, x1 - x0, 12);
      ctx.fillStyle = '#f5f5f5';
      for (let x = x0 + 18; x < x1 - 18; x += 46) {
        ctx.fillRect(x, gy - 1.5, 26, 3);
      }
      // Edge lights.
      for (let x = x0 + 8; x < x1; x += 52) {
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath();
        ctx.arc(x, gy - 10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Windsock on a pole.
      const wx = x1 - 30;
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, gy - 6);
      ctx.lineTo(wx, gy - 42);
      ctx.stroke();
      ctx.fillStyle = '#ff7a3d';
      ctx.beginPath();
      ctx.moveTo(wx, gy - 42);
      ctx.lineTo(wx + 22, gy - 38);
      ctx.lineTo(wx, gy - 34);
      ctx.closePath();
      ctx.fill();
      // A small hangar at the far end.
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(x0 + 10, gy - 34, 64, 28);
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.moveTo(x0 + 10, gy - 34);
      ctx.quadraticCurveTo(x0 + 42, gy - 52, x0 + 74, gy - 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2f6fb4';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const labelX = Math.max(70, Math.min(VIEW.width - 70, x0 + (x1 - x0) / 2));
      ctx.fillText('ISLAND AIR', labelX, gy + 26);
    }
  }

  function rings(missions, camX, planeY, time) {
    for (const leg of missions.legs) {
      for (const ring of leg.rings) {
        const sx = ring.x - camX;
        if (sx < -120 || sx > VIEW.width + 120) continue;
        const sy = groundY(ring.y, planeY);
        const isNext = missions.nextRing() === ring;
        // A missed ring fades to grey; the next ring glows and carries its label.
        const glow = ring.passed ? 'rgba(125, 255, 154, 0.9)' : ring.missed ? 'rgba(160, 160, 160, 0.4)' : isNext ? 'rgba(255, 179, 71, 0.95)' : 'rgba(255, 179, 71, 0.55)';
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = ring.passed ? 10 : ring.missed ? 0 : 22;
        ctx.strokeStyle = ring.passed ? '#7dff9a' : ring.missed ? '#9aa0a3' : '#ffb347';
        ctx.lineWidth = ring.passed ? 4 : 6;
        ctx.globalAlpha = ring.passed ? 0.45 + ring.flash * 0.5 : ring.missed ? 0.35 : 1;
        ctx.beginPath();
        ctx.ellipse(sx, sy, ring.radius, ring.radius * 0.92, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (isNext && Math.floor(time * 2) % 2 === 0) {
          ctx.fillStyle = '#ffb347';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('NEXT RING', sx, sy - ring.radius - 14);
        }
        if (ring.passed) {
          ctx.fillStyle = '#7dff9a';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✓', sx, sy + 5);
        }
      }
    }
  }

  function exhaust(plane, camX, time) {
    if (plane.throttle < 0.25 || plane.crashed) return;
    for (let i = 0; i < 2; i += 1) {
      particles.push({
        x: PLANE_SCREEN_X - 34 - Math.random() * 8,
        y: PLANE_SCREEN_Y + 4 + (Math.random() - 0.5) * 6,
        vx: -90 - plane.speed * 0.25,
        vy: 12,
        life: 0.5,
        max: 0.5,
        size: 3 + Math.random() * 3,
      });
    }
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.fillStyle = `rgba(230, 230, 230, ${0.5 * (p.life / p.max)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - p.life / p.max)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPopups(dt) {
    ctx.textAlign = 'center';
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      p.y -= 26 * dt;
      ctx.fillStyle = `rgba(255, 210, 122, ${Math.min(1, p.life / 0.4)})`;
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText(p.text, p.x, p.y);
    }
  }

  function banner(title, sub, color = '#f2f7ff') {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 330);
    ctx.fillStyle = '#d7e6f5';
    ctx.font = '400 21px system-ui, sans-serif';
    const lines = sub.split('\n');
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 378 + i * 32);
    });
  }

  return {
    draw(state, screen, time) {
      const { terrain: terrainObj, plane, missions } = state;
      const camX = Math.max(0, plane.x - PLANE_SCREEN_X);
      const planeY = plane.y;
      sky(time);
      clouds(terrainObj, camX, planeY, time);
      sea(planeY, time);
      terrain(terrainObj, camX, planeY);
      runways(terrainObj, camX, planeY);
      rings(missions, camX, planeY, time);
      exhaust(plane, camX, time);
      drawParticles(1 / 60);
      drawPlane(ctx, PLANE_SCREEN_X, PLANE_SCREEN_Y, plane, time);
      drawPopups(1 / 60);
      drawHud(ctx, { ...state, time });

      if (screen === 'title') {
        ctx.fillStyle = 'rgba(8, 14, 24, 0.45)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd27a';
        ctx.font = '700 64px system-ui, sans-serif';
        ctx.fillText('ISLAND COURIER', VIEW.width / 2, 250);
        ctx.fillStyle = '#f2f7ff';
        ctx.font = '400 24px system-ui, sans-serif';
        ctx.fillText('A bush-pilot cargo run across the archipelago', VIEW.width / 2, 296);
        ctx.font = '400 19px system-ui, sans-serif';
        ctx.fillStyle = '#d7e6f5';
        ctx.fillText('Fly through the rings, then land gently on each airstrip.', VIEW.width / 2, 350);
        ctx.fillText('↑ ↓ pitch   ← → bank   W / S throttle   P pause   M mute', VIEW.width / 2, 388);
        ctx.fillText('Watch the fuel — a dry tank means gliding home.', VIEW.width / 2, 424);
        if (state.best > 0) {
          ctx.fillStyle = '#ffd27a';
          ctx.font = '700 20px system-ui, sans-serif';
          ctx.fillText(`BEST SCORE  ${state.best}`, VIEW.width / 2, 472);
        }
        if (Math.floor(time * 1.4) % 2 === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 24px system-ui, sans-serif';
          ctx.fillText('PRESS ENTER TO FLY', VIEW.width / 2, 540);
        }
      } else if (screen === 'paused') {
        banner('PAUSED', 'Press P to keep flying');
      } else if (screen === 'leg') {
        banner(state.legTitle, state.legSub, '#7dff9a');
      } else if (screen === 'over') {
        banner(state.overTitle, state.overSub, '#ff8a7a');
      } else if (screen === 'win') {
        banner('COURSE COMPLETE!', state.winSub, '#7dff9a');
      }
    },
    popup(text, x, y) {
      popups.push({ text, x, y, life: 1.1 });
    },
    burst(x, y, color) {
      for (let i = 0; i < 26; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 160;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.7,
          max: 0.7,
          size: 3 + Math.random() * 4,
        });
      }
    },
  };
}
