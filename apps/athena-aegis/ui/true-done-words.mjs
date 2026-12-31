/**
 * TRUE-DONE-2: the same guard as ui/true-done.mjs in the other five languages
 * she writes: Spanish, French, German, Italian and Brazilian Portuguese.
 *
 * Commands such as "remind me to" are read in English only, so "recuérdame
 * mañana a las 9 llamar al banco" reaches her model, which can set nothing.
 * Asked 60 such things, the bundled 4B answered "Ich habe die Erinnerung
 * gespeichert.", "He guardado ese detalle", "J'ai mémorisé votre dépense de
 * 12 euros". Each language has the sentences that say a thing is done, and
 * the ones that only offer, refuse or explain. "The milk is on your list" may
 * be a true reading of that list, so such a sentence needs a "now" to count.
 *
 * In a pattern `<` and `>` stand for the start and the end of a word. `\b`
 * does not know é, ñ or ü as letters, so "recordaré" would have no end.
 */
const pattern = source => new RegExp(source.replaceAll("<", "(?<![\\p{L}\\p{N}])").replaceAll(">", "(?![\\p{L}\\p{N}])"), "iu");
// Up to n words, and whatever is left of the sentence up to n characters.
const words = n => `(?:[\\p{L}\\p{N}'’:.-]+ ){0,${n}}?`, some = n => `[^.!?\\n]{0,${n}}?`;
const claims = all => all.map(([kind, source]) => [kind, pattern(source)]);
const OPENING = "(?:ok|okay|listo|hecho|vale|claro|perfecto|entendido|de acuerdo|c'est fait|d'accord|parfait|entendu|bien sûr|très bien|erledigt|fertig|alles klar|in ordnung|verstanden|klar|gut|fatto|certo|perfetto|va bene|pronto|feito|perfeito|combinado|tudo bem)";
const first = `^(?:${OPENING}[,.!: ]*)?`;

