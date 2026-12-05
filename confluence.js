(() => {
  "use strict";

  const PREF_KEY = "timestudies.confluence.v1";
  const MAX_CITIES = 6;
  const MIN_DURATION = 30;
  const MAX_DURATION = 120;
  const DAY_MS = 86400000;

  const CITIES = [
    { id: "tokyo", name: "Tokyo", country: "Japan", tz: "Asia/Tokyo" },
    { id: "seoul", name: "Seoul", country: "South Korea", tz: "Asia/Seoul" },
    { id: "shanghai", name: "Shanghai", country: "China", tz: "Asia/Shanghai" },
    { id: "singapore", name: "Singapore", country: "Singapore", tz: "Asia/Singapore" },
    { id: "bangkok", name: "Bangkok", country: "Thailand", tz: "Asia/Bangkok" },
    { id: "mumbai", name: "Mumbai", country: "India", tz: "Asia/Kolkata" },
    { id: "dubai", name: "Dubai", country: "United Arab Emirates", tz: "Asia/Dubai" },
    { id: "nairobi", name: "Nairobi", country: "Kenya", tz: "Africa/Nairobi" },
    { id: "cape-town", name: "Cape Town", country: "South Africa", tz: "Africa/Johannesburg" },
    { id: "istanbul", name: "Istanbul", country: "Türkiye", tz: "Europe/Istanbul" },
    { id: "berlin", name: "Berlin", country: "Germany", tz: "Europe/Berlin" },
    { id: "london", name: "London", country: "United Kingdom", tz: "Europe/London" },
    { id: "reykjavik", name: "Reykjavík", country: "Iceland", tz: "Atlantic/Reykjavik" },
    { id: "sao-paulo", name: "São Paulo", country: "Brazil", tz: "America/Sao_Paulo" },
    { id: "santiago", name: "Santiago", country: "Chile", tz: "America/Santiago" },
    { id: "new-york", name: "New York", country: "United States", tz: "America/New_York" },
    { id: "chicago", name: "Chicago", country: "United States", tz: "America/Chicago" },
    { id: "denver", name: "Denver", country: "United States", tz: "America/Denver" },
    { id: "san-francisco", name: "San Francisco", country: "United States", tz: "America/Los_Angeles" },
    { id: "mexico-city", name: "Mexico City", country: "Mexico", tz: "America/Mexico_City" },
    { id: "toronto", name: "Toronto", country: "Canada", tz: "America/Toronto" },
    { id: "sydney", name: "Sydney", country: "Australia", tz: "Australia/Sydney" },
    { id: "auckland", name: "Auckland", country: "New Zealand", tz: "Pacific/Auckland" },
    { id: "cairo", name: "Cairo", country: "Egypt", tz: "Africa/Cairo" }
  ];

  const DEFAULT_COMPANIONS = ["tokyo", "singapore", "dubai", "london", "sydney"];

  const dom = {
    meetingTime: document.getElementById("meetingTime"),
    meetingEnd: document.getElementById("meetingEnd"),
    meetingDate: document.getElementById("meetingDate"),
    earlierBtn: document.getElementById("earlierBtn"),
    laterBtn: document.getElementById("laterBtn"),
    prevDate: document.getElementById("prevDate"),
    nextDate: document.getElementById("nextDate"),
    todayButton: document.getElementById("todayButton"),
    durationChoices: Array.from(document.querySelectorAll(".duration-choice")),
    homeSelect: document.getElementById("homeSelect"),
    overlapButton: document.getElementById("overlapButton"),
    overlapNote: document.getElementById("overlapNote"),
    heroCount: document.getElementById("heroCount"),
    tableNote: document.getElementById("tableNote"),
    tableSummary: document.getElementById("tableSummary"),
    hourLabels: document.getElementById("hourLabels"),
    cityRows: document.getElementById("cityRows"),
    addPlaceBtn: document.getElementById("addPlaceBtn"),
    addNote: document.getElementById("addNote"),
    liveHome: document.getElementById("liveHome"),
    copyButton: document.getElementById("copyButton"),
    cityDialog: document.getElementById("cityDialog"),
    cityDialogNote: document.getElementById("cityDialogNote"),
    cityOptions: document.getElementById("cityOptions"),
    closeCityDialog: document.getElementById("closeCityDialog"),
    toast: document.getElementById("toast"),
    liveRegion: document.getElementById("liveRegion")
  };

  const state = {
    homeId: "shanghai",
    cityIds: [],
    meetingDateISO: "",
    startMin: 0,
    durationMin: 60
  };

  let clockTimer = 0;
  let toastTimer = 0;
  let renderToken = 0;
  let lastFocusedElement = null;

  const formatterCache = new Map();
  const partsCache = new Map();

  /* Time-zone plumbing */

  function getZonedFormatter(timeZone, options) {
    const key = `${timeZone}|${JSON.stringify(options)}`;
    if (!formatterCache.has(key)) {
      formatterCache.set(key, new Intl.DateTimeFormat("en-GB", { timeZone, ...options }));
    }
    return formatterCache.get(key);
  }

  function zonedParts(date, timeZone) {
    const key = `${timeZone}|${date.getTime()}`;
    if (partsCache.has(key)) {
      return partsCache.get(key);
    }
    const parts = getZonedFormatter(timeZone, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);

    const result = {};
    parts.forEach((part) => {
      if (part.type !== "literal") {
        result[part.type] = part.value;
      }
    });
    result.hour = result.hour === "24" ? "00" : result.hour;

    if (partsCache.size > 1200) {
      partsCache.clear();
    }
    partsCache.set(key, result);
    return result;
  }

  function dateISOInZone(date, timeZone) {
    const parts = zonedParts(date, timeZone);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function timezoneOffsetMs(date, timeZone) {
    const parts = zonedParts(date, timeZone);
    const asUTC = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    return asUTC - Math.floor(date.getTime() / 1000) * 1000;
  }

  function localToUtc(dateISO, minutes, timeZone) {
    const [year, month, day] = dateISO.split("-").map(Number);
    const hour = Math.floor(minutes / 60);
    const minute = ((minutes % 60) + 60) % 60;
    const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
    let offset = timezoneOffsetMs(new Date(guess), timeZone);
    let result = guess - offset;
    offset = timezoneOffsetMs(new Date(result), timeZone);
    result = guess - offset;
    return result;
  }

  function shiftISO(iso, days) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  }

  function parseISO(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return { year, month, day };
  }

  function formatOffset(instant, timeZone) {
    const offsetMinutes = Math.round(timezoneOffsetMs(new Date(instant), timeZone) / 60000);
    const sign = offsetMinutes >= 0 ? "+" : "−";
    const abs = Math.abs(offsetMinutes);
    return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
  }

  function formatMinutes(minutes) {
    const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
  }

  function formatEndMinutes(minutes) {
    if (Math.round(minutes) === 1440) {
      return "24:00";
    }
    return formatMinutes(minutes);
  }

  function formatDate(iso, compact = false) {
    const { year, month, day } = parseISO(iso);
    const options = {
      timeZone: "UTC",
      weekday: "short",
      day: "2-digit",
      month: "short",
      ...(compact ? {} : { year: "numeric" })
    };
    return getZonedFormatter("UTC", options)
      .format(new Date(Date.UTC(year, month - 1, day, 12)))
      .replace(/,/g, "");
  }

  function formatTimeAt(instant, timeZone) {
    const parts = zonedParts(new Date(instant), timeZone);
    return `${parts.hour}:${parts.minute}`;
  }

  function localDateAt(instant, timeZone) {
    const parts = zonedParts(new Date(instant), timeZone);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function dayDifference(localISO, referenceISO) {
    const a = Date.parse(`${localISO}T00:00:00Z`);
    const b = Date.parse(`${referenceISO}T00:00:00Z`);
    return Math.round((a - b) / DAY_MS);
  }

  function localHourAt(instant, timeZone) {
    return Number(zonedParts(new Date(instant), timeZone).hour);
  }

  /* State helpers */

  function cityById(id) {
    return CITIES.find((city) => city.id === id) || null;
  }

  function homeCity() {
    return cityById(state.homeId) || CITIES[0];
  }

  function currentCities() {
    return state.cityIds.map(cityById).filter(Boolean);
  }

  function detectHomeCity() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return CITIES.find((city) => city.tz === zone) || CITIES.find((city) => city.id === "london");
  }

  function freshCityIds(home) {
    const ids = [home.id];
    for (const id of DEFAULT_COMPANIONS) {
      if (ids.length >= 5) {
        break;
      }
      if (id !== home.id && !ids.includes(id)) {
        ids.push(id);
      }
    }
    if (ids.length < 5) {
      for (const city of CITIES) {
        if (ids.length >= 5) {
          break;
        }
        if (!ids.includes(city.id)) {
          ids.push(city.id);
        }
      }
    }
    return ids;
  }

  function nextStartForNow(home) {
    const now = new Date();
    const parts = zonedParts(now, home.tz);
    const total = Number(parts.hour) * 60 + Number(parts.minute);
    let rounded = Math.ceil((total + 12) / 30) * 30;
    let dateISO = `${parts.year}-${parts.month}-${parts.day}`;
    if (rounded >= 1440) {
      rounded = 0;
      dateISO = shiftISO(dateISO, 1);
    }
    const maxStart = 1440 - state.durationMin;
    if (rounded > maxStart) {
      rounded = maxStart;
    }
    return { dateISO, startMin: rounded };
  }

  function clampStart() {
    const maxStart = 1440 - state.durationMin;
    state.startMin = Math.max(0, Math.min(maxStart, state.startMin));
  }

  function meetingInstant() {
    return localToUtc(state.meetingDateISO, state.startMin, homeCity().tz);
  }

  function meetingData(instant) {
    const home = homeCity();
    const homeParts = zonedParts(new Date(instant), home.tz);
    const cities = currentCities()
      .map((city) => {
        const localParts = zonedParts(new Date(instant), city.tz);
        const localDate = `${localParts.year}-${localParts.month}-${localParts.day}`;
        const diff = dayDifference(localDate, state.meetingDateISO);
        const hour = Number(localParts.hour);
        const status =
          hour >= 9 && hour < 18 ? "working" : hour >= 7 && hour < 22 ? "waking" : "night";
        return {
          city,
          localParts,
          localDate,
          diff,
          hour,
          status,
          offset: formatOffset(instant, city.tz)
        };
      })
      .sort((a, b) => {
        const aOffset = timezoneOffsetMs(new Date(instant), a.city.tz);
        const bOffset = timezoneOffsetMs(new Date(instant), b.city.tz);
        if (aOffset !== bOffset) {
          return bOffset - aOffset;
        }
        if (a.city.id === state.homeId) {
          return -1;
        }
        if (b.city.id === state.homeId) {
          return 1;
        }
        return a.city.name.localeCompare(b.city.name);
      });

    const working = cities.filter((item) => item.status === "working").length;
    const awake = cities.filter((item) => item.status !== "night").length;
    const homeLocal = `${homeParts.hour}:${homeParts.minute}`;

    return {
      instant,
      home,
      homeParts,
      homeLocal,
      cities,
      working,
      awake,
      asleep: cities.length - awake
    };
  }

  function overlapCopy(data) {
    const total = data.cities.length;
    if (data.working === total) {
      return "Full overlap. Every calendar agrees — take the hour.";
    }
    if (data.working >= Math.ceil(total * 0.6)) {
      return "Most calendars line up. This is a rare, workable window.";
    }
    if (data.awake === total) {
      return "Everyone is awake, though not everyone is at a desk.";
    }
    if (data.awake >= Math.ceil(total / 2)) {
      return "A workable compromise across the table.";
    }
    return "A late hour for some. The table makes the cost visible.";
  }

  /* Rendering */

  function renderAxis() {
    dom.hourLabels.textContent = "";
    for (let hour = 0; hour <= 24; hour += 3) {
      const label = document.createElement("span");
      label.className = "hour-label";
      label.textContent = String(hour).padStart(2, "0");
      label.style.left = `${(hour / 24) * 100}%`;
      dom.hourLabels.appendChild(label);
    }
  }

  function createHourCells(item, data) {
    const cells = document.createDocumentFragment();
    const axisBase = localToUtc(state.meetingDateISO, 0, data.home.tz);
    const meetingStart = state.startMin;
    const meetingEnd = state.startMin + state.durationMin;

    for (let slot = 0; slot < 48; slot += 1) {
      const cellStart = slot * 30;
      const cellEnd = cellStart + 30;
      const instant = axisBase + slot * 30 * 60000;
      const hour = localHourAt(instant, item.city.tz);
      const category = hour >= 9 && hour < 18 ? "working" : hour >= 7 && hour < 22 ? "waking" : "night";
      const cell = document.createElement("span");
      cell.className = `hour-cell is-${category}`;
      cell.dataset.slot = String(slot);
      if (cellStart < meetingEnd && cellEnd > meetingStart) {
        cell.classList.add("is-meeting");
        if (cellStart <= meetingStart && cellEnd > meetingStart) {
          cell.classList.add("is-meeting-start");
        }
        if (cellStart < meetingEnd && cellEnd >= meetingEnd) {
          cell.classList.add("is-meeting-end");
        }
      }
      cells.appendChild(cell);
    }
    return cells;
  }

  function renderRows(data) {
    dom.cityRows.textContent = "";
    const fragment = document.createDocumentFragment();

    data.cities.forEach((item) => {
      const row = document.createElement("div");
      row.className = "city-row";
      row.dataset.city = item.city.id;
      row.dataset.status = item.status;

      const label = document.createElement("div");
      label.className = "city-label";

      const identity = document.createElement("div");
      identity.className = "city-identity";

      const nameLine = document.createElement("div");
      nameLine.className = "city-name-line";
      const name = document.createElement("span");
      name.className = "city-name";
      name.textContent = item.city.name;
      nameLine.appendChild(name);
      if (item.city.id === state.homeId) {
        const tag = document.createElement("span");
        tag.className = "home-tag";
        tag.textContent = "Home";
        nameLine.appendChild(tag);
      }

      const meta = document.createElement("p");
      meta.className = "city-meta";
      meta.textContent = `${item.city.country} · ${item.offset}`;

      identity.append(nameLine, meta);

      const meeting = document.createElement("div");
      meeting.className = "city-meeting";
      const localTime = document.createElement("time");
      localTime.className = "city-local-time";
      localTime.textContent = `${item.localParts.hour}:${item.localParts.minute}`;
      localTime.dateTime = `${item.localDate}T${item.localParts.hour}:${item.localParts.minute}`;
      meeting.appendChild(localTime);

      if (item.diff !== 0) {
        const shift = document.createElement("span");
        shift.className = "day-shift";
        shift.textContent = item.diff > 0 ? `+${item.diff}d` : `−${Math.abs(item.diff)}d`;
        shift.title = item.diff > 0 ? "Next day at this place" : "Previous day at this place";
        meeting.appendChild(shift);
      }

      const status = document.createElement("span");
      status.className = "city-status";
      status.textContent =
        item.status === "working" ? "Working hours" : item.status === "waking" ? "Waking" : "Night";
      meeting.appendChild(status);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-city";
      remove.setAttribute("aria-label", `Remove ${item.city.name}`);
      remove.title = `Remove ${item.city.name}`;
      remove.disabled = state.cityIds.length <= 1;
      remove.innerHTML =
        '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.2"/></svg>';

      label.append(identity, meeting, remove);

      const cells = document.createElement("div");
      cells.className = "hour-cells";
      cells.setAttribute("aria-hidden", "true");
      cells.appendChild(createHourCells(item, data));

      row.append(label, cells);
      fragment.appendChild(row);
    });

    dom.cityRows.appendChild(fragment);
  }

  function renderHomeSelect(data) {
    const previous = dom.homeSelect.value;
    dom.homeSelect.textContent = "";
    const sorted = data.cities.map((item) => item.city);
    sorted.forEach((city) => {
      const option = document.createElement("option");
      option.value = city.id;
      option.textContent = city.name;
      dom.homeSelect.appendChild(option);
    });
    dom.homeSelect.value = state.cityIds.includes(previous) ? previous : state.homeId;
  }

  function updateDurationButtons() {
    dom.durationChoices.forEach((button) => {
      const active = Number(button.dataset.duration) === state.durationMin;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function updateStepButtons() {
    const maxStart = 1440 - state.durationMin;
    dom.earlierBtn.disabled = state.startMin <= 0;
    dom.laterBtn.disabled = state.startMin >= maxStart;
  }

  function updateAddState() {
    const full = state.cityIds.length >= MAX_CITIES;
    dom.addPlaceBtn.disabled = full;
    dom.addPlaceBtn.querySelector("span").textContent = full ? "Table is full" : "Add a place";
    dom.addNote.textContent = `${state.cityIds.length} ${state.cityIds.length === 1 ? "place" : "places"} at the table · up to six`;
  }

  function render(announceChange = false) {
    clampStart();
    const data = meetingData(meetingInstant());
    const todayISO = dateISOInZone(new Date(), data.home.tz);
    const isToday = state.meetingDateISO === todayISO;

    dom.meetingTime.textContent = formatMinutes(state.startMin);
    dom.meetingEnd.textContent = `to ${formatEndMinutes(state.startMin + state.durationMin)}`;
    dom.meetingDate.textContent = formatDate(state.meetingDateISO);
    dom.meetingDate.dateTime = state.meetingDateISO;
    dom.todayButton.disabled = isToday;

    dom.overlapNote.textContent = overlapCopy(data);
    dom.heroCount.textContent = `${data.cities.length} places · ${data.awake} awake · ${data.working} working`;
    dom.tableNote.textContent = `Hours in ${data.home.name}`;
    dom.tableSummary.textContent = `${data.cities.length} places · ${data.awake} awake · ${data.working} in working hours`;

    updateDurationButtons();
    updateStepButtons();
    updateAddState();
    renderHomeSelect(data);
    renderAxis();
    renderRows(data);

    if (announceChange) {
      announce(
        `${formatDate(state.meetingDateISO)}, ${formatMinutes(state.startMin)} in ${data.home.name}. ${data.working} of ${data.cities.length} places in working hours, ${data.awake} awake.`
      );
    }

    updateLiveClock();
    return data;
  }

  function updateLiveClock() {
    const home = homeCity();
    if (!home) {
      return;
    }
    const now = new Date();
    const parts = zonedParts(now, home.tz);
    const dateLabel = new Intl.DateTimeFormat("en-GB", {
      timeZone: home.tz,
      weekday: "short",
      day: "2-digit",
      month: "short"
    })
      .format(now)
      .replace(/,/g, "");
    dom.liveHome.textContent = `Now in ${home.name} — ${dateLabel} · ${parts.hour}:${parts.minute}:${parts.second} ${formatOffset(now.getTime(), home.tz)}`;
  }

  /* Actions */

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

  function setStart(minutes) {
    const maxStart = 1440 - state.durationMin;
    state.startMin = Math.max(0, Math.min(maxStart, minutes));
    render(true);
  }

  function stepStart(delta) {
    const maxStart = 1440 - state.durationMin;
    let next = state.startMin + delta;
    if (next < 0) {
      next = 0;
    } else if (next > maxStart) {
      next = maxStart;
    }
    if (next === state.startMin) {
      return;
    }
    setStart(next);
  }

  function changeDate(delta) {
    state.meetingDateISO = shiftISO(state.meetingDateISO, delta);
    render(true);
  }

  function returnToToday() {
    const home = homeCity();
    state.meetingDateISO = dateISOInZone(new Date(), home.tz);
    render(true);
  }

  function changeDuration(minutes) {
    if (minutes < MIN_DURATION || minutes > MAX_DURATION) {
      return;
    }
    state.durationMin = minutes;
    clampStart();
    savePreferences();
    render(true);
  }

  function changeHome(nextId) {
    if (nextId === state.homeId || !state.cityIds.includes(nextId)) {
      return;
    }
    const instant = meetingInstant();
    state.homeId = nextId;
    const nextHome = cityById(nextId);
    const parts = zonedParts(new Date(instant), nextHome.tz);
    state.meetingDateISO = `${parts.year}-${parts.month}-${parts.day}`;
    state.startMin = Number(parts.hour) * 60 + Number(parts.minute);
    clampStart();
    savePreferences();
    const data = render(true);
    announce(`Table now shown in ${nextHome.name}. ${data.cities.length} places compared.`);
  }

  function addCity(cityId) {
    if (state.cityIds.length >= MAX_CITIES || state.cityIds.includes(cityId) || !cityById(cityId)) {
      return;
    }
    state.cityIds.push(cityId);
    savePreferences();
    closeCityDialog();
    const data = render(true);
    announce(`${cityById(cityId).name} added. ${data.cities.length} places at the table.`);
  }

  function removeCity(cityId) {
    if (state.cityIds.length <= 1) {
      return;
    }
    const wasHome = cityId === state.homeId;
    state.cityIds = state.cityIds.filter((id) => id !== cityId);
    if (wasHome) {
      state.homeId = state.cityIds[0];
    }
    const removed = cityById(cityId);
    savePreferences();
    const data = render(true);
    announce(`${removed.name} removed. Home is now ${homeCity().name}. ${data.cities.length} places remain.`);
  }

  function scoreForCandidate(instantData, cities) {
    let working = 0;
    let awake = 0;
    for (const city of cities) {
      const hour = localHourAt(instantData, city.tz);
      if (hour >= 9 && hour < 18) {
        working += 1;
      }
      if (hour >= 7 && hour < 22) {
        awake += 1;
      }
    }
    return { working, awake, score: working * 100 + awake };
  }

  function findOverlap() {
    const home = homeCity();
    const cities = currentCities();
    const maxStart = 1440 - state.durationMin;
    const todayISO = dateISOInZone(new Date(), home.tz);
    const nowParts = zonedParts(new Date(), home.tz);
    const nowMinutes = Number(nowParts.hour) * 60 + Number(nowParts.minute);

    let candidates = [];
    for (let start = 0; start <= maxStart; start += 30) {
      candidates.push(start);
    }

    if (state.meetingDateISO === todayISO) {
      const future = candidates.filter((start) => start >= nowMinutes);
      if (future.length) {
        candidates = future;
      }
    }

    let best = null;
    for (const start of candidates) {
      const instant = localToUtc(state.meetingDateISO, start, home.tz);
      const result = scoreForCandidate(instant, cities);
      const distance =
        state.meetingDateISO === todayISO
          ? Math.abs(start - Math.max(nowMinutes, 600))
          : Math.abs(start - 600);
      if (
        !best ||
        result.score > best.result.score ||
        (result.score === best.result.score && distance < best.distance)
      ) {
        best = { start, result, distance };
      }
    }

    if (!best) {
      showToast("No workable slot on this day. Try another date.", "error");
      return;
    }

    state.startMin = best.start;
    render(false);
    const startText = formatMinutes(best.start);
    const endText = formatEndMinutes(best.start + state.durationMin);
    const message = `Best overlap: ${startText}–${endText} in ${home.name} — ${best.result.working} working, ${best.result.awake} awake.`;
    announce(message);
    showToast(message);
  }

  /* City picker */

  function openCityDialog() {
    if (state.cityIds.length >= MAX_CITIES) {
      showToast("The table holds six places. Remove one before adding another.");
      return;
    }
    lastFocusedElement = document.activeElement;
    dom.cityOptions.textContent = "";
    const available = CITIES.filter((city) => !state.cityIds.includes(city.id)).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    dom.cityDialogNote.textContent =
      state.cityIds.length >= MAX_CITIES - 1
        ? "One more place can join the table."
        : "Pick another city to add to the meeting table.";

    if (!available.length) {
      const empty = document.createElement("p");
      empty.className = "city-options-empty";
      empty.textContent = "Every city in the atlas is already at the table.";
      dom.cityOptions.appendChild(empty);
    } else {
      const now = new Date();
      available.forEach((city) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "city-option";
        button.dataset.cityId = city.id;

        const nameWrap = document.createElement("span");
        nameWrap.className = "city-option-name";
        const strong = document.createElement("strong");
        strong.textContent = city.name;
        const country = document.createElement("span");
        country.textContent = city.country;
        nameWrap.append(strong, country);

        const timeWrap = document.createElement("span");
        timeWrap.className = "city-option-time";
        timeWrap.textContent = formatTimeAt(now.getTime(), city.tz);
        const small = document.createElement("small");
        small.textContent = `${formatOffset(now.getTime(), city.tz)} · ${Intl.DateTimeFormat("en-GB", {
          timeZone: city.tz,
          month: "short",
          day: "2-digit"
        })
          .format(now)
          .replace(/,/g, "")}`;
        timeWrap.appendChild(small);

        button.append(nameWrap, timeWrap);
        dom.cityOptions.appendChild(button);
      });
    }

    if (typeof dom.cityDialog.showModal === "function") {
      dom.cityDialog.showModal();
    } else {
      dom.cityDialog.setAttribute("open", "");
    }
    window.setTimeout(() => {
      const first = dom.cityOptions.querySelector(".city-option");
      (first || dom.closeCityDialog).focus({ preventScroll: true });
    }, 20);
  }

  function closeCityDialog() {
    if (typeof dom.cityDialog.close === "function") {
      dom.cityDialog.close();
    } else {
      dom.cityDialog.removeAttribute("open");
    }
    if (lastFocusedElement instanceof HTMLElement) {
      lastFocusedElement.focus({ preventScroll: true });
    }
  }

  /* Clipboard */

  function meetingBrief() {
    const data = meetingData(meetingInstant());
    const lines = [
      "CONFLUENCE — MEETING BRIEF",
      formatDate(state.meetingDateISO),
      `${formatMinutes(state.startMin)}–${formatEndMinutes(state.startMin + state.durationMin)} in ${data.home.name}`,
      `${data.cities.length} places · ${data.awake} awake · ${data.working} in working hours`,
      ""
    ];
    data.cities.forEach((item) => {
      const shift =
        item.diff === 0 ? "" : item.diff > 0 ? ` (+${item.diff} day)` : ` (−${Math.abs(item.diff)} day)`;
      const tag = item.city.id === state.homeId ? " [home]" : "";
      lines.push(
        `${item.city.name}${tag} — ${item.localParts.hour}:${item.localParts.minute}${shift} · ${item.status === "working" ? "working hours" : item.status}`
      );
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

  async function copyBrief() {
    const text = meetingBrief();
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        showToast("Meeting brief copied to the clipboard.");
        return;
      } catch (error) {
        // Fall through to the old copy path.
      }
    }
    if (fallbackCopy(text)) {
      showToast("Meeting brief copied to the clipboard.");
    } else {
      showToast("Could not copy the brief in this browser.", "error");
    }
  }

  /* Preferences */

  function savePreferences() {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({
          homeId: state.homeId,
          cityIds: state.cityIds,
          durationMin: state.durationMin
        })
      );
    } catch (error) {
      // The table still works without storage.
    }
  }

  function loadPreferences() {
    let saved = null;
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        saved = JSON.parse(raw);
      }
    } catch (error) {
      saved = null;
    }

    const home = detectHomeCity();
    state.homeId = home.id;
    state.cityIds = freshCityIds(home);
    state.durationMin = 60;

    if (saved && typeof saved === "object") {
      const validIds = Array.isArray(saved.cityIds)
        ? saved.cityIds.filter((id, index, arr) => Boolean(cityById(id)) && arr.indexOf(id) === index)
        : [];
      if (validIds.length) {
        state.cityIds = validIds.slice(0, MAX_CITIES);
        state.homeId = validIds.includes(saved.homeId) ? saved.homeId : state.cityIds[0];
      }
      if (saved.durationMin === 30 || saved.durationMin === 60 || saved.durationMin === 90 || saved.durationMin === 120) {
        state.durationMin = saved.durationMin;
      }
    }

    if (!state.cityIds.includes(state.homeId)) {
      state.homeId = state.cityIds[0];
    }
  }

  /* Events */

  function setupEvents() {
    dom.earlierBtn.addEventListener("click", () => stepStart(-30));
    dom.laterBtn.addEventListener("click", () => stepStart(30));
    dom.prevDate.addEventListener("click", () => changeDate(-1));
    dom.nextDate.addEventListener("click", () => changeDate(1));
    dom.todayButton.addEventListener("click", returnToToday);
    dom.overlapButton.addEventListener("click", findOverlap);

    dom.durationChoices.forEach((button) => {
      button.addEventListener("click", () => changeDuration(Number(button.dataset.duration)));
    });

    dom.homeSelect.addEventListener("change", () => changeHome(dom.homeSelect.value));

    dom.addPlaceBtn.addEventListener("click", openCityDialog);
    dom.closeCityDialog.addEventListener("click", closeCityDialog);

    dom.cityDialog.addEventListener("click", (event) => {
      if (event.target === dom.cityDialog) {
        closeCityDialog();
      }
    });

    dom.cityDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeCityDialog();
    });

    dom.cityOptions.addEventListener("click", (event) => {
      const option = event.target.closest(".city-option");
      if (option) {
        addCity(option.dataset.cityId);
      }
    });

    dom.cityRows.addEventListener("click", (event) => {
      const remove = event.target.closest(".remove-city");
      if (remove) {
        const row = remove.closest(".city-row");
        if (row) {
          removeCity(row.dataset.city);
        }
        return;
      }
      const cell = event.target.closest(".hour-cell");
      if (cell) {
        const slot = Number(cell.dataset.slot);
        if (Number.isFinite(slot)) {
          setStart(slot * 30);
        }
      }
    });

    dom.copyButton.addEventListener("click", copyBrief);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        updateLiveClock();
      }
    });
  }

  function init() {
    loadPreferences();
    state.meetingDateISO = dateISOInZone(new Date(), homeCity().tz);
    const next = nextStartForNow(homeCity());
    state.meetingDateISO = next.dateISO;
    state.startMin = next.startMin;

    render(false);
    setupEvents();
    clockTimer = window.setInterval(updateLiveClock, 1000);

    window.addEventListener("pagehide", () => {
      window.clearInterval(clockTimer);
      savePreferences();
    });
  }

  init();
})();
