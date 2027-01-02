# Strong passwords

A new password that nobody can guess. Ask for one in the chat, by voice or by typing, or open **Strong passwords** under **Create**. On the PC and on the phone, with no internet.

- "Make me a strong password", "I need a new password for my email"
- "A 16 character password without symbols", "Give me a six word passphrase"
- "Give me a 6 digit PIN"
- "Make a password for my wifi": the page then also offers to put it into a wifi QR code

A language model must not make passwords: what it writes looks random and is not. So this never reaches her model.

Then in the chat: "longer", "shorter", "without symbols", "16 characters", "easier to remember", "a PIN instead", "another one" (PAGE-NEXT-1). Every one is new, and none is ever written in the chat. Her answer says what changed: "Here is a shorter one, with 4 words."

## As people talk about them

- **However it is asked for**: "come up with a wifi password my guests can remember", "password ideas", "I need a code for the garage door" (a PIN), "give me 5 passwords" (one at a time, and she says so).
- **What a site insists on**: "it has to have a number and a capital letter", "at least 12 characters", "they don't allow symbols", "max 10 characters". If the one on the page has it already, she says that and leaves it.
- **Life**: "I can't type that on my TV" and "too hard to remember" give plain words. "Put my dog's name in it" is left out on purpose, and she says why.
- **The page's buttons, said**: "copy it", "go back to the last one", "make a QR code for it".
- **Questions**: "how strong is it", "where do you keep my passwords" (nowhere), "was my password leaked" (she can't see that from here, and names haveibeenpwned.com), "my password got hacked".
- **One of your own**: "is Fluffy2019 a good password" is judged by its pattern, here on the device. The chat keeps dots in its place, and her model never sees it.

She keeps no password: "save it as Netflix" and "put it in my notes" are answered with where to keep it. "Show me my saved passwords" and "change my wifi password" are about other programs and go where they went before.

## Three kinds

- **Easy to remember**: 3 to 10 words from a list of 7,776, five unless you say otherwise, with a capital letter and a number for sites that insist on them.
- **Random characters**: 8 to 64, with at least one of each kind that is switched on. Letters that look alike (I, l, 1, O, 0, o) are left out unless wanted.
- **PIN**: 4 to 12 digits, with the honest note that a PIN is safe only where a few wrong tries lock it.

## What is kept

Nothing. The password is on the page and not in the chat, not stored and not sent, and is gone when the page closes. **Copy** puts it on the clipboard, which belongs to the system: a clipboard history, such as the one of Windows (Windows key and V), keeps it until it is cleared there.

## How it works

- `ui/password-make.mjs` draws with the secure random numbers of the device (`crypto.getRandomValues`), and throws away the few that would make some choices more likely. The strength is the count of all passwords that could have been drawn, not a guess from its looks. The time is half of them at 100 billion tries a second, which is a strong computer against a badly kept list of passwords; a site that limits tries holds far longer.
- `ui/password-words.mjs` is EFF's long word list (CC BY 3.0 US, see THIRD_PARTY_NOTICES.md). It is read when the page opens. The words are English in every language of the app.
- `ui/password-source.mjs` holds the sentences that ask for one, with a short form in the other five languages. A saved, forgotten or changed password, and a password on a file, go where they went before.
- `ui/password-real.mjs` reads the plain sentences, `ui/password-does.mjs` does what they ask. What is kept beside her answer is the wish (its kind and length), never the password.
- `ui/password-view.mjs` and `ui/password.css` are the page.

## Proofs

- `node --test tests/password.test.mjs tests/password-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/password-browser.mjs <folder>`
- `NODE_PATH=$(npm root -g) node tests/home-real-browser.mjs <folder>`: said in the chat, PC and phone.
- Not yet tried on a real PC or phone.
