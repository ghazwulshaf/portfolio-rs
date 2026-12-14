// Page motion, UX › Motion. The page is complete without it:
// this only adds the classes that hide something before it arrives, and only when motion is wanted.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const paused = () => reduce.matches || root.dataset.motion === 'paused';

// Scroll arrivals: only what starts below the fold, so nothing already painted disappears.
const REVEAL = 'main section h2, main .tiles > *, main .ruled > li, main .timeline > li, main ul.grid > li, main .closing > *';
const FRAMES = 'main .ruled-media, main ul.grid .figure';

function arrivals() {
  const below = (el) => el.getBoundingClientRect().top > innerHeight * 0.9;
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach(({ target }, i) => {
      io.unobserve(target);
      target.style.transitionDelay = `${Math.min(i, 5) * 90}ms`;
      target.classList.add('in');
      if (target.matches('.tiles > *')) countUp(target.querySelector('.stat-value'), i * 90, 1400);
      setTimeout(() => {
        target.classList.remove('reveal', 'inset', 'in');
        target.style.transitionDelay = '';
      }, 2600);
    });
  }, { rootMargin: '0px 0px -5% 0px' });
  for (const [selector, kind] of [[REVEAL, 'reveal'], [FRAMES, 'inset']]) {
    for (const el of document.querySelectorAll(selector)) {
      if (el.closest('leptos-island') || !below(el)) continue;
      el.classList.add(kind);
      io.observe(el);
    }
  }
}

/** Counts the first number of `el` up from zero; the text ends exactly as the server wrote it. */
function countUp(el, delay, duration) {
  if (!el) return;
  const final = el.textContent;
  const found = final.match(/\d+(?:[.,]\d+)*/);
  // Years and ratios such as 24/7 are labels, not quantities.
  if (!found || /^(19|20)\d\d$/.test(found[0]) || final.includes('/')) return;
  const raw = found[0];
  const grouped = /^[1-9]\d{0,2}(?:([.,])\d{3})(?:\1\d{3})*$/.exec(raw);
  const decimal = /^\d+(?:([.,])\d+)?$/.exec(raw);
  if (!grouped && !decimal) return;
  const separator = (grouped ?? decimal)[1] ?? '';
  const places = grouped || !separator ? 0 : raw.length - raw.indexOf(separator) - 1;
  const value = Number(grouped ? raw.replaceAll(separator, '') : raw.replace(',', '.'));
  const write = (n) => {
    let text = n.toFixed(places);
    if (grouped) text = text.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
    else if (places) text = text.replace('.', separator);
    el.textContent = final.slice(0, found.index) + text + final.slice(found.index + raw.length);
  };
  write(0);
  let start;
  const step = (now) => {
    start ??= now + delay;
    const t = Math.min(Math.max((now - start) / duration, 0), 1);
    if (t === 1 || reduce.matches) el.textContent = final;
    else {
      write(value * (1 - (1 - t) ** 3));
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

/** The highlight walks down the feed, showing that row's cover. Rows never move: they are links. */
function feed(card) {
  const rows = [...card.querySelectorAll('li')];
  const photos = [...card.querySelectorAll('.feed-photo > [data-row]')];
  if (rows.length < 2) return;
  let at = 0;
  let onScreen = false;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(card);
  const show = (next) => {
    rows[at].classList.remove('is-live');
    at = next;
    rows[at].classList.add('is-live');
    const photo = photos.find((p) => p.dataset.row === String(at));
    if (photo) photos.forEach((p) => p.classList.toggle('is-shown', p === photo));
  };
  show(0);
  setInterval(() => {
    if (paused() || document.hidden || !onScreen || card.matches(':hover, :focus-within')) return;
    show((at + 1) % rows.length);
    document.dispatchEvent(new CustomEvent('feed-event'));
  }, 3200);
}

/** The pause control: moving content that never ends must be stoppable (WCAG 2.2.2). */
function toggles() {
  const buttons = [...document.querySelectorAll('.motion-toggle')];
  for (const button of buttons) {
    button.hidden = reduce.matches;
    button.addEventListener('click', () => {
      const stop = root.dataset.motion !== 'paused';
      root.dataset.motion = stop ? 'paused' : '';
      for (const b of buttons) b.textContent = stop ? b.dataset.play : b.dataset.pause;
      document.dispatchEvent(new CustomEvent('motion-change'));
    });
  }
  reduce.addEventListener('change', () => {
    for (const b of buttons) b.hidden = reduce.matches;
    document.dispatchEvent(new CustomEvent('motion-change'));
  });
}

// CSS animations off screen are paused too.
const ambient = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.classList.toggle('offscreen', !e.isIntersecting);
});
document.querySelectorAll('.ribbon, .cluster').forEach((el) => ambient.observe(el));

toggles();
const card = document.querySelector('.feed');
if (card) feed(card);
if (!reduce.matches) {
  arrivals();
  countUp(document.querySelector('.figure-value'), 600, 1700);
}
const stage = document.querySelector('.stage');
if (stage) {
  // Decoration waits until the page is loaded and idle, so it never delays the islands.
  // The SVG stays when the module or WebGL2 is unavailable.
  const load = () => import('./field.js').then((m) => m.start(stage, paused)).catch(() => {});
  const whenIdle = () => ('requestIdleCallback' in window ? requestIdleCallback(load, { timeout: 4000 }) : setTimeout(load, 1000));
  if (document.readyState === 'complete') whenIdle();
  else addEventListener('load', whenIdle, { once: true });
}
