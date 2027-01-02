// PLANNED-3D-1: what stands beside an entry of the Calendar and a reminder.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dishThing, dishThings } from "../ui/dish-things.mjs";
import { foodThing, foodThings } from "../ui/food-things.mjs";
import { dressAnswer, movedThing, paidThing, plannedThings, sortThing, spentThing, thingFor, todoThing, toldThing } from "../ui/planned-things.mjs";

const at = path => new URL(`../ui/assets/${path}`, import.meta.url), thing = words => thingFor(words).replace(/^\.\/assets\/|\.webp$/g, "");

test("every thing a line names is there, and every picture made for it is named", () => {
  for (const name of plannedThings()) assert.ok(existsSync(at(`${name}.webp`)), name);
  const pieces = readFileSync(new URL("../release/abilities/pieces.py", import.meta.url), "utf8");
  for (const file of readdirSync(at("plan"))) { const name = file.replace(".webp", ""); assert.ok(plannedThings().includes(`plan/${name}`), file); assert.match(pieces, new RegExp(`\\ndef plan_${name}\\(`)); assert.ok(statSync(at(`plan/${file}`)).size < 8_000, file); }
});
test("plain entries get the thing they are about", () => {
  for (const [words, name] of Object.entries({
    "Dentist": "plan/tooth", "Teeth cleaning": "plan/tooth", "Mom's birthday": "plan/cake", "Pick up the birthday cake from the bakery": "plan/cake", "Call mom": "shelves/remind-call", "Call Bill": "shelves/remind-call", "Ring the plumber": "shelves/remind-call",
    "Lunch with Bill": "plan/plate", "Pay the rent": "shelves/bill-open", "Take the bread out": "shelves/bakery", "Take my pills": "track/medicine", "Walk the dog": "toys/dog", "Train to Boston": "toys/train", "Train for the marathon": "toys/shoe",
    "Book a flight": "toys/airplane", "Book a table": "plan/plate", "Return the library books": "signs/books", "Wash the car": "plan/car", "Do the laundry": "plan/wash", "Clean the garage": "plan/broom", "Pack for Rome": "plan/suitcase", "Pack lunch": "plan/plate",
    "Pick up the rings": "plan/rings", "Soccer practice": "now/soccer", "Interview at Acme": "plan/case", "Dr. Lee": "plan/care" })) assert.equal(thing(words), name, words);
});
test("the other languages of the app, with their accents", () => {
  for (const [words, name] of Object.entries({ "Zahnarzt": "plan/tooth", "Müll rausbringen": "link/bin", "Mama anrufen": "shelves/remind-call", "Médecin": "plan/care", "Payer le loyer": "shelves/bill-open", "Cumpleaños de Ana": "plan/cake", "Llamar a mamá": "shelves/remind-call", "Cena con Luca": "plan/plate", "Reunião": "plan/case", "Aniversário da Ana": "plan/cake" })) assert.equal(thing(words), name, words);
});
test("nothing stands beside a sad day, a matter of faith, or what no line knows", () => {
  for (const words of ["Dad's funeral", "Lunch after the funeral", "Chemo", "Court hearing", "Sunday mass", "Church picnic lunch", "Beerdigung Opa", "Knee pain check", "Run the report", "Spring break", "Sam leaves for camp", "Buy a frying pan", "Panel discussion", "Thesis", "", null]) assert.equal(thingFor(words), "", String(words));
});

