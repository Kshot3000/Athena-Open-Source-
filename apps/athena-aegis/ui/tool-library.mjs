// Catalog is discovery only. A candidate is NEVER an executable tool or permission grant.
// A planned entry's availability wording is never written here by hand: it
// is derived from the bundle manifest (ui/bundle-manifest.mjs, canonical
// copy athena/bundle_manifest.json, audit in docs/BUNDLING.md) so the
// library can only claim what the license audit classified per edition.
import { availabilityNote } from "./bundle-manifest.mjs";
export const READY_TOOLS = Object.freeze([
  {
    "name": "Right now",
    "description": "Live weather, scores, stocks, crypto, politics and war news",
    "target": "nav-now"
  },
  {
    "name": "Law",
    "description": "Your rights in plain words, court cases, contracts and letters",
    "target": "nav-law"
  },
  {
    "name": "Markets",
    "description": "Stock and crypto charts with indicators, news and what they mean",
    "target": "nav-markets"
  },
  {
    "name": "Sports and odds",
    "description": "Games, betting lines, prediction market prices, standings and sports news",
    "target": "nav-sports"
  },
  {
    "name": "Long jobs",
    "description": "Give her something to research and get a finished report with its sources",
    "target": "nav-jobs"
  },
  {
    "name": "Page watch",
    "description": "She looks at a web page now and then and tells you when it changes, or when a price drops",
    "target": "nav-watch"
  },
  {
    "name": "Websites",
    "description": "Compare prices, fill in forms and book, stopping for your yes before anything is sent",
    "target": "nav-sites"
  },
  {
    "name": "Workshop",
    "description": "Describe an app, a game or a script and she builds it, tests it and fixes it here",
    "target": "nav-workshop"
  },
  {
    "name": "Home",
    "description": "Lights, heating, locks and more through your own Home Assistant",
    "target": "nav-home"
  },
  {
    "name": "Connections",
    "description": "Link her to your other tools through MCP and she works in them, with your yes before changes",
    "target": "nav-links"
  },
  {
    "name": "Add-ons",
    "description": "Screens and skills other people made for her, each in a closed box",
    "target": "nav-addons"
  },
  {
    "name": "World",
    "description": "See live events on the globe and hear a briefing",
    "target": "nav-world"
  },
  {
    "name": "Accessibility",
    "description": "Bigger text, captions for her voice, high contrast and keyboard shortcuts",
    "target": "nav-access"
  },
  {
    "name": "Language",
    "description": "Choose the language of her menus and her answers",
    "target": "nav-language"
  },
  {
    "name": "Profiles",
    "description": "Give each person their own notes and chats, or a child a safe profile",
    "target": "nav-profiles"
  },
  {
    "name": "Backup",
    "description": "Save everything she keeps for you in one locked file, or put it back on a new device",
    "target": "nav-backup"
  },
  {
    "name": "Privacy",
    "description": "See what she remembers and what went online, delete it, or keep her offline",
    "target": "nav-privacy"
  },
  {
    "name": "Chats",
    "description": "Go back to a chat or search them",
    "target": "find-conversations"
  },
  {
    "name": "New chat",
    "description": "Start a chat and keep your current draft",
    "target": "new-chat"
  },
  {
    "name": "Photos",
    "description": "Crop, turn, brighten and shrink your photos on this device",
    "target": "nav-photos"
  },
  {
    "name": "Files",
    "description": "Choose files for your constellation",
    "target": "nav-files"
  },
  {
    "name": "Folders",
    "description": "Browse a folder from the device picker",
    "target": "nav-folders"
  },
  {
    "name": "Studio",
    "description": "Make slides, documents, spreadsheets, pictures, short videos and 3D scenes in Blender, and save them as real files",
    "target": "nav-studio"
  },
  {
    "name": "Meeting notes",
    "description": "Write down what is said, with decisions and things to do",
    "target": "nav-meeting"
  },
  {
    "name": "Calendar",
    "description": "See your week, add to it, and link the calendar you already use",
    "target": "nav-calendar"
  },
  {
    "name": "Lists",
    "description": "Shopping, to-dos and any list of your own, by voice or by hand",
    "target": "nav-lists"
  },
  {
    "name": "Keep track",
    "description": "Spending, water, weight, blood pressure, sleep and a journal, on this device",
    "target": "nav-track"
  },
  {
    "name": "Workouts",
    "description": "Workouts and stretches of 3 to 30 minutes, led by her voice and shown by an athlete of marble",
    "target": "nav-workout"
  },
  {
    "name": "Rep counter",
    "description": "Counts squats, push-ups, sit-ups and more through the camera, on this device",
    "target": "nav-reps"
  },
  {
    "name": "Cook with me",
    "description": "Any recipe, one big step at a time, with timers and hands free",
    "target": "nav-cook"
  },
  {
    "name": "Email",
    "description": "Read, sum up and answer your email. Nothing is sent until you press Send",
    "target": "nav-mail"
  },
  {
    "name": "Translator",
    "description": "Two people talk, and each hears the other in their own language",
    "target": "nav-translate"
  },
  {
    "name": "Lessons",
    "description": "Learn a subject one step at a time, with questions that come back so it stays",
    "target": "nav-lessons"
  },
  {
    "name": "Last 30 days",
    "description": "Fly through what people posted about a topic this month",
    "target": "nav-pulse"
  },
  {
    "name": "Night sky",
    "description": "See the stars, planets and Moon above you, with Athena as guide",
    "target": "nav-sky"
  },
  {
    "name": "Molecules",
    "description": "Turn 147 molecules, proteins and crystals in 3D",
    "target": "nav-molecules"
  },
  {
    "name": "Music",
    "description": "Music she makes up for you, famous pieces and your own songs",
    "target": "nav-music"
  },
  {
    "name": "Graphs",
    "description": "Formulas and your own numbers as pictures, famous shapes in 3D, and patterns you can fly into for ever",
    "target": "nav-graphs"
  },
  {
    "name": "Ask a document",
    "description": "Choose a PDF or Word file and ask about it, with the pages shown",
    "target": "attach-document"
  },
  {
    "name": "Chess",
    "description": "Play Athena, solve puzzles, look back at a game",
    "target": "nav-chess"
  },
  {
    "name": "Guess the word",
    "description": "A hidden word and six tries, with a new one every day",
    "target": "nav-guess"
  },
  {
    "name": "Library",
    "description": "Find free books of every kind, read them, or let her read them to you",
    "target": "nav-books"
  },
  {
    "name": "Kids' corner",
    "description": "Letters, numbers, shapes and colors to hear and trace, and pictures to draw in steps",
    "target": "nav-kids"
  },
  {
    "name": "Coding blocks",
    "description": "Children learn to code: snap blocks together, solve puzzles, and draw with loops",
    "target": "nav-coding"
  },
  {
    "name": "Score keeper",
    "description": "Points for game night, up to ten players, written by saying them",
    "target": "nav-scores"
  },
  {
    "name": "Crossword",
    "description": "A new crossword every day and as many more as you like, in three sizes",
    "target": "nav-crossword"
  },
  {
    "name": "Sudoku",
    "description": "Four levels, small notes, and hints that tell you why",
    "target": "nav-sudoku"
  },
  {
    "name": "Solitaire",
    "description": "The card game, one or three cards at a time. Every game can be won, and hints show a way",
    "target": "nav-solitaire"
  },
  {
    "name": "Jigsaw",
    "description": "Your own photo or one of her pictures, cut into 12 to 150 pieces that click together",
    "target": "nav-jigsaw"
  },
  {
    "name": "Family tree",
    "description": "Your parents, theirs and everybody after them, with photos and years. Opens and saves the files of other family tree programs",
    "target": "nav-family"
  },
  {
    "name": "Sheet music",
    "description": "96 old songs, hymns and carols as notes with their words. She plays them in any key, and you can print them",
    "target": "nav-songbook"
  },
  {
    "name": "Tuner",
    "description": "Hears a guitar, bass, ukulele, violin and more, and says which way to turn each string",
    "target": "nav-tuner"
  },
  {
    "name": "Spinning wheel",
    "description": "Names or choices on a wheel, spun by saying it, with a fair pick every time",
    "target": "nav-wheel"
  },
  {
    "name": "Metronome",
    "description": "A steady beat to practice to. Tap your speed, pick the beats in a bar, or let it get faster little by little",
    "target": "nav-metronome"
  },
  {
    "name": "Voice recorder",
    "description": "Records your voice and writes down what you say. Play it back, take the noise out, cut parts out, or open a sound file and read what is said in it",
    "target": "nav-recorder"
  },
  {
    "name": "Hand control",
    "description": "Turn, zoom and open things in the air, through your camera",
    "target": "nav-hands"
  },
  {
    "name": "Your PC",
    "description": "Find a file, tidy a folder or open an app. She asks first",
    "target": "nav-pc",
    "platform": "windows"
  },
  {
    "name": "Ask from anywhere",
    "description": "One key opens her over any program",
    "target": "nav-anywhere",
    "platform": "windows"
  },
  {
    "name": "Dictate anywhere",
    "description": "Speak into any program, and she types it",
    "target": "nav-dictate",
    "platform": "windows"
  },
  {
    "name": "Always ready",
    "description": "She stays by the clock when you close her window",
    "target": "nav-stay",
    "platform": "windows"
  },
  {
    "name": "Universe",
    "also": "Solar system",
    "description": "Fly from the planets to the stars, a black hole and far galaxies",
    "target": "nav-solar"
  },
  {
    "name": "In your room",
    "description": "See Athena standing on your floor or table through the camera",
    "target": "nav-room"
  },
  {
    "name": "Wikipedia",
    "description": "Look things up in 241,787 articles with no internet",
    "target": "nav-wiki"
  },
  {
    "name": "Dictionary",
    "description": "What a word means, other words for it and its opposite, with no internet",
    "target": "nav-words"
  },
  {
    "name": "Scan papers",
    "description": "Photograph letters, receipts and forms, and save them straight and clean as one PDF",
    "target": "nav-scan"
  },
  {
    "name": "PDF pages",
    "description": "Combine PDFs and photos, change the pages, fill one in or sign it",
    "target": "nav-pdf"
  },
  {
    "name": "Writer",
    "description": "Open a Word file as real pages, change it, let her improve your wording, and save it as Word again",
    "target": "nav-writer"
  },
  {
    "name": "Spreadsheets",
    "description": "Open an Excel or CSV file, change it with working formulas, and save it as Excel again",
    "target": "nav-sheet"
  },
  {
    "name": "Posters and flyers",
    "description": "A poster, flyer or sign from a design, with words, photos and drawings to move about, saved to print or send",
    "target": "nav-poster"
  },
  {
    "name": "Send files",
    "description": "Photos, videos and documents between your PC, your phone and any other device on your Wi-Fi, with no account and no cloud",
    "target": "nav-near"
  },
  {
    "name": "Wall calendar",
    "description": "A calendar on paper for a year or a month, with your photos, birthdays and holidays, saved to print",
    "target": "nav-wallcal"
  },
  {
    "name": "Room planner",
    "description": "A room drawn to scale, with furniture to move about, what is in the way, and a look at it in 3D",
    "target": "nav-roomplan"
  },
  {
    "name": "Practice a song",
    "description": "Your own song slower without changing its key, higher or lower to fit your voice, and one part round and round until you can play it",
    "target": "nav-practice"
  },
  {
    "name": "Teleprompter",
    "description": "Your speech in large letters, rolling up the screen at your own pace while you talk to a camera or a room",
    "target": "nav-prompter"
  },
  {
    "name": "Bills",
    "description": "Your bills and subscriptions: what is due when, what is paid, and what they cost in a month and a year",
    "target": "nav-bills"
  },
  {
    "name": "Habits",
    "description": "What you want to keep up, ticked day by day, with your days in a row and a reminder when you want one",
    "target": "nav-habits"
  },
  {
    "name": "Creative programs",
    "description": "Free programs to paint, change photos, draw logos, cut films, edit sound and animate, installed from their makers with one press",
    "target": "nav-programs",
    "platform": "windows"
  },
  {
    "name": "Edit videos",
    "description": "Your own videos cut, put in order and joined, with music, her voice and soft changes, saved as one MP4",
    "target": "nav-movie",
    "platform": "windows"
  },
  {
    "name": "Beat maker",
    "description": "A beat of drums, bass, chords and a tune in your style, changed by pressing squares and saved as a sound file",
    "target": "nav-beats"
  },
  {
    "name": "Photo collage",
    "description": "Up to 12 of your photos in one picture, with layouts, borders and words, to send or to print",
    "target": "nav-collage"
  },
  {
    "name": "Greeting cards",
    "description": "Birthday, Christmas and thank-you cards with your words and photo, to send or to print and fold",
    "target": "nav-cards"
  },
  {
    "name": "Flash cards",
    "description": "Learn anything with cards that come back on the right day",
    "target": "nav-flash"
  },
  {
    "name": "Resume maker",
    "description": "Fill in what you did, save a finished page as PDF or Word",
    "target": "nav-resume"
  },
  {
    "name": "Invoice maker",
    "description": "Bill for your work with exact sums, save it as a PDF, and see who has paid",
    "target": "nav-invoice"
  },
  {
    "name": "QR codes",
    "description": "A code a phone's camera reads: join your wifi, open a link, save a contact",
    "target": "nav-qr"
  },
  {
    "name": "Strong passwords",
    "description": "A new password nobody can guess, in words you can remember",
    "target": "nav-password"
  },
  {
    "name": "Whiteboard",
    "description": "Draw together with Athena, by hand",
    "target": "nav-draw"
  },
  {
    "name": "Maps",
    "description": "Street maps and directions for the places you choose, with no internet",
    "target": "nav-map"
  },
  {
    "name": "Physics playground",
    "description": "Topple a temple, throw worlds round a star and turn time back",
    "target": "nav-physics"
  },
  {
    "name": "Instruments",
    "description": "Play piano, harp and more, and Athena plays back",
    "target": "nav-play"
  },
  {
    "name": "Living water",
    "description": "Stir liquid light, or slow down and breathe with Athena",
    "target": "nav-water"
  },
  {
    "name": "Human body",
    "description": "See bones, muscles and organs, and tap any piece for its name",
    "target": "nav-body"
  },
  {
    "name": "Real places",
    "description": "Walk round places captured in 3D, or open your own scan",
    "target": "nav-places"
  },
  {
    "name": "Document excerpts",
    "description": "Review text and add selected lines to a draft",
    "target": "document-open"
  },
  {
    "name": "Skills",
    "description": "Use built-in or custom instructions",
    "target": "nav-skills"
  },
  {
    "name": "Memory",
    "description": "Review saved notes and chat retention",
    "target": "nav-memory"
  },
  {
    "name": "Reminders",
    "description": "See, add and cancel reminders, once or every day",
    "target": "nav-reminders"
  },
  {
    "name": "Voice",
    "description": "Turn Athena’s on-device Kokoro voice on or off",
    "target": "nav-voice"
  },
  {
    "name": "Home sky",
    "description": "Choose the sky behind the home screen: the real one, stars, the Milky Way, northern lights, dawn or sunset",
    "target": "nav-skies"
  },
  {
    "name": "Which voice",
    "description": "Choose one of eight voices for Athena, British or American",
    "target": "nav-voices"
  },
  {
    "name": "Mic motion",
    "description": "React to nearby sound without saving or transcribing it",
    "target": "mic-motion"
  },
  {
    "name": "Tool permissions",
    "description": "Review Aegis permission settings",
    "target": "nav-permissions"
  },
  {
    "name": "US weather",
    "description": "Request a forecast by US location and coordinates",
    "runner": "get_weather"
  },
  {
    "name": "Fetch a web page",
    "description": "Read an approved HTTPS page as text",
    "runner": "web_fetch"
  },
  {
    "name": "List shared files",
    "description": "Browse a shared folder",
    "runner": "list_folder",
    "scope": "read"
  },
  {
    "name": "Read a text file",
    "description": "Open text from a shared folder",
    "runner": "read_file",
    "scope": "read"
  },
  {
    "name": "Search shared files",
    "description": "Look for text in a shared folder",
    "runner": "search_files",
    "scope": "read"
  },
  {
    "name": "Ask a recording",
    "description": "Find what was said in a call or video transcript, with exact times",
    "runner": "watch_recording",
    "scope": "read"
  },
  {
    "name": "Write a text file",
    "description": "Create a new file after reviewing the full text",
    "runner": "write_file",
    "scope": "write"
  },
  {
    "name": "Models",
    "description": "The brain she thinks with",
    "target": "nav-model"
  },
  {
    "name": "Reasoning",
    "description": "Choose a reasoning level for chat",
    "target": "reasoning-select"
  },
  {
    "name": "System readiness",
    "description": "See if everything works",
    "target": "nav-diagnostics"
  },
  {
    "name": "Updates",
    "description": "Check for a newer version",
    "target": "nav-updates"
  },
  {
    "name": "About Athena",
    "description": "Her version, and where she thinks",
    "target": "nav-about"
  }
].map(Object.freeze));

