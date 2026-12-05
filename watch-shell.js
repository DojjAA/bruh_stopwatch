(() => {
  "use strict";

  const THEMES = {
    meridian: {
      name: "Meridian",
      index: "02",
      tagline: "Field stopwatch / solar order",
      kicker: "A field watch under the sun",
      heading: "The hour,<br><em>in hand.</em>",
      lede: "The complete field stopwatch, arranged beneath a low sky. Time the run, split the light, keep the whole record.",
      logKicker: "Run record / all splits",
      logTitle: "Lap ledger",
      notesTitle: "Session notes",
      notePlaceholder: "What are you timing? The conditions, the light, the feel of the run. Saved as you type.",
      emptyTitle: "No split has crossed the line yet.",
      emptyText: "Start the watch, then press Lap. Every split stays here with a place for a note.",
      dockAccent: "#e7b764",
      dockInk: "#132018"
    },
    fugue: {
      name: "Fugue",
      index: "03",
      tagline: "Field stopwatch / open score",
      kicker: "An open run, written in parts",
      heading: "Run.<br><em>Keep the score.</em>",
      lede: "The complete field stopwatch, set in the same bold measure as an interval score. Every split becomes a part on the record.",
      logKicker: "Parts on record",
      logTitle: "The lap score",
      notesTitle: "Session notes",
      notePlaceholder: "Set the scene. What is this run for, and what changed along the way? Saved as you type.",
      emptyTitle: "The score is still blank.",
      emptyText: "Begin the watch, then record a split. Every lap is listed here, with room for a note.",
      dockAccent: "#d7ff39",
      dockInk: "#10100e"
    },
    confluence: {
      name: "Confluence",
      index: "04",
      tagline: "Field stopwatch / one table",
      kicker: "A watch for hours that meet",
      heading: "A good hour,<br><em>precisely.</em>",
      lede: "The complete field stopwatch, gathered into one clear timetable. Every split takes its place in the record.",
      logKicker: "Run record / all stops",
      logTitle: "Lap timetable",
      notesTitle: "Session notes",
      notePlaceholder: "Add the context: where you are, what you are timing, and what the table cannot show. Saved as you type.",
      emptyTitle: "The timetable is empty.",
      emptyText: "Start the watch, then press Lap. Each split is entered here with its own note.",
      dockAccent: "#efc75b",
      dockInk: "#3f1512"
    },
    ledger: {
      name: "Ledger",
      index: "05",
      tagline: "Field stopwatch / on the record",
      kicker: "An account of minutes",
      heading: "Time,<br><em>on the record.</em>",
      lede: "The complete field stopwatch, kept as a receipt. Every lap gets a line; every note stays attached to its hour.",
      logKicker: "Receipt of hours",
      logTitle: "Lap account",
      notesTitle: "Session notes",
      notePlaceholder: "Write down what the running clock cannot. Context, conditions, the reason for the run. Saved as you type.",
      emptyTitle: "Nothing on the account yet.",
      emptyText: "Start the watch, then add a lap. Each split appears here as a new line on the receipt.",
      dockAccent: "#e0643f",
      dockInk: "#1b1410"
    }
  };

  const root = document.getElementById("watch-root");
  if (!root) {
    return;
  }

  const themeKey = document.body.dataset.theme || root.dataset.theme || "meridian";
  const config = THEMES[themeKey] || THEMES.meridian;
  root.dataset.theme = themeKey;

  const iconPlay = `
    <svg class="btn-icon icon-play" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M5.5 3.6a.7.7 0 0 1 1.07-.6l9.2 6.4a.7.7 0 0 1 0 1.2l-9.2 6.4a.7.7 0 0 1-1.07-.6V3.6Z"/>
    </svg>`;
  const iconPause = `
    <svg class="btn-icon icon-pause" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" focusable="false" hidden>
      <rect x="4.5" y="3.5" width="4" height="13" rx="0.4"/>
      <rect x="11.5" y="3.5" width="4" height="13" rx="0.4"/>
    </svg>`;
  const copyIcon = `
    <svg class="btn-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
      <rect x="7" y="7" width="9" height="10" stroke="currentColor" stroke-width="1.6"/>
      <path d="M13 7V3.8H4V14h3" stroke="currentColor" stroke-width="1.6"/>
    </svg>`;
  const exportIcon = `
    <svg class="btn-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
      <path d="M10 3v9M6.5 8.6 10 12l3.5-3.4M4 14.5v1.7h12v-1.7" stroke="currentColor" stroke-width="1.6"/>
    </svg>`;

  root.innerHTML = `
    <a class="skip-link" href="#startBtn">Skip to stopwatch</a>

    <div class="watch-shell">
      <header class="watch-mast">
        <div class="brand-block">
          <span class="brand-mark" aria-hidden="true"></span>
          <div class="brand-lockup">
            <p class="brand-name">${config.name}<span class="brand-index">${config.index}</span></p>
            <p class="brand-tagline">${config.tagline}</p>
          </div>
        </div>

        <p class="watch-study">${config.kicker}</p>

        <div class="local-clock" id="localClock" role="group" aria-label="Your local clock">
          <p class="clock-kicker">Your local time</p>
          <div class="clock-line">
            <time id="wallClock" datetime="">--:--:--</time>
            <span class="clock-zone" id="clockZone">local</span>
          </div>
          <p class="clock-date" id="clockDate">Reading the clock</p>
        </div>
      </header>

      <main class="watch-layout">
        <section class="instrument" aria-labelledby="themeTitle">
          <header class="instrument-head">
            <p class="kicker">Session timer</p>
            <p class="status" id="statusBadge" data-state="ready" role="status" aria-live="polite" aria-atomic="true">
              <span class="status-mark" aria-hidden="true"></span>
              <span id="statusText">Ready</span>
            </p>
          </header>

          <div class="theme-statement">
            <p class="kicker kicker--theme">${config.kicker}</p>
            <h1 id="themeTitle">${config.heading}</h1>
            <p class="theme-lede">${config.lede}</p>
          </div>

          <div class="readout-wrap">
            <div class="readout" id="timerReadout" role="timer" aria-label="Elapsed time: 0 seconds" aria-live="off">
              <span class="readout-main" id="timeMain" aria-hidden="true">00:00:00</span>
              <span class="readout-fraction" id="timeFraction" aria-hidden="true">.00</span>
            </div>
            <p class="readout-legend" aria-hidden="true">Hours&nbsp;&nbsp;Minutes&nbsp;&nbsp;Seconds&nbsp;&nbsp;Hundredths</p>
          </div>

          <div class="minute-rule" id="minuteRule" aria-hidden="true">
            <div class="minute-track"></div>
            <span class="minute-needle" id="minuteNeedle"></span>
            <div class="minute-labels"><span>0</span><span>15</span><span>30</span><span>45</span><span>60</span></div>
          </div>

          <div class="controls" role="group" aria-label="Stopwatch controls">
            <button class="btn btn-primary btn-start" id="startBtn" type="button" aria-keyshortcuts="Space">
              ${iconPlay}
              ${iconPause}
              <span id="startLabel">Start</span>
            </button>
            <button class="btn btn-lap" id="lapBtn" type="button" aria-keyshortcuts="L" disabled>
              <svg class="btn-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path d="M4 3v14" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
                <path d="M8 6.2h8M8 13.8h5.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
              </svg>
              <span>Lap</span>
            </button>
            <button class="btn btn-reset" id="resetBtn" type="button" aria-keyshortcuts="R" disabled>
              <svg class="btn-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path d="M4.1 7.2A6.7 6.7 0 1 1 3.4 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
                <path d="M4.4 3.1v4.3h4.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
              </svg>
              <span>Reset</span>
            </button>
          </div>

          <p class="shortcut-hint" id="shortcutHint">
            <span><kbd>Space</kbd> start / pause</span>
            <span><kbd>L</kbd> lap</span>
            <span><kbd>R</kbd> reset</span>
          </p>

          <dl class="telemetry" aria-label="Session readings">
            <div class="telemetry-item">
              <dt>Current lap</dt>
              <dd id="currentLap">—</dd>
            </div>
            <div class="telemetry-item">
              <dt>Last lap</dt>
              <dd id="lastLap">—</dd>
            </div>
            <div class="telemetry-item">
              <dt>Laps captured</dt>
              <dd id="lapCount">00</dd>
            </div>
            <div class="telemetry-item">
              <dt>Started</dt>
              <dd id="startedAt">—</dd>
            </div>
          </dl>
        </section>

        <section class="log" aria-labelledby="logHeading">
          <header class="log-head">
            <div class="log-heading">
              <p class="kicker">${config.logKicker}</p>
              <div class="log-title-line">
                <h2 id="logHeading">${config.logTitle}</h2>
                <span class="log-order" id="logOrder" hidden>Newest first</span>
              </div>
            </div>
            <div class="log-actions">
              <button class="btn btn-secondary" id="copyBtn" type="button" disabled>
                ${copyIcon}
                <span>Copy log</span>
              </button>
              <button class="btn btn-secondary" id="exportBtn" type="button" disabled>
                ${exportIcon}
                <span>Export .csv</span>
              </button>
            </div>
          </header>

          <div class="ledger" id="ledger" hidden>
            <div class="ledger-head" aria-hidden="true">
              <span>No.</span>
              <span>Lap time</span>
              <span>vs previous</span>
              <span>Total</span>
              <span>Local clock</span>
              <span>Note</span>
            </div>
            <ol class="lap-list" id="lapList" aria-label="Recorded laps, newest first"></ol>
          </div>

          <div class="empty-state" id="emptyState">
            <div class="empty-mark" aria-hidden="true">
              <span></span><span></span><span></span>
            </div>
            <div class="empty-copy">
              <p class="empty-title">${config.emptyTitle}</p>
              <p>${config.emptyText}</p>
            </div>
          </div>
        </section>

        <section class="notes-panel" aria-labelledby="notesHeading">
          <header class="notes-head">
            <div>
              <p class="kicker">Kept with this session</p>
              <h2 class="notes-title" id="notesHeading">${config.notesTitle}</h2>
            </div>
            <p class="save-state" id="saveState" data-state="idle" title="Notes and laps are stored in this browser">
              <span class="save-dot" aria-hidden="true"></span>
              <span id="saveStateText">Not saved yet</span>
            </p>
          </header>

          <div class="notes-body">
            <label class="visually-hidden" for="sessionNotes">Session notes</label>
            <textarea id="sessionNotes" name="sessionNotes" rows="5" placeholder="${config.notePlaceholder}"></textarea>
          </div>

          <footer class="notes-foot">
            <span id="noteCount">0 characters</span>
            <span>Private to this browser</span>
          </footer>
        </section>
      </main>

      <footer class="watch-foot">
        <span class="watch-foot-brand">${config.name} <span aria-hidden="true">/</span> Field watch</span>
        <span class="watch-foot-privacy">Original stopwatch functions. Local-first. No account. No tracking.</span>
        <button class="keys-toggle" id="keysToggle" type="button" aria-pressed="true">
          <span>Keys <span id="keysToggleText">on</span></span>
        </button>
      </footer>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite" aria-atomic="true"></div>
    <p class="visually-hidden" id="liveRegion" aria-live="polite" aria-atomic="true"></p>

    <dialog class="reset-dialog" id="resetDialog" aria-labelledby="resetTitle" aria-describedby="resetDescription">
      <form method="dialog">
        <p class="kicker">Clear the record</p>
        <h2 id="resetTitle">Reset this session?</h2>
        <p id="resetDescription">The running clock, every lap, and all notes will be cleared from this browser. This cannot be undone. Export a CSV first if you want to keep the record.</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary" type="submit" value="cancel" autofocus>Keep session</button>
          <button class="btn btn-danger" type="submit" value="confirm">Reset everything</button>
        </div>
      </form>
    </dialog>

    <template id="lapRowTemplate">
      <li class="lap-record">
        <div class="lap-cell cell-index">
          <span class="lap-number"><span class="lap-hash" aria-hidden="true">#</span><span class="lap-index">01</span></span>
          <span class="best-badge" hidden>Fastest</span>
        </div>
        <div class="lap-cell cell-lap">
          <span class="cell-label">Lap time</span>
          <span class="lap-time">00:00.00</span>
        </div>
        <div class="lap-cell cell-delta">
          <span class="cell-label">vs previous</span>
          <span class="lap-delta">—</span>
          <span class="delta-word">Baseline</span>
        </div>
        <div class="lap-cell cell-total">
          <span class="cell-label">Total</span>
          <span class="lap-total">00:00:00.00</span>
        </div>
        <div class="lap-cell cell-clock">
          <span class="cell-label">Local clock</span>
          <time class="lap-clock">--:--:--</time>
        </div>
        <div class="lap-cell cell-note">
          <label class="cell-label note-label" for="lap-note">Note</label>
          <textarea class="lap-note" id="lap-note" name="lap-note" rows="1" placeholder="Add an observation…"></textarea>
        </div>
      </li>
    </template>
  `;

  document.body.style.setProperty("--dock-accent", config.dockAccent);
  document.body.style.setProperty("--dock-ink", config.dockInk);
})();
