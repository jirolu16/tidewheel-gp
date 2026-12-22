// Keyboard + mouse input. Mouse steers toward the pointer side and a click
// (or tap) fires the held item, so the game is playable either way.
export function createInput(canvas) {
  const keys = new Set();
  const state = { steer: 0, throttle: 0, brake: false, drift: false,
    itemPressed: false, anyPressed: false, mouseX: 0.5, mouseDown: false };
  const down = (e) => {
    if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      state.anyPressed = true;
      if (["KeyE","Enter","KeyX"].includes(e.code)) state.itemPressed = true;
      state.lastCode = e.code;
    }
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  addEventListener("keydown", down);
  addEventListener("keyup", up);
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) / r.width;
  });
  canvas.addEventListener("pointerdown", (e) => {
    state.mouseDown = true; state.anyPressed = true; state.itemPressed = true;
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) / r.width;
    state.clickX = state.mouseX;
    state.clickY = (e.clientY - r.top) / r.height;
  });
  addEventListener("pointerup", () => { state.mouseDown = false; });
  state.poll = () => {
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    state.steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (state.mouseDown && state.steer === 0)
      state.steer = Math.max(-1, Math.min(1, (state.mouseX - 0.5) * 2.4));
    state.throttle = (keys.has("KeyW") || keys.has("ArrowUp") || state.mouseDown) ? 1 : 0;
    state.brake = keys.has("KeyS") || keys.has("ArrowDown");
    state.drift = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Space");
    state.pausePressed = state.lastCode === "KeyP";
    state.resetPressed = state.lastCode === "KeyR";
    return state;
  };
  state.consume = () => {
    state.itemPressed = false; state.anyPressed = false;
    state.lastCode = null; state.clickX = undefined;
  };
  return state;
}
