// Island Courier — keyboard and mouse. Arrows fly the plane, W/S work the throttle,
// P pauses, Enter confirms, M mutes. The mouse steers toward the pointer when held.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  let mouseDown = false;
  let mouseY = null;
  const pressed = new Set();

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    const k = keyOf(event);
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  }
  function onKeyUp(event) {
    keys.delete(keyOf(event));
  }
  function onMouseDown(event) {
    mouseDown = true;
    mouseY = event.clientY;
  }
  function onMouseUp() {
    mouseDown = false;
    mouseY = null;
  }
  function onMouseMove(event) {
    if (mouseDown) mouseY = event.clientY;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);

  return {
    /** Stick for this frame: pitch/roll/throttle each in -1..1. */
    read() {
      const pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      const roll = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      const throttle = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
      // Mouse hold: pitch toward the pointer's height on the canvas.
      let mousePitch = 0;
      if (mouseDown && mouseY !== null) {
        const rect = canvas.getBoundingClientRect();
        const rel = (mouseY - rect.top) / rect.height;
        mousePitch = rel < 0.42 ? 1 : rel > 0.58 ? -1 : 0;
      }
      return { pitch: pitch || mousePitch, roll, throttle };
    },
    /** True once for the frame the action key went down. */
    action(name) {
      const key = name === ACTION_CONFIRM ? 'enter' : name === ACTION_PAUSE ? 'p' : 'm';
      const hit = pressed.has(key) || pressed.has(' ');
      if (name === ACTION_CONFIRM && hit) return true;
      if (name !== ACTION_CONFIRM && pressed.has(key)) return true;
      return false;
    },
    /** Call at the end of each frame so presses do not repeat. */
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
    },
  };
}
