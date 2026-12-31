# How she talks

What she is told about talking, why it is worded that way, and how to try a
change on her real model before anybody meets it. (KITCHEN-TABLE-1 and
JUST-TALK-1, 2026-12-31. The character itself: `docs/VOICE.md`.)

## What was wrong

Asked as an everyday person asks, she was right about facts and stiff about
people. The same model, Qwen3.5 4B, before and after:

| Said | Before | After |
| --- | --- | --- |
| my wife and I had a fight | This is a moment of tension that often requires a pause | Ouch. What set this off? |
| I'm home | Welcome home. I am ready to assist you | Welcome home. How are things? |
| how are you | I am well, ready to assist you on this final day of 2026 | Can't complain. How about you? |
| I bought a guitar | (a paragraph about learning) | That's great! What kind of guitar did you get? |

These are single answers. She writes a new one each time, and some are still flat.

## What was learned

Ten versions of her instructions, 101 short conversations, about 2,100 answers,
all read side by side.

1. **Show, don't describe.** "When they tell you about their life, ask who, what,
   when, what next" came back as "Who was the boss? What next?". Eight short
   examples did what the rules did not.
2. **Examples go last, as lines of a chat** (`Owner:` / `Athena:`). Written into a
   sentence ("To this you say that") one of them was said to everybody:
   "Tea. It lasts longer, and so does the talk."
3. **No detail in an example that is not in the question.** "After all that
   looking" taught her to make up a past for people.
4. **Now and then she puts "Athena:" before a line.** `stream_gate.rs` takes it off.
5. **Thinking first helps facts and sums, not talk.** Without it "a bat and a ball"
   cost 10 cents, with it 5. For talk it changed nothing for the better and
   cost about 110 tokens before the first word. `ui/just-talk.mjs` decides: plain
   talk is answered at once, everything else is thought over. A level that the
   owner picked in Settings always holds.
6. **She reached for Wikipedia in talk** ("he taught me how to fish"). Then she is
   asked again with no tool to call. Switching tools off from the start made her
   say "I can't access the tools you mentioned".

## Trying a change

`scripts/talk-bench.mjs` sends conversations to a running llama-server, each with
several versions of the request, and writes one line for each answer.

```
llama-server --model athena.gguf --port 9911 --ctx-size 16384 --parallel 4 --jinja
node scripts/talk-bench.mjs http://127.0.0.1:9911 out.jsonl job.json
```

`job.json` holds `samples`, `talks` (`[["I had a bad day", "it was my boss"], ...]`)
and `variants`: a name and a whole request body, without the question. Print the
app's own body with `cargo test --lib everyday_request -- --ignored`. The
conversations used here are in `tests/everyday/talks.txt`, a blank line between two.

Read the answers. A count tells how long they are and how often she called a
tool, not whether a person would like them. Look for: words of the instructions
or the examples, a past that was made up, the same answer twice, and facts that
the old wording got right.
