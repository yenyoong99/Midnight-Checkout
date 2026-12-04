// The website at /: language (shared with the game through localStorage 'mc-lang'), the candle that follows the
// pointer in the hero, the lease you can edit, and the elevator dial that drops as the floors scroll past.

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ---- language: English is in the HTML, Chinese in data-zh / data-zh-aria / data-zh-alt
const store = {
  get() { try { return localStorage.getItem('mc-lang'); } catch { return null; } },
  set(v) { try { localStorage.setItem('mc-lang', v); } catch { /* storage blocked */ } },
};
const META = {
  en: { title: document.title, desc: document.querySelector('meta[name="description"]').content },
  zh: { title: '午夜退房 · 像素恐怖解谜游戏', desc: '午夜酒店，1987 年万圣节之夜。你和一个鬼魂被同一份租约困住。免费的像素恐怖解谜游戏，浏览器直接玩，支持中文和 English。' },
};
const original = new Map();
for (const el of document.querySelectorAll('[data-zh]')) original.set(el, { html: el.innerHTML });
for (const el of document.querySelectorAll('[data-zh-aria]')) original.set(el, { ...original.get(el), aria: el.getAttribute('aria-label') });
for (const el of document.querySelectorAll('[data-zh-alt]')) original.set(el, { ...original.get(el), alt: el.alt });

let lang = store.get() || (/^zh\b/i.test(navigator.language || '') ? 'zh' : 'en');
function paintLang() {
  const zh = lang === 'zh';
  document.documentElement.lang = zh ? 'zh-Hans' : 'en';
  document.title = META[lang].title;
  document.querySelector('meta[name="description"]').content = META[lang].desc;
  for (const [el, o] of original) {
    if (o.html !== undefined) el.innerHTML = zh ? el.dataset.zh : o.html;
    if (o.aria !== undefined) el.setAttribute('aria-label', zh ? el.dataset.zhAria : o.aria);
    if (o.alt !== undefined) el.alt = zh ? el.dataset.zhAlt : o.alt;
  }
  const base = zh ? './guide/zh/' : './guide/';
  for (const a of document.querySelectorAll('.guide-href')) a.href = base;
  for (const a of document.querySelectorAll('.gl')) a.href = base + a.dataset.path;
}
$('langBtn').addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; store.set(lang); paintLang(); });
paintLang();

// ---- header: transparent over the hero, solid once you scroll
const top = $('top');
const onScroll = () => top.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ---- hero candle: the light follows a mouse; on touch it rests by the front door and drifts a little
const hero = $('hero');
const setLight = (x, y) => { hero.style.setProperty('--lx', `${x}px`); hero.style.setProperty('--ly', `${y}px`); };
const rest = () => { const r = hero.getBoundingClientRect(); setLight(r.width * 0.62, r.height * 0.72); };
rest();
addEventListener('resize', rest);
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let raf = 0;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => setLight(e.clientX - r.left, e.clientY - r.top));
  });
  hero.addEventListener('pointerleave', rest);
}

// ---- the lease: LOCKED -> UNLOCKED, the ghost answers; swap signatures, the ghost answers again and the floor opens
const card = $('leaseCard');
const word = $('clauseWord');
const swap = $('swapBtn');
const reset = $('leaseReset');
const live = $('leaseLive');
const say = (en, zh) => { live.textContent = lang === 'zh' ? zh : en; };
const later = (fn, ms) => setTimeout(fn, reduced.matches ? 0 : ms);
function step(n) {
  card.dataset.step = String(n);
  word.setAttribute('aria-pressed', String(n >= 1));
  word.disabled = n >= 1;
  swap.disabled = n !== 1;
  reset.hidden = n < 2;
}
word.addEventListener('click', () => {
  step(1);
  card.classList.remove('ink1', 'ink2');
  later(() => {
    card.classList.add('ink1');
    say('The door is unlocked. The ghost writes in red: The TENANT may not leave.', '门开了。鬼魂用红墨水写下：房客不得离开。');
    swap.focus();
  }, 700);
});
swap.addEventListener('click', () => {
  step(2);
  later(() => {
    card.classList.add('ink2');
    say('Now the ghost is the tenant. It writes: The LANDLORD shall go DOWN. The floor opens under you.', '现在鬼魂成了房客。它写下：房东应当下楼。你脚下的地板裂开了。');
    reset.focus();
  }, 900);
});
reset.addEventListener('click', () => { card.classList.remove('ink1', 'ink2'); step(0); live.textContent = ''; word.focus(); });
step(0);

// ---- floors: the elevator needle follows the floor in the middle of the screen
const needle = $('needle');
const dialLabel = $('dialLabel');
const floors = [...document.querySelectorAll('.floor')];
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const i = Number(e.target.dataset.floor);
    needle.style.setProperty('--a', `${-60 + i * 30}deg`);
    dialLabel.textContent = e.target.dataset.tag;
    floors.forEach((f) => f.classList.toggle('here', f === e.target));
  }
}, { rootMargin: '-45% 0px -45% 0px' });
floors.forEach((f) => io.observe(f));

// ---- things fade up out of the dark as they arrive (skipped with reduced motion; visible without JS)
document.documentElement.classList.add('js');
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -10% 0px' });
document.querySelectorAll('.reveal, .floor, .ghost, .gl, .facts > div').forEach((el) => reveal.observe(el));
