// COOK-1: reading a recipe, what each step needs, and what is said with floury hands.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { scaleRecipe } from "../ui/recipe-scale.mjs";
import { AFTERWARDS, kitchenLine, kitchenPrompt, whenDone } from "../ui/cook-view.mjs";
import { RECIPE_AGAIN, RECIPE_WAY, amountOf, askForChange, askForRecipe, asksForRecipe, changesRecipe, clock, cookWords, dishOf, dishSaid, isForHer, onlyIngredients, parseCookRequest, fitsDish, readRecipe, recipeAmong, soundAmounts, timerName, timesIn } from "../ui/cook.mjs";

// As her real 4B writes it.
const COOKIES = `Sugar Cookie
Serves 12
Ingredients:
*   1 ½ cups unsalted butter, softened
*   1 cup granulated sugar
*   1 egg
*   1 teaspoon vanilla extract
*   2 ¼ cups all-purpose flour
*   ½ teaspoon baking powder
*   ¼ teaspoon salt

Instructions:
1.  Preheat your oven to 350°F (175°C) and line a baking sheet with parchment paper.
2.  Beat the softened butter and granulated sugar together until the mixture is light and fluffy.
3.  Add the egg and vanilla extract to the butter mixture and beat until fully combined.
4.  Whisk the flour, baking powder, and salt together in a separate bowl.
5.  Gradually add the dry ingredients to the wet ingredients, mixing just until the dough comes together.
6.  Bake for 9 to 11 minutes, or until the edges are golden brown.
7.  Let the cookies cool on the baking sheet for 5 minutes before moving them to a wire rack.`;

test("a recipe as she writes it", () => {
  const r = readRecipe(COOKIES, "sugar cookie recipe"); assert.equal(r.title, "Sugar Cookie"); assert.equal(r.serves, 12); assert.equal(r.needs.length, 7); assert.equal(r.steps.length, 7);
  assert.deepEqual(r.steps.map(step => step.uses.length), [0, 2, 2, 3, 0, 0, 0], "a baking sheet is no baking powder, and nothing is named twice");
  assert.deepEqual(r.steps[1].uses, ["1 ½ cups unsalted butter, softened", "1 cup granulated sugar"]);
  assert.deepEqual(r.steps[5].times, [{ label: "9 to 11 minutes", ms: 540_000 }], "she looks at the early end");
  assert.equal(timerName(r.steps[5], r.needs, "9 to 11 minutes", r.title), "baking"); assert.equal(timerName(r.steps[6], r.needs, "5 minutes", r.title), "cookies");
});

