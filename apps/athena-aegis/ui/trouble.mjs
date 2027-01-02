// TROUBLE-PLAIN-1: when something goes wrong, the person reads what it means for them and what
// to do, never what the program calls it. Every error passes here on its way to the screen;
// the state keeps the exact words, for "System readiness" and for the code that looks at them.
// What is plain already comes back as it is, so a text may pass twice.

const MENDED = "Part of Athena is missing or damaged. Install Athena again; your chats and downloads stay.";
const AGAIN = "Something went wrong inside Athena. Try again.";
const SILENT = "Her brain did not answer.";

/** @type {[RegExp, string][]} the first that fits is said */
const PLAIN = [
  // Aegis, whose rules have names for the log.
  [/^Aegis blocked this message: it looks like a credential/, "Something in this chat looks like a password or a key, so it was not sent. Take it out and ask again."],
  [/^Aegis blocked (?:this message|those words) \(/, "It reads like an attempt to switch off Athena's safety rules or to get at secrets, so it was not sent. If you meant something else, say it another way."],
  [/^Aegis withheld (?!this content).*injection pattern/, "It holds words that try to give Athena orders, so it was held back."],
  [/^Aegis withheld (?!this content).*(?:credential|secret)/, "It looks like it holds a password or a key, so it was held back."],
  // Her brain.
  [/^(?:Qwen (?:did not respond|stopped responding|has not started|returned (?:no |an un)readable)|Local model (?:response interrupted|reply exceeded)|Local Qwen (?:runtime returned an error|returned unreadable)|The (?:local )?model(?:'s tool request was too large| returned no answer| asked for a tool| wrote a tool request)|The quick reply )/, SILENT],
  [/^(?:Conversation is too long|This conversation is longer|A message (?:exceeds|is blank or too long)|(?:Conversation must contain|Local Qwen accepts) )/, "This is more than she can read at once. Shorten your message, or start a new chat."],
  [/^Finish or cancel the current generation/, "She is still answering. Wait for her, or press Stop."],
  [/^Generation cancelled/, "Stopped."],
  [/^(?:Hexagon |Qwen is not running\. Last Hexagon|Local Qwen Hexagon|JNI |Android API)/, "Her brain could not start on this phone. Keep Athena open and try again. If it keeps failing, pick a smaller brain under Models."],
  [/^Qwen is not running/, "Her brain isn't loaded."],
  [/^(?:The (?:local Qwen server|local server|embedded model registry|PC app (?:could not|requires))|Local Qwen is unreachable|Set [A-Z_]+ in the launch)/, "The brain that was set up for Athena outside the app did not answer. Start it, then open Athena again."],
  [/^(?:Insufficient private storage|Cannot stage |Could not finish saving the (?:model|voice))/, "This phone is full. Free some space and try again."],
  [/^(?:Bundled |Required Qwen|Invalid (?:bundled|embedded|runtime|model path|Android|Hexagon)|Incomplete (?:Android|Hexagon)|Unknown Android|Unreadable installed|Model (?:release manifest|verification)|Missing (?:bundled|signed|runtime|local)|Could not (?:verify|install the verified|read .* from APK)|Android (?:model|voice|bundle|has not)|Cannot (?:open installed|create the voice)|This APK|Speech recognition files are not)/, MENDED],
  [/^(?:Could not reserve|Port discovery|Local Qwen runtime could not)/, "Her brain could not start. Try again. If it keeps failing, restart this device."],
  // Her voice. The app names the engine behind it, which nobody has to know.
  [/^(?:Athena's Kokoro voice files are not|Voice files not) installed/, "Her voice is not on this device yet. Open Models in Settings and get Athena's voice under Downloads."],
  [/^Athena's Kokoro voice is installed/, "Her voice is on this device."],
  [/^Checking for Athena's Kokoro voice/, "Looking for her voice. She stays silent until it is ready."],
  [/^Athena's Kokoro voice failed/, "Her voice failed in the middle of that. Press Listen to hear it again."],
  [/^(?:Browser preview: |This build does not include )?Athena's Kokoro voice /, "Her voice can't be used right now, so she stays silent."],
  [/^Voice on\. Athena will read her answers aloud in her Kokoro/, "Voice on. She reads her answers aloud."],
  [/^This photo is .*for the local model|^This photo is .*to the local model/, "This photo is too large for her to look at. Try a smaller one."],
  // The app's own works.
  [/^(?:[A-Z][a-z]+ ?[a-z]* lock unavailable|(?:Runtime status|Update state) unavailable)/, "Something in Athena got stuck. Close her and open her again."],
  [/^(?:App (?:cache|data|settings) folder|App list|Application resource directory|Athena's (?:data|settings) folder is|The app's own folder is) ?unavailable/, "Athena can't reach her own files. Restart this device, then open her again."],
  [/^(?:Aegis reported|What Athena recalled|Athena's (?:memory notes are|conversation recap is)|The local time context|Native updater returned|Update feed returned|System diagnostic response|Message is empty or|Last message must|Select (?:Athena|a reasoning)|Unknown (?:persona|reasoning|[a-z ]*command)|A tool (?:result|step)|Only (?:user, assistant|owner and))/, AGAIN],
  [/^(?:Signed updater not configured|Could not check the official signed|Check for a signed)/, "Updates can't be checked right now. Try again later."],
  // What the system says of its files, in any language: only the number is the same everywhere.
  [/\(os error (?:28|39|112)\)|^QuotaExceededError|exceeded the quota/, "This device is full. Free some space and try again."],
  [/\(os error (?:1|5|13)\)/, "This device did not allow that. The file or folder may be protected."],
  [/\(os error (?:32|33)\)/, "Another program has that file open. Close it there and try again."],
  [/\(os error (?:2|3)\)/, "That file or folder is not there any more."],
  [/\(os error \d+\)$/, "This device could not do that. Try again."],
  // The network, as the browser and the app say it.
  [/^(?:TypeError: )?(?:Failed to fetch|NetworkError|Load failed|error sending request|dns error)/, "That could not be reached. Check your internet connection and try again."],
  [/^(?:AbortError|TimeoutError|The operation was aborted|signal is aborted|The user aborted)/, "That took too long or was stopped. Try again."],
  [/^(?:NotAllowedError|SecurityError|Permission denied)/, "This device did not allow that."],
  // A fault in the app itself.
  [/^(?:command [\w-]+ not found|unknown command|invalid args)/i, "This version of Athena can't do that here."],
  [/^(?:Type|Reference|Range|Syntax|Internal|Eval|URI|Invalid\w*|Data\w*|NotFound|NotSupported|InvalidState)Error\b|^(?:Cannot (?:read|set) propert|Unexpected (?:token|end of)|undefined|null$|\[object )|\bis not (?:a function|defined|iterable|a constructor)\b/, AGAIN],
];

/** What went wrong, in everyday words. Takes an error, or what one says. */
export function plainTrouble(trouble) {
  const named = trouble instanceof Error && trouble.name !== "Error" && !trouble.plain ? `${trouble.name}: ` : "";
  const said = (named + String(trouble?.message ?? trouble ?? "")).replace(/^(?:Error: )+/, "").trim();
  return PLAIN.find(([looks]) => looks.test(said))?.[1] ?? said.replace(/^[A-Z]\w+Error: /, "");
}

/** The same words as she says them herself: "Her voice is not here" becomes "My voice is not here". */
export const saidByHer = text => text.replace(/\b([Hh])er voice/g, (_, first) => `${first === "H" ? "M" : "m"}y voice`).replace(/\b[Ss]he stays/g, "I stay");
/** The same behind a sentence that says already that it did not work: "The file could not be saved. Try again." Said once is enough. */
export const troubleNext = trouble => plainTrouble(trouble).replace(/^(?:That could not be reached|Something went wrong inside Athena|This device could not do that)\. (?=\S)/, "");
