# Athena — the goddess in the water

Design package v1 · Sol · 2026-12-04 · APP-FACE-4, with the visual slices of APP-FACE-6 and APP-ORB-5.

**Review status:** proposed original figure, ready for Muse's implementation review and Kyle's face approval. This is a design package and a local motion storyboard. It does not install a voice, vision engine or model. No product application code is changed by this package.

## 1. The accepted visual direction

Start with Kyle's committed [conversation bust](../council/reviews/design_face/goddess-bust-reference.jpg) and [launch figure](../council/reviews/design_face/goddess-fullbody-reference.jpg). His subsequent cyan mesh reference changes the material treatment of the **upper body into a hologram**. His subsequent column direction adds **Ancient Greek columns at both sides of the background**. Those corrections take precedence over the initial solid-marble atlas experiment, which is not included as a production candidate.

Athena's recognizable face is a serene, original female goddess with ivory marble surface islands, fine gold veins, pale water-blue eyes and a Corinthian helmet outlined in gold. Her helmet, hair, neck, draped upper body and presenting arm resolve through translucent cyan circuit mesh. Water shows through the projection. The face retains more opacity than the torso so her expression remains readable. She neither smiles for a camera nor mimics a real performer. Her mechanical owl has ivory feather plates, gold mechanisms and small cyan eyes. The owl is an identity companion, not another agent or a status icon.

Gold is **#eec96f**. The working light is pale water cyan, with the shipped selection blue **#a9c6e8**. **#b91c1c** is an Aegis block signal only. No red planets, red jewelry, purple atmosphere, fire or decorative red highlights appear in Athena's presence. Aegis artwork elsewhere remains the male Spartan in bronze Corinthian helmet and red crest. His figure is not replaced by Athena's blocked pose.

The launch form uses a gold sun-ray crown and full cyan circuit-woven peplos. Conversation uses the helmet and upper body. Both share the same face and material family. Keep the full-figure hero out of the conversation texture set after the entry transition. The original cosmic A medallion is reused unchanged, not redrawn or put on a new character badge.

## 2. One composition, mobile first

The goddess rises visually from the same marble Ionic pedestal and dark water as the orrery. Its gold core remains the anchor beneath her sternum; cyan tracks arc around the upper body, with the engraved ring behind her head. The ring is an instrument in her world, not a second portrait. It never obscures the eyes. Columns frame the far sides.

**Owner rule (Kyle, 2026-12-06): Aegis appears only as a shield, only on a threat.** Aegis has no tab and no standing portrait. His one visual manifestation is the shield — surfacing for anything security-related (a threat, a virus warning, an Aegis block/denial, a scan finding, a suspicious-content warning, or a malware alert from the AV track) and receding when it clears. Athena is the only standing presence in the conversation.

**Owner direction (Kyle, 2026-12-06): the base rings grow, and the orbs ride them.** The rings floating around her pedestal base should be larger — wide enough to carry the working orbs seated ON the rings, travelling in orbit around her at their varied speeds (the APP-ORB-5 orrery behaviour, brought down to her base). The constellation stops being a free-floating field and becomes her orbital instrument: each orb has a ring, a seat, and an orbital period. The Pull is unchanged in spirit — a selected orb leaves its ring seat and travels to the dock below her presenting hand; cancel returns it to its seat. Ring/orbit motion stays inside the existing motion budget (composited transforms, pause on blur/hidden, canonical 0-degree rings under reduced motion), and no orb's identity, label, or Aegis gating changes because it rides a ring. Prototype in APP-FACE-7; measure in APP-FACE-5. At phone width they occupy approximately the outside 5–8% of the scene, with their shafts falling into shadow. They are static architecture, not navigation rails.

The provided phone canvases are **412 × 915 CSS px** (Fold7 cover review canvas) and **390 × 844 CSS px** (standard phone review canvas), at 1× export. They are design canvases, not measurements of Kyle's physical Fold7 viewport. Muse must use the measured WebView width, safe-area insets and visual viewport; do not identify the phone or guess its DPR to choose a layout. The source scales continuously down to 320 CSS px. On the unfolded display, preserve the portrait's scale and put reading content alongside it; do not stretch her face to fill the width.