test("recipes in the other shapes they come in", () => {
  const web = readRecipe(`# Classic Beef Lasagna Recipe (Serves 6)\n\nA family favorite.\n\n## Ingredients\n\n**For the sauce:**\n- 1 lb ground beef\n- 1 onion, diced\n- 24 oz jar marinara sauce\n\n**For the cheese layer:**\n- 15 oz ricotta\n- 1 egg\n\n## Instructions\n\n### Step 1: Make the sauce\n- Brown the beef with the onion over medium heat for 8 minutes.\n- Stir in the marinara and simmer for 1 hour 15 minutes.\n\n### Step 2: Mix the cheese\nStir the ricotta and the egg together.\n\n### Step 3: Bake\nBake at 375°F for 45 minutes. Let it rest for 15 minutes.\n\n## Tips\n1. Make it a day ahead.\n2. Freeze what is left.`);
  assert.equal(web.title, "Classic Beef Lasagna"); assert.equal(web.serves, 6); assert.equal(web.needs.length, 5); assert.equal(web.steps.length, 3);
  assert.equal(web.steps[0].text, "Brown the beef with the onion over medium heat for 8 minutes. Stir in the marinara and simmer for 1 hour 15 minutes."); assert.equal(web.steps[0].name, "Make the sauce"); assert.deepEqual(web.steps[0].times.map(time => time.ms), [480_000, 4_500_000]);
  assert.deepEqual(web.steps[2].times.map(time => timerName(web.steps[2], web.needs, time.label, web.title)), ["baking", "resting"]);
  const bold = readRecipe(`**Garlic Shrimp**\n\n**Ingredients:**\n1. 1 lb shrimp\n2. 4 cloves garlic\n3. 2 tbsp butter\n\n**Directions:**\n1. **Prep:** Peel the shrimp and mince the garlic.\n2. **Melt the butter:** Melt the butter in a pan over medium heat.\n3. **Cook:** Cook the shrimp for 2 minutes per side.`);
  assert.deepEqual([bold.title, bold.needs.length, bold.steps.length], ["Garlic Shrimp", 3, 3]); assert.equal(bold.steps[1].text, "Melt the butter in a pan over medium heat."); assert.equal(bold.steps[1].name, "", "the name said the same");
  const pasted = readRecipe("Grandma's pancakes\nIngredients: 2 cups flour, 2 eggs, 1 1/2 cups milk\nMix the flour, the eggs and the milk.\nFry them in butter for 2 minutes on each side.", "cook this with me");
  assert.equal(pasted, null, "no steps to be sure of");
  const lines = readRecipe("Grandma's pancakes\n\nIngredients:\n- 2 cups flour\n- 2 eggs\n- 1 1/2 cups milk\n\nMethod:\nMix the flour, the eggs and the milk.\nFry them in butter for 2 minutes on each side.");
  assert.deepEqual([lines.title, lines.steps.length], ["Grandma's pancakes", 2]);
  // A long step becomes two that fit on the screen.
  const long = readRecipe(`Ingredients:\n- 1 chicken\n- 2 lbs potatoes\n- 3 carrots\n\nSteps:\n1. Preheat the oven to 425°F and put a rack in the lower third. Pat the chicken dry with paper towels and rub it with oil, salt and pepper on all sides. Cut the potatoes and the carrots into pieces of about an inch and put them into a large roasting pan. Roast for 1 hour and 10 minutes.\n2. Let it rest for 10 minutes and serve.`, "how do I make roast chicken for 4?");
  assert.equal(long.title, "Roast chicken"); assert.equal(long.steps.length, 3); assert.ok(long.steps.every(step => step.text.length < 260)); assert.equal(long.steps[1].times[0].ms, 4_200_000);
  for (const other of ["", "Prepare the meat sauce by browning beef, then bake at 375°F for 45 minutes.", "1. Open Settings.\n2. Choose Sound.\n3. Pick your speaker.", "Ingredients of a good speech:\n- a story\n- a joke\n\nSteps:\n1. Write it.\n2. Read it aloud.", "Monday: tacos\nTuesday: soup"]) assert.equal(readRecipe(other), null, other);
});

test("the times in a step", () => {
  const ms = text => timesIn(text).map(time => time.ms / 60_000);
  assert.deepEqual(ms("Bake for 25-30 minutes."), [25]); assert.deepEqual(ms("Cook four to five minutes, flip and cook 2 more minutes."), [4]); assert.deepEqual(ms("Simmer for an hour and a half."), [90]); assert.deepEqual(ms("Simmer 1 to 1 1/2 hours."), [60]);
  assert.deepEqual(ms("Toast for 30 seconds."), [.5]); assert.deepEqual(ms("Baste every 20 minutes."), []); assert.deepEqual(ms("Uncover for the last 10 minutes."), []); assert.deepEqual(ms("Keeps for 3 days."), []); assert.deepEqual(ms("Heat the oven to 375°F."), []);
  assert.equal(clock(1_200_000), "20:00"); assert.equal(clock(3_905_000), "1:05:05"); assert.equal(clock(-5), "0:00");
});

