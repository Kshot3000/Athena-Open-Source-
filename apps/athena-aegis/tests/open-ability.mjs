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
}