test("a bill shows what it is for, in six languages, and an unknown name is an envelope", () => {
  const paid = words => paidThing(words).replace(/^\.\/assets\/|\.webp$/g, "");
  const WANT = { Rent: "toys/house", Electricity: "house/power", Water: "plan/tap", Internet: "plan/router", Phone: "near/phone", "Car insurance": "plan/car", "Home insurance": "now/shield", "Pet insurance": "toys/dog", "Health insurance": "now/heart", Netflix: "house/tvon", Spotify: "music/phones",
    "Xbox Game Pass": "plan/pad", iCloud: "weather/cloud", Gas: "plan/flame", "Gas station": "plan/flame", Gym: "track/exercise", Trash: "link/bin", "Credit card": "plan/card", "Student loan": "plan/cap", "Property tax": "toys/house", Taxes: "track/money", Dentist: "plan/tooth", "House cleaning": "plan/broom",
    Miete: "toys/house", Strom: "house/power", Autoversicherung: "plan/car", Hausratversicherung: "now/shield", Handyvertrag: "near/phone", Luz: "house/power", Alquiler: "toys/house", Loyer: "toys/house", "Électricité": "house/power", Affitto: "toys/house", Aluguel: "toys/house",
    Mom: "shelves/bill-open", "Jim's share": "shelves/bill-open", "Funeral fund": "shelves/bill-open", "": "shelves/bill-open" };
  for (const [words, want] of Object.entries(WANT)) assert.equal(paid(words), want, words);
  // In the calendar the same words are about the day, not the money.
  assert.equal(thing("Drink water"), "track/water");
});

test("a note in her memory shows what it is about, a sad one is a plain sheet", () => {
  const told = words => toldThing(words).replace(/^\.\/assets\/|\.webp$/g, "");
  const WANT = { "My name is Sam": "shelves/memory-name", "I prefer short answers": "shelves/memory-answers", "The wifi password is olive42": "plan/router", "The gate code is 4411": "shelves/lock-shield", "My dog is called Biscuit and he eats at 7": "toys/dog", "Dad's birthday is October 9": "plan/cake",
    "I am allergic to peanuts": "track/medicine", "The drill is in the garage": "shelves/memory-place", "My favorite color is green": "toys/shape_heart", "My sister lives in Denver": "signs/family", "Anna moved to Oslo": "toys/house", "Ich heiße Anna": "shelves/memory-name", "Mi hermana vive en Madrid": "signs/family",
    "My dad died in May": "near/paper", "I go to church on Sunday": "near/paper", "Blue is 12": "near/paper" };
  for (const [words, want] of Object.entries(WANT)) assert.equal(told(words), want, words);
});

test("somebody of the family comes last, and never beside a sad line", () => {
  assert.equal(thingFor("Grandma visits"), "./assets/signs/family.webp"); assert.equal(thingFor("Dad's birthday"), "./assets/plan/cake.webp");
  for (const words of ["Grandma's funeral", "Mom died a year ago", "Dad passed away"]) assert.equal(thingFor(words), "", words);
});
test("her answer about the owner's day shows what each line is about, other answers stay plain", () => {
  const list = lines => ({ dataset: {}, children: lines.map(textContent => ({ textContent, dataset: {}, style: { setProperty(name, value) { this[name] = value; } } })) });
  const dress = (source, lines) => { const ul = Object.assign(list(lines), { querySelector: () => null }); dressAnswer({ querySelector: () => null, querySelectorAll: () => [ul] }, source); return [ul.dataset.things, ...ul.children.map(item => item.style["--thing"]?.match(/assets\/(.+)\.webp/)[1] ?? "")]; };
  assert.deepEqual(dress("calendar", ["3 pm to 4 pm: Dentist", "all day: Blue"]), ["true", "plan/tooth", ""]);
  assert.deepEqual(dress("calendar", ["Today: until 3 pm and after 4 pm"]), [undefined, ""], "nothing known: the list stays as it is");
  assert.deepEqual(dress("bills", ["Rent: $1,200.00"]).slice(0, 1), ["true"]);
  assert.deepEqual(dress("list", ["milk", "apples"]), ["true", "food/milk", "toys/apple"]);
  assert.deepEqual(dress("now", ["Dentist"]), [undefined, ""]); assert.deepEqual(dress(undefined, ["Dentist"]), [undefined, ""]);
  // What goes into a dish, in whatever she writes, and nothing beside a list about something else.
  assert.deepEqual(dress(undefined, ["2 cups flour", "3 eggs", "1 tsp of love"]), ["true", "food/flour", "food/eggs", ""]);
  assert.deepEqual(dress(undefined, ["Milk", "Eggs"]), [undefined, "", ""]); assert.deepEqual(dress(undefined, ["Call Sam", "Buy milk", "Read a book"]), [undefined, "", "", ""]);
});

