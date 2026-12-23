# Reminders

Say "remind me at 5pm to call Sam", "set a timer for 10 minutes" or "wake me at 7". Athena repeats the exact time she understood. "What are my reminders?" lists them, and "cancel the reminder about Sam" removes one. They are kept on this device only.

Times and days can be said the everyday way: "at half past 3", "in an hour and a half", "on 28 December at 5pm", "the day after tomorrow", "tomorrow 3pm". A day she can't pin down ("next week at 5") is asked about, never taken as today. "Cancel my timer", "turn off my alarm" and "delete my 5pm reminder" work too; if several match, she says so and cancels none. The rules are in `ui/reminder-times.mjs`.

Asked beside something else ("what's the weather today and remind me to take an umbrella at 5pm"), the reminder is set first and the rest is answered after it. The same goes for "remember that my…". If she could not read a time, nothing is sent on, and the whole message waits in the Ask bar for you to add one. The wording is read by `ui/two-asks.mjs`, never by the model. A sentence that could be one single reminder stays one.

## When one comes due

- **You are looking at Athena:** she says it in the chat.
- **She is in the background or closed:** Windows or Android shows a notification. On Windows it stays until you press Snooze or Dismiss.
- **The device was off:** she tells you in the chat when you next open her, and says it came due earlier.

Notifications are on until you turn off **Notify me** under Memory. The words of the reminder can be visible on a lock screen. When she sets one, she only promises a notification if this device allows them.

## How it works

`src-tauri/src/reminder_notice.rs` hands every open reminder to the system: Windows' scheduled notifications, Android's alarms. Nothing of Athena's runs while she is closed, and nothing goes online. Each change replaces the whole schedule, so a cancelled reminder never appears. Just before the time, a notice is taken back if Athena is in front. Text that looks like a password, key or card number never leaves the app.

If the system refuses, timers inside the app do the work while it runs, and her words say so.

## Limits

- Something to do without a time belongs on your [to-do list](LISTS.md).
- These are for one time. A reminder that repeats is a [routine](ROUTINES.md). Twelve open reminders.
- Windows drops a notification if the PC is off at that moment. The chat still has it.
- After a phone restarts, Android's alarms are set again when Athena is next opened.
- Only the profile in use has notifications. Another person's reminders wait in their own chat.
- Not yet seen on a real Windows PC or phone.
