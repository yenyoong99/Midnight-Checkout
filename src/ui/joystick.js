// R10.4 virtual joystick for touch: bottom-left, above the lease drawer. Pointer capture keeps the thumb tracked
// outside the ring; lifting, cancelling or leaving the page stops you at once. It only reports a direction.
export function createJoystick({ root, knob, onStick }) {
  const R = 44; // px the knob can travel
  let id = null, cx = 0, cy = 0;
  const set = (dx, dy) => {
    const l = Math.hypot(dx, dy), k = l > R ? R / l : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    onStick((dx * k) / R, -(dy * k) / R);
  };
  const stop = () => { id = null; knob.style.transform = ''; root.classList.remove('active'); onStick(0, 0); };
  root.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = root.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    id = e.pointerId;
    try { root.setPointerCapture?.(e.pointerId); } catch { /* the pointer is already gone: track it without capture */ }
    root.classList.add('active');
    set(e.clientX - cx, e.clientY - cy);
  });
  root.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e.clientX - cx, e.clientY - cy); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(ev, (e) => { if (e.pointerId === id) stop(); });
  addEventListener('blur', () => { if (id !== null) stop(); });
  return { stop, get active() { return id !== null; } };
}
