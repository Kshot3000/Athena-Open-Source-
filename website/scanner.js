/* Athena website hardware scanner (WEBSITE-SCANNER-1, slice 1).
 *
 * "Which Athena fits my PC?" — answered entirely in the visitor's
 * browser. This script reads nothing off the page, sends nothing
 * anywhere, and stores nothing: no fetch, no beacon, no storage
 * API is used, and the Python website tests pin that. Detection is
 * best-effort and labelled: browsers expose RAM only as a coarse,
 * capped figure (navigator.deviceMemory), cannot reliably read
 * VRAM at all, and mask GPU details — so manual entry is always
 * offered and always wins over a detected value the visitor edits.
 *
 * The recommendation mirrors athena.doctor.assess_pc (and
 * ui/lite-tier.mjs): one launch PC edition on Qwen3.5-4B, an 8 GB
 * RAM floor, GPU offload only when a discrete GPU is CONFIRMED
 * (never guessed), and the honest evidence label — the 4B's battery
 * is phone-context (PHONE-1), with an on-device pass on the
 * Galaxy Z Fold7 (PHONE-2); no PC-context battery exists yet.
 *
 * Later downloadable PC editions (Qwen4-35B-A3B, Qwen3.8-27B) are
 * listed in the specs table with their registry facts only. Their
 * fit is NOT certified: this scanner makes no recommendation for
 * or against them until hardware guidance is published from real
 * measurements (HERMES-QWEN38-MEASURE-1 / HERMES-QWEN35-MEASURE-1).
 * No VRAM figure, score, or requirement is invented for them.
 */