test("with floury hands", () => {
  const does = (words, want) => { for (const said of words) assert.deepEqual(cookWords(said), want, said); };
  does(["next", "Next step.", "okay next", "what's next?", "done", "Athena, next please", "I'm done with that", "got it", "go on", "that's done", "ok, what now?"], { do: "next" });
  does(["go back", "previous step", "back", "back one step"], { do: "back" });
  does(["say that again", "repeat", "repeat the step please", "what was that?", "sorry?", "again"], { do: "again", aloud: true }); does(["what do I do now", "what should I do here"], { do: "again", aloud: false }); does(["what step are we on", "where am I"], { do: "where" });
  does(["step 3", "go to step three", "go back to step 3"], { do: "to", at: 3 }); does(["start over"], { do: "to", at: 1 });
  does(["ingredients", "show me the ingredients", "what do I need?"], { do: "needs" });
  does(["start the timer", "timer", "set the timer please", "time it"], { do: "timer" }); does(["set a timer for 10 minutes", "10 minute timer"], { do: "timer", ms: 600_000 }); does(["set a 12 minute timer for the rice", "set a timer for 12 minutes for the rice"], { do: "timer", ms: 720_000, name: "rice" }); does(["start a timer for the rice"], { do: "timer", name: "rice" });
  does(["how much time is left?", "how long left", "how much longer", "how long until it's done", "how much time left on the timer", "check the timer"], { do: "left", timer: true }); does(["how long", "how long on each side", "how many minutes"], { do: "left", timer: false });
  does(["two more minutes", "give it 2 more minutes", "another 2 minutes", "add two minutes"], { do: "more", ms: 120_000 });
  does(["stop the timer", "turn off the alarm", "stop that beeping"], { do: "quiet" });
  does(["how much butter?", "how much butter do I need", "how much butter goes in", "how much butter was it again"], { do: "amount", what: "butter" }); does(["how many eggs"], { do: "amount", what: "eggs" });
  does(["wait", "hold on", "one second"], { do: "wait" }); does(["stop cooking", "we're done cooking"], { do: "close" });
  for (const said of ["can I use oil instead of butter", "is it supposed to be this thick", "did you feed the dog", "pass me the salt", "", "the next door neighbor called"]) assert.equal(cookWords(said), null, said);
  for (const said of ["can I use oil instead of butter", "is it supposed to be this thick", "it's too salty", "I don't have baking powder", "Athena the sauce", "why is it lumpy?", "Do you think it's done?", "Is it done?", "Athena, are you there?", "What can I use instead?"]) assert.ok(isForHer(said), said);
  for (const said of ["did you feed the dog", "pass me the salt", "dinner in ten minutes everyone", "mom called", "Honey, did you feed the dog?", "Who wants juice?", "Where's my phone?", "Do you want cheese on yours?", "Are you coming?"]) assert.ok(!isForHer(said), said);
});

test("how much of it", () => {
  const { needs } = readRecipe(COOKIES); assert.deepEqual(amountOf("butter", needs), ["1 ½ cups unsalted butter, softened"]); assert.deepEqual(amountOf("the sugar", needs), ["1 cup granulated sugar"]); assert.deepEqual(amountOf("vanilla", needs), ["1 teaspoon vanilla extract"]); assert.deepEqual(amountOf("eggs", needs), ["1 egg"]); assert.deepEqual(amountOf("milk", needs), []);
});

test("asking to cook, in people's own words", () => {
  for (const said of ["cook with me", "cook this with me", "let's cook", "let's cook it", "ok let's cook this together", "help me cook this", "walk me through the recipe", "cook mode", "start cooking", "can you cook with me"]) assert.deepEqual(parseCookRequest(said), { do: "cook" }, said);
  for (const said of ["let's make it", "make this with me", "walk me through it", "great, let's make that", "one step at a time please"]) assert.deepEqual(parseCookRequest(said), { do: "cook", loose: true }, said);
  for (const [said, dish] of [["cook pancakes with me", "pancakes"], ["bake a chocolate cake with me", "chocolate cake"], ["let's make chicken soup together with me", "chicken soup"], ["walk me through making lasagna", "lasagna"], ["help me cook salmon step by step", "salmon"], ["make some guacamole with me", "guacamole"]]) assert.deepEqual(parseCookRequest(said), { do: "cook", dish }, said);
  for (const said of ["make a plan with me", "write a story with me", "make a budget step by step", "walk me through making a budget", "how do i cook rice", "how long do i cook a ham", "what should i cook tonight", "cook", "she is a good cook", "make it shorter", "let's play chess", "make me a tip calculator", "walk me through the setup"]) assert.equal(parseCookRequest(said), null, said);
});

