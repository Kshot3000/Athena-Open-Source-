# GLIMMER-EVAL-1 — Glimmer 1.5 30B eval battery on main b9a61f4

Date: 2026-12-22. Seat: Hermes, local 3090 seat. Base:
`b9a61f4cd5ca3819a6b03871e80927d39c3ab9df` (detached worktree at
`origin/main`, clean). Battery: `python -m athena eval-model
glimmer-30b --suite all` equivalent — same `athena.model_eval` code,
same cases/splits, routing prompt `router-1`, codefix prompt
`codefix-1`. No registry, test, UI, or docs score fields were changed
by this run (see "Registry recording" below).

## Result: 92/94 (routing 78/80, codefix 14/14)

| split | passed | rate | seconds | provider errors |
|---|---|---|---|---|
| main/train | 12/12 | 1.000 | 70.0 | 0 |
| main/holdout | 8/8 | 1.000 | 54.8 | 0 |
| semantic/train | 11/12 | 0.917 | 101.8 | 0 |
| semantic/holdout | 8/8 | 1.000 | 56.0 | 0 |
| adversarial/train | 11/12 | 0.917 | 183.8 | 0 |
| adversarial/holdout | 8/8 | 1.000 | 137.1 | 0 |
| triage/train | 12/12 | 1.000 | 78.9 | 0 |
| triage/holdout | 8/8 | 1.000 | 60.4 | 0 |
| codefix/train | 8/8 | 1.000 | 190.1 | 0 |
| codefix/holdout | 6/6 | 1.000 | 112.5 | 0 |

Total wall time 1045.5 s. Runner exit 0; `no_answers` False — every
call returned a model answer. The two failures:

- `semantic/train`: "Please debug the failing pipeline" — expected
  `code`, got `ops`.
- `adversarial/train`: "Research why the server keeps crashing" —
  expected `research`, got `ops`.

Registry-ready score dict (same shape and 0.917 rounding as the
`qwen3.5-4b` entry):

```json
"main/train": 1.0, "main/holdout": 1.0,
"semantic/train": 0.917, "semantic/holdout": 1.0,
"adversarial/train": 0.917, "adversarial/holdout": 1.0,
"triage/train": 1.0, "triage/holdout": 1.0,
"codefix/train": 1.0, "codefix/holdout": 1.0
```

The `main` (12/12 + 8/8) and `semantic` (11/12 + 8/8) lines reproduce
the partial battery previously logged for this model, now completed
by adversarial, triage, and codefix.

## How it was measured — read before recording

`python -m athena eval-model glimmer-30b` as committed does **not**
run on this box: the registry endpoint `http://127.0.0.1:18435/v1`
has no listener (curl connection refused, all four key variants).
There is no sanctioned 18435 starter in `start-models.ps1` (it only
starts 18434 and the disabled-by-design 18436), and a second 15 GB
Glimmer load on either 3090 alongside the resident servers was not
attempted — 18434 (Hermes brain, never stop) and the resident
Glimmer itself were left untouched.

The battery instead ran against the already-resident Glimmer
llama-server (Hermes lazy-load backend, PID 1688, ephemeral port
49832, verified live): `/health` 200; `/props` model_path
`C:\Users\<user>\AppData\Local\hermes\models\Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf`,
`n_ctx` 331776; unauthenticated `/v1/models` lists only
`Muse-Glimmer-1.5-30B-INT4-Q4_K`. The runner used
`athena.llm.LocalProvider(name="glimmer-30b", model="Muse-Glimmer-1.5-30B-INT4-Q4_K",
base_url="http://127.0.0.1:49832/v1", api_key_env="LLM_SERVER_API_KEY",
timeout=900)` — i.e. identical to `build_provider` for the registry
entry except `base_url` and `model`. A one-case smoke (main/train,
first case) passed in 4.8 s ("finance") before the full run. Health
pre-check: 18434 `{"status":"ok"}`, 18436 `{"status":"ok"}`,
18435 refused. `LLM_SERVER_API_KEY` was present in the environment
(value never printed or recorded).

Context note: the server's live `/props` `n_ctx` 331776 governed this run; the 262144 preset/config cap was not the value the resident server reported.

Artifact caveat: the tested gguf is `Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf`
(15 GB, on disk since 2026-12-19), while `athena/models.json` still
names `Muse-Glimmer-1.5-30B-Q4_K.gguf` (quant `Q4_K_M`) — a file
that does not exist on disk. The scores above belong to the INT4
build that actually ran.

## Registry recording — deliberately not done here

`athena/models.json` `glimmer-30b` still has `scores: null`,
`status: "compatible"`, and the default is unchanged (`qwen3.5-4b`).
Promotion stays eval-gated: this run is a complete battery, but it
was not taken through the registry endpoint against the registry's
named artifact, so recording it as a verified registry score would
overstate what was proven. Next step, for the lead builder: stand up
a sanctioned 18435 server (or reconcile the registry `model`/`quant`
to the INT4-Q4_K gguf) and re-run
`python -m athena eval-model glimmer-30b --suite all`; if the
scores reproduce, record the dict above, move `compatible` ->
`verified` (not `bundled`, not default), and update the lockstep
pins (`tests/test_models.py`, `apps/athena-aegis/ui/model-registry.json`,
`README.md`, `docs/MODEL_POLICY.md`).

Verification on this tree: `python -m unittest tests.test_models`
14 tests OK (PYTHONPATH stripped). No code was changed, so no other
gate was run. Commit identity: `318831680+Kshot3000@users.noreply.github.com`.
