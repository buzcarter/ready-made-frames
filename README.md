# ready-made *frames*

A gallery-style catalogue of 3D-printable picture frames. Browse the collection, open any design in an interactive 3D viewer, and see it in twenty finishes before you print.

![The collection grid](docs/screenshots/catalogue.jpg)

## Browse the collection

Every design has its own catalogue number, a name and a set of photographs. Hover over a card to see the second photograph. Designs marked **3D Model** come with a printable STL file.

- **Filter** to show every design, only those with a 3D model, or those still waiting for one.
- **Sort** by catalogue number, name, or most recently updated.
- **Click a wood swatch** under any card to open that frame in that wood straight away.

## See it in 3D

Open a design to view the frame from any angle. Drag to turn it, scroll to zoom, and right-drag to slide it around.

![A carved corner rail in walnut](docs/screenshots/viewer-walnut.jpg)

### Twenty finishes

Pick a finish and the frame changes instantly. Wood grain runs along each side of the frame and meets at the corners, as it would on a real mitred frame.

| Group | Finishes |
| --- | --- |
| Wood | Walnut, Teak, Light Maple, White Oak, Cherry, Mahogany, Ebonized Oak, Limed Oak |
| Painted | Gallery White, Matte Black, Sage, Oxblood, Ink Blue |
| Metal | Gilt, Brushed Brass, Silver Leaf, Antique Bronze |
| Stone | Travertine, Carrara Marble, Nero Marquina |

![Frame No. 0913 in gilt](docs/screenshots/viewer-gilt.jpg)

### Viewer tools

| Tool | What it does |
| --- | --- |
| Spin | Slowly turns the frame. Stops as soon as you grab it. |
| Front | Shows the frame straight on. |
| Reset | Returns to the starting view. |
| CCW / CW | Turns the frame a quarter turn on its face. Each frame remembers its turn. Keys: `[` and `]`. |
| Flip | Shows the back of the frame. |
| Measure | Click two points on the frame to measure between them, in millimetres and inches. |
| Snapshot | Saves a PNG picture of exactly what you see. |
| Backdrop | Switches between a light and a dark backdrop. |
| Full screen | Fills your screen with the frame. Key: `F`. Press `Esc` to leave. |

Each page lists the frame's overall size, depth and triangle count, and has a **Download STL** button. Every design and finish has its own link (for example `#/frame/1014/walnut`), so you can share exactly what you're looking at.

---

## For developers

### Running locally

You need Node 20 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:5317. Set `PORT` to use a different port.

The server rebuilds the catalogue from the `images/` and `models/` folders on every request to `/frames.json`. Drop in new files and refresh the page.

### Publishing

The site is published in two places. Both are plain static builds in `dist/`.

| | Cloudflare Pages (full site) | GitHub Pages (demo) |
| --- | --- | --- |
| Build | `npm run build` | `npm run build:github` |
| STL files | Served from R2 at `/models/*` | Copied into `dist/models/` |
| Models listed | Local files plus everything in `models.lock.json` | Only the STLs committed to git |
| File size limit | None for STLs (images and code: 25 MiB) | 100 MiB per file |
| Deploys | When Cloudflare sees a push to `main` | GitHub Action on every push to `main` |

To check a build before publishing:

```bash
npm run build && npm run preview
```

The preview runs at http://localhost:5318. It serves `dist/` exactly as built and fills in `/models/*` from your local `models/` folder in place of R2.

### STL files and R2

New STLs are not committed to git: `.gitignore` excludes `models/*.stl`. The two demo models that were already committed stay in the repo and power the GitHub Pages demo.

The full site keeps its STLs in a Cloudflare R2 bucket. A Pages Function, [functions/models/[[path]].js](functions/models/[[path]].js), serves them at `/models/<file>` on the site's own address. That means no extra domain and no CORS setup. Downloads, resumable range requests and browser caching all work.

To publish new or changed models:

```bash
npm run sync-models
```

This uploads every STL in `models/` that has changed since the last sync. It then records each file's size and checksum in `models.lock.json`. **Commit `models.lock.json`**: the Cloudflare build uses it to list models that aren't in git. Add `-- --dry-run` to see what would upload, or `-- --force` to upload everything again.

### Cloudflare setup (once)

1. Log in to Cloudflare from this machine:

   ```bash
   npx wrangler login
   ```

