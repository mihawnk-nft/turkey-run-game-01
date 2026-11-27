// The screenshot scenes behind ?shot=play|start|caught|escaped. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (look ahead at the next hazard, jump or slide or ease off, chase corn when it
// is safe), so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { ESCAPE_DISTANCE, FIELD, JET, OBSTACLE, STEP, TURKEY } from './config.js';
import {
  EVENT_OVER,
  KIND_FENCE,
  KIND_HAYBALE,
  KIND_HAYSTACK,
  KIND_KNIFE,
  KIND_KNIFE_STUCK,
  KIND_OVEN_VENT,
  KIND_PUDDLE,
  KIND_PUMPKIN,
} from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const CAUGHT_LIMIT_SECONDS = 600;
const ESCAPED_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;
/** How far ahead, in metres of scroll, the autopilot reads the next hazard. */
const LOOKAHEAD_PLAY = 420;
/** The caught scene's pilot is careless on purpose: it ignores knives and vents and
 * slides never, so a hurried player is caught out once the hazards speed up. */
const LOOKAHEAD_CAUGHT = 80;

/** The next solid hazard ahead of the turkey, or null. Flying knives and stuck blades are
 * not solid hazards: a flying knife is judged by its flight, a stuck blade is scenery. */
function nextHazardAhead(state) {
  let best = null;
  let bestX = Infinity;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const obstacle = state.obstacles[index];
    if (!obstacle.active || obstacle.kind === KIND_HAYSTACK || obstacle.kind === KIND_KNIFE || obstacle.kind === KIND_KNIFE_STUCK) continue;
    const x = obstacle.x;
    if (x < TURKEY.x - 20 || x >= bestX) continue;
    best = obstacle;
    bestX = x;
  }
  return best;
}

/** The flying knife, if one is in the air. */
function flyingKnife(state) {
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const obstacle = state.obstacles[index];
    if (obstacle.active && obstacle.kind === KIND_KNIFE) return obstacle;
  }
  return null;
}

function nearestHaystack(state) {
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const obstacle = state.obstacles[index];
    if (obstacle.active && obstacle.kind === KIND_HAYSTACK
      && obstacle.x < TURKEY.x + TURKEY.width && obstacle.x + obstacle.width > TURKEY.x) return obstacle;
  }
  return null;
}

