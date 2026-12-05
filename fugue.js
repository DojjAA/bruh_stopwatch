(() => {
  "use strict";

  const PREF_KEY = "timestudies.fugue.v1";
  const TICK_MS = 100;
  const MAX_TOTAL_SECONDS = 8 * 60 * 60;

  const PRESETS = [
    {
      id: "six-by-forty",
      name: "Six by forty",
      prepare: 10,
      work: 40,
      rest: 20,
      rounds: 6,
      cooldown: 20
    },
    {
      id: "threshold",
      name: "Threshold",
      prepare: 60,
      work: 180,
      rest: 60,
      rounds: 5,
      cooldown: 120
    },
    {
      id: "deep-work",
      name: "Deep work",
      prepare: 60,
      work: 1500,
      rest: 300,
      rounds: 4,
      cooldown: 300
    }
  ];

  const dom = {
    html: document.documentElement,
    phaseLabel: document.getElementById("phaseLabel"),
    phaseHint: document.getElementById("phaseHint"),
    scoreTitle: document.getElementById("scoreTitle"),
    statusLine: document.getElementById("statusLine"),
    statusText: document.getElementById("statusText"),
    timerRegion: document.getElementById("timerRegion"),
    bigTime: document.getElementById("bigTime"),
    timeLabel: document.getElementById("timeLabel"),
    roundLine: document.getElementById("roundLine"),
    nextUp: document.getElementById("nextUp"),
    progressLabel: document.getElementById("progressLabel"),
    elapsedLabel: document.getElementById("elapsedLabel"),
    progressTrack: document.getElementById("progressTrack"),
    progressFill: document.getElementById("progressFill"),
    startBtn: document.getElementById("startBtn"),
    startLabel: document.getElementById("startLabel"),
    iconPlay: document.querySelector("#startBtn .icon-play"),
    iconPause: document.querySelector("#startBtn .icon-pause"),
    skipBtn: document.getElementById("skipBtn"),
    resetBtn: document.getElementById("resetBtn"),
    scoreList: document.getElementById("scoreList"),
    scoreScroll: document.getElementById("scoreScroll"),
    totalTime: document.getElementById("totalTime"),
    soundBtn: document.getElementById("soundBtn"),
    soundState: document.getElementById("soundState"),
    presetButtons: Array.from(document.querySelectorAll(".preset")),
    composeBtn: document.getElementById("composeBtn"),
    composeDialog: document.getElementById("composeDialog"),
    composeForm: document.getElementById("composeForm"),
    composeCancel: document.getElementById("composeCancel"),
    customName: document.getElementById("customName"),
    workMinutes: document.getElementById("workMinutes"),
    workSeconds: document.getElementById("workSeconds"),
    restMinutes: document.getElementById("restMinutes"),
    restSeconds: document.getElementById("restSeconds"),
    roundsInput: document.getElementById("roundsInput"),
    prepareInput: document.getElementById("prepareInput"),
    cooldownInput: document.getElementById("cooldownInput"),
    formError: document.getElementById("formError"),
    liveRegion: document.getElementById("liveRegion")
  };

  const state = {
    presetId: PRESETS[0].id,
    name: PRESETS[0].name,
    config: configFromPreset(PRESETS[0]),
    sequence: [],
    totalMs: 0,
    currentIndex: 0,
    remainingMs: 0,
    endPerf: 0,
    status: "ready",
    audioEnabled: false
  };

  let rowButtons = [];
  let timerInterval = 0;
  let lastSpokenSecond = -1;
  let lastPhaseKey = "";
  let audioContext = null;
  let pendingScroll = false;

  function configFromPreset(preset) {
    return {
      prepare: preset.prepare,
      work: preset.work,
      rest: preset.rest,
      rounds: preset.rounds,
      cooldown: preset.cooldown
    };
  }

  function cloneConfig(config) {
    return {
      prepare: Number(config.prepare),
      work: Number(config.work),
      rest: Number(config.rest),
      rounds: Number(config.rounds),
      cooldown: Number(config.cooldown)
    };
  }

  function validConfig(config) {
    return (
      config &&
      Number.isFinite(config.prepare) &&
      Number.isFinite(config.work) &&
      Number.isFinite(config.rest) &&
      Number.isFinite(config.rounds) &&
      Number.isFinite(config.cooldown) &&
      config.prepare >= 0 &&
      config.prepare <= 600 &&
      config.work > 0 &&
      config.rest >= 0 &&
      config.rounds >= 1 &&
      config.rounds <= 30 &&
      config.cooldown >= 0 &&
      config.cooldown <= 900
    );
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function formatDuration(milliseconds, roundUp = false) {
    const rawSeconds = Math.max(0, milliseconds) / 1000;
    const totalSeconds = roundUp ? Math.ceil(rawSeconds) : Math.round(rawSeconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
    }
    return `${pad2(minutes)}:${pad2(seconds)}`;
  }

  function formatSpokenDuration(seconds) {
    const whole = Math.max(0, Math.round(seconds));
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const secs = whole % 60;
    const parts = [];
    if (hours > 0) {
      parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
    }
    if (minutes > 0) {
      parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
    }
    if (secs > 0 || parts.length === 0) {
      parts.push(`${secs} ${secs === 1 ? "second" : "seconds"}`);
    }
    return parts.join(" ");
  }

  function formatPartTime(seconds) {
    return formatDuration(seconds * 1000, false);
  }

  function buildSequence(config) {
    const sequence = [];
    if (config.prepare > 0) {
      sequence.push({
        kind: "prepare",
        label: "Prepare",
        round: null,
        durationS: config.prepare
      });
    }

    for (let round = 1; round <= config.rounds; round += 1) {
      sequence.push({
        kind: "work",
        label: "Work",
        round,
        durationS: config.work
      });
      if (round < config.rounds && config.rest > 0) {
        sequence.push({
          kind: "rest",
          label: "Rest",
          round,
          durationS: config.rest
        });
      }
    }

    if (config.cooldown > 0) {
      sequence.push({
        kind: "cooldown",
        label: "Cool down",
        round: null,
        durationS: config.cooldown
      });
    }

    sequence.forEach((part) => {
      part.durationMs = part.durationS * 1000;
    });

    return sequence;
  }

  function recalculateScore() {
    state.sequence = buildSequence(state.config);
    state.totalMs = state.sequence.reduce((sum, part) => sum + part.durationMs, 0);
    state.currentIndex = Math.min(state.currentIndex, state.sequence.length - 1);
    if (state.sequence.length) {
      state.remainingMs = state.sequence[state.currentIndex].durationMs;
    }
  }

  function activePart() {
    return state.sequence[state.currentIndex] || null;
  }

  function previousPart(index) {
    return index > 0 ? state.sequence[index - 1] : null;
  }

  function completedMs() {
    let total = 0;
    for (let index = 0; index < state.currentIndex; index += 1) {
      total += state.sequence[index].durationMs;
    }
    return total;
  }

  function elapsedMs() {
    if (state.status === "ready") {
      return 0;
    }
    if (state.status === "complete") {
      return state.totalMs;
    }
    const part = activePart();
    if (!part) {
      return 0;
    }
    return completedMs() + Math.max(0, Math.min(part.durationMs, part.durationMs - state.remainingMs));
  }

  function partProgress() {
    if (state.status === "ready") {
      return 0;
    }
    if (state.status === "complete") {
      return 1;
    }
    const part = activePart();
    if (!part) {
      return 0;
    }
    return Math.max(0, Math.min(1, 1 - state.remainingMs / part.durationMs));
  }

  function roundDescription(part) {
    if (!part) {
      return "";
    }
    if (part.kind === "prepare") {
      return "Opening";
    }
    if (part.kind === "cooldown") {
      return "Closing";
    }
    if (part.kind === "rest") {
      return `After round ${part.round}`;
    }
    return `Round ${part.round} of ${state.config.rounds}`;
  }

  function partDescription(part) {
    if (!part) {
      return "";
    }
    if (part.round === null) {
      return part.label;
    }
    return `${part.label}, round ${part.round}`;
  }

  function phaseText() {
    if (state.status === "ready") {
      return "Ready";
    }
    if (state.status === "complete") {
      return "Complete";
    }
    return activePart() ? activePart().label : "Ready";
  }

  function nextPartText() {
    if (state.status === "complete") {
      return `Score complete · ${formatPartTime(state.totalMs / 1000)} of work and rest`;
    }
    if (state.status === "ready") {
      const first = state.sequence[0];
      return `Next / ${partDescription(first)} · ${formatPartTime(first.durationS)}`;
    }
    const next = state.sequence[state.currentIndex + 1];
    if (!next) {
      const part = activePart();
      return `Final part / ${part.label} · ${formatPartTime(part.durationS)}`;
    }
    return `Next / ${partDescription(next)} · ${formatPartTime(next.durationS)}`;
  }

  function recordTimerLabel(force = false) {
    const seconds = Math.ceil(state.remainingMs / 1000);
    if (!force && seconds === lastSpokenSecond) {
      return;
    }
    lastSpokenSecond = seconds;

    if (state.status === "ready") {
      dom.timerRegion.setAttribute(
        "aria-label",
        `Score ready. Total length ${formatSpokenDuration(state.totalMs / 1000)}.`
      );
    } else if (state.status === "complete") {
      dom.timerRegion.setAttribute("aria-label", "Score complete. Nice work.");
    } else {
      const part = activePart();
      const stateWord = state.status === "paused" ? "Paused at" : "Now";
      dom.timerRegion.setAttribute(
        "aria-label",
        `${stateWord} ${partDescription(part)}. ${formatSpokenDuration(seconds)} remaining. Part ${
          state.currentIndex + 1
        } of ${state.sequence.length}.`
      );
    }
  }

  function updateProgress() {
    const percent = Math.round(partProgress() * 1000) / 10;
    dom.progressFill.style.width = `${percent}%`;
    dom.progressTrack.setAttribute("aria-valuenow", String(Math.round(percent)));
    dom.progressTrack.setAttribute(
      "aria-valuetext",
      state.status === "ready"
        ? "Not started"
        : state.status === "complete"
          ? "Score complete"
          : `${Math.round(percent)} percent of ${activePart().label} complete`
    );

    if (state.status === "ready") {
      dom.progressLabel.textContent = "Not started";
      dom.elapsedLabel.textContent = `Total ${formatDuration(state.totalMs)}`;
    } else if (state.status === "complete") {
      dom.progressLabel.textContent = "All parts complete";
      dom.elapsedLabel.textContent = `Total ${formatDuration(state.totalMs)}`;
    } else {
      dom.progressLabel.textContent = `Part ${state.currentIndex + 1} of ${state.sequence.length}`;
      dom.elapsedLabel.textContent = `${formatDuration(elapsedMs())} / ${formatDuration(state.totalMs)}`;
    }

    rowButtons.forEach((button, index) => {
      let rowProgress = 0;
      if (state.status === "complete" || index < state.currentIndex) {
        rowProgress = 100;
      } else if (index === state.currentIndex && state.status !== "ready") {
        rowProgress = partProgress() * 100;
      }
      button.style.setProperty("--row-progress", String(rowProgress / 100));
    });
  }

  function updateRowStates() {
    const started = state.status !== "ready";
    rowButtons.forEach((button, index) => {
      const isDone = started && (index < state.currentIndex || state.status === "complete");
      const isCurrent =
        started &&
        index === state.currentIndex &&
        (state.status === "running" || state.status === "paused");

      button.classList.toggle("is-done", isDone);
      button.classList.toggle("is-current", isCurrent);
      if (isCurrent) {
        button.setAttribute("aria-current", "step");
      } else {
        button.removeAttribute("aria-current");
      }
    });
  }

  function updatePresetButtons() {
    dom.presetButtons.forEach((button) => {
      const active = button.dataset.preset === state.presetId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = state.status === "running";
    });
    dom.composeBtn.disabled = state.status === "running";
  }

  function updateStartButton() {
    const labels = {
      ready: "Begin score",
      running: "Pause",
      paused: "Resume",
      complete: "Run it again"
    };
    dom.startBtn.dataset.status = state.status;
    dom.startLabel.textContent = labels[state.status];
    const running = state.status === "running";
    dom.iconPlay.toggleAttribute("hidden", running);
    dom.iconPause.toggleAttribute("hidden", !running);
    dom.startBtn.setAttribute("aria-keyshortcuts", "Space");
    dom.skipBtn.disabled = state.status === "ready" || state.status === "complete";
    dom.resetBtn.disabled = state.status === "ready";
  }

  function animatePhase() {
    if (!dom.phaseLabel.animate) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    dom.phaseLabel.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" }
      ],
      { duration: 260, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)" }
    );
  }

  function render(forceTimerLabel = false) {
    const phase = phaseText();
    if (phase !== lastPhaseKey) {
      lastPhaseKey = phase;
      animatePhase();
    }
    dom.phaseLabel.textContent = phase;
    dom.phaseLabel.classList.toggle("is-long", phase.length > 6);

    let displayTime;
    if (state.status === "ready") {
      displayTime = formatDuration(state.totalMs);
    } else if (state.status === "complete") {
      displayTime = "00:00";
    } else {
      displayTime = formatDuration(state.remainingMs, true);
    }
    dom.bigTime.textContent = displayTime;
    dom.bigTime.classList.toggle("is-long", displayTime.length > 5);

    dom.scoreTitle.textContent = state.name;
    dom.totalTime.textContent = formatDuration(state.totalMs);
    dom.statusLine.dataset.state = state.status;
    dom.statusText.textContent = {
      ready: "Standing by",
      running: "In motion",
      paused: "Held",
      complete: "Complete"
    }[state.status];

    if (state.status === "ready") {
      dom.phaseHint.textContent = "The score begins with";
      dom.timeLabel.textContent = "Total score";
      dom.roundLine.textContent = `${state.config.rounds} rounds / ${state.sequence.length} parts`;
    } else if (state.status === "complete") {
      dom.phaseHint.textContent = "End of score";
      dom.timeLabel.textContent = "Score finished";
      dom.roundLine.textContent = `${state.config.rounds} rounds complete`;
    } else {
      const part = activePart();
      dom.phaseHint.textContent = state.status === "paused" ? "Held at" : "Current movement";
      dom.timeLabel.textContent = state.status === "paused" ? "Held / remaining" : "Remaining";
      dom.roundLine.textContent = roundDescription(part);
    }

    dom.nextUp.textContent = nextPartText();
    dom.startBtn.setAttribute("aria-keyshortcuts", "Space");
    updateStartButton();
    updatePresetButtons();
    updateRowStates();
    updateProgress();
    recordTimerLabel(forceTimerLabel);

    document.title =
      state.status === "running"
        ? `${phase} · Fugue`
        : state.status === "paused"
          ? `Held · Fugue`
          : state.status === "complete"
            ? "Complete · Fugue"
            : "Fugue — An interval score";

    if (pendingScroll) {
      pendingScroll = false;
      scrollCurrentRowIntoView();
    }
  }

  function updateRunningDisplay() {
    const displayTime =
      state.status === "complete" ? "00:00" : formatDuration(state.remainingMs, true);
    if (dom.bigTime.textContent !== displayTime) {
      dom.bigTime.textContent = displayTime;
      dom.bigTime.classList.toggle("is-long", displayTime.length > 5);
    }
    updateProgress();
    recordTimerLabel(false);
  }

  function buildScoreRows() {
    dom.scoreList.textContent = "";
    rowButtons = [];
    const fragment = document.createDocumentFragment();

    state.sequence.forEach((part, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "score-row";
      button.dataset.index = String(index);

      const rowIndex = document.createElement("span");
      rowIndex.className = "row-index";
      rowIndex.textContent = pad2(index + 1);

      const rowMain = document.createElement("span");
      rowMain.className = "row-main";
      const rowName = document.createElement("span");
      rowName.className = "row-name";
      rowName.textContent = part.label;
      const rowRound = document.createElement("span");
      rowRound.className = "row-round";
      if (part.kind === "prepare") {
        rowRound.textContent = "opening";
      } else if (part.kind === "cooldown") {
        rowRound.textContent = "closing";
      } else if (part.kind === "rest") {
        rowRound.textContent = `after ${part.round}`;
      } else {
        rowRound.textContent = `round ${part.round} of ${state.config.rounds}`;
      }
      rowMain.append(rowName, rowRound);

      const duration = document.createElement("span");
      duration.className = "row-duration";
      duration.textContent = formatPartTime(part.durationS);

      const progress = document.createElement("span");
      progress.className = "row-progress";
      progress.setAttribute("aria-hidden", "true");

      button.append(rowIndex, rowMain, duration, progress);
      item.appendChild(button);
      fragment.appendChild(item);
      rowButtons.push(button);
    });

    dom.scoreList.appendChild(fragment);
  }

  function scrollCurrentRowIntoView() {
    if (window.innerWidth <= 680) {
      return;
    }
    const button = rowButtons[state.currentIndex];
    if (!button) {
      return;
    }
    const scroll = dom.scoreScroll;
    if (scroll.scrollHeight <= scroll.clientHeight + 4) {
      return;
    }
    const rowRect = button.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    if (rowRect.top < scrollRect.top + 4) {
      scroll.scrollTop -= scrollRect.top + 4 - rowRect.top;
    } else if (rowRect.bottom > scrollRect.bottom - 4) {
      scroll.scrollTop += rowRect.bottom - (scrollRect.bottom - 4);
    }
  }

  function resetScore() {
    state.status = "ready";
    state.currentIndex = 0;
    state.endPerf = 0;
    state.remainingMs = state.sequence.length ? state.sequence[0].durationMs : 0;
    lastSpokenSecond = -1;
    lastPhaseKey = "";
    render(true);
  }

  function applyScore({ config, name, presetId, announceChange = true }) {
    state.config = cloneConfig(config);
    state.name = name;
    state.presetId = presetId;
    state.sequence = buildSequence(state.config);
    state.totalMs = state.sequence.reduce((sum, part) => sum + part.durationMs, 0);
    state.currentIndex = 0;
    state.remainingMs = state.sequence.length ? state.sequence[0].durationMs : 0;
    state.endPerf = 0;
    state.status = "ready";
    lastSpokenSecond = -1;
    lastPhaseKey = "";
    buildScoreRows();
    render(true);
    savePreferences();
    if (announceChange) {
      announce(
        `${state.name} loaded. ${state.config.rounds} rounds, ${formatSpokenDuration(
          state.totalMs / 1000
        )} total.`
      );
    }
  }

  function beginScore() {
    if (!state.sequence.length) {
      return;
    }
    if (state.status === "complete") {
      resetScore();
    }
    if (state.status === "ready") {
      state.currentIndex = 0;
      state.remainingMs = state.sequence[0].durationMs;
    }
    ensureAudioContext();
    state.endPerf = performance.now() + state.remainingMs;
    state.status = "running";
    lastSpokenSecond = -1;
    render(true);
    playCue("start");
    announce(`Score started. ${partDescription(activePart())}.`);
  }

  function pauseScore() {
    if (state.status !== "running") {
      return;
    }
    state.remainingMs = Math.max(0, state.endPerf - performance.now());
    state.status = "paused";
    lastSpokenSecond = -1;
    render(true);
    announce(`Score paused. ${partDescription(activePart())} held.`);
  }

  function toggleScore() {
    if (state.status === "running") {
      pauseScore();
    } else {
      beginScore();
    }
  }

  function finishScore() {
    state.status = "complete";
    state.remainingMs = 0;
    state.endPerf = 0;
    lastSpokenSecond = -1;
    lastPhaseKey = "";
    render(true);
    playCue("finish");
    announce(`Score complete. ${state.name}. ${formatSpokenDuration(state.totalMs / 1000)} in total.`);
  }

  function jumpToPart(index, { keepState = true } = {}) {
    if (!state.sequence[index]) {
      return;
    }
    const now = performance.now();
    const wasRunning = state.status === "running";
    state.currentIndex = index;
    state.remainingMs = state.sequence[index].durationMs;
    state.endPerf = wasRunning ? now + state.remainingMs : 0;
    if (!keepState) {
      state.status = "paused";
    } else if (state.status === "ready" || state.status === "complete") {
      state.status = "paused";
    }
    lastSpokenSecond = -1;
    render(true);
    playCue(state.sequence[index].kind);
    announce(`At ${partDescription(state.sequence[index])}.`);
  }

  function skipPart() {
    if (state.status === "ready" || state.status === "complete") {
      return;
    }
    if (state.currentIndex >= state.sequence.length - 1) {
      finishScore();
      return;
    }
    const wasRunning = state.status === "running";
    state.currentIndex += 1;
    state.remainingMs = activePart().durationMs;
    state.endPerf = wasRunning ? performance.now() + state.remainingMs : 0;
    lastSpokenSecond = -1;
    pendingScroll = true;
    render(true);
    playCue(activePart().kind);
    announce(`Skipped to ${partDescription(activePart())}.`);
  }

  function tick(now = performance.now()) {
    if (state.status !== "running") {
      return;
    }

    let changed = false;
    while (state.status === "running" && now >= state.endPerf) {
      if (state.currentIndex >= state.sequence.length - 1) {
        finishScore();
        return;
      }
      state.currentIndex += 1;
      state.endPerf += activePart().durationMs;
      changed = true;
    }

    state.remainingMs = Math.max(0, state.endPerf - now);

    if (changed) {
      lastSpokenSecond = -1;
      pendingScroll = true;
      render(true);
      playCue(activePart().kind);
      announce(`Now ${partDescription(activePart())}.`);
    } else {
      updateRunningDisplay();
    }
  }

  function announce(message) {
    dom.liveRegion.textContent = "";
    window.setTimeout(() => {
      dom.liveRegion.textContent = message;
    }, 40);
  }

  /* Audio */

  function ensureAudioContext() {
    if (!state.audioEnabled && !audioContext) {
      return null;
    }
    if (audioContext) {
      if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
      return audioContext;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      return null;
    }
    try {
      audioContext = new AudioCtor();
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function playTone(frequency, startTime, duration, volume) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.04);
  }

  function playCue(kind) {
    if (!state.audioEnabled) {
      return;
    }
    const context = ensureAudioContext();
    if (!context) {
      return;
    }
    if (document.visibilityState !== "visible") {
      return;
    }
    const now = context.currentTime + 0.02;

    if (kind === "work") {
      playTone(660, now, 0.12, 0.04);
      playTone(990, now + 0.13, 0.16, 0.035);
    } else if (kind === "rest") {
      playTone(440, now, 0.15, 0.035);
      playTone(330, now + 0.16, 0.2, 0.03);
    } else if (kind === "prepare" || kind === "cooldown") {
      playTone(523.25, now, 0.16, 0.035);
    } else if (kind === "finish") {
      playTone(523.25, now, 0.2, 0.04);
      playTone(659.25, now + 0.22, 0.2, 0.04);
      playTone(783.99, now + 0.44, 0.28, 0.04);
    } else {
      playTone(660, now, 0.1, 0.032);
      playTone(880, now + 0.11, 0.14, 0.032);
    }
  }

  function toggleSound() {
    state.audioEnabled = !state.audioEnabled;
    dom.soundBtn.setAttribute("aria-pressed", String(state.audioEnabled));
    dom.soundState.textContent = state.audioEnabled ? "on" : "off";
    if (state.audioEnabled) {
      ensureAudioContext();
      playTonePreview();
    }
    savePreferences();
    announce(`Audio cues ${state.audioEnabled ? "on" : "off"}.`);
  }

  function playTonePreview() {
    if (!state.audioEnabled) {
      return;
    }
    const context = ensureAudioContext();
    if (!context) {
      return;
    }
    const now = context.currentTime + 0.02;
    playTone(523.25, now, 0.1, 0.025);
    playTone(783.99, now + 0.12, 0.16, 0.025);
  }

  /* Preferences */

  function savePreferences() {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({
          presetId: state.presetId,
          name: state.name,
          config: state.config,
          audioEnabled: state.audioEnabled
        })
      );
    } catch (error) {
      // The score still runs when storage is blocked.
    }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (typeof parsed.audioEnabled === "boolean") {
        state.audioEnabled = parsed.audioEnabled;
      }
      if (parsed.presetId && PRESETS.some((preset) => preset.id === parsed.presetId)) {
        const preset = PRESETS.find((item) => item.id === parsed.presetId);
        state.presetId = preset.id;
        state.name = preset.name;
        state.config = configFromPreset(preset);
      } else if (
        parsed.presetId === "custom" &&
        validConfig(parsed.config) &&
        typeof parsed.name === "string" &&
        parsed.name.trim()
      ) {
        state.presetId = "custom";
        state.name = parsed.name.trim().slice(0, 34);
        state.config = cloneConfig(parsed.config);
      }
    } catch (error) {
      // Ignore unreadable preferences.
    }
  }

  /* Compose */

  function fillComposeForm() {
    const config = state.config;
    dom.customName.value = state.name;
    dom.workMinutes.value = String(Math.floor(config.work / 60));
    dom.workSeconds.value = String(config.work % 60);
    dom.restMinutes.value = String(Math.floor(config.rest / 60));
    dom.restSeconds.value = String(config.rest % 60);
    dom.roundsInput.value = String(config.rounds);
    dom.prepareInput.value = String(config.prepare);
    dom.cooldownInput.value = String(config.cooldown);
    dom.formError.hidden = true;
    dom.formError.textContent = "";
  }

  function openCompose() {
    if (state.status === "running") {
      return;
    }
    fillComposeForm();
    if (typeof dom.composeDialog.showModal === "function") {
      dom.composeDialog.showModal();
    } else {
      dom.composeDialog.setAttribute("open", "");
    }
    window.setTimeout(() => {
      dom.workMinutes.focus({ preventScroll: true });
    }, 20);
  }

  function closeCompose() {
    if (typeof dom.composeDialog.close === "function") {
      dom.composeDialog.close();
    } else {
      dom.composeDialog.removeAttribute("open");
    }
    dom.composeBtn.focus({ preventScroll: true });
  }

  function readInteger(input, fallback, min, max) {
    const value = Number.parseInt(input.value, 10);
    if (!Number.isFinite(value)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, value));
  }

  function handleComposeSubmit(event) {
    event.preventDefault();
    const work =
      readInteger(dom.workMinutes, 0, 0, 300) * 60 +
      readInteger(dom.workSeconds, 0, 0, 59);
    const rest =
      readInteger(dom.restMinutes, 0, 0, 300) * 60 +
      readInteger(dom.restSeconds, 0, 0, 59);
    const rounds = readInteger(dom.roundsInput, 6, 1, 30);
    const prepare = readInteger(dom.prepareInput, 0, 0, 600);
    const cooldown = readInteger(dom.cooldownInput, 0, 0, 900);
    const name = dom.customName.value.trim().slice(0, 34) || "My score";

    const config = { prepare, work, rest, rounds, cooldown };
    const total = prepare + work * rounds + rest * Math.max(0, rounds - 1) + cooldown;

    if (work < 1) {
      showFormError("Work needs at least one second.");
      return;
    }
    if (total > MAX_TOTAL_SECONDS) {
      showFormError("That score is longer than eight hours. Bring it under eight hours.");
      return;
    }
    if (!validConfig(config)) {
      showFormError("Check the numbers and try again.");
      return;
    }

    applyScore({ config, name, presetId: "custom" });
    closeCompose();
    announce(`${name} composed. ${rounds} rounds, ${formatSpokenDuration(total)} total.`);
  }

  function showFormError(message) {
    dom.formError.textContent = message;
    dom.formError.hidden = false;
    dom.formError.focus?.();
  }

  /* Events */

  function isTextEntry(target) {
    return (
      target instanceof Element &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'))
    );
  }

  function isActivatable(target) {
    return target instanceof Element && Boolean(target.closest("button, a, summary, label"));
  }

  function handleKeydown(event) {
    if (event.defaultPrevented || event.isComposing) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (dom.composeDialog.open) {
      return;
    }
    if (isTextEntry(event.target)) {
      return;
    }

    if (event.code === "Space") {
      if (event.shiftKey || event.repeat || isActivatable(event.target)) {
        return;
      }
      event.preventDefault();
      toggleScore();
      return;
    }

    if (event.repeat) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "n") {
      event.preventDefault();
      skipPart();
    } else if (key === "r") {
      event.preventDefault();
      resetScore();
      announce("Score reset.");
    }
  }

  function setupEvents() {
    dom.startBtn.addEventListener("click", toggleScore);
    dom.skipBtn.addEventListener("click", skipPart);
    dom.resetBtn.addEventListener("click", () => {
      resetScore();
      announce("Score reset.");
    });

    dom.scoreList.addEventListener("click", (event) => {
      const button = event.target.closest(".score-row");
      if (!button) {
        return;
      }
      const index = Number(button.dataset.index);
      if (Number.isFinite(index)) {
        jumpToPart(index);
      }
    });

    dom.presetButtons.forEach((button) => {
      button.addEventListener("click", () => {
        if (state.status === "running") {
          return;
        }
        const preset = PRESETS.find((item) => item.id === button.dataset.preset);
        if (!preset) {
          return;
        }
        applyScore({
          config: configFromPreset(preset),
          name: preset.name,
          presetId: preset.id
        });
      });
    });

    dom.soundBtn.addEventListener("click", toggleSound);
    dom.composeBtn.addEventListener("click", openCompose);
    dom.composeCancel.addEventListener("click", closeCompose);

    dom.composeForm.addEventListener("submit", handleComposeSubmit);
    dom.composeDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeCompose();
    });

    document.addEventListener("keydown", handleKeydown);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && state.status === "running") {
        tick();
      }
    });

    window.addEventListener("pagehide", () => {
      savePreferences();
      window.clearInterval(timerInterval);
    });
  }

  function init() {
    loadPreferences();
    dom.soundBtn.setAttribute("aria-pressed", String(state.audioEnabled));
    dom.soundState.textContent = state.audioEnabled ? "on" : "off";

    recalculateScore();
    state.remainingMs = state.sequence[0]?.durationMs || 0;
    buildScoreRows();
    render(true);
    setupEvents();

    timerInterval = window.setInterval(() => tick(), TICK_MS);
  }

  init();
})();
