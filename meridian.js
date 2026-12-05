(() => {
  "use strict";

  const PREF_KEY = "timestudies.meridian.v1";
  const DAY_MS = 86400000;
  const RAD = Math.PI / 180;
  const J1970 = 2440588;
  const J2000 = 2451545;
  const ECLIPTIC = RAD * 23.4397;
  const SUN_EVENT_ALTITUDE = -0.833;
  const GOLDEN_ALTITUDE = 6;
  const CIVIL_ALTITUDE = -6;

  const CITIES = [
    { id: "shanghai", name: "Shanghai", country: "China", lat: 31.2304, lon: 121.4737, tz: "Asia/Shanghai" },
    { id: "tokyo", name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
    { id: "seoul", name: "Seoul", country: "South Korea", lat: 37.5665, lon: 126.978, tz: "Asia/Seoul" },
    { id: "singapore", name: "Singapore", country: "Singapore", lat: 1.3521, lon: 103.8198, tz: "Asia/Singapore" },
    { id: "sydney", name: "Sydney", country: "Australia", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" },
    { id: "auckland", name: "Auckland", country: "New Zealand", lat: -36.8509, lon: 174.7645, tz: "Pacific/Auckland" },
    { id: "mumbai", name: "Mumbai", country: "India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata" },
    { id: "bangkok", name: "Bangkok", country: "Thailand", lat: 13.7563, lon: 100.5018, tz: "Asia/Bangkok" },
    { id: "dubai", name: "Dubai", country: "UAE", lat: 25.2048, lon: 55.2708, tz: "Asia/Dubai" },
    { id: "nairobi", name: "Nairobi", country: "Kenya", lat: -1.2921, lon: 36.8219, tz: "Africa/Nairobi" },
    { id: "cape-town", name: "Cape Town", country: "South Africa", lat: -33.9249, lon: 18.4241, tz: "Africa/Johannesburg" },
    { id: "berlin", name: "Berlin", country: "Germany", lat: 52.52, lon: 13.405, tz: "Europe/Berlin" },
    { id: "london", name: "London", country: "United Kingdom", lat: 51.5072, lon: -0.1276, tz: "Europe/London" },
    { id: "reykjavik", name: "Reykjavík", country: "Iceland", lat: 64.1466, lon: -21.9426, tz: "Atlantic/Reykjavik" },
    { id: "new-york", name: "New York", country: "United States", lat: 40.7128, lon: -74.006, tz: "America/New_York" },
    { id: "chicago", name: "Chicago", country: "United States", lat: 41.8781, lon: -87.6298, tz: "America/Chicago" },
    { id: "san-francisco", name: "San Francisco", country: "United States", lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" },
    { id: "mexico-city", name: "Mexico City", country: "Mexico", lat: 19.4326, lon: -99.1332, tz: "America/Mexico_City" },
    { id: "sao-paulo", name: "São Paulo", country: "Brazil", lat: -23.5505, lon: -46.6333, tz: "America/Sao_Paulo" },
    { id: "santiago", name: "Santiago", country: "Chile", lat: -33.4489, lon: -70.6693, tz: "America/Santiago" }
  ];

  const dom = {
    html: document.documentElement,
    placeKicker: document.getElementById("placeKicker"),
    localTime: document.getElementById("localTime"),
    cityName: document.getElementById("cityName"),
    cityOffset: document.getElementById("cityOffset"),
    sunAltitude: document.getElementById("sunAltitude"),
    lightWord: document.getElementById("lightWord"),
    countdownLabel: document.getElementById("countdownLabel"),
    countdown: document.getElementById("countdown"),
    countdownNote: document.getElementById("countdownNote"),
    arcLine: document.getElementById("arcLine"),
    arcFill: document.getElementById("arcFill"),
    tickRail: document.getElementById("tickRail"),
    sunriseAnchor: document.getElementById("sunriseAnchor"),
    sunsetAnchor: document.getElementById("sunsetAnchor"),
    arcSunrise: document.getElementById("arcSunrise"),
    arcSunset: document.getElementById("arcSunset"),
    sunMarker: document.getElementById("sunMarker"),
    sunMarkerTime: document.getElementById("sunMarkerTime"),
    noonMarker: document.getElementById("noonMarker"),
    skyEmpty: document.getElementById("skyEmpty"),
    factSunrise: document.getElementById("factSunrise"),
    factNoon: document.getElementById("factNoon"),
    factGolden: document.getElementById("factGolden"),
    factSunset: document.getElementById("factSunset"),
    factDusk: document.getElementById("factDusk"),
    factDaylight: document.getElementById("factDaylight"),
    factNoonNote: document.getElementById("factNoonNote"),
    factGoldenNote: document.getElementById("factGoldenNote"),
    factDaylightNote: document.getElementById("factDaylightNote"),
    citySelect: document.getElementById("citySelect"),
    cityCoordinates: document.getElementById("cityCoordinates"),
    prevDay: document.getElementById("prevDay"),
    nextDay: document.getElementById("nextDay"),
    dateReadout: document.getElementById("dateReadout"),
    todayButton: document.getElementById("todayButton"),
    consoleTime: document.getElementById("consoleTime"),
    phaseNote: document.getElementById("phaseNote"),
    chimeButton: document.getElementById("chimeButton"),
    chimeNote: document.getElementById("chimeNote"),
    liveRegion: document.getElementById("liveRegion")
  };

  const state = {
    city: CITIES[0],
    dateISO: "",
    chimeEnabled: false
  };

  let selectedWasToday = true;
  let lastCityToday = "";
  let solarDayCache = new Map();
  let currentDay = null;
  let audioContext = null;
  let lastChimeKey = "";
  let chimePlan = null;
  let intervalId = 0;

  const zonePartCache = new Map();

  /* Formatting helpers */

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function getFormatter(timeZone, options) {
    const key = `${timeZone}|${JSON.stringify(options)}`;
    if (!zonePartCache.has(key)) {
      zonePartCache.set(
        key,
        new Intl.DateTimeFormat("en-GB", { timeZone, ...options })
      );
    }
    return zonePartCache.get(key);
  }

  function partsForDate(date, timeZone) {
    const parts = getFormatter(timeZone, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);

    const result = {};
    for (const part of parts) {
      if (part.type !== "literal") {
        result[part.type] = part.value;
      }
    }

    result.hour = result.hour === "24" ? "00" : result.hour;
    return result;
  }

  function dateISOInZone(date, timeZone) {
    const parts = partsForDate(date, timeZone);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function parseISO(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return { year, month, day };
  }

  function shiftISO(iso, days) {
    const { year, month, day } = parseISO(iso);
    return new Date(Date.UTC(year, month - 1, day + days))
      .toISOString()
      .slice(0, 10);
  }

  function localDateTimeToUtc(iso, hour, minute, timeZone) {
    const { year, month, day } = parseISO(iso);
    const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
    let offset = timezoneOffsetMs(guess, timeZone);
    let utc = guess - offset;
    offset = timezoneOffsetMs(utc, timeZone);
    utc = guess - offset;
    return utc;
  }

  function timezoneOffsetMs(utcMs, timeZone) {
    const parts = partsForDate(new Date(utcMs), timeZone);
    const asUTC = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    return asUTC - (Math.floor(utcMs / 1000) * 1000);
  }

  function formatOffset(date, timeZone) {
    const offsetMinutes = Math.round(timezoneOffsetMs(date.getTime(), timeZone) / 60000);
    const sign = offsetMinutes >= 0 ? "+" : "−";
    const absolute = Math.abs(offsetMinutes);
    return `UTC${sign}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)}`;
  }

  function formatCityTime(date, timeZone, withSeconds = true) {
    const options = withSeconds
      ? { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }
      : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
    return getFormatter(timeZone, options).format(date);
  }

  function formatEventTime(ms, timeZone) {
    if (!Number.isFinite(ms)) {
      return "—";
    }
    return formatCityTime(new Date(ms), timeZone, false);
  }

  function formatSelectedDate(iso) {
    const { year, month, day } = parseISO(iso);
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric"
    })
      .format(new Date(Date.UTC(year, month - 1, day, 12)))
      .replace(/,/g, "");
  }

  function formatCompactDate(iso) {
    const { year, month, day } = parseISO(iso);
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "2-digit",
      month: "short"
    })
      .format(new Date(Date.UTC(year, month - 1, day, 12)))
      .replace(/,/g, "");
  }

  function formatCoordinate(value, positive, negative) {
    return `${Math.abs(value).toFixed(4)}° ${value >= 0 ? positive : negative}`;
  }

  function formatDegrees(value) {
    if (!Number.isFinite(value)) {
      return "—";
    }
    const rounded = Math.abs(value) < 0.05 ? 0 : value;
    const arrow = rounded > 0 ? "+" : rounded < 0 ? "−" : "±";
    return `${arrow}${Math.abs(rounded).toFixed(1)}°`;
  }

  function formatCountdown(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }

  function formatDuration(ms) {
    const totalMinutes = Math.max(0, Math.round(ms / 60000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) {
      return `${minutes}m`;
    }
    return `${hours}h ${pad2(minutes)}m`;
  }

  function formatDaylight(day) {
    if (day.polar === "day") {
      return "24h 00m";
    }
    if (day.polar === "night") {
      return "00h 00m";
    }
    if (!Number.isFinite(day.daylightMs)) {
      return "—";
    }
    return formatDuration(day.daylightMs);
  }

  /* Solar position — SunCalc-style equations, sampled for the local day. */

  function toJulianDays(ms) {
    return ms / DAY_MS - 0.5 + J1970 - J2000;
  }

  function solarAltitudeDegrees(ms, latitude, longitude) {
    const d = toJulianDays(ms);
    const M = RAD * (357.5291 + 0.98560028 * d);
    const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const P = RAD * 102.9372;
    const L = M + C + P + Math.PI;
    const dec = Math.asin(Math.sin(ECLIPTIC) * Math.sin(L));
    const ra = Math.atan2(Math.sin(L) * Math.cos(ECLIPTIC), Math.cos(L));
    const lw = -longitude * RAD;
    const H = RAD * (280.16 + 360.9856235 * d) - lw - ra;
    const phi = latitude * RAD;
    const altitude = Math.asin(
      Math.sin(phi) * Math.sin(dec) +
        Math.cos(phi) * Math.cos(dec) * Math.cos(H)
    );
    return altitude / RAD;
  }

  function crossingTime(previousTime, previousAltitude, time, altitude, threshold) {
    const delta = altitude - previousAltitude;
    if (Math.abs(delta) < 0.000001) {
      return time;
    }
    const fraction = (threshold - previousAltitude) / delta;
    return previousTime + Math.max(0, Math.min(1, fraction)) * (time - previousTime);
  }

  function solarDayFor(iso, city) {
    const key = `${city.id}|${iso}`;
    if (solarDayCache.has(key)) {
      return solarDayCache.get(key);
    }

    const start = localDateTimeToUtc(iso, 0, 0, city.tz);
    const end = localDateTimeToUtc(shiftISO(iso, 1), 0, 0, city.tz);
    const step = 2 * 60000;
    const samples = [];

    for (let time = start; time < end; time += step) {
      samples.push({
        time,
        altitude: solarAltitudeDegrees(time, city.lat, city.lon)
      });
    }
    if (samples.length < 2) {
      samples.push({ time: end, altitude: solarAltitudeDegrees(end, city.lat, city.lon) });
    }

    let maxSample = samples[0];
    const events = {
      sunrise: null,
      sunset: null,
      solarNoon: null,
      golden: null,
      dusk: null
    };
    let hasSunUp = false;

    for (let index = 1; index < samples.length; index += 1) {
      const previous = samples[index - 1];
      const current = samples[index];

      if (current.altitude > maxSample.altitude) {
        maxSample = current;
      }

      if (
        previous.altitude < SUN_EVENT_ALTITUDE &&
        current.altitude >= SUN_EVENT_ALTITUDE &&
        events.sunrise === null
      ) {
        events.sunrise = crossingTime(
          previous.time,
          previous.altitude,
          current.time,
          current.altitude,
          SUN_EVENT_ALTITUDE
        );
      }

      if (
        previous.altitude >= SUN_EVENT_ALTITUDE &&
        current.altitude < SUN_EVENT_ALTITUDE
      ) {
        if (events.sunset === null) {
          events.sunset = crossingTime(
            previous.time,
            previous.altitude,
            current.time,
            current.altitude,
            SUN_EVENT_ALTITUDE
          );
        }
      }

      if (
        previous.altitude >= GOLDEN_ALTITUDE &&
        current.altitude < GOLDEN_ALTITUDE &&
        events.golden === null
      ) {
        events.golden = crossingTime(
          previous.time,
          previous.altitude,
          current.time,
          current.altitude,
          GOLDEN_ALTITUDE
        );
      }

      if (
        previous.altitude >= CIVIL_ALTITUDE &&
        current.altitude < CIVIL_ALTITUDE &&
        events.dusk === null
      ) {
        events.dusk = crossingTime(
          previous.time,
          previous.altitude,
          current.time,
          current.altitude,
          CIVIL_ALTITUDE
        );
      }

      if (current.altitude > 0) {
        hasSunUp = true;
      }
    }

    events.solarNoon = maxSample.time;

    let polar = null;
    if (events.sunrise === null && events.sunset === null) {
      polar = maxSample.altitude > SUN_EVENT_ALTITUDE ? "day" : "night";
    } else if (events.sunrise !== null && events.sunset === null) {
      polar = "day";
    } else if (events.sunrise === null && events.sunset !== null) {
      polar = "night";
    }

    if (!hasSunUp && maxSample.altitude <= 0) {
      polar = "night";
    }

    const daylightMs =
      events.sunrise !== null && events.sunset !== null
        ? Math.max(0, events.sunset - events.sunrise)
        : polar === "day"
          ? end - start
          : 0;

    const day = {
      key,
      start,
      end,
      events,
      maxAltitude: maxSample.altitude,
      polar,
      daylightMs,
      pathPoints: []
    };

    day.pathPoints = buildArcPoints(day, city);

    solarDayCache.set(key, day);
    if (solarDayCache.size > 90) {
      const oldestKey = solarDayCache.keys().next().value;
      solarDayCache.delete(oldestKey);
    }

    return day;
  }

  function arcX(minutes, day) {
    if (day.events.sunrise !== null && day.events.sunset !== null) {
      const ratio = (minutes - day.events.sunrise) / (day.events.sunset - day.events.sunrise);
      return 18 + Math.max(0, Math.min(1, ratio)) * 1164;
    }
    const ratio = (minutes - day.start) / (day.end - day.start);
    return 18 + Math.max(0, Math.min(1, ratio)) * 1164;
  }

  function arcY(altitude) {
    const normalized = Math.max(0, Math.min(90, altitude)) / 90;
    return 360 - normalized * 326;
  }

  function buildArcPoints(day, city) {
    const hasArc =
      day.polar === "day" ||
      (day.events.sunrise !== null && day.events.sunset !== null);
    if (!hasArc) {
      return [];
    }

    const from = day.events.sunrise ?? day.start;
    const to = day.events.sunset ?? day.end;
    const points = [];
    const count = 72;

    for (let index = 0; index <= count; index += 1) {
      const time = from + ((to - from) * index) / count;
      const altitude = solarAltitudeDegrees(time, city.lat, city.lon);
      points.push({
        time,
        x: arcX(time, day),
        y: arcY(altitude),
        altitude
      });
    }
    return points;
  }

  /* Drawing */

  function updateArc(day) {
    if (!day.pathPoints.length) {
      dom.arcLine.setAttribute("d", "");
      dom.arcFill.setAttribute("d", "");
      dom.noonMarker.hidden = true;
      dom.sunriseAnchor.hidden = true;
      dom.sunsetAnchor.hidden = true;
      dom.skyEmpty.hidden = false;
      dom.skyEmpty.textContent =
        day.polar === "night"
          ? "The sun does not rise here today."
          : "There is no direct sunlight to plot today.";
    } else {
      const line = day.pathPoints
        .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
        .join(" ");
      dom.arcLine.setAttribute("d", line);
      dom.arcFill.setAttribute("d", `${line} L1182 360 L18 360 Z`);
      dom.sunriseAnchor.hidden = false;
      dom.sunsetAnchor.hidden = false;
      dom.arcSunrise.textContent =
        day.events.sunrise !== null ? formatEventTime(day.events.sunrise, state.city.tz) : "—";
      dom.arcSunset.textContent =
        day.events.sunset !== null ? formatEventTime(day.events.sunset, state.city.tz) : "—";
      if (day.polar === "day") {
        dom.skyEmpty.hidden = false;
        dom.skyEmpty.textContent = "The sun stays above the horizon all day.";
      } else {
        dom.skyEmpty.hidden = true;
        dom.skyEmpty.textContent = "";
      }
      if (day.polar === "day" || day.events.solarNoon === null) {
        dom.noonMarker.hidden = true;
      } else {
        dom.noonMarker.hidden = false;
      }
    }

    dom.tickRail.textContent = "";
    const svgNS = "http://www.w3.org/2000/svg";
    for (let index = 0; index <= 24; index += 1) {
      const x = 18 + (1164 * index) / 24;
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", x.toFixed(1));
      line.setAttribute("x2", x.toFixed(1));
      line.setAttribute("y1", "360");
      line.setAttribute("y2", index % 6 === 0 ? "348" : "354");
      dom.tickRail.appendChild(line);
    }

    if (day.events.solarNoon !== null && dom.noonMarker.hidden === false) {
      const noonRatio =
        day.events.sunrise !== null && day.events.sunset !== null
          ? (day.events.solarNoon - day.events.sunrise) / (day.events.sunset - day.events.sunrise)
          : 0.5;
      dom.noonMarker.style.left = `${((18 + noonRatio * 1164) / 1200) * 100}%`;
    }
  }

  function updateSunMarker(day, now) {
    const todayISO = dateISOInZone(now, state.city.tz);
    const today = state.dateISO === todayISO;
    let markerTime = null;
    let isScout = false;

    if (
      today &&
      day.events.sunrise !== null &&
      day.events.sunset !== null &&
      now.getTime() >= day.events.sunrise &&
      now.getTime() < day.events.sunset
    ) {
      markerTime = now.getTime();
    } else if (!today && day.events.solarNoon !== null) {
      markerTime = day.events.solarNoon;
      isScout = true;
    } else if (day.polar === "day" && day.events.solarNoon !== null) {
      markerTime = day.events.solarNoon;
      isScout = true;
    }

    if (markerTime === null) {
      dom.sunMarker.classList.remove("is-visible", "is-scout");
      dom.sunMarker.style.left = "";
      dom.sunMarker.style.top = "";
      return;
    }

    const altitude = solarAltitudeDegrees(markerTime, state.city.lat, state.city.lon);
    const from = day.events.sunrise ?? day.start;
    const to = day.events.sunset ?? day.end;
    const ratio = (markerTime - from) / (to - from);
    const left = day.events.sunrise !== null && day.events.sunset !== null
      ? 18 + Math.max(0, Math.min(1, ratio)) * 1164
      : 18 + Math.max(0, Math.min(1, ratio)) * 1164;
    const top = arcY(altitude);

    dom.sunMarker.style.left = `${(left / 1200) * 100}%`;
    dom.sunMarker.style.top = `${(top / 420) * 100}%`;
    dom.sunMarkerTime.textContent = isScout
      ? "solar noon"
      : formatCityTime(new Date(markerTime), state.city.tz, false);
    dom.sunMarker.classList.add("is-visible");
    dom.sunMarker.classList.toggle("is-scout", isScout);
  }

  /* Live readings */

  function phaseForAltitude(altitude) {
    if (altitude > GOLDEN_ALTITUDE) {
      return { key: "day", word: "Daylight", note: "Sun above the horizon" };
    }
    if (altitude > 0) {
      return { key: "golden", word: "Golden light", note: "Sun low on the horizon" };
    }
    if (altitude > CIVIL_ALTITUDE) {
      return { key: "twilight", word: "Civil twilight", note: "Sun just below the horizon" };
    }
    return { key: "night", word: "Night", note: "Sun below the horizon" };
  }

  function currentSolarAltitude(now) {
    return solarAltitudeDegrees(now.getTime(), state.city.lat, state.city.lon);
  }

  function nextLightEvent(now, city) {
    const todayISO = dateISOInZone(now, city.tz);
    const today = solarDayFor(todayISO, city);
    const nowMs = now.getTime();
    let target = null;
    let kind = "sunset";
    let dayISO = todayISO;

    if (today.events.sunrise === null && today.events.sunset === null) {
      return null;
    }

    if (today.events.sunrise !== null && nowMs < today.events.sunrise) {
      target = today.events.sunrise;
      kind = "sunrise";
    } else if (today.events.sunset !== null && nowMs < today.events.sunset) {
      target = today.events.sunset;
      kind = "sunset";
    } else {
      const tomorrowISO = shiftISO(todayISO, 1);
      const tomorrow = solarDayFor(tomorrowISO, city);
      if (tomorrow.events.sunrise !== null) {
        target = tomorrow.events.sunrise;
        kind = "sunrise";
        dayISO = tomorrowISO;
      } else if (tomorrow.events.sunset !== null) {
        target = tomorrow.events.sunset;
        kind = "sunset";
        dayISO = tomorrowISO;
      }
    }

    if (target === null) {
      return null;
    }

    return {
      target,
      kind,
      dayISO,
      isTomorrow: dayISO !== todayISO,
      key: `${city.id}|${todayISO}|${kind}|${target}`
    };
  }

  function updateLive(now) {
    const altitude = currentSolarAltitude(now);
    const phase = phaseForAltitude(altitude);
    dom.html.dataset.phase = phase.key;
    dom.localTime.textContent = formatCityTime(now, state.city.tz, true);
    dom.consoleTime.textContent = formatCityTime(now, state.city.tz, true);
    dom.sunAltitude.textContent = formatDegrees(altitude);
    dom.lightWord.textContent = phase.word;
    dom.phaseNote.textContent = phase.note;
    dom.cityOffset.textContent = formatOffset(now, state.city.tz);

    const todayISO = dateISOInZone(now, state.city.tz);
    const today = solarDayFor(todayISO, state.city);
    const selectedToday = state.dateISO === todayISO;
    const plan = nextLightEvent(now, state.city);
    chimePlan = plan;

    if (!selectedToday) {
      dom.countdownLabel.textContent = "Daylight";
      dom.countdown.textContent = formatDaylight(currentDay);
      dom.countdownNote.textContent = `${formatSelectedDate(state.dateISO)} · ${state.city.name}. Return to today for the live countdown.`;
    } else if (currentDay.polar === "day") {
      dom.countdownLabel.textContent = "Daylight";
      dom.countdown.textContent = "24h 00m";
      dom.countdownNote.textContent = "The midnight sun is above the horizon for the whole day.";
    } else if (currentDay.polar === "night" && currentDay.events.sunrise === null) {
      dom.countdownLabel.textContent = "Daylight";
      dom.countdown.textContent = "00h 00m";
      dom.countdownNote.textContent = "Polar night: the sun stays below the horizon today.";
    } else if (plan === null) {
      dom.countdownLabel.textContent = "Daylight";
      dom.countdown.textContent = formatDaylight(currentDay);
      dom.countdownNote.textContent = "No sunrise or sunset is available for this day.";
    } else {
      const label = plan.kind === "sunrise" ? "First light in" : "Last light in";
      const noteTime = formatEventTime(plan.target, state.city.tz);
      const eventWord = plan.kind === "sunrise" ? "Sunrise" : "Sunset";
      const tomorrowWord = plan.isTomorrow ? " tomorrow" : " today";
      dom.countdownLabel.textContent = label;
      dom.countdown.textContent = formatCountdown(plan.target - now.getTime());
      dom.countdownNote.textContent = `${eventWord}${tomorrowWord} at ${noteTime} · ${state.city.name}`;
    }

    if (todayISO !== lastCityToday) {
      lastCityToday = todayISO;
      if (selectedWasToday) {
        state.dateISO = todayISO;
        selectedWasToday = true;
        renderDay(false);
      }
    }

    if (state.chimeEnabled) {
      dom.chimeNote.textContent = plan
        ? plan.kind === "sunrise"
          ? `On · sunrise ${plan.isTomorrow ? "tomorrow" : "today"}`
          : `On · sunset ${plan.isTomorrow ? "tomorrow" : "today"}`
        : "On · no event";
    } else {
      dom.chimeNote.textContent = "Off";
    }

    checkChime(now, plan);
    updateSunMarker(currentDay, now);
  }

  function renderDay(announceChange) {
    const day = solarDayFor(state.dateISO, state.city);
    currentDay = day;

    updateArc(day);

    dom.factSunrise.textContent =
      day.events.sunrise !== null ? formatEventTime(day.events.sunrise, state.city.tz) : "—";
    dom.factSunset.textContent =
      day.events.sunset !== null ? formatEventTime(day.events.sunset, state.city.tz) : "—";
    dom.factNoon.textContent = formatEventTime(day.events.solarNoon, state.city.tz);
    dom.factGolden.textContent =
      day.events.golden !== null ? formatEventTime(day.events.golden, state.city.tz) : "—";
    dom.factDusk.textContent =
      day.events.dusk !== null ? formatEventTime(day.events.dusk, state.city.tz) : "—";
    dom.factDaylight.textContent = formatDaylight(day);

    dom.factNoonNote.textContent = Number.isFinite(day.maxAltitude)
      ? `${Math.max(0, day.maxAltitude).toFixed(1)}° above horizon`
      : "The high point";
    dom.factGoldenNote.textContent =
      day.events.golden !== null ? "Soft light begins" : "No low sun today";
    dom.factDaylightNote.textContent = `${state.city.name} · ${formatSelectedDate(state.dateISO)}`;

    const todayISO = dateISOInZone(new Date(), state.city.tz);
    const selectedToday = state.dateISO === todayISO;
    const compactDate = window.matchMedia("(max-width: 620px)").matches;
    dom.dateReadout.textContent = compactDate
      ? selectedToday
        ? `Today · ${formatCompactDate(state.dateISO)}`
        : formatCompactDate(state.dateISO)
      : selectedToday
        ? `Today · ${formatSelectedDate(state.dateISO)}`
        : formatSelectedDate(state.dateISO);
    dom.dateReadout.dateTime = state.dateISO;
    dom.dateReadout.title = formatSelectedDate(state.dateISO);
    dom.dateReadout.classList.toggle("is-today", selectedToday);
    dom.todayButton.disabled = selectedToday;

    dom.placeKicker.textContent = `${state.city.name} · ${formatCoordinate(state.city.lat, "N", "S")}`;
    dom.cityCoordinates.textContent = `${formatCoordinate(state.city.lat, "N", "S")} / ${formatCoordinate(state.city.lon, "E", "W")}`;
    dom.cityName.textContent = state.city.name;

    if (announceChange) {
      announce(
        `${state.city.name}, ${formatSelectedDate(state.dateISO)}. Sunrise ${dom.factSunrise.textContent}, sunset ${dom.factSunset.textContent}.`
      );
    }
  }

  function tick() {
    const now = new Date();
    if (!state.dateISO) {
      return;
    }
    updateLive(now);
  }

  function announce(message) {
    dom.liveRegion.textContent = "";
    window.setTimeout(() => {
      dom.liveRegion.textContent = message;
    }, 40);
  }

  /* Chime */

  function ensureAudioContext() {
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

  function playChime(preview = false) {
    const context = ensureAudioContext();
    if (!context) {
      return;
    }
    const start = context.currentTime + 0.02;
    const notes = preview ? [392, 523.25] : [392, 523.25, 659.25];

    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const noteStart = start + index * (preview ? 0.2 : 0.42);
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index * 2;
      gain.gain.setValueAtTime(0.0001, noteStart);
      gain.gain.exponentialRampToValueAtTime(preview ? 0.035 : 0.06, noteStart + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 1.15);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(noteStart);
      oscillator.stop(noteStart + 1.2);
    });
  }

  function checkChime(now, plan) {
    if (!state.chimeEnabled || !plan || !audioContext) {
      return;
    }
    if (document.visibilityState !== "visible") {
      return;
    }
    const difference = now.getTime() - plan.target;
    if (difference >= 0 && difference < 2200 && lastChimeKey !== plan.key) {
      lastChimeKey = plan.key;
      playChime(false);
      announce(`The ${plan.kind} is happening now in ${state.city.name}.`);
    }
  }

  function setChime(enabled, preview) {
    state.chimeEnabled = enabled;
    dom.chimeButton.setAttribute("aria-pressed", String(enabled));
    if (enabled) {
      ensureAudioContext();
      if (preview) {
        playChime(true);
      }
    }
    savePreferences();
    updateLive(new Date());
    announce(`Light chime ${enabled ? "on" : "off"}.`);
  }

  /* Preferences and setup */

  function savePreferences() {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({ cityId: state.city.id, chimeEnabled: state.chimeEnabled })
      );
    } catch (error) {
      // The almanac still works when storage is unavailable.
    }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.cityId === "string") {
        const storedCity = CITIES.find((city) => city.id === parsed.cityId);
        if (storedCity) {
          state.city = storedCity;
        }
      }
      if (parsed && typeof parsed.chimeEnabled === "boolean") {
        state.chimeEnabled = parsed.chimeEnabled;
      }
    } catch (error) {
      // Ignore unreadable preferences.
    }
  }

  function cityForTimeZone(timeZone) {
    const exact = CITIES.find((city) => city.tz === timeZone);
    if (exact) {
      return exact;
    }
    return CITIES.find((city) => city.id === "london");
  }

  function populateCities() {
    const fragment = document.createDocumentFragment();
    CITIES.forEach((city) => {
      const option = document.createElement("option");
      option.value = city.id;
      option.textContent = `${city.name}, ${city.country}`;
      fragment.appendChild(option);
    });
    dom.citySelect.appendChild(fragment);
    dom.citySelect.value = state.city.id;
  }

  function changeCity(city) {
    state.city = city;
    state.dateISO = dateISOInZone(new Date(), city.tz);
    selectedWasToday = true;
    lastCityToday = state.dateISO;
    dom.citySelect.value = city.id;
    savePreferences();
    renderDay(false);
    updateLive(new Date());
    announce(`Now reading ${city.name}. Sunrise ${dom.factSunrise.textContent}, sunset ${dom.factSunset.textContent}.`);
  }

  function changeDay(offset) {
    state.dateISO = shiftISO(state.dateISO, offset);
    const todayISO = dateISOInZone(new Date(), state.city.tz);
    selectedWasToday = state.dateISO === todayISO;
    renderDay(false);
    updateLive(new Date());
    announce(`Reading ${formatSelectedDate(state.dateISO)} in ${state.city.name}.`);
  }

  function returnToToday() {
    state.dateISO = dateISOInZone(new Date(), state.city.tz);
    selectedWasToday = true;
    renderDay(false);
    updateLive(new Date());
    announce(`Back to today, ${formatSelectedDate(state.dateISO)} in ${state.city.name}.`);
  }

  function setupEvents() {
    let resizeFrame = 0;

    dom.citySelect.addEventListener("change", () => {
      const city = CITIES.find((item) => item.id === dom.citySelect.value);
      if (city) {
        changeCity(city);
      }
    });

    dom.prevDay.addEventListener("click", () => changeDay(-1));
    dom.nextDay.addEventListener("click", () => changeDay(1));
    dom.todayButton.addEventListener("click", returnToToday);

    dom.chimeButton.addEventListener("click", () => {
      setChime(!state.chimeEnabled, true);
    });

    window.addEventListener("resize", () => {
      if (resizeFrame) {
        return;
      }
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        const todayISO = dateISOInZone(new Date(), state.city.tz);
        const selectedToday = state.dateISO === todayISO;
        const compactDate = window.matchMedia("(max-width: 620px)").matches;
        dom.dateReadout.textContent = compactDate
          ? selectedToday
            ? `Today · ${formatCompactDate(state.dateISO)}`
            : formatCompactDate(state.dateISO)
          : selectedToday
            ? `Today · ${formatSelectedDate(state.dateISO)}`
            : formatSelectedDate(state.dateISO);
      });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        updateLive(new Date());
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.isComposing) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest("select, input, textarea")) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        changeDay(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        changeDay(1);
      }
    });
  }

  function init() {
    loadPreferences();
    if (!CITIES.some((city) => city.id === state.city.id)) {
      state.city = cityForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
    populateCities();

    state.dateISO = dateISOInZone(new Date(), state.city.tz);
    selectedWasToday = true;
    lastCityToday = state.dateISO;

    dom.chimeButton.setAttribute("aria-pressed", String(state.chimeEnabled));
    renderDay(false);
    updateLive(new Date());
    setupEvents();

    intervalId = window.setInterval(tick, 1000);
    window.addEventListener("pagehide", () => {
      window.clearInterval(intervalId);
      savePreferences();
    });
  }

  init();
})();
