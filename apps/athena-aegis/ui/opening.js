// FAST-START-2: the home screen stands there before the rest of her is read.
//
// Reading her program takes a phone a few seconds. This short piece runs
// first of all. It gives a phone its own night at once, and puts a still
// picture of the orb where the real one stood when she was last seen in a
// window of this size (opening-place.mjs keeps that). The real orb then comes
// up over it. Nothing here says anything about her state.
(() => {
  const root = document.documentElement;
  // The same question app.js asks.
  if (/Android/i.test(navigator.userAgent)) root.dataset.simple = "true", root.dataset.light = "on";
  try {
    const { w, h, x, y, size } = JSON.parse(localStorage.getItem("athena.opening.v1") ?? "{}");
    if (w !== innerWidth || h !== innerHeight || ![x, y, size].every(Number.isFinite) || size < 40 || size > 4000) return;
    for (const [name, value] of Object.entries({ x, y, size })) root.style.setProperty(`--opening-${name}`, `${value}px`);
    root.dataset.opening = "true";
  } catch { /* Without storage she opens as she did the first time. */ }
})();
