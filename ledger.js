(() => {
  "use strict";

  const STORAGE_KEY = "timestudies.ledger.v1";
  const MIN_ALLOWANCE = 1;
  const MAX_ALLOWANCE = 168;
  const HOUR_STEP = 0.5;
  const LINE_MIN = 0.5;
  const LINE_MAX = 168;
  const COLORS = ["celadon", "flame", "ochre", "stone", "slate", "rose"];
  const DEFAULT_ITEMS = [
    { name: "Deep work", hours: 8, color: 0 },
    { name: "Practice", hours: 4, color: 2 },
    { name: "Reading", hours: 3, color: 4 },
    { name: "Outside", hours: 2, color: 3 }
  ];

  const dom = {
    remainingPanel: document.getElementById("remainingPanel"),
    remainingLabel: document.getElementById("remainingLabel"),
    remainingValue: document.getElementById("remainingValue"),
    remainingNote: document.getElementById("remainingNote"),
    allocationCount: document.getElementById("allocationCount"),
    allocationBar: document.getElementById("allocationBar"),
    allocationMeta: document.getElementById("allocationMeta"),
    openMeta: document.getElementById("openMeta"),
    allocationBlock: document.querySelector(".allocation"),
    weekStamp: document.getElementById("weekStamp"),
    receipt: document.getElementById("receipt"),
    receiptWeek: document.getElementById("receiptWeek"),
    receiptIssued: document.getElementById("receiptIssued"),
    budgetDown: document.getElementById("budgetDown"),
    budgetUp: document.getElementById("budgetUp"),
    budgetValue: document.getElementById("budgetValue"),
    lineList: document.getElementById("lineList"),
    lineEmpty: document.getElementById("lineEmpty"),
    addLine: document.getElementById("addLine"),
    allocatedTotal: document.getElementById("allocatedTotal"),
    openTotal: document.getElementById("openTotal"),
    copyButton: document.getElementById("copyButton"),
    clearButton: document.getElementById("clearButton"),
    lineTemplate: document.getElementById("lineTemplate"),
    toast: document.getElementById("toast"),
    liveRegion: document.getElementById("liveRegion")
  };

  const state = {
    allowance: 24,
    items: []
  };

  let saveTimer = 0;
  let toastTimer = 0;
  let clearArmed = false;
  let clearTimer = 0;

  const colorMap = {
    celadon: "#a8bda0",
    flame: "#da5b37",
    ochre: "#d6b168",
    stone: "#c3b49e",
    slate: "#80978c",
    rose: "#c79b8d"
  };

  /* Formatting */

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function formatHours(value) {
    const rounded = Math.round(value * 10) / 10;
    return rounded.toFixed(1);
  }

  function formatHoursWithUnit(value) {
    return `${formatHours(value)} h`;
  }

  function lineCountLabel(count) {
    return `${count} ${count === 1 ? "line" : "lines"}`;
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function isoWeek(date) {
    const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNumber = target.getUTCDay() || 7;
    target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
    const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
    return { week, year: target.getUTCFullYear() };
  }

  function formatIssueDate(date) {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric"
    })
      .format(date)
      .replace(/,/g, "");
  }

  function totalAllocated() {
    return state.items.reduce((sum, item) => sum + item.hours, 0);
  }

  function totalRemaining() {
    return Math.round((state.allowance - totalAllocated()) * 10) / 10;
  }

  /* Rendering */

  function renderRows({ focusId = null } = {}) {
    dom.lineList.textContent = "";
    const fragment = document.createDocumentFragment();

    state.items.forEach((item, index) => {
      const row = dom.lineTemplate.content.firstElementChild.cloneNode(true);
      row.dataset.id = item.id;
      row.style.setProperty("--line-color", colorMap[COLORS[item.color % COLORS.length]]);

      const nameInput = row.querySelector(".line-name");
      nameInput.value = item.name;
      nameInput.setAttribute("aria-label", `Name of line ${index + 1}. ${item.name}`);

      const value = row.querySelector(".line-value");
      value.textContent = formatHours(item.hours);
      const unit = document.createElement("span");
      unit.textContent = "h";
      value.appendChild(unit);

      const down = row.querySelector(".line-down");
      const up = row.querySelector(".line-up");
      down.setAttribute("aria-label", `Remove half an hour from ${item.name || "this line"}`);
      up.setAttribute("aria-label", `Add half an hour to ${item.name || "this line"}`);
      down.disabled = item.hours <= LINE_MIN;
      up.disabled = item.hours >= LINE_MAX;
      row.querySelector(".line-hours").setAttribute("aria-label", `${item.hours.toFixed(1)} hours`);

      const remove = row.querySelector(".line-remove");
      remove.setAttribute("aria-label", `Remove ${item.name || "this line"}`);

      fragment.appendChild(row);
    });

    dom.lineList.appendChild(fragment);
    dom.lineList.hidden = state.items.length === 0;
    dom.lineEmpty.hidden = state.items.length > 0;

    if (focusId) {
      requestAnimationFrame(() => {
        const row = dom.lineList.querySelector(`[data-id="${CSS.escape(focusId)}"]`);
        const input = row?.querySelector(".line-name");
        if (input) {
          input.focus({ preventScroll: true });
          input.select();
          row.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      });
    }
  }

  function renderAllocation() {
    const allocated = totalAllocated();
    const remaining = totalRemaining();
    const over = remaining < 0;
    const denominator = Math.max(state.allowance, allocated, 1);

    dom.allocationBar.textContent = "";
    state.items.forEach((item) => {
      const segment = document.createElement("span");
      segment.className = "allocation-segment";
      segment.style.flex = `0 0 ${(item.hours / denominator) * 100}%`;
      segment.style.background = colorMap[COLORS[item.color % COLORS.length]];
      segment.dataset.name = item.name;
      segment.dataset.hours = formatHours(item.hours);
      dom.allocationBar.appendChild(segment);
    });

    if (!over) {
      const free = document.createElement("span");
      free.className = "allocation-segment allocation-segment--free";
      dom.allocationBar.appendChild(free);
    }

    dom.allocationBar.classList.toggle("is-over", over);
    dom.allocationBar.setAttribute(
      "aria-label",
      over
        ? `${formatHours(allocated)} hours given against an allowance of ${formatHours(state.allowance)} hours. Account is over by ${formatHours(Math.abs(remaining))} hours.`
        : `${formatHours(allocated)} of ${formatHours(state.allowance)} hours given. ${formatHours(remaining)} hours remain unclaimed.`
    );

    dom.allocationCount.textContent = `${lineCountLabel(state.items.length)} · ${formatHours(allocated)} h`;
    dom.allocationMeta.textContent = `${formatHours(allocated)} h given`;
    dom.openMeta.textContent = over
      ? `${formatHours(Math.abs(remaining))} h over`
      : `${formatHours(remaining)} h left open`;
    dom.allocationBlock.classList.toggle("is-over", over);
  }

  function updateSummary({ announceChange = false } = {}) {
    const allocated = totalAllocated();
    const remaining = totalRemaining();
    const over = remaining < 0;

    dom.remainingPanel.dataset.over = String(over);
    dom.remainingLabel.textContent = over ? "Hours over" : "Hours unclaimed";
    dom.remainingValue.textContent = formatHours(Math.abs(remaining));
    dom.remainingNote.textContent = over
      ? `${formatHours(allocated)} promised against a ${formatHours(state.allowance)} hour allowance`
      : `from a ${formatHours(state.allowance)} hour allowance`;

    dom.budgetValue.textContent = formatHours(state.allowance);
    dom.budgetDown.disabled = state.allowance <= MIN_ALLOWANCE;
    dom.budgetUp.disabled = state.allowance >= MAX_ALLOWANCE;
    dom.allocatedTotal.textContent = formatHoursWithUnit(allocated);
    dom.openTotal.textContent = over
      ? `−${formatHours(Math.abs(remaining))} h`
      : formatHoursWithUnit(remaining);
    dom.receipt.classList.toggle("is-over", over);
    dom.clearButton.disabled = state.items.length === 0;

    renderAllocation();

    if (announceChange) {
      announce(
        over
          ? `The ledger is over by ${formatHours(Math.abs(remaining))} hours.`
          : `${formatHours(remaining)} hours remain unclaimed.`
      );
    }
  }

  function updateLineDisplay(item, row) {
    const value = row.querySelector(".line-value");
    value.textContent = formatHours(item.hours);
    const unit = document.createElement("span");
    unit.textContent = "h";
    value.appendChild(unit);

    row.querySelector(".line-down").disabled = item.hours <= LINE_MIN;
    row.querySelector(".line-up").disabled = item.hours >= LINE_MAX;
    row.querySelector(".line-hours").setAttribute("aria-label", `${formatHours(item.hours)} hours`);
    row.querySelector(".line-down").setAttribute(
      "aria-label",
      `Remove half an hour from ${item.name || "this line"}`
    );
    row.querySelector(".line-up").setAttribute(
      "aria-label",
      `Add half an hour to ${item.name || "this line"}`
    );
    row.querySelector(".line-remove").setAttribute(
      "aria-label",
      `Remove ${item.name || "this line"}`
    );
  }

  /* Actions */

  function getItem(id) {
    return state.items.find((item) => item.id === id) || null;
  }

  function addLine() {
    const usedColors = new Set(state.items.map((item) => item.color));
    let color = COLORS.findIndex((_, index) => !usedColors.has(index));
    if (color === -1) {
      color = state.items.length % COLORS.length;
    }

    const item = {
      id: createId(),
      name: "New line",
      hours: 1,
      color
    };
    state.items.push(item);
    renderRows({ focusId: item.id });
    updateSummary();
    queueSave();
    announce("A new line was added. Give it a name.");
  }

  function removeLine(id) {
    const item = getItem(id);
    if (!item) {
      return;
    }
    state.items = state.items.filter((entry) => entry.id !== id);
    renderRows();
    updateSummary({ announceChange: true });
    queueSave();
    if (state.items.length === 0) {
      dom.addLine.focus({ preventScroll: true });
    }
    disarmClear();
  }

  function stepLine(id, direction) {
    const item = getItem(id);
    if (!item) {
      return;
    }
    const next = Math.round((item.hours + direction * HOUR_STEP) * 10) / 10;
    item.hours = Math.max(LINE_MIN, Math.min(LINE_MAX, next));
    const row = dom.lineList.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (row) {
      updateLineDisplay(item, row);
    }
    updateSummary();
    queueSave();
    disarmClear();
  }

  function changeBudget(direction) {
    const next = Math.max(
      MIN_ALLOWANCE,
      Math.min(MAX_ALLOWANCE, state.allowance + direction)
    );
    if (next === state.allowance) {
      return;
    }
    state.allowance = next;
    updateSummary();
    queueSave();
  }

  function handleLineInput(event) {
    const input = event.target.closest(".line-name");
    if (!input) {
      return;
    }
    const row = input.closest(".line-row");
    const item = row ? getItem(row.dataset.id) : null;
    if (!item) {
      return;
    }
    item.name = input.value;
    input.setAttribute("aria-label", `Name of line. ${item.name || "Unnamed"}`);
    queueSave();
  }

  function handleLineBlur(event) {
    const input = event.target.closest(".line-name");
    if (!input) {
      return;
    }
    const row = input.closest(".line-row");
    const item = row ? getItem(row.dataset.id) : null;
    if (!item) {
      return;
    }
    if (!input.value.trim()) {
      item.name = "Untitled";
      input.value = item.name;
    } else {
      item.name = input.value.trim();
      input.value = item.name;
    }
    const remove = row.querySelector(".line-remove");
    remove.setAttribute("aria-label", `Remove ${item.name}`);
    saveNow();
  }

  function handleLineListClick(event) {
    const row = event.target.closest(".line-row");
    if (!row) {
      return;
    }
    const id = row.dataset.id;
    if (event.target.closest(".line-down")) {
      stepLine(id, -1);
    } else if (event.target.closest(".line-up")) {
      stepLine(id, 1);
    } else if (event.target.closest(".line-remove")) {
      removeLine(id);
    }
  }

  function disarmClear() {
    clearArmed = false;
    window.clearTimeout(clearTimer);
    dom.clearButton.classList.remove("is-armed");
    dom.clearButton.textContent = "Clear entries";
  }

  function clearLedger() {
    if (!state.items.length) {
      return;
    }
    if (!clearArmed) {
      clearArmed = true;
      dom.clearButton.classList.add("is-armed");
      dom.clearButton.textContent = "Clear all? Yes";
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(disarmClear, 3600);
      announce("Press again to clear every line.");
      return;
    }
    state.items = [];
    disarmClear();
    renderRows();
    updateSummary({ announceChange: true });
    saveNow();
    dom.addLine.focus({ preventScroll: true });
    showToast("The ledger is empty. A whole allowance, open.");
  }

  /* Toast, copy and storage */

  function announce(message) {
    dom.liveRegion.textContent = "";
    window.setTimeout(() => {
      dom.liveRegion.textContent = message;
    }, 40);
  }

  function showToast(message, tone = "info") {
    window.clearTimeout(toastTimer);
    dom.toast.textContent = message;
    dom.toast.dataset.tone = tone;
    dom.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, 3200);
  }

  function receiptText() {
    const allocated = totalAllocated();
    const remaining = totalRemaining();
    const { week, year } = isoWeek(new Date());
    const issueDate = formatIssueDate(new Date());
    const lines = [
      "LEDGER — WEEKLY TIME ACCOUNT",
      `Week ${week} / ${year} · Issued ${issueDate}`,
      `Allowance ${formatHours(state.allowance)} h`,
      ""
    ];

    state.items.forEach((item) => {
      const name = (item.name || "Untitled").padEnd(20, " ");
      lines.push(`${name} ${formatHours(item.hours)} h`);
    });

    lines.push("");
    lines.push(`Spoken for  ${formatHoursWithUnit(allocated)}`);
    lines.push(
      remaining < 0
        ? `Over        ${formatHoursWithUnit(Math.abs(remaining))}`
        : `Left open   ${formatHoursWithUnit(remaining)}`
    );
    lines.push("", "LOCAL ONLY / KEEP THIS RECEIPT");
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

  async function copyReceipt() {
    const text = receiptText();
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        showToast("The time account is on your clipboard.");
        return;
      } catch (error) {
        // Fall through to the selection-based copy.
      }
    }
    if (fallbackCopy(text)) {
      showToast("The time account is on your clipboard.");
    } else {
      showToast("Could not copy this receipt in your browser.", "error");
    }
  }

  function queueSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 300);
  }

  function saveNow() {
    window.clearTimeout(saveTimer);
    saveTimer = 0;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          allowance: state.allowance,
          items: state.items
        })
      );
    } catch (error) {
      // The ledger continues to work when local storage is blocked.
    }
  }

  function loadState() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        parsed = JSON.parse(raw);
      }
    } catch (error) {
      parsed = null;
    }

    if (!parsed || typeof parsed !== "object") {
      state.allowance = 24;
      state.items = DEFAULT_ITEMS.map((item, index) => ({
        ...item,
        id: `seed-${index + 1}`
      }));
      return;
    }

    const allowance = Number(parsed.allowance);
    state.allowance =
      Number.isFinite(allowance) && allowance >= MIN_ALLOWANCE && allowance <= MAX_ALLOWANCE
        ? Math.round(allowance)
        : 24;

    if (Array.isArray(parsed.items)) {
      state.items = parsed.items
        .filter(
          (item) =>
            item &&
            typeof item === "object" &&
            Number.isFinite(Number(item.hours)) &&
            Number(item.hours) >= LINE_MIN &&
            Number(item.hours) <= LINE_MAX
        )
        .slice(0, 30)
        .map((item, index) => ({
          id: typeof item.id === "string" && item.id ? item.id : createId(),
          name:
            typeof item.name === "string" && item.name.trim()
              ? item.name.trim().slice(0, 42)
              : "Untitled",
          hours: Math.round(Number(item.hours) * 10) / 10,
          color:
            Number.isInteger(item.color) && item.color >= 0 && item.color < COLORS.length
              ? item.color
              : index % COLORS.length
        }));
    } else {
      state.items = DEFAULT_ITEMS.map((item, index) => ({
        ...item,
        id: `seed-${index + 1}`
      }));
    }
  }

  function setWeekLabels() {
    const now = new Date();
    const { week, year } = isoWeek(now);
    dom.weekStamp.textContent = `Week ${week} · ${year}`;
    dom.receiptWeek.textContent = `Week ${week} / ${year}`;
    dom.receiptIssued.textContent = `Issued ${formatIssueDate(now)}`;
  }

  function setupEvents() {
    dom.budgetDown.addEventListener("click", () => changeBudget(-1));
    dom.budgetUp.addEventListener("click", () => changeBudget(1));
    dom.addLine.addEventListener("click", addLine);
    dom.copyButton.addEventListener("click", copyReceipt);
    dom.clearButton.addEventListener("click", clearLedger);
    dom.lineList.addEventListener("click", handleLineListClick);
    dom.lineList.addEventListener("input", handleLineInput);
    dom.lineList.addEventListener("focusout", handleLineBlur);

    window.addEventListener("pagehide", saveNow);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        saveNow();
        disarmClear();
      }
    });
  }

  function init() {
    loadState();
    setWeekLabels();
    renderRows();
    updateSummary();
    setupEvents();
  }

  init();
})();
