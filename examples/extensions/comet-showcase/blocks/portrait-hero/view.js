// The theme decides which portrait shows; CSS does the drawing. This script moves the
// lens, tells CSS about themes that are dark by default, and sweeps on a theme change.
export default function mount(element, props, ctx = {}) {
  const media = element.querySelector('.showcase-hero__media');
  if (!media || !media.querySelector('.showcase-hero__night')) return undefined;

  const root = document.documentElement;
  const reduced = ctx.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const abort = new AbortController();
  const timers = new Set();
  const later = (callback, ms) => {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, ms);
    timers.add(timer);
  };

  let night = null;
  const sync = () => {
    const next = getComputedStyle(root).colorScheme === 'dark';
    if (next === night) return;
    if (night !== null && !reduced) {
      media.toggleAttribute('data-switching', true);
      later(() => media.toggleAttribute('data-switching', false), 1100);
    }
    night = next;
    media.toggleAttribute('data-night', next);
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', sync, { signal: abort.signal });

  if (props.lens) {
    const lens = (size) => media.style.setProperty('--showcase-lens', size);
    const follow = (event) => {
      const box = media.getBoundingClientRect();
      media.style.setProperty('--showcase-x', `${event.clientX - box.left}px`);
      media.style.setProperty('--showcase-y', `${event.clientY - box.top}px`);
    };
    let touched = false;
    const open = (event) => { touched = true; follow(event); lens('7rem'); };
    media.addEventListener('pointerenter', open, { signal: abort.signal });
    media.addEventListener('pointerdown', open, { signal: abort.signal });
    media.addEventListener('pointermove', follow, { signal: abort.signal });
    for (const type of ['pointerleave', 'pointercancel']) media.addEventListener(type, () => lens('0px'), { signal: abort.signal });
    // Hint at the second image on split layouts. Keep circular portraits unobstructed.
    if (!reduced && props.layout !== 'orbit') {
      later(() => { if (!touched) lens('6rem'); }, 900);
      later(() => { if (!touched) lens('0px'); }, 2100);
    }
  }

  element.dataset.mounted = 'true';
  return () => {
    observer.disconnect();
    abort.abort();
    timers.forEach(clearTimeout);
  };
}
