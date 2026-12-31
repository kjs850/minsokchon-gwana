[한국어](./README.md) | **English** | [中文](./README.zh.md) | [日本語](./README.ja.md)

# After the Snow at Yongguamun

> 🌐 **Live Demo (GitHub Pages)**: https://kjs850.github.io/minsokchon-gwana/
>
> Walk around directly in a current version of Chrome, Edge, or Safari with WebGPU support—no installation required. (Light tracing takes a few seconds on initial load.)

![Yongguamun Gate at sunset](./docs/screenshots/yongguamun.jpg)

A real-time first-person 3D scene built with Three.js (WebGPU/TSL). It recreates the real **government office quarter (Gwana) and performance ground** of the Korean Folk Village in Yongin, changing only the season and time of day to a winter evening just after snowfall. You can walk through Yongguamun Gate into the middle yard, past Jingwonmun Gate to Dongheon (the main hall), or head the other way past the pavilion down into the round open-air performance ground.

## Screenshots

| ![Jingwonmun Gate](./docs/screenshots/jingwonmun.jpg) | ![Dongheon, the main hall](./docs/screenshots/dongheon.jpg) |
| :---: | :---: |
| Jingwonmun Gate (澄源門) & middle yard | Dongheon (東軒) & court yard |
| ![Pavilion and full moon](./docs/screenshots/pavilion.jpg) | ![Performance ground](./docs/screenshots/arena.jpg) |
| Full moon rising over the pavilion (亭子) | Round open-air performance ground |

![Yongguamun Gate at blue hour](./docs/screenshots/bluehour.jpg)
*Press `T` to switch between sunset and blue hour.*

## What Matches Reality & What Differs

- **Layout and proportions**: Footprints were measured from satellite imagery; heights and bay counts were estimated from 360° photographs. Building heights are estimates from photos and may differ slightly from real measurements.
- **Terrain**: The hill behind the office and the distant ridgelines use real elevation data.
- **Artistic additions**: Snow, evening light, cheongsa-chorong silk lanterns, and warm interior lights were added for atmosphere. Because no snowy photos of this exact spot were available, snow accumulation was referenced from other tiled-roof photos.
- **Omitted**: Event banners, signs, commercial logos, and the fabric awning over the performance ground. The illegible Dongheon name board was left blank.
- **Music**: Edited from real performance recordings released by the [National Gugak Center](https://www.gugak.go.kr/digitaleum/) under KOGL Type 1 (attribution).
- All models and textures are generated procedurally in code. Reference photos were used only for observation and measurement and are not included in the repository.

## Running Locally

```bash
npm install
npm run dev      # http://127.0.0.1:5211
```

Requires a modern browser with WebGPU support (Chrome, Edge, or Safari). Initial loading traces lighting for a few seconds.

| Key | Action |
|---|---|
| WASD (`Shift`: faster) | Walk |
| Arrow keys, `Q` / `E` | Look around (can be used while walking) |
| Click / drag, `Esc` | Look with mouse / release mouse |
| `F` | Open / close nearby place description |
| `T` | Toggle sunset / blue hour |
| `N` | Start / stop snowfall |
| `G` | Toggle bounced (indirect) light for comparison |
| `M` / `J` | Toggle music / next piece |
| `H` / `I` | Help / performance overlay |

**Languages**: Korean (한국어), English, Simplified Chinese (中文), and Japanese (日本語). Switch via the buttons at the top right; the default follows your browser language. An info button appears near 11 points of interest, and pressing action keys briefly explains what changed. All UI strings live in `src/ui/text.js`.

Language, music state, help visibility, and volume are saved in the browser. Due to browser autoplay policy, audio starts after the first click or key press.

URL parameters: `?lang=ko|en|zh|ja` `?dpr=1` (lighter) `?dpr=2` (sharper) `?spp=2048` (GI samples) `?hdr=0|1` (force HDR canvas) `?cam=x,y,z,tx,ty,tz`

## GitHub Pages Deployment

Every push to `main` automatically builds (`npm ci && npm run build`) and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

- **Live URL**: https://kjs850.github.io/minsokchon-gwana/
- **Repository**: https://github.com/kjs850/minsokchon-gwana
- **Settings**: **Settings → Pages → Build and deployment → Source: GitHub Actions**

Because WebGPU requires a secure context (HTTPS), keep HTTPS enabled when using a custom domain.

## Rendering Architecture

- **Global Illumination** `src/gi`: Builds a BVH from static geometry and runs a WGSL compute path tracer that progressively computes lightmaps for walls and floors alongside three nested irradiance volumes (inside Dongheon, the yards, and the whole quarter). Hanji paper doors and lanterns are sampled as area lights. Sky light and artificial light are stored separately so switching time of day does not require re-tracing.
- **Roofs** `src/roof`: Generates 20 tiled roofs—including rafters, purlins, tiles, ridges, and snow—from a single dimension table in `src/core/layout.js`. Valleys on intersecting roofs share the same height function.
- **Snow** `src/core/snow.js`, `src/ground`: Keeps snow out from under eaves while piling it thickly on walls and branches. Footprints and swept paths share one height function so walking height matches the rendered ground.
- **Reflections** `src/core/planar.js`: Wet earth and stone integrate GGX lobes stochastically over HDR planar reflections.
- **Visibility & LOD** `src/core/detail.js`, `src/core/visible.js`: Meshes occluded behind walls or gates from the current spot are skipped using a precomputed table in `public/assets/visible.json`. Distant tiles swap to simplified geometry, and slower machines lower internal resolution automatically.
- **Post-processing** `src/post`: GTAO, TRAA, bloom, lens distortion, chromatic aberration, GPU auto-exposure, and film grain. Outputs to an extended-range canvas on HDR displays.
- **Audio** `src/audio`: Six traditional pieces (~13 min total) play in sequence from `public/assets/music` (gayageum sanjo, cheongseonggok, geomungo sanjo, daegeum sanjo), assembled from National Gugak Center phrases with janggu accompaniment. Wind, firewood, and footsteps are synthesized in real time via Web Audio.
- **Scene Modules**: `src/env` (sky, moon, ridges), `src/ground` (earth, snow, arena seats), `src/front` (Yongguamun & gate rows), `src/inner` (Jingwonmun & side wings), `src/hall` (Dongheon), `src/around` (stage, pavilion, surroundings), `src/trees` (trees & rear hill), `src/fx` (smoke, snow), `src/kit` (shared building parts). All placement is centralized in `src/core/layout.js`.

References and factual sources for the place descriptions are documented in [`docs/SOURCES.md`](./docs/SOURCES.md).

## Music Attribution

This work uses edited recordings from the **Digital Korean Traditional Music Instruments** collection (*Seong Geum-yeon-ryu Gayageum Sanjo*, *Han Gap-deuk-ryu Geomungo Sanjo*, *Daegeum Sanjo*, *Cheongseonggok*, and *Folk Accompaniment Janggu*), created and published by the **National Gugak Center** under the Korea Open Government License (KOGL) Type 1 (free use with attribution). Originals are freely available at the [National Gugak Center Digital Archive](https://www.gugak.go.kr/digitaleum/). Please preserve this attribution when modifying or republishing this project.