function nearestCorn(state) {
  let best = null;
  let bestDistance = Infinity;
  for (let index = 0; index < state.pickups.length; index += 1) {
    const pickup = state.pickups[index];
    if (!pickup.active) continue;
    const distance = pickup.x - TURKEY.x;
    if (distance > 0 && distance < bestDistance) {
      best = pickup;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * One step of steering: returns { jump, slide, move, hide } for this frame. The play pilot
 * reads far ahead and keeps all its lives. A careless pilot reads only a moment ahead,
 * ignores the farmer's knives and the oven's jets and never slides, so it is caught out
 * once the hazards speed up, as a hurried player is. A flying knife is judged on its
 * own, so it never hides the solid hazard behind it, and a jump for corn only fires
 * when no hazard is anywhere near.
 */
export function autopilot(state, lookahead, careless = false) {
  const player = state.player;
  const input = { jump: false, slide: false, move: 0, hide: false, use: false };
  if (player.hidden || state.over) return input;

  // Hide when the farmer is breathing down the turkey's neck and a haystack is at hand.
  if (state.farmerGap < 130 && player.hideCooldown <= 0 && nearestHaystack(state)) {
    input.hide = true;
    return input;
  }

  // A thrown knife lands where the marker says, 0.9 s after the throw: be in the air
  // when it comes down if its landing spot overlaps the turkey.
  const knife = flyingKnife(state);
  let knifeJump = false;
  if (knife && !careless) {
    const landsOnTurkey = knife.landX - 38 < TURKEY.x + TURKEY.width && knife.landX + 38 > TURKEY.x;
    knifeJump = player.onGround && landsOnTurkey && knife.t > 0.45;
  }

  const hazard = nextHazardAhead(state);
  if (hazard) {
    const distance = hazard.x - TURKEY.x;
    if (distance < lookahead) {
      if (hazard.kind === KIND_PUDDLE) {
        if (!careless && player.onGround && distance < 170) input.slide = true;
      } else if (hazard.kind === KIND_OVEN_VENT) {
        if (careless) {
          // A careless turkey runs straight at the oven and learns about fire.
        } else {
          // The jet burns JET.on seconds of each JET.cycle, and it can ignite in the
          // very frame the vent reaches the turkey — so the pass is judged by whether
          // any burning interval touches it, not by whether the jet burns right now.
          // The overlap runs from the vent's left edge reaching the turkey's right
          // side to its right edge passing the turkey's left side.
          const cycle = hazard.jetTimer % JET.cycle;
          const overlapStartIn = Math.max(0, (distance - 58) / Math.max(1, state.speed));
          const overlapEndIn = Math.max(0, (distance + 76) / Math.max(1, state.speed));
          let burning = false;
          if (hazard.jetOn) {
            const offIn = JET.on - cycle;
            burning = offIn > overlapStartIn;
          } else {
            const onIn = JET.cycle - cycle;
            burning = onIn < overlapEndIn && onIn + JET.on > overlapStartIn;
          }
          if (burning) {
            // Ease off while far so the burning interval passes first; leap clean
            // over it once close, at full speed — the leap's airtime covers the vent.
            if (player.onGround && distance < 135) input.jump = true;
            else if (distance > 200) input.move = -1;
          }
          // A pass no burning interval touches is a harmless floor grate: run through.
        }
      } else if (player.onGround && distance < 135) {
        // Fence, bale, pumpkin: jump them once close enough that the leap still has
        // height left while the hazard passes underneath.
        input.jump = true;
      }
    }
  }

  // A jump for the knife beats a slide: the leap clears a puddle too.
  if (knifeJump) {
    input.jump = true;
    input.slide = false;
  }

  // Nothing threatening ahead: chase the nearest corn if a jump can reach it — but only
  // when no hazard is anywhere near, and never while a knife is flying at the turkey,
  // so the leap never lands the turkey on one.
  if (!input.jump && !input.slide && player.onGround && !knife) {
    const corn = nearestCorn(state);
    if (corn && nearestHazardDistance(state) > 650) {
      const distance = corn.x - TURKEY.x;
      const high = corn.y < FIELD.groundY - 90;
      if (high && distance > 60 && distance < 200) input.jump = true;
    }
  }
  return input;
}

/** Distance to the nearest solid hazard ahead, or Infinity when the road is clear. */
function nearestHazardDistance(state) {
  const hazard = nextHazardAhead(state);
  return hazard ? hazard.x - TURKEY.x : Infinity;
}

function runSteps(world, seconds, lookahead, careless = false) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const input = autopilot(world.state, lookahead, careless);
    const events = world.step(STEP, input, false);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. `play` starts the turkey deep in the kitchen, mid-escape, so the frame shows
 * the oven, the farmer and the HUD at their busiest.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'escaped') {
    runSteps(world, ESCAPED_LIMIT_SECONDS, LOOKAHEAD_PLAY);
    return { screen: world.state.over === 'escaped' ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'caught') {
    runSteps(world, CAUGHT_LIMIT_SECONDS, LOOKAHEAD_CAUGHT, true);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play') {
    // Fast-forward the turkey into the kitchen, then play thirty-odd seconds there.
    world.state.distancePx = 1000 * 40;
    world.state.distanceM = 1000;
    world.state.stageIndex = 2;
    world.state.farmerGap = 150;
    world.state.spawnTimer = 0.4;
    // The score jumps to ~1000 in one go: point the next box at the threshold
    // above it, or a box would spawn on every step until it caught up.
    world.state.nextBoxScore = (Math.floor(1000 / 150) + 1) * 150;
    runSteps(world, PLAY_SECONDS, LOOKAHEAD_PLAY);
    // The cover must show the turkey running, not hiding: if the pilot ducked into
    // a haystack, pull it out and let it run a second in the open.
    if (world.state.player.hidden) {
      world.state.player.hidden = false;
      world.state.player.hiddenTimer = 0;
      runSteps(world, 1, LOOKAHEAD_PLAY);
    }
    // And never catch it mid-blink after a hit: the shot shows the turkey solid.
    world.state.player.invulnerable = 0;
    // Bring the farmer into frame at the turkey's heels for the shot.
    world.state.farmerGap = 120;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'jet') {
    // Same staging as 'play' — deep in the kitchen, mid-escape — then the
    // turkey fires the Jet Ayam and the frame catches it mid-flight: flame cone
    // under it, flame-trail particles behind, JET timer in the HUD.
    world.state.distancePx = 1000 * 40;
    world.state.distanceM = 1000;
    world.state.stageIndex = 2;
    world.state.farmerGap = 150;
    world.state.spawnTimer = 0.4;
    world.state.nextBoxScore = (Math.floor(1000 / 150) + 1) * 150;
    runSteps(world, PLAY_SECONDS, LOOKAHEAD_PLAY);
    if (world.state.player.hidden) {
      world.state.player.hidden = false;
      world.state.player.hiddenTimer = 0;
      runSteps(world, 1, LOOKAHEAD_PLAY);
    }
    world.state.player.invulnerable = 0;
    // Fire the Jet Ayam through the real use path, then fly until the jet is
    // mid-burn and the turkey is on a visible blink phase: the renderer hides
    // the turkey on the even tenths of invulnerable, so the frame must land on
    // an odd one or the turkey would be missing from its own shot.
    world.state.heldItem = 'jet';
    world.step(STEP, { jump: false, slide: false, move: 0, hide: false, use: true }, false);
    for (let i = 0; i < 120 && !world.state.over; i += 1) {
      if (world.state.jetTimer <= 2.4 && Math.floor(world.state.player.invulnerable * 10) % 2 === 1) break;
      world.step(STEP, autopilot(world.state, LOOKAHEAD_PLAY), false);
    }
    // Bring the farmer into frame at the turkey's heels for the shot.
    world.state.farmerGap = 120;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