test("a question for one recipe gets the whole recipe", () => {
  for (const said of ["recipe for fluffy pancakes", "how do i make lasagna", "sugar cookie recipe", "easy salmon recipe for 2", "how do I glaze a ham for christmas dinner", "how to make mashed potatoes for 9", "give me a chili recipe", "how do you make gravy from scratch"]) assert.ok(asksForRecipe(said), said);
  for (const said of ["how do i make money", "how do i make friends", "how do i make a table in word", "5 dinner recipes", "recipe ideas for chicken", "how long do i cook a turkey", "what can i make with chicken", "how do i make coffee stains go away", "save this recipe", "print the recipe", "this recipe says 2 eggs but i have 1", "find me a recipe online", "how do i make a fire", "how much rice for 4"]) assert.ok(!asksForRecipe(said), said);
  assert.equal(askForRecipe("recipe for pancakes"), `recipe for pancakes\n\n${RECIPE_WAY}`); assert.ok(askForRecipe("Rezept für Pfannkuchen", "Deutsch").endsWith(" Write all of it in Deutsch."));
  assert.equal(dishOf("how do I make mashed potatoes for 9 people?"), "Mashed potatoes"); assert.equal(dishOf("easy sugar cookie recipe please"), "Sugar cookie"); assert.equal(dishOf("what's the weather"), "");
});

test("the recipe that is meant is the newest one that fits, with the amounts of the last count", () => {
  const recipe = (name, thing) => `## ${name}\n\nServes 4\n\n**Ingredients**\n- 2 cups ${thing}\n- 1 cup milk\n- 2 eggs\n\n**Instructions**\n1. Whisk the ${thing}, milk and eggs.\n2. Cook in a hot pan for 2 minutes.`;
  const said = (role, content, source) => ({ role, content, ...(source ? { source } : {}) });
  const chat = [said("user", "recipe for pancakes"), said("assistant", recipe("Fluffy pancakes", "flour")), said("user", "and crepes?"), said("assistant", recipe("Thin crepes", "flour")), said("user", "thanks"), said("assistant", "You are welcome.")];
  assert.equal(recipeAmong(chat).title, "Thin crepes"); assert.equal(recipeAmong(chat, { dish: "pancakes" }).title, "Fluffy pancakes"); assert.equal(recipeAmong(chat, { dish: "waffles" }), null);
  // "Let's make it" means the last answer or nothing.
  assert.equal(recipeAmong(chat, { only: true }), null); assert.equal(recipeAmong(chat.slice(0, 4), { only: true }).title, "Thin crepes");
  // What the app worked out for two people goes with the steps of the recipe.
  const half = recipeAmong([...chat.slice(0, 2), said("user", "make that for 2 people"), said("assistant", "For 2 people instead of 4, that is half the amounts:\n\n- 1 cup flour\n- 1/2 cup milk\n- 1 egg\n\nThe steps stay the same.", "exact")], { only: true });
  assert.deepEqual(half.needs, ["1 cup flour", "1/2 cup milk", "1 egg"]); assert.equal(half.serves, 2); assert.equal(half.from, 4); assert.deepEqual(half.steps[0].uses, half.needs);
  // Pasted by the owner.
  assert.equal(recipeAmong([said("user", recipe("Grandma's pancakes", "flour"))]).title, "Grandma's pancakes");
  assert.equal(recipeAmong([said("assistant", "1. Buy milk\n2. Buy eggs")]), null); assert.equal(recipeAmong([]), null);
  assert.ok(fitsDish("Fluffy buttermilk pancakes", "pancakes")); assert.ok(!fitsDish("Garlic bread", "banana bread")); assert.ok(!fitsDish("Garlic bread", ""));
});

test("in the other languages of her menus: the headings, the minutes and the words that matter most", () => {
  const german = readRecipe("## Pfannkuchen\nFür 4 Personen.\n\n**Zutaten:**\n- 1 Tasse Mehl (Type 405)\n- 3 Eier\n- 500 ml Milch, lauwarm\n\n**Zubereitung:**\n1. Mehl, Eier und Milch glatt rühren.\n2. Den Teig 20 Minuten ruhen lassen.\n3. Jede Seite 2 bis 3 Minuten backen.", "Rezept für Pfannkuchen");
  assert.equal(german.title, "Pfannkuchen"); assert.equal(german.serves, 4); assert.equal(german.steps.length, 3); assert.deepEqual(german.steps[0].uses, german.needs); assert.equal(german.steps[1].times[0].ms, 1_200_000); assert.equal(german.steps[2].times[0].ms, 120_000);
  assert.ok(readRecipe("**Ingrédients**\n- 4 œufs\n- 10 g de beurre\n\n**Préparation**\n1. Battre les œufs.\n2. Cuire 5 minutes."));
  for (const [said, what] of [["Weiter.", "next"], ["Siguiente", "next"], ["étape suivante", "next"], ["Zurück", "back"], ["Nochmal", "again"], ["Avvia il timer", "timer"]]) assert.equal(cookWords(said)?.do, what, said);
  assert.ok(asksForRecipe("Rezept für Pfannkuchen")); assert.deepEqual(parseCookRequest("Koche das mit mir"), { do: "cook" }); assert.deepEqual(parseCookRequest("Cocina una tortilla conmigo"), { do: "cook", dish: "una tortilla" });
  assert.deepEqual(parseCookRequest("Cook with me: Pancakes for four"), { do: "cook", dish: "Pancakes for four" }); assert.deepEqual(parseCookRequest("cook some chili with me for dinner"), parseCookRequest("cook chili with me"));
});

