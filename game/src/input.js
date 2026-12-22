// Keyboard and mouse: WASD/arrows drive, Shift drifts, Space (or a click
// on the item slot) fires the item, and holding the mouse steers the kart
// toward the pointer for players who prefer it.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = { throttle: 0, steer: 0, drift: false, mouseSteer: null, mouseDown: false };
  let pointer = null;

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyE') hooks.onItem();
    if (e.code === 'Enter') hooks.onConfirm();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyM') hooks.onMute();
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1280, y: ((e.clientY - r.top) / r.height) * 720 };
  };
  canvas.addEventListener('pointermove', (e) => { pointer = toWorld(e); });
  canvas.addEventListener('pointerdown', (e) => {
    pointer = toWorld(e);
    input.mouseDown = true;
    if (pointer.x > 1012 && pointer.y < 96) hooks.onItem();
    else hooks.onConfirm();
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });

  input.poll = (kart) => {
    const fwd = keys.has('KeyW') || keys.has('ArrowUp');
    const back = keys.has('KeyS') || keys.has('ArrowDown');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    input.throttle = fwd ? 1 : back ? -0.65 : 0;
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (input.mouseDown && pointer && kart) {
      input.mouseSteer = Math.atan2(pointer.y - kart.y, pointer.x - kart.x);
      if (!fwd && !back) input.throttle = 1;
    } else input.mouseSteer = null;
    return input;
  };
  return input;
}
