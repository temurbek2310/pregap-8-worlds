# pregap / 8 worlds

Eight concept shops you scroll into. Each one opens on a single photograph, flies toward the product as you scroll, and lands in a 3D shop you can spin, browse and buy from.

**[Open the live site](https://pregap-8-worlds.vercel.app/)**

[![The title pregap / 8 worlds above a grid of eight product shops](og.jpg)](https://pregap-8-worlds.vercel.app/)

The brands, products and prices are fictional. Nothing is really for sale.

## The shops

Choose a picture to open that shop. Each has two editions.

| | |
|---|---|
| [![Velor: carbon helmets](outputs/frames/01-velor.jpg)](https://pregap-8-worlds.vercel.app/sites/01-velor/)<br>**[Velor](https://pregap-8-worlds.vercel.app/sites/01-velor/)** · Carbon helmets<br>Aero Chroma, Night Wing | [![Kalt: storm boots](outputs/frames/02-kalt.jpg)](https://pregap-8-worlds.vercel.app/sites/02-kalt/)<br>**[Kalt](https://pregap-8-worlds.vercel.app/sites/02-kalt/)** · Storm boots<br>Basalt 01, Tundra High |
| [![Monolith: pocket synths](outputs/frames/03-monolith.jpg)](https://pregap-8-worlds.vercel.app/sites/03-monolith/)<br>**[Monolith](https://pregap-8-worlds.vercel.app/sites/03-monolith/)** · Pocket synths<br>Field M1, Drone Box | [![Halden: titanium watches](outputs/frames/04-halden.jpg)](https://pregap-8-worlds.vercel.app/sites/04-halden/)<br>**[Halden](https://pregap-8-worlds.vercel.app/sites/04-halden/)** · Titanium watches<br>Fjord 38, Slate Open |
| [![Silt: botanical scent](outputs/frames/05-silt.jpg)](https://pregap-8-worlds.vercel.app/sites/05-silt/)<br>**[Silt](https://pregap-8-worlds.vercel.app/sites/05-silt/)** · Botanical scent<br>Wet Cedar, Pale Salt | [![Obscura: 35mm cameras](outputs/frames/06-obscura.jpg)](https://pregap-8-worlds.vercel.app/sites/06-obscura/)<br>**[Obscura](https://pregap-8-worlds.vercel.app/sites/06-obscura/)** · 35mm cameras<br>Silver M2, Noct 35 |
| [![Prisma: titanium eyewear](outputs/frames/07-prisma.jpg)](https://pregap-8-worlds.vercel.app/sites/07-prisma/)<br>**[Prisma](https://pregap-8-worlds.vercel.app/sites/07-prisma/)** · Titanium eyewear<br>Arc Zero, Ice Shield | [![Kiri: damascus knives](outputs/frames/08-kiri.jpg)](https://pregap-8-worlds.vercel.app/sites/08-kiri/)<br>**[Kiri](https://pregap-8-worlds.vercel.app/sites/08-kiri/)** · Damascus knives<br>Gyuto 210, Bunka 175 |

## Try this

- **Scroll, or choose "Scroll to enter"**, to fly from the photograph into the shop.
- **Drag the disc**, or use the mouse wheel, to spin it. The ring of text trails behind.
- **Hover over a line in the spec list** to bring it into focus.
- **Add to bag** and watch the disc arc into its case.

![The Kiri shop: a spinning disc, a spec list and a 3D case](docs/shop-kiri.png)

## How it works

All eight shops share one engine, [`pregap-engine.js`](sites/_shared/pregap-engine.js). Each shop's own page holds only its brand, colours, text and two editions.

1. **The flight.** Scrolling moves through a five-second film frame by frame. A spring smooths the movement, so it never jumps.
2. **The shop.** Near the end, a Three.js scene fades in with the disc, its text ring and the case. The rainbow on the disc is a custom shader, tinted for each brand.
3. **The text.** Words sharpen from coarse pixel blocks into real, selectable text.
4. **The covers.** Edition artwork is made in the browser from each shop's opening photograph.

Exact colours, type sizes and motion values are in the [design notes](docs/design-notes.md).

## Run it on your computer

You need [Node.js](https://nodejs.org). There is nothing to install or build.

```bash
git clone https://github.com/temurbek2310/pregap-8-worlds.git
cd pregap-8-worlds
node serve.mjs
```

Open http://localhost:8000. The films can't load if you double-click the HTML files, so use the server.

To compare the films side by side, open http://localhost:8000/outputs/.

## Add a shop

1. Add a 16:9 picture to `outputs/frames/` and a matching film to `outputs/videos/`. The current films are 5 seconds at 24 frames per second.
2. Copy a folder in `sites/` and rename it.
3. In its `index.html`, change the page title, the preview tags, the picture paths and the settings passed to `bootPregapSite`.
4. Add the shop to the list in the main [`index.html`](index.html).

## What's in the folders

| Path | Contents |
|---|---|
| `index.html` | The main page that links to all eight shops |
| `sites/` | One folder per shop, plus `_shared/` for the engine and styles |
| `outputs/` | Opening pictures, films and the film comparison page |
| `docs/` | README pictures and design notes |
| `storyboard.md` | The creative brief and the prompts for every picture and film |

## Credits

- The scrolling sequence and its rhythm are inspired by [`pregap-cd-shop`](https://github.com/Motionsites-AI/pregap-cd-shop) by Motionsites-AI.
- 3D is drawn with [Three.js](https://threejs.org) r170.
- The pictures and films are AI-generated, made with Google Flow.
