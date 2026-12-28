# Athena on Google Play

Written 2026-12-28 from Google's own help pages, for whoever fills in the store
page. The app's id is `com.kshot.athenaaegissystems`, the same as
the download on the website. The owner alone decides legal answers, signing and
pressing publish. No key, password or home address belongs in this file or in a chat.

## The order that works

1. **Create the app as free**, named Athena.
2. **Settle the signing key before the first test** (see "One key or two" below).
3. **Internal test first**, up to 100 people;
   [Google's data form is not needed yet](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).
   This shows whether Google accepts the file and whether she runs on real phones.
4. **Closed test: at least 12 people, 14 days in a row.** Personal
   accounts newer than November 13, 2023 [have to do this](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).
   Someone who leaves and comes back starts again, so invite 15 to 20. The
   internal test does not count. Testers install her for free.
5. **Apply for production** on the Dashboard. Google asks what testers said and
   what was changed, so keep notes. Its answer usually takes up to seven days.

## One key or two

People who have her from the website can only move to the store's copy and keep
their chats and notes [when both are signed with the same key](https://developer.android.com/google/play/app-updates?hl=en).
Then they press Install in Google Play once, and it goes over the old one. With
another key they must remove her first, which erases everything on the phone.

- **Same key:** in Play Console, on the app signing page, "Change key" and give Google
  [a copy of the key that signs the website's download](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en),
  encrypted by Google's tool on the owner's PC. This is only possible before open
  testing or production, and best before the first tester installs.
- **A new key made by Google:** less to do, and the website's key stays with the owner alone.

Only the owner decides this and touches the key.

## Needed before the closed test

- **The report form.** Google wants people to
  [report an AI answer without leaving the app](https://support.google.com/googleplay/android-developer/answer/13985936?hl=en).
  The button is built and needs one Google Form in the owner's account: one
  question, type **Paragraph**, named "Report"; no sign-in needed to answer; do
  not collect email addresses. Its public number and
  the number of its question go into `src-tauri/src/report.rs`. The store's file cannot be built without it.
- **A privacy policy** on a public web page, linked on the store page.
- **A support email** that may be public.

## Answers for "App content"

These are what the app does today. The owner confirms each one.

| Form | Answer |
| --- | --- |
| Ads | None |
| Sign-in | No account needed; everything opens without one |
| Target age | 18 and over. An age under 13 brings in the Families rules, and she writes freely. Keep Kids' corner out of the pictures and the text |
| Content rating | Fill in truthfully: AI chat, betting odds are shown, no betting, nothing users share with each other |
| Health | [Every app fills this in](https://support.google.com/googleplay/android-developer/answer/16679511?hl=en). She has workouts, habits, first aid and medicine answers |
| Financial features | Shows prices, a bill list and sums. No trading, loans or payments |
| News | Not a news app; she shows headlines from others |
| Permissions form | None of the permissions that need it are used |

**Data safety.** Chats, notes, photos, voice and files stay on the phone, and
what never leaves the phone is not "collected". What does leave, each time
because the person asked:

- the words of a web search, to the search service
- for weather, air quality and pollen, the name and map position of the place the
  person named, to Open-Meteo or the US National Weather Service. The app does not
  ask for the phone's location
- the part of a map or satellite picture being looked at, to the map services
- a report about an answer, to the owner's Google Form, only on Send
- email, calendar or other accounts, only if the person links one, directly to that account
- downloads of her brain and voice (Hugging Face), about 2 GB on first start

No ads, no analytics, no tracking. Sources can change; the list that counts is `SITES` in
`apps/athena-aegis/ui/privacy.mjs` on the day of the form.

## The store page

- [Icon 512×512 PNG; banner 1024×500 without transparency; 2 to 8 phone pictures](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en),
  at least four of 1080×1920 to be recommended. The short text has 80 characters.
- Put this into the long text, [because the health rules ask for it](https://support.google.com/googleplay/android-developer/answer/16679511?hl=en):
  "Athena is not a medical device and does not diagnose, treat, cure or
  prevent any medical condition. Ask a healthcare professional for medical advice."
- Say that her answers are written by AI and can be wrong, that she needs about
  2 GB for the first download, and that most of her works without internet after it.
- Show only real screens of the phone app. No "best" or "number one".
- **A risk:** the Sports and odds page. Google's
  [gambling rules](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en)
  name odds tracking next to gambling ads. She has no such ads and links to no
  bookmaker, so it should pass, but leave it out of pictures and text.

## What the app already meets

- targets Android 16, [required since August 31, 2026](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- phones with [16 KB memory pages](https://developer.android.com/guide/practices/page-sizes?hl=en), checked by the build
- no updating around the store, no program code downloaded, no permission to install apps
- exact alarms: she asks for `SCHEDULE_EXACT_ALARM`; `USE_EXACT_ALARM` is
  [for alarm clocks and calendars](https://support.google.com/googleplay/android-developer/answer/16558241)
- not offered to televisions
- the store's copy never updates itself: [only Google Play may do that](https://support.google.com/googleplay/android-developer/answer/9888379?hl=en).
  The website's copy keeps its own check
- the store's copy does not offer the uncensored brain; the website's copy does
- the finished file has not been built, uploaded or tried on a phone yet

## Building and signing the file

    python release/build_android.py bundle --runtime <runner> --runtime-fast <runner-fast> \
        --notice <llama LICENSE> --notice <Whisper LICENSE> --notice ../../LICENSE \
        --version-code <higher than the last upload> --out <new file>.aab

in `apps/athena-aegis`, with the tools described in the script. It checks the
finished file and leaves it unsigned. `--without-reports` makes a trial that must
never be uploaded. Google takes each version code only once.

The bundle carries the feature `google-play`, which makes the differences above.
The owner signs it on their own PC. The key that signs an upload can be another
one than the key that phones check.