test("an answer to What are we cooking", () => {
  for (const [said, dish] of [["Chili.", "Chili"], ["Let's make chicken soup", "chicken soup"], ["um, maybe some banana bread", "banana bread"], ["I want to bake cookies", "cookies"], ["Cook lasagna with me", "lasagna"], ["how do i make pancakes?", "Pancakes"], ["bibimbap", "bibimbap"]]) assert.equal(dishSaid(said).toLowerCase(), dish.toLowerCase(), said);
  for (const said of ["Who wants juice?", "Honey, did you feed the dog?", "I have to be at the school before four o'clock today", ""]) assert.equal(dishSaid(said), "", said);
});

test("a rest before serving is a time to wait, and minutes before the end are not", () => {
  assert.equal(timesIn("Take it off the heat and let it rest for 2 minutes before serving.")[0].ms, 120_000);
  assert.deepEqual(timesIn("Add the cheese 10 minutes before it is done."), []);
});

test("whether meat is done comes from the chart", () => {
  const needs = ["1 lb ground beef", "2 cups chicken broth", "4 tortillas"];
  assert.equal(whenDone("how do I know the meat is done?", needs), "Done at 160°F (71°C) in the middle."); assert.equal(whenDone("is it still pink", ["2 chicken breasts"]), "Done at 165°F (74°C) in the middle.");
  assert.equal(whenDone("is the salmon done", ["2 salmon fillets", "1 lb shrimp", "2 pork chops"]), "Done at 145°F (63°C) in the middle."); assert.match(whenDone("when is it safe to eat", ["2 salmon fillets", "2 pork chops"]), /^Fish: done at 145.*Pork chops and roasts: done at 145.*rest for 3 minutes\.$/);
  for (const [question, things] of [["how hot should the pan be", needs], ["is the pasta done", needs], ["is it done", ["2 cups flour", "1 egg"]], ["can I use turkey instead", needs]]) assert.equal(whenDone(question, things), "", question);
  const asked = kitchenPrompt({ title: "Tacos", serves: 4, needs, steps: [{ text: "Brown the beef." }] }, 1, "is this too hot?"); assert.match(asked, /I am at step 1\.\nSafe to eat at: Ground meat and sausage: 160°F/); assert.doesNotMatch(asked, /165/);
  assert.match(kitchenPrompt({ title: "Tacos", needs, steps: [] }, 0, "can I use ground turkey instead?"), /Ground poultry: 165°F/);
});

// On a real PC the three spoons of sugar of a recipe stood in no step.
test("what the list asks for and no step uses is said", () => {
  const recipe = first => readRecipe(`## Fluffy pancakes\n\n**Ingredients**\n- 2 cups all-purpose flour\n- 3 tablespoons granulated sugar\n- 1 tbsp baking powder\n- 1 3/4 cups milk\n- 2 large eggs\n- 1 tsp vanilla (optional)\n- Butter for the pan\n\n**Instructions**\n1. ${first}\n2. Beat the milk and eggs in a second bowl.\n3. Bake it in the pan for 2 minutes.`).unsaid;
  assert.deepEqual(recipe("Whisk the flour and baking powder in a bowl."), ["granulated sugar"]); assert.deepEqual(recipe("Whisk the flour in a bowl."), ["granulated sugar", "baking powder"]);
  // Said by another name, or together: nothing to say.
  for (const step of ["Whisk the flour, sugar and baking powder.", "Whisk the dry ingredients.", "Whisk everything but the milk.", "Whisk the flour and the rest of the dry things."]) assert.equal(recipe(step), undefined, step);
});

