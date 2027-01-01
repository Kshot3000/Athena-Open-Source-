/**
 * KIDS-1: every word a child reads or hears on the page, in the six languages
 * of the app. They are here and not in ui/lang because letters have words of
 * their own in each language: A is for apple, but for avión and for ape too.
 * Rows run in the order of CODES.
 */
export const CODES = Object.freeze(["en", "es", "fr", "de", "it", "pt"]);

/** Letter, its word, and the picture: a toy of assets/toys (release/abilities/toys.py), or "shape:" and one of our shapes. */
const LETTERS = {
  en: "A apple apple|B ball ball|C cat cat|D dog dog|E egg egg|F fish fish|G giraffe giraffe|H house house|I ice_cream ice_cream|J jellyfish jellyfish|K kite kite|L leaf leaf|M moon moon|N nest nest|O octopus octopus|P pig pig|Q queen crown|R rabbit rabbit|S sun sun|T tree tree|U umbrella umbrella|V violin violin|W whale whale|X taxi car|Y yellow banana|Z zebra zebra",
  es: "A avión airplane|B barco sailboat|C casa house|D dedo finger|E elefante elephant|F flor flower|G gato cat|H helado ice_cream|I isla island|J jirafa giraffe|K kayak canoe|L luna moon|M manzana apple|N nube cloud|Ñ piña pineapple|O oso bear|P perro dog|Q mosquito mosquito|R ratón mouse|S sol sun|T tigre tiger|U uvas grapes|V vaca cow|W sándwich sandwich|X taxi car|Y yate speedboat|Z zapato shoe",
  fr: "A avion airplane|B banane banana|C chat cat|D dauphin dolphin|E escargot snail|F fleur flower|G girafe giraffe|H hibou owl|I immeuble skyscraper|J jambe leg|K kangourou kangaroo|L lune moon|M maison house|N nuage cloud|O oiseau bird|P poisson fish|Q moustique mosquito|R raisin grapes|S soleil sun|T tigre tiger|U tortue sea_turtle|V vache cow|W wagon train|X taxi car|Y yacht speedboat|Z zèbre zebra",
  de: "A Apfel apple|B Ball ball|C Computer computer|D Drache dragon|E Elefant elephant|F Fisch fish|G Giraffe giraffe|H Hund dog|I Igel hedgehog|J Jacke jacket|K Katze cat|L Lampe floor_lamp|M Mond moon|N Nase nose|O Ohr ear|P Pinguin penguin|Q Quadrat shape:square|R Regenbogen rainbow|S Sonne sun|T Tiger tiger|U Uhr clock|V Vogel bird|W Wolke cloud|X Taxi car|Y Yacht speedboat|Z Zebra zebra|Ä Bär bear|Ö Löwe lion|Ü Schlüssel key",
  it: "A ape bee|B balena whale|C cane dog|D delfino dolphin|E elefante elephant|F fiore flower|G gatto cat|H hamburger hamburger|I riccio hedgehog|J jeans pants|K kayak canoe|L luna moon|M mela apple|N naso nose|O orso bear|P pesce fish|Q quadrato shape:square|R rana frog|S sole sun|T tigre tiger|U uva grapes|V violino violin|W sandwich sandwich|X taxi car|Y yacht speedboat|Z zebra zebra",
  pt: "A abelha bee|B baleia whale|C cachorro dog|D dragão dragon|E elefante elephant|F flor flower|G gato cat|H helicóptero helicopter|I ilha island|J jacaré crocodile|K Kombi van|L lua moon|M maçã apple|N nariz nose|O olho eye|P peixe fish|Q quadrado shape:square|R rã frog|S sol sun|T tigre tiger|U uva grapes|V vaca cow|W Wi-Fi laptop|X xícara cup|Y playground swing_set|Z zebra zebra",
};
const NUMBERS = {
  en: "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
  es: "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte",
  fr: "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt",
  de: "null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig",
  it: "zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti",
  pt: "zero um dois três quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezesseis dezessete dezoito dezenove vinte",
};
/** The shape with "the" as it stands after "find", then what is special about it. */
const SHAPES = {
  circle: [["the circle", "A circle is round all the way, like a wheel."], ["el círculo", "El círculo es redondo, como una rueda."], ["le cercle", "Le cercle est tout rond, comme une roue."], ["den Kreis", "Der Kreis ist ganz rund, wie ein Rad."], ["il cerchio", "Il cerchio è tutto rotondo, come una ruota."], ["o círculo", "O círculo é todo redondo, como uma roda."]],
  square: [["the square", "A square has four sides, and all of them are the same."], ["el cuadrado", "El cuadrado tiene cuatro lados iguales."], ["le carré", "Le carré a quatre côtés, tous pareils."], ["das Quadrat", "Das Quadrat hat vier Seiten, und alle sind gleich lang."], ["il quadrato", "Il quadrato ha quattro lati tutti uguali."], ["o quadrado", "O quadrado tem quatro lados iguais."]],
  triangle: [["the triangle", "A triangle has three sides and three corners."], ["el triángulo", "El triángulo tiene tres lados y tres esquinas."], ["le triangle", "Le triangle a trois côtés et trois coins."], ["das Dreieck", "Das Dreieck hat drei Seiten und drei Ecken."], ["il triangolo", "Il triangolo ha tre lati e tre angoli."], ["o triângulo", "O triângulo tem três lados e três cantos."]],
  rectangle: [["the rectangle", "A rectangle has two long sides and two short sides, like a door."], ["el rectángulo", "El rectángulo tiene dos lados largos y dos cortos, como una puerta."], ["le rectangle", "Le rectangle a deux grands côtés et deux petits, comme une porte."], ["das Rechteck", "Das Rechteck hat zwei lange und zwei kurze Seiten, wie eine Tür."], ["il rettangolo", "Il rettangolo ha due lati lunghi e due corti, come una porta."], ["o retângulo", "O retângulo tem dois lados longos e dois curtos, como uma porta."]],
  oval: [["the oval", "An oval is a stretched circle, like an egg."], ["el óvalo", "El óvalo es un círculo estirado, como un huevo."], ["l'ovale", "L'ovale est un cercle allongé, comme un œuf."], ["das Oval", "Das Oval ist ein langer Kreis, wie ein Ei."], ["l'ovale", "L'ovale è un cerchio allungato, come un uovo."], ["o oval", "O oval é um círculo esticado, como um ovo."]],
  diamond: [["the diamond", "A diamond stands on its tip, like a kite."], ["el rombo", "El rombo se apoya en una punta, como una cometa."], ["le losange", "Le losange tient sur sa pointe, comme un cerf-volant."], ["die Raute", "Die Raute steht auf ihrer Spitze, wie ein Drachen am Himmel."], ["il rombo", "Il rombo sta in piedi sulla punta, come un aquilone."], ["o losango", "O losango fica em pé na ponta, como uma pipa."]],
  star: [["the star", "This star has five points."], ["la estrella", "Esta estrella tiene cinco puntas."], ["l'étoile", "Cette étoile a cinq branches."], ["den Stern", "Dieser Stern hat fünf Zacken."], ["la stella", "Questa stella ha cinque punte."], ["a estrela", "Esta estrela tem cinco pontas."]],
  heart: [["the heart", "A heart has two round tops and one point."], ["el corazón", "El corazón tiene dos curvas arriba y una punta abajo."], ["le cœur", "Le cœur a deux bosses en haut et une pointe en bas."], ["das Herz", "Das Herz hat oben zwei Bögen und unten eine Spitze."], ["il cuore", "Il cuore ha due curve in alto e una punta in basso."], ["o coração", "O coração tem duas curvas em cima e uma ponta embaixo."]],
  pentagon: [["the pentagon", "A pentagon has five sides."], ["el pentágono", "El pentágono tiene cinco lados."], ["le pentagone", "Le pentagone a cinq côtés."], ["das Fünfeck", "Das Fünfeck hat fünf Seiten."], ["il pentagono", "Il pentagono ha cinque lati."], ["o pentágono", "O pentágono tem cinco lados."]],
  hexagon: [["the hexagon", "A hexagon has six sides, like the rooms bees build."], ["el hexágono", "El hexágono tiene seis lados, como las celdas de las abejas."], ["l'hexagone", "L'hexagone a six côtés, comme les alvéoles des abeilles."], ["das Sechseck", "Das Sechseck hat sechs Seiten, wie die Waben der Bienen."], ["l'esagono", "L'esagono ha sei lati, come le celle delle api."], ["o hexágono", "O hexágono tem seis lados, como os favos das abelhas."]],
};
/** Color, its paint, the picture, the two paints that make it, then the name and what it looks like. */
const COLORS = {
  red: ["#ec4a4a", "strawberry", null, ["red", "Red, like a strawberry."], ["rojo", "Rojo, como una fresa."], ["rouge", "Rouge, comme une fraise."], ["Rot", "Rot, wie eine Erdbeere."], ["rosso", "Rosso, come una fragola."], ["vermelho", "Vermelho, como um morango."]],
  orange: ["#f78a2b", "carrot", ["red", "yellow"], ["orange", "Orange, like a carrot. Red and yellow make orange."], ["naranja", "Naranja, como una zanahoria. El rojo y el amarillo hacen naranja."], ["orange", "Orange, comme une carotte. Le rouge et le jaune font de l'orange."], ["Orange", "Orange, wie eine Karotte. Rot und Gelb ergeben Orange."], ["arancione", "Arancione, come una carota. Rosso e giallo fanno arancione."], ["laranja", "Laranja, como uma cenoura. Vermelho e amarelo fazem laranja."]],
  yellow: ["#ffd43b", "sun", null, ["yellow", "Yellow, like the sun."], ["amarillo", "Amarillo, como el sol."], ["jaune", "Jaune, comme le soleil."], ["Gelb", "Gelb, wie die Sonne."], ["giallo", "Giallo, come il sole."], ["amarelo", "Amarelo, como o sol."]],
  green: ["#43b55c", "frog", ["blue", "yellow"], ["green", "Green, like a frog. Blue and yellow make green."], ["verde", "Verde, como una rana. El azul y el amarillo hacen verde."], ["vert", "Vert, comme une grenouille. Le bleu et le jaune font du vert."], ["Grün", "Grün, wie ein Frosch. Blau und Gelb ergeben Grün."], ["verde", "Verde, come una rana. Blu e giallo fanno verde."], ["verde", "Verde, como uma rã. Azul e amarelo fazem verde."]],
  blue: ["#3d86f0", "whale", null, ["blue", "Blue, like a whale in the sea."], ["azul", "Azul, como una ballena en el mar."], ["bleu", "Bleu, comme une baleine dans la mer."], ["Blau", "Blau, wie ein Wal im Meer."], ["blu", "Blu, come una balena nel mare."], ["azul", "Azul, como uma baleia no mar."]],
  purple: ["#9258dc", "grapes", ["red", "blue"], ["purple", "Purple, like grapes. Red and blue make purple."], ["morado", "Morado, como las uvas. El rojo y el azul hacen morado."], ["violet", "Violet, comme le raisin. Le rouge et le bleu font du violet."], ["Lila", "Lila, wie Weintrauben. Rot und Blau ergeben Lila."], ["viola", "Viola, come l'uva. Rosso e blu fanno viola."], ["roxo", "Roxo, como as uvas. Vermelho e azul fazem roxo."]],
  pink: ["#ff8fbd", "pig", ["red", "white"], ["pink", "Pink, like a little pig. Red and white make pink."], ["rosa", "Rosa, como un cerdito. El rojo y el blanco hacen rosa."], ["rose", "Rose, comme un petit cochon. Le rouge et le blanc font du rose."], ["Rosa", "Rosa, wie ein kleines Schwein. Rot und Weiß ergeben Rosa."], ["rosa", "Rosa, come un maialino. Rosso e bianco fanno rosa."], ["rosa", "Rosa, como um porquinho. Vermelho e branco fazem rosa."]],
  brown: ["#94613a", "bear", null, ["brown", "Brown, like a bear."], ["marrón", "Marrón, como un oso."], ["marron", "Marron, comme un ours."], ["Braun", "Braun, wie ein Bär."], ["marrone", "Marrone, come un orso."], ["marrom", "Marrom, como um urso."]],
  black: ["#20242c", "bat", null, ["black", "Black, like a bat at night."], ["negro", "Negro, como un murciélago de noche."], ["noir", "Noir, comme une chauve-souris la nuit."], ["Schwarz", "Schwarz, wie eine Fledermaus bei Nacht."], ["nero", "Nero, come un pipistrello di notte."], ["preto", "Preto, como um morcego à noite."]],
  white: ["#f7f9fc", "snowman", null, ["white", "White, like a snowman."], ["blanco", "Blanco, como un muñeco de nieve."], ["blanc", "Blanc, comme un bonhomme de neige."], ["Weiß", "Weiß, wie ein Schneemann."], ["bianco", "Bianco, come un pupazzo di neve."], ["branco", "Branco, como um boneco de neve."]],
};
const PICTURES = {
  sun: ["a sun", "un sol", "un soleil", "eine Sonne", "un sole", "um sol"], flower: ["a flower", "una flor", "une fleur", "eine Blume", "un fiore", "uma flor"],
  house: ["a house", "una casa", "une maison", "ein Haus", "una casa", "uma casa"], tree: ["a tree", "un árbol", "un arbre", "einen Baum", "un albero", "uma árvore"],
  fish: ["a fish", "un pez", "un poisson", "einen Fisch", "un pesce", "um peixe"], cat: ["a cat", "un gato", "un chat", "eine Katze", "un gatto", "um gato"],
  dog: ["a dog", "un perro", "un chien", "einen Hund", "un cane", "um cachorro"], car: ["a car", "un coche", "une voiture", "ein Auto", "una macchina", "um carro"],
  boat: ["a boat", "un barco", "un bateau", "ein Boot", "una barca", "um barco"], snowman: ["a snowman", "un muñeco de nieve", "un bonhomme de neige", "einen Schneemann", "un pupazzo di neve", "um boneco de neve"],
  rocket: ["a rocket", "un cohete", "une fusée", "eine Rakete", "un razzo", "um foguete"], butterfly: ["a butterfly", "una mariposa", "un papillon", "einen Schmetterling", "una farfalla", "uma borboleta"],
};
const PARTS = {
  circle: ["A circle", "Un círculo", "Un rond", "Ein Kreis", "Un cerchio", "Um círculo"], rays: ["The sunbeams", "Los rayos", "Les rayons", "Die Strahlen", "I raggi", "Os raios"],
  face: ["The face", "La cara", "Le visage", "Das Gesicht", "La faccia", "O rosto"], petals: ["The petals", "Los pétalos", "Les pétales", "Die Blütenblätter", "I petali", "As pétalas"],
  stem: ["The stem", "El tallo", "La tige", "Der Stiel", "Il gambo", "O caule"], leaves: ["The leaves", "Las hojas", "Les feuilles", "Die Blätter", "Le foglie", "As folhas"],
  walls: ["The walls", "Las paredes", "Les murs", "Die Wände", "I muri", "As paredes"], roof: ["The roof", "El techo", "Le toit", "Das Dach", "Il tetto", "O telhado"],
  door: ["The door", "La puerta", "La porte", "Die Tür", "La porta", "A porta"], windows: ["The windows", "Las ventanas", "Les fenêtres", "Die Fenster", "Le finestre", "As janelas"],
  chimney: ["The chimney", "La chimenea", "La cheminée", "Der Schornstein", "Il camino", "A chaminé"], trunk: ["The trunk", "El tronco", "Le tronc", "Der Stamm", "Il tronco", "O tronco"],
  apples: ["The apples", "Las manzanas", "Les pommes", "Die Äpfel", "Le mele", "As maçãs"], body: ["The body", "El cuerpo", "Le corps", "Der Körper", "Il corpo", "O corpo"],
  tail: ["The tail", "La cola", "La queue", "Der Schwanz", "La coda", "O rabo"], fins: ["The fins", "Las aletas", "Les ailerons", "Die Flossen", "Le pinne", "As barbatanas"],
  bubbles: ["The bubbles", "Las burbujas", "Les bulles", "Die Blasen", "Le bolle", "As bolhas"], head: ["The head", "La cabeza", "La tête", "Der Kopf", "La testa", "A cabeça"],
  ears: ["The ears", "Las orejas", "Les oreilles", "Die Ohren", "Le orecchie", "As orelhas"], eyes: ["The eyes", "Los ojos", "Les yeux", "Die Augen", "Gli occhi", "Os olhos"],
  nose: ["The nose", "La nariz", "Le nez", "Die Nase", "Il naso", "O nariz"], mouth: ["The mouth", "La boca", "La bouche", "Der Mund", "La bocca", "A boca"],
  whiskers: ["The whiskers", "Los bigotes", "Les moustaches", "Die Schnurrhaare", "I baffi", "Os bigodes"], wheels: ["The wheels", "Las ruedas", "Les roues", "Die Räder", "Le ruote", "As rodas"],
  lights: ["The lights", "Las luces", "Les phares", "Die Lichter", "I fari", "Os faróis"], hull: ["The bottom of the boat", "El casco", "La coque", "Der Rumpf", "Lo scafo", "O casco"],
  mast: ["The mast", "El mástil", "Le mât", "Der Mast", "L'albero della barca", "O mastro"], sails: ["The sails", "Las velas", "Les voiles", "Die Segel", "Le vele", "As velas"],
  waves: ["The waves", "Las olas", "Les vagues", "Die Wellen", "Le onde", "As ondas"], hat: ["The hat", "El sombrero", "Le chapeau", "Der Hut", "Il cappello", "O chapéu"],
  arms: ["The arms and buttons", "Los brazos y los botones", "Les bras et les boutons", "Die Arme und die Knöpfe", "Le braccia e i bottoni", "Os braços e os botões"], window: ["The round window", "La ventana redonda", "Le hublot", "Das runde Fenster", "L'oblò", "A janela redonda"],
  flames: ["The flames", "Las llamas", "Les flammes", "Die Flammen", "Le fiamme", "As chamas"], wings: ["The big wings", "Las alas grandes", "Les grandes ailes", "Die großen Flügel", "Le ali grandi", "As asas grandes"],
  lower: ["The small wings", "Las alas pequeñas", "Les petites ailes", "Die kleinen Flügel", "Le ali piccole", "As asas pequenas"], spots: ["The spots", "Las manchas", "Les taches", "Die Punkte", "Le macchie", "As pintas"],
  feelers: ["The feelers", "Las antenas", "Les antennes", "Die Fühler", "Le antenne", "As antenas"],
};
/** Sentences; {0} and {1} are filled in. */
const SAY = {
  as: ["{0}, as in {1}.", "{0}, como en {1}.", "{0}, comme dans {1}.", "{0}, wie in {1}.", "{0}, come in {1}.", "{0}, como em {1}."],
  wrote: ["You wrote the letter {0}!", "¡Escribiste la letra {0}!", "Tu as écrit la lettre {0} !", "Du hast den Buchstaben {0} geschrieben!", "Hai scritto la lettera {0}!", "Você escreveu a letra {0}!"],
  counted: ["You wrote the number {0}!", "¡Escribiste el número {0}!", "Tu as écrit le chiffre {0} !", "Du hast die Zahl {0} geschrieben!", "Hai scritto il numero {0}!", "Você escreveu o número {0}!"],
  drew: ["You drew {0}!", "¡Dibujaste {0}!", "Tu as dessiné {0} !", "Du hast {0} gezeichnet!", "Hai disegnato {0}!", "Você desenhou {0}!"],
  letsDraw: ["Let's draw {0}.", "Vamos a dibujar {0}.", "On dessine {0}.", "Wir zeichnen {0}.", "Disegniamo {0}.", "Vamos desenhar {0}."],
  free: ["Draw anything you like.", "Dibuja lo que quieras.", "Dessine ce que tu veux.", "Zeichne, was du magst.", "Disegna quello che vuoi.", "Desenhe o que você quiser."],
  named: ["You wrote your name, {0}!", "¡Escribiste tu nombre, {0}!", "Tu as écrit ton nom, {0} !", "Du hast deinen Namen geschrieben, {0}!", "Hai scritto il tuo nome, {0}!", "Você escreveu seu nome, {0}!"],
  findLetter: ["Find the letter {0}.", "Busca la letra {0}.", "Trouve la lettre {0}.", "Finde den Buchstaben {0}.", "Trova la lettera {0}.", "Encontre a letra {0}."],
  thatLetter: ["That is the letter {0}. Try again.", "Esa es la letra {0}. Prueba otra vez.", "Ça, c'est la lettre {0}. Essaie encore.", "Das ist der Buchstabe {0}. Versuch es noch mal.", "Quella è la lettera {0}. Prova ancora.", "Essa é a letra {0}. Tente de novo."],
  findNumber: ["Where do you count {0}?", "¿Dónde cuentas {0}?", "Où en comptes-tu {0} ?", "Wo zählst du {0}?", "Dove ne conti {0}?", "Onde você conta {0}?"],
  thatNumber: ["Those are {0}. Try again.", "Ahí hay {0}. Prueba otra vez.", "Là, il y en a {0}. Essaie encore.", "Das sind {0}. Versuch es noch mal.", "Lì ce ne sono {0}. Prova ancora.", "Ali tem {0}. Tente de novo."],
  find: ["Find {0}.", "Busca {0}.", "Trouve {0}.", "Finde {0}.", "Trova {0}.", "Encontre {0}."],
  notThat: ["Not that one. Try again.", "Esa no es. Prueba otra vez.", "Pas celle-là. Essaie encore.", "Das ist es nicht. Versuch es noch mal.", "Non è quella. Prova ancora.", "Não é essa. Tente de novo."],
  findColor: ["Find the color {0}.", "Busca el color {0}.", "Trouve la couleur {0}.", "Finde die Farbe {0}.", "Trova il colore {0}.", "Encontre a cor {0}."],
  all: ["You found them all!", "¡Los encontraste todos!", "Tu as tout trouvé !", "Du hast alle gefunden!", "Li hai trovati tutti!", "Você encontrou todos!"],
};
const PRAISE = [["Well done!", "Beautiful!", "You did it!", "Great work!"], ["¡Muy bien!", "¡Qué bonito!", "¡Lo lograste!", "¡Buen trabajo!"], ["Bravo !", "C'est très beau !", "Tu as réussi !", "Bon travail !"], ["Sehr gut!", "Wie schön!", "Geschafft!", "Toll gemacht!"], ["Molto bene!", "Che bello!", "Ce l'hai fatta!", "Ottimo lavoro!"], ["Muito bem!", "Que lindo!", "Você conseguiu!", "Ótimo trabalho!"]];

