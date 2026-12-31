# Ajeet’s portfolio

## Direction

An illustrated mountain journey for people hiring an AI engineer and engineers reading about the work. A computer with the smile of the original terminal sits above the valley. Leave the sky open around the name. On phones, put the valley below the introduction. Let readers find the work and résumé before scrolling.

The projects read like an illustrated field guide. Each project has a plate, a subject and a short description. The list offers a faster way to scan. A route traces through the work history. The globe connects the landscape to Ajeet’s home in Noida.

Use the same paper and ink in the sky. The globe uses stippled shading and a curved coordinate grid, with a coral pin over Noida. Keep the sky illustration outside the text column. The same orbit and illustration remain visible when animation is disabled.

## Design tokens

The shared implementation lives in assets/style.css. Keep the five existing finishes. Paper (#fffbf1) and dark teal ink (#102f32) match the screen print. Coral (#fa6346) picks out the sun, scarf, logo and small marks. Use muted ink (#395154) for supporting text and green (#006552) for interactive text. Use mist (#e0f1e7) for the writing band. Use the corresponding theme variables on every surface.

Newsreader’s broad capitals and tapered strokes echo the lettering on a travel poster. Use it at display size for names and titles. Inter sets descriptions and controls. IBM Plex Mono sets short captions. Bundle all three locally.

Use a 4px spacing base, 8–16px within controls, 24–40px between groups and 84–132px between chapters. Align each section to the same fluid gutter. Give images small corners and a fine ink line. Reserve circles for icon controls and rounded ends for actions.

## Motion

Keep scrolling native. Move the distant view more slowly than the text. Ease the first screen into place once. Let the reader move from gallery to story by following the same illustration. Keep the navigation steady during page changes. Use cubic-bezier(.22,1,.36,1) for arrivals, 150ms for feedback, 290ms for panels and 460ms for the shared image. Disable movement on reduced motion. Preserve visible keyboard focus and restore it on dismissal.
