# Time Studies

A small collection of local-first interfaces for keeping time. **Splitline** is the original field stopwatch and lap log. The four new studies take the idea elsewhere: light across a day, effort in intervals, the overlap between distant time zones, and a week spent by hand.

Everything is a zero-build static site. No accounts, no backend, no analytics, no third-party requests. Each interface is self-contained and works from the same folder.

[Open the Time Studies collection](studies.html)

![The Time Studies collection index](docs/preview-studies.png)

## The collection

| # | Study | Idea | Open |
| --- | --- | --- | --- |
| 01 | **Splitline** | A precise field stopwatch with lap splits, notes, and a CSV record. | [index.html](index.html) |
| 02 | **Meridian** | A live solar almanac: sunrise, first light, golden hour, sunset, dusk. | [meridian.html](meridian.html) |
| 03 | **Fugue** | An interval score for effort and rest, with editable parts and audio cues. | [fugue.html](fugue.html) |
| 04 | **Confluence** | A 24-hour meeting table for several cities, with a movable overlap window. | [confluence.html](confluence.html) |
| 05 | **Ledger** | A weekly allowance of hours, allocated line by line on a paper receipt. | [ledger.html](ledger.html) |

The collection entry point is [studies.html](studies.html). It is also linked from the Splitline masthead and footer.

![Meridian, Fugue, Confluence, and Ledger](docs/preview-four-studies.jpg)

## The four new studies

### 02 · Meridian — daylight, plotted

Meridian is an almanac rather than a timer. Choose one of 20 cities and any day; it draws the sun's actual altitude across that local day and reports sunrise, solar noon, golden hour, sunset, civil dusk, and the length of the day. A live countdown points to the next change of light, and an optional chime can sound while the page stays open. The palette is deep pine, chalk, and warm marigold; the interface is a panoramic arc with its controls on the bottom rail.

Solar events are calculated in the browser from the city coordinates. This is an approximate almanac, not a navigation instrument.

### 03 · Fugue — an interval score

Fugue turns interval training into a printed score. The current movement owns the left page; the right page is a vertical list of parts that can be jumped into directly. Choose one of three scores or compose your own with work, rest, rounds, preparation, and cool-down. Start, pause, skip, and reset sit in a deliberately off-centre transport block rather than a centred control cluster. Audio cues are optional.

The palette is warm paper, absolute black, and signal lime. The score strip is a working timeline: completed parts fade, the current part fills, and its own progress runs along the bottom edge.

### 04 · Confluence — a good hour for everyone

Confluence is a meeting planner, not a clock. Build a table of up to six places; a shared meeting window is chosen by stepping through the day, tapping any hour band, or asking it to find the overlap. Every city shows its local time and day shift, and the table's colour bands show working hours, waking hours, and night at a glance. A copyable brief records the meeting in every place.

The layout is a globe-spanning departure board: oxblood title block, pale mineral table, and a saffron meeting band. Controls live in the upper-right readout rather than in a card stack.

### 05 · Ledger — the week has a shape

Ledger is a weekly time budget. Give the week an allowance, name the things that should own some of it, and watch the unclaimed hours change. Lines can be renamed, trimmed by half-hours, added, or cleared. The account persists in local storage; the copyable receipt is a plain-text record.

The interface is a printed time receipt — deep umber, oat paper, a torn top and bottom edge, a barcode, and a receipt footer. The enormous remaining figure lives outside the paper, so the budget and its record read as two different objects.

## Study 01 · Splitline

A field stopwatch and lap notebook for the browser. Time an interval, capture each split, write down what happened, and keep the record on your own device.

![Splitline desktop interface](docs/preview-desktop.png)

- **A precision stopwatch** with start, pause, resume, and reset.
- **Lap capture** with lap time, difference from the previous lap, total elapsed time, and the local clock time at capture.
- **A note for every lap**, plus a session-wide notes area.
- **A fastest-lap marker**, and non-colour-only faster/slower labels.
- **Local autosave** for the timer, laps, and notes.
- **CSV export and copy-as-text**, including notes.
- **A live local clock** in the device time zone.
- **Keyboard control** with an off switch, visible focus states, reduced-motion support, and responsive layouts.
- **Self-hosted fonts**, no font CDN or API.

<img src="docs/preview-mobile.png" alt="Splitline mobile interface" width="340">

### Splitline keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / pause / resume |
| `L` | Record a lap while running |
| `R` | Open the reset confirmation |
| `Esc` | Close the reset dialog |

Single-key shortcuts can be turned off with the **Keys on/off** control in the footer. That preference is remembered separately from the session.

## Host it on a static host

You only need the files in this folder. There is no build command and no package install. All asset paths are relative, so the site works from a repository subfolder, a user site, or a plain folder.

### GitHub Pages, from the website

1. Create a new public repository. GitHub Pages is free for public repositories.
2. Choose **Add file → Upload files**, then upload `index.html`, `studies.html`, `meridian.html`, `fugue.html`, `confluence.html`, `ledger.html`, the matching CSS and JS files, `assets/`, `LICENSE`, and optionally this README, `.nojekyll`, and `docs/`. Keep the `assets/` folder structure intact.
3. Commit to the `main` branch.
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Select the `main` branch and the **/(root)** folder, then save.

