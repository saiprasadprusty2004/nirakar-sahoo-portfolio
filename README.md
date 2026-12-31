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

## Check the site

Run `npm run lint`, `npm run typecheck` and `npm run build`. Use `npm start` to serve the built site.

The checks use Playwright Core with an installed copy of Chrome. Set `PORTFOLIO_URL` to the local site address for the renderers and tests. They default to port 3217. For example, in PowerShell, with the site running on port 3000, use

```powershell
$env:PORTFOLIO_URL = 'http://127.0.0.1:3000'
node check.cjs
node sky-check.cjs
node motion.cjs
node scroll-check.cjs
```

`check.cjs` checks layout, themes, navigation, contact links, download response, key selection and dial interaction. `sky-check.cjs` checks section tracking and navigation highlight alignment across themes. Both save screenshots under `test-results/`. `motion.cjs` samples browser frame intervals during six keypresses, checks that the device stops drawing at rest, and exercises reduced motion and the no-WebGL fallback. Browser timings depend on the test machine and renderer.

Run `scroll-check.cjs` separately against the production build. It scrolls to the bottom and back at desktop and mobile viewport sizes. It checks that scrolling animates the sky without redrawing the instrument and verifies that the resting display retains its resolution. Run performance checks one at a time to avoid competing for GPU time.

## Credits

Based on Sai Prasad Prusty’s portfolio, including its navigation, theme storage, animation scheduler, adaptive rendering and rounded keyboard geometry. The original project adapts [Naresh Khatri’s 3D portfolio](https://github.com/Naresh-Khatri/3d-portfolio). Its MIT license is included. Fonts are served locally through the Geist package. Icons use react-icons.