2. Create the bucket named in [wrangler.toml](wrangler.toml):

   ```bash
   npx wrangler r2 bucket create ready-made-frames-models
   ```

3. Upload the models with `npm run sync-models`, then commit `models.lock.json`.

4. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**. Choose this repository and set:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`

   The `MODELS` R2 binding comes from `wrangler.toml`, so you don't set it in the dashboard.

5. The site goes live at `ready-made-frames.pages.dev`. To use your own domain, open **Custom domains** in the Pages project.

### GitHub Pages setup (once)

In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**. After that, [the workflow](.github/workflows/pages.yml) publishes the demo on every push to `main`, at `https://<user>.github.io/ready-made-frames/`.

### Adding designs

Files are grouped by their four-digit catalogue number. Everything after the number is optional.

| File | Meaning |
| --- | --- |
| `images/1014-gilded-01.jpg` | Design 1014, named "Gilded", image 1. The first image is the card photo. |
| `images/1014-gilded-02.jpg` | Image 2, shown when you hover over the card. |
| `images/3066-shadow-box-02-detail.png` | Image 2, with the caption "Detail". |
| `models/1014.stl` | The 3D model. |
| `models/1014-11x14.stl` | An extra model, shown as a variant labelled "11x14". |

Images can be `.jpg`, `.png`, `.webp`, `.avif` or `.gif`. Models must be `.stl`, either binary or ASCII.

To set a display name or description, add an optional `frames.meta.json` in the project root. Its values override the ones taken from file names:

```json
{
  "0913": { "name": "Rope & Rosette", "description": "Carved rope moulding with a fluted cove." }
}
```

### Project layout

```text
index.html               Page shell, fonts and the three.js import map
assets/app.js            Routing, the catalogue grid and the frame page
assets/viewer.js         three.js viewer: STL loading, orientation, UVs, lighting, tools
assets/finishes.js       Finish definitions and procedural texture painter
assets/styles.css        All styles
scripts/manifest.mjs     Scans images/ and models/ (and models.lock.json) and builds the catalogue
scripts/serve.mjs        Zero-dependency dev server, and dist/ preview with --dist
scripts/build.mjs        Builds dist/ for Cloudflare or GitHub Pages, and checks file sizes
scripts/sync-models.mjs  Uploads changed STLs to R2 and updates models.lock.json
functions/models/        Cloudflare Pages Function serving /models/* from R2
wrangler.toml            Cloudflare Pages project and R2 binding
models.lock.json         STLs uploaded to R2 (created by sync-models; commit it)
.github/workflows/       GitHub Pages demo deploy
docs/screenshots/        Images used in this README
```

### How the viewer works

- **Loading:** STLs are fetched with progress reporting and parsed by three.js's `STLLoader`. The last four parsed models are kept in memory, so switching back and forth is instant.
- **Orientation:** the model's thinnest axis is treated as the frame's depth and turned to face the camera, then the model is centred. Face normals are always recalculated, because many exporters write zeros.
- **Mitred grain:** STLs have no texture coordinates, so the viewer generates them. Each triangle is assigned to the nearest side of the frame using a 45° split from the corners. Its texture is then projected so the grain runs along that side. Each side gets a small random offset so neighbouring pieces don't match.
- **Finishes:** textures are painted on a canvas at runtime from repeating noise (grain, pores, marble veins, travertine pits, metal mottling). They're built when first used and then cached. Materials are `MeshPhysicalMaterial` with roughness, clearcoat and metalness set per finish, lit by a `RoomEnvironment` plus a shadow-casting key light.
- **Rendering:** a frame is only redrawn when something changes (camera, spin, animation, finish), so a still viewer uses no GPU time.
- **Full screen:** uses the Fullscreen API. Where that isn't allowed (for example iPhone Safari), the viewer fills the browser window instead.
- **Saved preferences:** the last finish, filter, sort, backdrop and each frame's quarter turns are kept in `localStorage`.

### Dependencies

There are none at build time. In the browser, three.js 0.170.0 is loaded from jsDelivr through an import map, and fonts (Jost and Cormorant Garamond) come from Google Fonts.

### Large files

STLs in R2 have no practical size limit; wrangler uploads files up to 300 MiB each. The build stops with an error if any file in `dist/` is too large for its host: 25 MiB on Cloudflare Pages, 100 MiB on GitHub.
