// Sentences made from a pattern, to prove that a cheap first look (CUE-FIRST-1) loses none of them.
/** @returns a function that makes one sentence the pattern might match; look-arounds are left to the caller's own test */
export function sampler(source, random = Math.random) {
  let at = 0;
  const pick = list => list[Math.floor(random() * list.length)];
  const alternatives = () => { const all = [sequence()]; while (source[at] === "|") { at++; all.push(sequence()); } return () => pick(all)(); };
  function sequence() { const parts = []; while (at < source.length && source[at] !== "|" && source[at] !== ")") parts.push(repeated(atom())); return () => parts.map(part => part()).join(""); }
  function repeated(one) {
    let low = 1, high = 1; const counted = /^\{(\d+)(?:(,)(\d*))?\}/.exec(source.slice(at, at + 12));
    if (source[at] === "?") { low = 0; at++; } else if (source[at] === "*") { low = 0; high = 2; at++; } else if (source[at] === "+") { high = 2; at++; }
    else if (counted) { low = Number(counted[1]); high = counted[2] ? Math.min(Number(counted[3] || low + 2), low + 4) : low; at += counted[0].length; } else return one;
    if (source[at] === "?") at++;
    return () => Array.from({ length: low + Math.floor(random() * (high - low + 1)) }, one).join("");
  }
  function escaped() {
    const sign = source[at++]; if (sign === "p" || sign === "P") { const end = source.indexOf("}", at); const kind = source.slice(at + 1, end); at = end + 1; return sign === "P" ? " " : /N/.test(kind) ? "7" : "e"; }
    return { b: "", B: "", d: "4", w: "a", s: " ", S: "a", D: "a", W: " ", n: "\n", u: "", t: " " }[sign] ?? sign;
  }
  function atom() {
    const sign = source[at++];
    if (sign === "(") {
      let silent = false; const open = /^\?(?::|=|!|<=|<!|<\w+>)/.exec(source.slice(at, at + 20));
      if (open) { at += open[0].length; silent = /[=!]$/.test(open[0]); }
      const inner = alternatives(); at++; return silent ? () => "" : inner;
    }
    if (sign === "[") {
      const not = source[at] === "^", signs = []; if (not) at++;
      while (source[at] !== "]") { if (source[at] === "\\") { at++; signs.push(escaped()); } else signs.push(source[at++]); }
      at++; return not ? () => "e" : () => pick(signs.filter(each => each !== "-" || signs.length < 2));
    }
    if (sign === "\\") { if (/[1-9]/.test(source[at])) { at++; return () => ""; } const made = escaped(); return () => made; }
    return sign === "^" || sign === "$" ? () => "" : sign === "." ? () => "e" : () => sign;
  }
  return alternatives();
}
/** Every sentence made from the patterns that really matches must pass the first look. */
export function lostSentences(pairs, rounds = 150) {
  let seed = 7; const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const lost = []; let matched = 0, silent = 0;
  for (const [cue, form] of pairs) { const make = sampler(form.source, random); let any = 0;
    for (let n = 0; n < rounds; n++) { const text = make(); if (!form.test(text)) continue; any++; if (!cue.test(text)) { lost.push(text); break; } }
    matched += any; if (!any) silent++; }
  return { lost, matched, silent };
}