test("nothing seasoned by the pinch is measured by the cup", () => {
  // The lasagna her small model wrote on a real PC, as it stood in the answer.
  const lasagna = "# Classic Lasagna\nServes: 8\n\n**Ingredients**\n- 1 lb ground beef\n- 1 cup mozzarella cheese\n- 1/2 cup fresh oregano\n- 1/2 cup butter\n- 1/2 cup milk\n- 1/2 cup salt\n- 1/2 cup pepper\n\n**Instructions**\n1. Brown the beef over medium heat for 8 minutes.\n2. Stir in 1/2 cup milk, 1/2 cup butter, 1/2 cup salt, 1/2 cup pepper, 1/2 cup white wine and 2 cloves garlic.\n3. Bake at 375°F for 45 minutes.";
  const sound = soundAmounts(lasagna);
  assert.match(sound, /^- Salt to taste$/m); assert.match(sound, /^- Pepper to taste$/m);
  assert.match(sound, /^2\. Stir in 1\/2 cup milk, 1\/2 cup butter, salt to taste, pepper to taste, 1\/2 cup white wine and 2 cloves garlic\.$/m);
  assert.doesNotMatch(sound, /cup (?:salt|pepper)/);
  assert.equal(sound.replace(/^- (Salt|Pepper) to taste$/gm, (all, name) => `- 1/2 cup ${name.toLowerCase()}`).replace("salt to taste, pepper to taste", "1/2 cup salt, 1/2 cup pepper"), lasagna, "nothing else is touched");
  for (const [said, kept] of [["- 1 cup kosher salt", "- Kosher salt to taste"], ["- ½ cup salt", "- Salt to taste"], ["- A cup of salt", "- Salt to taste"], ["- 1 1/2 cups sea salt", "- Sea salt to taste"],
    ["- 1/2 cup of ground black pepper", "- Ground black pepper to taste"], ["- 1/2 cup dried oregano", "- Dried oregano to taste"], ["- 1/2 cup ground cinnamon", "- Ground cinnamon to taste"]])
    assert.equal(soundAmounts(said), kept, said);
  // What a cup is right for, and what "to taste" would be wrong for.
  for (const stays of ["- 1/2 cup butter", "- 1 cup salted butter", "- 2 cups unsalted butter", "- 1 cup chopped red pepper", "- 2 cups bell peppers", "- 2 cups pepper jack cheese", "- 1 cup peppercorns", "- 1/2 cup fresh oregano",
    "- 1/2 cup basil", "- 1/4 cup chili powder", "- 1/4 cup dried oregano", "- 1 tsp salt", "- 2 tablespoons salt", "- 1/8 cup salt", "- 1 cup salt water", "- 1/2 cup cinnamon sugar", "- 1/2 cup cumin seeds", "- 1 cup vanilla yogurt", "- 1 cup baking soda",
    "- Salt and black pepper to taste", "1 Tasse Salz"])
    assert.equal(soundAmounts(stays), stays, stays);
  // A brine takes its salt by the cup; its pepper still does not.
  assert.equal(soundAmounts("# Turkey brine\n- 1 cup kosher salt\n- 1/2 cup pepper"), "# Turkey brine\n- 1 cup kosher salt\n- Pepper to taste");
  // While she writes, an amount at the very end waits: it may go on as "salted butter".
  assert.equal(soundAmounts("- 1/2 cup salt", { done: false }), "- 1/2 cup salt");
  assert.equal(soundAmounts("- 1/2 cup salt\n- 1", { done: false }), "- Salt to taste\n- 1");
  assert.equal(soundAmounts("- 1/2 cup salted butter", { done: false }), "- 1/2 cup salted butter");
  // The kitchen cooks from the sound recipe, also when the answer in the chat is an older one.
  const cooked = readRecipe(lasagna, "recipe for lasagna");
  assert.ok(cooked.needs.includes("Salt to taste") && cooked.needs.includes("Pepper to taste"), cooked.needs.join(" | "));
  assert.ok(!cooked.steps.some(step => /cup (?:salt|pepper)/.test(step.text)));
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /if\(state\.progress\.recipe\)\{state\.progress\.raw=\(state\.progress\.raw\?\?""\)\+event\.text;state\.progress\.draft=soundAmounts\(state\.progress\.raw,\{done:false\}\);\}/, "what is shown and read aloud while she writes is sound too");
  assert.match(app, /if\(recipeAsked&&answer\.content\)answer=\{\.\.\.answer,content:soundAmounts\(answer\.content\)\};/);
});