test("FOOD-3D-1: an ingredient is known in six languages, by its longest words, and each has its picture", () => {
  for (const thing of foodThings()) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing);
  const want = { flour: ["2 cups all-purpose flour", "250 g Mehl", "200 g de farine", "harina de trigo", "100 g di farina", "1 xícara de farinha de trigo"], eggs: ["2 large eggs, beaten", "3 Eier", "2 œufs", "2 huevos", "2 uova", "3 ovos"], garlic: ["3 cloves garlic, minced", "2 Knoblauchzehen", "2 gousses d’ail", "2 dientes de ajo", "1 spicchio d'aglio", "2 dentes de alho"],
    broth: ["1 1/2 cups chicken broth"], peanut_butter: ["2 tbsp peanut butter"], can: ["1 can (14 oz) diced tomatoes"], oil: ["1 EL Olivenöl", "2 tbsp olive oil"], bell: ["1 red bell pepper, diced"], salt: ["Salt and black pepper to taste", "sale q.b."], mince: ["1 lb ground beef"], eggplant: ["1 eggplant"], lemon: ["juice of 1 lemon"], butter: ["4 tbsp butter or oil"], roll: ["toilet paper", "Klopapier"], paper: ["paper towels"], wash: ["dish soap"], coffee: ["ground coffee"], tea: ["green tea bags"], wine: ["1/2 cup dry white wine"], vinegar: ["red wine vinegar"], petfood: ["dog food"], sugar: ["1 cup sugar"] };
  for (const [thing, lines] of Object.entries(want)) for (const line of lines) assert.equal(foodThing(line), `./assets/food/${thing}.webp`, line);
  for (const line of ["painkillers", "school shoes", "a cool jacket", "Dinner with Sam", "garage sale", ""]) assert.equal(foodThing(line), "", line);
  assert.equal(foodThing("asparagus"), "./assets/shelves/produce.webp"); assert.equal(foodThing("asparagus", false), "");
});

test("SPENT-3D-1: what money went to, what was done and what is left to do have their thing", () => {
  for (const [words, thing] of [["gas", "map/fuel"], ["lunch", "plan/plate"], ["eating out", "plan/plate"], ["coffee", "food/coffee"], ["electric bill", "house/power"], ["shoes", "toys/shoe"], ["groceries", "shelves/produce"], ["movie tickets", "plan/ticket"], ["pizza", "food/pizza"], ["Uber", "plan/car"], ["a thingamajig", "map/bag"]]) assert.match(spentThing(words), new RegExp(`/${thing}\\.webp$`), `${words}: ${spentThing(words)}`);
  assert.equal(spentThing("funeral flowers"), ""); assert.match(movedThing("running"), /shoe/); assert.match(movedThing("yoga"), /exercise/);
  for (const sort of ["Food", "Getting around", "Home and bills", "Health", "Fun and gifts", "Clothes", "Other"]) assert.ok(existsSync(new URL(`../ui/${sortThing(sort).slice(2)}`, import.meta.url)), sort);
  assert.match(todoThing("call the plumber"), /remind-call/); assert.match(todoThing("buy milk"), /milk|produce/); assert.equal(todoThing("think about it"), "");
});

