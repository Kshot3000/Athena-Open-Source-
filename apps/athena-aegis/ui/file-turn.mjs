/**
 * FILE-WINDOW-2: one file window at a time, whichever button opens it. The
 * page's own file buttons ("Ask about a document") open Windows' window too,
 * and each further press opened another one behind the first.
 * src-tauri/src/file_window.rs does the same for the windows native code opens.
 */
export const FILE_WINDOW_BUSY = "A file window is already open. Choose there or press Cancel first.";
let open = null;
export const fileWindowOpen = () => open !== null && open.isConnected !== false;
/** Throws while a window of the page is open, before native code opens another. */
export function takeFileTurn() { if (fileWindowOpen()) throw new Error(FILE_WINDOW_BUSY); }

/** Watches every file button of the page; `busy(words)` tells the owner why nothing opened. */
export function watchFileButtons(page, busy) {
  page.addEventListener("click", event => {
    const input = event.target;
    if (input?.localName !== "input" || input.type !== "file" || input.disabled) return;
    if (fileWindowOpen()) { event.preventDefault(); event.stopPropagation(); busy(FILE_WINDOW_BUSY); return; }
    open = input;
    // Chosen, or closed without choosing. Both end the wait.
    const over = () => { input.removeEventListener("change", over, true); input.removeEventListener("cancel", over, true); if (open === input) open = null; };
    input.addEventListener("change", over, true); input.addEventListener("cancel", over, true);
  }, true);
}
