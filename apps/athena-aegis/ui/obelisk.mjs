import { admittedOrbItems } from "./orb-results.mjs";
import { buildOrbGraph, clampZoom, OBELISK_ID } from "./orb-graph.mjs";
import { orbSurfaceItems } from "./orb-instances.mjs";
import { orbFilterAll, orbFilterChips, orbToggleFilterKind } from "./orb-filter.mjs";
import { createOrbSession } from "./orb-session.mjs";
import { orbStageState } from "./orb-stage.mjs";
import { stageOrbitAngle } from "./obelisk-rings.mjs";
import { mapUniverse } from "./universe.mjs";
import { startLivingGoddess } from "./goddess-living.mjs";
import { orbRotationAngle } from "./orb-rotate.mjs";
import { orbPresenceState } from "./orb-presence.mjs";
import { goddessPresenceState } from "./goddess-presence.mjs";
import { orbAskState, orbAskBarLayout } from "./orb-ask.mjs";
import { orbKeyboardLayout } from "./orb-keyboard.mjs";
import { orbActionCard } from "./orb-actions.mjs";
import { createOrbAnnouncer } from "./orb-announce.mjs";
import { toggleOrbCluster } from "./orb-cluster.mjs";
import { orbDismissal } from "./orb-dismiss.mjs";
import { activeModelIdFor } from "./model-catalog.mjs";
import { BUILTIN_SKILLS, readCustomSkills } from "./skill-library.mjs";
import { TOOLS, gateToolCall } from "./tool-layer.mjs";
import { classifyFileIntent, planFileRequest } from "./file-front-door.mjs";
import { createToolProposal } from "./tool-proposal.mjs";
import { addToDraft, fileBudget, makeExcerpt, readUtf8 } from "./document-source.mjs";
import { admittedPickedFiles, pickedFilePath } from "./obelisk-scope.mjs";
import { obeliskLayout } from "./obelisk-layout.mjs";
import { createObeliskMap, obeliskButton as button, obeliskElement as element, obeliskGlyph } from "./obelisk-map.mjs";

const storageKey = "athena.obelisk-toggles.v1";
const summaryRequest = "Summarize the document excerpt below. Cite its supplied line numbers and describe the scope of the excerpt.";
const localReadIntents = new Set(["read", "summarize"]);
const unavailableIntents = new Set(["organize-delete", "organize-move"]);
const kindNames = {
  file: "Files", folder: "Folders", system: "Systems", skill: "Skills", tool: "Tools",
  note: "Notes", model: "Models", memory: "Memory", world: "Projects",
};

