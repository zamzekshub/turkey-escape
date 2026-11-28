// The game's rules and state, with no drawing and no browser in it: the turkey, the
// farmer closing in behind it, the hazards and food scrolling past, the haystacks it can
// hide in, the three stages of the escape, score, lives and the win. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  CORN, FARMER, FENCE, FIELD, GATE, HAYSTACK, KNIFE, LIVES, OVEN, PLAYER, POOL_SIZE,
  SCORE, STAGES,
} from './config.js';

export const KIND_KNIFE = 0;
export const KIND_OVEN = 1;
export const KIND_FENCE = 2;
export const KIND_CORN = 3;
export const KIND_GOLD = 4;
export const KIND_HAY = 5;
export const KIND_GATE = 6;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_STAGE = 32;
export const EVENT_HIDE = 64;
export const EVENT_DASH = 128;

const SPAWN_X = 1340;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.startX, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    vy: 0, onGround: true,
    hidden: false, hideTimer: 0, dashTimer: 0, dashCooldown: 0, invulnerable: 0,
    runPhase: 0,
  };
  const entities = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    entities.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, vy: 0 });
  }
  const particles = [];
  for (let index = 0; index < 48; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#ffffff' });
  }
  const state = {
    player, entities, particles,
    score: 0, lives: LIVES, distance: 0, stage: 0, stageDistance: 0,
    farmerGap: FARMER.startGap, elapsed: 0, speed: PLAYER.baseSpeed,
    stageBanner: 0, escaped: false, over: false,
    knifeTimer: 0.8, cornTimer: 0.5, fenceTimer: 1.6, ovenTimer: 2.0, hayTimer: 1.2,
    gateSpawned: false,
  };

  function reset() {
    player.x = PLAYER.startX;
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.onGround = true;
    player.hidden = false;
    player.hideTimer = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.runPhase = 0;
    for (const item of entities) item.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.stage = 0;
    state.stageDistance = 0;
    state.farmerGap = FARMER.startGap;
    state.elapsed = 0;
    state.speed = PLAYER.baseSpeed;
    state.stageBanner = 0;
    state.escaped = false;
    state.over = false;
    state.knifeTimer = 0.8;
    state.cornTimer = 0.5;
    state.fenceTimer = 1.6;
    state.ovenTimer = 2.0;
    state.hayTimer = 1.2;
    state.gateSpawned = false;
  }

  function freeEntity() {
    for (let index = 0; index < entities.length; index += 1) {
      if (!entities[index].active) return entities[index];
    }
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const p = particles[index];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = (random() - 0.5) * speed * 2;
      p.vy = -random() * speed;
      p.max = 0.5 + random() * 0.4;
      p.life = p.max;
      p.size = 2 + random() * 4;
      p.color = color;
      made += 1;
    }
  }

  function stageDef() {
    return STAGES[Math.min(state.stage, STAGES.length - 1)];
  }

  function spawn(kind, x, y, width, height) {
    const item = freeEntity();
    if (item === null) return null;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.width = width;
    item.height = height;
    item.vy = 0;
    return item;
  }

  function nearHaystack() {
    for (let index = 0; index < entities.length; index += 1) {
      const item = entities[index];
      if (!item.active || item.kind !== KIND_HAY) continue;
      if (Math.abs(item.x + item.width / 2 - (player.x + player.width / 2)) < 80) return item;
    }
    return null;
  }

  function hitPlayer(events) {
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.farmerGap = Math.max(0, state.farmerGap - 60);
    burst(player.x + player.width / 2, player.y + 10, '#e8a33c', 10, 260);
    burst(player.x + player.width / 2, player.y + 10, '#ffffff', 6, 200);
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `input` is { direction, jump, dash, hide } (held states).
   * With `harmless` set (the title screen's backdrop) things scroll and fall but nothing
   * touches the player, nothing scores and no stage ever ends.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.escaped) return events;
    state.elapsed += dt;
    if (state.stageBanner > 0) state.stageBanner = Math.max(0, state.stageBanner - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);

    // Speed: steer with left/right, dash bursts, hiding stops the turkey dead.
    let speed = PLAYER.baseSpeed;
    if (input.direction < 0) speed = PLAYER.minSpeed;
    else if (input.direction > 0) speed = PLAYER.maxSpeed;
    if (player.dashTimer > 0) speed += PLAYER.dashSpeed;
    if (player.hidden) speed = 0;
    if (harmless) speed = PLAYER.baseSpeed;
    state.speed = speed;

    // Dash: a burst that buys distance from the farmer.
    if (!harmless && input.dash && player.dashCooldown === 0 && !player.hidden && player.onGround) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      state.farmerGap = Math.min(600, state.farmerGap + FARMER.dashGain);
      burst(player.x, player.y + player.height - 6, '#d9c9a8', 8, 160);
      events |= EVENT_DASH;
    }

    // Hide: only beside a haystack, only on the ground. Moving or jumping breaks cover.
    if (!harmless && !player.hidden && input.hide && player.onGround && nearHaystack() !== null) {
      player.hidden = true;
      player.hideTimer = PLAYER.hideTime;
      events |= EVENT_HIDE;
    }
    if (player.hidden) {
      player.hideTimer -= dt;
      state.farmerGap = Math.min(600, state.farmerGap + FARMER.hideGain * dt);
      if (player.hideTimer <= 0 || input.direction !== 0 || input.jump) player.hidden = false;
    }

    // Steering inside the band, and the jump.
    player.x = Math.min(PLAYER.maxX, Math.max(PLAYER.minX, player.x + input.direction * 260 * dt));
    if (!harmless && input.jump && player.onGround && !player.hidden) {
      player.vy = -PLAYER.jumpVelocity;
      player.onGround = false;
    }
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY - PLAYER.height) {
      player.y = FIELD.groundY - PLAYER.height;
      player.vy = 0;
      player.onGround = true;
    }
    if (player.onGround) player.runPhase += dt * (speed / 40);

    // The farmer: he closes in whenever the turkey dawdles, and catches it at zero gap.
    if (!harmless && !state.over && !state.escaped) {
      const pressure = FARMER.basePressure + FARMER.pressurePerStage * state.stage;
      state.farmerGap -= (pressure + (PLAYER.baseSpeed - speed) * 0.35) * dt;
      state.farmerGap = Math.min(600, state.farmerGap);
      if (state.farmerGap <= FARMER.catchGap) {
        state.lives -= 1;
        state.farmerGap = FARMER.startGap * 0.8;
        player.invulnerable = PLAYER.invulnerable;
        burst(player.x + player.width / 2, player.y + 10, '#ff4d3d', 10, 240);
        events |= EVENT_CAUGHT;
        if (state.lives <= 0) {
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }

    // Distance, score and stage progress.
    if (!harmless) {
      state.distance += speed * dt;
      state.stageDistance += speed * dt;
      state.score += speed * dt * SCORE.perPixel;
    }

    // Spawning, paced by the stage. Nothing spawns once the gate is on its way.
    const def = stageDef();
    const spawning = !state.gateSpawned && (harmless || state.stageDistance < def.length - 200);
    if (spawning) {
      state.knifeTimer -= dt;
      if (state.knifeTimer <= 0) {
        // Never drop a knife straight onto the turkey: keep its landing spot clear of
        // the turkey's centre so there is always time to step aside.
        let knifeX = 320 + random() * 940;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const centre = knifeX + KNIFE.width / 2;
          const turkeyCentre = player.x + player.width / 2;
          if (Math.abs(centre - turkeyCentre) >= 130) break;
          knifeX = 200 + random() * 1020;
        }
        const knife = spawn(KIND_KNIFE, knifeX, -KNIFE.height, KNIFE.width, KNIFE.height);
        if (knife !== null) knife.vy = KNIFE.fallSpeed + state.stage * 60 + random() * 120;
        state.knifeTimer += def.knifeInterval * (0.8 + random() * 0.4);
      }
      state.cornTimer -= dt;
      if (state.cornTimer <= 0) {
        const gold = random() < CORN.goldChance;
        const high = random() < 0.45;
        spawn(
          gold ? KIND_GOLD : KIND_CORN, SPAWN_X, high ? FIELD.groundY - 150 : FIELD.groundY - CORN.size,
          CORN.size, CORN.size,
        );
        state.cornTimer += def.cornInterval * (0.8 + random() * 0.5);
      }
      state.fenceTimer -= dt;
      if (state.fenceTimer <= 0) {
        spawn(KIND_FENCE, SPAWN_X, FIELD.groundY - FENCE.height, FENCE.width, FENCE.height);
        state.fenceTimer += def.fenceInterval * (0.8 + random() * 0.4);
      }
      if (def.ovenInterval < 100) {
        state.ovenTimer -= dt;
        if (state.ovenTimer <= 0) {
          spawn(KIND_OVEN, SPAWN_X, FIELD.groundY - OVEN.height, OVEN.width, OVEN.height);
          state.ovenTimer += def.ovenInterval * (0.8 + random() * 0.4);
        }
      }
      state.hayTimer -= dt;
      if (state.hayTimer <= 0) {
        spawn(KIND_HAY, SPAWN_X, FIELD.groundY - HAYSTACK.height, HAYSTACK.width, HAYSTACK.height);
        state.hayTimer += def.hayInterval * (0.8 + random() * 0.4);
      }
    }

    // The gate: the end of the stage, and of the whole escape on the last one.
    if (!harmless && !state.gateSpawned && state.stageDistance >= def.length - 1300) {
      spawn(KIND_GATE, SPAWN_X, FIELD.groundY - GATE.height, GATE.width, GATE.height);
      state.gateSpawned = true;
    }

    // Move everything, resolve collisions.
    for (let index = 0; index < entities.length; index += 1) {
      const item = entities[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        item.vy += KNIFE.fallAccel * dt;
        item.y += item.vy * dt;
        if (item.y > FIELD.height) {
          item.active = false;
          continue;
        }
      } else {
        item.x -= speed * dt;
        if (item.x + item.width < -40) {
          item.active = false;
          continue;
        }
      }
      if (harmless) continue;

      const box = { x: player.x, y: player.y, width: player.width, height: player.height };
      if (item.kind === KIND_CORN || item.kind === KIND_GOLD) {
        if (overlaps(item, box)) {
          item.active = false;
          state.score += item.kind === KIND_GOLD ? CORN.goldPoints : CORN.points;
          burst(item.x + item.width / 2, item.y + item.height / 2, item.kind === KIND_GOLD ? '#ffe066' : '#f2c94c', 6, 140);
          events |= EVENT_CORN;
        }
        continue;
      }
      if (item.kind === KIND_GATE) {
        if (item.x < player.x + player.width / 2) {
          item.active = false;
          state.score += SCORE.stageClear;
          if (state.stage >= STAGES.length - 1) {
            state.escaped = true;
            state.score += SCORE.escape + state.lives * SCORE.lifeBonus;
            events |= EVENT_STAGE | EVENT_WIN;
          } else {
            state.stage += 1;
            state.stageDistance = 0;
            state.gateSpawned = false;
            state.stageBanner = 2;
            state.farmerGap = Math.min(600, state.farmerGap + 100);
            state.knifeTimer = 0.8;
            state.cornTimer = 0.5;
            state.fenceTimer = 1.6;
            state.ovenTimer = 2.0;
            state.hayTimer = 1.2;
            events |= EVENT_STAGE;
          }
        }
        continue;
      }
      if (item.kind === KIND_HAY) continue;
      // Knife, oven, fence: a hit, unless the turkey is jumping clean over it.
      if (player.hidden) {
        if (item.kind === KIND_KNIFE && overlaps(item, box)) {
          item.active = false; // It thuds into the haystack, not the turkey.
        } else if (item.kind === KIND_OVEN && overlaps(item, box)) {
          item.active = false; // The turkey kicks the oven over and bolts out.
          player.hidden = false;
        }
        continue;
      }
      if (!overlaps(item, box)) continue;
      if ((item.kind === KIND_OVEN || item.kind === KIND_FENCE) && player.y + player.height < FIELD.groundY - 18) continue;
      if (player.invulnerable > 0) {
        if (item.kind === KIND_KNIFE) item.active = false;
        continue;
      }
      item.active = false;
      events = hitPlayer(events);
      if (state.over) break;
    }

    // Particles drift and fade.
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }

    return events;
  }

  reset();
  return {
    state, reset, step,
    stageName() {
      return STAGES[Math.min(state.stage, STAGES.length - 1)].name;
    },
    stageProgress() {
      const def = stageDef();
      return Math.min(1, state.stageDistance / def.length);
    },
    nearHaystack,
  };
}
