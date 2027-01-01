// FOOD-3D-1: the small real thing beside an ingredient in a recipe and beside
// what is to be bought: a sack for flour, a bulb for garlic. Her words decide,
// in the six languages of the app. Pure, no DOM. Of all that fits, the longest
// words win: "chicken broth" is a pot and no chicken, "peanut butter" is a jar.
// What no line knows is shown by its shelf in the shop, or not at all.
import { SHELVES, aisleOf, isFood } from "./list-aisles.mjs";

const FOOD = [
  ["food/flour", "(?:[\\w-]+ )*flour|corn ?starch|semolina|\\w*mehl|speisestarke|maisstarke|griess|farine(?: de \\w+)?|maizena|fecule|harina(?: de \\w+)?|maicena|farina(?: \\w+)?|amido di mais|maizena|farinha(?: de \\w+)?|amido de milho"],
  ["food/sugar", "(?:granulated |white |caster |powdered |icing |superfine )?sugar|confectioners'? sugar|\\w*zucker|sucre(?: (?:en poudre|glace|semoule))?|azucar(?: glas| blanco)?|zucchero(?: a velo| semolato)?|acucar(?: refinado)?|sweetener|stevia"],
  ["food/brown_sugar", "(?:light |dark |packed )*brown sugar|brauner zucker|rohrzucker|sucre (?:roux|brun|de canne)|cassonade|azucar moreno|panela|zucchero (?:di canna|grezzo)|acucar mascavo|cocoa(?: powder)?|kakao\\w*|cacao(?: en (?:poudre|polvo)| in polvere| em po)?|cacau(?: em po)?"],
  ["food/salt", "(?:(?:kosher|sea|table|flaky|fine|coarse) )*salt(?: (?:and|&) (?:black )?pepper)?|(?:meer|speise)?salz(?: und pfeffer)?|(?:gros |fleur de )?sel(?: et poivre| fin| de mer)?|sal(?: (?:y pimienta|e pimenta|marina|fina|gruesa|grosso))?|(?:presa|pizzico|cucchiaini?|cucchiaino) di sale|sale (?:fino|grosso|marino|e pepe|q)|^sale$"],
  ["food/pepper", "(?:(?:freshly|ground|cracked|black|white) )*pepper|peppercorns?|(?:schwarzer |weisser )?pfeffer(?:korner)?|poivre(?: noir| moulu)?|pimienta(?: negra| molida)?|pepe(?: nero| bianco)?|pimenta(?:[ -]do[ -]reino| preta)?"],
  ["food/spice", "(?:smoked |sweet |ground |hot )*paprika\\w*|(?:ground |curry |garlic |onion |chili |chile )+(?:cumin|coriander|powder|cloves?|nutmeg|ginger|turmeric|allspice|cardamom|mustard)|cumin|turmeric|nutmeg|cayenne(?: pepper)?|curry(?: powder)?|garam masala|cloves|allspice|cardamom|saffron|(?:taco |italian |cajun )?seasoning|spices?|(?:red pepper|chili) flakes|kreuzkummel|kurkuma|muskat\\w*|gewurz\\w*|currypulver|nelken|epices?|muscade|curcuma|comino|nuez moscada|curcuma|pimenton|especias?|azafran|clavos?|noce moscata|spezie|zafferano|cominho|noz[ -]moscada|acafrao|especiarias|pimentao (?:doce em po|em po)"],
  ["food/cinnamon", "(?:ground )?cinnamon(?: sticks?)?|zimt\\w*|cannelle|canela(?: em po| en polvo)?|cannella"],
  ["food/powder", "baking (?:powder|soda)|bicarbonate(?: of soda)?|(?:active |instant )?(?:dry )?yeast|cream of tartar|gelatine?|backpulver|natron|(?:trocken)?hefe|levure(?: (?:chimique|boulangere))?|bicarbonate de soude|levadura(?: (?:en polvo|quimica))?|polvo de hornear|bicarbonato(?: di sodio| de sodio)?|lievito(?: in polvere| per dolci)?|fermento(?: em po| biologico)?"],
  ["food/oil", "(?:[\\w-]+ )?oil|cooking spray|(?:oliven|sonnenblumen|raps|sesam|kokos|erdnuss|speise|pflanzen|brat)?ol|huile(?: (?:d')?\\w+)?|aceite(?: de \\w+)?|olio(?: (?:extravergine )?(?:d'|di )?\\w+)?|azeite|oleo(?: de \\w+)?"],
  ["food/vinegar", "(?:[\\w-]+ )*vinegar|balsamic(?: glaze)?|\\w*essig|balsamico|vinaigre(?: (?:de )?\\w+)?|vinagre(?: de \\w+)?|aceto(?: (?:di )?\\w+)?"],
  ["food/soy", "(?:low[- ]sodium |light |dark )?soy sauce|(?:fish|oyster|worcestershire|teriyaki|hoisin) sauce|tamari|sojasosse|sauce soja|salsa de soja|salsa di soia|molho (?:de soja|ingles|shoyu)|shoyu"],
  ["food/vanilla", "(?:pure )?vanilla(?: (?:extract|bean|essence|sugar))?|vanille\\w*(?: liquide)?|extrait de vanille|(?:extracto|esencia) de vainilla|vainilla|(?:estratto di )?vaniglia|vanillina|(?:extrato|essencia) de baunilha|baunilha"],
  ["food/honey", "honey|maple syrup|(?:agave |corn |golden )?syrup|molasses|\\w*honig|ahornsirup|miel|sirop d'erable|jarabe de arce|miele|sciroppo d'acero|mel|xarope de bordo"],
  ["food/chocolate", "(?:(?:dark|milk|white|semisweet|bittersweet) )*chocolate(?: (?:chips?|chunks?|bars?))?|(?:zartbitter|vollmilch)?schokolade\\w*|schoko\\w+|chocolat(?: noir| au lait)?|pepites de chocolat|cioccolato(?: fondente| al latte)?|gocce di cioccolato|gotas de chocolate"],
  ["food/rice", "(?:(?:white|brown|cooked|basmati|jasmine|arborio|long[- ]grain|wild) )*rice|\\w*reis|riz(?: \\w+)?|arroz(?: \\w+)?|riso(?: \\w+)?|couscous|cous cous|quinoa|bulgur"],
  ["food/oats", "(?:(?:rolled|old-fashioned|quick|steel-cut) )*oats|oatmeal|granola|muesli|cereal|haferflocken|flocons d'avoine|(?:copos de )?avena|(?:fiocchi d')?avena|(?:flocos de )?aveia|(?:panko |dry |italian )?bread ?crumbs?|panko|paniermehl|semmelbrosel|chapelure|pan rallado|pangrattato|farinha de rosca"],
  ["food/pasta", "pasta|spaghetti|penne|linguine|fettuccine|macaroni|rigatoni|farfalle|lasagna(?: (?:noodles|sheets))?|nudeln|spaghetti|lasagneplatten|pates|espaguetis?|fideos|macarrones|macarrao|espaguete|tagliatelle|orzo|gnocchi"],
  ["food/noodles", "(?:egg |rice |ramen |udon |soba )?noodles?|ramen|udon|soba|reisnudeln|nouilles|fideos de arroz"],
  ["food/can", "(?:(?:canned|diced|crushed|whole|peeled|stewed) )+tomato(?:es)?|tomato (?:sauce|paste|puree)|marinara(?: sauce)?|pasta sauce|(?:full[- ]fat |light )?coconut (?:milk|cream)|tomatenmark|passierte tomaten|gehackte tomaten|kokosmilch|concentre de tomates?|tomates (?:concassees|pelees)|coulis de tomates?|lait de coco|(?:pasta|salsa|pure) de tomate|tomate (?:triturado|frito)|leche de coco|(?:passata|polpa|concentrato|salsa) di pomodoro|pomodori pelati|pelati|latte di cocco|(?:molho|extrato) de tomate|leite de coco|(?:sweetened )?condensed milk|evaporated milk|leche condensada|leite condensado|canned \\w+"],
  ["food/beans", "(?:(?:black|kidney|pinto|white|cannellini|navy|red|canned|baked) )*beans|chickpeas?|(?:red |green |brown )?lentils?|(?:kidney)?bohnen|kichererbsen|linsen|haricots(?: rouges| blancs)?|pois chiches|lentilles|frijoles(?: negros)?|alubias|garbanzos|lentejas|fagioli|ceci|lenticchie|feijao(?: preto)?|grao[ -]de[ -]bico|lentilhas?"],
  ["food/nuts", "(?:chopped |sliced |toasted )?(?:almonds?|walnuts?|pecans?|cashews?|hazelnuts?|peanuts?|pistachios?|pine nuts|nuts)|(?:chia |sesame |sunflower |flax )seeds?|\\w*mandeln|\\w*nusse|amandes(?: effilees)?|noix(?: de (?:cajou|pecan))?|noisettes|almendras|nueces|avellanas|cacahuetes|mandorle|noci|nocciole|pinoli|amendoas|nozes|castanhas?(?: de caju)?|amendoim"],
  ["food/jam", "(?:\\w+ )?(?:jam|jelly|marmalade|preserves)|cranberry sauce|(?:\\w+)?(?:marmelade|konfiture)|confiture(?: de \\w+)?|mermelada(?: de \\w+)?|marmellata(?: di \\w+)?|geleia(?: de \\w+)?"],
  ["food/mustard", "(?:dijon |yellow |whole[- ]grain )?mustard|senf|dijonsenf|moutarde(?: de dijon)?|mostaza|senape|mostarda"],
  ["food/ketchup", "ketchup|catsup|(?:hot|bbq|barbecue|chili) sauce|sriracha|tabasco|salsa"],
  ["food/peanut_butter", "(?:almond |creamy |crunchy )?(?:peanut |almond )butter|tahini|nutella|erdnussbutter|beurre de cacahuetes?|(?:mantequilla|crema) de cacahuete|burro di arachidi|(?:pasta|manteiga) de amendoim|mayo(?:nnaise)?|mayonesa|maionese|majonase"],
  ["food/milk", "(?:(?:whole|skim|low-fat|oat|almond|soy|warm) )*milk|half[- ]and[- ]half|\\w*milch|lait(?: (?:entier|d'amande|d'avoine|de soja))?|leche(?: (?:entera|de \\w+))?|latte(?: (?:intero|di \\w+))?|leite(?: (?:integral|de \\w+))?"],
  ["food/cream", "(?:(?:heavy|whipping|double|single|light) )*cream|whipped cream|creamer|(?:schlag)?sahne|creme (?:fraiche|liquide|entiere)|creme|nata(?: (?:liquida|para montar))?|crema de leche|panna(?: (?:fresca|da cucina))?|creme de leite"],
  ["food/yogurt", "(?:plain |greek |vanilla )*yogh?urt|sour cream|creme fraiche|buttermilk|kefir|skyr|(?:griechischer )?joghurt|schmand|saure sahne|quark|buttermilch|yaourt|fromage blanc|yogur(?: griego)?|nata agria|iogurte(?: grego)?"],
  ["food/butter", "(?:(?:unsalted|salted|melted|softened|cold|vegan) )*butter|margarine|ghee|shortening|butterschmalz|beurre(?: (?:doux|demi-sel|fondu))?|mantequilla|manteca|burro|manteiga|margarina"],
  ["food/eggs", "(?:(?:large|medium|beaten|whole|hard-boiled) )*eggs?(?: (?:yolks?|whites?|wash))?|ei(?:er|gelb|weiss)?|oeufs?|(?:jaunes?|blancs?) d'oeufs?|huevos?|(?:yemas?|claras?)(?: de huevo)?|uov[ao]|tuorli?|albumi|ovos?|(?:gemas?|claras?)(?: de ovo)?"],
  ["food/cheese", "(?:(?:shredded|grated|cream|goat|cottage|blue|cheddar|parmesan|mozzarella|feta|swiss|ricotta|fresh) )*cheese|cheddar|parmesan|mozzarella|feta|ricotta|gruyere|mascarpone|halloumi|brie|\\w*kase|fromage(?: (?:rape|frais|de chevre))?|queso(?: \\w+)?|formaggio(?: \\w+)?|parmigiano(?: reggiano)?|pecorino|queijo(?: \\w+)?"],
  ["food/chicken", "(?:(?:boneless|skinless|cooked|shredded|ground|rotisserie|whole) )*(?:chicken|turkey|duck)(?: (?:breasts?|thighs?|legs?|wings?|drumsticks?|tenders?))*|(?:hahnchen|huhner|puten)\\w*|huhn|poulet|(?:blancs?|cuisses?|filets?) de poulet|dinde|pollo|(?:pechugas?|muslos) de pollo|pavo|petto di pollo|tacchino|frango|peito de frango"],
  ["food/steak", "(?:sirloin |flank |ribeye |skirt )?steaks?|(?:beef|pork|lamb|veal)(?: (?:chuck|stew meat|roast|loin|tenderloin|chops?|shoulder|ribs?|belly|shanks?|brisket))?|(?:chuck )?roast|brisket|(?:rind|schweine|lamm|kalb)\\w*|boeuf|porc|agneau|veau|(?:carne de )?(?:res|cerdo|cordero|ternera)|manzo|maiale|agnello|vitello|carne(?: (?:bovina|de porco))?"],
  ["food/mince", "(?:lean )?ground (?:beef|pork|turkey|chicken|lamb|meat)|minced? (?:beef|pork|meat|lamb)|(?:rinder)?hackfleisch|gehacktes|viande hachee|(?:boeuf|porc) hache|carne (?:picada|molida|moida|macinata)|macinato"],
  ["food/bacon", "bacon|pancetta|prosciutto|speck|guanciale|ham|schinken\\w*|speckwurfel|lardons?|jambon|jamon|tocino|presunto"],
  ["food/sausage", "(?:italian |smoked |breakfast )?sausages?|chorizo|bratwurst|hot dogs?|pepperoni|salami|salame|\\w*wurst\\w*|wurstchen|saucisses?|saucisson|salchichas?|salsiccia|linguica"],
  ["food/fish", "(?:(?:canned|smoked|wild|fresh) )*(?:salmon|tuna|cod|tilapia|halibut|trout|fish|sardines|anchov(?:y|ies)|haddock)(?: fillets?)?|lachs\\w*|thunfisch|kabeljau|fisch\\w*|sardellen|saumon|thon|cabillaud|poisson|anchois|salmon|atun|bacalao|pescado|anchoas|salmone|tonno|merluzzo|pesce|acciughe|salmao|atum|bacalhau|peixe"],
  ["food/shrimp", "(?:(?:large|peeled|cooked) )*(?:shrimps?|prawns?)|garnelen|crevettes|gambas|camarones|gamberi|gamberetti|camarao|camaroes|lobster|crab(?:meat)?"],
  ["food/onion", "(?:(?:large|small|medium|red|yellow|white|sweet|chopped) )*onions?|shallots?|(?:rote |gemuse)?zwiebeln?|schalotten?|oignons?(?: rouges?)?|echalotes?|cebollas?(?: roja| morada)?|chalotas?|cipoll[ae](?: rossa)?|scalogno|cebolas?(?: roxa)?"],
  ["food/garlic", "(?:(?:minced|fresh) )?garlic(?: cloves?)?|cloves?(?: of)? garlic|knoblauch\\w*|(?:gousses? d')?ail|(?:dientes? de )?ajos?|(?:spicchi(?:o)? d')?aglio|(?:dentes? de )?alho"],
  ["food/tomato", "(?:(?:cherry|grape|roma|plum|fresh|large|sun-dried) )*tomato(?:es)?|(?:kirsch)?tomaten?|tomates?(?: cerises?| cherry| cereja)?|pomodor[oi](?:ni)?|radish(?:es)?|radieschen"],
  ["food/potato", "(?:(?:russet|baby|yukon|gold|large|new|red) )*potato(?:es)?|kartoffeln?|pommes? de terre|patatas?|papas|patate|batatas?(?: inglesa)?"],
  ["food/sweet_potato", "sweet potato(?:es)?|yams?|susskartoffeln?|patates? douces?|(?:batata|boniato|camote)s?|patat[ae] dolc[ei]|batatas?[ -]doces?"],
  ["food/bell", "(?:(?:red|green|yellow|orange|sweet) )*bell peppers?|(?:red|green|yellow|orange) peppers?|capsicum|(?:rote |grune |gelbe )?paprika(?:schoten?)|poivrons?(?: (?:rouges?|verts?|jaunes?))?|pimientos?(?: (?:rojo|verde)s?)?|peperon[ei](?: ross[oi]| verd[ei])?|pimentao(?: (?:vermelho|verde))?|pimentoes"],
  ["food/chili", "jalapenos?|(?:red |green )?(?:chil[ie]|chilli)(?:es|s)?(?: peppers?)?|serranos?|habaneros?|chilischoten?|piments?(?: d'espelette)?|guindillas?|peperoncin[oi]|pimenta (?:malagueta|dedo[ -]de[ -]moca)"],
  ["food/mushroom", "(?:(?:sliced|cremini|button|portobello|shiitake|white) )*mushrooms?|champignons?(?: de paris)?|pilze|setas|champinones|hongos|fungh[io](?: porcini)?|cogumelos?"],
  ["food/lemon", "lemons?(?: (?:juice|zest|wedges|slices))?|(?:juice|zest) of (?:half )?(?:a |1 )?lemon|zitronen?\\w*|(?:jus de )?citrons?|(?:jugo de |zumo de )?limon(?:es)?|(?:succo di |scorza di )?limon[ei]|lim(?:ao|oes)[ -]siciliano"],
  ["food/lime", "limes?(?: (?:juice|zest|wedges))?|limetten?\\w*|citrons? verts?|(?:jugo de )?limas?|(?:suco de )?lim(?:ao|oes)"],
  ["food/orange", "oranges?(?: zest)?|mandarins?|clementines?|tangerines?|grapefruits?|orangen?|mandarinen?|naranjas?|mandarinas?|aranc[ei]a?|mandarini|laranjas?|tangerinas?|(?:orangen|zitronen)schale"],
  ["food/berry", "(?:(?:fresh|frozen|mixed) )*(?:blueberr|raspberr|blackberr|cranberr|berr)(?:y|ies)|(?:heidel|him|brom|johannis)beeren|myrtilles|framboises|mures|fruits rouges|arandanos|frambuesas|moras|frutos rojos|mirtilli|lamponi|frutti di bosco|mirtilos?|framboesas?|amoras?|raisins|currants|rosinen|uvetta"],
  ["food/cherry", "(?:(?:fresh|frozen|dried) )*cherr(?:y|ies)|kirschen|cerises|cerezas|ciliegi[ae]|ciliegie|cerejas?"],
  ["food/peach", "(?:ripe )?(?:peach(?:es)?|nectarines?|apricots?|mango(?:es|s)?|plums?)|pfirsiche?|aprikosen?|mangos?|peches|abricots|mangues?|melocoton(?:es)?|albaricoques|pesch[ei]|albicocche|mangh?i|pessegos?|damascos?|mangas?"],
  ["food/pear", "pears?|birnen?|poires?|peras?|pere"],
  ["food/herbs", "(?:(?:fresh|dried|chopped) )*(?:basil|parsley|cilantro|thyme|oregano|rosemary|mint|dill|sage|herbs|coriander|chives|tarragon|bay lea(?:f|ves))(?: lea(?:f|ves))?|scallions?|green onions?|spring onions?|leeks?|petersilie|basilikum|thymian|oregano|rosmarin|minze|krauter|schnittlauch|koriander|lorbeer\\w*|fruhlingszwiebeln?|lauch|persil|basilic|thym|origan|romarin|menthe|ciboulette|coriandre|laurier|poireaux?|herbes(?: de provence)?|perejil|albahaca|tomillo|oregano|romero|menta|hierbas|cebollino|laurel|puerros?|prezzemolo|basilico|timo|origano|rosmarino|alloro|erba cipollina|porr[io]|salsinha|salsa fresca|manjericao|tomilho|alecrim|hortela|coentro|cebolinha|louro|alho[ -]poro|celery(?: (?:stalks?|ribs?))?|sellerie|celeri|apio|sedano|aipo|salsao"],
  ["food/spinach", "(?:baby |fresh |frozen )*spinach|kale|arugula|(?:mixed |salad )?greens|chard|(?:blatt)?spinat|rucola|grunkohl|epinards|roquette|espinacas?|spinaci|espinafre|rucula|bok choy|pak choi"],
  ["food/broccoli", "(?:fresh |frozen )?broccoli(?: florets)?|cauliflower|brokkoli|brocolis?|blumenkohl|chou-fleur|coliflor|cavolfiore|couve[ -]flor"],
  ["food/cabbage", "(?:(?:red|green|napa|shredded|romaine|iceberg) )*(?:cabbage|lettuce)|brussels sprouts?|salad mix|(?:weiss|rot|spitz)kohl|(?:eisberg|kopf|feld)?salat|chou(?: rouge)?|laitue|salade(?: verte)?|repollo|lechuga|cavolo|lattuga|insalata|repolho|alface"],
  ["food/cucumber", "(?:english )?cucumbers?|zucchinis?|courgettes?|pickles?|gherkins?|(?:salat|gewurz)?gurken?|concombres?|cornichons?|pepinos?|pepinillos|calabacin(?:es)?|cetriol[io](?:ni)?|zucchin[ei]|abobrinhas?"],
  ["food/corn", "(?:(?:sweet|frozen|canned) )*corn(?: (?:kernels|on the cob))?|ears? of corn|popcorn|mais|zuckermais|maiskolben|maiz|milho|mais dolce"],
  ["food/avocado", "(?:ripe )?avocados?|guacamole|avocats?|aguacates?|abacates?"],
  ["food/pumpkin", "pumpkin(?: puree)?|(?:butternut |acorn )squash|squash|(?:hokkaido)?kurbis\\w*|potiron|citrouille|courge|calabaza|zucca|abobora"],
  ["food/eggplant", "eggplants?|aubergines?|auberginen?|berenjenas?|melanzan[ei]|berinjelas?|beet(?:root)?s?|rote bete|betteraves?|remolachas?|barbabietol[ae]|beterrabas?"],
  ["food/ginger", "(?:fresh |grated )*ginger(?: root)?|ingwer|gingembre|jengibre|zenzero|gengibre"],
  ["food/bread", "(?:(?:white|sourdough|whole wheat|garlic|sandwich|crusty) )*bread(?: slices)?|slices? of bread|toast|baguettes?|brioche|(?:burger |hamburger |hot dog )?buns?|bagels?|ciabatta|(?:vollkorn|weiss|toast)?brot(?:chen)?|pain(?: (?:de mie|complet|de campagne|burger))|^pain$|pan (?:de \\w+|integral)|pane(?: (?:integrale|casereccio))?|panini|pao(?: de \\w+)?|paes"],
  ["food/dough", "(?:pizza |pie |cookie |bread )(?:dough|crust)|puff pastry|(?:sourdough )?starter|(?:pizza|blatter|murbe)teig|pate (?:feuilletee|brisee|a pizza)|masa(?: (?:de pizza|quebrada))?|hojaldre|pasta (?:sfoglia|frolla)|impasto|massa (?:folhada|de pizza)"],
  ["food/tortilla", "(?:(?:corn|flour|small|large) )*tortillas?|wraps?|pita(?: bread)?|naan|flatbreads?|fladenbrot|taco shells"],
  ["food/water", "(?:(?:warm|cold|hot|boiling|lukewarm|ice|pasta|cooking|lauwarmes|kaltes|warmes) )*(?:water|wasser)|sparkling water|mineralwasser|eau(?: (?:tiede|froide|chaude|bouillante))?|agua(?: (?:tibia|fria|caliente|morna|quente))?|acqua(?: (?:tiepida|fredda|calda))?"],
  ["food/broth", "(?:(?:low-sodium|hot|beef|chicken|vegetable|bone) )*(?:broth|stock)|(?:chicken |beef )?bouillon(?: cubes?)?|stock cubes?|soup|(?:gemuse|huhner|rinder)?bruhe|bouillon(?: de \\w+)?|caldo(?: de \\w+)?|brodo(?: (?:vegetale|di \\w+))?"],
  ["food/juice", "(?:orange |apple |cranberry |pineapple |tomato )?juice|(?:orangen|apfel)?saft|jus(?: d'orange| de pomme)?|(?:zumo|jugo)(?: de \\w+)?|succo(?: d['i] ?\\w+)?|suco(?: de \\w+)?|soda|lemonade"],
  ["food/ice", "ice(?: cubes)?|bag of ice|eiswurfel|glacons|hielo|ghiaccio|(?:cubos de )?gelo"],
  ["food/coffee", "(?:(?:ground|instant|decaf|brewed) )*coffee(?: (?:beans|grounds|pods|filters))?|espresso(?: powder)?|kaffee\\w*|espresso|cafe(?: (?:moulu|molido|em po|en grains))?|caffe(?: macinato)?"],
  ["food/tea", "(?:(?:green|black|herbal|iced|chai|mint|chamomile) )*tea(?: ?bags?)?|(?:gruner |schwarz|krauter|fruchte|kamillen|pfefferminz)?tee(?:beutel)?|the (?:vert|noir)|te (?:verde|nero|negro)|cha (?:verde|preto)|infusion(?:es)?|tisane"],
  ["food/beer", "(?:craft |light |root )?beers?|cider|bier|biere|cervezas?|birra|cervejas?"],
  ["food/wine", "(?:(?:red|white|dry|cooking|sparkling|rice) )*wine|champagne|prosecco|(?:rot|weiss|gluh)?wein|sekt|vin (?:rouge|blanc)(?: sec)?|vino(?: (?:tinto|blanco|rosso|bianco))?|vinho(?: (?:tinto|branco))?"],
  ["food/cookie", "(?:chocolate chip )?cookies?|biscuits?|crackers|kekse?|platzchen|galletas|biscotti|biscoitos|bolachas|graham crackers"],
  ["food/chips", "(?:potato |tortilla |corn )?(?:chips|crisps)|pretzels|snacks|patatine|batatas? fritas|patatas fritas de bolsa"],
  ["food/candy", "cand(?:y|ies)|gum|marshmallows?|sweets|sussigkeiten|bonbons?|gummibarchen|caramelos|caramelle|balas de goma|doces|dulces"],
  ["food/pizza", "(?:frozen )?pizzas?|tiefkuhlpizza"],
  ["food/paper", "paper towels?|kitchen (?:rolls?|paper)|napkins|kuchenrollen?|kuchenpapier|servietten|essuie-tout|serviettes en papier|papel de cocina|servilletas|(?:rotolo di )?carta (?:da )?cucina|scottex|papel[ -]toalha|guardanapos"],
  ["food/roll", "toilet (?:paper|rolls?|tissue)|tp|klopapier|toilettenpapier|papier toilette|\\bpq\\b|papel higienico|carta igienica"],
  ["food/tissues", "(?:facial )?tissues|kleenex|taschentucher|mouchoirs|panuelos(?: de papel)?|fazzoletti|lencos de papel|(?:baby |wet |disinfecting )?wipes"],
  ["food/soap", "(?:bar(?:s)? of |bar |hand )?soap|(?:hand)?seife|savon|jabon(?: de manos)?|sapone|sabonete"],
  ["food/wash", "dish(?:washing)? (?:soap|liquid)|washing[- ]up liquid|dishwasher (?:tablets|pods|soap)|(?:all-purpose |bathroom |glass )?cleaner|bleach|spulmittel|spulmaschinentabs|liquide vaisselle|lavavajillas|detersivo (?:per i )?piatti|detergente de louca"],
  ["food/detergent", "(?:laundry )?detergent|laundry (?:soap|pods)|fabric softener|waschmittel|weichspuler|lessive|adoucissant|detergente|suavizante|detersivo|ammorbidente|sabao em po|amaciante"],
  ["food/shampoo", "shampoo|conditioner|(?:body|face) wash|shower gel|(?:hand |body |face |shaving )?lotion|(?:hand|body|face|shaving) (?:cream|foam|gel)|sunscreen|duschgel|haarspulung|handcreme|sonnencreme|shampooing|apres-shampooing|gel douche|champu|acondicionador|gel de ducha|balsamo per capelli|bagnoschiuma|condicionador|protetor solar"],
  ["food/toothpaste", "tooth ?(?:paste|brush(?:es)?)|(?:dental )?floss|mouthwash|zahn(?:pasta|burste|seide)|dentifrice|brosse a dents|pasta de dientes|cepillos? de dientes|dentifricio|spazzolin[oi]|(?:pasta|escova) de dentes?|fio dental"],
  ["food/battery", "(?:aaa? |9v )?batter(?:y|ies)|batterien?|piles|pilas|pilhas|batterie"],
  ["food/bag", "(?:trash|garbage|bin) (?:bags?|liners?)|mullbeutel|mullsacke|sacs? poubelles?|bolsas de basura|sacchetti (?:della )?(?:spazzatura|immondizia)|sacos de lixo"],
  ["food/sponge", "sponges?|scrubbers?|schwamme?|eponges?|esponjas?|spugn[ae]|estropajos?"],
  ["food/candle", "(?:birthday |scented |tea )?candles?|kerzen?|bougies?|velas?|candel[ae]"],
  ["food/petfood", "(?:dog|cat|pet|fish|bird) (?:food|treats)|kibble|(?:hunde|katzen)futter|croquettes(?: pour (?:chien|chat))?|(?:comida|pienso) (?:para|de) (?:perros?|gatos?)|croccantini|racao(?: para (?:cachorro|gato))?"],
  ["food/eggs", "egg cartons?"],
  ["toys/ice_cream", "ice cream|(?:vanille)?eis(?:creme)?|glace (?:a la )?vanille|helado|gelato|sorvete"],
  ["toys/apple", "(?:(?:granny smith|green|red|large) )*apples?|applesauce|apfel(?:mus)?|pommes?|manzanas?|mel[ae]|macas?"],
  ["toys/banana", "(?:ripe |mashed |frozen )*bananas?|plantains?|bananen?|bananes?|platanos?|banan[ae]"],
  ["toys/carrot", "(?:(?:large|baby|shredded) )*carrots?|parsnips?|karotten?|mohren?|carottes?|zanahorias?|carot[ae]|cenouras?"],
  ["toys/strawberry", "(?:fresh |frozen )*strawberr(?:y|ies)|erdbeeren?|fraises?|fresas?|fragol[ae]|morangos?"],
  ["toys/grapes", "(?:seedless |red |green )*grapes?|(?:wein)?trauben|raisins? (?:frais|blancs?|noirs?)|uvas?"],
  ["toys/pineapple", "(?:canned |fresh )?pineapples?(?: chunks| rings)?|ananas|pina|abacaxis?"],
  // Two words that only look like one of the above.
  ["", "green beans|grune bohnen|haricots verts|judias verdes|fagiolini|vagens?|butter beans|pain (?:killers?|relief|medicine|meds)|ice (?:packs?|scraper|tray)|baking (?:sheets?|paper|tray)|paper (?:bags?|plates?|cups?)|bread (?:box|maker)|egg timer|oil (?:change|filter)|water (?:filter|bottles?)|cooking times?|rice cooker|salt lamp"],
];
let forms = null;
// A recipe is looked at with every word she writes.
const seen = new Map();
const plain = words => String(words ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/[’‘]/g, "'").toLowerCase();

