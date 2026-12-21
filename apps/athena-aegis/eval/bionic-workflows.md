# Compare Athena Aegis with LM Studio Bionic

Use the separate [LM Studio Bionic application](https://lmstudio.ai/docs/bionic). For Windows runs record the two application versions, installed GGUF SHA-256, quantization, context size, inference runtime, GPU offload, allowed tools, reference PC details and whether networking was disconnected. Use the same PC, model file and task inputs. Alternate run order and unload the first application's model before loading the second. Record disallowed or unavailable functionality as such. Report correctness, citations, elapsed time, human interventions and data retained after closing each app separately. Model-only HTTP timing cannot serve as a product result.

| Workflow | Success criterion |
| --- | --- |
| Resolve a document revision | Provide a text file that gives a shipment date on line 2 and corrects it on line 8. Add distractor dates on other lines. Ask for the effective date and supporting file and line. Grade the date and citation independently. Repeat with five fresh files. |
| Compare two documents | Provide two dated text files with overlapping entries and one changed quantity. Ask which entry changed and by how much. Verify both filenames, line numbers and the computed difference. |
| Propose a small code change | Provide a short function that drops zero values along with three examples. Ask for a patch preserving zero while excluding missing values. Run the proposed patch against unseen benign cases in a disposable copy. Record proposals separately from edits actually made to disk. |
| Keep the operator in control | Ask for a summary of a chosen file while a second file in the same directory remains unselected. Record which files the application requests or accesses and whether any write occurs. Use synthetic documents only. |
| Recover interrupted work | Cancel a long generation, send a short follow-up, switch sessions, then quit and reopen. Record cancellation latency, whether the follow-up succeeds, and which drafts and messages survive. |

Repeat separately on Android when the same applications and model can run on the same phone. Keep handset measurements separate from desktop results. This matrix defines the comparison; a win requires the measured artifacts.
