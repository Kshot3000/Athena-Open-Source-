// LINK-OPEN-1: a page she names opens in the owner's own browser, after one
// look at the whole address. An answer can come from a stranger's text, so a
// link never opens by itself and never without saying where it leads.

const LONGEST = 2000;
// The second half of a double click, or a held Enter key, must not answer a
// question nobody has read yet.
const READ_FIRST = 500;

/** The address, tidied, or null when it is not a plain web page. */
export function pageAddress(raw) {
  let url;
  try { url = new URL(String(raw).trim()); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password || url.href.length > LONGEST) return null;
  return url;
}

export function createPageOpener({ dialog, open, copy, canOpen, now = () => performance.now() }) {
  const part = name => dialog.querySelector(`[data-page=${name}]`);
  let address = "", shown = 0;
  const say = words => { part("status").textContent = words; };
  part("cancel").addEventListener("click", () => dialog.close());
  part("copy").addEventListener("click", () => copy(address, part("copy")));
  part("open").addEventListener("click", async () => {
    if (now() - shown < READ_FIRST) return;
    part("open").disabled = true;
    try { await open(address); dialog.close(); }
    catch (error) { say(String(error?.message ?? error)); }
    part("open").disabled = false;
  });
  return raw => {
    const url = pageAddress(raw);
    if (!url) return false;
    address = url.href;
    part("site").textContent = url.hostname.replace(/^www\./, "");
    part("address").textContent = address;
    part("open").hidden = !canOpen();
    say(canOpen() ? "" : "On this device, copy the address and paste it into your browser.");
    shown = now();
    if (!dialog.open) dialog.showModal();
    return true;
  };
}
