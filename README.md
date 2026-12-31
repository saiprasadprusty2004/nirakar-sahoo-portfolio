# Nirakar Sahoo

A one-page HR operations portfolio built with Next.js, React and Three.js. The content is rendered in HTML, with a keyboard and dial for exploring selected results. Light mode is the default. A theme selection is saved on the visitor’s device.

## Run locally

Use Node.js 22.13+ or 24 with npm. From this directory run `npm ci`, then `npm run dev`. Open [localhost](http://localhost:3000). No environment variables or third-party APIs are required.

## Update the portfolio

- Edit the employment history, metrics, skills, credentials and contact links in `app/data.ts`. Edit the introduction and contact copy in `app/page.tsx`.
- Replace `public/Nirakar-Sahoo.pdf` to change the downloadable résumé. The current file is the Senior HR Operations & Shared Services version and includes the candidate’s contact information.
- The location and relocation status are in `app/Header.tsx`. The case, controls and lighting live in `app/scene.ts`. Material textures are generated in `app/finishes.ts`. The display in `app/panel.ts` uses the site's local Geist variable typeface with lighter numerals, tracked captions and separately aligned symbols. The bars are decorative and do not represent a time series.
- After changing the model or its metrics, run `node render-console.cjs` against a development server to update the four WebP readouts in `public/console`. They serve as the initial image and the interactive fallback for reduced motion or unavailable WebGL.
- The scroll position and theme drive the landscape in `app/Sunset.tsx` and `app/sky.ts`. Run `node landscape.cjs` to regenerate the cloud and mountain textures if their source changes. With the server running, use `node sky-check.cjs --render` after landscape changes to refresh the day and sunset images for desktop and mobile.
- Black silk opens on every homepage load and refresh. A background tab waits until it becomes visible. Direct links to content sections and reduced motion skip the opening. `cloth.mjs` renders two deforming Three.js meshes in a short-lived worker. The shader computes fabric normals and moving highlights from the local slope of each fold. `npm run silk` bundles it separately so it can start before React. This runs automatically before `npm run dev` and `npm run build`.
- Phones, slower laptops and displays covered by the full-size video use a transparent 60 fps render of the same Three.js mesh where supported. This avoids compiling a third WebGL scene during startup. Rebuild both orientations with `node render-silk.cjs` after changing the shader. The renderer uses Chrome and FFmpeg with libvpx-vp9. Set `FFMPEG` if the executable is outside the search path. Use `?intro=live` to prioritise WebGL or `?intro=film` to test video on browsers with transparent VP9 playback.
- `app/glass.css` defines the theme colors, translucent surfaces and reflections. The edges and highlights are static gradients. Reintroducing a live backdrop blur on the scrolling panels would force the compositor to filter the animated sky repeatedly.
- The final CSS fallback uses three overlapping pleats on each side when the browser cannot run the mesh or play the video. Append `?intro=ivory` to compare the light CSS version. Run `node silk.cjs` to regenerate fallback textures.
- The console and sky initially use the stills above. After the opening, `app/stage.ts` starts each live scene in its own worker with OffscreenCanvas. Browsers without support run the same scene directly. Both paths keep the console at its resting resolution throughout a dial turn.

## Check the site

Run `npm run lint`, `npm run typecheck` and `npm run build`. Use `npm start` to serve the built site.

The checks use Playwright Core with an installed copy of Chrome. Set `PORTFOLIO_URL` to the local site address for the renderers and tests. They default to port 3217. For example, in PowerShell, with the site running on port 3000, use

```powershell
$env:PORTFOLIO_URL = 'http://127.0.0.1:3000'
node check.cjs
node experience-check.cjs
node arrival-check.cjs
node contrast-check.cjs
node sky-check.cjs
node performance.cjs
node performance.cjs --ivory
node motion.cjs
node scroll-check.cjs
```

`check.cjs` checks layout, themes, navigation, contact links, download response, key selection and dial interaction. `sky-check.cjs` checks section tracking and navigation highlight alignment across themes. Both save screenshots under `test-results/`. `motion.cjs` samples browser frame intervals during six keypresses, checks that the device stops drawing at rest, and exercises reduced motion and the no-WebGL fallback. Browser timings depend on the test machine and renderer.

Use the production build for timing checks. `performance.cjs` measures cold loads and frame intervals for both desktop and a simulated 3× pixel density phone with four logical cores and a 4× CPU slowdown. It verifies both workers are active and records console resolution during interaction and scrolling. This measures frame callbacks, not physical screen refreshes. `motion.cjs` and `scroll-check.cjs` exercise the direct WebGL fallback so they can inspect the contexts and draw calls. Run these checks one at a time to avoid competing for GPU time.

`experience-check.cjs` taps the Experience controls in both themes on a simulated phone with a 4× CPU slowdown. It checks how often the panel resizes per tap and whether the button stays in place.

`arrival-check.cjs` checks the reveal, repeat visits, deep links, skip behaviour and reduced motion. `contrast-check.cjs` samples the rendered sky and panels under the name, headings and experience section at desktop, tablet and mobile widths.

## Credits

Based on Sai Prasad Prusty’s portfolio, including its navigation, theme storage, animation scheduler, adaptive rendering and rounded keyboard geometry. The original project adapts [Naresh Khatri’s 3D portfolio](https://github.com/Naresh-Khatri/3d-portfolio). Its MIT license is included. Fonts are served locally through the Geist package. Icons use react-icons.
