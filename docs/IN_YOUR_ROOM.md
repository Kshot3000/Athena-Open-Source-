# In your room

Say "come stand in my room", "put yourself on my desk" or "open AR" and Athena stands
in the picture from your camera. She is life-size on the floor, or 34 cm tall on a
table. It also opens from the menu and from its own orb.

1. Press **Turn on camera**.
2. Point at the floor or the table and tap where she should stand.
3. Walk around. She keeps her place, turns to face you and looks at you.

**Talk** listens to you as it does on the main screen, and her words appear at the
bottom as she speaks. **Take picture** saves what is on the screen, without the
buttons. Tap another spot to move her, and pinch or scroll to change her size.

## Privacy

- The camera starts only from **Turn on camera**, never by itself and never because
  Athena asked for it.
- Each camera picture is used on the device for one frame and dropped. Nothing is
  sent or remembered. A picture is saved only when you press **Take picture**.
- The camera stops when you close the view, open another one or leave the app.

## How she keeps her place

As far as we could find, Android's own AR is not offered to web views, and the open release of 8th Wall keeps
its tracking part closed. So Athena has a small tracker of her own, in
`ui/room-track.mjs`:

- The phone's motion sensor says which way the camera points.
- The tracker follows up to 44 small marks on the floor from one picture to the next.
  Since the floor is flat, their movement says how far the phone has moved.
- Marks that move unlike the others, such as a foot or a chair, are left out.

In a simulated room she stayed within a centimetre of her place while the camera
walked and turned.

## What it cannot do yet

- She is not hidden by furniture that stands in front of her.
- A floor with no pattern gives nothing to follow. She then holds still as you turn,
  but slides as you walk.
- The floor's distance is taken to be 1.4 m below the phone, or 0.5 m for a table. If
  yours differs, her size is a little off. Pinch to correct it.
- The lens is taken to be 65 degrees wide, as web views do not say.
- A PC has no motion sensor, so there the camera must stand still.

It has been tested with a drawn room and a simulated sensor only, not yet with a real
phone in a real room.

## Files

- `ui/room-source.mjs`: which requests open it.
- `ui/room-track.mjs`: the tracker.
- `ui/room-view.mjs`, `ui/room.css`: the camera, the drawing and the buttons.
- `tests/room.test.mjs`: tests with a drawn floor and a known camera path.
