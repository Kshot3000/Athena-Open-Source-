/**
 * PROPER-1: names and addresses as they belong on paper. People type "bob" and
 * "12 oak street"; an invoice or a flyer shows "Bob" and "12 Oak Street".
 * Whoever used a capital somewhere knew what they wanted, and keeps it.
 * Fixed rules, no model, no DOM.
 */
const SMALL = /^(?:of|the|and|at|in|on|near|by|for|to|de|la|van|von|next|behind|across|from)$/;
/** "mike johnson" as Mike Johnson, "st mary's church" as St Mary's Church. */
export function properName(text) {
  const said = String(text ?? "").trim(); if (/\p{Lu}/u.test(said)) return said;
  return said.split(" ").map((word, at) => at && SMALL.test(word) ? word : /^(?:llc|usa|ii|iii)$/.test(word) ? word.toUpperCase() : word.replace(/(?:^(?:mc(?=\p{L}{3}))?|(?<=[-.]|\b(?:o|d)'))\p{L}/gu, part => part.length > 1 ? `Mc${part.at(-1).toUpperCase()}` : part.toUpperCase())).join(" ");
}
/** A place: "12 oak street" has a name, "the park" and "our house" do not. */
export const properPlace = text => /^(?:the|our|my|a|an|his|her|their|your) /i.test(text) ? text.replace(/(?<= (?:on|near|off) )(?:\p{Ll}[\p{Ll}'-]+ ){1,2}(?:street|road|avenue|drive|lane|boulevard|st|rd|ave|dr|ln|blvd)$/u, street => street.replace(/(?<![\p{L}'])\p{Ll}/gu, letter => letter.toUpperCase())) : properName(text);

const FIRST = new Set(("aaron abby abigail adam adrian aiden alan albert alex alexa alexander alexis alice alicia allison amanda amelia amy ana andrea andrew andy angela angelina anita ann anna anne annie anthony antonio aria ashley audrey austin ava barbara becky bella ben benjamin beth betty beverly bob bobby bonnie brad brandon brenda brian brianna brittany brooke bruce bryan caleb cameron camila carl carla carlos carmen carol caroline carolyn carrie catherine cathy cecilia charles charlie charlotte cheryl chloe chris christian christina christine christopher cindy claire clara connie connor courtney craig crystal cynthia dan daniel danielle danny dave david dean debbie deborah debra dennis derek diana diane dolores don donald donna doris dorothy doug douglas dylan earl ed eddie edward eileen elaine eleanor elena eli elijah elizabeth ella ellen emily emma eric erica erin ethan eugene eva evan evelyn fiona florence frances francis frank fred gabriel gary george gerald gina gloria greg gregory hannah harold harry heather helen henry howard ian irene isaac isabel isabella jack jackie jackson jacob jake james jamie jane janet janice jason jean jeff jeffrey jen jenna jennifer jenny jeremy jerry jesse jessica jill jim jimmy joan joe joel john johnny jon jonathan jordan jose joseph josh joshua joyce juan judith judy julia julian julie june justin karen karl kate katherine kathleen kathy katie kayla keith kelly ken kenneth kevin kim kimberly kyle lara larry laura lauren lena leo leon leonard leslie liam lily linda lisa lois lori louis louise lucas lucy luis luke luna lynn mabel madison manuel marcus margaret maria marie marilyn mario marissa martha martin marvin mary mason mateo matt matthew max megan melissa mia michael michelle mike mila milo molly monica nancy naomi natalie nate nathan nicholas nick nicole nina noah nora norma olivia oliver oscar owen pam pamela patricia patrick paul paula peggy pete peter phil philip phyllis rachel ralph ray raymond rebecca rex richard rick rita rob robert robin rodney roger ron ronald rosa rosemary roy russell ruth ryan sally sam samantha samuel sandra sara sarah scott sean shannon sharon sheila shirley sofia sophia sophie stacy stella stephanie stephen steve steven stuart sue susan suzanne sylvia tammy ted teresa terry theo theresa thomas tiffany tim timothy tina todd tom tommy toni tony tracy travis tyler valerie vanessa vera veronica vicky victor victoria vince vincent violet virginia vivian walter wanda warren wayne wendy wesley william yvonne zach zachary zoe").split(" "));
/** Whether a word is a first name people often have. */
export const isFirstName = word => FIRST.has(String(word ?? "").toLowerCase());
const TITLE = /^(?:mr|mrs|ms|miss|dr|aunt|uncle|grandma|grandpa|pastor|father|sister|coach)\.? \p{L}/iu, KIN = /^(?:my|our) (?:client|customer|neighbou?r|friend|landlord|landlady|tenant|student|boss|cousin|brother|sister|mom|mother|dad|father|uncle|aunt)s?\b/i;
const THINGS = /^(?:the )(?:windows|floors|walls|doors|rooms|kids|children|dogs|cats|plants|flowers|trees|bushes|gutters|stairs|cabinets|parts|materials|tools|supplies|repairs|holidays|weekends|classes|lessons|tickets|books|photos|pictures|cakes|cookies|chairs|tables|taxes|fees|lights|pipes|tiles|bathrooms|bedrooms|cars|tires|brakes|guests|hours|days|weeks|months)$/i;
/** Whether these words are somebody: a first name, a title, a capital letter, "my neighbor", "the smiths", "acme corp". */
export function isSomebody(text) {
  const said = String(text ?? "").trim(); if (!said || said.split(" ").length > 5 || /\d/.test(said)) return false;
  return isFirstName(said.split(/[ ']/)[0]) || TITLE.test(said) || KIN.test(said) || /^\p{Lu}[\p{L}'.&-]*(?: (?:\p{Lu}|and |of |& ))?/u.test(said) && !/^\p{Lu}+$/u.test(said) || /\b(?:inc|llc|ltd|corp|co|company|church|school|family|gmbh)\.?$/i.test(said) || /^the \p{L}{3,}s$/iu.test(said) && !THINGS.test(said);
}

// Words of every day that are names as well: "im rich" and "im frank with you" name nobody.
const A_STATE = /^(?:rich|frank|hope|faith|grace|joy|free|will|may|april|june|august|summer|autumn|dawn|sunny|chase|hunter|baker|mason|carter|young|angel|happy|merry|sandy|rusty|dusty|misty|stormy|early|art|bill|mark|pat|rob|drew|skip|guy|christian|german|israel|chance|major|king|prince|royal|blue|red|gray|bailey|jordan|austin|dallas|paris|london|chelsea|brooklyn|florence|savannah|virginia|georgia|carolina|china|america|ireland|india|asia|kenya)$/i;
/** The name in "hi, im rosa" or "I'm Tom", or "". */
export function selfNamed(text) {
  const word = /^(?:(?:hi|hello|hey|good (?:morning|evening|afternoon))(?: there| athena)?[,.!]* )?(?:i[\u2019']?m|i am|it[\u2019']?s me,?|this is) ([\p{L}][\p{L}'-]{1,19})[.! ]*$/iu.exec(String(text ?? "").trim())?.[1] ?? "";
  return isFirstName(word) && !A_STATE.test(word) ? word[0].toUpperCase() + word.slice(1) : "";
}
