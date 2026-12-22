"""Optional browser regression pass. Requires Playwright for Python and Chromium.

Run python scripts/check-launch-ui.py from apps/athena-aegis.
Set CHROMIUM_PATH to test an existing local browser executable.
Uses isolated contexts, local example data and the shared browser UI only.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width, height):
    errors = []
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate("document.fonts.ready")
    page.wait_for_selector(".oly-orb")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "The page scrolls sideways"
    assert page.evaluate("""() => ['mobile-menu', 'prompt', 'send-button'].every(id => {
        const e = document.getElementById(id), r = e.getBoundingClientRect();
        return r.bottom <= innerHeight && e.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
      })"""), "The menu or the Ask bar is covered or off screen"
    page.click("#mobile-menu")
    assert page.evaluate("document.activeElement.id === 'menu-close' && document.querySelector('#workspace-menu').scrollTop === 0")
    page.keyboard.press("Escape")
    assert page.evaluate("document.activeElement.id === 'mobile-menu'")
    for button, dialog in [
        ("nav-tools", "tool-library-dialog"), ("find-conversations", "search-dialog"),
        ("nav-photos", "photo-dialog"), ("nav-memory", "memory-dialog"),
        ("nav-skills", "skill-dialog"), ("nav-pulse", "pulse"),
    ]:
        page.click("#mobile-menu")
        page.click(f"#{button}")
        page.wait_for_selector(f"#{dialog}[open]")
        page.keyboard.press("Escape")
        page.wait_for_selector("dialog[open]", state="detached")
    page.click("#mobile-menu")
    with page.expect_file_chooser() as picker:
        page.click("#nav-files")
    picker.value.set_files([])

    page.fill("#prompt", "Ordinary chat")
    assert page.is_disabled("#send-button")
    for command in ("Remember that I prefer short updates.", "Remind me in 20 minutes to review the checklist."):
        page.fill("#prompt", command)
        page.click("#send-button")
        assert page.input_value("#prompt") == ""
    assert page.locator("#messages .message").count() == 4
    page.evaluate("""() => {
      localStorage.setItem('athena.keepConversations','on');
      localStorage.setItem('athena.conversations.v1','{"v":99}');
    }""")
    page.reload()
    page.wait_for_selector(".oly-orb")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert page.evaluate("localStorage.getItem('athena.conversations.v1')") == '{"v":99}'
    assert not errors, errors
    page.close()
    print(f"PASS {width} x {height}", flush=True)


if __name__ == "__main__":
    ui = Path(__file__).resolve().parents[1] / "ui"
    handler = partial(Handler, directory=str(ui))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            for size in [(320, 568), (360, 740), (390, 844), (412, 915),
                         (740, 360), (768, 1024), (850, 610), (1440, 900)]:
                exercise(browser, f"http://127.0.0.1:{server.server_port}/", *size)
        finally:
            browser.close()
            server.shutdown()
