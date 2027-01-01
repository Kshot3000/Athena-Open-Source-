// SAY-ABROAD-1 browser proof: a list, a sum, the calendar and "undo", asked in five languages on the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/say-abroad-browser.mjs [output folder]
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = process.argv[2] ?? "say-abroad-captures", asked = [], failures = [];
const app = await launch(folder, { answer: body => { asked.push(JSON.stringify(body)); return "<<her model>>"; } });
const TALK = {
  es: [["añade leche y huevos a la lista de la compra", /^He añadido leche y huevos a tu lista de la compra\./], ["y azúcar", /^He añadido azúcar/], ["quita la leche", /^He quitado leche de tu lista/], ["¿cuánto es el 15 % de 80?", /^El 15\s?% de 80 es 12\.$/], ["¿y el 20 %?", /es 16\.$/], ["pon dentista mañana a las 10 en el calendario", /^Está en tu calendario: Dentista, mañana de 10:00 a 11:00\./], ["deshazlo", /^Ya no está en tu calendario: Dentista/]],
  fr: [["ajoute du lait et des œufs à ma liste de courses", /^J’ai ajouté à votre liste de courses\s: lait et œufs\./], ["et du sucre", /: sucre\./], ["enlève le lait", /^J’ai retiré de votre liste/], ["combien font 15 % de 80 ?", /^15\s% de 80 font 12\.$/], ["et 20 % ?", /font 16\.$/], ["ajoute dentiste demain à 10h dans mon agenda", /^C’est dans votre agenda\s: Dentiste, demain de 10\sh à 11\sh\./], ["annule", /^Retiré de votre agenda/]],
  de: [["füge Milch und Eier zur Einkaufsliste hinzu", /^Ich habe Milch und Eier auf deine Einkaufsliste gesetzt\./], ["und Zucker", /^Ich habe Zucker auf/], ["streich die Milch wieder", /^Ich habe Milch von deiner Einkaufsliste gestrichen\./], ["was sind 15 Prozent von 80?", /^15\s% von 80 sind 12\.$/], ["und 20 Prozent?", /sind 16\.$/], ["trag morgen um 10 Uhr Zahnarzt in den Kalender ein", /^Steht in deinem Kalender: Zahnarzt, morgen von 10:00 bis 11:00 Uhr\./], ["rückgängig", /^Nicht mehr in deinem Kalender: Zahnarzt/]],
  it: [["aggiungi latte e uova alla lista della spesa", /^Ho aggiunto latte e uova alla tua lista della spesa\./], ["e lo zucchero", /^Ho aggiunto zucchero/], ["togli il latte", /^Ho tolto latte dalla/], ["quanto fa il 15 per cento di 80?", /^Il 15% di 80 fa 12\.$/], ["e il 20%?", /fa 16\.$/], ["aggiungi dentista domani alle 10 al calendario", /^È nel tuo calendario: Dentista, domani dalle 10:00 alle 11:00\./], ["annulla", /^Tolto dal tuo calendario: Dentista/]],
  pt: [["adicione leite e ovos à lista de compras", /^Adicionei leite e ovos à sua lista de compras\./], ["e açúcar", /^Adicionei açúcar/], ["tira o leite", /^Tirei leite da sua lista/], ["quanto é 15% de 80?", /^15% de 80 é 12\.$/], ["e 20%?", /é 16\.$/], ["coloca dentista amanhã às 10 no calendário", /^Está no seu calendário: Dentista, amanhã das 10:00 às 11:00\./], ["desfaz", /^Tirado do seu calendário: Dentista/]],
};
const OPENS = { es: [["¿Puedes abrir el calendario, por favor?", "calendar"], ["Abre la configuración", "settings"]], fr: [["Je voudrais jouer aux échecs", "chess"], ["Va dans les réglages", "settings"]],
  de: [["Kannst du mir bitte den Kalender zeigen?", "calendar"], ["Mach mal die Einstellungen auf", "settings"]], it: [["Giochiamo a scacchi", "chess"], ["Vai alle impostazioni", "settings"]], pt: [["Me mostra meu calendário", "calendar"], ["Abra as configurações", "settings"]] };
for (const [n, [code, talk]] of Object.entries(TALK).entries()) {
  const { page, context, errors } = await app.open({ ...(n % 2 ? PHONE : DESKTOP), reducedMotion: "reduce" }, { storage: { "athena.language.v1": code, "athena.sounds.v1": "off" } }); await page.waitForTimeout(1500);
  for (const [said, reply] of talk) {
    await page.fill("#prompt", said); await page.press("#prompt", "Enter");
    const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText.trim() ?? "");
    let got = ""; for (let i = 0; i < 40 && !reply.test(got); i++) { await page.waitForTimeout(100); got = await last(); }
    if (!reply.test(got)) failures.push(`${code}: ${said}\n  → ${got}`);
  }
  // OPEN-ABROAD-1: a page and Settings, asked for the way people ask.
  for (const [said, open] of OPENS[code]) {
    await page.fill("#prompt", said); await page.press("#prompt", "Enter");
    const there = await page.waitForFunction(open => open === "settings" ? document.querySelector("#olympus").dataset.group === "settings" : document.getElementById(open)?.open, open, { timeout: 5000 }).then(() => true, () => false);
    if (!there) failures.push(`${code}: ${said} did not open ${open}`);
    await page.evaluate(() => document.querySelector("dialog[open]")?.close());
  }
  await page.screenshot({ path: `${folder}/${code}.png` }); if (errors.length) failures.push(...errors); await context.close();
}
await app.close();
if (asked.length) failures.push(`her model was asked ${asked.length} times`);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("five languages, 35 sentences and ten pages: each done by its tool and answered in that language");