/** The name of the picture of what this line asks for: "food/garlic", "" for none, null when no line knows it. */
function named(words) {
  // "2 eggs, beaten (or 1 cup of applesauce)" is about the eggs.
  const all = plain(words).slice(0, 160).replace(/\([^)]*\)?/g, " "), text = (/[a-z]/.test(all.split(/[,;:]/)[0]) ? all.split(/[,;:]/)[0] : all).split(/ (?:or|for|oder|fur|ou|pour|para|oppure|per) /)[0].replace(/\s+/g, " ").trim();
  if (!text) return null;
  forms ??= FOOD.map(([thing, form]) => [thing, new RegExp(`(?<![\\p{L}-])(?:${form})(?![\\p{L}])`, "gu")]);
  let best = null, long = 0;
  for (const [thing, form] of forms) for (const [found] of text.matchAll(form)) if (found.length > long) { best = thing; long = found.length; }
  return best;
}
/** The picture of a food, as the page finds it, or "". With `shelf`, what has none of its own is shown by its shelf in the shop. */
export function foodThing(words, shelf = true) {
  let own = seen.get(words); if (own === undefined) { if (seen.size > 600) seen.clear(); seen.set(words, own = named(words)); } if (own) return `./assets/${own}.webp`;
  return shelf && isFood(words) ? `./assets/shelves/${SHELVES[aisleOf(words)]}.webp` : "";
}
/** Every picture a food can have, for the test that looks whether each is there. */
export const foodThings = () => FOOD.map(([thing]) => thing).filter(Boolean);
