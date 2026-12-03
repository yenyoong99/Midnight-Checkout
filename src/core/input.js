// Keyboard and pointer input. It only reports intent; main.js routes it to the world and UI.
const DIRS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
const onControl = (el) => el && ['BUTTON', 'A', 'SUMMARY'].includes(el.tagName);

export function createInput({ surface, onInteract = () => {}, onEscape = () => {}, onMute = () => {}, onPoint = () => {}, onMove = () => {}, onItems = () => {}, onNotes = () => {}, onFlash = () => {}, onTurn = () => {}, onPause = () => {} }) {
  const held = new Set();
  let sneak = false;

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(document.activeElement)) return;
    if (DIRS[e.code]) {
      held.add(e.code);
      e.preventDefault();
      onMove();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { sneak = true; return; }
    if (e.repeat) return;
    if (e.code === 'KeyE') { e.preventDefault(); onInteract(); return; }
    // Space on a focused button presses that button; anywhere else it interacts
    if (e.code === 'Space' && !onControl(document.activeElement)) { e.preventDefault(); onInteract(); return; }
    if (e.code === 'Escape') { onEscape(); return; }
    if (e.code === 'KeyM') onMute();
    if (e.code === 'KeyI') onItems();
    if (e.code === 'KeyJ') onNotes();
    if (e.code === 'KeyF') onFlash();
    if (e.code === 'KeyQ') onTurn(-1); // V5 R32: turn the view
    if (e.code === 'KeyR') onTurn(1);
    if (e.code === 'KeyP') onPause();
  });
  addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sneak = false;
  });
  addEventListener('blur', () => { held.clear(); sneak = false; });

  // click or tap on the room: a short press without much travel counts
  const stick = { x: 0, y: 0, sneak: false };
  let down = null;
  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  surface.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved < 12) onPoint(e.clientX, e.clientY);
  });
  surface.addEventListener('pointercancel', () => { down = null; });

  return {
    // keys give whole steps; the touch joystick (R10.4) gives an analogue direction; either one moves you
    dir() {
      let x = 0, y = 0;
      for (const c of held) { x += DIRS[c][0]; y += DIRS[c][1]; }
      if (x || y) return { x: Math.sign(x), y: Math.sign(y) };
      return { x: stick.x, y: stick.y };
    },
    sneak: () => sneak || stick.sneak,
    clear() { held.clear(); stick.x = stick.y = 0; },
    // x right, y up, each -1..1; a light push (under ~60 %) sneaks
    setStick(x, y) {
      const l = Math.hypot(x, y);
      if (l < 0.22) { stick.x = stick.y = 0; stick.sneak = false; return; }
      stick.x = x; stick.y = y; stick.sneak = l < 0.6;
      onMove();
    },
  };
}
