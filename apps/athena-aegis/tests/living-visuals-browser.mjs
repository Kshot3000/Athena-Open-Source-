import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const captures = process.env.ATHENA_ALIVE_CAPTURES;
if (captures) await mkdir(captures, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    let running = false;
    const status = () => ({
      state: running ? "ready" : "not_installed",
      model: "Qwen3.8-27B", platform: "windows",
      description: running ? "The on-device Qwen model is ready." : "Start the bundled model to begin."
    });
    window.__TAURI__ = { core: { invoke: async (command, args) => {
      if (command === "qwen_status") return status();
      if (command === "start_qwen") {
        await new Promise(resolve => { window.finishLoading = resolve; });
        running = true;
        return status();
      }
      if (command === "qwen_chat") {
        const lastText = [...(args.request.messages || [])].reverse()
          .map(message => message?.content || "").find(text => text.trim()) || "";
        if (lastText.includes("first-run plan")) {
          await new Promise(resolve => { window.finishThinking = resolve; });
          return { content: "Keep the first release local. Verify the installer, try an offline chat, and check that cancellation leaves the draft editable." };
        }
        return { content: "Start with a clean Windows profile. Install the signed package, disconnect the network, and open both Athena and Aegis. Send a short prompt in each mode, then check restart behavior." };
      }
    } } };
  });
  await page.goto("http://127.0.0.1:8854/");
  const panel = page.locator("#workspace-menu");
  const status = page.locator("#sidebar-model");
  const assertStatusInView = async () => {
    const box = await status.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= page.viewportSize().height,
      "Runtime status should be visible without scrolling the panel");
  };
  const ambient = page.locator(".ambient-bg");
  const ambientStyle = async property => ambient.evaluate(
    (element, key) => getComputedStyle(element, "::before")[key], property
  );
  const assertContrast = async (surface, text, minimum, translucent = false, pseudo = null) => {
    const contrast = await page.locator(surface).evaluate((element, {text, pseudo}) => {
      const channels = color => color.match(/[\d.]+/g).map(Number);
      const luminance = values => {
        const [red, green, blue] = values.map(channel => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const [red, green, blue, alpha = 1] = channels(getComputedStyle(element).backgroundColor);
      const textColor = channels(getComputedStyle(element.querySelector(text), pseudo).color);
      // A pure white scene behind the chat gives the lowest contrast for light text.
      const brightest = [red, green, blue].map(channel => channel * alpha + 255 * (1 - alpha));
      return { alpha, ratio: (luminance(textColor) + 0.05) / (luminance(brightest) + 0.05) };
    }, {text, pseudo});
    assert.equal(contrast.alpha < 1, translucent);
    assert.ok(contrast.ratio >= minimum, `${surface} contrast: ${contrast.ratio}`);
    return contrast.ratio;
  };
  const motion = () => page.evaluate(() => [
    getComputedStyle(document.querySelector(".ambient-bg"), "::before"),
    getComputedStyle(document.querySelector(".ambient-light")),
    getComputedStyle(document.querySelector(".sidebar"), "::before")
  ].map(style => [style.animationName, style.animationPlayState]));
  const assertPlayState = async next => {
    for (const [name, state] of await motion()) {
      assert.notEqual(name, "none");
      assert.equal(state, next, name);
    }
  };
  const capture = async name => {
    if (!captures) return;
    await ambient.evaluate(async layer => {
      const background = getComputedStyle(layer, "::before").backgroundImage;
      const image = new Image();
      image.src = background.slice(5, -2);
      await image.decode();
    });
    await page.screenshot({ path: join(captures, name), type: "jpeg", quality: 88 });
  };
  const send = async content => {
    await page.locator("#prompt").fill(content);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
  };

  await page.locator('#workspace-menu[data-model-state="not_installed"]').waitFor();
  assert.equal(await panel.getAttribute("data-persona"), "athena");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(await ambientStyle("animationName"), "water-current");
  assert.match(await ambientStyle("backgroundImage"), /athena-water\.webp/);
  const initialTransform = await ambientStyle("transform");
  await page.waitForFunction(previous =>
    getComputedStyle(document.querySelector(".ambient-bg"), "::before").transform !== previous, initialTransform);

  // APP-INSPECTOR-RUNTIME-1: the app auto-loads Qwen on launch, so the Inspector
  // button may already (truthfully) read "Loading…" and be disabled; click only if live.
  const inspectorStart = page.locator("#inspector-start");
  if (await inspectorStart.isEnabled()) await inspectorStart.click();
  await page.locator('#workspace-menu[data-activity="loading"]').waitFor();
  assert.match(await inspectorStart.textContent(), /Loading/);
  assert.equal(await inspectorStart.isDisabled(), true);
  assert.match(await status.textContent(), /Loading/);
  assert.match(await page.locator("#runtime-description").textContent(), /Preparing the bundled Qwen runtime/);
  await assertStatusInView();
  await assertContrast(".topbar", "#sidebar-model", 4.5, true);
  await capture("01-athena-water-loading.jpg");
  await page.evaluate(() => window.finishLoading());
  await page.locator('#workspace-menu[data-model-state="ready"][data-activity="idle"]').waitFor();
  await send("What should I test before releasing the offline Windows app?");
  await page.getByText(/Start with a clean Windows profile/).waitFor();
  await page.locator('#workspace-menu[data-activity="idle"]').waitFor();
  assert.match(await status.textContent(), /Ready/);
  const athenaContrast = await assertContrast(".message-athena .message-body", ".message-content", 7, true);
  await assertContrast(".composer-wrap", "textarea", 7, true);
  await assertContrast(".composer-wrap", "textarea", 4.5, true, "::placeholder");
  await capture("02-athena-water-chat.jpg");

  // APP-AEGIS-NO-TAB-1: Aegis has no tab of his own — the mode
  // switch is gone and a new conversation stays Athena's.
  assert.equal(await page.locator("#switch-aegis").count(), 0);
  assert.equal(await page.locator("#switch-athena").count(), 0);
  await page.getByRole("button", { name: "New conversation" }).click();
  assert.equal(await panel.getAttribute("data-persona"), "athena");
  assert.match(await ambientStyle("backgroundImage"), /athena-water\.webp/);
  assert.match(await page.locator("#hero-portrait").getAttribute("src"), /athena-launch\.webp/);
  await page.locator("#hero-portrait").evaluate(image => image.decode());
  await capture("03-athena-water-ready.jpg");

  await send("Review the first-run plan for an offline launch.");
  await page.locator('#workspace-menu[data-model-state="ready"][data-activity="thinking"]').waitFor();
  assert.match(await page.locator("#inspector-runtime").textContent(), /Thinking/);
  await assertContrast(".topbar", "#sidebar-model", 4.5, true);
  await page.getByRole("button", { name: "Stop", exact: true }).waitFor();
  await capture("04-athena-water-thinking.jpg");

  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await assertPlayState("paused");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await assertPlayState("running");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await assertPlayState("paused");
  await page.evaluate(() => {
    delete document.hidden;
    window.dispatchEvent(new Event("focus"));
    window.finishThinking();
  });
  await page.getByText(/Keep the first release local/).waitFor();
  await page.locator('#workspace-menu[data-activity="idle"]').waitFor();

  const replyContrast = await assertContrast(".message-athena .message-body", ".message-content", 7, true);
  await assertContrast(".message-user .message-body", ".message-content", 7, true);
  await assertContrast(".composer-wrap", "textarea", 7, true);
  await assertContrast(".composer-wrap", "textarea", 4.5, true, "::placeholder");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual((await motion()).map(([name]) => name), ["none", "none", "none"]);
  assert.match(await ambientStyle("backgroundImage"), /athena-water\.webp/);

  await page.setViewportSize({ width: 360, height: 740 });
  await page.locator("#mobile-menu").click();
  await panel.waitFor();
  assert.equal(await panel.getAttribute("data-persona"), "athena");
  assert.match(await status.textContent(), /Ready/);
  await assertStatusInView();
  assert.match(await ambientStyle("backgroundImage"), /athena-water\.webp/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const drawerEdge = await panel.evaluate(element => element.getBoundingClientRect().right);
  const clip = await page.locator("#workspace").evaluate(element => getComputedStyle(element).clipPath);
  assert.match(clip, /^inset\(0px 0px 0px [\d.]+px\)$/);
  assert.ok(Math.abs(parseFloat(clip.split(" ").at(-1)) - drawerEdge) < 1);
  await capture("05-athena-static-mobile-panel.jpg");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#mobile-menu").getAttribute("aria-expanded"), "false");
  console.log(`Passed water motion, loading/ready/thinking sidebar, blur/hidden pause, reduced motion and 360px navigation. Transcript contrast: Athena ${athenaContrast.toFixed(2)}:1, reply ${replyContrast.toFixed(2)}:1.`);
} finally {
  await browser.close();
}