At 412 px, a 70 px opaque header precedes a scene at least 446 px high, expanding with the review canvas. The upper-body head and shoulders occupy the central approximately 240 px. A 48 px touch envelope surrounds each working orb; its visible jewel can be 27 px. Names remain upright on opaque plates. State, model readiness and the input controls are separate opaque surfaces below the water. The reading state reduces the scene to 200 px and gives the file the foreground. The keyboard may reduce the scene further or hide it; preserving the ask controls outranks displaying Athena's torso. The existing `orb-keyboard` decision supplies the shift.

The main review is [preview.html](../council/reviews/design_face/preview.html). Serve the repository root with `python -m http.server 8877`, then open `/council/reviews/design_face/preview.html`. The review controls are outside the phone. The phone always identifies itself as a design preview; fixture names are explicitly fictional. No microphone, camera, remote service, model or payment connection is used. `?state=listening&capture=1` selects a repeatable still. Available states are idle, listening, thinking, speaking, blocked, paused, reduced, summon, opened and launch.

## 3. Layered source and rig

All artwork is under [design_face/source/](../council/reviews/design_face/source/). The source is a lossless RGBA WebP atlas plus editable SVG viewports and a composite SVG. The four atlas pieces were generated **separately in one atlas**, not cut out of a flattened scene. The component viewports reference one shared texture and preserve its alpha. `rig.json` gives exact geometry, pivots, overlap and material opacity. `athena-rig.svg` is the assembled source; no image editor or external asset CDN is required to open the package through a local server.

| Paint order | Layer | Editable action | Limits and overlap |
|---|---|---|---|
| 0 | `sanctuary-water.webp` | Static columns and base water | No transform on columns; no text baked in |
| 1 | Water-current and gold-mote overlays | Independent transforms and opacity | Two light layers, four motes, no particle simulation |
| 2 | Halo and rear tracks | Ring rotates as a whole | Behind helmet, no per-pixel blur animation |
| 3 | `presenting-arm.svg` / `arm` | Shoulder pivot, small lift | Shoulder overlaps torso by at least 12 source units |
| 4 | `torso.svg` / `torso` | Breath and micro-settle | Opacity .83; neck join stays behind head |
| 5 | `head.svg` / `head` | Turn impression, tilt, nod, gaze, jaw | Neck pivot (333,403) in 700×820 scene coordinates; no helmet/body seam exposure |
| 6 | Cheek-circuit group | Brightness and travelling light segment | Three short, static-geometry paths; flow uses translated masked highlight |
| 7 | Mouth, eyelids and irises | Closed/rest, narrow opening, rounded opening, blink, gaze | Separate editable vectors registered to the face; no deforming the whole face |
| 8 | Owl body and owl head | Body settles; head rotates and eyelids blink | The split at atlas y=876 has a 14 px overlap; owl never scales independently of its perch |
| 9 | Front tracks, working orbs, medallion | Real selection and object travel | Graph identity stays separate from this decorative figure rig |
| 10 | State/reading/review/denial/input plates | Stable interface | Always above moving art |

The SVG's neck and owl overlaps support only the small motion ranges below. This v1 is a 2.5D layered rig; no claim of a fully modeled side view is made. A head turn is a 2–3 px horizontal displacement with at most 0.8% foreshortening and a 0.5–1.5° tilt. It must stay within that range; a large head turn needs separately painted side views. Do not expose the atlas cut edges with a 3D spin.

Eye movement is toward the **conversation target** (active orb, owner-facing center or reading card), not inferred eye tracking through the camera. Keep it to ±1.5 source px horizontally and ±.8 vertically; both pupils share the same target. Target changes ease over 240–320 ms. Blink once at an irregular, seeded 5–9 s interval, duration 110 ms. Suppress blink on a pause or reduced-motion still. Head nods are one 1.5° dip over 600 ms on a real accepted action, never an endless bobbing loop.

The presenting arm is a deliberately bent one-piece projection; a 5–7° shoulder rotation and 4–6 px lift gives a clear gesture without a costly elbow solver. Its unlit half disappears subtly into the torso, preserving the hologram. A resting hand is not continuously held out at a file that has already closed. No puppet swing, flourish or gesture is needed to unlock an action.

