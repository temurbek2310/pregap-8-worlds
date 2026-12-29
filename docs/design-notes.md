# Design notes

Colours, type and motion values behind [pregap / 8 worlds](../README.md).

## Experience Architecture

Every site runs inside a fixed **1600 &times; 900 letterbox-free design stage** scaled smoothly to the viewport using CSS logical offsets (`--dx`, `--dy`). One scroll — or one click on **`Scroll to enter`** — drives the entire cinematic sequence:

```mermaid
flowchart LR
    A["0% · Intro Still<br/>(contain + blurred backdrop)"] -->|"Scroll or click<br/>3.2s auto-ride"| B["2%–98% · Scrubbed Film<br/>(240 Hz spring · blob: URL)"]
    B -->|"65.5% threshold"| C["3D Holographic Disc<br/>(GLSL rainbow + ribbon)"]
    C -->|"72%–74% threshold"| D["Shop Stage<br/>(Pixel-dissolve UI + case)"]
    D -->|"Hover spec item"| E["Focus Blur + 15s Bar"]
    D -->|"Drag / Wheel flick"| F["Spin + Ribbon Chain Lag"]
    D -->|"Add to bag"| G["Bezier Arc into 3D Case<br/>Lid Snap + Next Edition"]
```

---

## Design System &amp; Motion Tokens

This project keeps the chrome radically monochrome so **100% of the palette comes from the photography and shader light**.

### Surface &amp; Color Palette

| Token | Value | Role |
| :--- | :--- | :--- |
| `--bg` | `#0d100e` | Cold desaturated canvas ground |
| `--fg` | `#ffffff` | Primary typography &amp; active button fill |
| `--muted` | `rgba(255,255,255,.58)` | Secondary metadata &amp; quiet UI |
| `--track` | `rgba(255,255,255,.35)` | 128&times;3 px transport progress bar track |
| Button invert | `#ffffff` &harr; `#0a0b0b` | `Add to bag` hover transition (`.25s`) |
| Shop veil | `blur(14px) brightness(.88)` | Atmospheric backdrop over final zoom frame |

### Per-Brand Shader Tints (`accentHex`)

| # | Brand | Accent | Material Reference | Atelier |
| :-: | :--- | :---: | :--- | :--- |
| 01 | **VELOR** | `#7ef0ff` | Iridescent chrome-rainbow visor over 3K carbon | Milan |
| 02 | **KALT** | `#92b8b4` | Wet volcanic basalt &amp; North Atlantic sea mist | Reykjav&iacute;k |
| 03 | **MONOLITH** | `#ffcf86` | Warm amber micro-LEDs on raw 6061 aluminum | Stockholm |
| 04 | **HALDEN** | `#a3c6ff` | Domed sapphire crystal over steel-blue twilight | Zurich |
| 05 | **SILT** | `#dfcf9a` | Pale amber botanical extrait in heavy flint glass | Grasse |
| 06 | **OBSCURA** | `#7be4be` | Multi-coated emerald optical glass element | Classic 35mm |
| 07 | **PRISMA** | `#c6e6ff` | Silver-blue mirrored beta-titanium wrap lenses | Sabae |
| 08 | **KIRI** | `#b4c9d6` | Folded 67-layer Damascus carbon steel bevel | Sakai |

### Typography Scale &amp; Mixed-Style Titles
- **Body / UI:** `"Helvetica Neue"` weight `500`, auto-probed at boot with automatic Google Fonts **`Inter`** fallback.
- **Edition Titles:** Blurred (`3.6px`) mixed-face lockup combining **italic serif initial** (`Georgia`), **grotesque sans** (`Helvetica Neue`), and a **monospaced pixel-accent glyph** (`Courier New`) — sweeping cleanly into focus on edition switch.
- **Spec List:** `27px / 1.08`, tight `-0.04em` tracking, `text-indent: 3.6em`, superscript `01..09` indices (`11px`). Hovering any spec blurs all siblings (`blur(4px)`) and starts a 15-second animated preview loop on the transport bar.
- **Pixel-Dissolve Engine:** Uses the **CSS Custom Highlight API** (`::highlight(...)`) with cached offscreen low-res glyph grids so every UI string refines from coarse pixel blocks → fine blocks → crisp live DOM text.

### Key Motion Physics

| Interaction | Parameters |
| :--- | :--- |
| Scroll spring | `240 Hz` substeps, stiffness `60`, damping `15.5`, snap at `2e-4` |
| Auto-scroll (`ride`) | `3200 ms` forward (`Scroll to enter`), `2000 ms` return (wordmark) |
| Film scrubbing | `ArrayBuffer → blob:` URL, single in-flight seek, 49-point easing map + `brake()` |
| Disc spin &amp; throw | Auto-spin `1.15 rad/s`, drag sensitivity `0.0085 rad/px`, clamped `&plusmn;18 rad/s` |
| Ribbon lag | Spring-coupled trailing angle + centrifugal flare up to `1.24&times;` |
| Bagging arc | Quadratic B&eacute;zier arc (`+340px` apex), lid opens `&minus;0.7&pi;`, spring bounce close (`420 / 14`) |

---

## Asset Pipeline &amp; Prompt Blueprint

All 16 media assets (`8` opening frames + `8` five-second zoom-in films) were planned in [`storyboard.md`](../storyboard.md) and generated inside **Google Flow**:

| Stage | Model | Specs |
| :--- | :--- | :--- |
| Opening Hero Frames (`outputs/frames/`) | `Nano Banana 2.1` (`Thinking: Medium`) | `16:9` &middot; `1K` JPG |
| Scroll-Zoom Films (`outputs/videos/`) | `Omni 1.2 Flash` (`Frames` mode, start keyframe) | `16:9` &middot; `720p` &middot; `5s` &middot; `24 fps` MP4 |
| Disc &amp; Case Edition Covers | Runtime HTML5 `<canvas>` synthesizer | Square-cropped &amp; graded straight from each hero frame |

