# Ajeet Kumar Upadhyay · AI Engineer

The portfolio uses the Nischay-1 cover palette and follows a computer explorer from a mountain overlook to a postbox. A paper plane moves across the sky as you scroll, and a route climbs the mountain beside the experience timeline. The latest post links directly to the article. The Blog link opens the full index. The site hosts all fonts, artwork, scripts, and the résumé locally.

The theme selector is in the footer. Paper is the default. Blue, Violet, Sunset, and Graphite are also available. The website remembers your choice across pages.

In About, drag the globe horizontally to rotate it or use the pause button to stop its rotation and orbiting dot. The coral pin marks Noida. Use the grid and list buttons to switch project layouts. Open any project and use the arrow keys or the previous and next controls to explore the others. Escape returns focus to the link that opened the dialog.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by the dev server. The server rebuilds the Three.js and Motion bundle when its sources change.

## Build and verify

- `npm run build` creates the website in `dist/` for an HTTP server. When opening the site directly from disk, use `portfolio-offline.html` for the interactive version.
- `npm test` rebuilds the site and checks the web and offline versions in Chrome with Playwright and axe-core. It covers blog navigation, image enlargement, responsive layouts, scrolling in both directions, motion preferences, layout changes, dialog navigation, the WebGL fallback and résumé downloads. Set `CHROME_CHANNEL=msedge` to use an installed Edge browser.
- `npm run preview` renders the transparent globe fallback, refreshes the sharing image in `assets/preview.jpg` and saves review screenshots in `tmp/`. Use `npm run preview -- --share-only` to keep the globe unchanged. Run the build again to include the updated images.

The existing GitHub Pages workflow publishes `dist/` on a push to `main` or a manual workflow run. The build uses `SITE_URL` for the canonical URL and sharing metadata. It defaults to `https://ajeetkrup.github.io/`.

## Edit the portfolio

- Edit the introduction, project cards, detail templates, contact information and experience in `index.html`.
- Replace `assets/Ajeet-Kumar-Upadhyay-Resume.pdf` to update the résumé. The public version omits the phone number and telephone link.
- Edit `assets/style.css` for layout and colors. The six illustrated project covers share a square WebP sprite in `assets/instruments.webp`, in two columns and three rows. The `--tile` positions select a cover by project. The layout switch, dialogs, local time and clipboard interactions live in `src/app.js`.
- `src/movement.js` uses [Motion](https://motion.dev/docs/scroll) to track native scrolling. The system’s reduced-motion preference turns off the scroll effects. The project links and résumé still work with JavaScript disabled.
- The About section uses `src/orbit.js` for the rotating Earth and `src/planet.frag` for halftone shading, cartographic lines and the Noida marker. The illustrated sky is inline SVG in `index.html`. The hosted version loads one local Earth map after checking WebGL 2 and data-saving preferences. Other browsers show `assets/orbit.webp`. The portable file embeds the map for offline viewing.
- Font and library licenses and the planet texture credits are in `assets/licenses.txt` and `assets/editorial-license.txt`.

## Edit the blog

- The index is at [blog/index.html](blog/index.html). Each article keeps its figures in its own folder. The [inference post](blog/nischay-inference/) lets readers compare batch sizes after a retry. The [evaluation post](blog/nischay-evaluation/) includes an interactive calculator for rescoring 88 cases. The [training post](blog/nischay-1/) includes four original figures.
- Article typography and the blog layout are in `assets/writing.css`. The reading indicator and diagram viewer are in `src/writing.js`.
- For a new post, create its directory with an index.html file, update the blog index and the homepage latest post link, and add its folder name to `posts` in `scripts/build.mjs`. The hosted pages use directory URLs. The single-file edition uses local fragment links.
- To preview the site, use the development server or open `portfolio-offline.html` after building.

## Design references

- The [Leandro Puca](https://www.awwwards.com/sites/leandro-puca-portfolio) and [NunoPS](https://www.awwwards.com/sites/nunops-portfolio-2021) portfolios informed the scale of the name and its placement against an illustrated background. The two original mountain scenes in `assets/valley.webp` and `assets/post.webp` were made with the built-in image generator. See [MASTER.md](MASTER.md) for the design and motion choices.

- The 3D gallery and orbit treatment draw on [Chromasphere from MotionSites](https://motionsites.ai/design/form-study) and the drag interaction in [Globe Image Sphere by Systra Tools on 21st](https://21st.dev/@systra-tools/components/globe-image-sphere).
- The gallery’s scroll effects draw on [Portfolio Scroll Grid by Ruixen UI on 21st](https://21st.dev/@ruixen.ui/components/portfolio-scroll-grid). The project illustrations are original concept art created with the built-in image generator.
- [Panel reveal from Transitions.dev](https://transitions.dev/transitions/panel-reveal/) informed the easing and timing of the native project and contact dialogs. These references are design inspiration. The site ships its own HTML, CSS and JavaScript.