test("a change to the recipe she just wrote asks for the whole recipe again", () => {
  // RECIPE-CHANGE-1, found on a real PC: "add blueberries" got a sentence, and the kitchen opened the recipe without them.
  for (const said of ["add blueberries", "Add blueberries to it.", "can you add blueberries?", "could you add some chocolate chips please", "ok, add a banana", "make it vegan", "can you make it gluten-free?", "make it without eggs", "make the pancakes with blueberries", "use honey instead of sugar", "use oat milk instead", "leave out the nuts", "skip the onions", "replace the butter with oil", "swap the milk for almond milk", "with blueberries", "without eggs please", "make it spicier", "then make it with blueberries", "I'd like you to add blueberries", "write it again with less sugar", "make that dairy free"]) assert.ok(changesRecipe(said), said);
  // Her lists, her reminders and plain questions are something else.
  for (const said of ["add milk to my shopping list", "add it to my notes", "add a timer for 10 minutes", "skip that", "remove it", "add that", "how long does it take", "can I use honey instead of sugar?", "what can I use instead of eggs", "what about blueberries?", "why add the salt last?", "is it vegan?", "thanks", "no thanks", "with pleasure", "without a doubt", "cook it with me", "then cook it with me", "make it bigger", "make me a sandwich", "tell me a joke", "save it as a word file", "remove the reminder for tomorrow", "", "add " + "very ".repeat(40) + "ripe bananas"]) assert.ok(!changesRecipe(said), said);
  assert.equal(askForChange("add blueberries"), `add blueberries\n\n${RECIPE_AGAIN}`); assert.ok(askForChange("mit Blaubeeren", "Deutsch").endsWith(" Write all of it in Deutsch."));
  // "Then" was missing, so her model answered "then cook it with me" and no kitchen opened.
  for (const said of ["then cook it with me", "Then cook it with me.", "ok then cook it with me", "great, then let's cook it", "well, cook that with me", "thank you, now cook it with me", "and then cook this with me"]) assert.deepEqual(parseCookRequest(said), { do: "cook" }, said);
  assert.deepEqual(parseCookRequest("then make it with me"), { do: "cook", loose: true }); assert.deepEqual(parseCookRequest("then bake cookies with me"), { do: "cook", dish: "cookies" });
  for (const said of ["then make it with blueberries", "then what", "and then?"]) assert.equal(parseCookRequest(said), null, said);
  // In the app only after a recipe, and it switches off what a recipe switches off.
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(appJs, /const recipeChanged=!recipeWanted&&[^;]{0,120}changesRecipe\(question\)&&!!recipeAmong\(baseMessages,\{only:true\}\);/);
  assert.match(appJs, /views=offers\.views&&!toList&&!toWord&&!recipeAsked/);
});

test("WHOLE-RECIPE-1: a list without steps is noticed, a whole recipe and a plain answer are not", () => {
  const list = "**Pancakes**\nServes 4\n\n**Ingredients**\n- 2 cups flour\n- 1 cup milk\n- 2 tbsp sugar\n- 2 cups flour\n- 1 cup milk\n- 2 tbsp sugar";
  assert.equal(onlyIngredients(list), true);
  assert.equal(onlyIngredients(`${list}\n\n**Instructions**`), true);
  assert.equal(onlyIngredients(`${list}\n\nEnjoy!`), true);
  for (const whole of [`${list}\n\n**Instructions**\n1. Whisk the flour, sugar and milk.\n2. Fry.`, `${list}\n\n**Zubereitung**\n**1.** Mehl mit Milch verrühren.`.replace("**1.** ", "1) "),
    `${list}\n\nWhisk everything together in a bowl, then fry it on both sides.`, `${list}\n\n- Whisk the flour and the sugar with the milk until smooth.`,
    "I don't know that dish.", "1. Mix.\n2. Bake.", ""]) assert.equal(onlyIngredients(whole), false, whole);
  assert.equal(onlyIngredients("Pancakes\nIngredients\n1 cup flour\n1/2 cup milk\n2 tbsp sugar\n1 cup flour"), true, "without a mark");
});

