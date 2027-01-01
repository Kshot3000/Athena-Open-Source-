// For the browser proofs of the home screen's sky.
/** The least contrast of any word on the home screen, or of what `which` names, with what is right behind it: the sky and its own soft shadow. */
export async function faintest(page, which = ".oly-name,.oly-under *") {
  const words = await page.evaluate(which => {
    const all = [...document.querySelectorAll(which)].filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && getComputedStyle(n).backgroundClip !== "text");
    const found = all.map(n => { const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect(); return { words: n.textContent.trim().slice(0, 30), colour: getComputedStyle(n).color, x: r.x, y: r.y, w: r.width, h: r.height }; }).filter(r => r.w && r.h);
    const sheet = new CSSStyleSheet(); sheet.replaceSync(`:is(${which}){color:transparent!important;-webkit-text-fill-color:transparent!important}`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return found;
  }, which);
  await page.waitForTimeout(300);
  const picture = (await page.screenshot()).toString("base64");
  return page.evaluate(async ({ words, picture }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: "image/png" }));
    const canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext("2d", { willReadFrequently: true }); pen.drawImage(image, 0, 0);
    const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
    return words.map(word => {
      const { data } = pen.getImageData(Math.round(word.x), Math.round(word.y), Math.max(1, Math.round(word.w)), Math.max(1, Math.round(word.h))), under = [];
      for (let i = 0; i < data.length; i += 4) under.push(light([data[i], data[i + 1], data[i + 2]]));
      under.sort((a, b) => a - b);
      const own = light((word.colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)), behind = under[Math.floor(under.length * .9)];
      return { words: word.words, contrast: Number(((Math.max(own, behind) + .05) / (Math.min(own, behind) + .05)).toFixed(1)) };
    }).sort((a, b) => a.contrast - b.contrast);
  }, { words, picture });
}
