/**
 * The names of things that stand in a calendar. A sentence that names one of
 * them, a day and an hour is an entry, also without the word calendar:
 * "team meeting today at 3pm", "add gym every monday at 6".
 */
export const MEAL = "(?:breakfast|brunch|lunch|dinner|supper)";
const CARE = "(?:dentist|orthodontist|doctor(?:'?s)?|dr\\.?|pediatrician|therapy|therapist|physical therapy|chiropractor|optometrist|dermatologist|(?:eye|dental|medical|annual) (?:doctor|exam|appointment|checkup)|check-?up|physical|blood work|vet|haircut|hair appointment|nails?|manicure|pedicure|massage|facial|oil change|car inspection)";
export const VISIT = CARE;
export const EVENT = `(?:${CARE}|${MEAL}|coffee|drinks|cocktails|happy hour|appointments?|appt|meetings?|meet-?up|stand-?up|event|booking|reservation|interview|calls?|conference|zoom|webinar|flight|train|ferry|part(?:y|ies)|(?:people|friends|family|guests|company|neighbou?rs) over|bbq|barbecue|cookout|potluck|picnic|wedding|baby shower|graduation|ceremony|baptism|christening|class|lessons?|lecture|seminar|workshop|training|orientation|games?|match|tournament|scrimmage|try-?outs|practice|rehearsal|recital|concert|show|musical|movies?|theat(?:er|re)|gig|performance|choir|church|mass|bible study|book club|pta|gym|workout|yoga|pilates|crossfit|spin class|session|(?:school|class|christmas|nativity) play|date|open house|field trip|play ?date|sleepover|shift|(?:trash|garbage|recycling|laundry|leg|field|picture|game) day|(?:date|movie|game|family|poker|trivia|quiz|bingo|school|parents'?|pizza|taco|girls'?|guys'?) night|photo shoot|inspection|birthday (?:party|dinner|lunch)|(?:birth|b-?)day|anniversary|tour)`;
/** What a day of the owner's is called when nothing is on: these last whole days. */
export const AWAY = "(?:(?:family |summer |winter |spring )?(?:vacation|holiday|break)|(?:business |road |camping |ski |fishing |work )?trip|out of town|out of office|camping|pto|time off|day off|off work|off)";
/** "Gym every monday at 6" stands in the calendar, "a news summary every monday at 6" is a routine. */
export const isEvent = text => new RegExp(`\\b${EVENT}\\b`, "i").test(text);