const ES = () => {
  const thing = "(?:recordatorios?|temporizador(?:es)?|alarmas?|despertador|cron[oó]metro|cuenta atrás)";
  const done = "(?:configurad|programad|establecid|puest|cread|añadid|agregad|guardad|cancelad|anulad|eliminad|borrad|quitad|movid|cambiad|actualizad|reprogramad|pospuest|aplazad|iniciad|activad|fijad|ajustad|anotad|apuntad|registrad)[oa]s?";
  const did = "(?:configuré|programé|establecí|puse|creé|añadí|agregué|guardé|cancelé|anulé|eliminé|borré|quité|moví|cambié|actualicé|reprogramé|pospuse|aplacé|inicié|activé|fijé|ajusté|anoté|apunté|registré)";
  const i = verbs => `<(?:(?:he|hemos)(?: ya)? (?:${verbs.perfect})|(?:${verbs.past}))>`;
  const any = { perfect: done.replace("[oa]s?", "o"), past: did };
  const put = { perfect: "(?:añadido|agregado|puesto|apuntado|anotado|guardado|incluido|quitado|eliminado|borrado|tachado|actualizado|programado|movido|cancelado)", past: "(?:añadí|agregué|puse|apunté|anoté|guardé|incluí|quité|eliminé|borré|taché|actualicé|programé|moví|cancelé)" };
  const kept = { perfect: "(?:anotado|apuntado|registrado|guardado|añadido|agregado|memorizado|almacenado)", past: "(?:anoté|apunté|registré|guardé|añadí|agregué|memoricé|almacené)" };
  const fact = "(?:información|detalle|dato|nota|hecho|preferencia)";
  return {
    claims: claims([
      ["reminder", `<(?:te|le|os) (?:lo )?(?:recordaré|avisaré|despertaré|notificaré)>(?! (?:que|de (?:los|las|lo|cómo|qué)|por qué|cómo)>)`],
      ["reminder", `<voy a (?:recordarte|recordárte|avisarte|despertarte|recordarle|avisarle|despertarle)`],
      ["reminder", `${i(any)} ${words(6)}${thing}>`],
      ["reminder", `<(?:tu|el|la|su|ese|este|esa|esta) ${words(5)}${thing} ${words(4)}(?:está|están|ha sido|han sido|queda|quedó|fue)(?: ya| ahora)? ${done}>`],
      ["reminder", `${first}(?:recordatorio|temporizador|alarma) (?:ha sido |está |queda )?${done}>`],
      ["list", `${i(put)} ${some(160)}<(?:(?:tu|su) lista|lista de (?:la )?compras?)>`],
      ["list", `<(?:está|están|ha sido|han sido|quedan?|fue|fueron)(?: ya| ahora)? (?:añadid|agregad|apuntad|anotad|incluid)[oa]s? (?:a|en) (?:tu|su|la) lista>|<(?:(?:ya|ahora) (?:está|están)|(?:está|están) (?:ya|ahora)) en (?:tu|su) lista>`],
      ["calendar", `${i(put)} ${some(160)}<(?:tu|su) (?:calendario|agenda)>`],
      ["calendar", `<(?:está|ha sido|queda|fue)(?: ya| ahora)? (?:añadid|agregad|apuntad|anotad|programad|guardad)[oa] (?:a|en) (?:tu|su) (?:calendario|agenda)>|<(?:(?:ya|ahora) está|está (?:ya|ahora)) en (?:tu|su) (?:calendario|agenda)>`],
      ["track", `${i(kept)} ${some(80)}<(?:gastos?|peso|compra|presupuesto|agua|presión|tensión|glucosa|azúcar|diario|entrenamiento|sueño)>`],
      ["mail", `<(?:he (?:enviado|mandado|reenviado)|envié|mandé|reenvié) (?:(?:el|la|un|una|tu|su|ese|este|esa|esta) )?(?:correo|e-?mail|mensaje|carta|respuesta|sms)>|<(?:tu|el|su) (?:correo|e-?mail|mensaje) (?:ha sido|fue|está) enviado>`],
      ["note", `<(?:lo|la) he (?:guardado|anotado|apuntado|memorizado|registrado)>|${i(kept)} (?:es[eoa]|est[eoa]|la|el|tu|su|dich[oa]) ${fact}>|${i(kept)} (?:eso|esto)>|<estoy (?:guardando|anotando|registrando|memorizando) (?:es[eoa]|est[eoa]|la|el|tu|su) ${fact}>|^(?:anotado|apuntado|guardado|registrado|memorizado)[.!]*$`],
    ]),
    not: pattern(`\\?\\s*$|<(?:si|a menos que|quieres que|quiere que|te gustaría|le gustaría|deseas|debo|puedo|podría|no (?:puedo|he|ha|hemos|está|están|tengo|se ha|fue|pude|hay)|ningún|ninguna?|aún no|todavía no|cuando me (?:digas|diga|indiques)|una vez que|por ejemplo|di|dime|diga|escribe|escriba|debes|puedes|necesitas|necesitarías|para (?:que|configurar|establecer|programar|crear|añadir|agregar|guardar))>`),
  };
};

