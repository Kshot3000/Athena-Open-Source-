<!-- The page people see beside the Android download. release/prepare_android.py fills in the names in double braces and leaves this comment out. -->
Athena is an AI companion that runs on your own phone. This is an **early test build** for people who want to try her. Expect rough edges, and please say what you run into.

{{WINDOWS}}

## What you need

- An Android phone with a 64-bit ARM processor, which nearly every phone of the last years has. So far she has been tried on one phone, a Galaxy Z Fold7, so yours is a real test.
- 8 GB of memory or more is best. With less than 5 GB she starts with a smaller brain that gets more facts wrong.
- About 5 GB of free space, and Wi-Fi for the first start. She downloads her brain, voice and hearing once, about 2 GB together.

## Install her

1. On your phone, download **{{FILE}}** below ({{MEGABYTES}} MB) and open it.
2. Android asks whether your browser may install apps. Allow it, go back and press **Install**. You can take that permission away again afterwards.
3. Google Play Protect does not know this app yet. It may offer to scan it, or warn about it.
4. Open Athena and press the one button that downloads the rest. Keep her on the screen until it is done.

**On a Galaxy phone** a setting called Auto Blocker can stop every app from outside the stores. [Samsung explains it](https://www.samsung.com/au/support/mobile-devices/protect-your-galaxy-device-with-the-new-auto-blocker-feature/): Settings, Security and privacy, Auto Blocker. It protects you, so turn it back on after installing.

**From 2027** Google is bringing in a check, country by country, that [every app comes from a developer registered with Google](https://developer.android.com/blog/posts/android-developer-verification-2027). Where it applies and an app is not registered, Android asks you to allow such apps first, which [takes a day](https://support.google.com/android/answer/17588095?hl=en).

## Good to know

- She thinks on your phone, without an account. What you write stays there. When she looks something up, your search words go to that service, and **Privacy** in the app lists every address she contacted, with a switch to keep her offline.
- By downloading her you accept the [user agreement](https://athenaaegissystems.com/terms.html). She thinks with AI models made by others, which we do not control.
- She can be wrong, on a phone more often than on a PC. Check anything that matters, above all health, law and money.
- Closing her clears your chats unless you switch on keeping them.
- She looks for a new version once a day and tells you under **Updates**. You install it yourself, over the old one, and what she keeps for you stays.
- Android's own backup never copies her. For a new phone, make a backup file in **Settings**.

## Tell us

[Open an issue](https://github.com/Kshot3000/Athena-Open-Source-/issues/new). Most useful: your phone, what you did, what you expected and what happened. An issue is public, so leave private things out.

---

Free and open source under the Apache-2.0 licence. Built from [this code](https://github.com/Kshot3000/Athena-Open-Source-/tree/{{SOURCE}}). SHA-256 of the file:

    {{SHA256}}

SHA-256 of the certificate it is signed with, the same for every version:

    {{SIGNER}}