The mouth overlay is a **design registration layer**, visible in the speech storyboard, not a production lip-sync engine. Muse should composite three inexpensive mouth poses (closed M/B/P, narrow E/A, rounded O/U) from these vector paths or refine them in the approved face artwork. Avoid toothy teeth textures. The pale marble islands around the lips remain calm; only a 1–3 px aperture and a subpixel jaw response occur at phone scale. The final production lip treatment is part of Kyle's face approval.

## 4. State and transition language

Actual sensor/model/audio state owns the label. A state is never inferred from a decorative loop or a timer that merely resembles work. Idle is the safe visual default when an event is missing. Priority is hidden/blur hold, reduced-motion composition, Aegis block, reading/review hold, active input/speech state, idle. The Aegis card can remain visible in any held/static composition.

| State | Figure, owl and circuits | Water and ring | Entry / exit |
|---|---|---|---|
| Idle | Gentle 6.4 s breath (±1.4 source px); head ±.65° over 11 s; owl head ±2° over 13 s; traces at .35 opacity | Water 24 s shallow drift; four motes over 18 s; halo 42 s clockwise | 240 ms opacity settle. No random orb invitations |
| Listening | Attention centers in 280 ms; shoulders settle; cheek light .65–1.0 over 4.2 s; mouth closed. Owl looks toward the same target once | Halo remains slow; background quiets to .35; no graph drift under an active transcript | Only owner-started capture grants this state. Stop, cancellation, permission refusal and STT failure return to idle with the actual status text |
| Thinking | Neutral gaze slightly toward selected admitted orb; three circuit segments flow sequentially, 2.2 s cycle; owl stills after one 300 ms turn | Halo 42 s; working graph follows its existing stage. No faster spinning to fabricate progress | Begins on accepted work, ends on a real result/cancel/error; no minimum wait |
| Speaking | Mouth driven from the **playing output audio clock**; small jaw and chest response follow voiced energy. Cheek light follows a smoothed envelope. No smile, head wag or word-by-word bob | Water low; halo slow. No orbital acceleration while the owner listens | See speech contract below. Interruption stops the mouth on the same cancellation path |
| Blocked | Neutral face; mouth closed; owl alert but not aggressive. Cyan remains cyan | One #b91c1c arc, 450 ms total, then off. A static red card edge and kind-only text remain | No red skin wash or repeated flash. Aegis verdict is never automatically voiced |
| Paused / blur / hidden | Freeze at the last presented frame; pause all timelines, mouth and blink callbacks. On an explicit paused view, closed mouth and forward gaze form a designed still | Freeze water, motes and halo. Stop drawing callbacks entirely | No offscreen catch-up. Return to neutral/held, then derive the real engine state. Never silently restart mic/camera/speech |
| Reduced motion | Canonical upright goddess and owl, closed mouth, steady cyan paths and gaze. State changes appear through text/icon | Static water, no motes drift, canonical 0° rings; no pulse, shimmer, parallax, blink, mouth loop or travel | Applies at startup and immediately when preference changes. All controls and objects remain usable |

**Speech clock contract for Muse (APP-FACE-2).** Only Aegis-approved text that has actually reached TTS playback may drive her mouth. Synthesis queued/buffering without output uses closed lips. Prefer backend phoneme/viseme times tied to the output sample clock; otherwise use a locally measured 40–60 ms RMS envelope, with a 30 ms attack and 80 ms release, capped at 12.5 visual updates/s. A callback which arrives late must select the pose at the current playback time, never replay accumulated poses. Silence, audio pause, interruption, cancellation, denial, output-scan failure and stream exhaustion close the mouth within the next visual update (≤80 ms design target). Discard every queued viseme on barge-in. Mark the partial reply interrupted; neither audio nor mouth silently resumes. No amplitude visualizer may hear raw microphone or denied output. The storyboard's synthetic envelope is expressly a registration demonstration, not evidence of actual Isabella quality or live lip sync.

