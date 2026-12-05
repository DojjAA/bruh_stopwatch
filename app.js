(() => {
  "use strict";

  const STORAGE_KEY = "splitline.session.v1";
  const PREFS_KEY = "splitline.prefs.v1";
  const APP_NAME = document.body.dataset.appName || "Splitline";
  const APP_TITLE =
    document.body.dataset.appTitle || "Splitline — Field Stopwatch & Lap Log";
  const APP_SLUG = document.body.dataset.appSlug || "splitline";
  const SAVE_DELAY = 500;
  const TOAST_DURATION = 3400;
  const MAX_LAP_NOTE_HEIGHT = 156;

  const byId = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    localClock: byId("localClock"),
    wallClock: byId("wallClock"),
    clockZone: byId("clockZone"),
    clockDate: byId("clockDate"),

    statusBadge: byId("statusBadge"),
    statusText: byId("statusText"),
    timerReadout: byId("timerReadout"),
    timeMain: byId("timeMain"),
    timeFraction: byId("timeFraction"),
    minuteNeedle: byId("minuteNeedle"),

    startBtn: byId("startBtn"),
    startLabel: byId("startLabel"),
    iconPlay: document.querySelector(".icon-play"),
    iconPause: document.querySelector(".icon-pause"),
    lapBtn: byId("lapBtn"),
    resetBtn: byId("resetBtn"),
    shortcutHint: byId("shortcutHint"),

    currentLap: byId("currentLap"),
    lastLap: byId("lastLap"),
    lapCount: byId("lapCount"),
    startedAt: byId("startedAt"),

    sessionNotes: byId("sessionNotes"),
    noteCount: byId("noteCount"),
    saveState: byId("saveState"),
    saveStateText: byId("saveStateText"),

    copyBtn: byId("copyBtn"),
    exportBtn: byId("exportBtn"),
    ledger: byId("ledger"),
    lapList: byId("lapList"),
    emptyState: byId("emptyState"),
    logOrder: byId("logOrder"),
    lapRowTemplate: byId("lapRowTemplate"),

    resetDialog: byId("resetDialog"),
    keysToggle: byId("keysToggle"),
    keysToggleText: byId("keysToggleText"),

    toast: byId("toast"),
    liveRegion: byId("liveRegion"),
  };

  const state = {
    running: false,
    elapsedMs: 0,
    anchorPerf: 0,
    sessionStartedAt: null,
    laps: [],
    sessionNote: "",
  };

  let rafId = 0;
  let clockTimerId = 0;
  let saveTimerId = 0;
  let toastTimerId = 0;
  let resizeFrameId = 0;
  let lastAriaSecond = -1;
  let lastDisplayMain = "";
  let lastDisplayFraction = "";
  let lastMinuteProgress = -1;
  let lastSaveAt = 0;
  let saveErrorAnnounced = false;
  let shortcutsEnabled = true;
  let restoredRunning = false;

  const numberFormat = new Intl.NumberFormat();
  let headerDateFormatter;

  try {
    headerDateFormatter = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch (error) {
    headerDateFormatter = null;
  }

  /* Formatting */

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function durationParts(milliseconds) {
    const totalCentiseconds = Math.max(0, Math.floor(milliseconds / 10));
    const centiseconds = totalCentiseconds % 100;
    const totalSeconds = Math.floor(totalCentiseconds / 100);
    const seconds = totalSeconds % 60;
    const totalMinutes = Math.floor(totalSeconds / 60);
    const minutes = totalMinutes % 60;
    const hours = Math.floor(totalMinutes / 60);

    return { hours, minutes, seconds, centiseconds };
  }

  function formatMainDuration(milliseconds) {
    const { hours, minutes, seconds, centiseconds } = durationParts(milliseconds);
    return {
      main: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
      fraction: `.${pad2(centiseconds)}`,
    };
  }

  function formatFullDuration(milliseconds) {
    const { hours, minutes, seconds, centiseconds } = durationParts(milliseconds);
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}.${pad2(centiseconds)}`;
  }

  function formatCompactDuration(milliseconds) {
    const { hours, minutes, seconds, centiseconds } = durationParts(milliseconds);
    if (hours > 0) {
      return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}.${pad2(centiseconds)}`;
    }
    return `${pad2(minutes)}:${pad2(seconds)}.${pad2(centiseconds)}`;
  }

  function formatDeltaMagnitude(milliseconds) {
    const absolute = Math.abs(milliseconds);
    if (absolute < 60000) {
      const hundredths = Math.floor(absolute / 10) / 100;
      return `${hundredths.toFixed(2)}s`;
    }
    return formatCompactDuration(absolute);
  }

  function describeDelta(deltaMs) {
    if (deltaMs === null) {
      return {
        text: "—",
        word: "Baseline",
        className: "is-baseline",
        title: "First lap — the baseline for comparison.",
      };
    }

    const absolute = Math.abs(deltaMs);
    if (absolute < 10) {
      return {
        text: "±0.00s",
        word: "Even",
        className: "is-even",
        title: "The same time as the previous lap, to one hundredth of a second.",
      };
    }

    if (deltaMs > 0) {
      return {
        text: `+${formatDeltaMagnitude(absolute)}`,
        word: "Slower",
        className: "is-slower",
        title: `${formatSpokenDuration(absolute, true)} slower than the previous lap.`,
      };
    }

    return {
      text: `−${formatDeltaMagnitude(absolute)}`,
      word: "Faster",
      className: "is-faster",
      title: `${formatSpokenDuration(absolute, true)} faster than the previous lap.`,
    };
  }

  function pluralize(count, singular, plural) {
    return count === 1 ? singular : plural;
  }

  function formatSpokenDuration(milliseconds, includeHundredths = false) {
    const { hours, minutes, seconds, centiseconds } = durationParts(milliseconds);
    const parts = [];

    if (hours > 0) {
      parts.push(`${hours} ${pluralize(hours, "hour", "hours")}`);
    }
    if (minutes > 0) {
      parts.push(`${minutes} ${pluralize(minutes, "minute", "minutes")}`);
    }

    const secondsExist = hours > 0 || minutes > 0 || seconds > 0 || includeHundredths;
    if (secondsExist) {
      if (includeHundredths) {
        parts.push(`${seconds}.${pad2(centiseconds)} seconds`);
      } else {
        parts.push(`${seconds} ${pluralize(seconds, "second", "seconds")}`);
      }
    }

    return parts.length ? parts.join(" ") : "0 seconds";
  }

  function formatWallClock(value) {
    const date = value instanceof Date ? value : new Date(value);
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
  }

  function formatUtcOffset(date) {
    const offset = -date.getTimezoneOffset();
    const sign = offset >= 0 ? "+" : "-";
    const absolute = Math.abs(offset);
    return `UTC${sign}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)}`;
  }

  function toLocalIso(date) {
    const offset = -date.getTimezoneOffset();
    const sign = offset >= 0 ? "+" : "-";
    const absolute = Math.abs(offset);
    return [
      `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`,
      `T${formatWallClock(date)}`,
      `${sign}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)}`,
    ].join("");
  }

  function formatHeaderDate(date) {
    if (headerDateFormatter) {
      return headerDateFormatter
        .format(date)
        .replace(/,/g, "")
        .replace(/\s+/g, " ");
    }

    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function formatRecordedTitle(date) {
    return `${formatHeaderDate(date)} at ${formatWallClock(date)} ${formatUtcOffset(date)}`;
  }

  function timezoneName() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "local time";
    } catch (error) {
      return "local time";
    }
  }

  function createLapId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `lap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  /* Timing state */

  function getElapsedMs() {
    if (!state.running) {
      return state.elapsedMs;
    }
    return state.elapsedMs + Math.max(0, performance.now() - state.anchorPerf);
  }

  function hasProgress() {
    return state.elapsedMs > 0;
  }

  function hasSessionData() {
    return (
      state.running ||
      state.elapsedMs > 0 ||
      state.sessionStartedAt !== null ||
      state.laps.length > 0 ||
      state.sessionNote.trim().length > 0
    );
  }

  function setText(element, text) {
    if (element && element.textContent !== text) {
      element.textContent = text;
    }
  }

  function startTimer() {
    if (state.running) {
      return;
    }

    if (state.sessionStartedAt === null) {
      state.sessionStartedAt = Date.now();
    }

    state.running = true;
    state.anchorPerf = performance.now();
    lastMinuteProgress = -1;

    syncStateUi();
    renderTiming(true);
    startFrames();
    persistSession();
  }

  function pauseTimer() {
    if (!state.running) {
      return;
    }

    state.elapsedMs = getElapsedMs();
    state.running = false;
    stopFrames();

    syncStateUi();
    renderTiming(true);
    persistSession();
  }

  function toggleTimer() {
    if (state.running) {
      pauseTimer();
    } else {
      startTimer();
    }
  }

  function startFrames() {
    stopFrames();
    rafId = requestAnimationFrame(runFrame);
  }

  function stopFrames() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function runFrame() {
    if (!state.running) {
      rafId = 0;
      return;
    }

    renderTiming(false);
    rafId = requestAnimationFrame(runFrame);
  }

  function updateDocumentTitle() {
    if (state.running) {
      document.title = `Running · ${APP_NAME}`;
    } else if (hasProgress()) {
      document.title = `Paused · ${APP_NAME}`;
    } else {
      document.title = APP_TITLE;
    }
  }

  function updateStartButton() {
    const running = state.running;
    const label = running ? "Pause" : hasProgress() ? "Resume" : "Start";

    setText(dom.startLabel, label);
    dom.iconPlay.toggleAttribute("hidden", running);
    dom.iconPause.toggleAttribute("hidden", !running);
    dom.startBtn.setAttribute(
      "aria-label",
      running ? "Pause stopwatch" : hasProgress() ? "Resume stopwatch" : "Start stopwatch"
    );
    dom.lapBtn.disabled = !running;
    dom.lapBtn.title = running
      ? "Record a lap (L)"
      : "Available while the stopwatch is running";
    dom.resetBtn.disabled = !hasSessionData();
    dom.resetBtn.title = hasSessionData() ? "Reset this session (R)" : "Nothing to reset yet";
  }

  function updateActionButtons() {
    const hasLaps = state.laps.length > 0;
    dom.copyBtn.disabled = !hasLaps;
    dom.exportBtn.disabled = !hasLaps;
    dom.logOrder.hidden = !hasLaps;
  }

  function syncStateUi() {
    const phase = state.running ? "running" : hasProgress() ? "paused" : "ready";
    const statusLabels = { running: "Running", paused: "Paused", ready: "Ready" };

    dom.html.dataset.state = phase;
    dom.statusBadge.dataset.state = phase;
    setText(dom.statusText, statusLabels[phase]);

    updateStartButton();
    updateActionButtons();
    updateDocumentTitle();
  }

  function renderTiming(force = false) {
    const elapsed = getElapsedMs();
    const formatted = formatMainDuration(elapsed);

    if (force || formatted.main !== lastDisplayMain) {
      dom.timeMain.textContent = formatted.main;
      lastDisplayMain = formatted.main;
    }

    if (force || formatted.fraction !== lastDisplayFraction) {
      dom.timeFraction.textContent = formatted.fraction;
      lastDisplayFraction = formatted.fraction;
    }

    const latestLap = state.laps.length
      ? state.laps[state.laps.length - 1]
      : null;
    const currentLapBase = latestLap ? latestLap.totalMs : 0;
    const currentLapMs = Math.max(0, elapsed - currentLapBase);
    const hasStarted = state.sessionStartedAt !== null || elapsed > 0 || state.laps.length > 0;

    setText(
      dom.currentLap,
      hasStarted ? formatCompactDuration(currentLapMs) : "—"
    );
    setText(
      dom.lastLap,
      latestLap ? formatCompactDuration(latestLap.lapMs) : "—"
    );
    setText(dom.lapCount, String(state.laps.length).padStart(2, "0"));
    setText(
      dom.startedAt,
      state.sessionStartedAt !== null ? formatWallClock(state.sessionStartedAt) : "—"
    );

    if (state.sessionStartedAt !== null) {
      const startDate = new Date(state.sessionStartedAt);
      dom.startedAt.title = formatRecordedTitle(startDate);
    } else {
      dom.startedAt.removeAttribute("title");
    }

    if (latestLap) {
      dom.lastLap.title = `Lap ${latestLap.number}: ${formatFullDuration(latestLap.lapMs)}`;
    } else {
      dom.lastLap.removeAttribute("title");
    }

    const wholeSeconds = Math.floor(elapsed / 1000);
    if (force || wholeSeconds !== lastAriaSecond) {
      dom.timerReadout.setAttribute(
        "aria-label",
        `Elapsed time: ${formatSpokenDuration(elapsed, false)}`
      );
      lastAriaSecond = wholeSeconds;
    }

    const progress = (elapsed % 60000) / 60000;
    if (force || Math.abs(progress - lastMinuteProgress) > 0.0004) {
      dom.minuteNeedle.style.left = `${(progress * 100).toFixed(3)}%`;
      lastMinuteProgress = progress;
    }
  }

  /* Laps */

  function normalizeLaps(rawLaps) {
    if (!Array.isArray(rawLaps)) {
      return [];
    }

    const ids = new Set();
    const cleaned = [];

    rawLaps.forEach((rawLap, index) => {
      if (!rawLap || typeof rawLap !== "object") {
        return;
      }

      const lapMs = Number(rawLap.lapMs);
      const totalMs = Number(rawLap.totalMs);
      if (
        !Number.isFinite(lapMs) ||
        lapMs < 0 ||
        !Number.isFinite(totalMs) ||
        totalMs < 0
      ) {
        return;
      }

      let clockEpoch = Number(rawLap.clockEpoch);
      if (!Number.isFinite(clockEpoch) || clockEpoch <= 0) {
        clockEpoch = Date.now();
      }

      const clockDate = new Date(clockEpoch);
      let id =
        typeof rawLap.id === "string" && rawLap.id.trim()
          ? rawLap.id
          : createLapId();
      if (ids.has(id)) {
        id = createLapId();
      }
      ids.add(id);

      const storedClock =
        typeof rawLap.clockText === "string" && rawLap.clockText.trim()
          ? rawLap.clockText
          : formatWallClock(clockDate);
      const clockIso =
        typeof rawLap.clockIso === "string" && rawLap.clockIso.trim()
          ? rawLap.clockIso
          : toLocalIso(clockDate);
      const clockTitle =
        typeof rawLap.clockTitle === "string" && rawLap.clockTitle.trim()
          ? rawLap.clockTitle
          : formatRecordedTitle(clockDate);
      const order = Number.isFinite(Number(rawLap.number))
        ? Number(rawLap.number)
        : totalMs;

      cleaned.push({
        _order: order,
        _index: index,
        id,
        lapMs,
        totalMs,
        clockEpoch,
        clockText: storedClock,
        clockIso,
        clockTitle,
        note: typeof rawLap.note === "string" ? rawLap.note : "",
      });
    });

    cleaned.sort((a, b) => a._order - b._order || a._index - b._index);

    return cleaned.map((lap, index) => ({
      number: index + 1,
      id: lap.id,
      lapMs: lap.lapMs,
      totalMs: lap.totalMs,
      clockEpoch: lap.clockEpoch,
      clockText: lap.clockText,
      clockIso: lap.clockIso,
      clockTitle: lap.clockTitle,
      note: lap.note,
    }));
  }

  function recordLap() {
    if (!state.running) {
      return;
    }

    const totalMs = getElapsedMs();
    const previousLap = state.laps.length
      ? state.laps[state.laps.length - 1]
      : null;
    const lapMs = Math.max(0, totalMs - (previousLap ? previousLap.totalMs : 0));
    const deltaMs = previousLap ? lapMs - previousLap.lapMs : null;
    const capturedAt = new Date();

    const lap = {
      number: state.laps.length + 1,
      id: createLapId(),
      lapMs,
      totalMs,
      clockEpoch: capturedAt.getTime(),
      clockText: formatWallClock(capturedAt),
      clockIso: toLocalIso(capturedAt),
      clockTitle: formatRecordedTitle(capturedAt),
      note: "",
    };

    state.laps.push(lap);

    renderLapRows(lap.id);
    renderTiming(true);
    syncStateUi();
    persistSession();

    const deltaSpeech =
      deltaMs === null
        ? "This is the baseline lap."
        : deltaMs === 0
          ? "Even with the previous lap."
          : `${formatSpokenDuration(Math.abs(deltaMs), true)} ${
              deltaMs > 0 ? "slower" : "faster"
            } than the previous lap.`;

    announce(
      `Lap ${lap.number} recorded. Lap time ${formatSpokenDuration(
        lapMs,
        true
      )}. ${deltaSpeech} Total elapsed ${formatSpokenDuration(totalMs, true)}.`
    );
  }

  function autoGrowNote(textarea) {
    if (!textarea) {
      return;
    }

    textarea.style.height = "auto";
    const desired = Math.max(32, textarea.scrollHeight);
    const limited = Math.min(desired, MAX_LAP_NOTE_HEIGHT);
    textarea.style.height = `${limited}px`;
    textarea.style.overflowY = desired > MAX_LAP_NOTE_HEIGHT ? "auto" : "hidden";
  }

  function resizeAllLapNotes() {
    if (dom.ledger.hidden) {
      return;
    }
    dom.lapList.querySelectorAll(".lap-note").forEach(autoGrowNote);
  }

  function renderLapRows(highlightLapId = null) {
    dom.lapList.textContent = "";
    const hasLaps = state.laps.length > 0;

    dom.ledger.hidden = !hasLaps;
    dom.emptyState.hidden = hasLaps;
    updateActionButtons();

    if (!hasLaps) {
      resizeAllLapNotes();
      return;
    }

    let fastestLap = null;
    if (state.laps.length > 1) {
      fastestLap = state.laps.reduce((best, lap) =>
        lap.lapMs < best.lapMs ? lap : best
      );
    }

    const fragment = document.createDocumentFragment();
    let highlitRow = null;

    for (let index = state.laps.length - 1; index >= 0; index -= 1) {
      const lap = state.laps[index];
      const previousLap = index > 0 ? state.laps[index - 1] : null;
      const deltaMs = previousLap ? lap.lapMs - previousLap.lapMs : null;
      const row = dom.lapRowTemplate.content.firstElementChild.cloneNode(true);

      row.dataset.lapId = lap.id;

      const indexCell = row.querySelector(".cell-index");
      const lapNumber = row.querySelector(".lap-number");
      const srLapLabel = document.createElement("span");
      srLapLabel.className = "visually-hidden";
      srLapLabel.textContent = `Lap ${lap.number}`;
      indexCell.insertBefore(srLapLabel, indexCell.firstChild);
      lapNumber.setAttribute("aria-hidden", "true");
      row.querySelector(".lap-index").textContent = pad2(lap.number);

      const bestBadge = row.querySelector(".best-badge");
      if (fastestLap && fastestLap.id === lap.id) {
        bestBadge.hidden = false;
      }

      const lapTime = row.querySelector(".lap-time");
      lapTime.textContent = formatCompactDuration(lap.lapMs);
      lapTime.title = `Lap ${lap.number}: ${formatFullDuration(lap.lapMs)}`;

      const deltaCell = row.querySelector(".cell-delta");
      const lapDelta = row.querySelector(".lap-delta");
      const deltaWord = row.querySelector(".delta-word");
      const deltaInfo = describeDelta(deltaMs);
      deltaCell.classList.add(deltaInfo.className);
      deltaCell.title = deltaInfo.title;
      lapDelta.textContent = deltaInfo.text;
      deltaWord.textContent = deltaInfo.word;

      const total = row.querySelector(".lap-total");
      total.textContent = formatFullDuration(lap.totalMs);

      const clock = row.querySelector(".lap-clock");
      clock.textContent = lap.clockText;
      clock.dateTime = lap.clockIso;
      clock.title = lap.clockTitle;
      clock.setAttribute("aria-label", lap.clockTitle);

      const noteLabel = row.querySelector(".note-label");
      const noteId = `lap-note-${lap.number}`;
      noteLabel.htmlFor = noteId;
      const noteLapText = document.createElement("span");
      noteLapText.className = "visually-hidden";
      noteLapText.textContent = ` for lap ${lap.number}`;
      noteLabel.appendChild(noteLapText);

      const note = row.querySelector(".lap-note");
      note.id = noteId;
      note.value = lap.note;
      note.setAttribute("aria-label", `Note for lap ${lap.number}`);

      if (highlightLapId && lap.id === highlightLapId) {
        row.classList.add("is-new");
        highlitRow = row;
      }

      fragment.appendChild(row);
    }

    dom.lapList.appendChild(fragment);

    resizeAllLapNotes();

    if (highlitRow) {
      window.setTimeout(() => {
        if (highlitRow.isConnected) {
          highlitRow.classList.remove("is-new");
        }
      }, 1200);
    }
  }

  /* Clock */

  function updateClock() {
    const now = new Date();
    const timeText = formatWallClock(now);
    const dateText = formatHeaderDate(now);
    const offsetText = formatUtcOffset(now);

    setText(dom.wallClock, timeText);
    dom.wallClock.dateTime = toLocalIso(now);
    setText(dom.clockZone, offsetText);
    setText(dom.clockDate, dateText);
    dom.localClock.title = `${timezoneName()} (${offsetText}) — device clock`;

    clearTimeout(clockTimerId);
    const nextTick = 1000 - (Date.now() % 1000) + 18;
    clockTimerId = window.setTimeout(updateClock, nextTick);
  }

  /* Notes */

  function updateNoteCount() {
    const count = dom.sessionNotes.value.length;
    setText(
      dom.noteCount,
      `${numberFormat.format(count)} ${pluralize(count, "character", "characters")}`
    );
  }

  /* Saving */

  function setSaveState(mode, savedAt = null) {
    const labels = {
      idle: "Not saved yet",
      saving: "Saving…",
      saved: "Saved",
      error: "Save failed",
    };

    dom.saveState.dataset.state = mode;
    setText(dom.saveStateText, labels[mode] || labels.idle);

    if (mode === "saved") {
      const timestamp = savedAt || lastSaveAt || Date.now();
      dom.saveState.title = `Saved in this browser at ${formatWallClock(
        new Date(timestamp)
      )}. Nothing leaves this device.`;
    } else if (mode === "saving") {
      dom.saveState.title = "Saving your session in this browser.";
    } else if (mode === "error") {
      dom.saveState.title =
        "This browser could not save the session. Export a CSV before closing.";
    } else {
      dom.saveState.title =
        "Notes and laps are stored in this browser. Nothing leaves this device.";
    }
  }

  function sessionPayload() {
    return {
      version: 1,
      running: state.running,
      elapsedMs: getElapsedMs(),
      sessionStartedAt: state.sessionStartedAt,
      laps: state.laps.map((lap) => ({
        id: lap.id,
        number: lap.number,
        lapMs: lap.lapMs,
        totalMs: lap.totalMs,
        clockEpoch: lap.clockEpoch,
        clockText: lap.clockText,
        clockIso: lap.clockIso,
        clockTitle: lap.clockTitle,
        note: lap.note,
      })),
      sessionNote: state.sessionNote,
      savedAt: Date.now(),
    };
  }

  function persistSession() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionPayload()));
      lastSaveAt = Date.now();
      setSaveState("saved", lastSaveAt);
      return true;
    } catch (error) {
      setSaveState("error");
      if (!saveErrorAnnounced) {
        saveErrorAnnounced = true;
        showToast(
          "This browser could not save your session. Export a CSV before closing.",
          "error"
        );
      }
      return false;
    }
  }

  function queueSessionSave() {
    setSaveState("saving");
    clearTimeout(saveTimerId);
    saveTimerId = window.setTimeout(() => {
      saveTimerId = 0;
      persistSession();
    }, SAVE_DELAY);
  }

  function flushPendingSave() {
    if (saveTimerId) {
      clearTimeout(saveTimerId);
      saveTimerId = 0;
    }
    if (hasSessionData()) {
      persistSession();
    }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.shortcutsEnabled === "boolean") {
        shortcutsEnabled = parsed.shortcutsEnabled;
      }
    } catch (error) {
      // A blocked localStorage should never stop the stopwatch from loading.
    }
  }

  function savePreferences() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ shortcutsEnabled })
      );
    } catch (error) {
      // Preferences are optional.
    }
  }

  function applyShortcutPreference() {
    dom.keysToggle.setAttribute("aria-pressed", String(shortcutsEnabled));
    setText(dom.keysToggleText, shortcutsEnabled ? "on" : "off");
    dom.keysToggle.title = shortcutsEnabled
      ? "Turn off single-key shortcuts"
      : "Turn on single-key shortcuts";
    dom.shortcutHint.classList.toggle("is-off", !shortcutsEnabled);

    const bindings = [
      [dom.startBtn, "Space"],
      [dom.lapBtn, "L"],
      [dom.resetBtn, "R"],
    ];

    bindings.forEach(([element, key]) => {
      if (shortcutsEnabled) {
        element.setAttribute("aria-keyshortcuts", key);
      } else {
        element.removeAttribute("aria-keyshortcuts");
      }
    });
  }

  function toggleShortcuts() {
    shortcutsEnabled = !shortcutsEnabled;
    applyShortcutPreference();
    savePreferences();
    announce(`Single-key keyboard shortcuts ${shortcutsEnabled ? "on" : "off"}.`);
  }

  function loadSession() {
    let loaded = false;
    let savedAt = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { loaded, savedAt, wasRunning: false };
      }

      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) {
        return { loaded, savedAt, wasRunning: false };
      }

      const storedElapsed = Number(parsed.elapsedMs);
      if (Number.isFinite(storedElapsed) && storedElapsed > 0) {
        state.elapsedMs = storedElapsed;
      }

      const storedStart = Number(parsed.sessionStartedAt);
      if (Number.isFinite(storedStart) && storedStart > 0) {
        state.sessionStartedAt = storedStart;
      }

      if (typeof parsed.sessionNote === "string") {
        state.sessionNote = parsed.sessionNote;
      }

      state.laps = normalizeLaps(parsed.laps);

      const parsedSavedAt = Number(parsed.savedAt);
      if (Number.isFinite(parsedSavedAt) && parsedSavedAt > 0) {
        savedAt = parsedSavedAt;
      }

      if (parsed.running === true) {
        if (savedAt !== null) {
          state.elapsedMs += Math.max(0, Date.now() - savedAt);
        }
        state.running = true;
        state.anchorPerf = performance.now();
        restoredRunning = true;
      }

      if (
        state.sessionStartedAt === null &&
        (state.elapsedMs > 0 || state.laps.length > 0)
      ) {
        state.sessionStartedAt = Date.now() - Math.max(0, state.elapsedMs);
      }

      loaded = true;
    } catch (error) {
      // Ignore unreadable sessions rather than replacing them with a blank timer.
      return { loaded: false, savedAt: null, wasRunning: false };
    }

    return { loaded, savedAt, wasRunning: state.running };
  }

  /* Reset */

  function requestReset() {
    if (!hasSessionData()) {
      return;
    }

    if (dom.resetDialog && typeof dom.resetDialog.showModal === "function") {
      dom.resetDialog.returnValue = "";
      dom.resetDialog.showModal();
      return;
    }

    const confirmed = window.confirm(
      "Reset this session? The timer, all laps, and all notes will be cleared from this browser."
    );
    if (confirmed) {
      resetSession();
    }
  }

  function resetSession() {
    clearTimeout(saveTimerId);
    saveTimerId = 0;
    stopFrames();

    state.running = false;
    state.elapsedMs = 0;
    state.anchorPerf = 0;
    state.sessionStartedAt = null;
    state.laps = [];
    state.sessionNote = "";
    lastAriaSecond = -1;
    lastDisplayMain = "";
    lastDisplayFraction = "";
    lastMinuteProgress = -1;

    dom.sessionNotes.value = "";
    updateNoteCount();

    try {
      localStorage.removeItem(STORAGE_KEY);
      lastSaveAt = 0;
      setSaveState("idle");
    } catch (error) {
      setSaveState("error");
    }

    renderLapRows();
    syncStateUi();
    renderTiming(true);
    updateClock();
    showToast("Session cleared. The timer, laps, and notes are empty.");
    window.setTimeout(() => {
      dom.startBtn.focus({ preventScroll: true });
    }, 0);
  }

  /* Export and copy */

  function csvCell(value) {
    return `"${String(value ?? "").replace(/"/g, '""')}"`;
  }

  function buildCsv() {
    const total = getElapsedMs();
    const timezone = timezoneName();
    const width = 7;
    const rows = [];

    const row = (values) => {
      const padded = Array.from({ length: width }, (_, index) =>
        index < values.length ? values[index] : ""
      );
      rows.push(padded.map(csvCell).join(","));
    };

    row([`${APP_NAME.toUpperCase()} — RUN LOG`]);
    row([
      "Session started",
      state.sessionStartedAt !== null
        ? `${formatHeaderDate(new Date(state.sessionStartedAt))} ${formatWallClock(
            new Date(state.sessionStartedAt)
          )} ${formatUtcOffset(new Date(state.sessionStartedAt))}`
        : "",
    ]);
    row(["Session total", formatFullDuration(total)]);
    row(["Time zone", `${timezone} (${formatUtcOffset(new Date())})`]);
    row(["Session notes", state.sessionNote]);
    row([]);
    row([
      "Lap",
      "Lap time",
      "Delta vs previous (+ slower)",
      "Total elapsed",
      "Local clock",
      "Recorded at (local ISO)",
      "Note",
    ]);

    state.laps.forEach((lap, index) => {
      const previousLap = index > 0 ? state.laps[index - 1] : null;
      const delta = previousLap ? lap.lapMs - previousLap.lapMs : null;
      const deltaText =
        delta === null
          ? "—"
          : `${delta > 0 ? "+" : delta < 0 ? "−" : "±"}${formatDeltaMagnitude(
              delta
            )}${delta > 0 ? " slower" : delta < 0 ? " faster" : " even"}`;

      row([
        String(lap.number),
        formatFullDuration(lap.lapMs),
        deltaText,
        formatFullDuration(lap.totalMs),
        lap.clockText,
        lap.clockIso,
        lap.note,
      ]);
    });

    return `\uFEFF${rows.join("\r\n")}`;
  }

  function downloadCsv() {
    if (!state.laps.length) {
      return;
    }

    const csv = buildCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const now = new Date();
    const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(
      now.getDate()
    )}-${pad2(now.getHours())}${pad2(now.getMinutes())}`;

    anchor.href = url;
    anchor.download = `${APP_SLUG}-${stamp}.csv`;
    anchor.hidden = true;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("CSV exported. Your notes are included.");
  }

  function buildPlainTextLog() {
    const started = state.sessionStartedAt;
    const lines = [`${APP_NAME.toUpperCase()} / RUN LOG`];

    if (started !== null) {
      lines.push(
        `Started  ${formatHeaderDate(new Date(started))} · ${formatWallClock(
          new Date(started)
        )} ${formatUtcOffset(new Date(started))}`
      );
    }
    lines.push(`Total    ${formatFullDuration(getElapsedMs())}`);
    lines.push(`Laps     ${state.laps.length}`);

    if (state.sessionNote.trim()) {
      lines.push("", "SESSION NOTES", state.sessionNote.trim());
    }

    if (state.laps.length) {
      lines.push("", "LAPS");
    }

    state.laps.forEach((lap, index) => {
      const previousLap = index > 0 ? state.laps[index - 1] : null;
      const delta = previousLap ? lap.lapMs - previousLap.lapMs : null;
      const deltaText =
        delta === null
          ? "—"
          : `${delta > 0 ? "+" : delta < 0 ? "−" : "±"}${formatDeltaMagnitude(
              delta
            )}${delta > 0 ? " slower" : delta < 0 ? " faster" : " even"}`;

      lines.push(
        `#${pad2(lap.number)}  ${formatFullDuration(lap.lapMs)}  ${deltaText}  · total ${formatFullDuration(
          lap.totalMs
        )}  · clock ${lap.clockText}`
      );

      if (lap.note.trim()) {
        const noteLines = lap.note
          .trim()
          .split(/\r?\n/)
          .map((line) => `       ${line}`);
        lines.push(...noteLines);
      }
    });

    return lines.join("\n");
  }

  function fallbackCopy(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }

    field.remove();
    return copied;
  }

  async function copyLog() {
    if (!state.laps.length) {
      return;
    }

    const text = buildPlainTextLog();

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        showToast("Log copied to the clipboard.");
        return;
      } catch (error) {
        // Fall through to the selection-based copy method.
      }
    }

    if (fallbackCopy(text)) {
      showToast("Log copied to the clipboard.");
    } else {
      showToast("Could not copy. Use Export .csv instead.", "error");
    }
  }

  /* Feedback */

  function announce(message) {
    dom.liveRegion.textContent = "";
    window.setTimeout(() => {
      dom.liveRegion.textContent = message;
    }, 30);
  }

  function showToast(message, tone = "info") {
    clearTimeout(toastTimerId);
    dom.toast.textContent = message;
    dom.toast.dataset.tone = tone;
    dom.toast.classList.add("is-visible");
    toastTimerId = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, TOAST_DURATION);
  }

  /* Wiring */

  function isTextEntryTarget(target) {
    if (!(target instanceof Element)) {
      return false;
    }
    return Boolean(
      target.closest(
        'textarea, input, select, [contenteditable="true"], [contenteditable=""]'
      )
    );
  }

  function isNativeActivatableTarget(target) {
    if (!(target instanceof Element)) {
      return false;
    }
    return Boolean(target.closest("button, a, summary, label"));
  }

  function handleKeyboardShortcut(event) {
    if (!shortcutsEnabled || event.defaultPrevented || event.isComposing) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (dom.resetDialog && dom.resetDialog.open) {
      return;
    }
    if (isTextEntryTarget(event.target)) {
      return;
    }

    if (event.code === "Space") {
      if (event.shiftKey || event.repeat || isNativeActivatableTarget(event.target)) {
        return;
      }
      event.preventDefault();
      toggleTimer();
      return;
    }

    if (event.repeat) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "l") {
      event.preventDefault();
      recordLap();
    } else if (key === "r") {
      event.preventDefault();
      requestReset();
    }
  }

  function onSessionNotesInput() {
    state.sessionNote = dom.sessionNotes.value;
    updateNoteCount();
    updateStartButton();
    queueSessionSave();
  }

  function onLapNoteInput(event) {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.classList.contains("lap-note")) {
      return;
    }

    const row = field.closest(".lap-record");
    if (!row) {
      return;
    }

    const lap = state.laps.find((item) => item.id === row.dataset.lapId);
    if (!lap) {
      return;
    }

    lap.note = field.value;
    autoGrowNote(field);
    queueSessionSave();
  }

  function onLapNoteBlur(event) {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.classList.contains("lap-note")) {
      return;
    }
    if (saveTimerId) {
      clearTimeout(saveTimerId);
      saveTimerId = 0;
      persistSession();
    }
  }

  function setupEvents() {
    dom.startBtn.addEventListener("click", toggleTimer);
    dom.lapBtn.addEventListener("click", recordLap);
    dom.resetBtn.addEventListener("click", requestReset);
    dom.exportBtn.addEventListener("click", downloadCsv);
    dom.copyBtn.addEventListener("click", copyLog);
    dom.keysToggle.addEventListener("click", toggleShortcuts);

    dom.sessionNotes.addEventListener("input", onSessionNotesInput);
    dom.sessionNotes.addEventListener("blur", flushPendingSave);
    dom.lapList.addEventListener("input", onLapNoteInput);
    dom.lapList.addEventListener("focusout", onLapNoteBlur);

    document.addEventListener("keydown", handleKeyboardShortcut);

    if (dom.resetDialog) {
      dom.resetDialog.addEventListener("close", () => {
        const confirmed = dom.resetDialog.returnValue === "confirm";
        dom.resetDialog.returnValue = "";
        if (confirmed) {
          resetSession();
        }
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flushPendingSave();
      } else {
        updateClock();
        if (state.running) {
          renderTiming(true);
          startFrames();
        }
      }
    });

    window.addEventListener("pagehide", () => {
      flushPendingSave();
    });

    window.addEventListener("resize", () => {
      if (resizeFrameId) {
        return;
      }
      resizeFrameId = requestAnimationFrame(() => {
        resizeFrameId = 0;
        resizeAllLapNotes();
      });
    });
  }

  function startAutoSave() {
    window.setInterval(() => {
      if (state.running) {
        persistSession();
      }
    }, 2000);
  }

  function init() {
    loadPreferences();
    const restored = loadSession();

    dom.sessionNotes.value = state.sessionNote;
    updateNoteCount();

    renderLapRows();
    syncStateUi();
    renderTiming(true);
    applyShortcutPreference();
    setupEvents();
    updateClock();

    if (state.running) {
      startFrames();
    }

    startAutoSave();

    if (restored.loaded) {
      setSaveState("saved", restored.savedAt);
      persistSession();

      if (restoredRunning) {
        showToast("A running session was restored from this browser.");
      }
    } else {
      setSaveState("idle");
    }

    document.fonts?.ready
      ?.then(() => {
        resizeAllLapNotes();
      })
      .catch(() => {});

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        updateClock();
        if (state.running) {
          renderTiming(true);
          startFrames();
        }
      }
    });
  }

  init();
})();
