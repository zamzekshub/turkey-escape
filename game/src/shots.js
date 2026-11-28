// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (jump the fence or oven ahead, dash when the farmer closes in, hide when a haystack is
// near and the farmer is close, steer toward the nearest corn), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, KIND_CORN, KIND_FENCE, KIND_GOLD, KIND_HAY, KIND_KNIFE, KIND_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
/** The play scene's pilot plans ahead; the end scene's barely looks, so it gets caught. */
const HORIZON_PLAY = 0.9;
const HORIZON_END = 0.3;

/** One step of steering: jump, dash, hide and left/right, from what the world shows.
 * Priority: get out from under a falling knife, jump a fence or oven at the last safe
 * moment, dash or hide when the farmer closes in, and only then chase corn — never
 * dawdling left after corn while the farmer is near. Exported so the world can be
 * exercised from a test harness with the same steering the screenshots use. */
export function autopilot(state, horizon) {
  const player = state.player;
  const input = { direction: 0, jump: false, dash: false, hide: false };
  if (player.hidden) return input;
  const centre = player.x + player.width / 2;

  // A knife falling onto the turkey: step out from under it, nothing else matters.
  // The end scene's pilot reacts later, so it gets caught out more often. The window is
  // wide on purpose: a knife the turkey is running toward counts as overhead too.
  const knifeReactY = 60 + (1 - horizon) * 400;
  const knifeWindow = horizon > 0.5 ? 120 : 70;
  for (let index = 0; index < state.entities.length; index += 1) {
    const item = state.entities[index];
    if (!item.active || item.kind !== KIND_KNIFE) continue;
    const knifeCentre = item.x + item.width / 2;
    if (item.y > knifeReactY && Math.abs(knifeCentre - centre) < knifeWindow) {
      input.direction = knifeCentre > centre ? -1 : 1;
      return input;
    }
  }

  // A fence or oven ahead: run at it at full speed, and jump late enough to land past
  // it. Running right through the jump matters: at full speed the hazard passes under
  // the turkey in a third of a second, inside the jump's clearance window; dawdling
  // through it lands the turkey on top of the hazard. The end scene's pilot jumps
  // later, so it lands on the hazard more often.
  let threat = null;
  for (let index = 0; index < state.entities.length; index += 1) {
    const item = state.entities[index];
    if (!item.active || (item.kind !== KIND_FENCE && item.kind !== KIND_OVEN)) continue;
    const ahead = item.x - player.x;
    if (ahead < -80 || ahead > 320) continue;
    if (threat === null || ahead < threat.x - player.x) threat = item;
  }
  if (threat !== null) {
    const ahead = threat.x - player.x;
    input.direction = horizon > 0.5 ? 1 : 0;
    if (player.onGround && ahead < 90 + 90 * horizon) input.jump = true;
  }

  // The farmer close: dash if it is ready, hide if a haystack is right here. The end
  // scene's pilot never dashes or hides, so the farmer catches it.
  if (horizon > 0.5 && state.farmerGap < 40 + 150 * horizon && player.dashCooldown === 0 && player.onGround) input.dash = true;
  if (horizon > 0.5 && state.farmerGap < 60 + 170 * horizon && player.onGround) {
    for (let index = 0; index < state.entities.length; index += 1) {
      const item = state.entities[index];
      if (item.active && item.kind === KIND_HAY && Math.abs(item.x + item.width / 2 - centre) < 80) {
        input.hide = true;
        return input;
      }
    }
  }

  // Otherwise chase the nearest corn ahead, but never dawdle left while the farmer is near.
  if (input.direction === 0 && !input.jump) {
    let corn = null;
    for (let index = 0; index < state.entities.length; index += 1) {
      const item = state.entities[index];
      if (!item.active || (item.kind !== KIND_CORN && item.kind !== KIND_GOLD)) continue;
      if (item.x < player.x - 40 || item.x > player.x + 520) continue;
      if (corn === null || item.x < corn.x) corn = item;
    }
    if (corn !== null) {
      const target = corn.x + corn.width / 2;
      const want = target > centre + 10 ? 1 : target < centre - 10 ? -1 : 0;
      if (want !== -1 || state.farmerGap > 220) input.direction = want;
    }
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    const idle = { direction: 0, jump: false, dash: false, hide: false };
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, idle, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  let won = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, horizon), false);
    if (events & EVENT_OVER) break;
    if (world.state.escaped) {
      won = true;
      break;
    }
  }
  const over = world.state.lives === 0;
  return { screen: won ? SCREEN_WIN : over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
