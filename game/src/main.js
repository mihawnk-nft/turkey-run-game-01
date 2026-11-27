// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the run's pattern. ?shot=play|start|caught|escaped|jet (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { BEST_KEY, DEFAULT_DIFFICULTY, DIFFICULTY, DIFFICULTY_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BOX, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_HIT, EVENT_HIDE, EVENT_OVER, EVENT_PICKUP, EVENT_STAGE, EVENT_TRAP, EVENT_USE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

// Difficulty: last choice remembered in localStorage, Medium by default;
// ?difficulty=easy|medium|hard overrides it for one visit (tests, screenshots).
function readDifficulty() {
  try {
    const saved = window.localStorage.getItem(DIFFICULTY_KEY);
    if (saved && DIFFICULTY[saved]) return saved;
  } catch {
    // Storage off: Medium it is.
  }
  return DEFAULT_DIFFICULTY;
}
const difficultyParam = params.get('difficulty');
const difficulty = difficultyParam && DIFFICULTY[difficultyParam] ? difficultyParam : readDifficulty();

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), difficulty);
const renderer = createRenderer(canvas);
const audio = createAudio();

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

function runShot(name) {
  const scene = stageShot(name, world);
  // The title pose stages the picker too: the difficulty buttons live on the
  // title screen, and runShot has no game loop to toggle the class.
  if (scene.screen === SCREEN_TITLE) document.body.classList.add('choosing');
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  wireTouch(input);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Difficulty picker (title screen only): buttons + keys 1/2/3. The choice is
  // remembered in localStorage and applies from the next run.
  const diffButtons = {
    easy: document.getElementById('diff-easy'),
    medium: document.getElementById('diff-medium'),
    hard: document.getElementById('diff-hard'),
  };
  function setMode(next) {
    if (!DIFFICULTY[next]) return;
    world.setDifficulty(next);
    try {
      window.localStorage.setItem(DIFFICULTY_KEY, next);
    } catch {
      // Storage off: the choice lasts this visit only.
    }
    for (const [key, button] of Object.entries(diffButtons)) {
      if (button) button.setAttribute('aria-pressed', String(key === next));
    }
    announce(`Difficulty ${DIFFICULTY[next].label}.`);
  }
  for (const [key, button] of Object.entries(diffButtons)) {
    if (!button) continue;
    button.setAttribute('aria-pressed', String(key === difficulty));
    button.addEventListener('click', () => setMode(key));
  }
  window.addEventListener('keydown', (event) => {
    if (screen !== SCREEN_TITLE || event.repeat) return;
    if (event.code === 'Digit1') setMode('easy');
    else if (event.code === 'Digit2') setMode('medium');
    else if (event.code === 'Digit3') setMode('hard');
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce(`Playing. Run ${1500} metres to escape.`);
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${world.state.score}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught for dinner. Score ${world.state.score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      return;
    }
    const frameInput = {
      jump: input.takeJump(),
      slide: input.sliding(),
      move: input.move(),
      hide: input.takeHide() || input.sliding(),
      use: input.takeUse(),
    };
    const wasGrounded = world.state.player.onGround;
    if (frameInput.jump && wasGrounded) audio.jump();
    const events = world.step(STEP, frameInput, false);
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_BOX) {
      audio.box();
      const item = world.state.heldItem;
      announce(item ? `Mystery box! Got ${item}. Press E to use it.` : 'Mystery box!');
    }
    if (events & EVENT_USE) {
      const used = world.state.jetTimer > 0 ? 'jet' : world.state.turboTimer > 0 ? 'turbo' : null;
      if (used === 'jet') audio.jet();
      else audio.useItem();
    }
    if (events & EVENT_TRAP) {
      audio.slip();
      announce('Trap! The farmer slipped.');
    }
    if (events & EVENT_HIDE) audio.hide();
    if (events & EVENT_STAGE) audio.stage();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame(Boolean(events & EVENT_ESCAPED));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
    // The difficulty picker lives only on the title screen; the Pakai button only
    // while playing with an item held (touch devices — #touch hides it on desktop).
    document.body.classList.toggle('choosing', screen === SCREEN_TITLE);
    const btnUse = document.getElementById('btn-use');
    if (btnUse) btnUse.style.display = screen === SCREEN_PLAY && world.state.heldItem ? 'flex' : 'none';
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Dash. Press Space or click to run for your life.');
  // Read-only handle for automated tests (state only, never drives the game).
  window.__gobble = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
  };
  requestAnimationFrame(frame);
}

/** On-screen buttons for touch devices: they drive the same input state as the keys
 * (jump, slide hold, sprint hold, brake hold, pause). Shown only where the device
 * has a touchscreen; desktop play and ?shot= screenshots never see them. */
function wireTouch(input) {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!isTouch) return;
  document.body.classList.add('touch');
  const byId = (id) => document.getElementById(id);
  const releases = [];
  // A hold button: press to hold, release on up/cancel/leave. A release anywhere
  // (window pointerup) also lets go, so a finger lifted off the button cannot stick.
  function hold(id, down, up) {
    const el = byId(id);
    if (!el) return;
    releases.push(up);
    el.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      down();
    });
    el.addEventListener('pointerup', (event) => {
      event.preventDefault();
      up();
    });
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', (event) => event.preventDefault());
  }
  function tap(id, action) {
    const el = byId(id);
    if (!el) return;
    el.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      action();
    });
    el.addEventListener('contextmenu', (event) => event.preventDefault());
  }
  tap('btn-jump', () => input.touchJump());
  tap('btn-pause', () => input.touchPause());
  tap('btn-use', () => input.touchUse());
  hold('btn-slide', () => input.touchSlideDown(), () => input.touchSlideUp());
  hold('btn-sprint', () => input.touchSprintDown(), () => input.touchSprintUp());
  hold('btn-brake', () => input.touchBrakeDown(), () => input.touchBrakeUp());
  window.addEventListener('pointerup', () => {
    for (const release of releases) release();
  });
  window.addEventListener('pointercancel', () => {
    for (const release of releases) release();
  });
}

if (shot) runShot(shot);
else runGame();
