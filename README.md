# <img src="brand/logo.svg" alt="Posey Booth" height="56">

Little booth, big poses. Posey Booth is a web photo booth with 4 designs (Cute, Film, Magazine, Neon), 4 layouts (4-cut strip, 3-cut strip, 2x2 grid, single), 5 filters,
a countdown, PNG download, printing and sharing. Plain HTML, CSS and JavaScript with no build step.
Photos are processed in the browser and never uploaded. A short "How it works" guide
opens on the first visit and from the button at the top right.

## Brand

Logo files and the app icon are in `brand/`. The brand sheet (name, logo rules, colours,
type and voice) is `brand/index.html`: with the server below running, open
http://localhost:8000/brand/.

## Run on this computer

    cd ~/photo-booth
    python3 -m http.server 8000 --bind 127.0.0.1

Open http://localhost:8000 and allow the camera.

## Use on phones

Browsers only allow the camera over HTTPS (or on localhost), so opening
`http://<your-computer-ip>:8000` on a phone will not work. Put these files on a
static host with HTTPS, such as GitHub Pages, Netlify or Cloudflare Pages.

## Customise

At the top of `app.js`: `BOOTH_TITLE` (text on each print), `FRAME_COLOR`, `INK`,
and the `LAYOUTS` and `FILTERS` tables. `FRAME_COLOR` and `INK` apply to the Cute design.

Each design is an entry in `THEMES` in `themes.js` (how its print is drawn) plus a
`:root[data-theme="..."]` block in `style.css` (how the page looks).

Fonts load from Google Fonts. Without internet the booth still works with a system font.
