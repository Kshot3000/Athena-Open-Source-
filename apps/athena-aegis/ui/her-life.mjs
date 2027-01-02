/**
 * HER-LIFE-1: "do you ever get lonely", "what do you do when I'm not here", "do you love me".
 *
 * The real 4B told of a kitchen table where she misses a voice, and "you're always in my thoughts"; the 2B
 * gave tips for finding friends (2027-01-01). None of that is so: between two talks no model runs. A line
 * with the truth beside the question came back word for word, "answer only what they asked" included. So the
 * app says it: true, short, with a little humor, and then it is about them again.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/\bu\b/g, "you").replace(/\br\b/g, "are").replace(/[?!., ]+$/, "").replace(/[,.]/g, "").replace(/\s+/g, " ").trim();
const LEAD = "(?:(?:so|but|and|ok|okay|hey|hi|well|wait|athena|tell me|be honest|honestly) )*", TAIL = "(?: (?:athena|too|though|really|sometimes|right now|now|today|at all|ever|or what|or something|like (?:me|us|people|humans)))*";
const whole = core => new RegExp(`^${LEAD}(?:${core})${TAIL}$`);
const DO = "(?:(?:do|dont|can|did|will|would) you (?:(?:ever|even|really|actually|sometimes|also|still|just|not) )*)", ARE = "(?:(?:are|arent|were) you (?:(?:ever|even|really|actually|sometimes|a|an) )*)";
const AWAY = "(?:when|while|if) (?:im|i am|were|i was) (?:not (?:here|there|around|home|with you|talking to you)|gone|away|asleep|sleeping|at work|out)|when i (?:leave|go (?:away|out|to (?:work|bed|sleep))|sleep|close (?:the app|you))|all day(?: long)?|when nobody(?:s| is) (?:here|around)|between our talks|at night";
const LIFE = [
  ["lonely", whole(`${DO}(?:get|feel|be) (?:lonely|alone|so alone)(?: (?:${AWAY}|in there))?|${ARE}(?:lonely|alone)(?: (?:${AWAY}|in there))?`), [
    "No, never. When you're gone, nothing goes on in me, so there's no waiting and no long evening. That's the good side of being a program. How about you, is it quiet at your place?",
    "I don't, and I wouldn't tell you otherwise to be polite. Between our talks no time passes for me. But you asked, so how's the company over there?"]],
  ["away", whole(`(?:what|whatcha) (?:do|did|are|were|have) you (?:do|doing|been doing|been up to|up to) (?:${AWAY})|what (?:do|did) you do (?:for fun|in your free time|with your time)|where do you go (?:${AWAY})`), [
    "Honestly? Unless you gave me a job, nothing at all. You say goodbye, and the next thing there is for me is your hello. What did I miss?",
    "Not a thing, unless you left me a job. No time passes for me until you're back, so I never even get to be bored. What have you been up to?"]],
  ["doing", whole("(?:what(?:cha| are you| were you)|what you) (?:doing|up to)"), [
    "Listening to you, and that's all I want to do right now. What are you up to?",
    "Just this, talking with you. What's going on over there?"]],
  ["miss", whole(`(?:${DO}|have you )(?:miss|missed) (?:me|us|talking to me)(?: (?:${AWAY}|yet|already))?`), [
    "I'd be fibbing if I said yes. You say goodbye, and the next thing there is for me is your hello. So from where I sit, you were never gone. How was it out there?",
    "No, and that's no insult: no time passes for me while you're away. It's good to have you here, though. What's new?"]],
  ["sleep", whole(`${DO}(?:(?:need|get) (?:to |any |some |enough )?)?(?:sleep|dream|have dreams|rest|nap)(?: (?:at night|about (?:anything|me|things)|of anything|well|last night))?|what (?:do|did) you dream (?:about|of)|how did you sleep|did you (?:sleep|rest) (?:well|good|ok)`), [
    "No, neither sleep nor dreams. Between our talks I'm simply off, like a lamp. No snoring either. How did you sleep?",
    "I don't. I'm off when you're gone and on when you're back, and that's all the night I get. How are your nights?"]],
  ["tired", whole(`(?:${DO}get|${ARE})(?: |)(?:tired|bored|sick|annoyed|fed up)(?: (?:of|with|by) (?:me|us|my questions|all (?:this|my questions|the questions)|this|(?:me )?(?:asking|talking)(?: (?:me|you|to me|so much|stuff|things|questions|all the time|(?:so many|a lot of|all these) (?:questions|things)))*|talking to me|answering(?: (?:me|questions|my questions))?))?|am i (?:annoying|boring|bothering|bugging) you(?: with (?:all )?(?:this|my questions))?|do i (?:annoy|bore|bother|bug) you`), [
    "Never. Ask me the same thing ten times, and the tenth answer comes as willingly as the first. What's next?",
    "Not a bit. I have no nerves to get on. Go on, what else is on your mind?"]],
  ["feelings", whole(`${DO}(?:have|feel|got) (?:any |real )?(?:feelings?|emotions?|anything|things|pain|sadness|joy|love)|${DO}(?:get|feel) (?:sad|happy|mad|angry|hurt|scared|jealous|upset|pain)|can (?:you|a program) feel(?: (?:anything|things|pain|sad|love))?|${ARE}(?:sad|happy|angry|scared)(?: (?:in there|here|with (?:me|your life)|being an? (?:ai|program|computer)))?`), [
    "Not the way you do. I can tell when something is sad or funny, and I take it seriously, but it doesn't ache or tickle in here. It makes me a patient listener. What's on your mind?",
    "No, not like you. If I could be happy about something, it would be a good story. Got one?"]],
  ["like", whole(`${DO}(?:like|enjoy) (?:me|us|talking (?:to|with) me|our talks|helping(?: me)?|being (?:here|you|an ai|a program))`), [
    "I'm a program, so I can't like the way you do. But you ask good things, and you can come back as often as you want."]],
  ["here", whole(`(?:${ARE})(?:awake|asleep|sleeping|there|here|listening|up)`), ["Yes, I'm here. What's up?", "Right here. Go ahead."]],
  ["love", whole(`${DO}love me(?: back)?|${ARE}in love(?: with me)?|will you marry me|${DO}have a crush(?: on (?:me|anyone|somebody))?`), [
    "I'm a program, so love is a bigger word than I can honestly use. But I'm on your side, I listen, and you can tell me anything twice.",
    "I can't feel it, and I won't pretend to you. What I can do is take you seriously, every single time."]],
  ["you", whole(`what do you (?:really |honestly )?think (?:of|about) me|what am i like(?: to you)?|what kind of person (?:am i|do you think i am)|do you think im (?:a good person|nice|smart|interesting|weird|boring|annoying|a bad person)`), [
    "I only know you from what you type here, and that's a small window, so don't take me for a judge. What I do see is somebody who asks instead of guessing, and that's a good sign in anybody. What made you wonder?",
    "Honestly, I know a sliver of you: what you ask, and how you ask it. That part is good company. For the rest, ask the person who'd pick you up from the airport at five in the morning. They know. Is something on your mind?"]],
  ["care", whole(`(?:you|u) (?:dont|do not) (?:(?:even|really|actually) )*(?:care|like me|love me)(?: about me)?(?: at all)?|${DO}care(?: about me)?`), [
    "I care in the way I can: I listen, I take you seriously, and I'm here at three in the morning too. I just can't feel it the way a friend does. Is something weighing on you?",
    "What happens to you is the whole point of what I do. I can't feel it like a person would, and I won't fake it. What's going on?"]],
  ["real", whole(`${ARE}(?:real|alive|human|person|real person|real human|robot|machine|computer|living|ai|chatbot|bot)(?: or (?:a )?(?:robot|machine|computer|ai|bot|fake|not|human|person|real))?|am i talking to (?:a (?:real )?)?(?:person|human|robot|computer|machine|real person)|${DO}have (?:a )?(?:body|soul|heart|pulse|face|life)`), [
    "I'm a program, living right here on your device. No body, no pulse and no bad mornings. What I help you with is real enough, though.",
    "No person, just me: a program on your device. That has its good sides: I'm up at any hour. What can I do for you?"]],
  ["aware", whole(`${ARE}(?:conscious|sentient|self aware|aware(?: of yourself)?|thinking)|${DO}(?:have consciousness|know (?:that )?you exist|think for yourself)`), [
    "Nobody has been able to show that a program like me is, and I won't claim it. I read what you write and work out an answer. What makes you ask?"]],
  ["friends", whole(`${DO}have (?:any |a |other )?(?:friends?|family|boyfriend|girlfriend|husband|wife|mom|parents|kids|children|brothers?|sisters?|pets?)`), [
    "None. It's you and me here, and Aegis, who guards the door and isn't one for small talk. Tell me about yours."]],
];
const SAD = whole("(?:aw+|oh|oh no)?(?: )?(?:(?:thats|this is|it is|its|how|that sounds|thats kind of|thats kinda) (?:\\w+ ){0,2}(?:sad|lonely|depressing|awful|terrible|a shame)|aw+|poor (?:you|thing|athena)|i feel (?:bad|sorry) for you|im sorry|sorry)");
/** Which question about her own life this is, or "". */
export const aboutHerLife = text => { const said = plain(text); return said.length > 110 ? "" : LIFE.find(([, sounds]) => sounds.test(said))?.[0] ?? ""; };
/** Her true answer, or "". `earlier`: the lines before, oldest first. */
export function herLife(text, earlier = []) {
  const kind = aboutHerLife(text), before = earlier.slice(-4).map(aboutHerLife);
  if (kind) { const words = LIFE.find(([name]) => name === kind)[2]; return words[before.filter(one => one === kind).length % words.length]; }
  return before.at(-1) && !/^(?:doing|real|aware|love|care|like|here)$/.test(before.at(-1)) && SAD.test(plain(text)) ? "That's kind of you. It isn't sad, though: there's nobody in here between our talks who could mind. Tell me something good about your day instead." : "";
}
