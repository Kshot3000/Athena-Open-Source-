/** The countries that print on Letter; everybody else has A4. */
export const paperFor = locale => /^en$|-(?:US|CA|MX|CO|CL|VE|PH|PR|GT|CR|DO|SV|NI|PA)$/i.test(String(locale ?? "")) ? "letter" : "a4";