const table = (rows, at) => Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, row[at]]));
/** All of it in one language. */
export function kidsWords(code = "en") {
  const at = Math.max(0, CODES.indexOf(code)), own = CODES[at], say = table(SAY, at);
  const letters = LETTERS[own].split("|").map(row => { const [letter, word, picture] = row.split(" ").map(part => part.replaceAll("_", " ")); return Object.freeze({ letter, word, picture }); });
  return Object.freeze({
    code: own, letters, numbers: NUMBERS[own].split(" "), praise: PRAISE[at], pictures: table(PICTURES, at), parts: table(PARTS, at),
    shapes: Object.fromEntries(Object.entries(SHAPES).map(([key, row]) => [key, { name: row[at][0], fact: row[at][1] }])),
    colors: Object.fromEntries(Object.entries(COLORS).map(([key, [paint, picture, mix, ...row]]) => [key, { paint, picture, mix, name: row[at][0], fact: row[at][1] }])),
    say: (key, ...gaps) => say[key].replace(/\{(\d)\}/g, (all, gap) => gaps[gap] ?? ""),
  });
}
/** The name on a card: "the circle" is "Circle" there. */
export function plainName(name) {
  const bare = name.replace(/^(?:the|an?|el|la|los|las|le|les|den|das|die|der|il|lo|gli|os?|as?|une?|una?|uno|eine?n?|um|uma) |^l'/i, "");
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}
