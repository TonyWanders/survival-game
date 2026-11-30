// Keyboard and pointer input. Held keys give a move direction; one-shot presses (start,
// pause, eat, build, attack) are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse aims the player and
// a click attacks toward it (or gathers, when the click lands on a nearby resource).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const GATHER = new Set(['KeyE']);
const EAT_BERRY = new Set(['KeyQ']);
const EAT_MEAT = new Set(['KeyR']);
const BUILD_FIRE = new Set(['Digit1']);
const BUILD_SPIKES = new Set(['Digit2']);
const BUILD_TORCH = new Set(['Digit3']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let gatherHeld = false;
  let mouse = { x: 0, y: 0, down: false };
  let clicked = false;

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = codeOf(event);
    if (UP.has(code) || DOWN.has(code) || LEFT.has(code) || RIGHT.has(code)) held.add(code);
    else if (SPRINT.has(code)) held.add(code);
    else if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (GATHER.has(code)) gatherHeld = true;
    else if (EAT_BERRY.has(code)) {
      if (!event.repeat) actions |= 8;
    } else if (EAT_MEAT.has(code)) {
      if (!event.repeat) actions |= 16;
    } else if (BUILD_FIRE.has(code)) {
      if (!event.repeat) actions |= 32;
    } else if (BUILD_SPIKES.has(code)) {
      if (!event.repeat) actions |= 64;
    } else if (BUILD_TORCH.has(code)) {
      if (!event.repeat) actions |= 128;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const code = codeOf(event);
    held.delete(code);
    if (GATHER.has(code)) gatherHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    gatherHeld = false;
    mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.down = true;
    clicked = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  function hasAny(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** The move direction, normalised, from the held keys. */
    move() {
      const dx = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const dy = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      if (dx === 0 && dy === 0) return { dx: 0, dy: 0 };
      const length = Math.hypot(dx, dy);
      return { dx: dx / length, dy: dy / length };
    },
    sprint() {
      return hasAny(SPRINT);
    },
    /** True while E is held, or the mouse button is held down. */
    gather() {
      return gatherHeld || mouse.down;
    },
    mouse() {
      return { x: mouse.x, y: mouse.y };
    },
    /** True once per click, taken by the loop. */
    takeClick() {
      const was = clicked;
      clicked = false;
      return was;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
