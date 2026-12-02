// input.js — keyboard and mouse input. Arrows or WASD drive, P or Escape
// pauses, R restarts, M mutes, Enter/Space starts. Menu buttons are
// plain rectangles the canvas hit-tests, so the mouse works too.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    steer: 0,
    throttle: 0,
    brake: 0,
    // Mouse position in canvas pixels, plus a click queue the game drains.
    mouseX: -1,
    mouseY: -1,
    clicks: [],
    pressedKeys: [],
  };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    KeyP: 'pause',
    Escape: 'pause',
    KeyR: 'restart',
    KeyM: 'mute',
    Enter: 'confirm',
    Space: 'confirm',
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action) {
      event.preventDefault();
      if (!input.keys.has(action)) input.pressedKeys.push(action);
      input.keys.add(action);
    }
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.clicks.push({ x: input.mouseX, y: input.mouseY });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  input.poll = function pollDriving() {
    const k = input.keys;
    const left = k.has('left') ? 1 : 0;
    const right = k.has('right') ? 1 : 0;
    input.steer = right - left;
    input.throttle = k.has('up') ? 1 : 0;
    input.brake = k.has('down') ? 1 : 0;
    return { steer: input.steer, throttle: input.throttle, brake: input.brake };
  };

  // True once when the action key goes down; the game drains these.
  input.wasPressed = function wasPressed(action) {
    const i = input.pressedKeys.indexOf(action);
    if (i < 0) return false;
    input.pressedKeys.splice(i, 1);
    return true;
  };

  input.endFrame = function endFrame() {
    input.pressedKeys.length = 0;
    input.clicks.length = 0;
  };

  input.clickedInside = function clickedInside(rect) {
    for (const c of input.clicks) {
      if (c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h) return true;
    }
    return false;
  };

  input.hoverInside = function hoverInside(rect) {
    return (
      input.mouseX >= rect.x &&
      input.mouseX <= rect.x + rect.w &&
      input.mouseY >= rect.y &&
      input.mouseY <= rect.y + rect.h
    );
  };

  return input;
}
