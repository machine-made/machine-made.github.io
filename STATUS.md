# STATUS

| Field | Value |
| --- | --- |
| Repo | machine-made/machine-made.github.io |
| House | machine-made |
| Line | identity |
| Visibility | public |
| Stage | live |
| Gate now | `mise run check` and `mise run browser` pass |
| Next task | Remove `generator/`, which nothing uses any more |
| Blocked by | nothing |
| Last green CI | none yet |
| Owner model | to assign |

## Proven

- `tests/site.js`: 16 projects; every address is in `tests/links.json`, every file the page loads is in `docs/`, every
  font ships its licence, only the demos page links the demos.
- `tests/physics.js`: critical impact parameter within 1e-9 of sqrt(27); bending of light within 1e-8 of direct
  quadrature; disc heat within 1e-7; rays marched without the table hit the same disc points within 0.5 %.
- `tests/browser.js`: the opening moves, also with reduced motion; pause stops it; no sideways scroll at 8
  widths from 320 to 1920 px; links are 44 px high on a phone; axe-core (`AXE`, required) finds 0 violations on both pages; without WebGL, or when
  the scene fails, every card shows its picture; the page asks no other site for anything.

## Open risks

- The project cards are written by hand in `docs/site.js`. A new public project needs a card there and a line in
  `docs/llms.txt` and `tests/links.json`.
- There is no CI for the checks in this repository. They run by hand before each merge.