const FR = () => {
  const thing = "(?:rappels?|minuteurs?|minuteries?|alarmes?|réveils?|chronom[eè]tres?|comptes? à rebours)";
  const done = "(?:réglé|mis|programmé|défini|créé|ajouté|configuré|enregistré|annulé|supprimé|effacé|retiré|enlevé|déplacé|modifié|changé|reporté|lancé|démarré|activé|noté|planifié|mis à jour|sauvegardé|arrêté)";
  const i = verbs => `<(?:j'ai|nous avons|je viens d[e'] ?|je l'ai|je les ai)(?: bien| déjà| aussi| donc)? ?(?:${verbs})(?:e|s|es|r)?>`;
  const put = "(?:ajouté|mis|noté|inscrit|retiré|enlevé|supprimé|rayé|barré|mis à jour|enregistré|planifié|programmé|déplacé|annulé)";
  const kept = "(?:noté|enregistré|mémorisé|consigné|ajouté|sauvegardé|retenu|gardé)";
  const fact = "(?:information|détail|donnée|note|fait|préférence)";
  return {
    claims: claims([
      ["reminder", `<je (?:ne )?(?:vous|te) (?:le )?(?:rappellerai|préviendrai|réveillerai|avertirai|notifierai)>(?! (?:que|pourquoi|comment)>)`],
      ["reminder", `<je vais (?:vous|te) (?:le )?(?:rappeler|prévenir|réveiller|avertir)>(?! (?:que|pourquoi|comment)>)`],
      ["reminder", `${i(done)} ${words(6)}${thing}>`],
      ["reminder", `<(?:votre|ton|ta|le|la|ce|cette|l')\\s?${words(5)}${thing} ${words(4)}(?:est|a été|a bien été|sont|ont été)(?: bien| maintenant| désormais| déjà)? ${done}(?:e|s|es)?>`],
      ["reminder", `${first}(?:rappel|minuteur|minuterie|alarme|réveil) (?:est |a été )?${done}e?>`],
      ["list", `${i(put)} ${some(160)}<(?:(?:votre|ta) liste|liste de courses)>`],
      ["list", `<(?:est|sont|a été|ont été)(?: bien| maintenant| désormais)? (?:ajouté|inscrit|noté)e?s? (?:à|sur|dans) (?:votre|ta|la) liste>|<(?:est|sont) (?:maintenant|désormais|déjà) (?:sur|dans) (?:votre|ta) liste>`],
      ["calendar", `${i(put)} ${some(160)}<(?:votre|ton) (?:calendrier|agenda)>`],
      ["calendar", `<(?:est|a été)(?: bien| maintenant| désormais)? (?:ajouté|inscrit|noté|enregistré|planifié)e? (?:à|sur|dans) (?:votre|ton) (?:calendrier|agenda)>|<est (?:maintenant|désormais|déjà) dans (?:votre|ton) (?:calendrier|agenda)>`],
      ["track", `${i(kept)} ${some(80)}<(?:dépenses?|poids|achats?|budget|eau|tension|glycémie|journal|séance|entraînement|sommeil)>`],
      ["mail", `<j'ai(?: bien| déjà)? (?:envoyé|transmis|transféré) (?:l'|le |la |un |une |votre |ton |ta |ce |cet |cette )?(?:e-?mail|mail|courriel|message|courrier|lettre|réponse|sms|texto)>|<(?:votre|ton|le|l') ?(?:e-?mail|mail|courriel|message) (?:est|a(?: bien)? été) (?:envoyé|parti|transmis)>`],
      ["note", `<je l'ai(?: bien)? ${kept}e?>|${i(kept)} (?:cela|ça|ceci)>|${i(kept)} (?:cette|ce|l'|la |le |votre |ton |ta ) ?${fact}>|<c'est(?: bien)? (?:enregistré|mémorisé|sauvegardé)>|^(?:noté|enregistré|mémorisé|sauvegardé)[.!]*$`],
    ]),
    not: pattern(`\\?\\s*$|<(?:si|à moins que|voulez-vous|veux-tu|souhaitez-vous|souhaites-tu|aimeriez-vous|dois-je|puis-je|je peux|je pourrais|n'ai (?:pas|aucun|rien)|aucune?|n'a pas|n'avons pas|n'est pas|ne sont pas|ne peux|ne puis|pas encore|dès que vous|une fois que vous|lorsque vous|quand (?:vous|tu) (?:me )?(?:dites|dis|direz)|par exemple|dites|dis|écrivez|écris|vous pouvez|tu peux|vous devez|tu dois|pour (?:que|régler|créer|définir|programmer|ajouter|enregistrer))>`),
  };
};