**Pause hierarchy.** `orb-stage` remains authoritative. The face scheduler additionally requires the scene to be onscreen, the app focused, the face surface enabled, no owner pause and no reduced-motion preference. Inspector, reading and mutation review hold **both the working graph and presentation gestures**. The ambient backdrop may remain slow under the existing stage contract, but this design conservatively stills the goddess, owl and halo behind a reading/review plate. The graph's rigid-body period remains 240 s; do not replace it with the decorative halo's 42 s period. Pause changes no gate, selection or hit target.

## 5. Working-orb choreography — APP-FACE-6

Decorative halo tracks have no object identity, label, count, hit target or availability implication. Every **working orb** needs a real admitted object and a real destination. An empty workspace shows the goddess, owl, empty tracks and medallion only. Decorative motes are tiny noninteractive light points and cannot resemble a labeled file or chat.

`orb-results` supplies gate-admitted metadata. Real chats/sessions must come from the real conversation list through a Muse-owned admission adapter; do not invent a chat kind or bypass the catalog/graph validators in the renderer. The proposed chat icon is a speech bubble with pearl light and the label Chat, pending that logic change. Other kinds keep `orb-palette`'s actual style, including model jade, file sapphire and folder gold. A category's shipped color is not an atmosphere color. Every kind still carries an icon and a text label. `orb-instances` is not an admission boundary.

| Phase | Timing / visual | Required event and interaction |
|---|---|---|
| Identify | 0–80 ms: selection twin gold + pale-blue outline appears immediately. Face gaze begins its 280 ms target change | Tap or screened voice resolution produces an admitted id. Unresolved ambiguity opens a plain choice plate; no guessing gesture |
| Invite | 80–260 ms: hand lifts 5°; selected orb remains at its actual location | Read-only preview only; unresolved gate outcome produces no approach |
| Pull | 260–620 ms: selected orb travels by transform along a short cubic arc to the front dock below her hand; scale 1→1.18. All other working orbs hold | Keep stable id, accessible label and 48 dp target. Cancel/Back returns immediately; retarget cancels the previous travel. No new graph positions are written back |
| Dock / open | By 620 ms, or immediately if data is ready or the owner taps again: the opened chat/file is already interactive on an opaque plate | Opening never waits for animation. Move keyboard focus to the real destination heading when ready. Screen reader announces selection/open once, not each phase |
| Read | Face and working graph hold; selected outline remains visible. Mobile scene shrinks above the sheet. Scroll body belongs to reading content | Original Map/List and inspector semantics stand; a chat is the real chat, a file is the admitted excerpt/real viewer |
| Return | 180 ms hand settles; destination closes. Return focus to the originating live object, or Map/List container if it vanished | Re-check admission and object existence before return. Stale/removed objects are cleared, never left as ghosts |

The app can present a relevant orb when an **actual accepted result references its admitted id**. It receives the same outline and nonmodal front dock, without taking keyboard focus or interrupting voice input. One suggestion at a time; do not continuously advertise unrelated files.

**Denied / revoked / mutation rules.** A denied object never enters the graph or this rig's payload. Render only the coarse allowed kind, such as File, on the denial plate; no basename, parent, path, hash, excerpt, hidden count or spoken paraphrase. Do not display a red substitute orb at its former location because that can expose presence or relationship. The blocked storyboard's File is a generic kind marker, not a retained object. Revoke while travelling: cancel transform, remove label/tooltip/accessibility name and trace, clear selection and hand target, leave only the safe denial status. Repeat admission before opening and before any action. Writes/moves/deletes use the existing exact, fingerprint-confirmed mutation review. Gesture and spoken affirmation are never confirmation. A review card holds the scene; its action buttons retain their native semantics. List view performs the same action without any travel.

## 6. Water, columns and digital gold

The base backdrop has its columns baked into a static image. A separate translucent current layer moves only 5–8 CSS px over 24 s. Four gold motes (maximum six in a wide layout) share one composited layer translating 10 px over 18 s. Do not create dozens of DOM particles, animated turbulence, animated SVG filters, shaders, live blur, a video background or generated video. Keep gold threads below the figure and along water; never use flames to imply Athena thinking. Fixed masked light paths on cheek and gown move as translated highlight groups rather than by rebuilding paths each frame.