test("PLAIN-RECIPE-1: a recipe her model wrote without a mark is cooked and doubled like any other", () => {
  const plain = "Pancakes\nServes 4\nIngredients\n1 cup flour\n2 eggs\n1 cup milk\n2 tbsp sugar\n1 tsp baking powder\nPinch of salt\nButter\nInstructions\n1. Mix flour, sugar, baking powder, and salt in a bowl.\n2. Whisk eggs and milk, then stir into the dry mix.\n3. Heat a pan over medium heat and pour in 1/4 cup batter.\n4. Flip when bubbles pop, then cook 1 more minute.\nTips\nServe warm.";
  const r = readRecipe(plain, "pancake recipe"); assert.equal(r.title, "Pancakes"); assert.equal(r.serves, 4); assert.equal(r.steps.length, 4);
  assert.deepEqual(r.needs, ["1 cup flour", "2 eggs", "1 cup milk", "2 tbsp sugar", "1 tsp baking powder", "Pinch of salt", "Butter"]);
  assert.equal(onlyIngredients(plain), false); assert.equal(onlyIngredients(plain.replace(/\n\d\. /g, "\n")), false);
  assert.match(scaleRecipe(plain, "", { by: [2, 1], words: "twice" }), /- 2 cups flour\n- 4 eggs\n- 2 cups milk[\s\S]*- Pinch of salt/);
  assert.equal(readRecipe(plain.replace(/\n\d\. /g, "\n"), "pancake recipe").steps.length, 4, "steps without a number");
  assert.equal(readRecipe("Steps\nYou can walk.\nNotes\nMethod\nI like it", "hi"), null);
});
test("a dish by its own name is a recipe to write in full, and a thing to build is not", () => {
  for (const dish of ["chicken alfredo", "pad thai", "tiramisu", "a margarita", "beef stroganoff", "ravioli", "pork chops"]) assert.ok(asksForRecipe(`how do I make ${dish}`), dish);
  for (const thing of ["a pie chart", "candles", "soap", "a bread box", "a sandwich board"]) assert.ok(!asksForRecipe(`how do I make ${thing}`), thing);
});

test("COOK-END-1: what is asked after cooking is answered from the chart, in every language", async () => {
  const { parseQuickRequest } = await import("../ui/quick-answers.mjs"), { makeTranslator } = await import("../ui/language.mjs"), codes = ["de", "es", "fr", "it", "pt"];
  const packs = await Promise.all(codes.map(async code => makeTranslator((await import(`../ui/lang/${code}.mjs`)).default))), known = text => packs.forEach((translate, i) => assert.ok(translate(text), `${codes[i]}: ${text}`));
  const answers = AFTERWARDS.map(([words]) => kitchenLine(parseQuickRequest(words, new Date()), true));
  assert.match(answers[0], /^Leftovers keep 3 to 4 days in the fridge\./); assert.match(answers[1], /165°F \(74°C\)/); assert.equal(answers[2], "", "what goes with it is hers to say");
  for (const text of [...AFTERWARDS.flatMap(([words, hint]) => [words, hint]), answers[0], answers[1], "Nearly there", "A timer is still running.", "Every step is done.", "Enjoy your meal.", "Ask about this recipe", "That was the last step. A timer is still running."]) known(text);
  for (const [, , sign] of AFTERWARDS) assert.ok(existsSync(new URL(`../ui/assets/olympus/app-${sign}.svg`, import.meta.url)), sign);
  for (const name of ["cook", "served"]) assert.ok(statSync(new URL(`../ui/assets/start/${name}.webp`, import.meta.url)).size < 130_000, name);
  // In the middle of cooking she is asked to be exact, and a list is left to her. Afterwards neither holds.
  const recipe = { title: "Tacos", needs: ["tortillas"], steps: [{ text: "Warm them." }] }; assert.match(kitchenPrompt(recipe, 1, "how hot?"), /Do not repeat the step\.$/); assert.match(kitchenPrompt(recipe, 2, "what goes with it?"), /I have done every step\.[\s\S]*beside me\.$/);
  assert.equal(kitchenLine({ answer: "One\n\nTwo" }), ""); assert.equal(kitchenLine({ answer: "One\n\nTwo" }, true), "One\n\nTwo");
});
