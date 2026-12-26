[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

`machine-made.github.io` is the machine-made website, live at https://machine-made.github.io/.

The page is plain HTML and JavaScript in `docs/`, with no build step and no library. It opens on a black hole that
runs in the browser.

| File | What it holds |
| --- | --- |
| `docs/index.html` | text and styles, the demos page included |
| `docs/site.js` | the project cards: names, lines and links |
| `docs/bh.js` | the light paths, the heat of the disc and the colours of the black hole |
| `docs/hero.js` | how the opening draws the black hole |
| `docs/models.js` | the 3D object on each card |
| `docs/gl.js`, `docs/page.js` | the renderer (WebGL2) and the page logic |
| `docs/img/` | one picture per card and one of the opening, for a browser without WebGL |
| `docs/patterns/` | the blog Algebraic Patterns: a front page and one folder per post |
| `docs/chaos-atlas/`, `docs/dynachaos/` | forward two old addresses |
| `tests/links.json` | every address the page may hold. A project goes in only when its repository is public |
| `generator/` | the generator of the first design. Nothing uses it; the next change removes it |

## The black hole

Light follows the exact paths around a black hole without spin (Schwarzschild). `bh.js` computes them once, as a
table, when the page opens; the page then reads one path per pixel, after the method of
[Real-time High-Quality Rendering of Non-Rotating Black Holes](https://arxiv.org/abs/2010.08735). The disc has the
heat profile of [Disk-Accretion onto a Black Hole](https://doi.org/10.1086/152990), the colour of a glowing body, and the shift in colour and
brightness from its speed and from gravity.

These parts are simplified: the hole has no spin, the disc is flat and thin, its temperature is chosen for the eye,
the pattern of the gas is painted, the delay of the light is left out, and the stars are invented.

## Check it

```
mise run check       # links, files, fonts, words, physics, syntax
mise run browser     # motion, pause, layout, axe-core, no WebGL; needs the playwright package and AXE=path/to/axe.min.js
python3 -m http.server -b 127.0.0.1 -d docs
```

`tests/physics.js` compares the black hole with independent answers: the critical impact parameter, the bending of
light, the heat of the disc, and rays marched in space without the table.

## Pages

Source: `main`, folder `/docs`.

## Licence

Apache-2.0. See [LICENSE](LICENSE). The fonts in `docs/fonts/` stay under the SIL Open Font License 1.1. See
`docs/fonts/mm-weft-OFL.txt` and `docs/fonts/mm-sans-OFL.txt`.