Your site will be live at:

```text
https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/
```

The collection lives at `/studies.html`; the original stopwatch lives at `/`.

### Run it locally

Serve the folder over HTTP so self-hosted fonts, clipboard access, and the dialogs behave the same way they do on a host:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`. Opening the HTML files directly also works for most features, but some browsers restrict locally loaded webfonts and clipboard access from `file://` URLs.

## Project structure

```text
.
├── index.html            # Study 01 — Splitline
├── studies.html          # Collection index
├── meridian.html         # Study 02
├── fugue.html            # Study 03
├── confluence.html       # Study 04
├── ledger.html           # Study 05
├── styles.css            # Splitline styles
├── studies.css           # Collection styles
├── meridian.css
├── fugue.css
├── confluence.css
├── ledger.css
├── app.js                # Splitline logic
├── meridian.js           # Solar calculations and almanac state
├── fugue.js              # Interval engine and score editor
├── confluence.js         # Time-zone comparison and meeting table
├── ledger.js             # Weekly allowance and receipt state
├── assets/
│   ├── favicon.svg
│   └── fonts/            # Self-hosted IBM Plex + five additional OFL faces
├── docs/                 # README preview images
├── .nojekyll             # GitHub Pages
├── LICENSE
└── README.md
```

## Design notes

The collection was built as four genuinely different interfaces, not four skins of a timer.

- **No repeated shell.** Meridian puts its controls on a bottom rail under a panoramic sun arc. Fugue splits the page into a typographic stage and a black score strip. Confluence splits a title block from a 24-hour table and keeps its controls in the headline readout. Ledger puts a real-feeling receipt beside an oversized editorial number. None of them use a centred card with a circular dial.
- **Palettes with a point of view.** Pine and marigold; paper, black, and signal lime; oxblood, sage, and saffron; espresso, oat, and coral. There are no stock purple-blue SaaS gradients, no glassmorphism, and no default rounded dashboard cards.
- **Typography does real work.** Instrument Serif, Archivo Black, Bricolage Grotesque, and Fraunces each carry one study; DM Mono and IBM Plex Mono handle readings, labels, and fine print. All faces are self-hosted.
- **Interaction follows the idea.** Meridian's primary object is a live sky, not a start button. Confluence's meeting band is moved by touching the table itself. Fugue's parts can be jumped into. Ledger's primary action is adding a *line*, not starting a clock.
- **Accessibility is part of the build.** Every interactive control has a visible focus state and an accessible name; the timer and meeting readouts expose useful machine-readable labels; destructive actions confirm; reduced motion is honoured; dialogs use native `<dialog>` semantics.
- **The numbers remain honest.** Tabular numerals are used wherever values change; every page distinguishes what is local, what is estimated, and what is saved.

### Keyboard notes

- **Splitline**: `Space`, `L`, and `R` as listed above.
- **Fugue**: `Space` starts/pauses, `N` skips a part, `R` resets the score. Editing fields and open dialogs suppress single-key shortcuts.
- **Meridian**: left/right arrow keys move the selected day.
- **Confluence** and **Ledger**: all actions are native buttons, selects, and inputs and are fully keyboard reachable. In Confluence, the visible meeting bands are decorative; the stepper buttons provide the keyboard equivalent for moving the meeting.

## Data and privacy

- Everything is stored in `localStorage` on the device. No data is sent to a server. The pages make no third-party requests.
- Storage keys:
  - `splitline.session.v1` and `splitline.prefs.v1`
  - `timestudies.meridian.v1`
  - `timestudies.fugue.v1`
  - `timestudies.confluence.v1`
  - `timestudies.ledger.v1`
- Clearing site data for the site deletes the saved settings, scores, and ledger.
- If the browser blocks local storage, every interface still works for the current page; unsaved changes simply do not survive a reload. Splitline's save indicator reports the failure.
- Clipboard actions use the Clipboard API with a selection-based fallback.
- Meridian's chime is generated locally with the Web Audio API; it only sounds while the page is open and visible.

## Browser support

Intended for current Chrome, Edge, Firefox, and Safari. The collection uses `localStorage`, `Intl.DateTimeFormat` with IANA time zones, `requestAnimationFrame`, CSS custom properties, and modern layout primitives. Confluence and Fugue use the native `<dialog>` element when available, with a fallback. A browser with full IANA time-zone data is recommended for Confluence and Meridian.

## License and credits

Time Studies code is available under the [MIT License](LICENSE).

**IBM Plex Mono** and **IBM Plex Sans** are © IBM Corp. and licensed under the [SIL Open Font License 1.1](assets/fonts/OFL.txt).

The additional display and monospace faces are self-hosted and licensed under the SIL Open Font License 1.1. Their license files live in `assets/fonts/`:

- **Instrument Serif**
- **Archivo Black**
- **DM Mono**
- **Bricolage Grotesque**
- **Fraunces**

All names, places, scores, and ledger entries in the studies are illustrative. Meridian's solar calculations are approximate and intended for everyday planning, not navigation or scientific use.
