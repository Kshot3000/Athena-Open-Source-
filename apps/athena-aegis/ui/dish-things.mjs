// DISH-3D-1: the finished dish as a picture (release/abilities/dishes.py), by
// the name of a recipe, in the six languages of the app. Pure, no DOM. The
// first line that fits wins, so what a dish IS stands before what is in it:
// chicken soup is a soup, a fish taco is a taco. What no line knows has
// no picture of its own, so a picture never shows something else.
const DISHES = [
  ["", "(?:soup|stew|pizza|pie|burger|hamburger|taco|lasagna|lasagne|pasta|cake|noodle|salad|steak|waffle|sandwich|muffin|rice) (?:seasoning|sauce|dough|crust|spice|base|stock|dressing|frosting|icing|mix|bowls?)|(?:pizza|nudel|kuchen)teig|salatsauce|salatdressing|pate a (?:pizza|tarte|crepes)|masa (?:de|para) pizza|impasto per pizza|massa de pizza|ice cream cake|rice cakes?|fish cakes?|crab cakes?|potato cakes?"],
  ["soup", "soups?|\\w*suppen?|soupes?|sopas?|zupp[ae]|minestr\\w*|bisque|broth|bouillon|veloute|gazpacho|ramen|pho|chowder|borscht|caldo verde|crema de \\w+"],
  ["chili", "chili(?: con carne| sin carne)?|chilli(?: con carne)?|feijoada|black beans?|baked beans?"],
  ["curry", "curr(?:y|ies)|\\w*curry|caril|tikka masala|korma|vindaloo|butter chicken|dal|daal|dhal"],
  ["stew", "stews?|eintopf|\\w*eintopf|gulasch|goulash|ragout|boeuf bourguignon|beef bourguignon|ratatouille|guisos?|estofados?|cocido|spezzatino|ensopados?|pot roast|tagine|cassoulet|casseroles?|gumbo|jambalaya"],
  ["stirfry", "stir[- ]?fr(?:y|ies|ied)(?: \\w+)?|wok\\w*|pfannengericht|\\w+pfanne|salteados?|chop suey|fried rice|gebratener reis|riz (?:saute|cantonais)|arroz (?:frito|chaufa)|riso (?:fritto|alla cantonese)|fajitas?|paella"],
  ["waffles", "waffles?|waffeln?|gaufres?|gofres?|waffel"],
  ["pancakes", "pancakes?|flapjacks?|pfannkuchen|eierkuchen|crepes?|tortitas|panquecas?|hotcakes?|blinis?|frittelle"],
  ["mac", "mac(?:aroni)?(?: and| &| n| with|-and-)? cheese|kasespatzle|cheese (?:pasta|macaroni)|macarrones con queso|macarrao com queijo|gnocchi"],
  ["lasagna", "lasagn[ae]s?|lasanas?|lasanha|moussaka|cannelloni|\\w*auflauf|gratin\\w*|parmigiana|shepherd'?s pie|cottage pie|pastitsio"],
  ["pasta", "pasta\\w*|spaghetti\\w*|nudeln|\\w+nudeln|pates|fideos|macarrones|macarrao|massa|tagliatelle|fettucc?ine|linguin[ei]|penne|rigatoni|bolognese|carbonara|noodles?|bucatini|orzo"],
  ["pizza", "pizzas?|flammkuchen|focaccia|calzones?|flatbread"],
  ["tacos", "tacos?|burritos?|quesadillas?|enchiladas?|nachos|wraps?|fajita wraps?|tostadas de \\w+"],
  ["burger", "\\w*burgers?|hamburgu?es(?:a|as)|sliders?"],
  ["sandwich", "sandwich(?:es|s)?|toast(?:ie|ies|s)?|blts?|paninis?|panino|tramezzin[io]|bocadillos?|sanduiches?|croque[- ]monsieur|clubs?|belegte brote|subs?|hot ?dogs?|grilled cheese"],
  ["sushi", "sushi|maki|nigiri|onigiri|california rolls?|poke"],
  ["salad", "salads?|\\w*salat|salades?|ensaladas?|insalat[ae]|saladas?|coleslaw|tabbouleh|tabule|caprese|slaw"],
  ["cookies", "(?:\\w+ ){0,3}cookies?|biscuits?|kekse?|platzchen|galletas?|biscotti|bolachas?|biscoitos?|brownies?|sables?|macarons?|shortbread"],
  ["muffins", "muffins?|cupcakes?|magdalenas?|scones?|madeleines?|donuts?|doughnuts?"],
  ["pie", "pies?|tarts?|tartes?|tartas? de manzana|crostat[ae]|tortas? (?:salgadas?|de maca)|quiches?|cobblers?|crumbles?|strudel|apfelstrudel|streusel"],
  ["bread", "(?:\\w+ )?breads?|loa(?:f|ves)|\\w*brote?|brotchen|pains?|pan(?: de \\w+)?|pane|pao|paes|baguettes?|ciabatta|sourdough|rolls?|buns?|bagels?|naan|brioche|zopf|challah|pretzels?|brezeln?|cornbread"],
  ["cake", "\\w*cakes?|\\w*kuchen|\\w*torten?|gateaux?|tartas?|pastel(?:es)?|bizcochos?|tort[ae]|bolos?|tiramisu|brownie cake|gingerbread|pudding"],
  ["eggs", "omelet(?:te|tes|s)?|scrambled eggs?|fried eggs?|eggs?(?: benedict| and bacon)?|bacon and eggs|ruhreie?r?|spiegeleier|eier\\w*|oeufs?(?: brouilles)?|huevos?(?: revueltos| rancheros)?|tortilla espanola|uova|frittatas?|ovos?(?: mexidos)?|omeletes?|shakshuka"],
  ["porridge", "porridge|oatmeal|oats|haferbrei|haferflocken|musli|muesli|granola|gachas|avena|mingau|flocons d'avoine|grits|acai(?: bowl)?"],
  ["drink", "smoothies?|milkshakes?|shakes?|lemonades?|limonade|limonada|limonata|batidos?|frullat[io]|vitaminas?|juice|cocktails?|iced tea|hot chocolate|frappes?"],
  ["fish", "salmon|lachs|saumon|salmone|salmao|fish|fisch\\w*|poissons?|pescados?|pesce|peixes?|trout|forelle|truite|trucha|cod|kabeljau|cabillaud|bacalao|bacalhau|tuna|thunfisch|thon|atun|tonno|atum|tilapia|halibut|sea bass|dorade|dorada"],
  ["roast", "(?:\\w+ )?chickens?|\\w*hahnchen\\w*|\\w*huhn|brathendl|poulets?|pollo|frango|turkey|truthahn|puten\\w*|dinde|pavo|tacchino|peru|duck|ente|canard|pato|anatra|sunday roast|roast"],
  ["steak", "steaks?|beef|rind\\w*|boeuf|entrecote|bife|bistec|bistecca|filetes?|pork chops?|schnitzel|koteletts?|lamb(?: chops?)?|brisket|ribs|sirloin|meat ?loaf|meatballs?|frikadellen|albondigas|polpette|almondegas|pork|schweine\\w*"],
];
const plain = words => String(words ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/[’‘]/g, "'").toLowerCase();
let forms = null;
/** What a recipe of this name looks like when it is done, as the page finds it, or "". */
export function dishThing(title) {
  // "Chicken with rice for four" is about the chicken, "soup, quick and easy" about the soup.
  const text = plain(title).slice(0, 160).replace(/\([^)]*\)?/g, " ").split(/[,;:]/)[0];
  forms ??= DISHES.map(([thing, form]) => [thing, new RegExp(`(?<![\\p{L}])(?:${form})(?![\\p{L}])`, "u")]);
  const thing = forms.find(([, form]) => form.test(text))?.[0]; return thing ? `./assets/dishes/${thing}.webp` : "";
}
/** Every picture a dish can have, for the test that looks whether each is there. */
export const dishThings = () => [...new Set(DISHES.map(([thing]) => thing).filter(Boolean))];
