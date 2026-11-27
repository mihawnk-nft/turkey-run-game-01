// The simulation: a turkey runs right, the world scrolls left, and the farmer chases from
// behind. Fixed 1/60 s steps, seeded random, no DOM, no sound: the renderer and the
// screenshot stager both drive this same world, so a staged scene is a real game.

import {
  BOX_EVERY_SCORE,
  DIFFICULTY,
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  HIDE,
  ITEMS,
  ITEM_ORDER,
  JET,
  KNIFE_THROW,
  LIVES,
  OBSTACLE,
  PICKUP,
  POOL_SIZE,
  PX_PER_METRE,
  RUN,
  SPAWN,
  STAGES,
  TURKEY,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_HIDE = 16;
export const EVENT_STAGE = 32;
export const EVENT_BOX = 64;
export const EVENT_USE = 128;
export const EVENT_TRAP = 256;
export const EVENT_OVER = EVENT_CAUGHT | EVENT_ESCAPED;

export const KIND_FENCE = 'fence';
export const KIND_HAYBALE = 'haybale';
export const KIND_PUDDLE = 'puddle';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_KNIFE = 'knife';
export const KIND_KNIFE_STUCK = 'knifeStuck';
export const KIND_OVEN_VENT = 'ovenVent';
export const KIND_HAYSTACK = 'haystack';
export const KIND_CORN = 'corn';
export const KIND_PIE = 'pie';
export const KIND_FEATHER = 'feather';
export const KIND_BOX = 'box';

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function createWorld(random, difficulty = 'medium') {
  const seed = random.seed;
  let rng = random;
  let difficultyKey = DIFFICULTY[difficulty] ? difficulty : 'medium';
  let diff = DIFFICULTY[difficultyKey];

  /** Switch difficulty (title screen only): the next reset plays on the new mode. */
  function setDifficulty(next) {
    if (!DIFFICULTY[next]) return;
    difficultyKey = next;
    diff = DIFFICULTY[next];
    state.difficulty = next;
  }

  function freshState() {
    return {
      difficulty: difficultyKey,
      distancePx: 0,
      distanceM: 0,
      pickupPoints: 0,
      score: 0,
      lives: LIVES,
      stageIndex: 0,
      stageBanner: 0,
      elapsed: 0,
      speed: RUN.baseSpeed,
      slowTimer: 0,
      heldItem: null,
      nextBoxScore: BOX_EVERY_SCORE,
      turboTimer: 0,
      jetTimer: 0,
      shieldTimer: 0,
      farmerSlowTimer: 0,
      player: {
        y: FIELD.groundY - TURKEY.height,
        vy: 0,
        onGround: true,
        sliding: false,
        invulnerable: 0,
        hidden: false,
        hiddenTimer: 0,
        hideCooldown: 0,
        runPhase: 0,
      },
      farmerGap: FARMER.startGap,
      knifeTimer: KNIFE_THROW.every * diff.knifeEvery,
      spawnTimer: 1.2,
      dustTimer: 0,
      over: null,
      obstacles: [],
      pickups: [],
      particles: [],
      traps: [],
    };
  }

  let state = freshState();
  for (let index = 0; index < POOL_SIZE; index += 1) {
    state.obstacles.push({ active: false });
    state.pickups.push({ active: false });
    state.particles.push({ active: false });
  }
  for (let index = 0; index < 8; index += 1) state.traps.push({ active: false });

  function reset() {
    rng = createRandom(seed);
    state = freshState();
    for (let index = 0; index < POOL_SIZE; index += 1) {
      state.obstacles.push({ active: false });
      state.pickups.push({ active: false });
      state.particles.push({ active: false });
    }
    for (let index = 0; index < 8; index += 1) state.traps.push({ active: false });
  }

  function spawnParticle(x, y, vx, vy, life, color, size) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (particle.active) continue;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = vx;
      particle.vy = vy;
      particle.life = life;
      particle.maxLife = life;
      particle.color = color;
      particle.size = size;
      return;
    }
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = rng.next() * Math.PI * 2;
      const magnitude = speed * (0.4 + rng.next() * 0.8);
      spawnParticle(x, y, Math.cos(angle) * magnitude, Math.sin(angle) * magnitude - 60, 0.5 + rng.next() * 0.4, color, 3 + rng.next() * 4);
    }
  }

  function spawnObstacle(kind, x) {
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const obstacle = state.obstacles[index];
      if (obstacle.active) continue;
      // A thrown knife has no ground box of its own: it flies an arc, then sticks.
      const box = OBSTACLE[kind] ?? { width: 44, height: 14 };
      obstacle.active = true;
      obstacle.kind = kind;
      obstacle.x = x;
      obstacle.width = box.width;
      obstacle.height = box.height;
      obstacle.y = FIELD.groundY - box.height;
      obstacle.hit = false;
      obstacle.slowed = false;
      obstacle.t = 0;
      obstacle.roll = 0;
      obstacle.jetTimer = rng.next();
      obstacle.jetOn = false;
      obstacle.life = 0;
      obstacle.startX = 0;
      obstacle.startY = 0;
      obstacle.landX = 0;
      return obstacle;
    }
    return null;
  }

  function spawnPickup(kind, x, y) {
    for (let index = 0; index < state.pickups.length; index += 1) {
      const pickup = state.pickups[index];
      if (pickup.active) continue;
      pickup.active = true;
      pickup.kind = kind;
      pickup.x = x;
      pickup.y = y;
      pickup.size = PICKUP[kind].size;
      pickup.phase = rng.next() * Math.PI * 2;
      return pickup;
    }
    return null;
  }

  /** One weighted gacha roll over the six items (common 60 / rare 30 / epic 10). */
  function rollItem() {
    const roll = rng.next() * 100;
    let acc = 0;
    for (const id of ITEM_ORDER) {
      acc += ITEMS[id].weight;
      if (roll < acc) return id;
    }
    return 'oil';
  }

  /** Drop a trap on the ground behind the turkey; the farmer runs into it. */
  function spawnTrap(kind) {
    for (let index = 0; index < state.traps.length; index += 1) {
      const trap = state.traps[index];
      if (trap.active) continue;
      trap.active = true;
      trap.kind = kind;
      trap.x = TURKEY.x - 100;
      trap.y = FIELD.groundY;
      return trap;
    }
    return null;
  }

  /** Spend the held item. Traps drop behind; turbo/shield/jet start their timers. */
  function applyItem(id) {
    const item = ITEMS[id];
    if (!item) return;
    if (item.kind === 'trap') {
      spawnTrap(id);
    } else if (item.kind === 'boost') {
      state.turboTimer = item.seconds;
    } else if (item.kind === 'shield') {
      // Full 3 s hazard-proof (reuses the invulnerable gate every hurt path
      // already checks). It does not stop the farmer catching the turkey.
      state.shieldTimer = item.seconds;
      state.player.invulnerable = Math.max(state.player.invulnerable, item.seconds);
    } else if (item.kind === 'jet') {
      state.jetTimer = item.seconds;
      state.player.invulnerable = Math.max(state.player.invulnerable, item.seconds);
      state.player.vy = 0;
    }
  }

  function obstacleKindsForStage(stage) {
    if (stage === 0) return [KIND_FENCE, KIND_FENCE, KIND_HAYBALE, KIND_PUDDLE, KIND_HAYSTACK];
    if (stage === 1) return [KIND_FENCE, KIND_HAYBALE, KIND_PUDDLE, KIND_PUMPKIN, KIND_HAYSTACK, KIND_PUMPKIN];
    return [KIND_FENCE, KIND_HAYBALE, KIND_PUDDLE, KIND_PUMPKIN, KIND_OVEN_VENT, KIND_HAYSTACK, KIND_OVEN_VENT];
  }

  function spawnPattern() {
    const stage = state.stageIndex;
    const roll = rng.next();
    const spawnX = FIELD.width + 60;
    if (roll < 0.3) {
      // A pickup line: corn on the ground, or pie and feather up where a jump reaches.
      const kind = rng.next() < 0.12 ? KIND_FEATHER : rng.next() < 0.35 ? KIND_PIE : KIND_CORN;
      const height = kind === KIND_CORN && rng.next() < 0.6 ? FIELD.groundY - 34 : FIELD.groundY - 150;
      const count = kind === KIND_CORN ? 3 : 1;
      for (let index = 0; index < count; index += 1) spawnPickup(kind, spawnX + index * 52, height);
      return;
    }
    const kind = rng.pick(obstacleKindsForStage(stage));
    const obstacle = spawnObstacle(kind, spawnX);
    // A corn above a jumpable hazard rewards clearing it well.
    if (obstacle && (kind === KIND_FENCE || kind === KIND_HAYBALE || kind === KIND_PUMPKIN) && rng.next() < 0.45) {
      spawnPickup(KIND_CORN, spawnX + obstacle.width / 2 - 15, FIELD.groundY - 150);
    }
  }

  function throwKnife() {
    const obstacle = spawnObstacle(KIND_KNIFE, 0);
    if (!obstacle) return;
    obstacle.startX = Math.max(-60, TURKEY.x - state.farmerGap);
    obstacle.startY = FIELD.groundY - 130;
    // It lands just ahead of the turkey's nose: the marker and the 0.9 s flight are
    // the warning, and the dodge is to be in the air when it comes down. The blade
    // then sticks in the ground as scenery — it never hits anyone after landing.
    obstacle.landX = TURKEY.x + rng.range(30, 130);
    obstacle.t = 0;
    obstacle.width = 44;
    obstacle.height = 14;
  }

  function playerBox() {
    const player = state.player;
    const height = player.sliding ? TURKEY.slideHeight : TURKEY.height;
    // A forgiving box: grazing a hazard's top edge by a few pixels is a near miss, not a hit.
    return { x: TURKEY.x + 8, y: player.y + 6, width: TURKEY.width - 16, height: height - 8 };
  }

  function hurtPlayer(events) {
    const player = state.player;
    if (player.invulnerable > 0 || player.hidden || state.over) return events;
    state.lives -= 1;
    player.invulnerable = TURKEY.invulnerable;
    state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitGapLoss * diff.hitLoss);
    burst(TURKEY.x + TURKEY.width / 2, player.y + 20, '#f2c94c', 10, 260);
    burst(TURKEY.x + TURKEY.width / 2, player.y + 20, '#ffffff', 6, 180);
    let next = events | EVENT_HIT;
    if (state.lives <= 0) {
      state.over = 'caught';
      next |= EVENT_CAUGHT;
    }
    return next;
  }

  function stepObstacles(dt, events) {
    const player = state.player;
    const box = playerBox();
    const speed = state.speed;
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const obstacle = state.obstacles[index];
      if (!obstacle.active) continue;
      if (obstacle.kind === KIND_KNIFE) {
        obstacle.t += dt / KNIFE_THROW.arcSeconds;
        const t = Math.min(1, obstacle.t);
        obstacle.x = obstacle.startX + (obstacle.landX - obstacle.startX) * t;
        obstacle.y = obstacle.startY + (FIELD.groundY - 8 - obstacle.startY) * t - 260 * 4 * t * (1 - t) * 0.25;
        if (obstacle.t >= 1) {
          // It lands: the turkey must not be standing on the landing spot.
          if (overlaps(box.x, box.y, box.width, box.height, obstacle.landX - 38, FIELD.groundY - 44, 76, 44)) {
            events = hurtPlayer(events);
          }
          obstacle.kind = KIND_KNIFE_STUCK;
          obstacle.x = obstacle.landX - 8;
          obstacle.y = FIELD.groundY - 40;
          obstacle.width = 16;
          obstacle.height = 40;
          obstacle.life = 3;
        }
        continue;
      }
      if (obstacle.kind === KIND_KNIFE_STUCK) {
        // A stuck blade is scenery, never a second hit: the dodge was the landing.
        obstacle.life -= dt;
        obstacle.x -= speed * dt;
        if (obstacle.life <= 0 || obstacle.x + obstacle.width < -100) obstacle.active = false;
        continue;
      }
      // A pumpkin rolls with the world, never faster: a faster one would catch the
      // hazard ahead of it and stack two jumps into one landing.
      if (obstacle.kind === KIND_PUMPKIN) obstacle.roll = (obstacle.roll ?? 0) + speed * dt;
      if (obstacle.kind === KIND_OVEN_VENT) {
        obstacle.jetTimer += dt;
        const cycle = obstacle.jetTimer % JET.cycle;
        obstacle.jetOn = cycle < JET.on;
      }
      obstacle.x -= speed * dt;
      if (obstacle.x + obstacle.width < -100) {
        obstacle.active = false;
        continue;
      }
      if (player.hidden || state.over) continue;
      if (obstacle.kind === KIND_HAYSTACK) continue;
      if (obstacle.kind === KIND_PUDDLE) {
        if (!obstacle.slowed && player.onGround && !player.sliding
          && overlaps(box.x, box.y, box.width, box.height, obstacle.x + 4, obstacle.y, obstacle.width - 8, obstacle.height)) {
          obstacle.slowed = true;
          state.slowTimer = 0.5;
          state.farmerGap = Math.max(0, state.farmerGap - FARMER.puddleGapLoss * diff.hitLoss);
        }
        continue;
      }
      if (obstacle.kind === KIND_OVEN_VENT) {
        // The jet burns 90 px high: a full jump clears it, but only near the jump's
        // peak, so the leap must be timed; easing off until the jet dies is the safe play.
        if (obstacle.jetOn && overlaps(box.x, box.y, box.width, box.height, obstacle.x, FIELD.groundY - obstacle.height, obstacle.width, obstacle.height)) {
          if (!obstacle.hit) {
            obstacle.hit = true;
            events = hurtPlayer(events);
          }
        } else if (!obstacle.jetOn) {
          obstacle.hit = false;
        }
        continue;
      }
      // Fence, haybale, pumpkin, stuck knife: a solid box the turkey must clear.
      if (!obstacle.hit && overlaps(box.x, box.y, box.width, box.height, obstacle.x + 3, obstacle.y + 2, obstacle.width - 6, obstacle.height - 2)) {
        obstacle.hit = true;
        events = hurtPlayer(events);
      }
    }
    return events;
  }

  function stepPickups(dt) {
    const player = state.player;
    const box = playerBox();
    let events = 0;
    for (let index = 0; index < state.pickups.length; index += 1) {
      const pickup = state.pickups[index];
      if (!pickup.active) continue;
      pickup.x -= state.speed * dt;
      pickup.phase += dt * 4;
      if (pickup.x + pickup.size < -40) {
        pickup.active = false;
        continue;
      }
      if (player.hidden || state.over) continue;
      if (overlaps(box.x, box.y, box.width, box.height, pickup.x, pickup.y, pickup.size, pickup.size)) {
        pickup.active = false;
        if (pickup.kind === KIND_BOX) {
          // A mystery box rolls one item into the single slot (replacing what's held).
          state.heldItem = rollItem();
          burst(pickup.x + pickup.size / 2, pickup.y + pickup.size / 2, '#ffd94d', 10, 220);
          burst(pickup.x + pickup.size / 2, pickup.y + pickup.size / 2, '#ff9d2e', 6, 160);
          events |= EVENT_BOX;
          continue;
        }
        state.pickupPoints += PICKUP[pickup.kind].points;
        burst(pickup.x + pickup.size / 2, pickup.y + pickup.size / 2, '#ffd94d', 6, 150);
        events |= EVENT_PICKUP;
      }
    }
    return events;
  }

  /** Traps scroll with the world; the farmer steps on one when it reaches him. */
  function stepTraps(dt) {
    let events = 0;
    if (state.over) return events;
    const farmerX = TURKEY.x - state.farmerGap - 40;
    for (let index = 0; index < state.traps.length; index += 1) {
      const trap = state.traps[index];
      if (!trap.active) continue;
      trap.x -= state.speed * dt;
      if (trap.x < -100) {
        trap.active = false;
        continue;
      }
      if (trap.x <= farmerX + 30) {
        const item = ITEMS[trap.kind];
        trap.active = false;
        state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + item.gapBoost);
        state.farmerSlowTimer = Math.max(state.farmerSlowTimer, item.slowSeconds);
        burst(trap.x + 20, FIELD.groundY - 10, '#ffd94d', 10, 240);
        events |= EVENT_TRAP;
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
  }

  /** Advance the world one fixed step. `input` is { jump, slide, move, hide, use } or null in attract mode. */
  function step(dt, input, attract) {
    if (state.over) return 0;
    let events = 0;
    const player = state.player;
    state.elapsed += dt;

    if (attract) {
      state.speed = 200;
      state.distancePx += state.speed * dt;
      player.runPhase += dt * 10;
      player.y = FIELD.groundY - TURKEY.height;
      return 0;
    }

    // Effect timers tick down.
    if (state.turboTimer > 0) state.turboTimer -= dt;
    if (state.jetTimer > 0) state.jetTimer -= dt;
    if (state.shieldTimer > 0) state.shieldTimer -= dt;
    if (state.farmerSlowTimer > 0) state.farmerSlowTimer -= dt;

    // Speed: sprint, ease, or a steady run; mud slows the turkey briefly.
    // Jet Ayam flies at sprint speed; Sprint Turbo doubles whatever the run is.
    let speed = RUN.baseSpeed;
    if (input && input.move > 0) speed = RUN.sprintSpeed;
    else if (input && input.move < 0) speed = RUN.easeSpeed;
    if (state.slowTimer > 0) {
      state.slowTimer -= dt;
      speed *= 0.55;
    }
    if (state.jetTimer > 0) speed = RUN.sprintSpeed;
    else if (state.turboTimer > 0) speed *= ITEMS.turbo.speed;
    state.speed = speed;

    // Use the held item (E / Pakai button): one slot, spent on use.
    if (input && input.use && state.heldItem) {
      applyItem(state.heldItem);
      state.heldItem = null;
      events |= EVENT_USE;
    }

    // Hiding: the world holds still while the farmer loses the trail.
    if (player.hidden) {
      player.hiddenTimer -= dt;
      player.hideCooldown -= dt;
      if (player.hiddenTimer <= 0) {
        player.hidden = false;
        player.invulnerable = Math.max(player.invulnerable, 0.8);
      }
      stepParticles(dt);
      return 0;
    }
    if (player.hideCooldown > 0) player.hideCooldown -= dt;

    if (input && input.hide && player.onGround) {
      for (let index = 0; index < state.obstacles.length; index += 1) {
        const obstacle = state.obstacles[index];
        if (obstacle.active && obstacle.kind === KIND_HAYSTACK
          && TURKEY.x + TURKEY.width > obstacle.x && TURKEY.x < obstacle.x + obstacle.width) {
          player.hidden = true;
          player.hiddenTimer = HIDE.seconds;
          player.hideCooldown = HIDE.cooldown;
          state.farmerGap = FARMER.maxGap;
          events |= EVENT_HIDE;
          break;
        }
      }
    }

    // Vertical motion: jump, fall, land. A jump cancels a slide, so a turkey sliding
    // over mud can still leap a hazard that follows right behind the puddle.
    // Jet Ayam: the turkey flies at a steady height instead, trailing flame.
    player.sliding = Boolean(input && input.slide && player.onGround);
    if (state.jetTimer > 0) {
      player.y = FIELD.groundY - 250;
      player.vy = 0;
      player.onGround = false;
      player.sliding = false;
      spawnParticle(TURKEY.x - 6, player.y + 44, -140 - rng.next() * 80, 30 + rng.next() * 60, 0.35, rng.next() < 0.5 ? '#ff9d2e' : '#ffe066', 5 + rng.next() * 4);
    } else if (input && input.jump && player.onGround) {
      player.vy = -TURKEY.jumpVelocity;
      player.onGround = false;
      player.sliding = false;
    }
    if (state.jetTimer <= 0 && !player.onGround) {
      player.vy += TURKEY.gravity * dt;
      player.y += player.vy * dt;
      const groundTop = FIELD.groundY - (player.sliding ? TURKEY.slideHeight : TURKEY.height);
      if (player.y >= groundTop) {
        player.y = groundTop;
        player.vy = 0;
        player.onGround = true;
      }
    } else if (state.jetTimer <= 0) {
      // Flying keeps its own height: neither gravity nor the ground snap applies.
      const height = player.sliding ? TURKEY.slideHeight : TURKEY.height;
      player.y = FIELD.groundY - height;
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;
    player.runPhase += dt * (speed / 40);

    // The farmer: clean running opens the gap, stumbles close it. A gap that already
    // hit zero means he caught the turkey, before any recovery is counted — unless
    // the turkey is flying on Jet Ayam, out of his reach entirely.
    if (state.farmerGap <= 0 && state.jetTimer <= 0) {
      state.over = 'caught';
      return events | EVENT_CAUGHT;
    }
    let recover = FARMER.recoverPerSecond * diff.gapRecover;
    if (input && input.move > 0) recover = FARMER.sprintRecoverPerSecond * diff.gapRecover;
    else if (input && input.move < 0) recover = 4;
    if (state.farmerSlowTimer > 0) recover = 0;
    if (state.jetTimer > 0) recover = FARMER.sprintRecoverPerSecond * diff.gapRecover;
    state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + recover * dt);

    // Forward motion, score, and the stage the turkey is running through.
    state.distancePx += speed * dt;
    state.distanceM = state.distancePx / PX_PER_METRE;
    state.score = Math.floor(state.distanceM) + state.pickupPoints;
    // A mystery box rolls onto the road at every 150-score threshold.
    if (state.score >= state.nextBoxScore) {
      spawnPickup(KIND_BOX, FIELD.width + 60, FIELD.groundY - 42);
      state.nextBoxScore += BOX_EVERY_SCORE;
    }
    const stageIndex = STAGES.findIndex((stage) => state.distanceM < stage.to);
    const nextStage = stageIndex === -1 ? STAGES.length - 1 : stageIndex;
    if (nextStage !== state.stageIndex) {
      state.stageIndex = nextStage;
      state.stageBanner = 2;
      events |= EVENT_STAGE;
    }
    if (state.stageBanner > 0) state.stageBanner -= dt;
    if (state.distanceM >= ESCAPE_DISTANCE) {
      state.over = 'escaped';
      return events | EVENT_ESCAPED;
    }

    // Spawning, the farmer's thrown knives, and dust kicked up by running feet.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPattern();
      const tuning = SPAWN[state.stageIndex];
      state.spawnTimer = tuning.interval * diff.spawnInterval * (0.75 + rng.next() * 0.5);
    }
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      // The farmer only throws when the road ahead is clear: a knife must never come
      // down on the turkey while it is busy jumping a fence or a bale.
      let clear = true;
      for (let index = 0; index < state.obstacles.length; index += 1) {
        const obstacle = state.obstacles[index];
        if (obstacle.active && obstacle.kind !== KIND_KNIFE && obstacle.kind !== KIND_KNIFE_STUCK
          && obstacle.kind !== KIND_HAYSTACK && obstacle.x > TURKEY.x && obstacle.x < TURKEY.x + 650) {
          clear = false;
          break;
        }
      }
      if (clear) {
        throwKnife();
        state.knifeTimer = SPAWN[state.stageIndex].knivesEvery * diff.knifeEvery;
      } else {
        state.knifeTimer = 0.8;
      }
    }
    state.dustTimer -= dt;
    if (player.onGround && state.dustTimer <= 0) {
      spawnParticle(TURKEY.x + 8, FIELD.groundY - 4, -40 - rng.next() * 40, -20 - rng.next() * 30, 0.4, '#c9a06a', 3);
      state.dustTimer = 0.12;
    }

    events |= stepPickups(dt);
    events = stepObstacles(dt, events);
    events |= stepTraps(dt);
    stepParticles(dt);
    return events;
  }

  // `state` is exposed through a getter: reset() replaces the object, and readers
  // (the loop, the renderer, the screenshot stager) must always see the current one.
  return {
    get state() {
      return state;
    },
    step,
    reset,
    setDifficulty,
  };
}