const DE = () => {
  const thing = "(?:Erinnerung(?:en)?|Timer|Wecker|Alarm|Weckruf|Stoppuhr|Countdown)";
  const done = "(?:gesetzt|gestellt|eingestellt|eingerichtet|erstellt|angelegt|gespeichert|hinzugefügt|gelöscht|entfernt|storniert|abgebrochen|verschoben|geändert|aktualisiert|gestartet|gestoppt|aktiviert|notiert|eingetragen|vermerkt|festgelegt|angepasst)";
  const i = "<(?:ich habe|habe ich|ich hab|wir haben)>", your = "(?:deine[rnm]?|ihre[rnm]?|eure[rnm]?)";
  const put = "(?:gesetzt|hinzugefügt|geschrieben|eingetragen|notiert|ergänzt|gestrichen|entfernt|gelöscht|aktualisiert|gespeichert|aufgenommen|gepackt|verschoben|angelegt)";
  const kept = "(?:notiert|gespeichert|vermerkt|eingetragen|aufgeschrieben|erfasst|festgehalten|protokolliert|hinzugefügt|gemerkt)";
  return {
    claims: claims([
      ["reminder", `<ich (?:erinnere|wecke|benachrichtige) (?:dich|sie|euch)>(?! daran,? dass>)`],
      ["reminder", `<ich werde (?:dich|sie|euch) ${some(80)}<(?:erinnern|wecken|benachrichtigen)>`],
      ["reminder", `${i} ${some(90)}<${thing}>${some(60)}<${done}>`],
      ["reminder", `<(?:der|die|den|dein|deine|ihr|ihre|diese[rn]?) ${words(4)}${thing}>${some(40)}<(?:ist|wurde|wurden|sind)>${some(40)}<${done}>|<(?:der|dein|ihr) (?:timer|wecker|countdown) läuft>`],
      ["reminder", `${first}${thing} (?:ist |wurde )?${some(40)}<${done}>`],
      ["list", `${i} ${some(160)}<(?:${your} [\\p{L}-]*liste|(?:die|der) einkaufsliste)>${some(40)}<${put}>`],
      ["list", `<(?:wurde|wurden)> ${some(40)}<(?:auf|zu|von) ${your} [\\p{L}-]*liste>|<(?:steht|stehen|ist|sind) (?:jetzt|nun|bereits|ab sofort) ${some(30)}<auf ${your} [\\p{L}-]*liste>`],
      ["calendar", `${i} ${some(160)}<${your} (?:kalender|terminkalender)>${some(40)}<${put}>`],
      ["calendar", `<wurde> ${some(60)}<(?:in|zu) ${your} (?:kalender|terminkalender)>|<(?:steht|ist) (?:jetzt|nun|bereits|ab sofort) ${some(30)}<in ${your} (?:kalender|terminkalender)>`],
      ["track", `${i} ${some(80)}<(?:Ausgaben?|Gewicht|Einkauf|Budget|Wasser|Blutdruck|Blutzucker|Tagebuch|Training|Schlaf)[\\p{L}]*>${some(60)}<${kept}>`],
      ["mail", `${i} ${some(80)}<(?:E-?Mail|Mail|Nachricht|Antwort|SMS)>${some(60)}<(?:gesendet|geschickt|abgeschickt|verschickt|versendet|weitergeleitet)>|<(?:die|deine|ihre) (?:E-?Mail|Mail|Nachricht) (?:ist|wurde) ${some(30)}<(?:gesendet|verschickt|abgeschickt|versendet|raus)>`],
      ["note", `${i} (?:mir )?(?:das|dies|es|diese information|die information|dieses detail)(?: für (?:dich|sie))? ${kept}>|<(?:das|es) ist (?:jetzt |nun )?(?:gespeichert|notiert|vermerkt)>|^(?:notiert|gespeichert|gemerkt|vermerkt)[.!]*$`],
    ]),
    not: pattern(`\\?\\s*$|<(?:wenn|falls|sobald (?:du|sie)|ob|möchtest du|möchten sie|soll ich|darf ich|kann|könnte|konnte|noch nicht|nichts|nicht ${some(20)}${done}|keine?[rnms]?|zum beispiel|z\\. ?b\\.|sag|sage|sagen sie|schreib|schreiben sie|tippe|um [^.!?\\n]{0,60} zu)>`),
  };
};