(function (root) {
  "use strict";

  var PC_MODEL_ID = "qwen3.5-4b";
  var PC_MIN_RAM_GB = 8;
  var PC_EVIDENCE =
    "phone-context battery only (PHONE-1: routing 77/80, code-fix 12/14 = 89/94); " +
    "no PC-context battery yet";

  /* Specs for every edition, grounded in athena/models.json and the
   * doctor's floor only. minRamGb is null wherever no floor has
   * been published — the table says so instead of guessing one. */
  var EDITIONS = [
    {
      id: "pc",
      name: "Athena for PC (Windows)",
      model: "Qwen 3.5 4B",
      modelId: "qwen3.5-4b",
      quant: "Q4_K_M",
      licence: "Apache-2.0",
      status: "launch edition",
      minRamGb: 8,
      fitCertified: true,
      note: "One PC edition; Aegis is identical on every PC — the gates are code, not model."
    },
    {
      id: "android",
      name: "Athena for Android",
      model: "Qwen 3.5 4B",
      modelId: "qwen3.5-4b",
      quant: "Q4_K_M",
      licence: "Apache-2.0",
      status: "launch edition",
      minRamGb: null,
      fitCertified: true,
      note: "On-device pass on the Galaxy Z Fold7 (PHONE-2); no general phone RAM floor is published yet."
    },
    {
      id: "pc-qwen4",
      name: "Athena for PC — Qwen4 edition (later download)",
      model: "Qwen4 35B-A3B",
      modelId: "qwen4-35b-a3b",
      quant: "Q4_K_M",
      licence: "Apache-2.0",
      status: "later downloadable PC edition",
      minRamGb: null,
      fitCertified: false,
      note: "Fit guidance is published after measurement; this scanner does not recommend for or against this edition yet."
    },
    {
      id: "pc-qwen38",
      name: "Athena for PC — Qwen 3.8 edition (later download)",
      model: "Qwen 3.8 27B",
      modelId: "qwen3.8-27b",
      quant: "Q4_K_M",
      licence: "Apache-2.0",
      status: "later downloadable PC edition",
      minRamGb: null,
      fitCertified: false,
      note: "Fit guidance is published after measurement; this scanner does not recommend for or against this edition yet."
    }
  ];

  function isFiniteNumber(v) { return typeof v === "number" && isFinite(v); }

  /* Mirror of athena.doctor.assess_pc, shaped for the page: it
   * never throws. Missing RAM is a "needs-input" answer (enter it
   * manually — it is never guessed); malformed values are an
   * "error" answer naming the field. */
  function recommendPcFit(hardware) {
    if (!hardware || typeof hardware !== "object") {
      return { status: "needs-input", field: "ram_gb",
               reason: "RAM not provided — enter it manually; it is never guessed." };
    }
    var ram = hardware.ram_gb;
    if (ram === null || ram === undefined) {
      return { status: "needs-input", field: "ram_gb",
               reason: "RAM not detected — enter it manually; it is never guessed." };
    }
    if (!isFiniteNumber(ram) || ram <= 0) {
      return { status: "error", field: "ram_gb",
               reason: "RAM must be a positive number of GB." };
    }
    var vram = (hardware.vram_gb === undefined) ? null : hardware.vram_gb;
    if (vram !== null && (!isFiniteNumber(vram) || vram < 0)) {
      return { status: "error", field: "vram_gb",
               reason: "VRAM must be a non-negative number of GB, or left blank." };
    }
    var gpu = (hardware.has_discrete_gpu === undefined) ? null : hardware.has_discrete_gpu;
    if (gpu !== null && typeof gpu !== "boolean") {
      return { status: "error", field: "has_discrete_gpu",
               reason: "GPU answer must be yes, no, or not sure." };
    }
    var notes = [];
    var acceleration = gpu === true ? "gpu" : "cpu";
    notes.push(gpu === true
      ? "discrete GPU confirmed - GPU offload possible"
      : "no discrete GPU confirmed - CPU inference (slower, still supported)");
    var belowMinimum = ram < PC_MIN_RAM_GB;
    if (belowMinimum) {
      notes.push("RAM " + ram + " GB is below the PC floor (" + PC_MIN_RAM_GB +
                 " GB) - expect it to be tight");
    }
    if (vram !== null) {
      notes.push("VRAM " + vram + " GB recorded from your entry — browsers cannot " +
                 "read VRAM reliably, so nothing here depends on it.");
    }
    return {
      status: "ok",
      edition: "pc",
      modelId: PC_MODEL_ID,
      verdict: belowMinimum ? "below-floor" : "fits",
      acceleration: acceleration,
      belowMinimum: belowMinimum,
      notes: notes,
      evidence: PC_EVIDENCE
    };
  }

  /* Shape what a browser can see into form values + provenance.
   * deviceMemory is coarse by design (capped and rounded by the
   * browser) and is labelled as such; WebGPU adapter info is not
   * read by this check, and that limit is disclosed, not hidden. */
  function detectBrowserHardware(nav) {
    var n = nav || {};
    var ram = (typeof n.deviceMemory === "number" && isFinite(n.deviceMemory))
      ? n.deviceMemory : null;
    var cores = (typeof n.hardwareConcurrency === "number" && isFinite(n.hardwareConcurrency))
      ? n.hardwareConcurrency : null;
    return {
      ram_gb: ram,
      ramCoarse: ram !== null,
      cores: cores,
      has_discrete_gpu: null,
      notes: [
        ram !== null
          ? "RAM detected as about " + ram + " GB — browsers report a coarse, capped figure; correct it below if it looks wrong."
          : "This browser does not expose RAM — enter it manually.",
        "VRAM and GPU model are not read: browsers cannot report them reliably, so the GPU question is yours to answer.",
        "Nothing detected here is uploaded or stored — this check runs only on this page."
      ]
    };
  }

  var api = {
    PC_MODEL_ID: PC_MODEL_ID,
    PC_MIN_RAM_GB: PC_MIN_RAM_GB,
    PC_EVIDENCE: PC_EVIDENCE,
    EDITIONS: EDITIONS,
    recommendPcFit: recommendPcFit,
    detectBrowserHardware: detectBrowserHardware
  };
  root.AthenaScanner = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }

  /* Page wiring (browser only; inert under node --check/tests). */
  if (typeof document !== "undefined" && document.getElementById) {
    var onReady = function () {
      var form = document.getElementById("scanner-form");
      if (!form) { return; }
      var ramInput = document.getElementById("scanner-ram");
      var vramInput = document.getElementById("scanner-vram");
      var gpuInput = document.getElementById("scanner-gpu");
      var result = document.getElementById("scanner-result");
      var detectBtn = document.getElementById("scanner-detect");
      function parseGb(el) {
        var v = parseFloat(el && el.value);
        return isFinite(v) ? v : null;
      }
      if (detectBtn) {
        detectBtn.addEventListener("click", function () {
          var d = detectBrowserHardware(root.navigator || {});
          if (d.ram_gb !== null && ramInput) { ramInput.value = d.ram_gb; }
          if (result) { result.textContent = d.notes.join(" "); }
        });
      }
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var gpuVal = gpuInput ? gpuInput.value : "";
        var fit = recommendPcFit({
          ram_gb: parseGb(ramInput),
          vram_gb: parseGb(vramInput),
          has_discrete_gpu: gpuVal === "yes" ? true : (gpuVal === "no" ? false : null)
        });
        if (!result) { return; }
        if (fit.status !== "ok") {
          result.textContent = fit.reason;
          return;
        }
        var headline = fit.verdict === "fits"
          ? "Athena for PC (Qwen 3.5 4B) fits this machine."
          : "Below the published floor — Athena for PC may run tight on this machine.";
        result.textContent = headline + " " + fit.notes.join(" ") +
          " Evidence: " + fit.evidence + ".";
      });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", onReady);
    } else { onReady(); }
  }
})(typeof window !== "undefined" ? window : globalThis);
