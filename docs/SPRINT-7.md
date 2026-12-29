# Sprint 7 — Calling finale + chapter-wide horror direction

## Calling's reveal
- Reuses the chase's existing procedural vortex shader, anchored at the animated Old One rig's Portal bone. The source asset is unchanged. Only the Portal bone is shrunk, including after animation updates.
- The world and nested Old One/player are rendered separately. Apply warp, aberration, dark core and filaments only to the world texture; composite the body last, preserving its position, color and silhouette. Preserve the historic chase compositing mode. Scene layers, visibility and background are restored after the passes.
- Fade in by physical distance, use a projected world radius, respect comfort settings, keep effect live in the final skid and stop it during cutscenes/reset. Frame the reveal during the non-interactive skid only.
- Prioritize the rig for Calling. A procedural fallback remains possible if model loading fails.

## Director rollout
- Enable the presentation-only director in all twelve on-foot story chapters (PT/EN omen + climax cues, bounded sound/vignette, gradual lighting and fog).
- Maintain the specialized alley, Shutter and Calling atmosphere. The other chapters retain their existing lighting and receive only a small additional response. Flight and freefall preserve their native logic.
- No changes to spawn tables, collision, panic accumulation, sprint balance, chapter goals, or story progression.

## Validation
- Regression suite checks all fourteen chapter IDs, comfort/paused behavior, distance-based vortex intensity, route selection, and restoration of temporarily reassigned layers.
- Chromium/WebGL smoke test loads the actual Calling model in a generated haven, drives the real skid camera, measures the final composite against the opaque actor pixels and world-only pixels, and saves the reveal and isolated body as CI artifacts.
- Full manual completion and difficulty calibration of each chapter remain follow-up playtest work; CI checks targeted scenes, not every route or device. No Pages deployment or merge in this branch.
