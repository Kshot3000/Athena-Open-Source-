# Athena — Project Olympus

Original Greek-futurist, JARVIS-inspired local AI command center. Reference: https://youtu.be/pjxX2c_O0M0 (playback not verified).

## Palette

Obsidian #050B14; Aegean #142B40; Energy #62E5FF; Marble #DCE8F0; Olympian #C5A66B. Use restrained metallic accents, legible text and dark cinematic depth.

## Interface

The Constellation is the app's only view ([how it is put together](GUI_BASE_DESIGN.md)). Central living intelligence core with dimensional orbits (no Greek-key rings), translucent glass shortcuts, particles and restrained reactive light. Contextual workspaces for files, browser, coding, conversations and system controls. Voice-first with accessible text fallback. Aegis appears as a Spartan shield during actual security events, not as a separate persona.

## Motion and states

Standby: slow breathing and orbital motion. Listening: microphone activity visualization. Thinking: measured ring acceleration. Speaking: actual audio amplitude drives light and motion. Aegis: shield and clear reason for blocked action. Error: actionable diagnostics. Respect reduced-motion settings; never imply microphone capture or real inference when displaying simulated states.

## Implementation

Keep rendering independent of the agent runtime. Expose a versioned state/event contract, modular theme tokens, keyboard-accessible controls and responsive Windows/Android layouts. No fake telemetry. See [rebuild specification](JARVIS_REBUILD.md). The standalone prototype in prototypes/olympus/index.html demonstrates visual states only; it does not connect to a model or microphone.
