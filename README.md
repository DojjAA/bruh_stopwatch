# Time Studies

Five complete interface styles for the same precise stopwatch. **Splitline** is the original field stopwatch; **Meridian**, **Fugue**, **Confluence**, and **Ledger** are four new layouts with their own palettes, typography, and control positions. All five share the same full feature set.

Switch styles with the five small buttons fixed at the bottom of every page. The running clock, laps, notes, and saved state travel with you between styles. The same `app.js` engine runs every interface, so the feature set — including keyboard shortcuts, export, lap notes, recovery, and reset confirmation — is identical everywhere.

![Meridian, Fugue, Confluence, and Ledger](docs/preview-four-studies.jpg)

## Open a style

| # | Style | Character | Open |
| --- | --- | --- | --- |
| 01 | **Splitline** | Warm drafting paper, rules, a field ledger, and the original split-page stopwatch. | [index.html](index.html) |
| 02 | **Meridian** | Deep pine and marigold; an Instrument Serif sky, a low arc, and a bottom control rail. | [meridian.html](meridian.html) |
| 03 | **Fugue** | Cream, black, and signal lime; an off-centre score with a tall black lap panel. | [fugue.html](fugue.html) |
| 04 | **Confluence** | Oxblood, mineral green, and saffron; a timetable of laps and controls in the headline panel. | [confluence.html](confluence.html) |
| 05 | **Ledger** | Espresso, oat paper, and coral; a hand-kept receipt with a large Fraunces clock. | [ledger.html](ledger.html) |

The individual previews are available in `docs/`: [Meridian](docs/preview-meridian.png), [Fugue](docs/preview-fugue.png), [Confluence](docs/preview-confluence.png), and [Ledger](docs/preview-ledger.png).

## One stopwatch, five faces

Every style uses the same stopwatch engine and includes:

- **Precision timing** with start, pause, resume, and reset.
- **Lap recording** with lap time, difference from the previous lap, total elapsed time, and the local clock reading at capture.
- **A note for every lap**, plus a session-wide notes area.
- **Fastest-lap marking** and explicit faster/slower/even labels that do not rely on colour alone.
- **Live local clock** and a minute progress rule.
- **Local autosave.** The running clock, laps, and notes return if the page is reloaded.
- **CSV export and copy-as-text**, including every note.
- **Keyboard control** with an on/off switch: `Space` start/pause, `L` lap, `R` reset.
- **A reset confirmation** with a native dialog.
- **Accessible focus states**, reduced-motion support, and responsive layouts down to small phones.

The controls move deliberately between styles: Splitline uses a horizontal control row, Meridian a bottom rail, Fugue an oversized left-hand start block, Confluence a compact top-right control strip, and Ledger a vertical set of receipt-like actions. The functionality is identical.

## Style switcher and saved state

All five pages use the same storage keys. Switching style is a normal page navigation, and the state is flushed on `pagehide`, so a running watch returns on the next style with the elapsed time, laps, and notes intact. The five style buttons use `aria-current="page"` for the active style.

- `splitline.session.v1` — the shared session, laps, and notes.
- `splitline.prefs.v1` — the keyboard shortcut preference.

Nothing is sent to a server. The pages make no third-party requests. Clipboard actions use the Clipboard API with a selection-based fallback.

## Host it on a static host

There is no build step and no package install. All paths are relative.

1. Upload `index.html`, `meridian.html`, `fugue.html`, `confluence.html`, `ledger.html`, the CSS and JS files at the folder root, `assets/`, `.nojekyll`, and optionally this README and `docs/`.
2. Keep the `assets/` folder intact; the fonts and favicon live there.
3. On GitHub Pages, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and **/(root)**, then save.

The site will live at `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`. The original Splitline style is at `/`, and the other styles are at their matching `.html` paths.

### Run it locally

Serve the folder over HTTP so clipboard access and self-hosted fonts behave as they do on a host:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Opening the HTML files directly works for the timer in most browsers, but some block locally loaded webfonts or clipboard access from `file://` URLs.

## Project structure

```text
.
├── index.html            # 01 — Splitline
├── meridian.html         # 02 — Meridian
├── fugue.html            # 03 — Fugue
├── confluence.html       # 04 — Confluence
├── ledger.html           # 05 — Ledger
├── styles.css            # Splitline's own layout
├── meridian.css          # Meridian theme
├── fugue.css             # Fugue theme
├── confluence.css        # Confluence theme
├── ledger.css            # Ledger theme
├── watch.css             # Shared structure and functional styles
├── watch-shell.js        # Shared markup for the four new styles
├── dock.css              # Five-button style switcher
├── app.js                # The one stopwatch engine used by every style
├── assets/
│   ├── favicon.svg
│   └── fonts/            # Self-hosted IBM Plex + five additional OFL faces
├── docs/                 # README preview images
├── .nojekyll
├── LICENSE
└── README.md
```

The four new pages contain a small shell and load `watch-shell.js` followed by the shared `app.js`. Splitline keeps its original page markup and styling while using the same engine and storage.

## Design notes

- **One behaviour, five visual arguments.** Splitline is a ruled field notebook; Meridian a dark solar instrument; Fugue a loud printed score; Confluence a cool civic timetable; Ledger a warm paper receipt. The structural hierarchy changes rather than merely recolouring the same cards.
- **Palettes with a point of view.** Warm paper and oxide red; pine and marigold; paper, black, and signal lime; oxblood, sage, and saffron; espresso, oat, and coral. There are no stock purple-blue SaaS gradients, glass panels, or rounded dashboard cards.
- **Type carries the style.** IBM Plex, Instrument Serif, Archivo Black, Bricolage Grotesque, DM Mono, and Fraunces are self-hosted. The number displays, labels, and fine print stay tabular and legible.
- **The controls are part of the composition.** Their positions change per style without changing the underlying function or keyboard shortcuts.
- **Local by construction.** No account, analytics, font CDN, or network API. Everything needed to run the page lives in this folder.

## Browser support

Intended for current Chrome, Edge, Firefox, and Safari. The app uses `localStorage`, `requestAnimationFrame`, `Intl.DateTimeFormat`, CSS custom properties, and modern layout primitives. The reset dialog uses the native `<dialog>` element when available and falls back to `window.confirm`. Clipboard copy also has a fallback.

If a browser blocks local storage, the stopwatch still works for the current page; use **Export .csv** before closing.

## License and credits

Time Studies code is available under the [MIT License](LICENSE).

**IBM Plex Mono** and **IBM Plex Sans** are © IBM Corp. and licensed under the [SIL Open Font License 1.1](assets/fonts/OFL.txt).

The additional faces are self-hosted and licensed under the SIL Open Font License 1.1. Their licence files live in `assets/fonts/`:

- **Instrument Serif**
- **Archivo Black**
- **DM Mono**
- **Bricolage Grotesque**
- **Fraunces**