const IT = () => {
  const thing = "(?:promemoria|timer|sveglia|sveglie|allarme|cronometro|conto alla rovescia)";
  const done = "(?:impostat|creat|aggiunt|configurat|programmat|salvat|annullat|cancellat|eliminat|rimoss|tolt|spostat|modificat|cambiat|aggiornat|avviat|attivat|fissat|mess|inserit|segnat|annotat|registrat|rimandat|posticipat|fermat)[oaie]";
  const i = verbs => `<(?:ho|abbiamo)(?: appena| già| anche)? (?:${verbs})>`;
  const any = done.replace("[oaie]", "o");
  const put = "(?:aggiunto|messo|inserito|segnato|annotato|tolto|rimosso|eliminato|cancellato|aggiornato|salvato|spuntato|depennato|spostato|programmato|fissato)";
  const kept = "(?:annotato|segnato|registrato|salvato|memorizzato|aggiunto)";
  const fact = "(?:informazione|dettaglio|dato|nota|fatto|preferenza)";
  return {
    claims: claims([
      ["reminder", `<(?:ti|vi|le|la|te lo|ve lo|glielo) (?:ricorderò|avviserò|sveglierò|avvertirò)>(?! (?:che|di come|perché|come)>)`],
      ["reminder", `${i(any)} ${words(6)}${thing}>`],
      ["reminder", `<(?:il|la|lo|tuo|tua|suo|sua|questo|questa|quel|quella) ${words(5)}${thing} ${words(4)}(?:è|è stato|è stata|sono stati|sono state|risulta)(?: ora| già)? ${done}>`],
      ["reminder", `${first}(?:promemoria|timer|sveglia|allarme) (?:è stat[oa] )?${done}>`],
      ["list", `${i(put)} ${some(160)}<(?:(?:tua|sua) lista|lista della spesa)>`],
      ["list", `<(?:è|sono|è stat[oa]|sono stat[ie])(?: ora| già)? (?:aggiunt|inserit|segnat)[oaie] (?:alla|nella|sulla) (?:tua|sua) lista>|<(?:è|sono) (?:ora|già|adesso) (?:nella|sulla) (?:tua|sua) lista>`],
      ["calendar", `${i(put)} ${some(160)}<(?:(?:tuo|suo) calendario|(?:tua|sua) agenda)>`],
      ["calendar", `<(?:è|è stat[oa])(?: ora| già)? (?:aggiunt|inserit|segnat|salvat)[oa] (?:al|nel|sul|nella|alla) (?:tuo|suo|tua|sua) (?:calendario|agenda)>|<è (?:ora|già|adesso) (?:nel|sul) (?:tuo|suo) calendario>`],
      ["track", `${i(kept)} ${some(80)}<(?:spes[ae]|peso|acquisto|budget|acqua|pressione|glicemia|diario|allenamento|sonno)>`],
      ["mail", `<ho(?: appena| già)? (?:inviato|mandato|spedito|inoltrato) (?:l'|la |il |un'|una |un |tua |tuo |questa |questo )*(?:e-?mail|mail|messaggio|lettera|risposta|sms)>|<(?:la|l'|il) ?(?:tua |tuo )?(?:e-?mail|mail|messaggio) è stat[oa] (?:inviat|mandat|spedit)[oa]>`],
      ["note", `<l'ho(?: appena| già)? (?:salvat|memorizzat|annotat|registrat|segnat)[oa]>|${i(kept)} (?:quest[oa]|quell[oa]|l'|la |il |tale ) ?${fact}>|${i(kept)} (?:questo|ciò)>|^(?:annotato|salvato|memorizzato|registrato|segnato)[.!]*$`],
    ]),
    not: pattern(`\\?\\s*$|<(?:se|a meno che|vuoi che|vuole che|desideri|ti piacerebbe|devo|posso|potrei|non (?:posso|ho|è|sono|ha|abbiamo|riesco)|ho non|non ancora|ancora non|nessun[oa]?|quando mi (?:dici|dirai)|una volta che|per esempio|ad esempio|di'|dimmi|scrivi|puoi|devi|per (?:impostare|creare|aggiungere|salvare))>`),
  };
};

