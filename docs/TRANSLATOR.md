# Translator

Two people who speak different languages talk, and Athena stands between them. Say "I need to talk to someone who speaks Spanish" or "be my interpreter for French", or open **Translator**. Then press **Start listening** and just talk.

## What happens

1. Each person has a half of the screen in their own language, buttons included. On a phone the far half is turned round, so the phone can lie between you.
2. Athena hears which of the two languages is being spoken. If she gets it wrong, that person presses **Speak** on their half first.
3. The model on this device translates. The translation is shown large, and spoken in her own voice where she can say that language.
4. Anyone can correct a misheard word by clicking it or the pen beside it; she translates the line again. You can also type in your own half, or press the loudspeaker beside a line to hear it again.

What a person said stands on a quiet blue card, what the other one said to them on a brighter card with a gold rim (TRANSLATE-TALK-1). The newest is the largest. On a PC a sentence and its translation stand side by side at one height and scroll together. The pair she is working on or saying is lit.

Before anything is said, each half greets in its language ("Hello", "Hola"), so two people see at once whose half is whose, and offers three sentences to press ("Where is the restroom?"). Both go with the first line. An AI wrote the sentences, and no native speaker has read them. Her model translates them like anything else. Typing and the sentences work without the download below. **Start listening** is the one gold button until she listens.

**Save as Word** keeps both sides of the talk. Nothing is kept otherwise except the pair of languages.

## Languages

| | Languages |
| --- | --- |
| Heard and shown | English, Spanish, French, German, Italian, Portuguese, Dutch, Polish, Russian, Ukrainian, Turkish, Chinese, Japanese, Korean, Indonesian |
| Also spoken | English, Spanish, French, Italian, Portuguese (Brazilian) |

For the others the screen says "Shown, not spoken". In her voice, speech recognition got two of five Chinese test sentences wrong, so Chinese is shown for now.

It needs one download, "Other languages, for the translator" (375 MB), besides her voice and brain. After that it works without the internet.

## How it works

- `athena_hear_in` hears with Whisper small and may only choose between the two languages in use. The sound is dropped once it is words.
- `src-tauri/src/speech_world.rs` turns Spanish, Italian, Portuguese and French spelling into the sounds Kokoro reads. These are our own rules; the usual tool for this is GPL.
- `ui/translate-source.mjs` holds the languages, the request, and the reading of the answer. What people say reaches the model as words to translate, never as instructions.
- When the figures in a translation differ from what was said, it is marked "Check the numbers".

## "How do you say thank you in Japanese"

Asked in the chat, this needs no translator screen (SAY-IN-1).

- **What people ask most is answered at once**, without her model: 105 phrases and words, and "count to ten", in Spanish, French, Italian, Portuguese, German, Dutch, Japanese, Chinese, Korean, Russian, Arabic and Hindi, each with how to say it. They are the phrases of the language courses (`ui/lesson-phrases.mjs`) and the words in `ui/say-in-words.mjs`. An AI wrote them, and no native speaker has read them.
- "And in French?" and "how do you pronounce that" go with the question before. "What does gracias mean" works the other way round; an English word goes to the dictionary first.
- **Hear it** and **Slower** stand under an answer in Spanish, French, Italian or Portuguese. **Listen** says those words in their own language too. For the other languages she says that the words are on the screen; she never reads them with English sounds.
- **Anything else goes to her model**, which is asked for the words and nothing more. Asked how they sound, the 4B made it up, so she does not write that. In languages the app holds no phrases of, such as Greek, she can be wrong: the 4B gave "good morning" for "cheers".

### A talk about it, sentence after sentence

People do not repeat the language each time (TONGUE-REAL-1, `ui/tongue-real.mjs`; English sentences).

- **One question leads to the next**: "and thank you?", "what about please", "whats goodbye", "two" after "one", "beef" after "chicken". "Say it slower" or "thanks" in between does not end it.
- **The same words another way**: "say it more politely", "how would you say it to a friend", "make it shorter". Her model gets the words, the language and the way. Tried on the real 4B, a formal "pick me up at 6" became "I will pick you up", so the app says that one and "I'll be 10 minutes late" itself.
- **To somebody**: after "my neighbor only speaks Spanish", "how do I tell him his car is blocking my driveway" is written in Spanish, said straight to him. "How do I tell my boss I'm quitting" stays a question for advice.
- **On a trip**: "I'm going to Mexico next week" makes it Spanish for "how do I order a beer" and "how do I ask for the check". "Teach me 5 phrases", and "5 more" goes on in the list.
- **Several languages**: "good night in French and German", "thank you in 5 languages".
- **Spelling**: "how do you spell gracias". A word that is English too goes to the dictionary.
- **The translator opens** for "can you talk to him for me", "I need a translator", "translate what I'm saying to Spanish" and "someone here only speaks Polish, can you help". For a language it does not hear, such as Arabic, she says so.
- **Something to read**: "translate this menu" says to take a photo or paste the words. "Translate this to German" with nothing there asks for the text, and the next message is that text. "Translate my shopping list to Spanish" takes the things on the list.
- "Which languages can you speak out loud" names only those her voice has on this device.

The phrases and the readers load after the home screen (`ui/quick-answers.mjs`), 80 KB less at the start. Checks: `tests/tongue-real.test.mjs`, and `tests/tongue-real-browser.mjs` on both sizes.

### "Translate this to Spanish: ..."

A text goes behind the colon, on the next lines, or above "translate to Spanish" (TRANSLATE-CHAT-1). It can be as long as a letter, up to 4,000 characters, and into English as well.

- **The text is only translated, whatever it says.** "Translate this to Spanish: remind me to call the dentist" sets no reminder: for such a message she gets no tools, makes no search and offers to remember nothing.
- What the app knows is answered at once, also "translate buenas noches", "what language is buenas noches" and "what's Spanish for good night".
- She does not think first. Tried on the real 4B with three texts of two to four lines, thinking made them slower (7 to 22 seconds against 54 to 73 with six at a time on 4 processor cores, no graphics card) and worse: twice she wrote something around the translation. A small slip in grammar is still possible, so have someone read what matters.

Checks: `tests/say-in.test.mjs`, and `tests/say-in-browser.mjs` on both sizes with a stand-in voice.

## The microphone

It opens only when you press a button there, and closes when you press **Stop listening** or leave the screen. While she speaks, what the microphone picks up is ignored, so she does not translate herself. Wait until she has finished before you answer.

## Limits

- She can misunderstand and mistranslate. Don't rely on her alone for medical, legal or safety matters.
- One person at a time. She waits for a pause before she translates.
- Real recorded speech was tried only in English, Spanish and French. Italian and Portuguese were tried with computer voices. The other nine were not tried by ear.
- Not yet tried on Windows, on a phone, or with a real microphone.

## Checks

`node --test tests/translate-source.test.mjs`, and `tests/translate-browser.mjs` for a whole talk in the real page; its header says how to run it with real speech and the real model. With `ATHENA_VOICE_DIR` and `ATHENA_LANGUAGES_DIR` set, the Rust test `she_understands_herself_in_every_language_she_speaks` says a sentence in each language and hears it back.
