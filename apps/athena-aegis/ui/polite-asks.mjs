/**
 * VOUS-ASK-1: French "vous", Spanish "usted", Italian "Lei" and German "Sie" say the verb in another way:
 * "ajoutez", "ponga", "aggiunga", "fügen Sie". The readers of asks know the familiar form, so a polite ask is
 * turned into it before they look. Only the beginning changes; the owner's own words behind it stay letter for letter.
 */
const bare = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const words = text => new Map(text.trim().split(/\s+/).map(pair => pair.split("=")));
const HELLO = /^(?:(?:athena|ok|hey|bonjour|bonsoir|salut|s['’]il vous pla[iî]t|svp|hola|oye|por favor|buenos d[ií]as|buenas tardes|ciao|salve|buongiorno|per favore|hallo|bitte|guten (?:tag|morgen|abend))[,!]? +)+/iu;
const VERBS = {
  fr: words("mettez=mets remettez=remets lisez=lis retenez=retiens souvenez=souviens prevenez=préviens prenez=prends inscrivez=inscris ecrivez=écris faites=fais dites=dis rappelez=rappelle jetez=jette"),
  es: words("ponga=pon anada=añade agregue=agrega apunte=apunta anote=anota cree=crea meta=mete programe=programa muestre=muestra ensene=enseña lea=lee quite=quita borre=borra elimine=elimina saque=saca tache=tacha recuerde=recuerda avise=avisa despierte=despierta diga=di calcule=calcula lance=lanza tire=tira inicie=inicia empiece=empieza active=activa pare=para detenga=detén toque=toca reproduzca=reproduce apague=apaga cancele=cancela guarde=guarda escriba=escribe"),
  it: words("aggiunga=aggiungi metta=metti mostri=mostra tolga=togli rimuova=rimuovi cancelli=cancella elimini=elimina levi=leva legga=leggi ricordi=ricorda annoti=annota segni=segna scriva=scrivi svegli=sveglia avvisi=avvisa dica=dì calcoli=calcola lanci=lancia tiri=tira avvii=avvia faccia=fai fermi=ferma suoni=suona spenga=spegni annulli=annulla imposti=imposta crei=crea"),
  de: words("lesen=lies nehmen=nimm geben=gib werfen=wirf fugen=füge losche=lösche loschen=lösche offnen=öffne erinnern=erinnere streichen=streiche berechnen=berechne rechnen=rechne starten=starte beenden=beende entfernen=entferne"),
};
// "Can you add …": what stands before the verb, the verb itself, and what hangs on it ("mostrarme").
const CAN = {
  fr: /^(?:est-ce que )?(?:pouvez-vous|vous pouvez|pourriez-vous|vous pourriez|peux-tu|tu peux|pourrais-tu|tu pourrais) (?:s['’]il (?:vous|te) pla[iî]t )?(me |m['’])?(\p{L}{2,}(?:er|ir|re))(?= )/iu,
  es: /^(me )?(?:puedes?|podr[ií]as?)(?: usted)?(?: por favor)? (\p{L}{1,}?[aeiíé]r)(me)?(?= )/iu,
  it: /^(mi )?(?:puoi|può|potresti|potrebbe)(?: per favore)? (\p{L}{2,}?[aei]r)(?:e|(mi))(?= )/iu,
  pt: /^(?:voc[eê] )?(?:pode|poderia|podes)(?: por favor)? (me )?(\p{L}{1,}[aeiô]r)(?= )/iu,
  de: /^(?:k[aö]nnen Sie|k[öo]nnten Sie|kannst du|könntest du|würden Sie|würdest du) (mir )?(?:bitte )?(.+) (\p{L}{3,}n)$/iu,
};
// The question itself: "what can you do".
const DO = { fr: [/^(que |comment )pouvez-vous\b/iu, "$1peux-tu", /^(qu['’]est-ce que )vous (?:pouvez|savez) faire\b/iu, "$1tu peux faire", /^(que )savez-vous\b/iu, "$1sais-tu"], es: [/^(qu[eé] )(?:puede|sabe)(?: usted)? hacer\b/iu, "$1puedes hacer"], it: [/^(che )?(cosa )(?:può|sa) fare\b/iu, "$1$2sai fare"], de: [/^(was )können Sie\b/iu, "$1kannst du"] };
const BARE = {
  fr: words("mettre=mets remettre=remets lire=lis retenir=retiens prevenir=préviens prendre=prends inscrire=inscris ecrire=écris faire=fais dire=dis rappeler=rappelle"),
  es: words("poner=pon mostrar=muestra ensenar=enseña meter=mete recordar=recuerda despertar=despierta decir=di hacer=haz detener=detén empezar=empieza dar=da"),
  it: words("dir=dì far=fai"), pt: words("pôr=põe por=põe fazer=faz dizer=diz"),
  de: words("lesen=lies vorlesen=lies nehmen=nimm geben=gib werfen=wirf streichen=streiche loschen=lösche entfernen=entferne berechnen=berechne starten=starte zeigen=zeig spielen=spiel stoppen=stopp erinnern=erinnere stellen=stell wecken=weck"),
};
function canYou(said, code) {
  const hit = CAN[code]?.exec(said); if (!hit) return "";
  const rest = said.slice(hit[0].length), known = word => BARE[code].get(bare(word));
  if (code === "de") { const verb = known(hit[3]); return verb ? `${verb}${hit[1] ? " mir" : ""} ${hit[2]}` : ""; }
  const verb = known(hit[2]) ?? (code === "fr" ? hit[2].replace(/r$/u, "").replace(/i$/u, "is") : code === "it" ? hit[2].replace(/ar$/u, "a").replace(/[ei]r$/u, "i") : hit[2].replace(/r$/u, "").replace(/[ií]$/u, "e"));
  if (code === "fr") return `${verb}${hit[1] ? "-moi" : ""}${rest}`;
  if (code === "pt") return `${hit[1] ?? ""}${verb}${rest}`;
  return `${verb === "dì" && (hit[1] || hit[3]) ? "dim" : verb}${hit[1] || hit[3] ? code === "es" ? "me" : "mi" : ""}${rest}`;
}

/** "Ajoutez du lait à ma liste" as "ajoute du lait à ma liste"; any other text as it is. */
export function familiar(text, code) {
  const verbs = VERBS[code]; if (!CAN[code]) return text;
  const hello = HELLO.exec(text)?.[0] ?? "", said = text.slice(hello.length);
  const can = canYou(said, code); if (can) return hello + can;
  for (let i = 0, rows = DO[code] ?? []; i < rows.length; i += 2) if (rows[i].test(said)) return hello + said.replace(rows[i], rows[i + 1]);
  if (!verbs) return text;
  const known = word => verbs.get(bare(word));
  if (code === "de") {
    if (/^(?:können|könnten|würden) Sie\b/iu.test(said)) return hello + said.replace(/^\p{L}+ Sie/u, "kannst du");
    const hit = /^(\p{L}{3,}n) Sie(?: (sich))?(?=[ ,])/u.exec(said); if (!hit) return text;
    return hello + (known(hit[1]) ?? hit[1].replace(/e?n$/u, "")) + (hit[2] ? " dir" : "") + said.slice(hit[0].length);
  }
  if (code === "fr") {
    const hit = /^(n['’]oubliez pas|(?!assez|chez)\p{L}{3,}ez|faites|dites)(-vous)?(?=$|[ ,:-])/iu.exec(said); if (!hit) return text;
    const verb = known(hit[1]) ?? hit[1].replace(/z(?= pas|$)/u, "");
    return hello + (/^n/iu.test(hit[1]) && / pas$/u.test(hit[1]) ? "n'oublie pas" : verb) + (hit[2] ? "-toi" : "") + said.slice(hit[0].length);
  }
  if (code === "es") {
    const hit = /^(\p{L}{2,}?)(me|melo|mela|lo|la)?(?= |$|:)/iu.exec(said); if (!hit) return text;
    const whole = known(hit[1] + (hit[2] ?? "")), stem = hit[2] && known(hit[1]);
    return whole ? hello + whole + said.slice(hit[0].length) : stem ? hello + stem + hit[2] + said.slice(hit[0].length) : /^d[eé]me(?= )/iu.test(said) ? hello + "dame" + said.slice(4) : text;
  }
  const hit = /^(mi )?(\p{L}{3,})(?= |$|:)/iu.exec(said), verb = hit && known(hit[2]); if (!verb) return text;
  return hello + (hit[1] ? verb === "dì" ? "dimmi" : `${verb}mi` : verb) + said.slice(hit[0].length);
}
