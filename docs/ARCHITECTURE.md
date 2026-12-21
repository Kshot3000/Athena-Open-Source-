# Athena — Architecture

## The loop

```
task ─► recall lessons ─► route (playbook) ─► propose (model A)
                                                    │
                              verify (model B ≠ A) ◄┘
                                                    │
                              outcome + evidence ─► memory
                                                    │
        improvement cycle: failures ─► propose playbook change
                              ─► eval train + holdout ─► adopt / reject
                              ─► lesson written either way
```

## Components

| Piece | File | May Athena change it herself? |
|---|---|---|
| Memory (lessons) | `athena/memory.py`, `data/lessons.jsonl` | Append only, evidence required |
| Playbook | `athena/playbook.py`, `data/playbook.json` | Yes — via the scored improvement loop only |
| Eval scoreboard | `athena/evals.py` | **No.** The scoreboard is the referee; the player doesn't edit it |
| Core code | `athena/*.py` | **No** — git + tests + human review |
| Model providers | `athena/llm.py` | No — config via environment |
| Lab subject | `lab/subject.py` | Literal routing data only; fixed classifier structure, evaluated without executing proposal code |

## Guardrails (non-negotiable)

1. **External verification.** Every claimed improvement cites a score,
   a test run, or a real-world outcome. Self-assessment is a hypothesis.
2. **Holdout discipline.** Changes are proposed from train failures only.
   A train gain with a holdout loss is overfitting and is rejected.
3. **Reversibility.** Playbook changes are snapshots in git; any adoption
   can be rolled back in one commit. Rejected candidates restore the
   snapshot in-memory and are never saved.
4. **Cross-model checking.** Proposer ≠ verifier whenever two live
   providers exist. "Unverified" is labelled unverified — never upgraded.
5. **No silent drift.** Every cycle, adopted or rejected, writes a lesson.
   If Athena is getting worse, the memory shows it.
6. **Human gates.** Money movement, publishing, account actions, and core
   code changes stay with Kyle. Athena prepares; Kyle decides.
7. **No untrusted Python execution.** The lab parses candidate modules into
   bounded keyword maps with `ast.literal_eval`, validates the fixed classifier
   AST, then scores proposals using Athena's trusted evaluator. This is a
   deliberately constrained data protocol, not a general-purpose sandbox.
8. **Read-before-work is real.** Recalled lessons are supplied to the proposer
   as lower-trust reference data, never as system instructions. The independent
   verifier sees the original task and the draft, without the recalled hints.
   This limits authority confusion; it does not make untrusted text risk-free.

9. **Concurrent evidence is durable.** Local agents append complete
   JSONL memory events and read snapshots under a shared cross-platform
   file lock (`athena/storage.py`). Appends are flushed and synced before
   returning. Event history remains append-only, with refutations handled
   by replaying the journal. The lock only coordinates processes sharing
   a filesystem; remote GitHub pushes require normal branch/merge discipline.
   External direct writes bypassing the lock, disk failure, and power loss
   still require operational recovery/backups.

## Why this design

The failure mode of self-improving agents is not lack of intelligence —
it is compounding error: one false "lesson" learned early gets built on
for months. Evidence-gated memory + a holdout scoreboard + cross-model
verification are the three cheapest, strongest defences known today, and
they are exactly the disciplines that made Kyle's existing builder fleet
reliable (read-before-work, learn-forward, live verification).
