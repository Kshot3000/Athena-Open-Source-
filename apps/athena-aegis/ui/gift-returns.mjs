/**
 * GIFT-RETURNS-1: "can i return a xmas gift to target without a receipt". Her
 * small model made up a number of days and a card you get cash for. What the big
 * shops do without a receipt is from Consumer Reports, "Guide to returning gifts"
 * (updated for the 2026 holidays), and Target's and Walmart's own help pages, read
 * 2026-12-23. The last day differs by shop and by year, so she names none.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
// [name, words, what they do without a receipt]
const SHOPS = [
  ["Target", /\btarget\b/, "They can look the purchase up with the card it was paid with, or in the Target account of whoever bought it. Without any proof you may get a merchandise return card to spend at Target, not cash, and it isn't promised"],
  ["Walmart", /\bwal ?mart\b/, "They can often find the purchase another way, such as the card it was paid with. Otherwise expect an exchange or store credit. Bring a photo ID"],
  ["Amazon", /\bamazon\b/, "You need the order number. It is on the packing slip or the gift receipt, or ask the giver. The money comes to you as Amazon balance"],
  ["Best Buy", /\bbest ?buy\b/, "Expect an exchange or store credit, if they take it. They may ask for a photo ID"],
  ["Costco", /\bcostco\b/, "Mostly no receipt is needed: they look it up in the account of the member who bought it. Electronics have a limit of 90 days"],
  ["Kohl's", /\bkohl ?s\b/, "They can look it up by credit card, order number or Kohl's Rewards number"],
  ["Home Depot", /\bhome depot\b/, "They can look it up by the debit or credit card. Without any proof they ask for a photo ID"],
  ["Lowe's", /\blowes\b/, "They can look it up by the card, the phone number or the MyLowe's account. Without any proof they ask for a photo ID"],
  ["JCPenney", /\bjc ?penn?e?y'?s?\b/, "Without proof you get store credit for the lowest price of the last 45 days, and they ask for a photo ID"],
  ["Nordstrom", /\bnordstrom\b/, "They don't ask for a receipt for most things"],
  ["GameStop", /\bgame ?stop\b/, "They always want a receipt or an order number, so ask the giver for it"],
];
const GIVES_BACK = /\b(?:return\w*|exchang\w*|take (?:it|this|them) back|bring (?:it|this|them) back|swap (?:it|this|them)|get (?:a )?(?:refund|money back|store credit))\b/;
const NO_PROOF = /\b(?:without|no|lost|dont have|didnt (?:get|include)|threw away|missing|need) (?:the |a |an |my |any |giving )*(?:gift )?(?:receipts?|proof)\b/, GIFT = /\b(?:gifts?|presents?|christmas|xmas|birthday)\b/;
export function giftReturn(text) {
  const said = plain(text); if (said.length > 200 || !GIVES_BACK.test(said) || !NO_PROOF.test(said) && !(GIFT.test(said) && /\b(?:how|can|could|where|what|when|until|do)\b/.test(said))) return null;
  if (/\b(?:write|email|letter|poem|tax return|return (?:trip|flight|address|label|home|to work|the call|the favor)|exchange (?:rate|gifts|presents|student)|gift exchange|secret santa|white elephant|return gifts? (?:for|ideas)|library)\b/.test(said)) return null;
  const shop = SHOPS.find(([, words]) => words.test(said)), noProof = NO_PROOF.test(said), other = !shop && /\b(?:to|at|from) (?!the store\b|a store\b|store\b|the shop\b)(?!someone\b|my\b|a\b|the\b|him\b|her\b)[a-z]+/.test(said.replace(GIFT, ""));
  if (!shop && !noProof && !/\b(?:how|where)\b/.test(said) || other && !noProof) return null;
  const steps = `1. Look for a gift receipt in the box or the card. With it, it is easy.\n2. Take the thing with its tags and box, unused, and a **photo ID**.\n3. ${shop?.[0] === "Amazon" ? "In your own Amazon account look for *Return a gift* and type the order number." : "Go to customer service and ask them to look the purchase up. If you can, ask the giver which card they paid with."}\n4. Ask for the last day. Many shops give more time for Christmas gifts, often into January, but phones and electronics less.`;
  return shop ? `**${shop[0]}** ${noProof ? "without a receipt" : "and gifts"}: ${shop[2][0].toLowerCase()}${shop[2].slice(1)}.\n\n${steps}\n\nIf they say no, an exchange for another size or color often still works.`.replace(/: they /, ": they ")
    : `Often yes${noProof ? ", but expect an exchange or store credit and not cash" : ""}. It is up to the shop.\n\n${steps}\n\nTell me which shop it is, and I'll tell you what is usual there.`;
}
