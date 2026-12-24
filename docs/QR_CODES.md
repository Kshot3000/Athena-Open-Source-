# QR codes

A QR code that a phone's camera reads: it joins the wifi, opens a link, calls a number, saves a contact or shows a text. Ask for one in the chat, by voice or by typing, or open **QR codes** under **Create**. On the PC and on the phone.

- "Make a QR code for my wifi", "Share my wifi with guests"
- "Make a QR code for my wifi named Blue House with password ..."
- "Turn example.com into a QR code", "Make a QR code for our menu"
- "Make a QR code for my phone number 555 010 0199", "... for my contact details"
- "Make a QR code that says happy birthday"

The code is drawn with every letter that is typed. **Save picture** writes a PNG of about 1200 dots a side. **Print** puts it alone on a page (PC only).

## What is kept

Nothing. The page stores and sends nothing, and what was typed is gone when it closes. A wifi password that was said in the chat goes to the page, and the chat keeps the sentence with dots in its place. The saved picture does hold the password: whoever scans it can join.

## How it works

- `ui/qr-code.mjs` draws the code itself (ISO/IEC 18004, bytes in UTF-8, versions 1 to 40), with no library. It takes the smallest square with at least level M of repair, and more repair where the same square has room for it. The limit is 1000 bytes: beyond that the dots get too fine for a phone at arm's length.
- `ui/qr-source.mjs` holds what each kind writes into the code (`WIFI:`, `https:`, `tel:`, a vCard 3.0), what is refused and why, and the sentences that ask for one. "What is a QR code?" goes to her model. The other five languages have a short form ("haz un código QR para mi wifi").
- `ui/qr-view.mjs` and `ui/qr.css` are the page.
- Wifi codes are written for WPA, WPA2 and WPA3 with a password, or for an open network. Old WEP networks and company sign-ins with a user name are not covered.

## Proofs

- `node --test tests/qr.test.mjs`: the dots against those of another maker (Python's `qrcode`), the text of each kind, the sentences, the password, the translations.
- `NODE_PATH=$(npm root -g) node tests/qr-browser.mjs <folder>`: the real page on a PC and a phone. The pictures it saves can be read with any QR reader.
- Not yet scanned with a real phone, and saving and printing not yet seen on a real PC or phone.
