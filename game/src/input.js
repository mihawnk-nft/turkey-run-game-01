// Input only: keyboard, mouse and touch, read every frame. The world asks for edges
// (jump pressed this frame) and holds (sliding, sprinting), never for key names.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_JUMP = 8;
export const ACTION_HIDE = 16;
export const ACTION_USE = 32;

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let jumpQueued = false;
  let hideQueued = false;
  let useQueued = false;
  let pointerDown = false;
  // Touch buttons (see wireTouch in main.js) drive the same state as the keys:
  // a held button is exactly a held key, never a second input path.
  let slideHeld = false;
  let sprintHeld = false;
  let brakeHeld = false;

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = codeOf(event);
    keys.add(code);
    if (code === 'Space' || code === 'Enter') {
      queued |= ACTION_CONFIRM;
      jumpQueued = true;
      event.preventDefault();
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      jumpQueued = true;
      event.preventDefault();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      hideQueued = true;
    } else if (code === 'KeyP' || code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (code === 'KeyM') {
      queued |= ACTION_MUTE;
    } else if (code === 'KeyE' || code === 'KeyX') {
      useQueued = true;
    }
  }

  function onKeyUp(event) {
    keys.delete(codeOf(event));
  }

  function onPointerDown(event) {
    pointerDown = true;
    jumpQueued = true;
    event.preventDefault();
  }

  function onPointerUp() {
    pointerDown = false;
  }

  function onBlur() {
    keys.clear();
    pointerDown = false;
    useQueued = false;
    slideHeld = false;
    sprintHeld = false;
    brakeHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** Actions pressed since the last read: confirm, pause, mute (edge-triggered). */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** True once when jump was pressed since the last read. */
    takeJump() {
      const pressed = jumpQueued;
      jumpQueued = false;
      return pressed;
    },
    /** True once when hide (down) was pressed since the last read. */
    takeHide() {
      const pressed = hideQueued;
      hideQueued = false;
      return pressed;
    },
    /** True once when use-item (E / X / Pakai button) was pressed since the last read. */
    takeUse() {
      const pressed = useQueued;
      useQueued = false;
      return pressed;
    },
    /** -1 to ease off, 0 to run, 1 to sprint: ←/→, A/D, or holding the pointer. */
    move() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') || brakeHeld ? -1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') || pointerDown || sprintHeld ? 1 : 0;
      return left + right;
    },
    /** Held down: slide low (and, over a haystack, hide). */
    sliding() {
      return keys.has('ArrowDown') || keys.has('KeyS') || slideHeld;
    },
    /** Touch buttons: same actions as the keys they stand for. */
    touchJump() {
      queued |= ACTION_CONFIRM;
      jumpQueued = true;
    },
    touchSlideDown() {
      hideQueued = true;
      slideHeld = true;
    },
    touchSlideUp() {
      slideHeld = false;
    },
    touchSprintDown() {
      sprintHeld = true;
    },
    touchSprintUp() {
      sprintHeld = false;
    },
    touchBrakeDown() {
      brakeHeld = true;
    },
    touchBrakeUp() {
      brakeHeld = false;
    },
    touchPause() {
      queued |= ACTION_PAUSE;
    },
    touchUse() {
      useQueued = true;
    },
  };
}
