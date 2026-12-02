// Managed timers: every delayed story step goes through here so Replay can cancel it and a hidden tab can pause it.
export function createTimers({ scheduler = globalThis, now = () => (scheduler.now ? scheduler.now() : performance.now()) } = {}) {
  let list = [];
  let paused = false;

  function arm(t) { t.id = scheduler.setTimeout(() => fire(t), Math.max(1, t.remaining)); t.due = now() + t.remaining; }
  function fire(t) {
    if (!list.includes(t)) return;
    list = list.filter((x) => x !== t);
    t.fn();
  }

  return {
    add(ms, fn) {
      const t = { fn, remaining: ms, id: 0, due: 0 };
      list.push(t);
      if (!paused) arm(t);
      return t;
    },
    clear() {
      for (const t of list) if (t.id) scheduler.clearTimeout(t.id);
      list = [];
    },
    pause() {
      if (paused) return;
      paused = true;
      const n = now();
      for (const t of list) { scheduler.clearTimeout(t.id); t.id = 0; t.remaining = Math.max(0, t.due - n); }
    },
    resume() {
      if (!paused) return;
      paused = false;
      for (const t of list) arm(t);
    },
    get size() { return list.length; },
    get paused() { return paused; },
  };
}
