# Strong passwords

A new password that nobody can guess. Ask for one in the chat, by voice or by typing, or open **Strong passwords** under **Create**. On the PC and on the phone, with no internet.

- "Make me a strong password", "I need a new password for my email"
- "A 16 character password without symbols", "Give me a six word passphrase"
- "Give me a 6 digit PIN"
- "Make a password for my wifi": the page then also offers to put it into a wifi QR code

A language model must not make passwords: what it writes looks random and is not. So this never reaches her model.

Then in the chat: "longer", "shorter", "without symbols", "16 characters", "easier to remember", "a PIN instead", "another one" (PAGE-NEXT-1). Every one is new, and none is ever written in the chat.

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
- `ui/password-view.mjs` and `ui/password.css` are the page.

## Proofs

- `node --test tests/password.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/password-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
