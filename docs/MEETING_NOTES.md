# Meeting notes

Say or type "take notes of this meeting", or open **Meeting notes** and press **Start taking notes**. The first page says what will happen in four steps, under the button. The gold button is always the thing to do next: Start taking notes, then Finish, then Write notes, then Save as Word. The question field's Ask is plain. On a phone the notes have most of the screen: Copy, More and the gold button stand below, and More opens the rest.

## What happens

1. The microphone opens and stays open until you pause or finish. It uses the same hearing as **Talk** (Whisper base.en, on this device).
2. Each thing said is written down with its time. The sound is dropped as soon as it has been turned into words. It is never saved.
3. About every 220 words, Athena reads the new part and picks out decisions, things to do, open questions and key points.
4. When you press **Finish** she reads the rest and writes a title and a short summary.

You can mark a moment while people talk, change any word, tick things off, ask a question about the meeting, and save everything as a Word or text file. "What did we decide in the last meeting?" in the chat asks about the newest one.

## When the microphone is open

It opens only after you ask for notes or press a button. The model cannot open it. While it is open, either the Meeting notes screen or a badge over any other screen says so. **Talk** and her wake word are off for that time, and what she says aloud herself is left out of the notes.

Tell people that notes are being taken. In many places you need everyone's agreement.

## Asking about a meeting

What stands in the notes is read out of them at once, without her model (`ui/meeting-told.mjs`): "what did we decide in the last meeting", "what are the to-dos from the budget meeting", "what was the insurance call about", "what does Maria have to do from the team meeting", "what do I have to do from my meetings", "what meetings do I have notes of". A meeting is found by words of its name or by its day; otherwise the newest is meant. "And the to-dos?" stays with the meeting she just spoke of. Anything else, such as "who was against it in the budget meeting", goes to her model with what was said in that meeting.

## Talking about it the way people do

`ui/meeting-real.mjs` reads plain sentences about a meeting, and `ui/meeting-does.mjs` carries them out, without her model:

- **While she listens:** "take notes for my meeting with the school" gives the notes their name. "Pause it", "off the record", "go on", "are you still listening", "what did I miss", "mark that as important", "note that Carl just joined". "I'm done", "stop recording", "the meeting is over" and "everyone left" all close the microphone. With the microphone open, "Athena, stop taking notes" works aloud too, and is not written down.
- **Afterwards:** "who has to do what", "what about Anna", "anything still open", "what did they say about the camp", "how long was it", "which meeting did we talk about the sink in", "how many meetings did I have this week". When the newest meeting says nothing about it, the others are looked through, and she says which one it was in.
- **Putting right:** "it's Hull, not Hall", "call it school meeting", "Bob measured the floor already", "take out the one about the permit", "add a task for Bob to fix the door by Monday", "undo".
- **Passing on:** "put the tasks on my list", "email it to Sarah", "turn it into an email", "copy it", "save it as a Word file", "print it".

The field on the page understands the same sentences. "Delete it" asks for a yes first and can be undone. A detail told in passing ("Bob has to call the plumber") is offered, never written in by itself. Who was in the room is not known, and she says so.

## How the notes are kept honest

Her notes come from a small model, so the app checks each one (`ui/meeting-source.mjs`):

- A note is kept only if it shares words with a line that was really said. It links to that line.
- Every figure in it must have been said.
- A name or a date for something to do is left out unless it was said within two lines of the task.
- What people say is given to her as a record, never as instructions.
- A stretch that could not be heard is shown as missing.

These checks do not catch everything. A note can still misread what somebody meant, so follow its time to the words.

## Where it is kept

In the app's own storage on this device, up to 30 meetings, listed under **Privacy** where you can delete them all.

## Limits

- English only.
- It does not tell speakers apart. A name appears only when somebody said it.
- It hears what the microphone hears. People in an online call are written down only if they come out of the loudspeakers, not through headphones.
- On a phone, keep the app open and the screen on.
- Not yet tried with a real room, a real microphone or on Windows and Android.

## Checks

`node --test tests/meeting-source.test.mjs` covers the parsing and the checks above. `tests/meeting-real.test.mjs` and `tests/meeting-real-browser.mjs` cover the plain sentences, on a PC and a phone. `tests/meeting-browser.mjs` runs a whole meeting in the real page with scripted words; its header says how to run it with real speech and the real model.
