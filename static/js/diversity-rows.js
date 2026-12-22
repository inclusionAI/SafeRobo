/* All comparisons are static HTML. Enhance playback only; never hide or switch rows. */
(() => {
  const root = document.getElementById('diversity');
  if (!root || !('IntersectionObserver' in window)) return;
  const toggle = root.querySelector('.dr-motion');
  const rows = new Map([...root.querySelectorAll('.dr-grid')].map(row => [row, [...row.querySelectorAll('video')]]));
  const visible = new Set(), userPaused = new WeakSet(), autoPauses = new WeakSet();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let automatic = !motion.matches;

  function stop(v) {
    if (!v.paused) { autoPauses.add(v); v.pause(); }
  }
  function sync(row) {
    for (const v of rows.get(row)) {
      if (!visible.has(row) || document.hidden) stop(v);
      else if (automatic && !userPaused.has(v) && v.paused) {
        // Native controls remain available if autoplay is blocked by browser policy.
        v.play().catch(() => {});
      }
    }
  }
  function setAutomatic(on) {
    automatic = on;
    const label = on ? 'Pause videos' : 'Resume videos';
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.querySelector('path').setAttribute('d', on ? 'M4 3h4v14H4zm8 0h4v14h-4z' : 'M5 2.5 17 10 5 17.5z');
    for (const [row, videos] of rows) {
      for (const v of videos) { if (on) userPaused.delete(v); else stop(v); }
      sync(row);
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      // Observe the camera strip rather than the height of the whole section.
      if (e.isIntersecting && e.intersectionRatio >= .12) visible.add(e.target);
      else visible.delete(e.target);
      sync(e.target);
    }
  }, { threshold: [0, .12] });
  for (const [row, videos] of rows) {
    for (const v of videos) {
      v.addEventListener('pause', () => { if (!autoPauses.delete(v)) userPaused.add(v); });
      v.addEventListener('play', () => { userPaused.delete(v); });
    }
    observer.observe(row);
  }
  document.addEventListener('visibilitychange', () => rows.forEach((_, row) => sync(row)));
  motion.addEventListener('change', e => setAutomatic(!e.matches));
  toggle.addEventListener('click', () => setAutomatic(!automatic));
  setAutomatic(automatic);
  toggle.hidden = false;
})();
