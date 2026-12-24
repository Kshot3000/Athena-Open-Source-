/**
 * GUESS-WORD-1: the words that can be the hidden one. Picked by hand: words
 * everybody knows, no names, no plurals and nothing a child should not find.
 * Every one is in the dictionary of the app (tests/guess.test.mjs).
 */
const words = text => Object.freeze(text.trim().split(/\s+/));
export const ANSWERS = Object.freeze({
  4: words(`
    acid acre aunt baby bake ball band bank barn bath bead beak bean bear bell belt bike bird blue boat bold bone book boot bowl bulb bush cake calf
    calm camp cape card cart cave chef city clay clip coat coin cold cook cool copy corn cozy crab crow cube dark dawn deep deer desk dice dish dive
    door dove draw drum duck dune dust each echo edge envy exam farm fern film fire fish five flag foam fold food fork frog fuel game gate gift goat
    gold golf good grid hand harp hawk heat herb hero hill hive hook horn huge iron item jade jazz joke jump kind king kite kiwi knee knot lace lake
    lamb lamp lawn leaf lift lily lime lion long loud luck lung mail many maze milk mint mole moon moss moth myth nail nest nine noon nose note oval
    oven palm park path peak pear pine pink plum poem pond pony pool quiz race raft rain reef ring road rock roof room root rope rose ruby sail salt
    sand seal seed shoe silk sing skin snow soap sock sofa song soup star stem swan swim tail tall tent tide tile time toad town tray tree tuna twin
    vase veil vine warm wave west wide wild wind wing wolf wood wool word yard yarn year zero zoom
  `),
  5: words(`
    acorn actor alarm album alive alley amber angel angle ankle apple apron arrow attic award bacon badge bagel baker banjo basil basin beach beard
    begin bench berry birch blade blank blaze blend bloom blush board bonus brain brave bread brick bride brisk brook broom brown brush bugle build
    bunny cabin cable camel canal candy canoe cargo carol carry catch chain chair chalk charm cheek cheer chess chest chief child choir cider civic
    clean clear cliff climb clock cloth cloud clown coach coast cocoa comet comic coral couch crane crate cream creek crisp crowd crown crumb curve
    daily dairy daisy dance diary diver dough dozen dream dress drift eagle early earth easel elbow empty equal fable faint faith feast fence ferry
    fever field final first flair flame flash fleet float flock flour fluff flute focus frame fresh frost frown fruit gecko genie ghost giant giddy
    glass globe glove grain grand grape graph grass great green grill group guess guest guide habit happy heart heavy hedge heron hobby honey horse
    hotel house human humor igloo index ivory jewel joker jolly judge juice juicy kayak kitty knife koala label ladle large laser laugh layer lemon
    level light lilac linen llama lobby lucky lunar lunch magic magma major mango maple march marsh medal melon merit merry metal minor model money
    month moose mouse mouth movie mural music night noble north novel nurse ocean olive onion opera orbit otter owner paint panda paper party pasta
    paste patio peach pearl pedal penny perch phone photo piano pilot pinch pizza plain plane plant plate plaza point polar poppy porch pouch pride
    prize proud pupil puppy purse queen quest quick quiet quilt quote radio rapid raven ready relay rider ridge river roast robin robot round royal
    ruler salad sauce scale scarf scene scent score scout shade shape shark sharp sheep shelf shell shine shirt shore short sixty skate skill skirt
    sleek sleep slice slide small smile smoke snack snail snake solar solid solve sound south space spark speak spell spice split spoon sport squid
    stage stair stamp start steam steep stick stone stool stork storm story stove straw sugar sunny sweep sweet swift swing table tasty teach thank
    think thumb tiger title toast token tooth torch touch towel tower track trail train treat tribe trick trout truck trunk tulip twist uncle unity
    upper vault video villa visit vivid voice wagon waltz watch water whale wheat wheel white witch world wrist write yacht yeast young youth zebra
  `),
  6: words(`
    almond anchor animal answer artist autumn bakery ballet bamboo banana barrel basket beaver bishop bottle branch breeze bridge bright bronze
    bubble bucket butter button cactus camera canary candle canyon carpet carrot castle cattle celery cement cereal cheese cherry chorus cinema
    circle circus citrus clever clover cobweb coffee cookie copper corner cotton cousin cradle crater crayon dancer desert dinner doctor dollar
    donkey dragon drawer eleven emblem engine falcon family farmer fiddle finger flower fluffy forest fossil fridge friend frozen galaxy garage
    garden garlic gentle geyser ginger glider golden gravel guitar hammer hamper harbor helmet hermit hockey honest hunger iguana insect island
    jacket jaguar jigsaw jingle jungle kennel kernel kettle kitten ladder lagoon laptop laurel legend letter lizard locket magnet marble market
    meadow mirror mitten monkey mosaic muffin museum napkin narrow nature nephew number nutmeg oyster paddle palace parade parrot pastry pebble
    pencil pepper piglet pillow pirate planet player pocket police potato puddle puppet purple puzzle rabbit ribbon riddle rocket saddle sailor
    salmon sandal school season secret shadow shovel shower shrimp silver singer sister sketch spider spiral spring sprout square statue stream
    street summer sunset temple tennis thread thrift throne ticket timber toffee tomato travel treaty trophy tunnel turkey turtle twelve valley
    velvet violet violin voyage waffle walnut window winner winter wizard yellow yogurt zigzag
  `),
});

/** Words people try that no dictionary of things and deeds lists. */
export const SMALL_WORDS = new Set(words(`
  about above across after along also among anyone anyway been before behind beside beyond could does during either every except from have hers into itself just like might must myself never nobody other ours shall should since some such than that their theirs them then there these they this those though toward under unless until unto upon were what when where which while whom whose will with within would your yours
`));
