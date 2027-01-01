import test from "node:test";
import assert from "node:assert/strict";
import pack from "../ui/lang/fr.mjs";
import { french } from "../ui/language.mjs";
import { familiar } from "../ui/polite-asks.mjs";
import { reminderInTongue } from "../ui/reminder-tongues.mjs";
import { goesOn, inEnglish } from "../ui/say-abroad.mjs";

const now = new Date(2027, 0, 1, 9, 0);
test("VOUS-ASK-1: 'vous', 'usted', 'Lei' and 'Sie' reach the tools like the familiar words do", () => {
  for (const [code, rows] of Object.entries({
    fr: ["ajoute du lait à ma liste de courses|ajoutez du lait à ma liste de courses|pouvez-vous ajouter du lait à ma liste de courses", "montre-moi ma liste de courses|montrez-moi ma liste de courses|pourriez-vous me montrer ma liste de courses|s'il vous plaît, montrez-moi ma liste de courses", "lis-moi mes notes|lisez-moi mes notes", "souviens-toi que ma clé est sous le pot|souvenez-vous que ma clé est sous le pot", "n'oublie pas que ma clé est sous le pot|n'oubliez pas que ma clé est sous le pot", "calcule 15 % de 80|calculez 15 % de 80", "mets de la musique|mettez de la musique", "que peux-tu faire|que pouvez-vous faire|qu'est-ce que vous savez faire", "mets dentiste demain à 10h dans mon agenda|mettez dentiste demain à 10h dans mon agenda"],
    es: ["añade leche a mi lista de la compra|añada leche a mi lista de la compra|ponga leche en mi lista de la compra|puedes añadir leche a mi lista de la compra|¿puede añadir leche a mi lista de la compra?", "muéstrame mi lista de la compra|muéstreme mi lista de la compra|¿me puede mostrar mi lista de la compra?", "qué puedes hacer|¿qué puede hacer?", "lanza una moneda|lance una moneda"],
    it: ["aggiungi latte alla lista della spesa|aggiunga latte alla lista della spesa|può aggiungere latte alla lista della spesa", "mostrami la lista della spesa|mi mostri la lista della spesa|può mostrarmi la lista della spesa", "cosa sai fare|cosa sa fare"],
    de: ["setz Milch auf meine Einkaufsliste|setzen Sie Milch auf meine Einkaufsliste|Können Sie Milch auf meine Einkaufsliste setzen?", "zeig mir meine Einkaufsliste|zeigen Sie mir bitte meine Einkaufsliste|könnten Sie mir bitte meine Einkaufsliste zeigen", "merk dir, dass mein Schlüssel hier liegt|merken Sie sich, dass mein Schlüssel hier liegt", "wirf eine Münze|werfen Sie eine Münze"],
    pt: ["adicione leite à minha lista de compras|você pode adicionar leite à minha lista de compras", "mostre minha lista de compras|você pode me mostrar minha lista de compras"],
  })) for (const row of rows) { const [plain, ...polite] = row.split("|"), want = inEnglish(plain, code); assert.ok(want, plain); for (const said of polite) assert.equal(inEnglish(said, code), want, said); }
  assert.equal(goesOn("enlevez le lait", "fr", "list"), goesOn("enlève le lait", "fr", "list"));
});

test("VOUS-ASK-1: reminders, timers and the alarm too", () => {
  for (const [code, row] of [["fr", "mets un minuteur de 10 minutes|mettez un minuteur de 10 minutes|pouvez-vous mettre un minuteur de 10 minutes"], ["fr", "annule le minuteur|annulez le minuteur"], ["fr", "montre mes rappels|montrez mes rappels"], ["es", "pon un temporizador de 10 minutos|ponga un temporizador de 10 minutos"], ["es", "recuérdame en 10 minutos sacar el pan|puede recordarme en 10 minutos sacar el pan"], ["it", "ricordami tra 10 minuti di togliere il pane|mi ricordi tra 10 minuti di togliere il pane"], ["de", "erinnere mich in 10 Minuten an das Brot|können Sie mich in 10 Minuten an das Brot erinnern"], ["de", "stell einen Timer auf 10 Minuten|können Sie einen Timer auf 10 Minuten stellen"], ["pt", "me lembre em 10 minutos de tirar o pão|você pode me lembrar em 10 minutos de tirar o pão"]]) {
    const [plain, ...polite] = row.split("|"), want = reminderInTongue(plain, now, code); assert.ok(want?.command, plain);
    for (const said of polite) assert.deepEqual(reminderInTongue(said, now, code), want, said);
  }
});

test("VOUS-ASK-1: everything else stays letter for letter", () => {
  for (const [code, said] of [["fr", "assez de lait"], ["fr", "chez Anna ce soir"], ["es", "para mañana"], ["it", "mi piace il caffè"], ["de", "meinen Sie das ernst"], ["en", "can you add milk"]]) assert.match(familiar(said, code), code === "de" ? /das ernst$/ : new RegExp(`^${said}$`), said);
  for (const [code, said] of [["fr", "pouvez-vous parler anglais"], ["es", "puedes hablar inglés"], ["de", "können Sie Englisch sprechen"]]) assert.equal(inEnglish(said, code), "", said);
});

test("VOUS-1: in French she says 'vous'; only the children's pages and the cards they color say 'tu'", () => {
  const CHILDREN = /^Lands in|second If|light|star|block|green one|stair|Repeat|maze|[Ss]tep|corner|way ahead|solved every puzzle|happens\.$|^Press one|trace|draw it/, kept = /tu as bien fait/;
  const tu = Object.entries(pack).filter(([en, fr]) => /(?<!\p{L})(?:tu|ton|tes|toi|tien|tienne)(?!\p{L})|(?<!\p{L})t['’]\p{L}|(?:^|[.!?:] )(?:Choisis|Appuie|Écris|Dis|Essaie|Mets|Prends|Touche|Ajoute)(?= )/iu.test(fr) && !CHILDREN.test(en) && !kept.test(fr) && !/demi-ton/.test(fr));
  assert.deepEqual(tu, []);
});

test("LINE-END-1: no line in French begins with a lone '?'", () => {
  assert.equal(french("Quelle pièce est-ce ? « Oui » : 15 % de rabais !"), "Quelle pièce est-ce\u00a0? «\u00a0Oui\u00a0»\u00a0: 15\u00a0% de rabais\u00a0!");
  assert.equal(french("à 10:30, :smile: et a ;b"), "à 10:30, :smile: et a ;b");
  assert.equal(french(null), null);
});

test("VOUS-1: no sentence asks the reader with a familiar verb", () => {
  // What she does herself ("Trouve les erreurs dans le code") and what a child or the light is told stay.
  const orders = /^(?:Create|Find me|Teach me|Take me|Surprise|Quiz me|Lift|Photograph|Scan|Tighten|Loosen|Relis|Read th|Look them|Click|Make it)\b/, familiarVerb = /(?:^|[.!?] |puis |et )(?:Crée|Trouve|Apprends|Emmène|Surprends|Interroge|Lève|Photographie|Scanne|Tends|Détends|Relis|Clique|Refais|Raccourcis|balance)(?!\p{L})/u;
  assert.deepEqual(Object.entries(pack).filter(([en, fr]) => orders.test(en) && familiarVerb.test(fr)), []);
});