export function createObelisk(root, host) {
  const $ = id => root.querySelector("#ob-" + id);
  const search = $("search"), prompt = $("prompt"), send = $("send");
  const inspector = $("inspector"), verdict = $("verdict"), message = $("message");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 820px)");
  const invoke = globalThis.__TAURI__?.core?.invoke;
  let session = createOrbSession({ kinds: compact.matches ? ["system", "model"] : null });
  let graph = buildOrbGraph([]), layout;
  let picked = [], scope = admittedPickedFiles([], {});
  let chosenFileScope = false, folderScope = false, reading = null, card = null, modelMenu = false;
  let compactDefault = compact.matches;
  let navigationPending = false;
  let rejectedDraft = false;
  let angle = 0, ringAngle = 0, ringStage, frameId = 0, lastFrame = null, readEpoch = 0;
  let pressFocus = null, surfaceKey = null, modelKey = null, keyboardBaseline = 0, androidHistory = false;
  let toggles = { motion: true, rotation: true };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.motion === "boolean" && typeof saved?.rotation === "boolean") toggles = saved;
  } catch { /* The app works without persistent preferences. */ }

  const map = createObeliskMap(root, { select, pan, zoom, state: () => session });
  let livingAttempted = false, stopPortrait = null, universeRenderer = null;
  const canFloat = host.platform === "windows" && typeof invoke === "function";
  const announceOnce = createOrbAnnouncer();
  const panels = root.querySelectorAll(".ob-rail > details");
  function announce(outcome) {
    const note = announceOnce.announce(outcome);
    if (note) message.textContent = note;
  }

  function graphSources() {
    const model = host.state().model;
    const { items, relations } = admittedOrbItems([], [
      { id: "runtime", name: "Qwen runtime", status: model.state === "ready" ? "Ready" : null },
      { id: "readiness", name: "System readiness" },
      { id: "voice", name: "Voice" },
      { id: "updates", name: "Updates and versions" },
      { id: "conversations", name: "Find conversations" },
      { id: "documents", name: "Document excerpts" },
      { id: "license", name: "License" },
    ]);
    let custom = [];
    try { custom = readCustomSkills(localStorage.getItem("athena.custom-skills.v1")); } catch { /* Built-ins remain. */ }
    const models = host.state().registry?.models || [];
    return { items: [...items, ...orbSurfaceItems({ skills: [...BUILTIN_SKILLS, ...custom], tools: TOOLS, models })], relations };
  }

  function rebuildGraph(force = false) {
    const permissions = host.state().permissions;
    scope = admittedPickedFiles(picked, permissions);
    const { items, relations } = graphSources();
    const next = chosenFileScope ? scope.items : items;
    const key = JSON.stringify(next);
    if (!force && key === surfaceKey) return;
    surfaceKey = key;
    // System surfaces and picker grants are distinct scopes.
    graph = buildOrbGraph(next, chosenFileScope ? [] : relations);
    const valid = new Set(orbFilterAll(graph.nodes));
    const kinds = session.kinds?.filter(kind => valid.has(kind));
    const selectedId = graph.nodes.some(node => node.id === session.selectedId) ? session.selectedId : null;
    if (selectedId !== session.selectedId) { reading = null; readEpoch++; }
    session = createOrbSession({ ...session, selectedId, kinds: kinds?.length ? kinds : null });
    renderFilters();
    redraw();
  }

  function renderFilters() {
    const all = orbFilterAll(graph.nodes);
    const active = session.kinds ?? all;
    const reset = button("All types", () => setKinds(null));
    reset.setAttribute("aria-pressed", String(active.length === all.length));
    const rows = orbFilterChips(graph.nodes).map(chip => {
      const name = kindNames[chip.kind];
      const pick = button(undefined, () => {
        setKinds(orbToggleFilterKind(graph.nodes, active, chip.kind), chip.kind);
      }, "ob-filter-row");
      pick.dataset.kind = chip.kind;
      pick.setAttribute("aria-pressed", String(active.includes(chip.kind)));
      const label = element("span");
      const mark = obeliskGlyph(chip.icon);
      mark.style.setProperty("--filter-color", chip.hex);
      label.append(mark, name);
      pick.append(label, element("span", String(chip.count)));
      return pick;
    });
    $("kinds").replaceChildren(reset, ...rows);
  }

  function setKinds(kinds, focusedKind = null) {
    reading = null;
    readEpoch++;
    compactDefault = false;
    session = createOrbSession({ ...session, kinds, selectedId: null });
    renderFilters();
    redraw();
    if (focusedKind) $("kinds").querySelector('[data-kind="' + focusedKind + '"]')?.focus();
    else $("kinds").firstElementChild?.focus();
  }

  function setScope(nextFiles, isFolder = false) {
    picked = nextFiles;
    chosenFileScope = Array.isArray(nextFiles) && nextFiles.length > 0;
    folderScope = isFolder;
    reading = null; card = null; readEpoch++;
    compactDefault = !chosenFileScope && compact.matches;
    session = createOrbSession({ view: session.view, kinds: compactDefault ? ["system", "model"] : null });
    search.value = "";
    $("scope-menu").hidePopover();
    rebuildGraph(true);
    if (chosenFileScope && !scope.items.length) message.textContent = "No files from this selection were admitted.";
    else message.textContent = "";
    search.focus();
  }

  function redraw() {
    if (!root.open) return;
    const area = root.querySelector(".ob-workspace");
    // List mode hides the map; use the same field bounds for both projections.
    const width = area.clientWidth - (compact.matches ? 0 : 274);
    const height = area.clientHeight;
    if (width <= 0 || height <= 0) return;
    const wantsSphere = document.getElementById("hero")?.dataset.visual === "universe";
    if (wantsSphere && !universeRenderer)
      universeRenderer = mapUniverse(map.field, root, () => layout?.rings, () => session.viewport, () => map.interacting);
    const universe = wantsSphere && !!universeRenderer;
    map.field.dataset.visual = universe ? "universe" : "portrait";
    if (universe && livingAttempted) {
      stopPortrait?.();
      stopPortrait = null;
      livingAttempted = false;
    }
    layout = obeliskLayout(graph, session, { width, height, compact: compact.matches, universe });
    const view = layout.overBudget ? "list" : session.view;
    root.dataset.view = view;
    $("map-tab").disabled = layout.overBudget;
    $("map-tab").setAttribute("aria-pressed", String(view === "map"));
    $("list-tab").setAttribute("aria-pressed", String(view === "list"));
    $("scope").textContent = chosenFileScope ? (folderScope ? "Chosen folder" : "Chosen files") : "App workspace";
    const count = layout.visibleCount;
    $("count").textContent = layout.overBudget ? "Crowded scope · refine search to return to Map" :
      count + (count === 1 ? " item" : " items");
    map.render(layout, view);
    map.transform(session.viewport, angle);
    renderInspector();
    renderCard();
    syncStage();
  }

  function fit() {
    session = createOrbSession({ ...session, viewport: { scale: 1, tx: 0, ty: 0 } });
    if (session.selectedId || reading) {
      reading = null; readEpoch++;
      session = createOrbSession({ ...session, selectedId: null });
    }
    redraw();
  }

  function pan(tx, ty) {
    session = createOrbSession({ ...session, viewport: { ...session.viewport, tx, ty } });
    map.transform(session.viewport);
    universeRenderer?.sync();
  }

  function zoom(scale) {
    const next = clampZoom(scale);
    if (next === session.viewport.scale) return;
    session = createOrbSession({ ...session, viewport: { ...session.viewport, scale: next } });
    redraw();
  }

  function select(id) {
    if (!layout || card) return;
    if (id === OBELISK_ID) { fit(); return; }
    const row = layout.rows.find(item => item.id === id);
    if (!row) return;
    if (row.kind === "cluster") {
      session = createOrbSession({ ...session, expandedIds: toggleOrbCluster(session.expandedIds, id) });
      redraw();
      map.focusNode(row.memberIds[0]);
      return;
    }
    reading = null; readEpoch++;
    session = createOrbSession({ ...session, selectedId: id });
    redraw();
    // Moving focus to the heading identifies an item once. The inspector’s
    // buttons follow it in keyboard order.
    inspector.focus();
  }

  function closeInspector() {
    const id = session.selectedId;
    reading = null; readEpoch++;
    session = createOrbSession({ ...session, selectedId: null });
    redraw();
    if (!map.focusNode(id)) $("map-tab").focus();
  }

  function revealScope() {
    $("scope").focus();
    $("scope-menu").showPopover();
  }

  function renderInspector() {
    const selected = layout?.inspector;
    inspector.hidden = !selected;
    if (!selected) { inspector.replaceChildren(); return; }
    const header = element("div", undefined, "ob-inspector-head");
    header.append(element("span", kindNames[selected.kind] || "Workspace", "ob-meta"));
    const close = button("×", closeInspector);
    close.setAttribute("aria-label", "Close inspector");
    header.append(close);
    const title = element("h2", selected.name);
    const source = element("p", selected.location.filter(name => name !== "Obelisk").join(" / ") ||
      (chosenFileScope ? "Chosen file scope" : "App workspace"), "ob-meta");
    const items = [header, title, source];
    if (selected.status) items.push(element("p", selected.status));
    const actions = element("div", undefined, "ob-actions");
    if (reading?.id === selected.id) {
      const { excerpt, first, last, total } = reading;
      items.push(element("p", `Lines ${first}–${last} of ${total}`, "ob-meta"), element("pre", excerpt));
      actions.append(button("Add to draft", () => {
        try { rejectedDraft = false; setDraft(addToDraft(prompt.value, excerpt)); message.textContent = "Excerpt added to draft."; prompt.focus(); }
        catch (error) { message.textContent = error.message; }
      }));
    } else if (selected.kind === "file") {
      actions.append(button("Open", () => void openFile(selected, false)),
        button("Summarize", () => void openFile(selected, true)));
    } else if (selected.kind === "folder") {
      const group = layout.clusters.find(cluster => cluster.parentId === selected.id);
      if (group) actions.append(button(group.expanded ? "Group items" : "Show items", () => {
        const expandedIds = toggleOrbCluster(session.expandedIds, group.id);
        session = createOrbSession({ ...session, expandedIds });
        redraw();
        inspector.focus();
      }));
      for (const child of selected.children.slice(0, 5)) actions.append(button(child.name, () => {
        session = createOrbSession({ ...session, query: "", kinds: null });
        search.value = "";
        renderFilters();
        redraw();
        select(child.id);
      }));
    } else if (selected.kind === "model") {
      actions.append(button("Model catalog", () => {
        root.querySelector(".ob-presence").open = true;
        setModelMenu(true);
        $("model").focus();
      }));
    } else if (selected.kind === "system" || selected.kind === "tool" || selected.kind === "skill") {
      actions.append(button("Open", () => {
        close();
        host.openSurface(selected);
      }));
    }
    if (actions.childElementCount) items.push(actions);
    inspector.replaceChildren(...items);
  }

  async function openFile(selected, summarize) {
    const file = scope.files.get(selected.id);
    const path = file && pickedFilePath(file);
    if (!path) return;
    const decision = gateToolCall("file-read", { path }, host.state().permissions).decision;
    if (decision === "deny") { showDenied(orbActionCard({ decision: "deny" })); return; }
    if (decision !== "allow") { message.textContent = "Current file permissions require additional approval."; return; }
    const token = ++readEpoch;
    try {
      if (file.size > fileBudget) throw new Error("Choose a UTF-8 text file up to 512 KB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (token !== readEpoch || !root.open || session.selectedId !== selected.id) return;
      if (gateToolCall("file-read", { path }, host.state().permissions).decision !== "allow") return;
      const excerpt = makeExcerpt(selected.name, readUtf8(bytes), 1);
      if (summarize) {
        // Keep the current chat draft intact. Hand off only the admitted
        // excerpt, through the ordinary screened composer.
        const original = prompt.value;
        const request = addToDraft(summaryRequest, excerpt.excerpt);
        if (!orbAskState({ text: request }).canSubmit) {
          showDenied(orbActionCard({ decision: "deny" })); return;
        }
        await sendToConversation(request, original);
      } else {
        reading = { id: selected.id, ...excerpt };
        announce({ type: "read-allowed", name: selected.name });
        renderInspector();
        syncStage();
        inspector.focus();
      }
    } catch (error) {
      if (token === readEpoch) message.textContent = error instanceof TypeError ? "Choose a UTF-8 text file." : error.message;
    }
  }

  function renderCard() {
    verdict.hidden = !card;
    // APP-UI-OVERALL-2 (Kyle, 2026-12-07 14:19): the still's
    // blocked layout carries an Aegis card at the top of the
    // inspector rail — flaming medallion, denial, Dismiss — shown
    // only while a denial is live (the no-tab rule: Aegis is
    // never rail furniture). It mirrors this same card state, so
    // the strip and the rail can never disagree about a block.
    $("aegis-card").hidden = card?.state !== "denied";
    if (!card) { verdict.replaceChildren(); return; }
    verdict.dataset.denied = String(card.state === "denied");
    const content = [];
    if (card.state === "denied") {
      const crest = element("img");
      crest.src = "./assets/aegis-flaming-shield.webp?v=1ea345a2";
      crest.alt = "Aegis, a bronze Spartan shield wreathed in flames";
      const copy = element("span");
      copy.className = "ob-verdict-copy";
      copy.append(
        element("h2", `Aegis · ${card.aegisVerdict.replace(/\.$/, "")}`),
        element("p", card.athenaLine),
      );
      content.push(crest, copy);
    } else {
      content.push(element("h2", "Review file change"));
      for (const step of card.displaySteps) content.push(element("p", step));
      if (card.intent === "organize-delete")
        content.push(element("p", "The selected file would be removed from this folder."));
      else if (card.intent === "organize-move")
        content.push(element("p", "The selected file would move to the requested destination."));
      content.push(element("p", "This workspace uses read-only file grants. File changes require a native runner."));
    }
    const done = button(card.state === "denied" ? "Dismiss" : "Cancel", dismissCard);
    content.push(done);
    if (card.state === "review") {
      const confirm = button(card.confirmLabel, () => {});
      confirm.disabled = true;
      content.push(confirm);
    }
    verdict.replaceChildren(...content);
  }

  function dismissCard() {
    card = null;
    renderCard();
    updateAsk();
    syncStage();
    prompt.focus();
  }

  function showDenied(result) {
    card = result;
    prompt.value = "";
    rejectedDraft = true;
    renderCard();
    updateAsk();
    syncStage();
    if (host.state().voiceOn) host.playVerdict();
    // The focused verdict panel conveys the message. Keep the live region
    // clear so the same denial is not spoken twice.
    message.textContent = "";
    verdict.focus();
  }

  function setDraft(value) {
    prompt.value = value;
    updateAsk();
  }

  function updateAsk() {
    const data = host.state();
    const ask = orbAskState({ text: prompt.value });
    $("ask").dataset.blocked = String(card?.state === "denied");
    // Allow a flagged draft to request the local verdict without passing
    // it to the conversation. Empty drafts disable the submit button.
    send.disabled = ask.state === "empty" || data.busy || !!card;
  }

  async function sendToConversation(text, preservedDraft = "") {
    const runtime = host.state();
    if (runtime.busy || runtime.model.state !== "ready") {
      message.textContent = "Load Qwen in Conversations before sending.";
      return;
    }
    close();
    await host.send(text, preservedDraft);
  }

  async function applyAsk() {
    if (card) return;
    const draft = prompt.value.trim();
    const screened = orbAskState({ text: draft });
    if (screened.state === "denied") { showDenied(screened); return; }
    if (!screened.canSubmit) return;
    const runtime = host.state();
    const intent = classifyFileIntent(draft);
    if (localReadIntents.has(intent) || unavailableIntents.has(intent)) {
      const plan = planFileRequest({ text: draft, permissions: runtime.permissions });
      if (plan.decision === "deny") { showDenied(orbActionCard(plan)); return; }
      const target = plan.steps[0]?.args?.path;
      const requested = target && [...scope.files].find(([, file]) => {
        const grant = pickedFilePath(file);
        return grant === target || file.name === target;
      });
      if (requested && localReadIntents.has(intent)) {
        // Exact matches only. If two grants carry the same basename,
        // ask the user to select the target directly.
        const matches = [...scope.files].filter(([, file]) => pickedFilePath(file) === target || file.name === target);
        if (matches.length !== 1) { message.textContent = "Select the exact file from Map or List."; return; }
        select(requested[0]);
        const selected = layout?.inspector;
        if (selected) await openFile(selected, intent === "summarize");
        return;
      }
      if (requested && unavailableIntents.has(intent) && plan.decision === "ask") {
        const step = plan.steps.find(item => item.decision === "ask");
        if (!step) return;
        const proposed = createToolProposal(step.tool, step.args, runtime.permissions);
        const nextCard = orbActionCard(plan, proposed);
        if (nextCard.state === "denied") { showDenied(nextCard); return; }
        card = { ...nextCard, displaySteps: plan.steps.map(item =>
          `${item.kind === "read" ? "From" : intent === "organize-move" ? "To" : "Target"} · ${item.args.path}`) };
        renderCard();
        updateAsk();
        syncStage();
        verdict.focus();
        return;
      }
      if (target && !requested) {
        message.textContent = "Choose the file first, then select it in Map or List.";
        revealScope();
        return;
      }
    }
    await sendToConversation(draft);
  }

  function setModelMenu(open) {
    modelMenu = open;
    $("model").setAttribute("aria-expanded", String(open));
    $("models").hidden = !open;
  }

  function renderPresence() {
    const live = host.state();
    const presence = document.body.dataset.athenaPresence;
    const activity = card?.state === "denied" ? "blocked"
      : live.speaking || presence === "speaking" ? "speaking"
      : presence === "listening" ? "listening"
      : live.busy ? "thinking" : "idle";
    root.dataset.presence = activity;
    // APP-FACE-7: the goddess plan resolves the same activity
    // against the stage (holds and reduced motion outrank it) and
    // the CSS animates her layers only while the plan allows.
    const goddess = goddessPresenceState({ activity, stage: ringStage ?? stage() });
    root.dataset.goddess = goddess.state;
    root.dataset.goddessAnimated = String(goddess.animated);
    // Allocate only on the first live map. The hero pauses behind
    // the dialog. Both use the same portrait, voice and motion limits.
    const field = map.field;
    const liveMap = goddess.animated && !field.hidden && root.open;
    field.dataset.presence = activity;
    field.dataset.live = String(liveMap);
    universeRenderer?.sync();
    if (liveMap && !livingAttempted && !layout?.rings?.universe) {
      livingAttempted = true;
      stopPortrait = startLivingGoddess(field.querySelector(".ob-stage-goddess"), field, {
        reducedMotion: reduced, voiceSource: document.getElementById("hero"),
      });
    }
    // APP-FACE-8-OWL-1: the owl layer carries its own verdict — the
    // plan stills it at "still" quality even while the figure
    // animates — so stamp it separately for the owl's idle settle.
    const owl = goddess.layers.find((layer) => layer.id === "owl");
    root.dataset.goddessOwl = String(owl ? owl.motionActive : false);
    // APP-FACE-8-WATER-1: the water layer carries its own verdict
    // too — the plan's waterCurrent extra survives at full quality
    // only — so stamp it separately for the sanctuary water drift.
    const water = goddess.layers.find((layer) => layer.id === "water");
    root.dataset.goddessWater = String(water ? water.motionActive : false);
    // APP-FACE-8-HALO-1: the halo layer carries its own verdict too —
    // the plan's haloRotation extra survives at full AND reduced
    // quality and stills only at "still" — so stamp it separately
    // for the halo's rotating light ring.
    const halo = goddess.layers.find((layer) => layer.id === "halo");
    root.dataset.goddessHalo = String(halo ? halo.motionActive : false);
    $("presence-state").textContent = { blocked: "Blocked", speaking: "Speaking", thinking: "Thinking", listening: "Listening", idle: "Idle" }[activity];
    const active = live.model.state === "ready" && live.registry ? activeModelIdFor(live.registry, live.model.model) : null;
    const key = JSON.stringify([live.registry, live.model.model, live.model.state, live.model.runtime_source,
      live.voiceOn, live.voiceAvailable, live.busy, toggles]);
    if (key === modelKey) return;
    modelKey = key;
    const choices = { voice: live.voiceOn, ...toggles };
    if (!live.registry) {
      $("model").textContent = live.model.state === "ready" ? live.model.model : "Model catalog unavailable";
      $("model").disabled = true;
      $("models").replaceChildren();
    } else {
      const { chip } = orbPresenceState({ stage: ringStage ?? stage(), registry: live.registry,
        platform: host.platform, activeModelId: active, statusModelName: live.model.model, toggles: choices, ringAngle });
      const unknownServerModel = live.model.state === "ready" && live.model.runtime_source === "local_server" && !active;
      $("model").replaceChildren(element("small", unknownServerModel ? "Connected local model" : chip.stateLabel),
        element("span", unknownServerModel ? live.model.model : chip.label));
      $("model").disabled = false;
      $("models").replaceChildren(...chip.options.map(option => {
        const choose = button(option.label, async () => {
          const notice = await host.selectModel(option.id);
          if (notice) message.textContent = notice;
          setModelMenu(false);
          $("model").focus();
        });
        choose.disabled = !option.switchable || live.busy;
        if (option.reason) choose.append(element("small", option.reason));
        return choose;
      }));
    }
    const currentId = document.activeElement?.dataset.toggle;
    $("toggles").replaceChildren(...[["voice", "Voice"], ["motion", "Motion"], ["rotation", "Rotation"]].map(([id, label]) => {
      const control = button((choices[id] ? "✓ " : "− ") + label, () => {
        if (id === "voice") host.toggleVoice();
        else {
          toggles = { ...toggles, [id]: !toggles[id] };
          try { localStorage.setItem(storageKey, JSON.stringify(toggles)); } catch { /* Session preference still applies. */ }
        }
        syncStage();
        renderPresence();
      });
      control.dataset.toggle = id;
      control.disabled = id === "voice" && !live.voiceAvailable;
      control.setAttribute("aria-pressed", String(choices[id]));
      return control;
    }));
    if (currentId) $("toggles").querySelector('[data-toggle="' + currentId + '"]')?.focus();
  }

  function stage() {
    return orbStageState({
      visibility: !root.open || document.hidden ? "hidden" : "visible",
      windowFocused: document.hasFocus(), reducedMotion: reduced.matches,
      focusSurface: card ? "review" : reading ? "reading" : session.selectedId ? "inspector" : "map",
    });
  }

  let wasHeld = false;
  function advance(now) {
    frameId = 0;
    const elapsedMs = lastFrame === null ? 0 : Math.min(100, now - lastFrame);
    lastFrame = now;
    const motion = { ...ringStage, mapAnimated: ringStage.mapAnimated && !map.interacting };
    if (universeRenderer && wasHeld !== map.interacting) {
      wasHeld = map.interacting;
      universeRenderer.sync();
    }
    if (motion.mapAnimated) {
      angle = stageOrbitAngle({ angle, elapsedMs, stage: motion });
      map.transform(session.viewport, angle);
    }
    ringAngle = orbRotationAngle({ angle: ringAngle, elapsedMs, stage: motion });
    root.style.setProperty("--ob-ring", ringAngle + "rad");
    frameId = requestAnimationFrame(advance);
  }

  function syncStage() {
    const current = stage();
    root.dataset.live = String(current.backdropAnimated && toggles.motion);
    root.dataset.animate = String(current.mapAnimated && toggles.motion);
    $("held").textContent = current.staticLayout ? "Reduced motion" : current.mapHeld ? "Map held" : "";
    ringStage = { ...current, backdropAnimated: current.backdropAnimated && toggles.motion,
      mapAnimated: current.mapAnimated && toggles.motion && toggles.rotation && !map.field.hidden };
    root.dataset.rotating = String(ringStage.mapAnimated);
    if (current.staticLayout) {
      angle = 0; ringAngle = 0;
      map.transform(session.viewport, 0);
      root.style.setProperty("--ob-ring", "0rad");
    }
    if (ringStage.mapAnimated) {
      if (!frameId) frameId = requestAnimationFrame(advance);
    } else {
      cancelAnimationFrame(frameId); frameId = 0; lastFrame = null;
    }
    renderPresence();
  }

  function layoutKeyboard() {
    const viewport = globalThis.visualViewport;
    if (!root.open || host.platform !== "android" || !viewport) return;
    const keyboard = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
    if (!keyboard) keyboardBaseline = viewport.height;
    const available = Math.max(0, viewport.height);
    const full = Math.max(available, keyboardBaseline);
    root.style.height = Math.round(available) + "px";
    root.style.top = Math.round(viewport.offsetTop) + "px";
    function bounds(el, id) {
      const rect = el.getBoundingClientRect();
      return { id, top: Math.max(0, rect.top - viewport.offsetTop), bottom: Math.max(1, rect.bottom - viewport.offsetTop) };
    }
    if (!available || !keyboard) return;
    const opts = { viewportHeight: full, keyboardHeight: full - available };
    const searchPlan = orbKeyboardLayout({ ...opts, controls: [bounds(search, "search")] });
    const askPlan = orbAskBarLayout({ ...opts, controls: [bounds(prompt, "ask-input"), bounds(send, "ask-submit")] });
    if (searchPlan.controls.some(control => !control.visible) && document.activeElement === search)
      search.scrollIntoView({ block: "nearest" });
    if (askPlan.controls.some(control => !control.visible) && document.activeElement === prompt)
      prompt.scrollIntoView({ block: "nearest" });
  }

  function dismiss() {
    if (card?.state === "denied") { dismissCard(); return; }
    const choice = orbDismissal({
      reviewOpen: card?.state === "review", readingOpen: !!reading,
      sheet: session.selectedId ? "inspector" : null, searchFocused: document.activeElement === search,
    });
    switch (choice.action) {
      case "blocked-by-review": verdict.focus(); break;
      case "close-reading": reading = null; renderInspector(); inspector.focus(); syncStage(); break;
      case "close-sheet": closeInspector(); break;
      case "release-search": if (!map.focusNode(OBELISK_ID)) $("map-tab").focus(); break;
      default: close(); break;
    }
  }

  function refresh() {
    if (!root.open) return;
    rebuildGraph();
    syncStage();
    updateAsk();
  }

  // Mic and camera transitions can happen without a graph refresh.
  const presenceObserver = new MutationObserver(() => { if (root.open) renderPresence(); });

  function open(trigger = document.activeElement, { floating = false } = {}) {
    if (root.open || host.state().hasDialog?.()) return;
    pressFocus = trigger;
    host.closeMenu();
    if (canFloat && !floating) void invoke("hide_obelisk_launcher").catch(() => {});
    $("collapse").hidden = !canFloat;
    prompt.value = host.getDraft();
    rejectedDraft = false;
    root.showModal();
    presenceObserver.observe(document.body, { attributes: true, attributeFilter: ["data-athena-presence"] });
    if (host.platform === "android") {
      keyboardBaseline = globalThis.visualViewport?.height ?? window.innerHeight;
      history.pushState({ ...history.state, athenaObelisk: true }, "");
      androidHistory = true;
    }
    panels.forEach(panel => { panel.open = !compact.matches; });
    rebuildGraph(true);
    layoutKeyboard();
    $("close").focus();
  }

  function close({ navigate = true, restoreFocus = true } = {}) {
    if (!root.open) return;
    readEpoch++;
    const draft = prompt.value;
    if (!rejectedDraft && orbAskState({ text: draft }).state !== "denied") {
      const intent = classifyFileIntent(draft);
      const check = localReadIntents.has(intent) || unavailableIntents.has(intent);
      if (!check || planFileRequest({ text: draft, permissions: host.state().permissions }).decision !== "deny")
        host.setDraft(draft);
    }
    card = null;
    presenceObserver.disconnect();
    root.close();
    if (androidHistory && navigate && history.state?.athenaObelisk) {
      navigationPending = true;
      history.back();
    }
    androidHistory = false;
    if (restoreFocus) pressFocus?.focus?.();
    syncStage();
  }

  $("close").addEventListener("click", () => card?.state === "review" ? verdict.focus() : close());
  $("aegis-dismiss").addEventListener("click", dismissCard);
  $("collapse").addEventListener("click", async () => {
    if (!canFloat || card?.state === "review") return;
    try {
      await invoke("show_obelisk_launcher");
      close({ restoreFocus: false });
    } catch {
      message.textContent = "The floating launcher could not be opened.";
    }
  });
  $("pick-files").addEventListener("click", () => $("file-input").click());
  $("pick-folder").hidden = !("webkitdirectory" in $("folder-input"));
  $("pick-folder").addEventListener("click", () => $("folder-input").click());
  $("clear").addEventListener("click", () => setScope([]));
  for (const id of ["file-input", "folder-input"]) $("" + id).addEventListener("change", event => {
    if (event.target.files.length) setScope([...event.target.files], id === "folder-input");
    event.target.value = "";
  });
  $("map-tab").addEventListener("click", () => { session = createOrbSession({ ...session, view: "map" }); redraw(); });
  $("list-tab").addEventListener("click", () => { session = createOrbSession({ ...session, view: "list" }); redraw(); });
  $("fit").addEventListener("click", fit);
  $("zoom-in").addEventListener("click", () => zoom(session.viewport.scale * 1.28));
  $("zoom-out").addEventListener("click", () => zoom(session.viewport.scale / 1.28));
  $("model").addEventListener("click", () => setModelMenu(!modelMenu));
  search.addEventListener("input", () => {
    reading = null; readEpoch++;
    if (compactDefault) {
      session = createOrbSession({ ...session, kinds: null });
      compactDefault = false;
      renderFilters();
    }
    session = createOrbSession({ ...session, query: search.value, selectedId: null });
    redraw();
  });
  prompt.addEventListener("input", () => {
    if (card?.state === "denied") { card = null; renderCard(); syncStage(); }
    rejectedDraft = false;
    setDraft(prompt.value);
  });
  $("ask").addEventListener("submit", event => { event.preventDefault(); void applyAsk(); });
  root.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  window.addEventListener("popstate", () => {
    navigationPending = false;
    if (!root.open || host.platform !== "android") return;
    androidHistory = false;
    if (card || reading || session.selectedId || document.activeElement === search) {
      history.pushState({ ...history.state, athenaObelisk: true }, "");
      androidHistory = true;
      dismiss();
    } else close({ navigate: false });
  });
  window.addEventListener("focus", () => { if (root.open) refresh(); });
  window.addEventListener("blur", () => { if (root.open) syncStage(); });
  document.addEventListener("visibilitychange", () => { if (root.open) syncStage(); });
  reduced.addEventListener("change", syncStage);
  compact.addEventListener("change", () => { panels.forEach(panel => { panel.open = !compact.matches; }); redraw(); });
  globalThis.visualViewport?.addEventListener("resize", layoutKeyboard);
  new ResizeObserver(redraw).observe(root.querySelector(".ob-workspace"));
  if (canFloat) globalThis.__TAURI__?.event?.listen("obelisk-launcher-open", () => open(null, { floating: true }))
    ?.catch(() => {});
  return { open, refresh, get isOpen() { return root.open; }, get pickedFiles() { return picked; } };
}
