// Keyboard and mouse: held keys walk and jump, the pointer aims, the left button mines and the right
// one builds, 1 to 5 pick a block. One-shot presses (start, pause, restart, beacon, mute) are queued
// as bit flags and taken once by the loop, so a keypress is never missed or doubled.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_LIGHT = 8;
export const ACTION_MUTE = 16;

const MOVE_LEFT = new Set(['KeyA', 'ArrowLeft']);
const MOVE_RIGHT = new Set(['KeyD', 'ArrowRight']);
const JUMP = new Set(['KeyW', 'ArrowUp', 'Space']);

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2 };
  const buttons = { 0: false, 2: false };
  let actions = 0;
  let slot = -1;

  function readable() {
    const box = canvas.getBoundingClientRect();
    return box.width > 0 && box.height > 0 ? box : null;
  }

  window.addEventListener('keydown', (event) => {
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      if (event.code === 'KeyR') actions |= ACTION_RESTART;
      if (event.code === 'KeyE') actions |= ACTION_LIGHT;
      if (event.code === 'KeyM') actions |= ACTION_MUTE;
    }
    const digit = /^Digit([1-5])$/.exec(event.code);
    if (digit) slot = Number(digit[1]) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    buttons[0] = false;
    buttons[2] = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = readable();
    if (!box) return;
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0 || event.button === 2) buttons[event.button] = true;
    if (event.button === 0) actions |= ACTION_CONFIRM;
    if (event.pointerId !== undefined) canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0 || event.button === 2) buttons[event.button] = false;
  });
  window.addEventListener('pointercancel', () => {
    buttons[0] = false;
    buttons[2] = false;
  });
  canvas.addEventListener('pointerleave', () => {
    buttons[0] = false;
    buttons[2] = false;
  });

  return {
    mouse,
    move() {
      const left = [...MOVE_LEFT].some((key) => held.has(key));
      const right = [...MOVE_RIGHT].some((key) => held.has(key));
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return [...JUMP].some((key) => held.has(key));
    },
    mine() {
      return buttons[0];
    },
    place() {
      return buttons[2];
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
