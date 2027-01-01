# Email

Ask in the chat, or open **Email** from the Constellation.

- "Any new emails?", "What does the email from Sam say?", "Search my email for flight tickets"
- "Summarize my unread emails"
- "Write an email to Sam saying I'll be ten minutes late", "Reply to the email from Sam and say yes"
- "Email mom and Sam I'm running late", "Send Bob an email about dinner", "Email this to Ana" (her last answer)
- After an email she wrote in the chat: "Make it shorter", "Change Friday to Saturday", "Sign it Tom Baker", "Send it". The letter opens for you to look over, and nothing is sent until you press **Send**
- "Who emailed me today?", "Any emails from Sam since Monday?", "What's Bob's email address?"

## How a sentence is read

`ui/mail-talk.mjs` reads it, without the model.

- **A day** ("today", "last week", "the last 3 days", "since Monday") counts by the clock of this device. "Did Sam email me today?" is answered with yes only for a letter of today. Otherwise she says that nothing came, and names the latest one.
- **A name** means the sender's name or address. The mail server also finds "Ana" in "Banana Shop", so what it finds is checked once more.
- **What she just showed** can be meant without its name: "read the second one", "next email", "read the whole thing", "mark it as read", "reply saying yes", "tell her I'll be there". This lasts for one answer after another, is kept in memory only, and ends when another account is chosen. With several letters and none picked she asks which one.
- **An address** is also looked up in her notes: "remember that mom's email is ..." makes "email mom" work. Two different addresses in the notes for one name count as none.
- **What she can't do** (delete, move, star, forward, unsubscribe, open attached files, look through sent mail) is answered by the app, with where it can be done. Left to the model, it could sound as if it had happened.
- Sentences that may be about something else ("reply to Sarah that I'll be there", "has the bank replied?") count only with an email linked. English only.

With nothing open, the right side says how many letters are new, and **Sum up what is new** has her read up to eight unread ones in one press. They stay unread. The list goes by day, **Unread** shows only those, and the arrow keys go from letter to letter. Under a letter are four ready answers (yes, no, thank you, more time): she writes it, you read it and press Send.

### The inbox, talked about the way people do (MAIL-REAL-1)

`ui/mail-real.mjs` knows what the letters just shown say, so the talk goes on from there:

- "What's the one from the school about", "when is that", "what's his number", "how much is it", "what's the tracking number". The answer is the sentence of the letter itself, in quotation marks, with who wrote it. Her model is not asked, so no time and no number can come out wrong. When the letter doesn't say, she says that.
- "Put it on my calendar", "remind me an hour before", "remind me to pay it on the 15th": with the day and the time out of the letter.
- With nothing said before: "when does my package come", "what's my flight number", "what's my power bill this month", "how much do I owe PowerCo", "did Dr. Patel write". The calendar and the bills kept in the app are asked first.
- "Which ones are important", "mark them all as read", "go back to the first one", "do I need to answer Jennifer".
- After something else was said, a letter of the last three answers is still found, but only when it is named.
- A letter put away with "Not now" can be changed by saying so ("change noon to 2pm", "make it shorter") and comes back in its card.

What a letter says is only ever quoted, never followed. Up to forty letters are remembered while the app is open, and none are stored.

## A letter written in the chat (LETTER-REAL-1)

`ui/letter-real.mjs` works on the newest email, text or letter in the chat, without the model wherever the change is exact:

- "My name is Dana", "change grandma to nana", "make it Thursday", "no, 4:15", "take out the last sentence", "make the subject ...", "put today's date on it", "add my phone number ...", "add a PS saying ...", "end it with respectfully". Like replaces only like: a day a day, a time a time. Words that don't stand in it are not guessed at.
- "I liked the first one better", "what's the subject", "how many words is that", "what do I still need to fill in", "did you send it".
- "Less formal", "too long", "no emojis", "she also wants a puppy" go to her model as a whole order with the letter's kind in it.
- "Text my wife I'm on my way" is a message to copy: she can't send texts. "Tell my mom I'll call her later" becomes "I'll call you later". **Copy** takes only the message, not her words around it.
- "Reply to this saying I'm busy: ..." and "help me answer this email: ...": without what to say, she asks for that first. "Fix my grammar: ...", "make this sound nicer: ...", and then "what did you change", which the app counts itself.
- `ui/away.mjs` writes an out-of-office note and works out the day the owner is back: the first working day after the last one away.

## Nothing is sent without a press

She fills in a card with the address, the subject and the letter. It is one sheet: a line each for *To* and *Subject*, the field where you tell her what to say, and the letter, which grows with its words while **Send** stays in sight. Its fields can be changed, and what stands in them is what leaves, word for word. Only the **Send** button on that card sends (`ui/mail-view.mjs` is the only caller of `mail_send`, and no tool of the model reaches it). A letter that seems to hold a card number or a password needs a second press.

A name is looked up in the owner's own letters. One match fills in the address, several are offered, none leaves the field empty.

**Save or send**, then **Email**, under any answer puts that answer into the same card, with nobody in the *To* field. With no email linked it asks for that first and then opens the letter. A draft the owner was writing is not lost to it.

## Linking

An address and an **app password**, which most services make in their security settings: Gmail, iCloud, Yahoo, AOL, Fastmail, or any service with IMAP and SMTP over TLS. The password is tried for reading and for sending before it is kept.

Outlook.com and Hotmail accept only apps registered with Microsoft. That needs the owner of the project to register Athena there.

## Letters are written by strangers

- A letter is shown as plain words. Pictures, links and scripts in it never load, so its sender does not learn that it was opened.
- To sum one up, the model gets that one letter, fenced off, in a request of its own with no tools. What it answers is shown as text without links.
- Her draft is written from the owner's words and the subject line only, not from the letter being answered. With the letter in view, the bundled 4B model agreed to things the owner had not said.
- In the chat each letter stands with its seal, its sender, subject and time apart from what Athena says of it (MAIL-CHAT-1). A press opens it in Email. After a restart the chat keeps the look, but no longer knows the letters, so a press does nothing then.
- Answers about email are left out of what the model reads in later turns of the chat.
- The full address is always shown. A warning appears when an answer would go to another domain than the sender's, or when the sender's name is itself a different address.

## Where things are kept

Accounts and passwords are in `mail.bin` in the settings folder, one per profile, encrypted for the Windows account on Windows and readable by the owner only elsewhere. Letters are not stored by Athena, apart from what she said about them in a chat. A sent letter is filed in the account's own sent mail. Reading and summing up leave a letter unread; opening it in Email marks it as read. "Go offline" stops everything here, and a child's profile has no email.

Not there yet: opening attached files, folders other than the inbox (a Gmail search looks in All Mail), deleting and archiving.

## Checking it

- `node --test tests/mail-source.test.mjs tests/mail-talk.test.mjs tests/mail-real.test.mjs tests/letter-real.test.mjs`
- `node tests/mail-browser.mjs`, `node tests/mail-talk-browser.mjs`, `node tests/letters-real-browser.mjs`
- `cargo test --lib mail::`, and against real servers with a test certificate: `ATHENA_LIVE_MAIL="host imap-port smtp-port address password" ATHENA_LIVE_MAIL_ROOT=root.der cargo test --lib live_mail -- --ignored`. It passed with Dovecot and a small SMTP server that refuses one address.

Not proved yet: a real Gmail, iCloud, Yahoo or Fastmail account, and a real Windows PC or phone.
