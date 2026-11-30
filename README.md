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

You need Node 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:5317. Set `PORT` to use a different port.

The server rebuilds the catalogue from the `images/` and `models/` folders on every request to `/frames.json`. Drop in new files and refresh the page.

### Static hosting

```bash
npm run build
```

This writes `frames.json` to the project root. After that, any static file server (GitHub Pages, Netlify, S3) can host the folder as it is. `frames.json` is git-ignored because it's generated.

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
scripts/manifest.mjs     Scans images/ and models/ and builds the catalogue
scripts/serve.mjs        Zero-dependency dev server
scripts/build-manifest.mjs  Writes a static frames.json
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

GitHub rejects files over 100 MB and warns above 50 MB. If carved models get that large, track `models/*.stl` with [Git LFS](https://git-lfs.com).
