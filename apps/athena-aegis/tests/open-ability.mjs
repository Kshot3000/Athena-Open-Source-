// For the browser proofs: go to something she can do the way a person does it,
// by its tab (behind the menu button on a narrow window) and then its card.
import { GROUPS } from "../ui/groups.mjs";

/** Show one page: "chat", "explore", "settings" or a group from groups.mjs. */
export async function openPage(page, group) {
  if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu");
  await page.click(`.oly-tab[data-group="${group}"]`);
  if (group !== "chat") await page.waitForSelector(".oly-pages", { state: "visible" });
}

/** Press the card with this id, such as "nav-chess". */
export async function openAbility(page, id) {
  await openPage(page, GROUPS.find(({ abilities }) => abilities.includes(id)).id);
  await page.click(`#${id}`);
  // A page's code is read when it is first opened (FAST-START-1). A card that opens no page waits for nothing longer.
  await page.waitForSelector("dialog[open]", { timeout: 1500 }).catch(() => {});
}

/** Leave a view the way a person does: on a phone each press of the one arrow leads a step up, and then to the chat. */
export async function leaveView(page, id) {
  for (let step = 0; step < 6; step++) {
    const back = page.locator(`#${id} .pulse-bar [data-frame=back]`);
    if (await back.isVisible()) { await back.click(); return; }
    await page.click(`#${id} .pulse-bar .view-up`);
  }
  throw new Error(`no way out of ${id}`);
}
