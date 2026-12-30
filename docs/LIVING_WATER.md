# Living water

Say "show me the living water" and Athena opens a pool of light that moves like
water when you stir it. Say "help me relax", "start box breathing" or "do a five
minute breathing session", and she breathes with you. It also opens from the menu
and from its own orb. It works offline and uses no language model.

## Using it

- Move a finger or the mouse, or your hands with Hand control, to stir it. Left
  alone, it drifts by itself, and it glows when she speaks. A phone nobody
  touches for half a minute lets the water come to rest, to spare the battery.
- **Breathe with me** shows a ring that grows as you breathe in and shrinks as you
  breathe out. She says the first two breaths aloud and then stays quiet.
- There are three ways to breathe: slow (4 in, 6 out), box (4, 4, 4, 4) and long
  (4, 7, 8), for one, three or five minutes. A session ends on a whole breath.
- **Sea sound** plays soft waves made on the device. It is off until you press it.

## Safety

- This is for slowing down. It is not a treatment.
- "I can't breathe" or "help me breathe" never opens this view. It goes to Athena
  as a question.
- With reduced motion on, the water rests and moves only where you touch it.

## How it works

`ui/water-sim.mjs` is a port of WebGL Fluid Simulation by Pavel Dobryakov (MIT),
rewritten for WebGL 2 and Athena's colours. The last step, `show`, draws the
surface: thin lines of light on a slow swell, bent by the flow, which take the
colour that was poured in there. Colour comes in along three slow paths (`drift`)
or by the length of a stroke (`stroke`), and fades by the clock, so a slow device
shows the same water as a fast one. Proof: `tests/water-browser.mjs`. If a device cannot draw it, the ring
and the count still work. Nobody has measured the speed on a real phone or an
older PC.
