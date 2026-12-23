// Opens an ability the way a person does: its tab, then its card. On a phone
// the menu comes first.
import { GROUPS } from "../ui/groups.mjs";

export async function openAbility(page, id) {
  const group = GROUPS.find(({ abilities }) => abilities.includes(id));
  const menu = page.locator("#mobile-menu"), card = page.locator(`#${id}`);
  if (await menu.isVisible()) { await menu.click(); await page.waitForTimeout(350); }
  await page.locator(".sidebar").getByRole("button", { name: group.name, exact: true }).click();
  await card.click();
}