At low quality, remove the motes, the current overlay, then owl idle and halo rotation, in that order. The face, state label, mouth while approved audio plays, admission checks and all controls keep working. Under significant thermal pressure, use the designed still and leave audio/controls active. Only resume decorative motion after a stable recovery interval determined by the native quality policy, never with an oscillating animation on/off loop.

## 7. Performance budgets — targets, not measurements

The phone runs Qwen3.5-4B plus input/output engines. Rendering has a bounded, lower priority budget. These are design ceilings to test in APP-FACE-5, **not measured Fold7 results**.

| State | Target scene work | Animation limit / allocation |
|---|---|---|
| Idle | No continuous JavaScript tick; compositor transforms/opacity only | ≤10 changing layers; scene's perceptual motion needs no more than 30 visual fps; ≤0.5 ms main-thread work p95 per 33.3 ms interval |
| Listening | Same scene; VAD/STT owned by native layer | ≤10 layers; transcript UI changes separately; ≤0.7 ms scene work p95 |
| Thinking + Qwen | Omit motes and optional owl idle first when device policy requests | ≤7 layers; ≤0.5 ms scene work p95 |
| Speaking | Audio-clock envelope ≤12.5 Hz; transform/opacity pose updates only | ≤11 changing layers; ≤1 ms scene work p95; 0–80 ms visual release target on interruption |
| Pull / open | One 360 ms selected-orb transform; no simultaneous graph drift | ≤8 layers; one active travel, one hand action, no repeated layout reads |
| Blocked | One 450 ms arc opacity envelope; no looping warning | ≤2 transient layers; no auto TTS |
| Paused / reduced / hidden | Zero animated layers; no timers, audio-envelope callbacks or requestAnimationFrame work in the face renderer | State text and input remain active when visible |

CSS/WAAPI transform/opacity animation may be composited at the display's own rate. Do not claim the renderer is capped at 30 fps just because its work budget is 33.3 ms. If a native power policy requires a real cap, use its frame scheduler to sample transforms at 30 fps and measure the actual display work. Cache bounds on ResizeObserver, not in every animation callback; avoid reading layout after writing transforms.

Texture target: ≤24 MiB incremental decoded pixels for the conversation art, ≤32 MiB transient during launch-to-conversation, then release the full-body texture. The lossless 1254² atlas is approximately 6.0 MiB RGBA; a 1024×1536 water texture is 6.0 MiB; the optional hero is another 6.0 MiB. Shared atlas references should share a decoder/texture, but this must be checked in the actual WebView. No full-screen `will-change` allocation per layer. Glow is baked into the artwork or applied as a static small-area effect. Never animate a filter, shadow radius, layout size or network image source. Decoded memory does not equal compressed download size.

APP-FACE-5 must run **with this motion active**, including simultaneous Qwen, STT, TTS and snapshot vision where allowed. Record hardware, OS/WebView version, measured CSS viewport/DPR, thermal status, initial/final battery, 10-minute frame-time distribution, dropped frames, incremental renderer memory, battery/current data if available, voice start and barge-in stop latency, and every quality fallback. Compare still versus animated scene with the same scripted workload. Report the actual deltas even if the design fails. No thermal, battery or inference-speed result is asserted by this review.

## 8. Legibility and input

All readable content is on fully opaque plates. No text is composited directly on water, figure, moving halo or orb light. Typeface is the repository's Cinzel Decorative for display identity only; body and control text uses the platform sans. Do not redraw the owner wordmark or modify its letterforms. The standalone ATHENA text in the review is a display title, not a replacement wordmark. Pricing and voice/personality copy are untouched.

The measured foreground/background pairs and WCAG relative-luminance formula are in `contrast.json`. The package validator recomputes them from sRGB hex values. Targets are ≥9:1 for every text role; results apply to solid plate colors, not to a claim that the whole product has been audited.

