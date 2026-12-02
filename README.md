# Splitline

A field stopwatch and lap notebook for the browser. Time an interval, capture each split, write down what happened, and keep the record on your own device.

![Splitline desktop interface](docs/preview-desktop.png)

Splitline is a zero-build static site. Drop it on GitHub Pages, any static host, or open it from a folder. There is no account, no backend, and no analytics.

## What it does

- **A precision stopwatch** with start, pause, resume, and reset.
- **Lap capture** with the lap time, the difference from the previous lap, total elapsed time, and the exact local clock time at the moment of the split.
- **A note for every lap**, plus a session-wide notes area for context and observations.
- **A fastest-lap marker**, and clear faster/slower comparison labels that do not depend on color alone.
- **Local autosave.** The current timer, laps, and notes are restored if you reload or revisit the page.
- **CSV export and copy-as-text**, both including lap notes and session notes.
- **A live local clock** in your device's time zone, with each lap retaining the timestamp at which it was recorded.
- **Keyboard control** with an off switch, accessible focus states, reduced-motion support, and responsive layouts down to small phones.
- **No dependency on a font CDN or API.** IBM Plex is self-hosted and all asset paths are relative.

<img src="docs/preview-mobile.png" alt="Splitline mobile interface" width="360">

## Host it on GitHub Pages

You only need the files in this folder. There is no build command and no package install.

### Option A: upload in the GitHub website

1. Create a new public repository on GitHub. GitHub Pages is free for public repositories.
2. Choose **Add file → Upload files**, then upload `index.html`, `styles.css`, `app.js`, `assets/`, `LICENSE`, and optionally this README, `.nojekyll`, and the `docs/` folder. Keep the `assets/` folder structure intact.
3. Commit the files to the `main` branch.
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Select the `main` branch and the **/(root)** folder, then save.

Your stopwatch will be live at:

```text
https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/
```

If you name the repository exactly `YOUR-USERNAME.github.io`, it will be served at `https://YOUR-USERNAME.github.io/`.

### Option B: use Git

From this folder:

```bash
git init
git add .
git commit -m "Add Splitline stopwatch"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/splitline.git
git push -u origin main
```

Then enable GitHub Pages in **Settings → Pages** as described above.

All paths are relative, so the site works from a repository subfolder as well as from a user site. `.nojekyll` is included to keep GitHub Pages from running Jekyll over the static files.

### Run it locally

Serve the folder over HTTP so the self-hosted fonts and clipboard behave as they do on GitHub Pages:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

Opening `index.html` directly will run the stopwatch, but Chrome and some other browsers block locally loaded webfonts from `file://` URLs, so the typography will fall back to system fonts. A local HTTP server is the closer preview.

## How to use it

- Press **Start** to begin timing.
- While the timer is running, press **Lap**. The new split appears at the top of the lap log, with an empty note field.
- Type context into **Session notes** at any time. Each lap also has its own inline note field.
- Use **Pause** and **Resume** as needed. Paused time is not included in the active elapsed time or lap durations, while every lap still records the real local clock time.
- **Reset** asks for confirmation before clearing the timer, laps, and notes. Export first if you need a permanent copy.
- **Copy log** puts a readable summary on the clipboard. **Export .csv** downloads the full record with notes.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / pause / resume |
| `L` | Record a lap while running |
| `R` | Open the reset confirmation |
| `Esc` | Close the reset dialog |

Single-key shortcuts can be turned off with the **Keys on/off** control in the footer. That preference is remembered separately from the session.

## Data and privacy

- Everything is stored in `localStorage` under `splitline.session.v1`.
- No data is sent to a server. The page makes no third-party requests.
- Clearing site data for the page deletes the saved session. Export a CSV if the record matters.
- A session can be open in more than one tab; each tab loads its own copy from local storage. Use one tab at a time for a single record.
- If the browser blocks local storage, the save indicator reports the failure. The stopwatch still works for the current page.

## Project structure

```text
.
├── index.html
├── styles.css
├── app.js
├── assets/
│   ├── favicon.svg
│   └── fonts/            # self-hosted IBM Plex, OFL 1.1
├── docs/                 # README preview images only
├── .nojekyll             # GitHub Pages
├── LICENSE
└── README.md
```

## Design notes

The interface borrows from field chronometers and ruled record sheets rather than the usual centered circular timer.

- **Palette:** warm drafting paper, near-black ink, oxide red for lap capture, forest green for running/faster/saved states, and amber for paused. No neon gradients or stock SaaS purple.
- **Type:** self-hosted IBM Plex Mono for numbers, labels, and controls, paired with IBM Plex Sans for reading text.
- **Structure:** a continuous, ruled page split into an instrument panel, a side notebook, and a dense lap ledger. Sections are separated by hairlines rather than floating cards.
- **Readability:** tabular numerals, a large time readout, uppercase micro-labels, visible focus rings, and labels on every icon-supported action.
- **Semantics:** status changes are announced politely, lap announcements use a dedicated live region, the elapsed readout has a non-chatty accessible label, and destructive actions use a native confirmation dialog.

### Customize

- Colours and the page measure live in the `:root` block at the top of `styles.css`.
- The two font families are defined in `@font-face` rules in the same file.
- All app logic is in `app.js`, with no framework or build step.
- If you change a colour, keep body text near 4.5:1 contrast against its background and form-control borders near 3:1.

## Browser support

Splitline is intended for current Chrome, Edge, Firefox, and Safari. It uses localStorage, `requestAnimationFrame`, and modern CSS. The reset dialog uses the native `<dialog>` element when available and falls back to a confirmation prompt; clipboard copy also has a fallback.

## License and credits

Splitline code is available under the [MIT License](LICENSE).

IBM Plex Mono and IBM Plex Sans are © IBM Corp. and licensed under the [SIL Open Font License 1.1](assets/fonts/OFL.txt).
