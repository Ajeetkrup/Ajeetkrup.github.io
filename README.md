# Ajeet Kumar Upadhyay · Blue Hour

Open [the standalone portfolio](portfolio-offline.html) for a local preview. It includes both fonts, the artwork, scripts and downloadable résumé. The project and profile links open external sites.

The [original concept gallery](concepts/index.html) keeps all four previews for comparison. Each preview includes its own offline assets. [Build and test the previews](concepts/README.md) separately from the current site.

## Publish

The [dist folder](dist/) contains the complete static site. Publish its contents through a static host over HTTPS. There is no server, API key, analytics script, or remote font dependency. The email action uses the visitor’s mail app.

To update the public résumé, replace `assets/Ajeet-Kumar-Upadhyay-Resume.pdf` and rebuild.

The project examples run locally. The [AgentAirlock](https://agent-airlock-zeta.vercel.app/) examples illustrate privacy and access checks for clinical records, bank transfers, database queries and incident reports. The Cohort Lens comparison uses the [published counts for 60 synthetic records](https://github.com/Ajeetkrup/cohort-lens#evaluation) at the default 10% cutoff with review enabled. The citation, routing and contract examples illustrate decisions without calling a model. PursuitGuard’s token comparison uses the reported estimate of 7,040 versus 1,940 tokens over four turns.

For a known public URL, set `SITE_URL` to the complete HTTPS address of the portfolio, including any subdirectory, before building. This adds a canonical URL and an absolute social preview URL. Without a domain, the web build uses a relative preview path.

## Develop

Use Node.js 22 or later. From this folder, run `npm ci` once, then `npm run dev`. The development server listens on the local machine at [port 5173](http://127.0.0.1:5173). Refresh after changing files.

| File | Contents |
| --- | --- |
| `index.html` | Page content, project links, career history and metadata |
| `assets/style.css` | Local typography, responsive layout, motion and focus styles |
| `src/app.js` | Portfolio setup, project navigation and link history |
| `src/examples.js` | Shared interactive examples, local time and contact controls |
| `src/scroll.js` | Active section, compact navigation and career timeline |
| `src/sound.js` | Optional ambient chord and playback controls |
| `src/points.js` | Parametric surfaces for the interactive study in About |
| `src/render.js` | OGL shaders, camera framing and Canvas 2D fallback |
| `src/sculpture.js` | Shape transitions, playback, drag, keyboard and visibility behavior |

- `npm run build` regenerates the web bundle, `dist/` and `portfolio-offline.html`.
- `tar -a -c -f Ajeet-Upadhyay-Portfolio.zip -C dist assets index.html` packages the built site on Windows.
- `npm run preview` regenerates the fallback image and social preview, and saves review screenshots in `tmp/`. Run this before building if you change the hero.
- `npm test` rebuilds and checks the site in headless Chrome through a temporary local server. It checks desktop, tablet and mobile sizes, keyboard and touch input, reduced motion, the offline page, PDF downloads, fallback rendering and axe-core accessibility rules. The copy test uses a mock clipboard.

Preview and test use installed Chrome. Set `CHROME_CHANNEL` to `msedge` to use installed Microsoft Edge instead.

## Design and licenses

The [skyline illustration](concepts/artwork/bluehour.png) was made for the Blue Hour concept with the built-in ImageGen tool. [The original prompt](concepts/artwork/README.md#bluehourpng) is included with the other concept art. The site uses `assets/bluehour.webp` for the opening and contact views. The favicon pairs a crescent with the four-point star used in the hero. See [the design notes](MASTER.md).

The project notebook supports direct links such as `#gemmarouter`. Use the arrow keys while a project link is in focus to switch projects. Without JavaScript all six studies remain readable. The ambient chord starts only on request, pauses when the tab is hidden and does not use a recording or the microphone.

The Manrope type and orbital surface come from the supplied Latent Field study. The project examples use custom code. Interaction references include [HorizonX Cobalt Sphere](https://horizonx.so/tools/cobalt-sphere) for drag and keyboard controls, [Bencho Context Meter](https://bencho.dev/blocks/context-meter) for the token grid and [Transitions.dev](https://transitions.dev/) for the perspective change on the token count.

The interactions use custom code, [OGL](https://github.com/oframe/ogl) under the Unlicense and [Motion](https://motion.dev/) under MIT. The generated bundle carries the Motion notices. [Manrope](assets/manrope.txt) and [Newsreader](assets/newsreader.txt) are distributed locally under the SIL Open Font License.
