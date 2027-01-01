/**
 * FILM-BAR-1: a film of hers is started, wound and made large with her own
 * bar, no longer with the browser's gray one. The bar lies over the lower edge
 * of the picture, wherever a page puts that, so no page needs another layout;
 * it goes while the film runs and nobody moves, and is back at the first
 * movement, key or pause. A press on the picture starts and stops it.
 */
const SIGNS = Object.freeze({
  play: "M8 5.2v13.6L19 12z", pause: "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z",
  loud: "M4 9.4v5.2h3.4L12 18.6V5.4L7.4 9.4zM14.6 8.2a5 5 0 0 1 0 7.6M17 5.6a8.6 8.6 0 0 1 0 12.8", mute: "M4 9.4v5.2h3.4L12 18.6V5.4L7.4 9.4zM15 9.6l5 4.8M20 9.6l-5 4.8",
  large: "M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15",
});
const QUIET = 2200;
/** 75.4 seconds are 1:15. */
export const filmClock = seconds => { const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0; return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`; };

export function filmBar(video, { words = text => text, sound = true } = {}) {
  const doc = video.ownerDocument, win = doc.defaultView, make = (tag, name = "") => Object.assign(doc.createElement(tag), { className: name });
  const button = name => { const node = make("button"); node.type = "button"; node.dataset.film = name; node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'; return node; };
  const sign = (node, name, label) => { const path = node.querySelector("path"); if (path.getAttribute("d") !== SIGNS[name]) path.setAttribute("d", SIGNS[name]); if (node.getAttribute("aria-label") !== label) node.setAttribute("aria-label", label); };
  const bar = make("div", "film-bar"), play = button("play"), seek = make("input"), clock = make("span"), loud = button("loud"), large = button("large");
  seek.type = "range"; seek.min = "0"; seek.step = "0.05"; seek.setAttribute("aria-label", words("Place in the film")); clock.translate = false; loud.hidden = !sound; large.hidden = !doc.fullscreenEnabled; sign(large, "large", words("Full screen"));
  bar.append(play, seek, clock, loud, large); video.controls = false;
  let timer = 0, held = false;
  const long = () => Number.isFinite(video.duration) ? video.duration : 0;
  const draw = () => {
    sign(play, video.paused ? "play" : "pause", words(video.paused ? "Play the film" : "Pause")); sign(loud, video.muted ? "mute" : "loud", words(video.muted ? "Turn the sound on" : "Turn the sound off"));
    seek.max = String(long() || 1); if (!held) seek.value = String(video.currentTime); seek.style.setProperty("--full", `${long() ? 100 * seek.value / long() : 0}%`);
    const told = `${filmClock(video.currentTime)} / ${filmClock(long())}`; if (clock.textContent !== told) clock.textContent = told; seek.setAttribute("aria-valuetext", told);
  };
  const wake = () => { win.clearTimeout(timer); bar.removeAttribute("data-quiet"); if (!video.paused) timer = win.setTimeout(() => { if (!video.paused && !held && !bar.matches(":has(:focus-visible)")) bar.dataset.quiet = ""; }, QUIET); };
  /** Where the picture is in the page, with the black beside a narrow film left out of it. */
  const place = () => {
    if (!video.isConnected || !video.offsetParent) { bar.hidden = true; return; }
    if (bar.parentElement !== video.parentElement) video.after(bar);
    const at = video.offsetParent === bar.offsetParent || !bar.offsetParent ? { left: video.offsetLeft, top: video.offsetTop } : null; if (!at) return;
    bar.hidden = video.hidden || !video.videoWidth; Object.assign(bar.style, { left: `${at.left + video.clientLeft}px`, top: `${at.top + video.clientTop + video.clientHeight}px`, width: `${video.clientWidth}px` });
  };
  const turn = () => { if (video.paused) void video.play().catch(() => {}); else video.pause(); };
  play.addEventListener("click", turn); video.addEventListener("click", () => { if (!video.controls) turn(); });
  seek.addEventListener("input", () => { held = true; video.currentTime = Number(seek.value); draw(); }); seek.addEventListener("change", () => { held = false; draw(); wake(); });
  loud.addEventListener("click", () => { video.muted = !video.muted; draw(); });
  // On the whole screen only the picture itself can stand, so there the browser's bar helps out.
  large.addEventListener("click", () => void video.requestFullscreen?.().catch(() => {})); video.addEventListener("fullscreenchange", () => { video.controls = doc.fullscreenElement === video; });
  for (const name of ["play", "pause", "ended", "timeupdate", "loadedmetadata", "volumechange", "seeked"]) video.addEventListener(name, draw);
  for (const name of ["play", "pause", "ended", "pointermove", "pointerdown"]) video.addEventListener(name, wake); for (const name of ["pointermove", "focusin", "keydown"]) bar.addEventListener(name, wake);
  for (const name of ["loadedmetadata", "emptied", "error"]) video.addEventListener(name, place);
  const watch = new win.ResizeObserver(place); watch.observe(video); draw(); win.requestAnimationFrame(place);
  return { bar, place, draw };
}
