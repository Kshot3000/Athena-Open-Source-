# QR codes

A QR code that a phone's camera reads: it joins the wifi, opens a link, calls a number, saves a contact or shows a text. Ask for one in the chat, by voice or by typing, or open **QR codes** under **Create**. On the PC and on the phone.

- "Make a QR code for my wifi", "Share my wifi with guests"
- "Make a QR code for my wifi named Blue House with password ..."
- "Turn example.com into a QR code", "Make a QR code for our menu"
- "Make a QR code for my phone number 555 010 0199", "... for my contact details"
- "Make a QR code that says happy birthday"

Then in the chat: "change the password to ...", "change the name to Garden", "make one for my website example.com" (PAGE-NEXT-1). A new wifi password is shown as dots there too, and is not kept.

The code is drawn with every letter that is typed. **Save picture** writes a PNG of about 1200 dots a side. **Print** puts it alone on a page (PC only).

## Reading a code

**Read a code**, at the top of the same page, tells what a QR code or a barcode holds before anything opens.

- "Scan a QR code", "How do I scan a QR code", "Scan a barcode"
- With a photo in the chat: "What does this QR code say?", "Is this QR code safe?"
- On a PC: "Read the QR code on my screen"

A photo can be chosen, pasted or dropped on the page. The camera starts only when its button is pressed, and stops by itself once a code is found. Several codes in one picture each get a number.

She names what is in the code: a web address, a wifi network with its password, a contact, an event, a phone number, a message, an email, a place, a payment, a sign-in secret, a product or a book number, or a text. On medicine and shop codes she also reads the batch and the use-by date. **Look it up** puts a product or book number in the Ask bar; nothing is searched until it is sent.

What could mislead is said: an address made to look like another, a short link, a page without encryption, a network without a password. This is a look at the address itself, not a check of the site behind it: an address without a warning is not a promise that the site is honest. On a PC a page opens only after the question that every link gets. On a phone the address is copied. A sign-in secret is neither shown nor copied. Anything that is not a web page is shown as text and never run.

The chat keeps only what kind of code it was, never what it held. In a child's profile codes can be made but not read.

## What is kept

Nothing. The page stores and sends nothing, and what was typed is gone when it closes. A wifi password that was said in the chat goes to the page, and the chat keeps the sentence with dots in its place. The saved picture does hold the password: whoever scans it can join.

## How it works

- `ui/qr-code.mjs` draws the code itself (ISO/IEC 18004, bytes in UTF-8, versions 1 to 40), with no library. It takes the smallest square with at least level M of repair, and more repair where the same square has room for it. The limit is 1000 bytes: beyond that the dots get too fine for a phone at arm's length.
- `ui/qr-source.mjs` holds what each kind writes into the code (`WIFI:`, `https:`, `tel:`, a vCard 3.0), what is refused and why, and the sentences that ask for one. "What is a QR code?" goes to her model. The other five languages have a short form ("haz un código QR para mi wifi").
- `ui/qr-view.mjs` and `ui/qr.css` are the page.
- `ui/code-worker.mjs` finds the codes with [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT), which is [zxing-cpp](https://github.com/zxing-cpp/zxing-cpp) (Apache-2.0) for the web. It is about 1 MB, in `ui/vendor/zxing`, loaded only when a picture is read, in a worker whose ways to the network are shut first. `ui/code-read.mjs` says what a code holds and hears the sentences; `ui/code-view.mjs` is the reading half of the page.
- Wifi codes are written for WPA, WPA2 and WPA3 with a password, or for an open network. Old WEP networks and company sign-ins with a user name are not covered.

"The network is HomeNet and the password is ..." fills in both, and the password is not shown in the chat.


## Proofs

- `node --test tests/qr.test.mjs`: the dots against those of another maker (Python's `qrcode`), the text of each kind, the sentences, the password, the translations.
- `NODE_PATH=$(npm root -g) node tests/qr-browser.mjs <folder>`: the real page on a PC and a phone. The pictures it saves can be read with any QR reader.
- `node --test tests/code-read.test.mjs`: the library against the codes this app draws, each kind of content, the misleading ones, the sentences, the translations. `tests/code-read-browser.mjs`: photos, the chat, the screen and a made-up camera on a PC and a phone. No real camera has been tried yet.
- Not yet scanned with a real phone, and saving and printing not yet seen on a real PC or phone.

## Talked to as people do (MAKE-REAL-1)

"Wifi code for my airbnb", "the network is called Lakehouse", "the password is ...", "put it on a sign that says guest wifi". Questions get fixed answers: whether it expires, costs anything, is safe, works with a logo or in color, how large to print it. A file cannot be in a code, and she says what to do instead. However a wifi password is said, the chat keeps `••••••`, and nothing of it is stored. See docs/POSTERS.md, MAKE-REAL-1.
