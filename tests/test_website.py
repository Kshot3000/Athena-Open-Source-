"""Static website integrity checks, deliberately dependency-free.

These checks validate assets, references and basic document structure.
They do not replace a real browser/device/accessibility audit.
"""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1] / "website"
PAGES = ["index.html", "athena.html", "aegis.html",
         "experience.html",
         "integration.html", "legal.html"]


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.refs = []
        self.images = []
        self.navs = []
        self.main_count = 0
        self.h1_count = 0

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if props.get("id"):
            if props["id"] in self.ids:
                raise ValueError(f"duplicate id: {props['id']}")
            self.ids.add(props["id"])
        if tag == "a" and props.get("href"):
            self.refs.append(props["href"])
        if tag in {"link", "script", "img", "source"}:
            uri = props.get("href") if tag == "link" else props.get("src")
            if tag == "source":
                uri = (props.get("srcset") or "").split(",")[0].strip().split(" ")[0]
            if uri:
                self.refs.append(uri)
        if tag == "img":
            self.images.append(props)
        if tag == "main":
            self.main_count += 1
        if tag == "h1":
            self.h1_count += 1
        if tag == "nav":
            self.navs.append(props)


class WebsiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {}
        for page in PAGES:
            doc = PageParser()
            doc.feed((ROOT / page).read_text(encoding="utf-8"))
            cls.pages[page] = doc

    def test_html_has_one_landmark_and_h1(self):
        for name, doc in self.pages.items():
            with self.subTest(page=name):
                self.assertEqual(doc.main_count, 1)
                self.assertEqual(doc.h1_count, 1)
                self.assertTrue(doc.navs)

    def test_local_links_and_fragments_resolve(self):
        for name, doc in self.pages.items():
            for ref in doc.refs:
                with self.subTest(page=name, link=ref):
                    parsed = urlsplit(ref)
                    if parsed.scheme or parsed.netloc or ref.startswith("//"):
                        continue
                    target = (ROOT / name).parent / unquote(parsed.path) if parsed.path else ROOT / name
                    self.assertTrue(target.is_file(), f"{name} references missing {ref}")
                    if parsed.fragment and target.suffix == ".html":
                        target_doc = self.pages.get(target.name)
                        self.assertIsNotNone(target_doc, f"untracked local HTML {ref}")
                        self.assertIn(unquote(parsed.fragment), target_doc.ids, f"broken fragment: {ref}")

    def test_images_have_accessible_alt_text(self):
        for name, doc in self.pages.items():
            for img in doc.images:
                with self.subTest(page=name, src=img.get("src")):
                    self.assertIn("alt", img)
                    self.assertTrue(img["alt"].strip() or img.get("role") == "presentation")

    def test_accessible_motion_and_narration_controls(self):
        html = (ROOT / "experience.html").read_text(encoding="utf-8")
        css = (ROOT / "experience.css").read_text(encoding="utf-8")
        js = (ROOT / "experience.js").read_text(encoding="utf-8")
        self.assertIn('id="motion-toggle"', html)
        self.assertIn('id="voice-status"', html)
        self.assertIn('aria-live="polite"', html)
        self.assertIn("prefers-reduced-motion", css)
        self.assertIn("speechSynthesis", js)
        self.assertIn("speech.speak(utterance)", js)
        self.assertIn('addEventListener("click", speak)', js)
        self.assertNotIn("getUserMedia", js)
        self.assertNotIn("recognition.start", js)

    def test_avatar_visual_engine_respects_pause_and_reduced_motion(self):
        html = (ROOT / "experience.html").read_text(encoding="utf-8")
        css = (ROOT / "avatar-stage.css").read_text(encoding="utf-8")
        js = (ROOT / "avatar-stage.js").read_text(encoding="utf-8")
        self.assertIn('id="avatar-atmosphere"', html)
        self.assertIn('class="oracle-sigil"', html)
        self.assertIn("avatar-stage.js", html)
        self.assertIn("avatar-stage.css", html)
        self.assertIn("prefers-reduced-motion", css)
        self.assertIn(".motion-off", css)
        self.assertIn("prefers-reduced-motion: reduce", js)
        self.assertIn('document.body.classList.contains("motion-off")', js)
        self.assertIn("IntersectionObserver", js)
        self.assertIn("ResizeObserver", js)
        self.assertIn("devicePixelRatio", js)
        self.assertIn("MAX_PARTICLES", js)
        self.assertNotIn("speechSynthesis", js)
        self.assertNotIn("getUserMedia", js)
        self.assertNotIn("fetch(", js)

    def test_prelaunch_and_product_transparency(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8").lower()
        experience = (ROOT / "experience.html").read_text(encoding="utf-8").lower()
        self.assertIn("private", home)
        # The paid-editions page is not part of the free open-source
        # edition (Kyle, 2026-12-21: free, no billing).
        self.assertFalse((ROOT / "editions.html").exists())
        self.assertIn("not a live athena conversation", experience)
        # No email contact flow in the open-source edition: questions
        # go to the public GitHub Issues page (see website/app.js).
        self.assertNotIn("mailto:", (ROOT / "app.js").read_text(encoding="utf-8"))

    def test_dual_worlds_have_separate_accessible_page_routes(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        athena = (ROOT / "athena.html").read_text(encoding="utf-8")
        aegis = (ROOT / "aegis.html").read_text(encoding="utf-8")
        for page in (home, athena, aegis):
            self.assertIn("./worlds.css", page)
            self.assertIn("./worlds.js", page)
            self.assertIn('id="world-motion-toggle"', page)
            self.assertIn("./index.html", page)
        self.assertIn('href="./athena.html"', home)
        self.assertIn('href="./aegis.html"', home)
        self.assertIn("Digital Acropolis", athena)
        self.assertIn("Spartan Citadel", aegis)
        self.assertIn('id="gate-result"', aegis)
        self.assertIn("STATIC DEMONSTRATION", aegis)

    def test_world_art_is_self_contained_and_no_external_asset_fetch(self):
        home_css = (ROOT / "worlds.css").read_text(encoding="utf-8")
        for asset in ("digital-acropolis.svg", "digital-sparta.svg"):
            path = ROOT / "assets" / asset
            self.assertTrue(path.is_file(), asset)
            source = path.read_text(encoding="utf-8")
            self.assertIn("<svg", source)
            self.assertIn("</svg>", source)
            self.assertNotIn("<script", source)
            without_namespace = source.replace(
                'xmlns="http://www.w3.org/2000/svg"', "")
            self.assertNotIn("http://", without_namespace)
            self.assertNotIn("https://", without_namespace)
            self.assertIn(asset, home_css)

    def test_world_interaction_does_not_impersonate_live_ai_or_audio(self):
        js = (ROOT / "worlds.js").read_text(encoding="utf-8")
        css = (ROOT / "worlds.css").read_text(encoding="utf-8")
        self.assertIn("prefers-reduced-motion", js)
        self.assertIn("IntersectionObserver", js)
        self.assertIn("world-paused", js)
        self.assertIn("STATIC DEMONSTRATION", (ROOT / "aegis.html").read_text(encoding="utf-8"))
        self.assertIn("prefers-reduced-motion", css)
        self.assertNotIn("speechSynthesis", js)
        self.assertNotIn("getUserMedia", js)
        self.assertNotIn("fetch(", js)

    def test_home_retains_inquiry_and_integration_paths(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        for anchor in ("why", "solutions", "integrate", "security",
                       "platforms", "pricing", "faq", "contact"):
            self.assertIn(f'id="{anchor}"', home)
        for field in ("inquiry-form", "inquiry-name", "inquiry-email",
                      "inquiry-plan", "inquiry-message", "inquiry-feedback"):
            self.assertIn(f'id="{field}"', home)
        self.assertIn('value="Athena Open Source"', home)
        self.assertIn("./integration.html", home)
        # Free open-source edition: the access section says so plainly.
        self.assertIn("no purchase, no billing", home.lower())
        self.assertNotIn('href="https://checkout.', home)  # no payment checkout links: Athena is free

    def test_home_free_download_section_with_model_choice(self):
        # SITE-DOWNLOAD-1: a free-download section with the model-choice
        # cards Kyle ordered, honest about proven vs pending, and with
        # download buttons that resolve to the repo's GitHub Releases
        # page (never a fabricated installer link).
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="download"', home)
        section = home.split('id="download"', 1)[1].split("</section>", 1)[0]
        for model in ("MUSE GLIMMER 1.5 30B", "QWEN3.5-4B", "QWEN3.5-2B"):
            self.assertIn(model, section)
        # SITE-LINEUP-2B-1: since PHONE-2B-1 (PR #543, Kyle 2026-12-23)
        # the Android standard is Qwen3.5-2B and the 4B is never the
        # phone's brain; the page must never again present the 4B as
        # the Android standard. The 0.8B Lite stays named for slower
        # phones.
        self.assertIn("0.8B Lite", section)
        self.assertNotIn("Android standard running on Hexagon", home)
        self.assertNotIn("weaker PCs and Android run Qwen3.5-4B", home)
        self.assertNotIn("ATHENA FOR MOBILE</strong><small>Qwen3.5-4B", home)
        self.assertIn(
            "https://github.com/Kshot3000/Athena-Open-Source-/releases", section)
        # One app, one in-app choice — nobody downloads two phone builds.
        self.assertIn("nobody downloads two phone builds", section.lower())
        # Honest framing (SITE-DOWNLOAD-STATUS-1): still in development
        # and not finished yet, but the early test builds ARE published
        # on GitHub Releases (Windows 0.1.4, Android 0.1.4) — the page
        # must say so and must never again claim a packaged release is
        # still "in preparation". Kokoro first listen still owed, early
        # releases unsigned.
        lowered = section.lower()
        for pending in ("not finished yet",
                        "early test builds are published",
                        "windows 0.1.4", "android 0.1.4",
                        "first listen is still owed", "unsigned"):
            self.assertIn(pending, lowered)
        self.assertNotIn("in preparation", home.lower())
        self.assertNotIn("being prepared", home.lower())
        # No payment path anywhere in the download section.
        for banned in ("stripe", "checkout", "$"):
            self.assertNotIn(banned, lowered)

    def test_owner_selected_opening_hero_is_unchanged_and_sharp(self):
        # User approved the two original 1229x1536 first-fold portraits.
        # Their exact bytes and the first hero's CSS remain unchanged.
        import hashlib
        expected = {
            "athena-canon.jpg": (635_508, "9fadc30d0929954e159b56f3a419783c72b822a61975bb3cf5505345da4a80bf"),
            "aegis-canon.jpg": (669_696, "5f2a00ab90c76744cd96dd77722d45df73721758864d99265fc491ed91ce6954"),
        }
        for name, (size, sha256) in expected.items():
            with self.subTest(asset=name):
                data = (ROOT / "assets" / name).read_bytes()
                self.assertEqual(len(data), size)
                self.assertTrue(data.startswith(b"\xff\xd8\xff"))
                self.assertEqual(hashlib.sha256(data).hexdigest(), sha256)

        home = (ROOT / "index.html").read_text(encoding="utf-8")
        canon_css = (ROOT / "canonical-worlds.css").read_text(encoding="utf-8")
        living_css = (ROOT / "living-realms.css").read_text(encoding="utf-8")
        self.assertIn('<link rel="preload" href="./assets/athena-canon.jpg"', home)
        self.assertIn('<link rel="preload" href="./assets/aegis-canon.jpg"', home)
        self.assertIn(".home-world .threshold-athena {", canon_css)
        self.assertIn(".home-world .threshold-aegis {", canon_css)
        # Only the opening hero uses these two images as CSS backgrounds.
        for css in (canon_css, living_css):
            self.assertEqual(css.count("athena-canon.jpg"), 1)
            self.assertEqual(css.count("aegis-canon.jpg"), 1)

    def test_uploaded_robotic_and_editorial_images_are_exact(self):
        import hashlib
        uploaded = {
            "athena-android-oracle.jpg": (658_232, "c17d14a71e807617fba20dbdc993a59a331983e49d277f3ceaa9e7e17796f1ae"),
            "aegis-android-sentinel.jpg": (656_591, "63d81710de7b216f81a867e71facc7b274f53e56c8d60be37175e3776a022428"),
            "athena-marble-wisdom.jpg": (528_319, "6a7266ea298dd4381a13de3e62fd7613a8d037bf54c9c68739f1810d1377697f"),
            "aegis-spartan-patrol.jpg": (296_926, "d6ef5befd3e7ce9c806eb14ed99fdd0fdcd09729b435dc70b8238befca3bc430"),
        }
        for name, (size, sha256) in uploaded.items():
            with self.subTest(asset=name):
                path = ROOT / "assets" / name
                self.assertTrue(path.is_file())
                data = path.read_bytes()
                self.assertTrue(data.startswith(b"\xff\xd8\xff"))
                self.assertEqual(len(data), size)
                self.assertEqual(hashlib.sha256(data).hexdigest(), sha256)

        for name in ("athena-holographic-book.webp",
                     "athena-throne-intelligence.webp"):
            data = (ROOT / "assets" / name).read_bytes()
            self.assertGreater(len(data), 200_000)
            self.assertLess(len(data), 900_000)
            self.assertEqual(data[:4], b"RIFF")
            self.assertEqual(data[8:12], b"WEBP")

    def test_every_visible_character_portrait_is_distinct(self):
        import re
        expected = {
            "index.html": [
                "athena-android-oracle.jpg",
                "aegis-android-sentinel.jpg",
                "athena-marble-wisdom.jpg",
                "aegis-spartan-patrol.jpg",
            ],
            "athena.html": ["athena-water.webp"],
            "aegis.html": ["aegis-fire.webp"],
            "experience.html": ["athena-holographic-book.webp"],
        }
        shown = []
        for page, portraits in expected.items():
            markup = (ROOT / page).read_text(encoding="utf-8")
            images = re.findall(r'<img\b[^>]*src="\./assets/([^"]+)"', markup)
            images = [name for name in images
                      if name.startswith(("athena-", "aegis-"))
                      and name.endswith((".jpg", ".webp", ".avif"))]
            with self.subTest(page=page):
                self.assertEqual(images, portraits)
                for name in images:
                    self.assertTrue((ROOT / "assets" / name).exists())
            shown.extend(images)
        self.assertEqual(len(shown), len(set(shown)),
                         "Each visible character appearance must use different art")
        self.assertNotIn("athena-canon.jpg", shown)
        self.assertNotIn("aegis-canon.jpg", shown)

        # Paired picture/source variants must agree on the same asset.
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertEqual(home.count('srcset="./assets/aegis-android-sentinel.jpg"'), 1)
        self.assertEqual(home.count('srcset="./assets/aegis-spartan-patrol.jpg"'), 1)
        for page in ("index.html", "athena.html", "aegis.html"):
            html = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("./living-realms.css", html)
            self.assertIn("./canonical-worlds.css", html)
            self.assertIn('data-realm=', html)
        self.assertIn('class="guardian-portrait"', (ROOT / "aegis.html").read_text(encoding="utf-8"))
        self.assertIn('class="guardian-scan"', (ROOT / "aegis.html").read_text(encoding="utf-8"))

    def test_social_card_composes_the_two_exact_characters(self):
        import hashlib
        card = ROOT / "assets" / "athena-aegis-share-card.webp"
        self.assertTrue(card.is_file())
        self.assertEqual(hashlib.sha256(card.read_bytes()).hexdigest(),
                         "db1c2ec69310d2e5ac5f413cf154bec65ea9334143d8988dacf9d8d1c3eed22a")
        for page in ("index.html", "athena.html", "aegis.html",
                     "experience.html"):
            html = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("athena-aegis-share-card.webp", html)

    def test_canonical_environment_preserves_accessibility(self):
        css = (ROOT / "canonical-worlds.css").read_text(encoding="utf-8")
        self.assertIn("prefers-reduced-motion:reduce", css)
        self.assertIn(".world-paused", css)
        self.assertIn("athena-canon.jpg", css)
        self.assertIn("aegis-canon.jpg", css)
        self.assertIn("canon-water-float", css)
        self.assertIn("canon-fire-float", css)
        self.assertIn("filter:none", css)
        self.assertNotIn("filter:blur(", css)

    def test_water_and_fire_motion_is_accessible_and_voice_independent(self):
        css = (ROOT / "living-realms.css").read_text(encoding="utf-8")
        js = (ROOT / "living-realms.js").read_text(encoding="utf-8")
        guardian = (ROOT / "guardian.css").read_text(encoding="utf-8")
        self.assertIn(".world-paused", css)
        self.assertIn("prefers-reduced-motion", css)
        self.assertIn("prefers-reduced-motion", js)
        self.assertIn("world-paused", js)
        self.assertIn("motion-off", js)
        self.assertIn("IntersectionObserver", js)
        self.assertIn("ResizeObserver", js)
        self.assertIn("devicePixelRatio", js)
        self.assertIn('scene.kind === "fire"', js)
        self.assertIn('scene.kind === "duality"', js)
        self.assertIn("prefers-reduced-motion:reduce", guardian)
        self.assertNotIn("speechSynthesis", js)
        self.assertNotIn("getUserMedia", js)
        self.assertNotIn("fetch(", js)

    def test_original_legacy_art_remains_for_compatibility(self):
        self.assertTrue((ROOT / "assets" / "athena-goddess.webp").is_file())
        self.assertTrue((ROOT / "assets" / "athena-water.webp").is_file())
        self.assertTrue((ROOT / "assets" / "aegis-fire.webp").is_file())


if __name__ == "__main__":
    unittest.main()
