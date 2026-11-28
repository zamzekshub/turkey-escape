// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat autumn shapes (a running turkey, a chasing farmer, knives, ovens, fences,
// corn, haystacks and the forest gate), canvas text for the HUD and the panels. Text that
// holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FARMER, FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_GATE, KIND_GOLD, KIND_HAY, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 800, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const distanceLabel = cachedLabel('Distance ');
  let skyGradient = null;
  let groundGradient = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGradient.addColorStop(0, PALETTE.skyTop);
    skyGradient.addColorStop(1, PALETTE.skyBottom);
    groundGradient = context.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    groundGradient.addColorStop(0, PALETTE.groundTop);
    groundGradient.addColorStop(1, PALETTE.ground);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** A falling carving knife, point down: a flat blade over a brown handle, as wide as its box. */
  function drawKnife(item) {
    const handle = item.height * 0.35;
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
  }

  /** A brick oven with a fire mouth: jump it, never stand in it. */
  function drawOven(item) {
    context.fillStyle = PALETTE.ovenBrick;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = '#6e3524';
    context.fillRect(item.x, item.y, item.width, 8);
    const flick = Math.sin(item.x * 0.05 + performance.now() / 90) * 4;
    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.moveTo(item.x + 10, item.y + item.height);
    context.lineTo(item.x + 10, item.y + 26);
    context.quadraticCurveTo(item.x + item.width / 2, item.y + 10 + flick, item.x + item.width - 10, item.y + 26);
    context.lineTo(item.x + item.width - 10, item.y + item.height);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenFireCore;
    context.beginPath();
    context.moveTo(item.x + 24, item.y + item.height);
    context.lineTo(item.x + 24, item.y + 38);
    context.quadraticCurveTo(item.x + item.width / 2, item.y + 28 + flick, item.x + item.width - 24, item.y + 38);
    context.lineTo(item.x + item.width - 24, item.y + item.height);
    context.closePath();
    context.fill();
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y + 8, item.width, 8);
    context.fillRect(item.x, item.y + 26, item.width, 8);
    context.fillRect(item.x + 6, item.y, 10, item.height);
    context.fillRect(item.x + item.width - 16, item.y, 10, item.height);
  }

  function drawCorn(item, gold) {
    if (gold) {
      context.fillStyle = PALETTE.goldCorn;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width * 0.75, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = gold ? '#fff3b0' : PALETTE.corn;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width * 0.32, item.height * 0.48, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(item.x + 2, item.y + item.height - 4);
    context.lineTo(item.x + item.width / 2, item.y + item.height * 0.4);
    context.lineTo(item.x + item.width - 2, item.y + item.height - 4);
    context.closePath();
    context.fill();
  }

  function drawHaystack(item) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(item.x, item.y + item.height);
    context.quadraticCurveTo(item.x + item.width / 2, item.y - 14, item.x + item.width, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.width * 0.3, item.y + item.height * 0.55);
    context.lineTo(item.x + item.width * 0.7, item.y + item.height * 0.55);
    context.moveTo(item.x + item.width * 0.22, item.y + item.height * 0.8);
    context.lineTo(item.x + item.width * 0.78, item.y + item.height * 0.8);
    context.stroke();
  }

  function drawGate(item) {
    context.fillStyle = PALETTE.gate;
    context.fillRect(item.x, item.y, 12, item.height);
    context.fillRect(item.x + item.width - 12, item.y, 12, item.height);
    context.fillRect(item.x, item.y, item.width, 14);
    context.fillStyle = PALETTE.gateSign;
    context.fillRect(item.x + 8, item.y + 26, item.width - 16, 34);
    text('FOREST', item.x + item.width / 2, item.y + 50, 15, PALETTE.text, 'center');
    context.fillStyle = PALETTE.safe;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height - 18, 10, 0, Math.PI * 2);
    context.fill();
  }

  /** The turkey: a flat brown body under a fan of five tail feathers, a small head, a red
   * wattle and legs that run. `phase` drives the leg cycle. */
  function drawTurkey(player, phase) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const legSwing = player.onGround ? Math.sin(phase) * 10 : 8;
    context.strokeStyle = PALETTE.leg;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 8, base - 8);
    context.lineTo(cx - 8 + legSwing, base + 2);
    context.moveTo(cx + 8, base - 8);
    context.lineTo(cx + 8 - legSwing, base + 2);
    context.stroke();
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI * (0.15 + index * 0.175);
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.ellipse(
        cx + Math.cos(angle) * 26, base - 14 + Math.sin(angle) * 26,
        12, 24, angle + Math.PI / 2, 0, Math.PI * 2,
      );
      context.fill();
    }
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 16, player.width * 0.34, player.height * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyWing;
    context.beginPath();
    context.ellipse(cx - 4, base - 14, 14, 10, -0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(cx + 20, base - 44, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 28, base - 46);
    context.lineTo(cx + 40, base - 42);
    context.lineTo(cx + 28, base - 38);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.fillRect(cx + 26, base - 36, 6, 10);
    context.fillStyle = '#1a1210';
    context.beginPath();
    context.arc(cx + 23, base - 47, 2, 0, Math.PI * 2);
    context.fill();
  }

  /** The farmer, chasing from the left: a hat, a red face, overalls and long strides. */
  function drawFarmer(x, phase) {
    const base = FIELD.groundY;
    const legSwing = Math.sin(phase) * 12;
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 24, base - 52);
    context.lineTo(x + 24 + legSwing, base);
    context.moveTo(x + 40, base - 52);
    context.lineTo(x + 40 - legSwing, base);
    context.stroke();
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 12, base - 92, 44, 44);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 16, base - 56, 36, 56);
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 34, base - 104, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x + 16, base - 122, 36, 8);
    context.fillRect(x + 22, base - 138, 24, 18);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x + 38, base - 106, 2.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x + 52, base - 84);
    context.lineTo(x + 74, base - 66 + legSwing * 0.5);
    context.stroke();
  }

  function drawBackdrop(state) {
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1050, 110, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cloud;
    const drift = (state.distance * 0.05) % 1400;
    for (let index = 0; index < 3; index += 1) {
      const cx = ((index * 480 + 200 - drift) % 1400 + 1400) % 1400 - 60;
      context.beginPath();
      context.ellipse(cx, 90 + index * 46, 70, 18, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 560);
    context.quadraticCurveTo(320, 470, 700, 540);
    context.quadraticCurveTo(1000, 590, 1280, 520);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.barn;
    context.fillRect(80, 480, 150, 184);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(70, 482);
    context.lineTo(155, 430);
    context.lineTo(240, 482);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, 620);
    context.quadraticCurveTo(420, 580, 820, 616);
    context.quadraticCurveTo(1080, 640, 1280, 606);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = groundGradient;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
  }

  function drawField(state) {
    drawBackdrop(state);
    const items = state.entities;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, false);
      else if (item.kind === KIND_GOLD) drawCorn(item, true);
      else if (item.kind === KIND_KNIFE) drawKnife(item);
      else if (item.kind === KIND_OVEN) drawOven(item);
      else if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_HAY) drawHaystack(item);
      else if (item.kind === KIND_GATE) drawGate(item);
    }

    // The farmer, closing in from the left as the gap shrinks.
    const gap = state.farmerGap;
    if (gap < 420) {
      const farmerX = state.player.x - gap - 70;
      drawFarmer(Math.max(-20, farmerX), state.player.runPhase * 1.4);
    }

    const player = state.player;
    if (!player.hidden && (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1)) {
      drawTurkey(player, player.runPhase);
    }
    // Hidden: the haystack it crouches in is drawn over it.
    if (player.hidden) {
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        if (item.active && item.kind === KIND_HAY && Math.abs(item.x + item.width / 2 - (player.x + player.width / 2)) < 90) {
          drawHaystack(item);
          break;
        }
      }
    }

    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;

    // A red pulse at the edges while the farmer is about to catch the turkey.
    if (gap < FARMER.alarmGap && !state.over && !state.escaped) {
      const pulse = 0.12 + 0.08 * Math.sin(state.elapsed * 8);
      context.fillStyle = `rgba(255, 60, 40, ${pulse})`;
      context.fillRect(0, 0, FIELD.width, 18);
      context.fillRect(0, FIELD.height - 18, FIELD.width, 18);
      context.fillRect(0, 0, 18, FIELD.height);
    }
  }

  function drawHud(state, stageName, progress) {
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 16, 30, PALETTE.text, 'left');
    text(distanceLabel(Math.floor(state.distance)), 24, 52, 20, PALETTE.muted, 'left');
    // Stage and the run to its gate.
    text(stageName, FIELD.width / 2, 16, 26, PALETTE.text, 'center');
    context.fillStyle = '#00000055';
    context.fillRect(FIELD.width / 2 - 160, 50, 320, 12);
    context.fillStyle = PALETTE.safe;
    context.fillRect(FIELD.width / 2 - 160, 50, 320 * progress, 12);
    // Lives as hearts.
    for (let life = 0; life < LIVES; life += 1) {
      const x = FIELD.width - 24 - (LIVES - life) * 34;
      context.fillStyle = life < state.lives ? PALETTE.wattle : '#00000055';
      context.beginPath();
      context.arc(x, 26, 9, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(x + 13, 26, 9, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(x - 7, 30);
      context.lineTo(x + 20, 30);
      context.lineTo(x + 6.5, 44);
      context.closePath();
      context.fill();
    }
    // The farmer gap: green while safe, red while he breathes down the turkey's neck.
    const gapRatio = Math.min(1, state.farmerGap / 400);
    context.fillStyle = '#00000055';
    context.fillRect(24, 84, 180, 12);
    context.fillStyle = gapRatio > 0.4 ? PALETTE.safe : PALETTE.danger;
    context.fillRect(24, 84, 180 * gapRatio, 12);
    text('FARMER', 210, 82, 16, gapRatio > 0.4 ? PALETTE.muted : PALETTE.danger, 'left');
    // Dash readiness.
    const dashRatio = 1 - Math.min(1, state.player.dashCooldown / 2.5);
    context.fillStyle = '#00000055';
    context.fillRect(24, 104, 180, 8);
    context.fillStyle = PALETTE.dash;
    context.fillRect(24, 104, 180 * dashRatio, 8);
    text(dashRatio >= 1 ? 'DASH READY' : 'DASH', 210, 100, 16, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Tom the turkey runs for the forest. The farmer is right behind him.',
    'Steer with ← → or A D. Jump with Space. Dash with Shift.',
    'Hide in a haystack with ↓ S — the farmer loses your trail.',
    'Jump the fences, dodge the knives, hop the ovens, eat the corn.',
    'Reach the forest gate through the Farmyard, the Barn and the Kitchen.',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits. So does the oven.'];
  const OVER_LINES = ['', ''];
  const WIN_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, stageName, progress, hidePrompt) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('GOBBLE RUN', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, stageName, progress);
    if (hidePrompt && screen === SCREEN_PLAY) {
      text('↓ HIDE IN THE HAYSTACK!', FIELD.width / 2, 120, 26, PALETTE.goldCorn, 'center');
    }
    if (state.stageBanner > 0 && screen === SCREEN_PLAY) {
      context.globalAlpha = Math.min(1, state.stageBanner);
      text(`Stage ${state.stage + 1}: ${stageName}`, FIELD.width / 2, 200, 44, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(Math.floor(state.score));
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Caught for dinner', OVER_LINES, 'Press Space or click to run again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = finalLabel(Math.floor(state.score));
      WIN_LINES[1] = `Escaped through all ${STAGES.length} stages!`;
      WIN_LINES[2] = bestLabel(best);
      drawPanel('Escaped!', WIN_LINES, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