export function availableTools(native,platform){
  return READY_TOOLS.filter(tool=>(!tool.platform || (native && platform===tool.platform)) && (!tool.runner || (native && (!tool.scope || platform==="windows"))));
}
export const PLANNED_TOOLS = Object.freeze([
  {
    "name": "Premium voice",
    "engine": "Kokoro / sherpa-onnx"
  },
  {
    "name": "Speech recognition",
    "engine": "whisper.cpp"
  },
  {
    "name": "Document conversion",
    "engine": "MarkItDown"
  },
  {
    "name": "Optical character recognition",
    "engine": "Tesseract"
  },
  {
    "name": "File content search",
    "engine": "ripgrep"
  },
  {
    "name": "Persistent local search",
    "engine": "SQLite FTS5"
  },
  {
    "name": "Semantic recall",
    "engine": "FastEmbed"
  },
  {
    "name": "Data analysis",
    "engine": "DuckDB"
  },
  {
    "name": "Media conversion",
    "engine": "FFmpeg"
  },
  {
    "name": "Image generation",
    "engine": "ComfyUI"
  },
  {
    "name": "Video creation",
    "engine": "Wan 2.2"
  },
  {
    "name": "Static site building",
    "engine": "Hugo"
  },
  {
    "name": "Smart home",
    "engine": "Home Assistant"
  },
  {
    "name": "Email triage",
    "engine": "Himalaya"
  },
  {
    "name": "GitHub connector",
    "engine": "GitHub MCP server"
  },
  {
    "name": "Calendar and contacts",
    "engine": "dav-mcp"
  },
  {
    "name": "Web search",
    "engine": "SearXNG"
  },
  {
    "name": "PDF tools",
    "engine": "Stirling PDF"
  },
  {
    "name": "Device sync status",
    "engine": "Syncthing"
  },
  {
    "name": "Encrypted backup",
    "engine": "Restic"
  },
  {
    "name": "Workflow triggers",
    "engine": "n8n"
  },
  {
    "name": "Network protection status",
    "engine": "Portmaster"
  },
  {
    "name": "Secret detection",
    "engine": "Gitleaks"
  },
  {
    "name": "Dependency inventory",
    "engine": "Syft"
  },
  {
    "name": "Vulnerability scanning",
    "engine": "Grype"
  },
  {
    "name": "Structural code search",
    "engine": "ast-grep"
  },
  {
    "name": "Code quality",
    "engine": "Ruff"
  },
  {
    "name": "Scoped connector",
    "engine": "MCP filesystem"
  },
  {
    "name": "Virus scanning",
    "engine": "ClamAV"
  },
  {
    "name": "Malware rule scanning",
    "engine": "YARA-X"
  },
  {
    "name": "Windows protection status",
    "engine": "Microsoft Defender"
  },
  {
    "name": "Visual site building",
    "engine": "Silex"
  },
  {
    "name": "Site builder canvas",
    "engine": "Webstudio"
  },
  {
    "name": "Webstudio animation components",
    "engine": "Webstudio sdk-components-animation"
  },
  {
    "name": "Astro site building",
    "engine": "Astro"
  },
  {
    "name": "Eleventy site building",
    "engine": "Eleventy"
  },
  {
    "name": "In-app page builder framework",
    "engine": "GrapesJS"
  },
  {
    "name": "Image workbench",
    "engine": "Invoke"
  },
  {
    "name": "FLUX.1 schnell image weights",
    "engine": "FLUX.1 [schnell] weights"
  },
  {
    "name": "FLUX.1 dev image weights",
    "engine": "FLUX.1 [dev] weights"
  },
  {
    "name": "SDXL image weights",
    "engine": "SDXL weights"
  },
  {
    "name": "Photo and vector editors",
    "engine": "Krita / GIMP / Inkscape"
  },
  {
    "name": "Image upscaling",
    "engine": "Upscayl"
  },
  {
    "name": "Background removal",
    "engine": "rembg"
  },
  {
    "name": "CogVideoX video weights",
    "engine": "CogVideoX weights"
  },
  {
    "name": "Video editing and render",
    "engine": "Kdenlive / MLT"
  },
  {
    "name": "Shotcut video editor",
    "engine": "Shotcut"
  },
  {
    "name": "Streaming and capture",
    "engine": "OBS Studio"
  },
  {
    "name": "Site testing",
    "engine": "Playwright"
  },
  {
    "name": "Site performance audit",
    "engine": "Lighthouse"
  },
  {
    "name": "3D creation",
    "engine": "Blender"
  },
  {
    "name": "Game creation",
    "engine": "Godot"
  },
  {
    "name": "Design canvas",
    "engine": "Penpot"
  },
  {
    "name": "Audio and music editors",
    "engine": "Audacity / LMMS / MuseScore"
  },
  {
    "name": "Piper voice engine",
    "engine": "Piper"
  },
].map(Object.freeze));

// The one line the library prints under a planned tool's name: the engine
// plus its manifest availability (Bundled / Downloadable pack / Owner-run
// service / Not installed, per edition). "Bundled" describes the edition
// package design — the tool's bits and license notices ship with that
// edition. It never claims the tool is installed in this build or can
// execute: execution still waits on the native-runner gate
// (HARNESS-GAP-TOOLS-6), and the section heading keeps saying so.
export function plannedToolNote(tool) {
  return `${tool.engine} · ${availabilityNote(tool.engine)}`;
}
