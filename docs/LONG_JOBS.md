# Long jobs

Say "research e-bikes for steep hills and have it ready tonight", or open Long
jobs from the Constellation. Athena splits the topic into questions, each with
its own web search. You can change any of them. Press Start once, and she works
through the plan between your chats and tells you when the report is done.

- **What leaves the device:** the searches you approved, to DuckDuckGo, or to
  Wikipedia when that does not answer, and requests for pages those searches
  returned, or that you gave her yourself. With a search key of your own in
  Settings ([PRIVACY.md](PRIVACY.md)) the searches go to Tavily first, and the
  line under the plan says so. Neither a page nor the model can add
  a search or an address, unless you tick **Dig deeper**.
- **Dig deeper** (off, unless you ask for deep or thorough research): when the
  answers are in, she looks for what is missing and sends up to three more
  searches of her own. Each has to share words with the topic or the answers,
  passes the same screens, and stands in the report as her own question. The
  idea of a second round comes from DeerFlow (MIT); no code of it is here.
- **When the search service says no:** DuckDuckGo shows programs that search a
  lot a check for a person. She never answers it or looks for a way around it.
  She leaves the service alone for half an hour, asks Wikipedia, and says when
  a question could not be looked up.
- **A report that lacks answers says so first.** It is never called finished. The
  box at the top says how many searches were turned away and offers three ways
  on: try the missing ones later (once, when the service has rested, while the
  app is open), answer them without the web, or open a search yourself, as the
  person the service wants to see, and paste the address of a page you found.
  She then reads that page and nothing else. What was already answered stays.
- **What she reads** goes through the Aegis screens. A page that fails is left
  out. Search results that would not open are used as previews and say so.
- **What the report says** is checked where it can be: a source number she made
  up is removed, and a figure that is in none of the pages she read is listed
  under that question. The rest is a small model's reading, so check what matters.
- **Your chat comes first.** There is one model. When you write, the job stops
  at once and does that step again later.
- She works while the app runs, also [by the clock](STAY_READY.md). After a restart she goes on from the last
  finished question. Reports stay on this device until you delete them.
- Each question has its own helper, and answers are checked: docs/AGENT_TEAM.md.
- **While they work** the screen shows it: her helpers on the left, Themis, who
  checks every answer, in the middle, and the report filling on the right. A line
  moves only while that helper is really writing.
- **A finished report** can be read aloud, saved as a Word file, copied, or taken
  into the chat. "Ask one more thing" sends one more helper after a question of
  yours, or after what her short answer says is still open, and she then writes
  the short answer again. The search it will send is shown and can be changed.
- "Start without the web" writes from what the model already knows, and says so.

Code: `ui/jobs.mjs` (plans, checks, report, storage), `ui/job-runner.mjs` (the
work), `ui/jobs-view.mjs` and `jobs.css`, `ui/job-stage.mjs`
(the picture of the team), `ui/start-page.mjs` (the first page, shared with
Websites, Workshop, Connections, Add-ons and Email), `src-tauri/src/page_reader.rs` (page
text; every redirect is checked again). Proof: `tests/jobs.test.mjs` and
`node tests/jobs-browser.mjs <folder>`, with a scripted model and web. Not yet
proven with the real model, a live search or on Windows.