| Role | Foreground | Opaque plate | Ratio |
|---|---|---|---|
| Body, labels, inputs, file text | #eef3ff | #0a1322 | 16.74:1 |
| Secondary, model readiness, fixture/status notes | #c0cce0 | #0a1322 | 11.47:1 |
| Display, active state, model chip | #eec96f | #0a1322 | 11.71:1 |
| Button labels | #eef3ff | #101c2e | 15.40:1 |
| Primary button labels | #0a1322 | #eec96f | 11.71:1 |

The red block mark has an icon and a persistent gold/pearl **text label on the navy plate**. Never put small white text on #b91c1c and claim it meets 9:1. The prototype's white exclamation-style state glyph on red is nontext iconography; its adjacent readable verdict stays on navy. When motion is reduced, the red arc is a static edge, not a flash. The denial may remain until dismissed without repeatedly animating. Allow system text scaling; move plates below the scene rather than covering the face. Voice in, Look, Type, Pause and Back have ≥48 dp targets and do not depend on hover. No passive microphone or camera permission. A Look result is one explicitly requested snapshot; there is no always-on vision aura.

## 9. Muse implementation handoff

| Visual | Authoritative input / owner |
|---|---|
| Visible/held/static art, reading/review holds | `orb-stage.mjs`, app lifecycle, explicit owner pause, scene intersection |
| Halo and decorative projection | Existing `orb-rotate.mjs` angle integration, separate allowed period; never overwrite the graph's clock |
| Working-object membership and metadata | `orb-results.mjs` gate boundary; real conversation-list adapter needed for chats |
| Category style and selected outline | `orb-palette.mjs` unchanged |
| Actual positions, links, salience, labels and hit envelopes | `orb-scene`, `orb-view`, `orb-labels`, `orb-links`, `orb-hit`, `orb-cluster` |
| Open/read/review/deny / stale selection | `orb-actions`, `orb-dismiss`, `orb-session`, `orb-announce`, `orb-focus`, existing gate cards |
| Model chip and readiness | `orb-presence`, `model-catalog`, platform model registry; PC default is Qwen4-35B-A3B, phone/low-VRAM tier Qwen3.5-4B per Kyle |
| Head/trace listening state | APP-FACE-1 owner capture/VAD/STT events; no transcript text in rig events |
| Mouth/trace speaking state and interruption | APP-FACE-2 **approved playing audio**, output clock and cancel events; no raw answer text in rig |
| Camera attention and snapshot result | APP-FACE-3 owner Look, explicit busy/complete/failure; no image bytes or stored frame in rig |
| Performance adaptation and launch clearance | APP-FACE-5 / MOBILE-LAUNCH-2 measured rig QA |

Recommended rig event payload is minimal: stage flags, state enum, target point normalized to [0,1], admitted selected id (only in the object controller), playback timestamp, voiced envelope/viseme enum, quality enum and cancellation epoch. Do not carry raw paths, denied ids/names, camera pixels, transcripts or answer text to the decorative rig. The rig cannot authorize actions.

This branch changes only docs, review art, the review-only HTML/CSS/JS, and APP-FACE-4's board record. It deliberately adds **no `ui/*.mjs` module** and changes no app runtime code. When Muse wires these assets into the application, every new UI module must join both `package.json`'s check chain and `.github/workflows/tests.yml` in the same commit; `npm run check` must pass before push. That implementation parity rule remains in force.

## 10. Acceptance and teach-back

Kyle reviews the face at phone size before production use. Muse reviews the layer seams, lightweight rig and event contract, then implements voice-in, audio-locked speech and snapshot vision under their own tasks. APP-FACE-4 is complete here for its **design slice only**; native behavior, thermal acceptance and the real chat admission extension remain pending. APP-FACE-6 and APP-ORB-5 keep their broader implementation status.

Lesson: the expensive-looking part should be a shared, well-composed texture with a few independent transforms. The truth of the conversation belongs in explicit state and gate events. A bright circuit, an inviting gesture or a beautiful orb is never evidence that the model, microphone, camera or file action succeeded.


## Windows extension

See [ATHENA_GODDESS_WINDOWS_DESIGN.md](ATHENA_GODDESS_WINDOWS_DESIGN.md) for Kyle's requested matching Windows and Developer Edition layouts and their browser-rendered states.
