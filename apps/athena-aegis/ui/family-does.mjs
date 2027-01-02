/**
 * FAMILY-REAL-1: does what was said about the family tree. family-real.mjs
 * reads it; this asks for it only when the tree is meant, and moves the page.
 */
import { kinCalled } from "./family-kin.mjs";

const TREE = /\bfamily ?tree\b/i, TOLD = /\b(?:add|put|write|enter|include|note|set|with|has|have|is|are|make|start|create|build|begin)\b/i;
/**
 * @param app {answerLocally, family, view, lately: WeakMap, locale, owner(), urgent(words), keepStep}
 */
export function familyTalking(app) {
  const { family, view, lately } = app;
  return {
    /** @returns {Promise<boolean>|boolean} whether it was answered */
    hear(content, said, chat, options) {
      const last = chat.messages.at(-1), open = lately.get(last) ?? (view.isOpen ? { person: "" } : null);
      // One sentence she did not understand does not end a talk about the family: for three answers more she takes what names somebody in it.
      const before = !open && family.size > 1 ? chat.messages.slice(-6).map(each => lately.get(each)).findLast(Boolean) : null, now = open ?? (before && !TREE.test(content) ? { person: "", recent: [before.person, ...before.recent ?? []].filter(Boolean) } : null), sure = !open && !!before && !!now;
      if (!now && !(TREE.test(content) && TOLD.test(content))) { const word = kinCalled(content); if (!word) return false; app.answerLocally(chat, content, word, "", options); return true; }
      if (app.urgent(content)) return false;
      return import("./family-real.mjs").then(({ familyReal }) => {
        if (chat.messages.at(-1) !== last) return false; const told = familyReal(content, family, now, { locale: app.locale, owner: app.owner(), sure }) ?? (said && said !== content ? familyReal(said, family, now, { locale: app.locale, owner: app.owner(), sure }) : null); if (!told) return false;
        app.answerLocally(chat, content, told.text, "family", options); lately.set(chat.messages.at(-1), told.lately);
        // The page lies over the chat: while she asks something, the talk stays in sight.
        if (told.open && !told.lately.todo?.length || view.isOpen || told.act) view.open({ person: told.person, act: told.act ?? "" }); return true;
      });
    },
  };
}