test("DISH-3D-1: a recipe shows the dish it makes, in six languages, and a dish no line knows shows nothing wrong", () => {
  for (const dish of dishThings()) assert.ok(existsSync(at(`dishes/${dish}.webp`)), dish);
  assert.deepEqual(readdirSync(at("dishes")).map(file => file.slice(0, -5)).sort(), dishThings().sort(), "every picture is used");
  const want = { soup: ["Tomato soup", "Chicken noodle soup", "Kartoffelsuppe", "Soupe à l'oignon", "Sopa de tomate", "Zuppa di pomodoro"], stew: ["Beef stew", "Linseneintopf", "Ratatouille"], chili: ["Chili con carne", "Feijoada"], curry: ["Chicken curry with rice", "Kichererbsencurry"], stirfry: ["Chicken stir-fry", "Stir-fried noodles"],
    pancakes: ["Fluffy pancakes for four", "Pfannkuchen", "Crêpes", "Panquecas"], waffles: ["Belgian waffles", "Gaufres"], pasta: ["Spaghetti carbonara", "Pasta with tomato sauce", "Pâtes au pesto"], mac: ["Mac and cheese", "Käsespätzle"], lasagna: ["Lasagna", "Lasagne", "Shepherd's pie"], pizza: ["Pizza Margherita"], tacos: ["Fish tacos", "Bean burritos"],
    burger: ["Cheeseburger", "Hamburguesas"], sandwich: ["Grilled cheese", "Club sandwich"], sushi: ["Sushi rolls"], salad: ["Caesar salad", "Kartoffelsalat", "Ensalada mixta", "Chicken salad"], cookies: ["Chocolate chip cookies", "Brownies"], muffins: ["Blueberry muffins"], pie: ["Apple pie", "Quiche Lorraine"], bread: ["Banana bread", "Sauerteigbrot"],
    cake: ["Chocolate cake", "Schokoladenkuchen", "Gâteau au chocolat", "Tiramisu"], eggs: ["Scrambled eggs", "Omelette"], porridge: ["Oatmeal with berries", "Haferbrei"], drink: ["Strawberry smoothie"], fish: ["Baked salmon", "Lachs mit Zitrone"], roast: ["Roast chicken", "Brathähnchen", "Poulet rôti"], steak: ["Steak with potatoes", "Wiener Schnitzel"] };
  for (const [dish, names] of Object.entries(want)) for (const name of names) assert.equal(dishThing(name), `./assets/dishes/${dish}.webp`, name);
  for (const name of ["Hummus", "Pizza dough", "Taco seasoning", "Salad dressing", "Something new", ""]) assert.equal(dishThing(name), "", name);
});

test("names to choose from hang as tags, every other list stays a list (NAME-TAG-1)", () => {
  const tagged = (asked, lines, source) => { const on = []; const ul = { dataset: {}, classList: { add: name => on.push(name) }, querySelector: () => null, children: lines.map(textContent => ({ textContent, dataset: {}, style: { setProperty() {} }, querySelector: () => null })) };
    dressAnswer({ dataset: {}, querySelector: () => null, querySelectorAll: look => look.startsWith("ul") ? [ul] : [], textContent: lines.join(" "), children: [] }, source, words => words, { asked: () => ({ text: asked }) }); return on.includes("name-tags"); };
  assert.equal(tagged("give me dog name ideas", ["Rusty", "Sir Barks", "Luna"]), true); assert.equal(tagged("what should I call my boat", ["Blue Wren", "Salty", "Second Wind"]), true);
  assert.equal(tagged("what do I need for camping", ["Tent", "Lamp", "Rope"]), false, "not asked for names"); assert.equal(tagged("give me dog name ideas", ["Rusty", "Luna"]), false, "two are no choice");
  assert.equal(tagged("give me dog name ideas", ["Rusty: a red dog", "Luna: a pale one", "Max: any dog"]), false, "a name with its reason stays a line");
});

test("HABIT-THING-1: every habit has a picture that is there, and it is the right one", async () => {
  const { habitThing } = await import("../ui/planned-things.mjs"), { existsSync } = await import("node:fs");
  for (const [name, file] of Object.entries({ "Drink water": "track/water", "Read a little": "signs/books", "Go for a walk": "toys/shoe", Stretch: "track/exercise", Floss: "plan/tooth", "Go to bed on time": "track/sleep", "Wake up at 6": "house/alarm", Meditate: "signs/water", "Write in my journal": "track/journal", "No sugar": "shelves/snacks", "Save money": "track/money", "Practice the guitar": "sounds/guitar", "Play the piano": "music/piano", "Walk the dog": "toys/dog", Yoga: "track/exercise", Zzyzx: "toys/shape_star" })) {
    assert.equal(habitThing(name), `./assets/${file}.webp`, name); assert.ok(existsSync(new URL(`../ui/assets/${file}.webp`, import.meta.url)), file);
  }
});