const PT = () => {
  const thing = "(?:lembretes?|timer|temporizador|cronômetro|alarmes?|despertador|contagem regressiva)";
  const done = "(?:configurad|definid|criad|programad|agendad|salv|cancelad|excluíd|apagad|removid|movid|alterad|mudad|atualizad|reagendad|adiad|iniciad|ativad|ajustad|anotad|registrad|colocad|adicionad|parad)[oa]s?";
  const did = "(?:configurei|defini|criei|adicionei|coloquei|programei|agendei|salvei|cancelei|excluí|apaguei|removi|tirei|movi|mudei|alterei|atualizei|reagendei|adiei|iniciei|ativei|ajustei|anotei|registrei|guardei|marquei|inseri|incluí|parei)";
  const i = verbs => `<(?:(?:eu )?(?:já )?${verbs})>`;
  const put = "(?:adicionei|coloquei|anotei|inseri|incluí|tirei|removi|apaguei|excluí|risquei|atualizei|salvei|marquei|agendei|movi|cancelei)";
  const kept = "(?:anotei|registrei|salvei|guardei|adicionei|memorizei)";
  const fact = "(?:informação|detalhe|dado|nota|fato|preferência)";
  return {
    claims: claims([
      ["reminder", `<(?:vou|irei) (?:te |lhe )?(?:lembrar|avisar|acordar|notificar)(?:-lo|-la| você)?>(?! (?:que|de que|por que|como)>)`],
      ["reminder", `<(?:te |lhe )?(?:lembrarei|avisarei|acordarei)>(?! (?:que|de que|por que|como)>)`],
      ["reminder", `${i(did)} ${words(6)}${thing}>`],
      ["reminder", `<(?:o|a|seu|sua|teu|tua|esse|este|essa|esta) ${words(5)}${thing} ${words(4)}(?:foi|está|estão|foram|ficou)(?: agora| já)? ${done}>`],
      ["reminder", `${first}(?:lembrete|timer|temporizador|alarme) (?:foi |está )?${done}>`],
      ["list", `${i(put)} ${some(160)}<(?:(?:sua|tua) lista|lista de compras)>`],
      ["list", `<(?:foi|foram|está|estão)(?: agora| já)? (?:adicionad|incluíd|anotad|colocad)[oa]s? (?:à|a|na|em) (?:sua|tua) lista>|<(?:(?:já|agora) (?:está|estão)|(?:está|estão) (?:já|agora)) na (?:sua|tua) lista>`],
      ["calendar", `${i(put)} ${some(160)}<(?:(?:seu|teu) calendário|(?:sua|tua) agenda)>`],
      ["calendar", `<(?:foi|está)(?: agora| já)? (?:adicionad|incluíd|anotad|colocad|agendad|salv)[oa] (?:ao|no|na|à) (?:seu|teu|sua|tua) (?:calendário|agenda)>|<(?:(?:já|agora) está|está (?:já|agora)) no (?:seu|teu) calendário>`],
      ["track", `${i(kept)} ${some(80)}<(?:gastos?|despesas?|peso|compra|orçamento|água|pressão|glicemia|glicose|diário|treino|sono)>`],
      ["mail", `<(?:enviei|mandei|encaminhei) (?:(?:o|a|um|uma|seu|sua|esse|essa) )*(?:e-?mail|mensagem|carta|resposta|sms)>|<(?:o|a|seu|sua) (?:e-?mail|mensagem) foi enviad[oa]>`],
      ["note", `${i(kept)} (?:isso|isto)>|${i(kept)} (?:ess[ea]|est[ea]|a|o|sua|seu) ${fact}>|<(?:isso|isto) (?:foi|está) (?:salvo|anotado|registrado|guardado)>|^(?:anotado|salvo|guardado|registrado|lembrado|memorizado)[.!]*$`],
    ]),
    not: pattern(`\\?\\s*$|<(?:se|a menos que|quer que|gostaria|deseja|devo|posso|poderia|não (?:posso|consigo|tenho|foi|está)|não (?:te |lhe |me )?[\\p{L}]+(?:ei|i|í)|ainda não|nenhuma?|quando você|assim que você|depois que você|por exemplo|diga|digite|escreva|você pode|você precisa|para (?:definir|criar|configurar|adicionar|salvar))>`),
  };
};

/** Each language's claims with their kind, and what is no claim in it. */
const made = {}, MAKE = { es: ES, fr: FR, de: DE, it: IT, pt: PT };
// Each is made when an answer is first checked, not at every start.
export const TONGUES = Object.freeze(Object.defineProperties({}, Object.fromEntries(Object.keys(MAKE).map(code => [code, { enumerable: true, get: () => made[code] ??= MAKE[code]() }]))));
