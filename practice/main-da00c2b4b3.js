// ../instruments/guitar.json
var guitar_default = {
  name: "Guitar",
  strings: [
    { name: "low E", hz: 82.4069 },
    { name: "A", hz: 110 },
    { name: "D", hz: 146.8324 },
    { name: "G", hz: 195.9977 },
    { name: "B", hz: 246.9417 },
    { name: "high E", hz: 329.6276 }
  ],
  voice: { kind: "string", decay: 4, bright: 0.7, highFade: 0.8, pick: 0.15, level: 0.5, body: [{ hz: 100, db: 5 }, { hz: 200, db: 3 }] },
  heads: [
    { name: "Guitar (3+3)", formerly: ["Acoustic Guitar (3+3)"], body: "acoustic", shape: "open", left: [0, 1, 2], right: [5, 4, 3] },
    { name: "Guitar (6-in-line)", formerly: ["Electric Guitar (6-in-line)"], body: "electric", shape: "inline", left: [0, 1, 2, 3, 4, 5], right: [] }
  ]
};

// ../instruments/ukulele.json
var ukulele_default = {
  name: "Ukulele",
  strings: [
    { name: "G", hz: 391.9954 },
    { name: "C", hz: 261.6256 },
    { name: "E", hz: 329.6276 },
    { name: "A", hz: 440 }
  ],
  tunings: [
    { name: "High G", strings: [
      { name: "G", hz: 391.9954 },
      { name: "C", hz: 261.6256 },
      { name: "E", hz: 329.6276 },
      { name: "A", hz: 440 }
    ] },
    { name: "Low G", strings: [
      { name: "low G", hz: 195.9977 },
      { name: "C", hz: 261.6256 },
      { name: "E", hz: 329.6276 },
      { name: "A", hz: 440 }
    ] }
  ],
  voice: { kind: "string", decay: 1.5, bright: 0.25, highFade: 1, pick: 0.3, level: 0.5, body: [{ hz: 230, db: 5 }, { hz: 460, db: 3 }] },
  heads: [
    { name: "Ukulele (2+2)", body: "ukulele", shape: "crown", left: [0, 1], right: [3, 2] },
    { name: "Ukulele (4-in-line)", body: "ukulele", shape: "inline", left: [0, 1, 2, 3], right: [] }
  ]
};

// src/history/best.ts
var beats = (a, b) => a.speed > 0 != b.speed > 0 ? a.speed > 0 : a.speed !== b.speed ? a.speed > b.speed : a.score > b.score;
function best(plays, scorer) {
  let found = null;
  for (let { done, score, speed: speed2, scorer: by } of plays) {
    if (by !== scorer || !done || score === null || score < 85) continue;
    let it = { score, speed: speed2 };
    (!found || beats(it, found)) && (found = it);
  }
  return found;
}

// src/history/days.ts
var DAY = 864e5, FOLD_AFTER_DAYS = 180;
function localDay(ms) {
  let d = new Date(ms), two = (n5) => String(n5).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
var dayOf = (p) => p.day ?? localDay(p.at), heardSeconds = (p) => p.right + p.wrong + p.unclear > 0 ? p.seconds : 0, asPlay = (d) => d.best ? [{ done: !0, scorer: d.scorer, ...d.best }] : [];
function bestOf(plays, days, song, scorer) {
  return best([...plays.filter((p) => p.song === song), ...days.filter((d) => d.song === song).flatMap(asPlay)], scorer);
}
var key = (d) => `${d.day}|${d.song}|${d.version}|${d.scorer}`, order = (a, b) => a.day.localeCompare(b.day) || a.song.localeCompare(b.song) || a.version.localeCompare(b.version) || a.scorer - b.scorer;
function daysOf(plays) {
  return merged([], plays.map((p) => {
    let finished = p.done && p.score !== null, score = p.score ?? 0;
    return {
      day: dayOf(p),
      song: p.song,
      version: p.version,
      scorer: p.scorer,
      plays: 1,
      finished: finished ? 1 : 0,
      seconds: p.seconds,
      played: heardSeconds(p),
      waits: finished && p.speed <= 0 ? [score, 1] : [0, 0],
      timed: finished && p.speed > 0 ? [score, 1] : [0, 0],
      best: best([p], p.scorer)
    };
  }));
}
function merged(plays, days) {
  let lines = /* @__PURE__ */ new Map();
  for (let d of [...days, ...plays.length ? daysOf(plays) : []]) {
    let was = lines.get(key(d));
    lines.set(key(d), was ? {
      ...was,
      plays: was.plays + d.plays,
      finished: was.finished + d.finished,
      seconds: was.seconds + d.seconds,
      played: was.played + d.played,
      waits: [was.waits[0] + d.waits[0], was.waits[1] + d.waits[1]],
      timed: [was.timed[0] + d.timed[0], was.timed[1] + d.timed[1]],
      best: best([...asPlay(was), ...asPlay(d)], was.scorer)
    } : { ...d, waits: [...d.waits], timed: [...d.timed] });
  }
  return [...lines.values()].sort(order);
}
function fold(plays, days, now3, after = FOLD_AFTER_DAYS) {
  return foldBefore(plays, days, localDay(now3 - after * DAY));
}
function foldBefore(plays, days, day) {
  let old = plays.filter((p) => dayOf(p) < day);
  return old.length ? { plays: plays.filter((p) => dayOf(p) >= day), days: merged(old, days) } : { plays, days };
}

// src/history/streak.ts
var GOALS = [5, 10, 15, 20, 30, 45, 60], DEFAULT_GOAL = 20;
function playedByDay(plays, days) {
  let played = /* @__PURE__ */ new Map(), add2 = (day, seconds2) => played.set(day, (played.get(day) ?? 0) + seconds2);
  for (let d of days) add2(d.day, d.played);
  for (let p of plays) add2(dayOf(p), heardSeconds(p));
  return played;
}
var dayBefore = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
function streakOf(played, today, goal) {
  let seconds2 = (day) => Math.round((played.get(day) ?? 0) * 10) / 10, met = (day) => seconds2(day) >= goal * 60, reached = met(today), days = reached ? 1 : 0;
  for (let day = dayBefore(today); met(day); day = dayBefore(day)) days++;
  return { days, minutes: Math.floor(seconds2(today) / 60), goal, reached };
}

// src/history/keep.ts
var VERSION = 1, ROOM = 512 * 1024, int = (n5) => Number.isInteger(n5) && n5 >= 0, num = (n5) => typeof n5 == "number" && Number.isFinite(n5), str = (s) => typeof s == "string", tenth = (n5) => Math.round(n5 * 10) / 10, scoreOk = (s) => s === null || num(s) && s >= 0 && s <= 100, isDay = (s) => str(s) && /^\d{4}-\d\d-\d\d$/.test(s);
function valid(p) {
  return str(p.id) && num(p.at) && (p.day === void 0 || isDay(p.day)) && str(p.song) && str(p.version) && num(p.tempo) && p.tempo > 0 && int(p.notes) && num(p.speed) && p.speed >= 0 && typeof p.chosen == "boolean" && typeof p.done == "boolean" && scoreOk(p.score) && p.done === (p.score !== null) && int(p.scorer) && num(p.seconds) && p.seconds >= 0 && [p.right, p.missed, p.unclear, p.wrong, p.skipped].every(int);
}
var playRow = (p) => [p.day === void 0 ? p.id : `${p.id}@${p.day}`, p.at, p.song, p.version, p.tempo, p.notes, p.speed, +p.chosen, +p.done, p.score, p.scorer, tenth(p.seconds), p.right, p.missed, p.unclear, p.wrong, p.skipped];
function readPlay(row2) {
  if (!Array.isArray(row2) || row2.length !== 17) return null;
  let [cell, at, song, version, tempo, notes, speed2, chosen, done, score, scorer, seconds2, right, missed, unclear, wrong, skipped] = row2;
  if (![chosen, done].every((b) => b === 0 || b === 1)) return null;
  let [, id, day] = str(cell) ? /^([^]*?)(?:@(\d{4}-\d\d-\d\d))?$/.exec(cell) : [cell, cell, void 0], p = { id, at, ...day !== void 0 && { day }, song, version, tempo, notes, speed: speed2, chosen: chosen === 1, done: done === 1, score, scorer, seconds: seconds2, right, missed, unclear, wrong, skipped };
  return valid(p) ? p : null;
}
var dayRow = (d) => [d.day, d.song, d.version, d.scorer, d.plays, d.finished, tenth(d.seconds), ...d.waits, ...d.timed, d.best?.score ?? null, d.best?.speed ?? null], unheardRows = (days) => days.flatMap((d) => tenth(d.seconds) > tenth(d.played) ? [[d.day, d.song, d.version, d.scorer, tenth(d.seconds - d.played)]] : []), text = (k) => {
  let unheard = unheardRows(k.days);
  return JSON.stringify({ v: VERSION, plays: k.plays.map(playRow), days: k.days.map(dayRow), ...unheard.length && { unheard } });
};
function readDay(row2) {
  if (!Array.isArray(row2) || row2.length !== 13) return null;
  let [day, song, version, scorer, plays, finished, seconds2, ws, wc, ts, tc, score, speed2] = row2;
  return isDay(day) && str(song) && str(version) && [scorer, plays, finished, wc, tc].every(int) && [seconds2, ws, ts].every(num) && (score === null ? speed2 === null : scoreOk(score) && num(speed2)) ? { day, song, version, scorer, plays, finished, seconds: seconds2, played: seconds2, waits: [ws, wc], timed: [ts, tc], best: score === null || speed2 === null ? null : { score, speed: speed2 } } : null;
}
function heardOnly(days, unheard) {
  if (!Array.isArray(unheard)) return days;
  let off = new Map(unheard.filter((u) => Array.isArray(u) && u.length === 5 && num(u[4]) && u[4] > 0).map((u) => [u.slice(0, 4).join("|"), u[4]]));
  return days.map((d) => ({ ...d, played: tenth(Math.max(0, d.seconds - (off.get([d.day, d.song, d.version, d.scorer].join("|")) ?? 0))) }));
}
var Records = class {
  /** False if what's stored can't be read, so it's left alone. */
  readable = !0;
  store;
  clocks;
  scorer;
  kept;
  /** Each play in this visit gets its id and start time once, so being told again replaces it. */
  stamps = /* @__PURE__ */ new Map();
  /** The last change couldn't be stored: what is known here is more than what is kept. */
  unsaved = !1;
  bests = /* @__PURE__ */ new Map();
  /** Seconds played on each day, worked out once for the records as they are. */
  played = null;
  constructor(store, clocks, { scorer }) {
    this.store = store, this.clocks = clocks, this.scorer = scorer;
    let stored = this.load();
    this.kept = stored === "unreadable" || stored === "refused" ? { plays: [], days: [] } : stored, stored === "unreadable" && (this.readable = !1);
  }
  all() {
    return { plays: [...this.kept.plays], days: [...this.kept.days] };
  }
  best(song) {
    return this.bests.has(song) || this.bests.set(song, bestOf(this.kept.plays, this.kept.days, song, this.scorer)), this.bests.get(song);
  }
  /** Reads what is stored again, as another tab may have added to it since. Left as it is if it can't be read now,
   * or if something of this visit's couldn't be stored. */
  reread() {
    let stored = this.load();
    stored !== "unreadable" && stored !== "refused" && !this.unsaved && this.use(stored);
  }
  /** The practice streak today, by the device's clock, with `goal` minutes a day. */
  streak(goal) {
    return this.played ??= playedByDay(this.kept.plays, this.kept.days), streakOf(this.played, localDay(this.clocks.wall()), goal);
  }
  /** Keeps a play, replacing what was kept of it before. False if it wasn't stored. */
  round(news) {
    let stamp = this.stamps.get(news.play);
    if (!stamp) {
      let at = Math.round(this.clocks.wall() - (this.clocks.game() - news.began) * 1e3);
      stamp = { id: `${at}-${news.play}`, at, day: localDay(at) };
    }
    let { song, version, tempo, notes, speed: speed2, chosen, done, score, scorer, seconds: seconds2, right, missed, unclear, wrong, skipped } = news, play = { ...stamp, song, version, tempo, notes, speed: speed2, chosen, done, score, scorer, seconds: seconds2, right, missed, unclear, wrong, skipped };
    return valid(play) ? (this.stamps.set(news.play, stamp), this.change((k) => ({ plays: [...k.plays.filter((p) => p.id !== play.id), play], days: k.days }))) : !1;
  }
  /** Folds plays older than six months into days. Run at start-up. True if anything was folded and stored. */
  tidy() {
    let now3 = this.clocks.wall();
    return this.change((k) => {
      let f = fold(k.plays, k.days, now3);
      return f.plays === k.plays ? null : f;
    });
  }
  /** Keeps these plays only if there are no records at all. For the preview. */
  seed(plays) {
    return this.change((k) => k.plays.length || k.days.length ? null : { plays: plays.filter(valid), days: [] });
  }
  /** `make` gives the new records, or null for no change. True if a change was stored. */
  change(make3) {
    let stored = this.load();
    if (stored === "unreadable" || stored === "refused") {
      stored === "unreadable" && (this.readable = !1);
      let next3 = make3(this.kept);
      return next3 && (this.use(next3), this.unsaved = !0), !1;
    }
    this.readable = !0;
    let made = make3(stored);
    if (!made)
      return this.use(stored), !1;
    let next2 = this.fit(made);
    this.use(next2);
    try {
      return this.store.write(text(next2)), this.unsaved = !1, !0;
    } catch {
      return this.unsaved = !0, !1;
    }
  }
  /** Folds the oldest whole days, oldest first, until the records fit in ROOM. Never today. */
  fit(kept2) {
    let size2 = text(kept2).length;
    if (size2 <= ROOM) return kept2;
    let today = localDay(this.clocks.wall()), byDay = /* @__PURE__ */ new Map();
    for (let p of kept2.plays) {
      let day = dayOf(p);
      day < today && byDay.set(day, byDay.get(day) ?? []).get(day).push(p);
    }
    let cost = (rows) => rows.reduce((n5, r) => n5 + JSON.stringify(r).length + 1, 0), upTo = null;
    for (let [day, plays] of [...byDay].sort(([a], [b]) => a.localeCompare(b)))
      if (size2 += cost(daysOf(plays).map(dayRow)) + cost(unheardRows(daysOf(plays))) - cost(plays.map(playRow)), upTo = day, size2 <= ROOM) break;
    return upTo === null ? kept2 : foldBefore(kept2.plays, kept2.days, `${upTo}~`);
  }
  use(kept2) {
    this.kept = kept2, this.bests.clear(), this.played = null;
  }
  load() {
    let text2;
    try {
      text2 = this.store.read();
    } catch {
      return "refused";
    }
    if (text2 === null) return { plays: [], days: [] };
    try {
      let data = JSON.parse(text2);
      if (!data || typeof data != "object") return "unreadable";
      let { v, plays, days, unheard } = data;
      return v !== VERSION || !Array.isArray(plays) || !Array.isArray(days) ? "unreadable" : { plays: plays.map(readPlay).filter((p) => p !== null), days: heardOnly(days.map(readDay).filter((d) => d !== null), unheard) };
    } catch {
      return "unreadable";
    }
  }
};

// src/practice/song-facts.ts
function songFacts(song) {
  let starts = /* @__PURE__ */ new Map();
  for (let n5 of song.notes) starts.set(n5.start, (starts.get(n5.start) ?? /* @__PURE__ */ new Set()).add(`${n5.string}-${n5.fret}`));
  let chords = new Set([...starts.values()].filter((g) => g.size > 1).map((g) => [...g].sort().join("+"))), frets = song.notes.length ? song.notes.map((n5) => n5.fret) : [0];
  return { chords: chords.size, frets: { low: Math.min(...frets), high: Math.max(...frets) } };
}

// src/practice/song-identity.ts
function songKey(song) {
  let title = song.title.normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\s+/gu, " ").trim().toLowerCase();
  return `${song.instrument.toLowerCase()}:${title}`;
}
var tidy = (n5) => Math.round(n5 * 1e3) / 1e3;
function versionOf(song) {
  let notes = [...song.notes].sort((a, b) => a.start - b.start || b.string - a.string).map((n5) => [tidy(n5.start), tidy(n5.length), n5.string, n5.fret]), form = JSON.stringify([tidy(song.tempo), tidy(song.beatsPerBar), tidy(song.pickup), notes]), hash = 2166136261;
  for (let i = 0; i < form.length; i++) hash = Math.imul(hash ^ form.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

// src/practice/song-links.ts
var pitchOf = (hz5) => Math.round((69 + 12 * Math.log2(hz5 / 440)) * 100) / 100, tidy2 = (n5) => Math.round(n5 * 1e3) / 1e3;
function decode(text2) {
  try {
    return decodeURIComponent(text2);
  } catch {
    return text2;
  }
}
function readSong(text2, instruments3, longest = 2e4) {
  let problems = [], settings2 = /* @__PURE__ */ new Map();
  for (let part2 of text2.replace(/^#/, "").slice(0, longest).split("&")) {
    let at = part2.indexOf("="), name3 = part2.slice(0, at), value = part2.slice(at + 1);
    at > 0 && settings2.set(name3, decode(name3 === "title" ? value.replace(/\+/g, " ") : value));
  }
  if (settings2.get("v") !== "1") return { problems: [{ kind: "version" }] };
  let number = (name3, usual, low, high) => {
    let found = settings2.get(name3);
    if (found === void 0) return usual;
    let n5 = Number(found);
    return found !== "" && n5 >= low && n5 <= high ? n5 : (problems.push({ kind: "setting", name: name3, found }), usual);
  }, name2 = settings2.get("for") ?? "guitar", instrument = instruments3.find((i) => i.name.toLowerCase() === name2.toLowerCase());
  if (!instrument) return { problems: [{ kind: "instrument", found: name2 }] };
  let tempo = number("tempo", 80, 20, 300), beatsPerBar = number("beats", 4, 1, 16), pickup = number("pickup", 0, 0, beatsPerBar), count3 = instrument.strings.length, notes = [], bar2 = pickup ? 0 : 1, barStart = 0, bars = (settings2.get("notes") ?? "").trim().replace(/\s*([,/:])\s*/g, "$1").replace(/ +/g, "+").split("/");
  bars.at(-1) === "" && bars.pop();
  for (let line3 of bars) {
    let full = bar2 === 0 ? pickup : beatsPerBar, at = 0, readable2 = !0;
    for (let group of line3.split(",")) {
      let parts = group.split("+").map((p) => /^(?:(\d+)-(\d+)|r)(?::(\d*\.?\d+))?$/.exec(p)), lengths = parts.map((p) => p?.[3] === void 0 ? NaN : Number(p[3]));
      for (let i = lengths.length - 2; i >= 0; i--) Number.isNaN(lengths[i]) && (lengths[i] = lengths[i + 1]);
      if (parts.some((p) => !p) || lengths.some((l) => !(l > 0))) {
        problems.push({ kind: "unreadable", bar: bar2, found: group }), readable2 = !1;
        continue;
      }
      let used = /* @__PURE__ */ new Set();
      parts.forEach((p, i) => {
        if (p[1] === void 0) return;
        let string = Number(p[1]), fret = Number(p[2]), found = `${string}-${fret}`;
        string < 1 || string > count3 ? problems.push({ kind: "noSuchString", bar: bar2, found }) : fret > 24 ? problems.push({ kind: "noSuchFret", bar: bar2, found }) : used.has(string) ? problems.push({ kind: "stringTwice", bar: bar2, found }) : notes.push({ start: tidy2(barStart + at), length: tidy2(lengths[i]), string, fret, pitch: pitchOf(instrument.strings[count3 - string].hz) + fret }), used.add(string);
      }), at += Math.min(...lengths);
    }
    readable2 && Math.abs(at - full) > 0.05 && problems.push({ kind: "barLength", bar: bar2, expected: full, found: tidy2(at) }), barStart += full, bar2++;
  }
  return !notes.length && !problems.length && problems.push({ kind: "noNotes" }), notes.length > 999 && problems.push({ kind: "tooLong", most: 999 }), problems.length ? { problems } : (notes.sort((a, b) => a.start - b.start || b.string - a.string), { song: { title: [...(settings2.get("title") ?? "").replace(/\p{Surrogate}/gu, "").trim()].slice(0, 80).join("") || "Untitled", instrument: instrument.name, strings: count3, tempo, beatsPerBar, pickup, notes, length: barStart } });
}
function readLink(text2, instruments3) {
  return readSong(text2.trim().replace(/^[^#]*#/, ""), instruments3);
}
function splitLinks(text2) {
  let links2 = [], joining = !1, title = null, endsInTitle = () => /(?:^|[#&])title=[^&]*$/.test(links2.at(-1));
  for (let word3 of text2.split(/\s+/).flatMap((w) => w.split(/;(?=(?:[^\s;]*#)?v=)/))) {
    let bare = unwrap(word3);
    startsLink(bare) ? (links2.push(bare), joining = !0, title = endsInTitle() ? [] : null) : joining && isNotes(bare) ? links2[links2.length - 1] += ` ${bare}` : title && /&\w+=/.test(bare) ? (links2[links2.length - 1] += ` ${[...title, bare].join(" ")}`, joining = !0, title = endsInTitle() ? [] : null) : (joining = !1, title && (title.push(word3), title.join(" ").length > 80 && (title = null)));
  }
  return links2;
}
var startsLink = (word3) => /(?:^|&)v=/.test(word3.slice(word3.indexOf("#") + 1)), isNotes = (word3) => /^[\d:.,/+r-]+$/.test(word3) && /\d-\d|(?:^|[,+/])r(?:[:,+/]|$)/.test(word3);
function unwrap(word3) {
  let markdown = word3.lastIndexOf("]("), whole2 = markdown < 0 ? word3 : word3.slice(markdown + 2), lead = /^[<>()[\]"']*/.exec(whole2)[0], quotes = lead.includes("'") ? `<>"'` : '<>"', w = whole2.slice(lead.length).replace(/([>)\]"'])[,.;:!?]+$/, "$1").replace(new RegExp(`[${quotes}]+$`), ""), count3 = (c) => w.split(c).length - 1, round2 = count3(")") - count3("("), square = count3("]") - count3("[");
  for (; ; ) {
    if (w.endsWith(")") && round2 > 0) round2--;
    else if (w.endsWith("]") && square > 0) square--;
    else if (!new RegExp(`[${quotes}]$`).test(w) && !(/[,.;:!?]$/.test(w) && !/(?:^|[#&])title=[^&]*$/.test(w))) return w;
    w = w.slice(0, -1);
  }
}
function writeSong(song) {
  let text2 = (n5) => String(tidy2(n5)), bars = [], ends = song.pickup ? [song.pickup] : [];
  for (; (ends.at(-1) ?? 0) < song.length - 0.05; ) ends.push((ends.at(-1) ?? 0) + song.beatsPerBar);
  let starts = [...new Set(song.notes.map((n5) => n5.start))], from = 0;
  for (let end of ends) {
    let groups = [], here = starts.filter((s) => s >= from && s < end - 1e-6);
    (!here.length || here[0] - from > 1e-6) && groups.push(`r:${text2((here[0] ?? end) - from)}`), here.forEach((s, i) => {
      let gap = (here[i + 1] ?? end) - s, notes = song.notes.filter((n5) => n5.start === s), shortest = Math.min(...notes.map((n5) => n5.length)), parts = notes.map((n5, k) => `${n5.string}-${n5.fret}${notes[k + 1]?.length === n5.length ? "" : `:${text2(n5.length)}`}`);
      shortest > gap + 1e-6 && parts.push(`r:${text2(gap)}`), groups.push(parts.join("+")), shortest < gap - 0.05 && groups.push(`r:${text2(gap - shortest)}`);
    }), bars.push(groups.join(",")), from = end;
  }
  let settings2 = ["v=1", `title=${encodeURIComponent(song.title)}`, `for=${song.instrument.toLowerCase()}`, `tempo=${text2(song.tempo)}`, `beats=${text2(song.beatsPerBar)}`];
  return song.pickup && settings2.push(`pickup=${text2(song.pickup)}`), [...settings2, `notes=${bars.join("/")}`].join("&");
}

// src/practice/library.ts
var unnumbered = (title) => title.replace(/^(.*\S)\s+\(\d+\)$/su, "$1"), Library = class {
  store;
  instruments;
  builtIn;
  saved;
  /** Reading is only done once for each song in each tuning, as the list is asked for on every frame. */
  known = /* @__PURE__ */ new Map();
  lowests = /* @__PURE__ */ new WeakMap();
  /** The tuning songs are read in now: every instrument's open strings. */
  tuning = "";
  best;
  /** `best` gives a song's best score from the practice records, by its lasting key. */
  constructor(store, instruments3, builtIn, best2 = () => null) {
    this.store = store, this.instruments = instruments3, this.builtIn = builtIn, this.best = best2, this.saved = this.load() ?? [], this.tune();
  }
  /** Reads songs for this instrument in its tuning from now on: its strings replace those of the
   * instrument of the same name. A song already read keeps its pitches, so a song being played keeps
   * them. Who a song is, its facts and its records don't depend on the tuning. */
  setTuning(instrument) {
    this.instruments = this.instruments.map((i) => i.name.toLowerCase() === instrument.name.toLowerCase() ? instrument : i), this.tune();
  }
  /** The lowest open string, in semitones, of a song's instrument in the tuning the song was read in, as its notes are. */
  lowest(song) {
    return this.lowests.get(song);
  }
  list() {
    let rows = /* @__PURE__ */ new Map(), all = [...this.saved.filter((id) => !this.builtIn.includes(id)).map((id) => [id, !1]), ...this.builtIn.map((id) => [id, !0])];
    for (let [id, builtIn] of all) {
      let s = this.get(id);
      if (!s) continue;
      let song = songKey(s), version = versionOf(s), row2 = rows.get(song);
      row2 ? (row2.seen.add(version), row2.versions = row2.seen.size) : rows.set(song, { id, title: s.title, instrument: s.instrument, builtIn, song, version, versions: 1, ...songFacts(s), best: this.best(song), seen: /* @__PURE__ */ new Set([version]) });
    }
    return [...rows.values()].map(({ seen: _, ...row2 }) => row2);
  }
  get(id) {
    let key2 = `${this.tuning}
${id}`;
    if (!this.known.has(key2)) {
      let song = readSong(id, this.instruments, 1 / 0).song ?? null;
      this.known.set(key2, song), song && this.lowests.set(song, 69 + 12 * Math.log2(Math.min(...this.instruments.find((i) => i.name === song.instrument).strings.map((s) => s.hz)) / 440));
    }
    return this.known.get(key2);
  }
  /** Newest first. A song already kept (same instrument, title and music) moves to the top and is
   * not copied. One with the title of a song kept but other music is kept beside it, numbered (see
   * `plan`). False if it couldn't be saved for next time. */
  add(song) {
    let id = this.place(this.saved, [song])[0].id;
    if (this.builtIn.includes(id)) return { id, saved: !0 };
    let saved = this.change(() => (id = this.place(this.saved, [song])[0].id, [id, ...this.saved.filter((s) => s !== id)]));
    return { id, saved };
  }
  /** For each song, in order: the title it would be kept as, and whether it is kept already. A song
   * kept already is one with the same instrument and music, under its title or a numbered one. A
   * song whose title is taken by other music is never put in its place: it is numbered, "Jingle
   * Bells (2)", then (3), the first number not yet used. Writes nothing. */
  plan(songs) {
    return this.place(this.saved, songs).map(({ title, already }) => ({ title, already }));
  }
  /** Keeps the songs not kept already, as `plan` says, first pasted first at the top, in one write.
   * False if they couldn't be saved for next time. */
  addMany(songs) {
    return this.place(this.saved, songs).every((p) => p.already) ? !0 : this.change(() => [...this.place(this.saved, songs).filter((p) => !p.already).map((p) => p.id), ...this.saved]);
  }
  /** Removes every saved version of the song this one is a version of. */
  remove(id) {
    let s = this.get(id), key2 = s && songKey(s);
    return this.change(() => this.saved.filter((other) => other !== id && !(key2 && this.is(other, key2))));
  }
  /** Where each song goes among those kept: under its title or a numbered one, or onto the song
   * already kept. Earlier songs in the list count as kept for later ones. */
  place(saved, songs) {
    let kept2 = [...saved, ...this.builtIn].flatMap((id) => {
      let s = this.get(id);
      return s ? [{ id, s }] : [];
    });
    return songs.map((song) => {
      let base = unnumbered(song.title), family = songKey({ ...song, title: base }), version = versionOf(song), same = kept2.find((k) => songKey({ ...k.s, title: unnumbered(k.s.title) }) === family && versionOf(k.s) === version);
      if (same) return { id: same.id, title: same.s.title, already: !0 };
      let taken = new Set(kept2.map((k) => songKey(k.s))), title = song.title;
      for (let n5 = 2; taken.has(songKey({ ...song, title })); n5++) title = `${[...base].slice(0, 80 - ` (${n5})`.length).join("").trimEnd()} (${n5})`;
      let id = writeSong({ ...song, title });
      return kept2.push({ id, s: { ...song, title } }), { id, title, already: !1 };
    });
  }
  tune() {
    this.tuning = this.instruments.map((i) => i.strings.map((s) => s.hz).join()).join(";");
  }
  is(id, key2, version) {
    let s = this.get(id);
    return !!s && songKey(s) === key2 && (version === void 0 || versionOf(s) === version);
  }
  /** Reads again first, in case another tab saved something. If what's stored can't be read, or
   * reading fails, nothing is written, as that would lose it (as in the practice records): the
   * change is kept for this visit only. */
  change(make3) {
    let stored = this.load();
    if (!stored)
      return this.saved = make3(), !1;
    this.saved = stored, this.saved = make3();
    try {
      return this.store.write(JSON.stringify(this.saved)), !0;
    } catch {
      return !1;
    }
  }
  /** Null if what's stored can't be read, or reading fails, so what's in memory is kept. */
  load() {
    try {
      let list3 = JSON.parse(this.store.read() ?? "[]");
      return Array.isArray(list3) ? list3.filter((s) => typeof s == "string") : null;
    } catch {
      return null;
    }
  }
};

// src/practice/preview-plan.ts
function plan(song, lead = 0.1) {
  let beat = 60 / song.tempo, time = (beats2) => lead + beats2 * beat;
  return { plucks: song.notes.map((n5, i) => {
    let again = song.notes.slice(i + 1).find((m) => m.string === n5.string && m.start > n5.start);
    return { at: time(n5.start), hz: 440 * 2 ** ((n5.pitch - 69) / 12), string: n5.string, until: time(Math.min(n5.start + n5.length, again?.start ?? 1 / 0)) };
  }), end: time(song.length) };
}
function levels(plucks, decay) {
  return plucks.map((p) => 1 / Math.max(1, plucks.reduce((load, q) => q.at > p.at || q.until <= p.at ? load : load + (q.at === p.at ? 1 : 1e3 ** (-(p.at - q.at) / decay)), 0)));
}

// src/shared/pluck.ts
function pluckSamples(hz5, rate, voice) {
  let w = 2 * Math.PI * hz5 / rate, s = voice.highFade / 2, re = 1 - s + s * Math.cos(w), im = s * Math.sin(w), lossDelay = Math.atan2(im, re) / w, lossGain = Math.hypot(re, im), period = rate / hz5, n5 = Math.max(2, Math.floor(period - lossDelay - 0.1)), c = allpassFor(period - n5 - lossDelay, w), rho = Math.min(0.99999, 10 ** (-3 / (hz5 * voice.decay)) / lossGain), random = seeded(1), noise = new Float64Array(n5), soft = 1 - Math.exp(-w * (1 + 40 * voice.bright ** 2)), once = 0, twice = 0;
  for (let i = 0; i < n5; i++)
    once += soft * (random() - once), twice += soft * (once - twice), noise[i] = twice;
  let at = Math.max(1, Math.round(voice.pick * n5)), line3 = new Float64Array(n5), mean = 0;
  for (let i = 0; i < n5; i++)
    line3[i] = noise[i] - (i >= at ? noise[i - at] : 0), mean += line3[i] / n5;
  for (let i = 0; i < n5; i++) line3[i] -= mean;
  let out = new Float64Array(Math.ceil(voice.decay * rate)), p = 0, last = 0, apIn = 0, apOut = 0;
  for (let i = 0; i < out.length; i++) {
    let here = line3[p], lost = rho * ((1 - s) * here + s * last);
    last = here;
    let y = c * lost + apIn - c * apOut;
    apIn = lost, apOut = y, line3[p] = y, out[i] = here, p = p + 1 === n5 ? 0 : p + 1;
  }
  for (let b of voice.body) resonate(out, rate, b.hz, b.db);
  let most = 0;
  for (let x of out) most = Math.max(most, Math.abs(x));
  let scale = most > 0 ? voice.level / most : 0, fade = Math.min(out.length, Math.round(0.01 * rate)), result = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) result[i] = out[i] * scale * Math.min(1, (out.length - 1 - i) / fade);
  return result;
}
function allpassFor(delay, w) {
  let delayOf = (c) => -(Math.atan2(-Math.sin(w), c + Math.cos(w)) - Math.atan2(-c * Math.sin(w), 1 + c * Math.cos(w))) / w, low = -0.99, high = 0.99;
  for (let i = 0; i < 60; i++) {
    let mid = (low + high) / 2;
    delayOf(mid) > delay ? low = mid : high = mid;
  }
  return (low + high) / 2;
}
function resonate(d, rate, hz5, db) {
  if (db <= 0 || hz5 >= rate / 2) return;
  let a = 10 ** (db / 40), w = 2 * Math.PI * hz5 / rate, alpha = Math.sin(w) / 6, cos = Math.cos(w), a0 = 1 + alpha / a, b0 = (1 + alpha * a) / a0, b1 = -2 * cos / a0, b2 = (1 - alpha * a) / a0, a1 = -2 * cos / a0, a2 = (1 - alpha / a) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) {
    let x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1, x1 = x, y2 = y1, y1 = y, d[i] = y;
  }
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    return t = Math.imul(t ^ t >>> 15, t | 1), t ^= t + Math.imul(t ^ t >>> 7, t | 61), ((t ^ t >>> 14) >>> 0) / 2147483648 - 1;
  };
}

// src/shared/speaker.ts
var Speaker = class {
  make;
  context = null;
  /** Where every note goes until the next silence, so silence can fade them all at once. */
  take = null;
  /** A safety net, so many notes at once can't clip. */
  limit = null;
  playing = /* @__PURE__ */ new Set();
  /** Samples already turned into audio, so each note is made once. */
  made = /* @__PURE__ */ new WeakMap();
  /** How long the sound may take to start, in milliseconds. */
  within;
  constructor(make3 = () => new AudioContext(), within3 = 1e3) {
    this.make = make3, this.within = within3;
  }
  wake(failed = () => {
  }) {
    if (this.context ??= this.make(), this.context.state === "running") return;
    let settled = !1, timer = setTimeout(() => {
      settled || (settled = !0, failed());
    }, this.within);
    this.context.resume().then(() => {
      settled || (settled = !0, clearTimeout(timer));
    }, () => {
      settled || (settled = !0, clearTimeout(timer), failed());
    });
  }
  get rate() {
    return this.context?.sampleRate ?? 48e3;
  }
  now() {
    return this.context?.currentTime ?? 0;
  }
  play(samples, at, until, level) {
    let c = this.context;
    if (!c) return;
    let buffer = this.made.get(samples);
    buffer || (buffer = c.createBuffer(1, samples.length, c.sampleRate), buffer.copyToChannel(samples, 0), this.made.set(samples, buffer));
    let source = c.createBufferSource(), gain = c.createGain(), end = Math.max(at, until);
    source.buffer = buffer, gain.gain.setValueAtTime(level, at), gain.gain.setValueAtTime(level, end), gain.gain.linearRampToValueAtTime(0, end + 0.05), source.connect(gain).connect(this.out(c)), this.start(source, at, end + 0.05);
  }
  after(at, then) {
    let c = this.context;
    if (!c) return;
    let source = c.createBufferSource();
    source.buffer = c.createBuffer(1, 1, c.sampleRate), source.connect(this.out(c)), this.start(source, at, 1 / 0, then);
  }
  silence() {
    let c = this.context, take = this.take;
    if (!c || !take) return;
    let t = c.currentTime;
    take.gain.cancelScheduledValues(t), take.gain.setValueAtTime(take.gain.value, t), take.gain.linearRampToValueAtTime(0, t + 0.02);
    for (let source of this.playing) {
      source.onended = null;
      try {
        source.stop(t + 0.02);
      } catch {
      }
    }
    this.playing.clear(), this.take = null, setTimeout(() => this.rest(), 0.02 * 1e3 + 80);
  }
  /** Nothing is playing: the audio stops running, to save the battery, until it's woken again. */
  rest() {
    this.playing.size || this.context?.state !== "running" || this.context.suspend().catch(() => {
    });
  }
  out(c) {
    return this.limit || (this.limit = c.createDynamicsCompressor(), this.limit.threshold.value = -3, this.limit.ratio.value = 20, this.limit.knee.value = 0, this.limit.connect(c.destination)), this.take || (this.take = c.createGain(), this.take.connect(this.limit)), this.take;
  }
  start(source, at, stop, then) {
    this.playing.add(source), source.onended = () => {
      this.playing.delete(source), then?.(), this.rest();
    }, source.start(Math.max(0, at)), stop < 1 / 0 && source.stop(stop);
  }
};

// src/practice/preview.ts
var LEAD = 0.1, SongPreview = class {
  parts;
  /** Notes already made, by voice and pitch. */
  made = /* @__PURE__ */ new Map();
  /** Counts songs started and stopped, so a late failure to wake only stops the song it was for. */
  count = 0;
  constructor(parts) {
    this.parts = parts;
  }
  /** Plays the song, stopping any other first. `ended` is called once if it plays to the end, or if
  * the sound can't start; never after `stop` or another song. */
  play(id, ended) {
    let { sound } = this.parts, mine = -1;
    sound.wake(() => {
      mine === this.count && (this.stop(), ended());
    }), this.stop(), mine = ++this.count;
    let song = this.parts.song(id);
    if (!song) {
      ended();
      return;
    }
    let voice = this.parts.voice(song.instrument), { plucks, end } = plan(song, LEAD), loud = levels(plucks, voice.decay), notes = plucks.map((p) => this.note(voice, p.hz, sound.rate)), from = sound.now();
    plucks.forEach((p, i) => sound.play(notes[i], from + p.at, from + p.until, loud[i])), sound.after(from + end + 0.05, ended);
  }
  /** Stops it, and any failure to wake that comes later is forgotten. */
  stop() {
    this.count++, this.parts.sound.silence();
  }
  note(voice, hz5, rate) {
    let key2 = `${JSON.stringify(voice)} ${hz5} ${rate}`, samples = this.made.get(key2);
    return samples || (samples = pluckSamples(hz5, rate, voice), this.made.set(key2, samples)), samples;
  }
};

// src/shared/frames/plain.ts
var plain = () => ({ svg: "", css: "" });

// src/shared/art-types.ts
var MORE_COLOURS = ["trim4", "trim5", "trim6", "trim7", "trim8", "trim9", "trim10", "trim11"], COLOURS = [
  "back",
  "panel",
  "shadow",
  "ink",
  "soft",
  "quiet",
  "bright",
  "core",
  "line",
  "faint",
  "edge",
  "note",
  "sharp",
  "good",
  "ask",
  "noteInk",
  "goodInk",
  "accent",
  "play",
  "focus",
  "bandEarly",
  "bandRight",
  "bandLate",
  "string1",
  "string2",
  "string3",
  "string4",
  "string5",
  "string6",
  "tabInk",
  "stateNew",
  "stateOther",
  "stateAlready",
  "stateBroken",
  "stateInk",
  "trim",
  "trim2",
  "trim3",
  "addYes",
  "addNo",
  "wash1",
  "wash2",
  "gridColour",
  "button1",
  "button2",
  "button3",
  "buttonInk",
  "buttonEdge",
  "buttonGlow",
  "chipFill",
  "chipInk",
  "chipEdge",
  "title",
  "titleGlow",
  ...MORE_COLOURS
], CAPS = ["round", "butt", "square"], ELEMENTS = ["path", "rect", "circle"], COMMANDS = { M: 2, L: 2, H: 1, V: 1, Q: 4, A: 7, Z: 0 }, LINES = { gridEvery: 8, ticksEvery: 4, most: 1e3 };

// src/shared/look-check/common.ts
var MAY_BE_NONE = ["button1", "button2", "button3", "buttonEdge", "buttonGlow", "chipFill", "chipEdge", "titleGlow"], SEE_THROUGH = ["buttonGlow", "titleGlow"], DECORATION = ["trim", "trim2", "trim3", "edge", "faint", "line", "soft", "panel", "core", "accent", "back", "shadow", "wash1", "wash2", "gridColour", ...MORE_COLOURS], colourOf = (v) => typeof v == "string" && COLOURS.includes(v), MEANING = ["note", "sharp", "good", "ask"], BANDS = ["bandEarly", "bandRight", "bandLate"], STATES = ["stateNew", "stateOther", "stateAlready", "stateBroken"], STRINGS = ["string1", "string2", "string3", "string4", "string5", "string6"], FONTS = ["system", "condensed", "typewriter"], BAND_STRENGTH = { early: 0.18, right: 0.25, late: 0.18 }, APART = 30, TABS_APART = 15, STATES_APART = 15, READ = 4.5, SEE = 3, GAME_SIZES = { least: 280, most: 3840, cell: 64 }, LIMITS = { bytes: 32 * 1024, values: 60, shapes: 100, glows: 2, glowingShapes: 12, barBlocks: 12, grids: 2, glowingDot: 12, gridEvery: LINES.gridEvery, ticksEvery: LINES.ticksEvery, commands: 40, blended: 12, lines: LINES.most, work: 2e5, dashes: 2e5 }, ROOMS = ["none", "thin", "boxed"], TABS = ["box", "block", "pill", "bracket", "label"], isObj = (v) => typeof v == "object" && v !== null && !Array.isArray(v), own = (o, k) => Object.hasOwn(o, k), show = (v) => typeof v == "string" ? `"${v}"` : JSON.stringify(v), channels = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), linear = (v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, light = (h) => channels(h).map(linear).reduce((sum2, v, i) => sum2 + v * [0.2126, 0.7152, 0.0722][i], 0), contrast = (a, b) => {
  let [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
function labOf(h) {
  let [r, g, b] = channels(h).map(linear), f = (t) => t > 8856e-6 ? Math.cbrt(t) : 7.787 * t + 16 / 116, [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883].map(f);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function distance(a, b) {
  let [p, q] = [labOf(a), labOf(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
var over = (top2, under, alpha) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(top2.slice(i, i + 2), 16) * alpha + parseInt(under.slice(i, i + 2), 16) * (1 - alpha)).toString(16).padStart(2, "0")).join("");
function sizesToTry() {
  let seed = 12345, next2 = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0, seed / 2 ** 32), sizes = [], fixed = [[390, 844], [844, 390], [820, 1180], [1180, 820], [320, 480], [480, 320], [1366, 1024], [800, 340]];
  for (let i = 0; i < 50; i++) {
    let [w, h] = fixed[i] ?? [Math.round(280 + next2() * 1120), Math.round(280 + next2() * 1120)], shape2 = h >= w ? "upright" : h < 600 ? "sideways" : "wide", left = 8 + Math.round(next2() * 16), right = w - left, top2 = 6 + Math.round(next2() * 12), bottom = h - top2, across = right - left, head = shape2 === "upright" ? 60 + Math.round(next2() * 40) : 44 + Math.round(next2() * 8), foot = 44 + Math.round(next2() * 16), header, footer2, board;
    shape2 === "upright" ? (header = { x: left, y: top2, width: across, height: head }, footer2 = { x: left, y: bottom - foot, width: across, height: foot }, board = { x: left, y: header.y + head + 10, width: across, height: footer2.y - 10 - (header.y + head + 10) }) : (footer2 = { x: right - 330, y: top2, width: 330, height: foot }, header = { x: left, y: top2, width: Math.max(0, footer2.x - 16 - left), height: head }, board = { x: left, y: top2 + Math.max(head, foot) + 8, width: across, height: bottom - (top2 + Math.max(head, foot) + 8) });
    let lanesHeight = Math.max(0, Math.min(426, board.height)), lanes2 = { x: board.x, y: board.y + Math.max(0, (board.height - 426) / 2), width: board.width, height: lanesHeight };
    sizes.push({ width: w, height: h, at: { shape: shape2, header, board, footer: footer2, lanes: lanes2, tabs: 30 } });
  }
  return sizes;
}
var KINDS = {
  rect: { needs: ["x", "y", "width", "height"], may: ["round", "always"], numbers: ["x", "y", "width", "height", "round"] },
  bar: { needs: ["from", "to", "y", "thick", "gap", "gapFirst", "roundEnd"], may: [], numbers: ["from", "to", "y", "thick", "gap"] },
  // Left out, an elbow's corners are today's: outer min(arm × 1.6, arm × .5 + thick × 2, half its height,
  // half its length); inner min(thick, arm) × .9 (art-data.ts).
  elbow: { needs: ["x", "top", "bottom", "arm", "thick", "end", "turn"], may: ["outer", "inner"], numbers: ["x", "top", "bottom", "arm", "thick", "end", "outer", "inner"] },
  path: { needs: ["d"], may: [], numbers: [] },
  dot: { needs: ["x", "y", "r"], may: [], numbers: ["x", "y", "r"] },
  grid: { needs: ["every", "alignX", "alignY"], may: [], numbers: ["alignX", "alignY"] },
  // Ticks stop short of `until` (`to` if left out); `cross` puts a cross that size at each end and the middle.
  ticks: { needs: ["from", "to", "y", "every", "short", "long", "longEvery"], may: ["until", "cross"], numbers: ["from", "to", "y", "until", "cross"] }
};

// src/shared/default-look.ts
var DEFAULT_LOOK = "console";

// looks/console/theme.json
var theme_default = {
  name: "Console",
  menuOrder: 1,
  tuner: {
    view: "console"
  },
  theme: {
    colours: {
      back: "#000000",
      panel: "#33200f",
      shadow: "#000000",
      ink: "#ffb35c",
      soft: "#d7a3cf",
      quiet: "#7d8894",
      bright: "#ffffff",
      core: "#ffca80",
      line: "#9490b8",
      faint: "#6a6790",
      edge: "#6f5038",
      note: "#ff9500",
      sharp: "#ff6f61",
      good: "#35c466",
      ask: "#9d95ff",
      noteInk: "#000000",
      goodInk: "#000000",
      accent: "#ffb35c",
      play: "#ffb35c",
      focus: "#8fc7ff",
      bandEarly: "#8297cd",
      bandRight: "#3fd0cf",
      bandLate: "#b0609a",
      string1: "#ffd84d",
      string2: "#ff5f1a",
      string3: "#b083b8",
      string4: "#fecb96",
      string5: "#f29ad8",
      string6: "#8fb3e0",
      tabInk: "#000000",
      stateNew: "#ffa31a",
      stateOther: "#ffb4a0",
      stateAlready: "#9d95ff",
      stateBroken: "#ff2f6e",
      stateInk: "#000000",
      trim: "#b083b8",
      trim2: "#ff8f66",
      trim3: "#ff6600",
      addYes: "#ff6600",
      addNo: "#a8a6d6",
      wash1: "#000000",
      wash2: "#000000",
      gridColour: "#6f5038",
      button1: "#ffb35c",
      button2: "#9d9dd6",
      button3: "#ffcc99",
      buttonInk: "#000000",
      buttonEdge: "none",
      buttonGlow: "none",
      chipFill: "#ff6600",
      chipInk: "#000000",
      chipEdge: "#ff6600",
      title: "#ffb35c",
      titleGlow: "none"
    },
    font: "condensed",
    smallFont: "system",
    letters: "uppercase",
    glow: 6,
    round: 14,
    pressRound: "pill",
    texture: "none",
    film: "none",
    strip: {
      blocks: [
        [
          22,
          "trim"
        ],
        [
          1,
          "none"
        ],
        [
          32,
          "ask"
        ],
        [
          1,
          "none"
        ],
        [
          24,
          "trim2"
        ],
        [
          1,
          "none"
        ],
        [
          19,
          "note"
        ]
      ]
    },
    buttonRound: "pill"
  }
};

// looks/console/game.json
var game_default = {
  room: "boxed",
  tab: "block",
  regions: {
    fill: {
      sides: 0.18,
      right: 0.25
    },
    lines: {
      width: 2,
      dash: "none",
      strength: 1
    },
    fade: "none",
    light: "none",
    words: "spread"
  },
  playLine: {
    width: 5,
    glow: "look"
  },
  barLines: {
    width: 2,
    strength: 0.55
  },
  noteRound: 7,
  verdictRound: "pill",
  frame: {
    paints: {
      c1: {
        fill: "trim3"
      },
      c2: {
        fill: "trim"
      },
      c3: {
        fill: "trim2"
      },
      c4: {
        fill: "soft"
      }
    },
    values: {
      edge: "2",
      b: "10",
      sw: "clamp(560 - H, 0, 1)",
      full: {
        upright: "1",
        other: "1 - sw"
      },
      db: "b - 6 * sw",
      gap: "4",
      up: {
        upright: "1",
        other: "0"
      },
      left: "lanes.x",
      a: "tabs - 4",
      right: "lanes.right",
      middle: "lanes.middle",
      low: "lanes.bottom",
      topRow: {
        upright: "header.bottom",
        other: "max(header.bottom, footer.bottom)"
      },
      reach: "min(W * .3, 150)",
      end: "left + reach",
      top: "clamp(min(header.y, footer.y) - edge - 2, 3, b)",
      under: "ceil(topRow + 5)",
      hb: {
        upright: "b",
        other: "clamp(floor(lanes.y) - 1 - under, 2, db)"
      },
      playTop: "lanes.y - gap * (1 - sw) - db",
      split: "header.middle",
      fy: "low + 4 - 2 * sw",
      foot: {
        upright: "b",
        other: "clamp(H - edge - fy, 3, b)"
      }
    },
    layers: [
      {
        shapes: {
          all: [
            {
              when: [
                "full > 0"
              ],
              elbow: "c1",
              x: "left",
              top: "edge",
              bottom: "split - gap / 2",
              arm: "a",
              thick: "top",
              end: "end",
              turn: "up"
            },
            {
              when: [
                "full > 0"
              ],
              elbow: "c4",
              x: "left",
              top: "split + gap / 2",
              bottom: "under + hb",
              arm: "a",
              thick: "hb",
              end: "end",
              turn: "down"
            },
            {
              when: [
                "full < 1",
                "playTop - (under + hb) >= 2"
              ],
              elbow: "c4",
              x: "left",
              top: "edge",
              bottom: "under + hb",
              arm: "a",
              thick: "hb",
              end: "end",
              turn: "down"
            },
            {
              when: [
                "full < 1",
                "playTop - (under + hb) < 2"
              ],
              rect: "c4",
              x: "left",
              y: "edge",
              width: "a",
              height: "under - edge"
            },
            {
              when: [
                "full < 1",
                "playTop - (under + hb) < 2"
              ],
              elbow: "c4",
              x: "left",
              top: "under",
              bottom: "middle",
              arm: "a",
              thick: "hb",
              end: "end",
              turn: "up",
              inner: "clamp(floor(lanes.y) - under - hb, 0, min(hb, a) * .9)"
            },
            {
              bar: [
                [
                  3,
                  "c2"
                ],
                [
                  2,
                  "c3"
                ],
                [
                  3,
                  "c4"
                ],
                [
                  2,
                  "c1"
                ]
              ],
              from: "end",
              to: "right",
              y: "edge",
              thick: "top",
              gap: 4,
              gapFirst: !0,
              roundEnd: !0,
              when: [
                "full > 0"
              ]
            },
            {
              bar: [
                [
                  1,
                  "c2"
                ],
                [
                  1,
                  "c4"
                ],
                [
                  1,
                  "c3"
                ],
                [
                  1,
                  "c1"
                ],
                [
                  1,
                  "c3"
                ]
              ],
              from: "end",
              to: "right",
              y: "under",
              thick: "hb",
              gap: 4,
              gapFirst: !0,
              roundEnd: !0
            },
            {
              when: [
                "playTop - (under + hb) >= 2"
              ],
              elbow: "c1",
              x: "left",
              top: "playTop",
              bottom: "middle",
              arm: "a",
              thick: "db",
              end: "end",
              turn: "up",
              inner: "floor(lanes.y) - playTop - b"
            },
            {
              when: [
                "playTop - (under + hb) >= 2"
              ],
              bar: [
                [
                  1,
                  "c4"
                ],
                [
                  2,
                  "c1"
                ],
                [
                  2,
                  "c1"
                ]
              ],
              from: "end",
              to: "right",
              y: "playTop",
              thick: "db",
              gap: 4,
              gapFirst: !0,
              roundEnd: !0
            },
            {
              when: [
                "full > 0",
                "playTop - (under + hb) < 2"
              ],
              rect: "c2",
              x: "left",
              y: "under + hb + gap",
              width: "a",
              height: "middle - (under + hb + gap)"
            },
            {
              elbow: "c3",
              x: "left",
              top: "middle",
              bottom: "fy + foot",
              arm: "a",
              thick: "foot",
              end: "end",
              turn: "down",
              inner: "min(min(foot, a) * .9, fy - ceil(low))"
            },
            {
              bar: [
                [
                  1,
                  "c3"
                ],
                [
                  1,
                  "c4"
                ],
                [
                  1,
                  "c2"
                ],
                [
                  1,
                  "c3"
                ]
              ],
              from: "end",
              to: "right",
              y: "fy",
              thick: "foot",
              gap: 4,
              gapFirst: !0,
              roundEnd: !0
            },
            {
              when: [
                "H - edge - (fy + 4 + foot) >= 20"
              ],
              rect: "c2",
              x: "left",
              y: "fy + 4 + foot",
              width: "a",
              height: "H - edge - (fy + 4 + foot)"
            }
          ]
        }
      }
    ]
  }
};

// looks/console/addlist.json
var addlist_default = {
  rows: {
    row: {
      corner: "square",
      gap: 6,
      padding: 0,
      fill: "none",
      edge: "none",
      brackets: "none"
    },
    cap: {
      side: "first",
      width: 76,
      fill: "state",
      corner: "pressRound",
      padding: [
        8,
        4
      ],
      number: {
        size: 24,
        brackets: "none"
      }
    },
    panel: {
      fill: "tint",
      corner: "round",
      padding: [
        10,
        16
      ]
    },
    tint: 14,
    warning: "none"
  },
  buttons: {
    kind: "filled",
    height: 64,
    padding: 34,
    cancel: "filled"
  }
};

// looks/console/home.json
var home_default = {
  number: "plain",
  buttons: "filled",
  change: "button1",
  tune: "button2",
  add: "button1",
  rows: "capped",
  row: "button1",
  row2: "button2",
  row3: "button3",
  row4: "trim2",
  row5: "trim",
  rowTitle: "ink",
  carryOnEdge: "accent",
  carryOnTitle: "accent",
  linkEdge: "button3",
  linkLabel: "button3",
  room: "indent",
  frame: {
    paints: {
      e1: {
        fill: "trim3"
      },
      e2: {
        fill: "button1"
      },
      e3: {
        fill: "trim2"
      },
      fill: {
        fill: "panel"
      }
    },
    values: {
      x: "16",
      a: "22",
      t: "7",
      reach: "x + a + 11"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              elbow: "e2",
              x: "x",
              top: "heading.y",
              bottom: "heading.middle + .5",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "up",
              outer: "14",
              inner: "7"
            },
            {
              elbow: "e1",
              x: "x",
              top: "heading.middle - .5",
              bottom: "heading.bottom",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "14",
              inner: "7"
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              elbow: "e2",
              x: "x",
              top: "carryOn.y",
              bottom: "carryOn.middle + .5",
              arm: "a",
              thick: "t",
              end: "carryOn.x - 2",
              turn: "up",
              outer: "14",
              inner: "7"
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              elbow: "e2",
              x: "x",
              top: "carryOn.middle - .5",
              bottom: "carryOn.bottom",
              arm: "a",
              thick: "t",
              end: "carryOn.x - 2",
              turn: "down",
              outer: "14",
              inner: "7"
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              rect: "fill",
              x: "x + a + 2",
              y: "carryOn.y + 9",
              width: "carryOn.x - (x + a + 2)",
              height: "carryOn.height - 18",
              round: "5"
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              rect: "fill",
              x: "x + a + 7",
              y: "carryOn.y + 9",
              width: "carryOn.x - (x + a + 7)",
              height: "carryOn.height - 18"
            },
            {
              elbow: "e3",
              x: "x",
              top: "link.y",
              bottom: "link.middle + .5",
              arm: "a",
              thick: "t",
              end: "link.x - 2",
              turn: "up",
              outer: "14",
              inner: "7"
            },
            {
              elbow: "e3",
              x: "x",
              top: "link.middle - .5",
              bottom: "link.bottom",
              arm: "a",
              thick: "t",
              end: "link.x - 2",
              turn: "down",
              outer: "14",
              inner: "7"
            },
            {
              rect: "fill",
              x: "x + a + 2",
              y: "link.y + 9",
              width: "link.x - (x + a + 2)",
              height: "link.height - 18",
              round: "5"
            },
            {
              rect: "fill",
              x: "x + a + 7",
              y: "link.y + 9",
              width: "link.x - (x + a + 7)",
              height: "link.height - 18"
            }
          ]
        }
      }
    ]
  },
  streak: "trim3",
  readouts: "open",
  readoutLabel: "border",
  footStrip: "strip",
  footFrame: {
    paints: {
      top: {
        fill: "trim3"
      },
      end: {
        fill: "core"
      }
    },
    values: {
      x: "16",
      a: "22",
      t: "6",
      reach: "x + a + 10",
      y: "clamp(settings.width, 4, 8)",
      b: "settings.bottom + 6",
      m: "floor((b + y) / 2)"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              elbow: "top",
              x: "x",
              top: "y",
              bottom: "m - 1",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "up",
              outer: "14",
              inner: "7"
            },
            {
              elbow: "end",
              x: "x",
              top: "m + 2",
              bottom: "b",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "14",
              inner: "7"
            }
          ]
        }
      }
    ]
  }
};

// looks/console/settings.json
var settings_default = {
  onOff: "shown",
  rows: "capped",
  frame: {
    paints: {
      top: {
        fill: "trim2"
      },
      bend: {
        fill: "trim3"
      },
      s1: {
        fill: "trim3"
      },
      s2: {
        fill: "trim2"
      },
      s3: {
        fill: "trim"
      }
    },
    values: {
      x: "menus.x",
      a: "22",
      t: "7",
      reach: "x + a + 11",
      r: "heading.right",
      s0: "reach + 4",
      s1: "s0 + floor((r - s0) * .6)",
      s2: "s0 + floor((r - s0) * .8)",
      sy: "heading.bottom - t",
      fb: "max(end.bottom + 60, H - 12)",
      fy: "fb - t"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              rect: "top",
              x: "x",
              y: "heading.y",
              width: "a",
              height: "heading.middle - heading.y - 2"
            },
            {
              elbow: "bend",
              x: "x",
              top: "heading.middle",
              bottom: "heading.bottom",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "14",
              inner: "7"
            },
            {
              rect: "s1",
              x: "s0",
              y: "sy",
              width: "s1 - s0 - 4",
              height: "t"
            },
            {
              rect: "s2",
              x: "s1",
              y: "sy",
              width: "s2 - s1 - 4",
              height: "t"
            },
            {
              rect: "s3",
              x: "s2",
              y: "sy",
              width: "r - s2",
              height: "t",
              round: "3"
            },
            {
              when: [
                "end.x < x + 2"
              ],
              elbow: "top",
              x: "x",
              top: "end.y",
              bottom: "fb",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "14",
              inner: "7"
            },
            {
              when: [
                "end.x < x + 2"
              ],
              rect: "s1",
              x: "s0",
              y: "fy",
              width: "s1 - s0 - 4",
              height: "t"
            },
            {
              when: [
                "end.x < x + 2"
              ],
              rect: "s3",
              x: "s1",
              y: "fy",
              width: "r - s1",
              height: "t",
              round: "3"
            }
          ]
        }
      }
    ]
  }
};

// looks/console/choose.json
var choose_default = {
  layout: "columns",
  cards: "solid",
  card: "trim2",
  card2: "string1",
  pill: "core",
  cardInk: "buttonInk",
  back: "filled",
  backFill: "button1",
  room: "bordered",
  frame: {
    paints: {
      hot: {
        fill: "trim3"
      },
      rose: {
        fill: "trim2"
      },
      pale: {
        fill: "core"
      },
      cool: {
        fill: "line"
      },
      plum: {
        fill: "trim"
      }
    },
    values: {
      a: "floor(clamp(min(W, H) * .036 + 4, 18, 30))",
      x: "heading.x - 15 - a",
      reach: "heading.x - 4",
      bars: "deck.y - heading.bottom",
      t: "floor(bars * .28)",
      gap: "max(2, floor(bars * .1))",
      off: "floor(bars * .12)",
      top1: "heading.bottom + off",
      top2: "top1 + t + gap",
      foot1: "deck.bottom + off + 3",
      foot2: "foot1 + t + gap",
      leg: "top2 + t + 26",
      low: "foot1 - 26",
      part: "(low - leg) / 3"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              elbow: "hot",
              x: "x",
              top: "heading.y",
              bottom: "top1 + t",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "min(a, 24)",
              inner: "9"
            },
            {
              elbow: "rose",
              x: "x",
              top: "top2",
              bottom: "leg - 4",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "up",
              outer: "min(a, 24)",
              inner: "9"
            },
            {
              bar: [
                [
                  53,
                  "cool"
                ],
                [
                  26,
                  "pale"
                ],
                [
                  21,
                  "hot"
                ]
              ],
              from: "heading.x",
              to: "heading.right + 4",
              y: "top1",
              thick: "t",
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              bar: [
                [
                  53,
                  "pale"
                ],
                [
                  47,
                  "hot"
                ]
              ],
              from: "heading.x",
              to: "heading.right + 4",
              y: "top2",
              thick: "t",
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              rect: "hot",
              x: "x",
              y: "leg",
              width: "a",
              height: "part - 4"
            },
            {
              rect: "rose",
              x: "x",
              y: "leg + part * 1",
              width: "a",
              height: "part - 4"
            },
            {
              rect: "pale",
              x: "x",
              y: "leg + part * 2",
              width: "a",
              height: "part - 4"
            },
            {
              bar: [
                [
                  26,
                  "pale"
                ],
                [
                  26,
                  "cool"
                ],
                [
                  27,
                  "rose"
                ],
                [
                  21,
                  "hot"
                ]
              ],
              from: "heading.x",
              to: "heading.right + 4",
              y: "foot1",
              thick: "t",
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              bar: [
                [
                  26,
                  "pale"
                ],
                [
                  26,
                  "cool"
                ],
                [
                  27,
                  "plum"
                ],
                [
                  21,
                  "hot"
                ]
              ],
              from: "heading.x",
              to: "heading.right + 4",
              y: "foot2",
              thick: "t",
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            }
          ],
          upright: [
            {
              elbow: "hot",
              x: "x",
              top: "low",
              bottom: "foot1 + t",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "min(a, 24)",
              inner: "9"
            },
            {
              elbow: "pale",
              x: "x",
              top: "foot2",
              bottom: "foot.bottom",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "up",
              outer: "min(a, 24)",
              inner: "9"
            }
          ],
          other: [
            {
              elbow: "hot",
              x: "x",
              top: "low",
              bottom: "foot2 + t",
              arm: "a",
              thick: "t",
              end: "reach",
              turn: "down",
              outer: "min(a, 24)",
              inner: "9"
            }
          ]
        }
      }
    ]
  }
};

// looks/console/controls.json
var controls_default = {
  focus: {
    colour: "good",
    width: 3,
    offset: 2,
    shape: "ring"
  },
  settings: {
    kind: "filled",
    fill: "button3",
    ink: "buttonInk",
    gear: "buttonInk"
  }
};

// looks/console/tuner.json
var tuner_default = {
  colours: {
    pegInk: {
      of: "ink",
      into: "soft",
      part: 80
    },
    pegEdge: {
      of: "edge",
      into: "pegInk",
      part: 73
    },
    knobFill: {
      of: "edge",
      into: "back",
      part: 50
    },
    chosenFill: {
      of: "now",
      into: "back",
      part: 22
    },
    soundingEdge: {
      of: "now",
      into: "bright",
      part: 65
    },
    coreInk: {
      of: "now",
      into: "bright",
      part: 50
    },
    doneFill: {
      of: "tuned",
      into: "back",
      part: 55
    },
    doneEdge: {
      of: "tuned",
      into: "bright",
      part: 80
    },
    doneGlow: {
      of: "tuned",
      into: "back",
      part: 80
    },
    doneSoundingEdge: {
      of: "tuned",
      into: "bright",
      part: 65
    },
    doneCore: {
      of: "tuned",
      into: "bright",
      part: 50
    },
    focusRing: {
      of: "focus",
      into: "bright",
      part: 45
    },
    lampDim: {
      of: "ink",
      into: "back",
      part: 45
    },
    endLampDim: {
      of: "trim3",
      into: "back",
      part: 45
    },
    stripe: {
      of: "trim2",
      into: "back",
      part: 85
    }
  },
  tones: {
    idle: {
      now: "note",
      glow: 0
    }
  },
  timing: {
    rise: 0.15,
    fade: 0.9
  },
  paints: {
    rim: {
      fill: "none",
      stroke: "edge",
      width: 15,
      caps: "round"
    },
    rimCover: {
      fill: "none",
      stroke: "back",
      width: 12.5,
      caps: "round"
    },
    guide: {
      fill: "none",
      stroke: "edge",
      width: 1.2,
      caps: "round"
    },
    fret: {
      fill: "none",
      stroke: "faint",
      width: 2.5,
      caps: "round"
    },
    outline: {
      fill: "none",
      stroke: "line",
      width: 3,
      caps: "round"
    },
    nut: {
      fill: "back",
      stroke: "line",
      width: 3,
      caps: "round"
    },
    post: {
      fill: "none",
      stroke: "faint",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "done",
            "inTune"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    inner: {
      fill: "none",
      stroke: "faint",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "now",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "doneFill",
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    string: {
      fill: "none",
      stroke: "faint",
      width: 2,
      caps: "round"
    },
    maybe: {
      fill: "none",
      stroke: "bright",
      width: 3,
      caps: "round",
      dash: [
        7,
        6
      ]
    },
    sounding: {
      fill: "none",
      stroke: "now",
      width: 3,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          width: 5.5
        },
        {
          when: [
            "done",
            "not live",
            "not checkPeg"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "done",
            "inTune"
          ],
          stroke: "tuned"
        }
      ]
    },
    core: {
      fill: "none",
      stroke: "coreInk",
      width: 1.8,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "done",
            "inTune"
          ],
          stroke: "doneCore"
        }
      ]
    },
    buzz: {
      fill: "none",
      stroke: "now",
      width: 1.2,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0.75
        },
        {
          when: [
            "done",
            "inTune"
          ],
          stroke: "tuned"
        }
      ],
      pulse: {
        when: [
          "live"
        ],
        from: 0.4,
        to: 0.9,
        seconds: 0.5
      }
    },
    ring: {
      fill: "none",
      stroke: "now",
      width: 2.5,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1
        }
      ]
    },
    mark: {
      fill: "none",
      stroke: "none",
      width: 2.5,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "bright",
          dash: [
            5,
            5
          ]
        },
        {
          when: [
            "focused"
          ],
          stroke: "focusRing",
          width: 4
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    shaft: {
      fill: "none",
      stroke: "pegEdge",
      width: 2.5,
      caps: "round"
    },
    knob: {
      fill: "knobFill",
      stroke: "pegEdge",
      width: 2.5,
      caps: "round"
    },
    shaftChosen: {
      fill: "none",
      stroke: "now",
      width: 2.5,
      caps: "round"
    },
    knobChosen: {
      fill: "chosenFill",
      on: [
        {
          when: [
            "live"
          ],
          fill: "now"
        },
        {
          when: [
            "checkPeg"
          ],
          fill: "now"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    edgeChosen: {
      fill: "none",
      stroke: "now",
      width: 2.5,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          stroke: "soundingEdge"
        },
        {
          when: [
            "checkPeg"
          ],
          stroke: "soundingEdge"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    shaftDone: {
      fill: "none",
      stroke: "tuned",
      width: 2.5,
      caps: "round"
    },
    knobDone: {
      fill: "tuned",
      on: [
        {
          when: [
            "chosen",
            "live",
            "not inTune"
          ],
          fill: "now"
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          fill: "now"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    edgeDone: {
      fill: "none",
      stroke: "doneEdge",
      width: 2.5,
      caps: "round",
      on: [
        {
          when: [
            "chosen",
            "live"
          ],
          stroke: "soundingEdge"
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          stroke: "soundingEdge"
        },
        {
          when: [
            "chosen",
            "inTune"
          ],
          stroke: "doneSoundingEdge"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    tick: {
      fill: "none",
      stroke: "goodInk",
      width: 2.5,
      caps: "round"
    },
    nameBar: {
      fill: "trim2"
    },
    box: {
      fill: "panel"
    },
    stripeA: {
      fill: "trim2"
    },
    stripeB: {
      fill: "trim"
    },
    stripeC: {
      fill: "trim3"
    },
    block: {
      fill: "edge"
    },
    lamp: {
      fill: "none",
      stroke: "edge",
      width: 1
    },
    lowEnd: {
      fill: "endLampDim",
      alpha: 0,
      on: [
        {
          when: [
            "readFlat",
            "k < max(1, floor(10 * (1 - away)))"
          ],
          alpha: 1
        },
        {
          when: [
            "readInTune"
          ],
          alpha: 1
        },
        {
          when: [
            "live",
            "readFlat",
            "k < max(1, floor(10 * (1 - away)))"
          ],
          fill: "trim3"
        },
        {
          when: [
            "inTune"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    low: {
      fill: "lampDim",
      alpha: 0,
      on: [
        {
          when: [
            "readFlat",
            "k + 4 < max(1, floor(10 * (1 - away)))"
          ],
          alpha: 1
        },
        {
          when: [
            "readInTune"
          ],
          alpha: 1
        },
        {
          when: [
            "live",
            "readFlat",
            "k + 4 < max(1, floor(10 * (1 - away)))"
          ],
          fill: "ink"
        },
        {
          when: [
            "inTune"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    highEnd: {
      fill: "endLampDim",
      alpha: 0,
      on: [
        {
          when: [
            "readSharp",
            "k < max(1, floor(10 * (1 - away)))"
          ],
          alpha: 1
        },
        {
          when: [
            "readInTune"
          ],
          alpha: 1
        },
        {
          when: [
            "live",
            "readSharp",
            "k < max(1, floor(10 * (1 - away)))"
          ],
          fill: "trim3"
        },
        {
          when: [
            "inTune"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    high: {
      fill: "lampDim",
      alpha: 0,
      on: [
        {
          when: [
            "readSharp",
            "k + 4 < max(1, floor(10 * (1 - away)))"
          ],
          alpha: 1
        },
        {
          when: [
            "readInTune"
          ],
          alpha: 1
        },
        {
          when: [
            "live",
            "readSharp",
            "k + 4 < max(1, floor(10 * (1 - away)))"
          ],
          fill: "ink"
        },
        {
          when: [
            "inTune"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0.15,
        fade: 0.9
      }
    },
    zeroGap: {
      fill: "back"
    },
    zero: {
      fill: "trim2"
    },
    needle: {
      fill: "now"
    },
    needleGap: {
      fill: "none",
      stroke: "back",
      width: 2
    },
    pastLow: {
      fill: "now",
      alpha: 0,
      on: [
        {
          when: [
            "below"
          ],
          alpha: 1
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    pastHigh: {
      fill: "now",
      alpha: 0,
      on: [
        {
          when: [
            "above"
          ],
          alpha: 1
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    }
  },
  picture: {
    crop: {
      x: 36,
      y: 8,
      width: 288,
      height: 532
    },
    spill: [
      30,
      30,
      0
    ],
    layers: [
      {
        shapes: [
          {
            group: [
              {
                line: "rim",
                of: "head"
              },
              {
                line: "rimCover",
                of: "head"
              }
            ],
            inside: "head"
          },
          {
            path: "guide",
            d: [
              [
                "M",
                "centre",
                8
              ],
              [
                "V",
                "end.y"
              ]
            ]
          }
        ]
      },
      {
        per: "string",
        shapes: [
          {
            path: "guide",
            d: [
              [
                "M",
                "post.x - post.r - 9",
                "post.y"
              ],
              [
                "H",
                "post.x + post.r + 9"
              ],
              [
                "M",
                "post.x",
                "post.y - post.r - 9"
              ],
              [
                "V",
                "post.y + post.r + 9"
              ]
            ]
          }
        ]
      },
      {
        shapes: [
          {
            line: "fret",
            of: "frets"
          },
          {
            line: "outline",
            of: "headAndNeck"
          },
          {
            line: "nut",
            of: "nut",
            thick: 10,
            spare: 2,
            round: 3
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 0.5,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            dot: "post",
            x: "post.x",
            y: "post.y",
            r: "post.r + 2"
          },
          {
            dot: "inner",
            x: "post.x",
            y: "post.y",
            r: "post.r * .5"
          }
        ]
      },
      {
        per: "string",
        on: [
          "not chosen",
          "not suspected"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "string",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "suspected"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "maybe",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "chosen"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "now",
            size: 1,
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 0.5,
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            line: "sounding",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "chosen"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "core",
            of: "string"
          },
          {
            along: "head",
            at: 0.5,
            shapes: [
              {
                path: "buzz",
                d: [
                  [
                    "M",
                    -8,
                    4
                  ],
                  [
                    "L",
                    -8,
                    -4
                  ],
                  [
                    "M",
                    -4,
                    7
                  ],
                  [
                    "L",
                    -4,
                    -7
                  ],
                  [
                    "M",
                    0,
                    10
                  ],
                  [
                    "L",
                    0,
                    -10
                  ],
                  [
                    "M",
                    4,
                    7
                  ],
                  [
                    "L",
                    4,
                    -7
                  ],
                  [
                    "M",
                    8,
                    4
                  ],
                  [
                    "L",
                    8,
                    -4
                  ]
                ]
              }
            ]
          },
          {
            along: "neck",
            at: 0.3,
            shapes: [
              {
                path: "buzz",
                d: [
                  [
                    "M",
                    -8,
                    4
                  ],
                  [
                    "L",
                    -8,
                    -4
                  ],
                  [
                    "M",
                    -4,
                    7
                  ],
                  [
                    "L",
                    -4,
                    -7
                  ],
                  [
                    "M",
                    0,
                    10
                  ],
                  [
                    "L",
                    0,
                    -10
                  ],
                  [
                    "M",
                    4,
                    7
                  ],
                  [
                    "L",
                    4,
                    -7
                  ],
                  [
                    "M",
                    8,
                    4
                  ],
                  [
                    "L",
                    8,
                    -4
                  ]
                ]
              }
            ]
          },
          {
            along: "neck",
            at: 0.67,
            shapes: [
              {
                path: "buzz",
                d: [
                  [
                    "M",
                    -8,
                    4
                  ],
                  [
                    "L",
                    -8,
                    -4
                  ],
                  [
                    "M",
                    -4,
                    7
                  ],
                  [
                    "L",
                    -4,
                    -7
                  ],
                  [
                    "M",
                    0,
                    10
                  ],
                  [
                    "L",
                    0,
                    -10
                  ],
                  [
                    "M",
                    4,
                    7
                  ],
                  [
                    "L",
                    4,
                    -7
                  ],
                  [
                    "M",
                    8,
                    4
                  ],
                  [
                    "L",
                    8,
                    -4
                  ]
                ]
              }
            ]
          }
        ]
      },
      {
        per: "string",
        on: [
          "not chosen",
          "not done"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            dot: "mark",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            group: [
              {
                path: "shaft",
                d: [
                  [
                    "M",
                    14,
                    -7
                  ],
                  [
                    "H",
                    19
                  ],
                  [
                    "V",
                    7
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "M",
                    19,
                    -5
                  ],
                  [
                    "H",
                    25
                  ],
                  [
                    "M",
                    19,
                    5
                  ],
                  [
                    "H",
                    25
                  ]
                ]
              },
              {
                path: "knob",
                d: [
                  [
                    "M",
                    -12,
                    -19
                  ],
                  [
                    "H",
                    5
                  ],
                  [
                    "Q",
                    9,
                    -19,
                    10.5,
                    -15
                  ],
                  [
                    "L",
                    14.5,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    10.5,
                    15
                  ],
                  [
                    "Q",
                    9,
                    19,
                    5,
                    19
                  ],
                  [
                    "H",
                    -12
                  ],
                  [
                    "Q",
                    -25,
                    12,
                    -25,
                    0
                  ],
                  [
                    "Q",
                    -25,
                    -12,
                    -12,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle",
            scale: [
              1,
              "1 - .2 * inline"
            ]
          }
        ]
      },
      {
        per: "string",
        on: [
          "chosen",
          "not done"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "now",
            size: 1
          },
          {
            colour: "now",
            size: 0.5
          }
        ],
        shapes: [
          {
            dot: "ring",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            dot: "mark",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            group: [
              {
                path: "shaftChosen",
                d: [
                  [
                    "M",
                    14,
                    -7
                  ],
                  [
                    "H",
                    19
                  ],
                  [
                    "V",
                    7
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "M",
                    19,
                    -5
                  ],
                  [
                    "H",
                    25
                  ],
                  [
                    "M",
                    19,
                    5
                  ],
                  [
                    "H",
                    25
                  ]
                ]
              },
              {
                path: "knobChosen",
                d: [
                  [
                    "M",
                    -12,
                    -19
                  ],
                  [
                    "H",
                    5
                  ],
                  [
                    "Q",
                    9,
                    -19,
                    10.5,
                    -15
                  ],
                  [
                    "L",
                    14.5,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    10.5,
                    15
                  ],
                  [
                    "Q",
                    9,
                    19,
                    5,
                    19
                  ],
                  [
                    "H",
                    -12
                  ],
                  [
                    "Q",
                    -25,
                    12,
                    -25,
                    0
                  ],
                  [
                    "Q",
                    -25,
                    -12,
                    -12,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              },
              {
                path: "edgeChosen",
                d: [
                  [
                    "M",
                    -12,
                    -19
                  ],
                  [
                    "H",
                    5
                  ],
                  [
                    "Q",
                    9,
                    -19,
                    10.5,
                    -15
                  ],
                  [
                    "L",
                    14.5,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    10.5,
                    15
                  ],
                  [
                    "Q",
                    9,
                    19,
                    5,
                    19
                  ],
                  [
                    "H",
                    -12
                  ],
                  [
                    "Q",
                    -25,
                    12,
                    -25,
                    0
                  ],
                  [
                    "Q",
                    -25,
                    -12,
                    -12,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle",
            scale: [
              1,
              "1 - .2 * inline"
            ]
          }
        ]
      },
      {
        per: "string",
        on: [
          "done"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "doneGlow",
            size: 0.83,
            steady: !0
          }
        ],
        shapes: [
          {
            dot: "ring",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            dot: "mark",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            group: [
              {
                path: "shaftDone",
                d: [
                  [
                    "M",
                    14,
                    -7
                  ],
                  [
                    "H",
                    19
                  ],
                  [
                    "V",
                    7
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "M",
                    19,
                    -5
                  ],
                  [
                    "H",
                    25
                  ],
                  [
                    "M",
                    19,
                    5
                  ],
                  [
                    "H",
                    25
                  ]
                ]
              },
              {
                path: "knobDone",
                d: [
                  [
                    "M",
                    -12,
                    -19
                  ],
                  [
                    "H",
                    5
                  ],
                  [
                    "Q",
                    9,
                    -19,
                    10.5,
                    -15
                  ],
                  [
                    "L",
                    14.5,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    10.5,
                    15
                  ],
                  [
                    "Q",
                    9,
                    19,
                    5,
                    19
                  ],
                  [
                    "H",
                    -12
                  ],
                  [
                    "Q",
                    -25,
                    12,
                    -25,
                    0
                  ],
                  [
                    "Q",
                    -25,
                    -12,
                    -12,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              },
              {
                path: "edgeDone",
                d: [
                  [
                    "M",
                    -12,
                    -19
                  ],
                  [
                    "H",
                    5
                  ],
                  [
                    "Q",
                    9,
                    -19,
                    10.5,
                    -15
                  ],
                  [
                    "L",
                    14.5,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    10.5,
                    15
                  ],
                  [
                    "Q",
                    9,
                    19,
                    5,
                    19
                  ],
                  [
                    "H",
                    -12
                  ],
                  [
                    "Q",
                    -25,
                    12,
                    -25,
                    0
                  ],
                  [
                    "Q",
                    -25,
                    -12,
                    -12,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle",
            scale: [
              1,
              "1 - .2 * inline"
            ]
          },
          {
            path: "tick",
            d: [
              [
                "M",
                "peg.x + 5 * side - 16",
                "peg.y + .5"
              ],
              [
                "L",
                "peg.x + 5 * side - 12.5",
                "peg.y + 4.5"
              ],
              [
                "L",
                "peg.x + 5 * side - 6.5",
                "peg.y - 4.5"
              ]
            ]
          }
        ]
      }
    ],
    number: [
      {
        x: "peg.x + 5 * side",
        y: "peg.y + 6.5",
        room: 26,
        size: 19,
        weight: 600,
        ink: "pegInk",
        style: [
          "twoDigits"
        ],
        on: [
          {
            when: [
              "chosen"
            ],
            ink: "now"
          },
          {
            when: [
              "done"
            ],
            ink: "goodInk",
            x: "peg.x + 5 * side + 6"
          },
          {
            when: [
              "chosen",
              "live"
            ],
            ink: "noteInk"
          },
          {
            when: [
              "chosen",
              "checkPeg"
            ],
            ink: "noteInk"
          },
          {
            when: [
              "chosen",
              "done",
              "inTune"
            ],
            ink: "goodInk"
          }
        ],
        timing: {
          rise: 0.15,
          fade: 0.9
        }
      }
    ]
  },
  gauge: {
    space: {
      least: 166,
      most: 300,
      height: "full",
      wants: 220
    },
    side: "right",
    layers: [
      {
        shapes: [
          {
            rect: "nameBar",
            x: 100,
            y: "H - 175.2 - 18 * clamp(H - 350, 0, 1)",
            width: "max(0, W - 100)",
            height: 16.1
          },
          {
            rect: "box",
            x: 0,
            y: "H - 157.1 - 16 * clamp(H - 350, 0, 1)",
            width: "W",
            height: 38.2
          },
          {
            bar: [
              [
                3,
                "stripeA"
              ],
              [
                1,
                "stripeB"
              ],
              [
                4,
                "stripeC"
              ],
              [
                3,
                "stripeA"
              ]
            ],
            from: 0,
            to: "W + 3",
            y: "H - 130.9",
            thick: 4,
            gap: 3,
            gapFirst: !1,
            roundEnd: !1,
            when: [
              "H > 350"
            ]
          },
          {
            repeat: 20,
            shapes: [
              {
                rect: "lamp",
                x: "12 + k * (W - 24) / 20 + 1.5",
                y: "H - 101.4 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 3",
                height: 15
              },
              {
                rect: "lamp",
                x: "12 + k * (W - 24) / 20 + 1.5",
                y: "H - 75.4 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 3",
                height: 15
              }
            ]
          },
          {
            rect: "block",
            x: 0,
            y: "H - 39.9",
            width: 6,
            height: 39.9
          },
          {
            rect: "box",
            x: 6,
            y: "H - 39.9",
            width: "W - 6",
            height: 18.95
          },
          {
            rect: "box",
            x: 6,
            y: "H - 18.95",
            width: "W - 6",
            height: 18.95
          }
        ]
      },
      {
        glow: [
          {
            colour: "trim3",
            size: 0.415,
            when: [
              "live",
              "not inTune"
            ]
          },
          {
            colour: "tuned",
            size: 0.415,
            when: [
              "inTune"
            ]
          }
        ],
        shapes: [
          {
            repeat: 4,
            shapes: [
              {
                rect: "lowEnd",
                x: "12 + k * (W - 24) / 20 + 1",
                y: "H - 101.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "lowEnd",
                x: "12 + k * (W - 24) / 20 + 1",
                y: "H - 75.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "highEnd",
                x: "12 + (19 - k) * (W - 24) / 20 + 1",
                y: "H - 101.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "highEnd",
                x: "12 + (19 - k) * (W - 24) / 20 + 1",
                y: "H - 75.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              }
            ]
          }
        ]
      },
      {
        glow: [
          {
            colour: "ink",
            size: 0.415,
            when: [
              "live",
              "not inTune"
            ]
          },
          {
            colour: "tuned",
            size: 0.415,
            when: [
              "inTune"
            ]
          }
        ],
        shapes: [
          {
            repeat: 6,
            shapes: [
              {
                rect: "low",
                x: "12 + (k + 4) * (W - 24) / 20 + 1",
                y: "H - 101.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "low",
                x: "12 + (k + 4) * (W - 24) / 20 + 1",
                y: "H - 75.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "high",
                x: "12 + (19 - (k + 4)) * (W - 24) / 20 + 1",
                y: "H - 101.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              },
              {
                rect: "high",
                x: "12 + (19 - (k + 4)) * (W - 24) / 20 + 1",
                y: "H - 75.9 - 4 * clamp(H - 350, 0, 1)",
                width: "(W - 24) / 20 - 2",
                height: 16
              }
            ]
          }
        ]
      },
      {
        shapes: [
          {
            rect: "block",
            x: 12,
            y: "H - 82.9 - 4 * clamp(H - 350, 0, 1)",
            width: "W - 24",
            height: 4
          },
          {
            rect: "zeroGap",
            x: "W / 2 - 5",
            y: "H - 104.9 - 4 * clamp(H - 350, 0, 1)",
            width: 10,
            height: 48
          },
          {
            rect: "zero",
            x: "W / 2 - 3",
            y: "H - 102.9 - 4 * clamp(H - 350, 0, 1)",
            width: 6,
            height: 44
          }
        ]
      },
      {
        on: [
          "read"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            needle: [
              {
                rect: "needle",
                x: "W / 2 - 1",
                y: "H - 103.9 - 4 * clamp(H - 350, 0, 1)",
                width: 2,
                height: 49
              }
            ],
            slide: [
              "(W - 24) / 2",
              0
            ]
          }
        ]
      },
      {
        on: [
          "read"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "now",
            size: 0.5
          }
        ],
        shapes: [
          {
            needle: [
              {
                rect: "needle",
                x: "W / 2 - 6",
                y: "H - 86.9 - 4 * clamp(H - 350, 0, 1)",
                width: 12,
                height: 12
              }
            ],
            slide: [
              "(W - 24) / 2",
              0
            ]
          }
        ]
      },
      {
        on: [
          "read"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            needle: [
              {
                rect: "needleGap",
                x: "W / 2 - 7",
                y: "H - 87.9 - 4 * clamp(H - 350, 0, 1)",
                width: 14,
                height: 14
              }
            ],
            slide: [
              "(W - 24) / 2",
              0
            ]
          },
          {
            path: "pastLow",
            d: [
              [
                "M",
                9,
                "H - 73.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "L",
                1,
                "H - 67.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "L",
                9,
                "H - 61.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "Z"
              ]
            ]
          },
          {
            path: "pastHigh",
            d: [
              [
                "M",
                "W - 9",
                "H - 73.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "L",
                "W - 1",
                "H - 67.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "L",
                "W - 9",
                "H - 61.9 - 4 * clamp(H - 350, 0, 1)"
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      }
    ],
    words: {
      note: {
        at: "string",
        ink: "ink",
        size: 13,
        weight: 600
      },
      heardNote: {
        x: "W - 6",
        y: "H - 26.2",
        room: 24,
        size: 13,
        weight: 600,
        ink: "ink",
        align: "end"
      },
      reading: {
        x: 6,
        y: "H - 141.5 - 16 * clamp(H - 350, 0, 1)",
        room: "W - 12",
        size: 14,
        weight: 600,
        ink: "now",
        align: "start"
      },
      age: {
        x: 6,
        y: "H - 125.4 - 16 * clamp(H - 350, 0, 1)",
        room: "W - 12",
        size: 14,
        weight: 600,
        ink: "now",
        align: "start"
      },
      cents: {
        x: "W / 2",
        y: "H - 44.9 - 2 * clamp(H - 350, 0, 1)",
        room: 72,
        size: 15,
        weight: 600,
        ink: "now",
        style: [
          "brackets"
        ],
        slide: {
          by: "(W - 24) / 2",
          least: 36,
          most: "W - 36"
        }
      },
      heardHz: {
        x: 12,
        y: "H - 26.2",
        room: "W - 42",
        size: 13,
        weight: 600,
        ink: "ink",
        align: "start"
      },
      targetHz: {
        x: 12,
        y: "H - 5.25",
        room: "W - 18",
        size: 13,
        weight: 600,
        ink: "ink",
        align: "start"
      },
      gaugeName: {
        x: 0,
        y: "H - 162.6 - 18 * clamp(H - 350, 0, 1)",
        room: 94,
        size: 14,
        weight: 600,
        ink: "trim2",
        align: "start"
      },
      low: {
        x: 13,
        y: "H - 106.1 - 6 * clamp(H - 350, 0, 1)",
        room: 26,
        size: 12,
        weight: 600,
        ink: "ink"
      },
      lowQuarter: {
        x: "12 + (W - 24) / 4",
        y: "H - 106.1 - 6 * clamp(H - 350, 0, 1)",
        room: 24,
        size: 12,
        weight: 600,
        ink: "ink"
      },
      middle: {
        x: "W / 2",
        y: "H - 106.1 - 6 * clamp(H - 350, 0, 1)",
        room: 24,
        size: 12,
        weight: 600,
        ink: "ink",
        style: [
          "brackets"
        ]
      },
      highQuarter: {
        x: "W - 12 - (W - 24) / 4",
        y: "H - 106.1 - 6 * clamp(H - 350, 0, 1)",
        room: 24,
        size: 12,
        weight: 600,
        ink: "ink"
      },
      high: {
        x: "W - 13",
        y: "H - 106.1 - 6 * clamp(H - 350, 0, 1)",
        room: 26,
        size: 12,
        weight: 600,
        ink: "ink"
      }
    }
  },
  page: {
    caption: {
      ink: "ink",
      size: 19,
      weight: 600,
      on: [
        {
          when: [
            "finished"
          ],
          ink: "tuned"
        }
      ],
      long: {
        over: 60,
        size: 14.5
      }
    },
    advice: {
      ink: "ink",
      size: 16,
      weight: 600,
      on: [
        {
          when: [
            "not live"
          ],
          alpha: 0.65
        }
      ]
    },
    count: {
      ink: "soft",
      size: 17,
      weight: 600
    },
    string: {
      ink: "ink",
      size: 13,
      weight: 600,
      style: [
        "twoDigits"
      ]
    },
    strung: {
      ink: "ink",
      size: 16,
      weight: 600
    }
  },
  arrange: {
    header: "bar",
    advice: "end",
    menu: "fill",
    stageLeast: 330
  },
  buttons: {
    menu: {
      ink: "core",
      size: {
        least: 14.5,
        percent: 4.1,
        most: 22
      },
      weight: 600
    },
    start: {
      fill: "accent",
      ink: "noteInk",
      size: 18,
      weight: 600
    },
    again: {
      fill: "soft",
      ink: "noteInk",
      size: 18,
      weight: 600
    }
  },
  margins: {
    page: [
      -8,
      -8,
      0,
      -8
    ],
    header: [
      0,
      0,
      16,
      44
    ],
    advice: [
      0,
      18,
      0,
      0
    ],
    stage: [
      0,
      2,
      0,
      22
    ],
    footer: [
      16,
      24,
      16,
      24
    ]
  },
  panels: {
    menu: {
      corner: {
        kind: "round",
        size: 0
      },
      fill: "panel"
    },
    string: {
      corner: {
        kind: "round",
        size: 0
      },
      fill: "panel"
    }
  },
  frame: {
    paints: {
      trim: {
        fill: "trim"
      },
      second: {
        fill: "trim2"
      },
      third: {
        fill: "trim3"
      },
      ink: {
        fill: "ink"
      },
      black: {
        fill: "back"
      },
      half: {
        fill: "stripe"
      },
      first: {
        fill: "core"
      },
      other: {
        fill: "soft"
      }
    },
    values: {
      headBars: "header.x + 22 + .22 * (header.width - 22)",
      blockFrom: "max(header.x + 44, menu.right + 4 * clamp(menu.width, 0, 1))",
      left: "stage.x - 22",
      beside: "clamp(header.x - stage.right, 0, 1)",
      top: "(header.bottom + 6) * (1 - beside) + stage.y * beside",
      adviceEnd: "stage.right - 18 - (advice.width + 4 * clamp(advice.width, 0, 1)) * (1 - beside)",
      footLeft: "footer.x + 38",
      footRight: "footer.right - 38",
      part: "(footer.width - 88) / 11"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              path: "trim",
              d: [
                [
                  "M",
                  "header.x",
                  "header.y + 30"
                ],
                [
                  "V",
                  "header.y + 24"
                ],
                [
                  "A",
                  24,
                  24,
                  0,
                  0,
                  1,
                  "header.x + 24",
                  "header.y"
                ],
                [
                  "H",
                  "header.x + 44"
                ],
                [
                  "V",
                  "header.y + 18"
                ],
                [
                  "H",
                  "header.x + 24"
                ],
                [
                  "A",
                  8,
                  6,
                  0,
                  0,
                  0,
                  "header.x + 16",
                  "header.y + 24"
                ],
                [
                  "V",
                  "header.y + 30"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              path: "trim",
              d: [
                [
                  "M",
                  "count.right + 4",
                  "header.y"
                ],
                [
                  "H",
                  "header.right - 9"
                ],
                [
                  "A",
                  9,
                  9,
                  0,
                  0,
                  1,
                  "header.right",
                  "header.y + 9"
                ],
                [
                  "A",
                  9,
                  9,
                  0,
                  0,
                  1,
                  "header.right - 9",
                  "header.y + 18"
                ],
                [
                  "H",
                  "count.right + 4"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              path: "first",
              d: [
                [
                  "M",
                  "header.x + 40",
                  "header.y + 26"
                ],
                [
                  "V",
                  "header.y + 70"
                ],
                [
                  "A",
                  18,
                  18,
                  0,
                  0,
                  1,
                  "header.x + 22",
                  "header.y + 52"
                ],
                [
                  "V",
                  "header.y + 44"
                ],
                [
                  "A",
                  18,
                  18,
                  0,
                  0,
                  1,
                  "header.x + 40",
                  "header.y + 26"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              rect: "first",
              x: "blockFrom",
              y: "header.y + 26",
              width: "max(0, string.x - 4 - blockFrom)",
              height: 44
            },
            {
              path: "second",
              d: [
                [
                  "M",
                  "header.x",
                  "header.y + 34"
                ],
                [
                  "V",
                  "header.y + 86 - 24"
                ],
                [
                  "A",
                  24,
                  24,
                  0,
                  0,
                  0,
                  "header.x + 24",
                  "header.y + 86"
                ],
                [
                  "H",
                  "header.x + .22 * header.width + 13"
                ],
                [
                  "V",
                  "header.y + 86 - 8"
                ],
                [
                  "H",
                  "header.x + 24"
                ],
                [
                  "A",
                  8,
                  16,
                  0,
                  0,
                  1,
                  "header.x + 16",
                  "header.y + 86 - 24"
                ],
                [
                  "V",
                  "header.y + 34"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              bar: [
                [
                  3,
                  "other"
                ],
                [
                  5,
                  "ink"
                ]
              ],
              from: "headBars",
              to: "header.right - 14",
              y: "header.y + 78",
              thick: 8,
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              rect: "second",
              x: "header.right - 14",
              y: "header.y + 78",
              width: 14,
              height: 8
            },
            {
              path: "second",
              d: [
                [
                  "M",
                  "left",
                  "top + 54"
                ],
                [
                  "V",
                  "top + 24"
                ],
                [
                  "A",
                  24,
                  24,
                  0,
                  0,
                  1,
                  "left + 24",
                  "top"
                ],
                [
                  "H",
                  "left + 44"
                ],
                [
                  "V",
                  "top + 9"
                ],
                [
                  "H",
                  "left + 24"
                ],
                [
                  "A",
                  8,
                  15,
                  0,
                  0,
                  0,
                  "left + 16",
                  "top + 24"
                ],
                [
                  "V",
                  "top + 54"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              rect: "trim",
              x: "left",
              y: "top + 58",
              width: 16,
              height: "stage.bottom - top - 58"
            },
            {
              rect: "third",
              x: "left + 48",
              y: "top",
              width: "max(8, adviceEnd - left - 48)",
              height: 9
            },
            {
              rect: "third",
              x: "stage.right - 14",
              y: "top",
              width: 14,
              height: 9
            },
            {
              path: "first",
              d: [
                [
                  "M",
                  "footer.x",
                  "footer.y + 38"
                ],
                [
                  "V",
                  "footer.y"
                ],
                [
                  "H",
                  "footer.x + 34"
                ],
                [
                  "V",
                  "footer.y + 10"
                ],
                [
                  "H",
                  "footer.x + 16"
                ],
                [
                  "V",
                  "footer.y + 38"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              path: "first",
              d: [
                [
                  "M",
                  "footer.right",
                  "footer.y + 38"
                ],
                [
                  "V",
                  "footer.y + 20"
                ],
                [
                  "A",
                  20,
                  20,
                  0,
                  0,
                  0,
                  "footer.right - 20",
                  "footer.y"
                ],
                [
                  "H",
                  "footer.right - 34"
                ],
                [
                  "V",
                  "footer.y + 10"
                ],
                [
                  "H",
                  "footer.right - 20"
                ],
                [
                  "A",
                  4,
                  10,
                  0,
                  0,
                  1,
                  "footer.right - 16",
                  "footer.y + 20"
                ],
                [
                  "V",
                  "footer.y + 38"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              path: "second",
              d: [
                [
                  "M",
                  "footer.x",
                  "footer.y + 42"
                ],
                [
                  "V",
                  "footer.bottom - 20"
                ],
                [
                  "A",
                  20,
                  20,
                  0,
                  0,
                  0,
                  "footer.x + 20",
                  "footer.bottom"
                ],
                [
                  "H",
                  "footer.x + 34"
                ],
                [
                  "V",
                  "footer.bottom - 10"
                ],
                [
                  "H",
                  "footer.x + 20"
                ],
                [
                  "A",
                  4,
                  10,
                  0,
                  0,
                  1,
                  "footer.x + 16",
                  "footer.bottom - 20"
                ],
                [
                  "V",
                  "footer.y + 42"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              path: "second",
              d: [
                [
                  "M",
                  "footer.right",
                  "footer.y + 42"
                ],
                [
                  "V",
                  "footer.bottom - 20"
                ],
                [
                  "A",
                  20,
                  20,
                  0,
                  0,
                  1,
                  "footer.right - 20",
                  "footer.bottom"
                ],
                [
                  "H",
                  "footer.right - 34"
                ],
                [
                  "V",
                  "footer.bottom - 10"
                ],
                [
                  "H",
                  "footer.right - 20"
                ],
                [
                  "A",
                  4,
                  10,
                  0,
                  0,
                  0,
                  "footer.right - 16",
                  "footer.bottom - 20"
                ],
                [
                  "V",
                  "footer.y + 42"
                ],
                [
                  "Z"
                ]
              ]
            },
            {
              bar: [
                [
                  3,
                  "ink"
                ],
                [
                  3,
                  "other"
                ],
                [
                  2,
                  "trim"
                ]
              ],
              from: "footLeft",
              to: "footRight - 3 * part",
              y: "footer.y",
              thick: 10,
              gap: 4,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              rect: "trim",
              x: "footRight - 3 * part",
              y: "footer.y",
              width: "3 * part",
              height: 3.5
            },
            {
              rect: "black",
              x: "footRight - 3 * part",
              y: "footer.y + 3.5",
              width: "3 * part",
              height: 2
            },
            {
              rect: "half",
              x: "footRight - 3 * part",
              y: "footer.y + 5.5",
              width: "3 * part",
              height: 4.5
            },
            {
              rect: "trim",
              x: "footLeft",
              y: "footer.bottom - 10",
              width: "footRight - footLeft",
              height: 10
            }
          ]
        }
      }
    ]
  }
};

// looks/headstock/theme.json
var theme_default2 = {
  name: "Minimal",
  menuOrder: 0,
  tuner: {
    view: "headstock"
  },
  theme: {
    colours: {
      back: "#0f141c",
      panel: "#1d2833",
      shadow: "#000000",
      ink: "#f2f5f8",
      soft: "#aab5bf",
      quiet: "#7d8894",
      bright: "#f2f5f8",
      core: "#f2f5f8",
      line: "#c9d1d9",
      faint: "#7d8894",
      edge: "#4a5a69",
      note: "#f5a94a",
      sharp: "#ff6b63",
      good: "#5fe08f",
      ask: "#a9b8ff",
      noteInk: "#2a1602",
      goodInk: "#08240f",
      accent: "#5fe08f",
      play: "#f2f5f8",
      focus: "#8fc7ff",
      bandEarly: "#8971e0",
      bandRight: "#00a0b0",
      bandLate: "#c27bb4",
      string1: "#1d2833",
      string2: "#1d2833",
      string3: "#1d2833",
      string4: "#1d2833",
      string5: "#1d2833",
      string6: "#1d2833",
      tabInk: "#aab5bf",
      stateNew: "#1d2833",
      stateOther: "#1d2833",
      stateAlready: "#1d2833",
      stateBroken: "#1d2833",
      stateInk: "#f2f5f8",
      trim: "#7d8894",
      trim2: "#aab5bf",
      trim3: "#f5a94a",
      addYes: "#5fe08f",
      addNo: "#7d8894",
      wash1: "#0f141c",
      wash2: "#0f141c",
      gridColour: "#4a5a69",
      button1: "none",
      button2: "none",
      button3: "none",
      buttonInk: "#f2f5f8",
      buttonEdge: "#4a5a69",
      buttonGlow: "none",
      chipFill: "none",
      chipInk: "#f5a94a",
      chipEdge: "#f5a94a",
      title: "#f2f5f8",
      titleGlow: "none"
    },
    font: "system",
    smallFont: "system",
    letters: "none",
    glow: 6,
    round: 14,
    pressRound: "pill",
    texture: "none",
    film: "none",
    strip: "none",
    buttonRound: "pill"
  }
};

// looks/headstock/game.json
var game_default2 = {
  room: "none",
  tab: "box",
  regions: {
    fill: {
      sides: 0.18,
      right: 0.25
    },
    lines: {
      width: 2,
      dash: "none",
      strength: 1
    },
    fade: "none",
    light: "none",
    words: "spread"
  },
  playLine: {
    width: 5,
    glow: "look"
  },
  barLines: {
    width: 2,
    strength: 0.55
  },
  noteRound: 7,
  verdictRound: "pill",
  frame: null
};

// looks/headstock/addlist.json
var addlist_default2 = {
  rows: {
    row: {
      corner: "square",
      gap: 0,
      padding: 0,
      fill: "none",
      edge: "none",
      brackets: "none"
    },
    cap: {
      side: "first",
      width: 76,
      fill: "state",
      corner: "round",
      padding: [
        8,
        4
      ],
      number: {
        size: 24,
        brackets: "none"
      }
    },
    panel: {
      fill: "tint",
      corner: "round",
      padding: [
        10,
        16
      ]
    },
    tint: 14,
    warning: "none"
  },
  buttons: {
    kind: "page"
  }
};

// looks/headstock/home.json
var home_default2 = {};

// looks/headstock/settings.json
var settings_default2 = {};

// looks/headstock/controls.json
var controls_default2 = {
  focus: {
    colour: "good",
    width: 3,
    offset: 2,
    shape: "ring"
  },
  settings: {
    kind: "outlined",
    edge: "edge",
    ink: "ink",
    gear: "ink"
  }
};

// looks/headstock/tuner.json
var tuner_default2 = {
  colours: {
    adviceInk: {
      of: "bright",
      into: "soft",
      part: 35
    },
    ringFill: {
      of: "now",
      into: "transparent",
      part: 14
    },
    numberChosen: {
      of: "now",
      into: "bright",
      part: 18
    },
    filled: {
      of: "tuned",
      into: "edge",
      part: 65
    },
    doneGlow: {
      of: "tuned",
      into: "back",
      part: 60
    },
    oldLine: {
      of: "faint",
      into: "soft",
      part: 65
    },
    tagFill: {
      of: "faint",
      into: "panel",
      part: 10
    },
    tagInk: {
      of: "ink",
      into: "soft",
      part: 20
    },
    pillFill: {
      of: "now",
      into: "back",
      part: 22
    }
  },
  tones: {
    idle: {
      now: "line",
      glow: 0
    }
  },
  timing: {
    rise: 0.15,
    fade: 0.9
  },
  paints: {
    outline: {
      fill: "none",
      stroke: "line",
      width: 2,
      caps: "round"
    },
    nut: {
      fill: "back",
      stroke: "line",
      width: 2,
      caps: "round"
    },
    fret: {
      fill: "none",
      stroke: "faint",
      width: 1.5,
      caps: "round"
    },
    dot: {
      fill: "faint"
    },
    string: {
      fill: "none",
      stroke: "faint",
      width: 1.5,
      caps: "round"
    },
    maybe: {
      fill: "none",
      stroke: "bright",
      width: 3,
      caps: "round",
      dash: [
        7,
        6
      ]
    },
    sounding: {
      fill: "none",
      stroke: "now",
      width: 3,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          width: 4.5
        }
      ]
    },
    ring: {
      fill: "none",
      stroke: "none",
      width: 2,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "ringFill",
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1,
          width: 5
        }
      ]
    },
    mark: {
      fill: "none",
      stroke: "none",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "bright",
          dash: [
            5,
            5
          ]
        },
        {
          when: [
            "focused"
          ],
          stroke: "focus"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    post: {
      fill: "back",
      stroke: "faint",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "bright"
        },
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    inner: {
      fill: "back",
      stroke: "faint",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "bright"
        },
        {
          when: [
            "chosen"
          ],
          fill: "now",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "none",
          stroke: "none"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    innerDone: {
      fill: "none",
      stroke: "none",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "done"
          ],
          fill: "filled",
          stroke: "filled"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    tick: {
      fill: "none",
      stroke: "none",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "done"
          ],
          stroke: "goodInk"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    knob: {
      fill: "back",
      stroke: "line",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "bright"
        },
        {
          when: [
            "chosen"
          ],
          fill: "none",
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "not live",
            "not checkPeg",
            "not done"
          ],
          dash: [
            3.5,
            3.5
          ]
        },
        {
          when: [
            "done"
          ],
          fill: "filled",
          stroke: "filled"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    old: {
      fill: "none",
      stroke: "oldLine",
      width: 1.3,
      caps: "round",
      dash: [
        4,
        4
      ],
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0
        }
      ]
    },
    oldNeedle: {
      fill: "none",
      stroke: "oldLine",
      width: 1.3,
      caps: "round",
      dash: [
        4,
        4
      ],
      on: [
        {
          when: [
            "not read"
          ],
          alpha: 0
        },
        {
          when: [
            "live"
          ],
          alpha: 0
        }
      ]
    },
    oldPastHigh: {
      fill: "none",
      stroke: "oldLine",
      width: 1.3,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "above"
          ],
          alpha: 1
        },
        {
          when: [
            "live"
          ],
          alpha: 0
        }
      ]
    },
    oldPastLow: {
      fill: "none",
      stroke: "oldLine",
      width: 1.3,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "below"
          ],
          alpha: 1
        },
        {
          when: [
            "live"
          ],
          alpha: 0
        }
      ]
    },
    tag: {
      fill: "tagFill",
      on: [
        {
          when: [
            "not read"
          ],
          alpha: 0
        },
        {
          when: [
            "live"
          ],
          alpha: 0
        }
      ],
      timing: {
        rise: 0,
        fade: 0.4,
        wait: 0.6
      }
    },
    arc: {
      fill: "none",
      stroke: "now",
      width: 7,
      caps: "round"
    },
    lit: {
      fill: "none",
      stroke: "now",
      width: 2,
      caps: "round"
    },
    needle: {
      fill: "now",
      stroke: "now",
      width: 2,
      caps: "round"
    },
    pastHigh: {
      fill: "none",
      stroke: "now",
      width: 2,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "above"
          ],
          alpha: 1
        }
      ]
    },
    pastLow: {
      fill: "none",
      stroke: "now",
      width: 2,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "below"
          ],
          alpha: 1
        }
      ]
    },
    waves: {
      fill: "none",
      stroke: "now",
      width: 1.6,
      caps: "round",
      alpha: 0.9,
      pulse: {
        when: [
          "live"
        ],
        from: 0.25,
        to: 0.9,
        seconds: 1
      }
    },
    pill: {
      fill: "pillFill",
      stroke: "now",
      width: 1.5,
      caps: "round"
    }
  },
  picture: {
    crop: {
      x: 0,
      y: 0,
      width: 360,
      height: 560
    },
    layers: [
      {
        shapes: [
          {
            line: "outline",
            of: "head"
          },
          {
            line: "outline",
            of: "neck"
          },
          {
            line: "fret",
            of: "frets"
          },
          {
            dot: "dot",
            x: "centre",
            y: 515,
            r: 5
          },
          {
            line: "nut",
            of: "nut",
            thick: 12,
            spare: 2,
            round: 3
          }
        ]
      },
      {
        per: "string",
        on: [
          "not chosen",
          "not suspected"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "string",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "suspected"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "maybe",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "chosen"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        raise: [
          "chosen"
        ],
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ]
          }
        ],
        shapes: [
          {
            line: "sounding",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ]
          }
        ],
        shapes: [
          {
            dot: "ring",
            x: "peg.x",
            y: "peg.y",
            r: 20
          },
          {
            dot: "mark",
            x: "peg.x",
            y: "peg.y",
            r: 20
          },
          {
            dot: "post",
            x: "post.x",
            y: "post.y",
            r: "post.r"
          },
          {
            dot: "inner",
            x: "post.x",
            y: "post.y",
            r: ".55 * post.r"
          },
          {
            dot: "innerDone",
            x: "post.x",
            y: "post.y",
            r: 7
          },
          {
            path: "tick",
            d: [
              [
                "M",
                "post.x - 3.4",
                "post.y + .2"
              ],
              [
                "L",
                "post.x - 1",
                "post.y + 2.8"
              ],
              [
                "L",
                "post.x + 3.4",
                "post.y - 2.4"
              ]
            ]
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "doneGlow",
            size: 0.67,
            when: [
              "done"
            ],
            steady: !0
          },
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ]
          }
        ],
        shapes: [
          {
            group: [
              {
                path: "knob",
                d: [
                  [
                    "M",
                    -9,
                    -12
                  ],
                  [
                    "Q",
                    -13,
                    0,
                    -9,
                    12
                  ],
                  [
                    "Q",
                    -2,
                    15,
                    5,
                    11
                  ],
                  [
                    "L",
                    9,
                    5
                  ],
                  [
                    "V",
                    -5
                  ],
                  [
                    "L",
                    5,
                    -11
                  ],
                  [
                    "Q",
                    -2,
                    -15,
                    -9,
                    -12
                  ],
                  [
                    "Z"
                  ],
                  [
                    "M",
                    9,
                    -4
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "V",
                    4
                  ],
                  [
                    "H",
                    9
                  ],
                  [
                    "M",
                    14,
                    -3
                  ],
                  [
                    "H",
                    23
                  ],
                  [
                    "M",
                    14,
                    3
                  ],
                  [
                    "H",
                    23
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle"
          }
        ]
      }
    ],
    number: [
      {
        x: "peg.x + 2 * side",
        y: "peg.y + 5",
        room: 18,
        size: 13,
        weight: 600,
        ink: "soft",
        on: [
          {
            when: [
              "chosen"
            ],
            ink: "numberChosen"
          },
          {
            when: [
              "done"
            ],
            ink: "goodInk"
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: {
          colour: "now",
          size: 1,
          when: [
            "chosen",
            "not done"
          ]
        }
      }
    ]
  },
  gauge: {
    space: "picture",
    side: "chosen",
    layers: [
      {
        per: "side",
        shapes: [
          {
            fan: "old",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                1,
                83
              ],
              [
                "A",
                -1,
                83
              ],
              [
                "M",
                1,
                77
              ],
              [
                "A",
                -1,
                77
              ]
            ]
          },
          {
            repeat: 13,
            shapes: [
              {
                fan: "old",
                x: "centre + 74 * d",
                y: 452,
                spread: 60,
                d: [
                  [
                    "M",
                    "(k - 6) / 6",
                    80
                  ],
                  [
                    "L",
                    "(k - 6) / 6",
                    "73 - 8 * (1 - min(1, k - 3 * floor(k / 3)))"
                  ]
                ]
              }
            ]
          },
          {
            needle: [
              {
                path: "oldNeedle",
                d: [
                  [
                    "M",
                    "centre + 74 * d",
                    448
                  ],
                  [
                    "L",
                    "centre + 132 * d",
                    451
                  ],
                  [
                    "V",
                    453
                  ],
                  [
                    "L",
                    "centre + 74 * d",
                    456
                  ],
                  [
                    "Z"
                  ]
                ]
              },
              {
                dot: "oldNeedle",
                x: "centre + 74 * d",
                y: 452,
                r: 5.5
              }
            ],
            about: [
              "centre + 74 * d",
              452
            ],
            turn: "-60 * d"
          },
          {
            fan: "oldPastHigh",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                1.1,
                75
              ],
              [
                "L",
                1.18,
                80
              ],
              [
                "L",
                1.1,
                85
              ]
            ]
          },
          {
            fan: "oldPastLow",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                -1.1,
                75
              ],
              [
                "L",
                -1.18,
                80
              ],
              [
                "L",
                -1.1,
                85
              ]
            ]
          },
          {
            rect: "tag",
            x: "centre + 118 * d - 58",
            y: 352,
            width: 116,
            height: 15,
            round: 4
          }
        ]
      },
      {
        per: "side",
        on: [
          "live"
        ],
        glow: [
          {
            colour: "now",
            size: 1
          }
        ],
        shapes: [
          {
            fan: "arc",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                1,
                80
              ],
              [
                "A",
                -1,
                80
              ]
            ]
          },
          {
            repeat: 13,
            shapes: [
              {
                fan: "lit",
                x: "centre + 74 * d",
                y: 452,
                spread: 60,
                d: [
                  [
                    "M",
                    "(k - 6) / 6",
                    80
                  ],
                  [
                    "L",
                    "(k - 6) / 6",
                    "73 - 8 * (1 - min(1, k - 3 * floor(k / 3)))"
                  ]
                ]
              }
            ]
          },
          {
            needle: [
              {
                path: "needle",
                d: [
                  [
                    "M",
                    "centre + 74 * d",
                    448
                  ],
                  [
                    "L",
                    "centre + 132 * d",
                    451
                  ],
                  [
                    "V",
                    453
                  ],
                  [
                    "L",
                    "centre + 74 * d",
                    456
                  ],
                  [
                    "Z"
                  ]
                ]
              },
              {
                dot: "needle",
                x: "centre + 74 * d",
                y: 452,
                r: 5.5
              }
            ],
            about: [
              "centre + 74 * d",
              452
            ],
            turn: "-60 * d"
          },
          {
            fan: "pastHigh",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                1.1,
                75
              ],
              [
                "L",
                1.18,
                80
              ],
              [
                "L",
                1.1,
                85
              ]
            ]
          },
          {
            fan: "pastLow",
            x: "centre + 74 * d",
            y: 452,
            spread: 60,
            d: [
              [
                "M",
                -1.1,
                75
              ],
              [
                "L",
                -1.18,
                80
              ],
              [
                "L",
                -1.1,
                85
              ]
            ]
          },
          {
            repeat: 3,
            shapes: [
              {
                path: "waves",
                d: [
                  [
                    "M",
                    "centre + 118 * d + (18 + 5 * k)",
                    "316 - 2 * k"
                  ],
                  [
                    "Q",
                    "centre + 118 * d + (22 + 6 * k)",
                    321,
                    "centre + 118 * d + (18 + 5 * k)",
                    "326 + 2 * k"
                  ],
                  [
                    "M",
                    "centre + 118 * d - (18 + 5 * k)",
                    "316 - 2 * k"
                  ],
                  [
                    "Q",
                    "centre + 118 * d - (22 + 6 * k)",
                    321,
                    "centre + 118 * d - (18 + 5 * k)",
                    "326 + 2 * k"
                  ]
                ]
              }
            ]
          },
          {
            path: "pill",
            d: [
              [
                "M",
                "centre + 118 * d - 50",
                336
              ],
              [
                "H",
                "centre + 118 * d + 50"
              ],
              [
                "A",
                11,
                11,
                0,
                0,
                1,
                "centre + 118 * d + 50",
                358
              ],
              [
                "H",
                "centre + 118 * d + 6"
              ],
              [
                "L",
                "centre + 118 * d",
                365
              ],
              [
                "L",
                "centre + 118 * d - 6",
                358
              ],
              [
                "H",
                "centre + 118 * d - 50"
              ],
              [
                "A",
                11,
                11,
                0,
                0,
                1,
                "centre + 118 * d - 50",
                336
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      }
    ],
    words: {
      note: {
        x: "centre + 118 * d",
        y: 327,
        room: 36,
        size: 20,
        weight: 650,
        ink: "now",
        octave: {
          size: 13,
          drop: 3
        },
        glow: {
          colour: "now",
          size: 1
        }
      },
      heardNote: {
        x: "centre + 83 * d",
        y: 398,
        room: 40,
        size: 15,
        weight: 650,
        ink: "soft",
        on: [
          {
            when: [
              "live"
            ],
            ink: "now"
          }
        ],
        octave: {
          size: 12,
          drop: 2
        },
        when: [
          "anotherNote"
        ]
      },
      reading: {
        x: "centre + 118 * d",
        y: 346,
        room: 112,
        size: 12,
        weight: 500,
        ink: "soft",
        on: [
          {
            when: [
              "live"
            ],
            ink: "now",
            weight: 700,
            y: 352
          },
          {
            when: [
              "checkPeg"
            ],
            ink: "now",
            weight: 700
          }
        ],
        timing: {
          rise: 0,
          fade: 0.4,
          wait: 0.6
        },
        glow: {
          colour: "now",
          size: 1
        }
      },
      age: {
        x: "centre + 118 * d",
        y: 363,
        room: 113,
        size: 11.8,
        weight: 600,
        ink: "tagInk",
        on: [
          {
            when: [
              "live"
            ],
            y: 303
          }
        ],
        timing: {
          rise: 0,
          fade: 0.4,
          wait: 0.6
        },
        spacing: 0.04
      },
      cents: {
        x: "centre + 83 * d",
        y: 514,
        room: 42,
        size: 12,
        weight: 700,
        ink: "soft",
        on: [
          {
            when: [
              "live"
            ],
            ink: "now"
          }
        ]
      },
      heardHz: {
        x: "centre + 118 * d",
        y: 542,
        room: 104,
        size: 12,
        weight: 500,
        ink: "soft"
      },
      targetHz: {
        x: "centre + 118 * d",
        y: 556,
        room: 104,
        size: 12,
        weight: 500,
        ink: "soft"
      }
    }
  },
  page: {
    caption: {
      ink: "ink",
      size: 19.2,
      weight: 600,
      on: [
        {
          when: [
            "finished"
          ],
          ink: "tuned"
        }
      ]
    },
    advice: {
      ink: "adviceInk",
      size: 16,
      on: [
        {
          when: [
            "not live"
          ],
          alpha: 0.6
        }
      ]
    },
    count: {
      ink: "soft",
      size: 14
    },
    string: {
      ink: "soft",
      size: 14
    },
    strung: {
      ink: "ink",
      size: 16
    }
  },
  frame: null,
  arrange: {
    header: "under",
    stageLeast: 360
  }
};

// looks/neon/theme.json
var theme_default3 = {
  name: "Neon",
  menuOrder: 3,
  tuner: {
    view: "neon"
  },
  theme: {
    colours: {
      back: "#02060e",
      panel: "#0a2231",
      shadow: "#000000",
      ink: "#e8f8ff",
      soft: "#8cc9e2",
      quiet: "#7d8894",
      bright: "#ffffff",
      core: "#ff4d00",
      line: "#6fcbe6",
      faint: "#7398ad",
      edge: "#5b93ab",
      note: "#ff9a2e",
      sharp: "#ff6d7c",
      good: "#2fe58a",
      ask: "#bda6ff",
      noteInk: "#1d0d00",
      goodInk: "#02180d",
      accent: "#45d5f7",
      play: "#45d5f7",
      focus: "#8fc7ff",
      bandEarly: "#5580ff",
      bandRight: "#c46bff",
      bandLate: "#ffe03a",
      string1: "#5fd8f0",
      string2: "#ffe14d",
      string3: "#c0c0d8",
      string4: "#ffc8a0",
      string5: "#ff8fd0",
      string6: "#a0e8c8",
      tabInk: "#1d0d00",
      stateNew: "#45d5f7",
      stateOther: "#ffc8a0",
      stateAlready: "#bda6ff",
      stateBroken: "#ff6d7c",
      stateInk: "#02060e",
      trim: "#5b93ab",
      trim2: "#8cc9e2",
      trim3: "#45d5f7",
      addYes: "#ff8a3d",
      addNo: "#2f7dff",
      wash1: "#0a1c2e",
      wash2: "#02060e",
      gridColour: "#3d8fc4",
      button1: "none",
      button2: "none",
      button3: "none",
      buttonInk: "#e8f8ff",
      buttonEdge: "#45d5f7",
      buttonGlow: "#45d5f788",
      chipFill: "none",
      chipInk: "#ff4d00",
      chipEdge: "#ff4d00",
      title: "#7fe6ff",
      titleGlow: "#45d5f7aa"
    },
    font: "system",
    smallFont: "system",
    letters: "none",
    glow: 6,
    round: 14,
    pressRound: 8,
    texture: [
      {
        grid: {
          every: 29,
          offsetX: "50%",
          offsetY: 12,
          colour: "gridColour",
          alpha: 0.17
        }
      },
      {
        glow: {
          from: "wash1",
          to: "back",
          size: [
            90,
            70
          ]
        }
      }
    ],
    film: "none",
    strip: "none",
    buttonRound: "pill"
  }
};

// looks/neon/game.json
var game_default3 = {
  room: "thin",
  tab: "pill",
  regions: {
    fill: {
      sides: 0.18,
      right: 0.25
    },
    lines: {
      width: 2,
      dash: "none",
      strength: 1
    },
    fade: "none",
    light: "none",
    words: "spread"
  },
  playLine: {
    width: 5,
    glow: "look"
  },
  barLines: {
    width: 2,
    strength: 0.55
  },
  noteRound: 7,
  verdictRound: "pill",
  frame: {
    paints: {
      tube: {
        stroke: "trim3",
        width: 5
      },
      warm: {
        stroke: "core",
        width: 5
      },
      accent: {
        stroke: "core",
        width: 3
      },
      rail: {
        stroke: "trim3",
        width: 2.5
      },
      line: {
        stroke: "trim",
        width: 1.5
      },
      dot: {
        fill: "trim2"
      }
    },
    defaults: {
      elements: [
        "path",
        "rect"
      ],
      fill: "none",
      caps: "round"
    },
    values: {
      up: {
        upright: "1",
        other: "0"
      },
      x: "lanes.x + (tabs - 4) / 2",
      from: "lanes.x + tabs",
      right: "lanes.right",
      bend: "12",
      middle: "lanes.middle",
      low: "lanes.bottom",
      topRow: {
        upright: "header.bottom",
        other: "max(header.bottom, footer.bottom)"
      },
      top: "4",
      foot: "H - 5",
      accent: "min(top + 7, header.y - 4)",
      a: "from + 20",
      turn: "from + (right - from) * .45",
      end: "right - 24",
      y1: "topRow + 10",
      y2: "low + 24"
    },
    layers: [
      {
        class: "lines",
        shapes: {
          all: [
            {
              when: [
                "up > 0",
                "lanes.y - topRow >= 50"
              ],
              path: "line",
              d: [
                [
                  "M",
                  "a",
                  "y1"
                ],
                [
                  "H",
                  "turn"
                ],
                [
                  "L",
                  "turn + 10",
                  "y1 + 10"
                ],
                [
                  "H",
                  "end"
                ]
              ]
            },
            {
              when: [
                "up > 0",
                "lanes.y - topRow >= 50"
              ],
              dot: "dot",
              x: "end + 2",
              y: "y1 + 10",
              r: 2.2
            },
            {
              when: [
                "up > 0",
                "footer.y - low >= 60"
              ],
              path: "line",
              d: [
                [
                  "M",
                  "a",
                  "y2"
                ],
                [
                  "H",
                  "turn"
                ],
                [
                  "L",
                  "turn + 16",
                  "y2 + 16"
                ],
                [
                  "H",
                  "end"
                ]
              ]
            },
            {
              when: [
                "up > 0",
                "footer.y - low >= 60"
              ],
              dot: "dot",
              x: "end + 2",
              y: "y2 + 16",
              r: 2.2
            }
          ]
        }
      },
      {
        class: "trim",
        glow: "trim3",
        shapes: {
          all: [
            {
              when: [
                "up > 0"
              ],
              path: "tube",
              d: [
                [
                  "M",
                  "x",
                  "middle"
                ],
                [
                  "V",
                  "top + bend"
                ],
                [
                  "A",
                  "bend",
                  "bend",
                  0,
                  0,
                  1,
                  "x + bend",
                  "top"
                ],
                [
                  "H",
                  "right - (right - x) * .1"
                ]
              ]
            },
            {
              when: [
                "up < 1"
              ],
              path: "tube",
              d: [
                [
                  "M",
                  "x",
                  "top"
                ],
                [
                  "H",
                  "right - (right - x) * .1"
                ]
              ]
            },
            {
              when: [
                "up < 1"
              ],
              path: "tube",
              d: [
                [
                  "M",
                  "x",
                  "middle"
                ],
                [
                  "V",
                  "topRow + 9"
                ]
              ]
            },
            {
              when: [
                "lanes.y - topRow >= 20"
              ],
              path: "rail",
              d: [
                [
                  "M",
                  "from",
                  "lanes.y - 5"
                ],
                [
                  "H",
                  "right"
                ]
              ]
            },
            {
              when: [
                "low + 5 < foot - 6"
              ],
              path: "rail",
              d: [
                [
                  "M",
                  "from",
                  "low + 5"
                ],
                [
                  "H",
                  "right"
                ]
              ]
            }
          ]
        }
      },
      {
        class: "core",
        glow: "core",
        shapes: {
          all: [
            {
              path: "accent",
              d: [
                [
                  "M",
                  "x + bend + 14",
                  "accent"
                ],
                [
                  "H",
                  "x + bend + 14 + (right - x) * .22"
                ]
              ]
            },
            {
              path: "warm",
              d: [
                [
                  "M",
                  "x",
                  "middle"
                ],
                [
                  "V",
                  "foot - bend"
                ],
                [
                  "A",
                  "bend",
                  "bend",
                  0,
                  0,
                  0,
                  "x + bend",
                  "foot"
                ],
                [
                  "H",
                  "right"
                ]
              ]
            }
          ]
        }
      }
    ]
  }
};

// looks/neon/addlist.json
var addlist_default3 = {
  rows: {
    row: {
      corner: {
        cut: 14
      },
      gap: 0,
      padding: 0,
      fill: "tint",
      edge: {
        mix: 70,
        width: 2
      },
      brackets: "none"
    },
    cap: {
      side: "last",
      width: "auto",
      minWidth: 64,
      fill: "none",
      corner: 0,
      padding: [
        8,
        16,
        8,
        8
      ],
      number: {
        size: 20,
        brackets: "none"
      }
    },
    panel: {
      fill: "none",
      corner: 0,
      padding: [
        12,
        18
      ]
    },
    tint: 14,
    warning: "sign"
  },
  buttons: {
    kind: "cut",
    size: 12,
    edge: 2,
    tint: 14
  },
  letters: "uppercase"
};

// looks/neon/home.json
var home_default3 = {
  letters: "uppercase",
  buttons: "cut",
  change: "buttonEdge",
  tune: "addYes",
  add: "addYes",
  rows: "cut",
  row: "trim3",
  rowTitle: "addYes",
  rowDetail: "soft",
  carryOn: "cut",
  playSign: "hollow",
  carryOnEdge: "addYes",
  carryOnTitle: "addYes",
  linkBox: "cut",
  linkEdge: "trim3",
  linkLabel: "soft",
  strip: {
    blocks: [
      [
        23,
        "ask"
      ],
      [
        2,
        "none"
      ],
      [
        24,
        "addNo"
      ],
      [
        2,
        "none"
      ],
      [
        24,
        "addYes"
      ],
      [
        2,
        "none"
      ],
      [
        23,
        "string2"
      ]
    ],
    ends: "round"
  },
  nameSpacing: 2,
  footFrame: {
    paints: {
      line: {
        stroke: "trim3",
        width: 2,
        fill: "none",
        caps: "round"
      }
    },
    values: {
      y: "4",
      raisedTab: "settings.right"
    },
    layers: [
      {
        class: "bar",
        glow: "trim3",
        shapes: {
          all: [
            {
              path: "line",
              d: [
                [
                  "M",
                  "2",
                  "y"
                ],
                [
                  "H",
                  "raisedTab"
                ]
              ]
            }
          ]
        }
      }
    ]
  },
  nameShort: 27
};

// looks/neon/settings.json
var settings_default3 = {};

// looks/neon/controls.json
var controls_default3 = {
  focus: {
    colour: "good",
    width: 3,
    offset: 2,
    shape: "ring"
  },
  settings: {
    kind: "cut",
    edge: "buttonEdge",
    ink: "buttonInk",
    gear: "accent"
  }
};

// looks/neon/tuner.json
var tuner_default3 = {
  colours: {
    deep: {
      of: "back",
      into: "panel",
      part: 50
    },
    raised: {
      of: "accent",
      into: "panel",
      part: 12
    },
    dull: {
      of: "edge",
      into: "panel",
      part: 70
    },
    light: {
      of: "faint",
      into: "ink",
      part: 55
    },
    halo: {
      of: "accent",
      into: "panel",
      part: 70
    },
    sky: {
      of: "accent",
      into: "ink",
      part: 65
    },
    leaf: {
      of: "tuned",
      into: "back",
      part: 30
    },
    mint: {
      of: "tuned",
      into: "bright",
      part: 70
    },
    haloGlow: {
      of: "halo",
      into: "transparent",
      part: 53
    },
    sheen: {
      of: "soft",
      into: "transparent",
      part: 11
    },
    nowBright: {
      of: "now",
      into: "bright",
      part: 35
    },
    nowPost: {
      of: "now",
      into: "deep",
      part: 38
    },
    nowKnob: {
      of: "now",
      into: "deep",
      part: 14
    },
    nowKnobLive: {
      of: "now",
      into: "deep",
      part: 42
    },
    nowNeedle: {
      of: "now",
      into: "deep",
      part: 25
    }
  },
  gradients: {
    glass: {
      from: [
        0,
        0
      ],
      to: [
        1,
        1
      ],
      stops: [
        {
          at: 0,
          colour: "focus",
          alpha: 0.2
        },
        {
          at: 1,
          colour: "dull",
          alpha: 0.08
        }
      ]
    },
    metal: {
      from: [
        0,
        0
      ],
      to: [
        1,
        1
      ],
      stops: [
        {
          at: 0,
          colour: "ink"
        },
        {
          at: 0.35,
          colour: "dull"
        },
        {
          at: 0.55,
          colour: "light"
        },
        {
          at: 1,
          colour: "raised"
        }
      ]
    },
    frame: {
      from: [
        0,
        0
      ],
      to: [
        0,
        1
      ],
      stops: [
        {
          at: 0,
          colour: "panel"
        },
        {
          at: 0.6,
          colour: "deep"
        },
        {
          at: 1,
          colour: "panel"
        }
      ]
    }
  },
  tones: {
    idle: {
      now: "note",
      glow: 0.1667
    }
  },
  timing: {
    rise: 0.15,
    fade: 0.9
  },
  paints: {
    sheen: {
      fill: "sheen"
    },
    glass: {
      fill: "glass"
    },
    plan: {
      fill: "none",
      stroke: "dull",
      width: 1,
      caps: "round"
    },
    fret: {
      fill: "none",
      stroke: "dull",
      width: 1,
      caps: "round"
    },
    dot: {
      fill: "none",
      stroke: "faint",
      width: 1.4
    },
    outline: {
      fill: "none",
      stroke: "line",
      width: 3,
      caps: "round"
    },
    nut: {
      fill: "raised",
      stroke: "line",
      width: 1.8
    },
    washer: {
      fill: "deep",
      stroke: "dull",
      width: 1.5,
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    hex: {
      fill: "metal",
      stroke: "light",
      width: 0.8,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "nowPost",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "leaf",
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    hole: {
      fill: "deep",
      stroke: "light",
      width: 1.8,
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    shine: {
      fill: "light",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    aim: {
      fill: "none",
      stroke: "now",
      width: 1.6,
      alpha: 0,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          alpha: 0.45
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg",
            "not readFlat",
            "not readSharp"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1
        }
      ]
    },
    aimRing: {
      fill: "none",
      stroke: "now",
      width: 1.6,
      alpha: 0,
      caps: "round",
      around: 360,
      dash: [
        60,
        30
      ],
      dashFrom: -15,
      on: [
        {
          when: [
            "chosen"
          ],
          alpha: 0.45
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg",
            "not readFlat",
            "not readSharp"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1
        }
      ]
    },
    string: {
      fill: "none",
      stroke: "light",
      width: "clamp(2.6 - .65 * octaves, 1.3, 2.6)",
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now",
          width: 3
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg",
            "not readFlat",
            "not readSharp"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          width: 5
        },
        {
          when: [
            "suspected"
          ],
          stroke: "bright",
          width: 2.6,
          dash: [
            7,
            6
          ]
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          dash: [
            10,
            6
          ]
        }
      ]
    },
    core: {
      fill: "none",
      stroke: "nowBright",
      width: 1.6,
      alpha: 0,
      caps: "round",
      on: [
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        }
      ]
    },
    ripple: {
      fill: "none",
      stroke: "now",
      width: 1.3,
      alpha: 0,
      caps: "round",
      on: [
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 0.9
        }
      ],
      pulse: {
        when: [
          "chosen",
          "live"
        ],
        from: 0.4,
        to: 1,
        seconds: 0.45
      }
    },
    ring: {
      fill: "none",
      stroke: "none",
      alpha: 0.5,
      width: 1.4,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg",
            "not readFlat",
            "not readSharp"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1
        },
        {
          when: [
            "suspected"
          ],
          stroke: "bright",
          alpha: 1
        },
        {
          when: [
            "focused"
          ],
          stroke: "ink",
          alpha: 1
        }
      ]
    },
    ringPart: {
      fill: "none",
      stroke: "none",
      alpha: 0.5,
      width: 3.6,
      caps: "butt",
      around: 360,
      dash: [
        46,
        44
      ],
      dashFrom: -22,
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg",
            "not readFlat",
            "not readSharp"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          alpha: 1
        },
        {
          when: [
            "suspected"
          ],
          stroke: "bright",
          alpha: 1,
          width: 2,
          dash: [
            9,
            9
          ]
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          dash: [
            12,
            12
          ]
        },
        {
          when: [
            "focused"
          ],
          stroke: "ink",
          alpha: 1
        }
      ]
    },
    knob: {
      fill: "panel",
      stroke: "faint",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "nowKnob",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "leaf",
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "live"
          ],
          fill: "nowKnobLive"
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          fill: "nowKnobLive"
        },
        {
          when: [
            "focused"
          ],
          width: 3.5
        }
      ]
    },
    shaft: {
      fill: "none",
      stroke: "faint",
      width: 1.8,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    edge: {
      fill: "none",
      stroke: "faint",
      width: 1,
      alpha: 0.6,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    tag: {
      fill: "none",
      stroke: "none",
      width: 1.4,
      caps: "round",
      on: [
        {
          when: [
            "done"
          ],
          fill: "leaf",
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    tick: {
      fill: "none",
      stroke: "none",
      width: 2.2,
      caps: "round",
      on: [
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    lead: {
      fill: "none",
      stroke: "accent",
      width: 1.2,
      caps: "round"
    },
    leadEnd: {
      fill: "accent"
    },
    label: {
      fill: "panel",
      stroke: "accent",
      width: 1.5,
      caps: "round"
    },
    labelWide: {
      fill: "panel",
      stroke: "edge",
      width: 1.5,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          stroke: "now"
        },
        {
          when: [
            "checkPeg"
          ],
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    band: {
      fill: "raised",
      stroke: "accent",
      width: 1.5,
      caps: "round"
    },
    bandGood: {
      fill: "leaf",
      stroke: "tuned",
      width: 1.5,
      caps: "round",
      on: [
        {
          when: [
            "live",
            "inTune"
          ],
          fill: "tuned"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    ticks: {
      fill: "none",
      stroke: "edge",
      width: 1.3,
      caps: "round"
    },
    ticksLong: {
      fill: "none",
      stroke: "accent",
      width: 2,
      caps: "round"
    },
    middle: {
      fill: "none",
      stroke: "mint",
      width: 2,
      caps: "round"
    },
    above: {
      fill: "none",
      stroke: "none",
      width: 2.4,
      caps: "round",
      on: [
        {
          when: [
            "above"
          ],
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    below: {
      fill: "none",
      stroke: "none",
      width: 2.4,
      caps: "round",
      on: [
        {
          when: [
            "below"
          ],
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    waves: {
      fill: "none",
      stroke: "now",
      width: 1.5,
      alpha: 0,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0.9
        }
      ]
    },
    needle: {
      fill: "nowNeedle",
      stroke: "now",
      width: 2.2,
      alpha: 0.6,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          alpha: 1
        }
      ]
    }
  },
  picture: {
    crop: {
      x: -14,
      y: 8,
      width: 388,
      height: 534
    },
    spill: [
      40,
      1e3,
      12
    ],
    layers: [
      {
        shapes: [
          {
            group: [
              {
                path: "sheen",
                d: [
                  [
                    "M",
                    60,
                    20
                  ],
                  [
                    "H",
                    158
                  ],
                  [
                    "L",
                    204,
                    310
                  ],
                  [
                    "H",
                    60
                  ],
                  [
                    "Z"
                  ]
                ]
              }
            ],
            inside: "head"
          },
          {
            line: "glass",
            of: "headAndNeckShape"
          },
          {
            path: "plan",
            when: [
              "inline < 1"
            ],
            d: [
              [
                "M",
                "centre",
                "posts.top - 58"
              ],
              [
                "V",
                "nut.y - 8"
              ],
              [
                "M",
                "posts.left",
                "posts.top - 42"
              ],
              [
                "V",
                "posts.top - 20"
              ],
              [
                "M",
                "360 - posts.left",
                "posts.top - 42"
              ],
              [
                "V",
                "posts.top - 20"
              ],
              [
                "M",
                "posts.left + 3",
                "posts.top - 36"
              ],
              [
                "H",
                "357 - posts.left"
              ],
              [
                "M",
                "352 - posts.left",
                "posts.top - 39"
              ],
              [
                "L",
                "357 - posts.left",
                "posts.top - 36"
              ],
              [
                "L",
                "352 - posts.left",
                "posts.top - 33"
              ],
              [
                "M",
                "posts.left + 8",
                "posts.top - 39"
              ],
              [
                "L",
                "posts.left + 3",
                "posts.top - 36"
              ],
              [
                "L",
                "posts.left + 8",
                "posts.top - 33"
              ]
            ]
          }
        ]
      },
      {
        per: "string",
        shapes: [
          {
            path: "plan",
            when: [
              "inline < 1",
              "side < 0"
            ],
            d: [
              [
                "M",
                "posts.left + 22",
                "post.y"
              ],
              [
                "H",
                "338 - posts.left"
              ]
            ]
          },
          {
            dot: "plan",
            when: [
              "inline < 1",
              "side < 0"
            ],
            x: "centre",
            y: "post.y",
            r: 3
          }
        ]
      },
      {
        shapes: [
          {
            line: "fret",
            of: "frets",
            dy: -1.6
          },
          {
            line: "fret",
            of: "frets",
            dy: 1.6
          },
          {
            dot: "dot",
            x: "centre",
            y: 515,
            r: 5
          }
        ]
      },
      {
        glow: [
          {
            colour: "accent",
            size: 0.3333,
            steady: !0
          },
          {
            colour: "halo",
            size: 1.17,
            steady: !0
          }
        ],
        shapes: [
          {
            line: "outline",
            of: "headAndNeck"
          }
        ]
      },
      {
        shapes: [
          {
            line: "nut",
            of: "nut",
            thick: 11,
            spare: 2.5,
            round: 2
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg",
                  "not readFlat",
                  "not readSharp"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 0.5,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg",
                  "not readFlat",
                  "not readSharp"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            dot: "washer",
            x: "post.x",
            y: "post.y",
            r: "post.r + 4 - inline"
          },
          {
            path: "hex",
            d: [
              [
                "M",
                "post.x + post.r + 2.5 - inline",
                "post.y"
              ],
              [
                "L",
                "post.x + .5 * (post.r + 2.5 - inline)",
                "post.y + 0.8660254 * (post.r + 2.5 - inline)"
              ],
              [
                "L",
                "post.x - .5 * (post.r + 2.5 - inline)",
                "post.y + 0.8660254 * (post.r + 2.5 - inline)"
              ],
              [
                "L",
                "post.x - (post.r + 2.5 - inline)",
                "post.y"
              ],
              [
                "L",
                "post.x - .5 * (post.r + 2.5 - inline)",
                "post.y - 0.8660254 * (post.r + 2.5 - inline)"
              ],
              [
                "L",
                "post.x + .5 * (post.r + 2.5 - inline)",
                "post.y - 0.8660254 * (post.r + 2.5 - inline)"
              ],
              [
                "Z"
              ]
            ]
          },
          {
            dot: "hole",
            x: "post.x",
            y: "post.y",
            r: ".52 * (post.r + 4 - inline)"
          },
          {
            dot: "shine",
            x: "post.x - 1.5",
            y: "post.y - 1.5",
            r: ".2 * (post.r + 4 - inline)"
          },
          {
            dot: "aimRing",
            x: "post.x",
            y: "post.y",
            r: "post.r + 10 - inline"
          },
          {
            path: "aim",
            d: [
              [
                "M",
                "post.x + (post.r + 7 - inline)",
                "post.y"
              ],
              [
                "L",
                "post.x + (post.r + 15 - inline)",
                "post.y"
              ],
              [
                "M",
                "post.x - (post.r + 7 - inline)",
                "post.y"
              ],
              [
                "L",
                "post.x - (post.r + 15 - inline)",
                "post.y"
              ],
              [
                "M",
                "post.x",
                "post.y + (post.r + 7 - inline)"
              ],
              [
                "L",
                "post.x",
                "post.y + (post.r + 15 - inline)"
              ],
              [
                "M",
                "post.x",
                "post.y - (post.r + 7 - inline)"
              ],
              [
                "L",
                "post.x",
                "post.y - (post.r + 15 - inline)"
              ]
            ]
          }
        ]
      },
      {
        per: "string",
        raise: [
          "chosen"
        ],
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg",
                  "not readFlat",
                  "not readSharp"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 0.5,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg",
                  "not readFlat",
                  "not readSharp"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            line: "string",
            of: "string"
          },
          {
            line: "core",
            of: "string"
          },
          {
            along: "head",
            at: 0.3,
            when: [
              "nut.y - post.y > 110"
            ],
            shapes: [
              {
                wave: "ripple",
                size: 7,
                reach: 34
              }
            ]
          },
          {
            along: "head",
            at: 0.68,
            when: [
              "nut.y - post.y > 110"
            ],
            shapes: [
              {
                path: "ripple",
                d: [
                  [
                    "M",
                    -9.8,
                    3
                  ],
                  [
                    "L",
                    -9.8,
                    -3
                  ],
                  [
                    "M",
                    -7,
                    6
                  ],
                  [
                    "L",
                    -7,
                    -6
                  ],
                  [
                    "M",
                    -4.2,
                    10
                  ],
                  [
                    "L",
                    -4.2,
                    -10
                  ],
                  [
                    "M",
                    -1.4,
                    14
                  ],
                  [
                    "L",
                    -1.4,
                    -14
                  ],
                  [
                    "M",
                    1.4,
                    9
                  ],
                  [
                    "L",
                    1.4,
                    -9
                  ],
                  [
                    "M",
                    4.2,
                    13
                  ],
                  [
                    "L",
                    4.2,
                    -13
                  ],
                  [
                    "M",
                    7,
                    7
                  ],
                  [
                    "L",
                    7,
                    -7
                  ],
                  [
                    "M",
                    9.8,
                    4
                  ],
                  [
                    "L",
                    9.8,
                    -4
                  ]
                ]
              }
            ]
          },
          {
            along: "neck",
            at: 0.22,
            shapes: [
              {
                wave: "ripple",
                size: 10,
                reach: 34
              }
            ]
          },
          {
            along: "neck",
            at: 0.52,
            shapes: [
              {
                path: "ripple",
                d: [
                  [
                    "M",
                    -9.8,
                    3
                  ],
                  [
                    "L",
                    -9.8,
                    -3
                  ],
                  [
                    "M",
                    -7,
                    6
                  ],
                  [
                    "L",
                    -7,
                    -6
                  ],
                  [
                    "M",
                    -4.2,
                    10
                  ],
                  [
                    "L",
                    -4.2,
                    -10
                  ],
                  [
                    "M",
                    -1.4,
                    14
                  ],
                  [
                    "L",
                    -1.4,
                    -14
                  ],
                  [
                    "M",
                    1.4,
                    9
                  ],
                  [
                    "L",
                    1.4,
                    -9
                  ],
                  [
                    "M",
                    4.2,
                    13
                  ],
                  [
                    "L",
                    4.2,
                    -13
                  ],
                  [
                    "M",
                    7,
                    7
                  ],
                  [
                    "L",
                    7,
                    -7
                  ],
                  [
                    "M",
                    9.8,
                    4
                  ],
                  [
                    "L",
                    9.8,
                    -4
                  ]
                ]
              }
            ]
          },
          {
            along: "neck",
            at: 0.78,
            shapes: [
              {
                wave: "ripple",
                size: 8,
                reach: 34
              }
            ]
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg",
                  "not readFlat",
                  "not readSharp"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "tuned",
            size: 0.67,
            when: [
              "done",
              "not chosen"
            ],
            steady: !0
          }
        ],
        shapes: [
          {
            dot: "ring",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "31 - 9 * inline"
          },
          {
            dot: "ringPart",
            x: "peg.x + 5 * side",
            y: "peg.y",
            r: "28 - 9 * inline"
          },
          {
            path: "ring",
            d: [
              [
                "M",
                "peg.x + 5 * side + (24.94 - 7.74 * inline)",
                "peg.y + (30.94 - 7.74 * inline)"
              ],
              [
                "H",
                "peg.x + 5 * side + (30.94 - 7.74 * inline)"
              ],
              [
                "V",
                "peg.y + (24.94 - 7.74 * inline)"
              ],
              [
                "M",
                "peg.x + 5 * side - (24.94 - 7.74 * inline)",
                "peg.y + (30.94 - 7.74 * inline)"
              ],
              [
                "H",
                "peg.x + 5 * side - (30.94 - 7.74 * inline)"
              ],
              [
                "V",
                "peg.y + (24.94 - 7.74 * inline)"
              ],
              [
                "M",
                "peg.x + 5 * side + (24.94 - 7.74 * inline)",
                "peg.y - (30.94 - 7.74 * inline)"
              ],
              [
                "H",
                "peg.x + 5 * side + (30.94 - 7.74 * inline)"
              ],
              [
                "V",
                "peg.y - (24.94 - 7.74 * inline)"
              ],
              [
                "M",
                "peg.x + 5 * side - (24.94 - 7.74 * inline)",
                "peg.y - (30.94 - 7.74 * inline)"
              ],
              [
                "H",
                "peg.x + 5 * side - (30.94 - 7.74 * inline)"
              ],
              [
                "V",
                "peg.y - (24.94 - 7.74 * inline)"
              ]
            ]
          },
          {
            group: [
              {
                path: "shaft",
                d: [
                  [
                    "M",
                    16,
                    -6
                  ],
                  [
                    "H",
                    26
                  ],
                  [
                    "M",
                    16,
                    6
                  ],
                  [
                    "H",
                    26
                  ],
                  [
                    "M",
                    11,
                    -8
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "Q",
                    16,
                    -8,
                    16,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "Q",
                    16,
                    8,
                    14,
                    8
                  ],
                  [
                    "H",
                    11
                  ]
                ]
              },
              {
                path: "knob",
                d: [
                  [
                    "M",
                    -14,
                    -19
                  ],
                  [
                    "H",
                    1
                  ],
                  [
                    "Q",
                    4,
                    -19,
                    5,
                    -16
                  ],
                  [
                    "L",
                    10.5,
                    -7
                  ],
                  [
                    "V",
                    7
                  ],
                  [
                    "L",
                    5,
                    16
                  ],
                  [
                    "Q",
                    4,
                    19,
                    1,
                    19
                  ],
                  [
                    "H",
                    -14
                  ],
                  [
                    "Q",
                    -17,
                    19,
                    -18,
                    16
                  ],
                  [
                    "Q",
                    -26,
                    0,
                    -18,
                    -16
                  ],
                  [
                    "Q",
                    -17,
                    -19,
                    -14,
                    -19
                  ],
                  [
                    "Z"
                  ]
                ]
              },
              {
                path: "edge",
                d: [
                  [
                    "M",
                    1,
                    -15
                  ],
                  [
                    "L",
                    6,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    1,
                    15
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle",
            scale: [
              1,
              "1 - .2 * inline"
            ]
          },
          {
            path: "tag",
            d: [
              [
                "M",
                "peg.x + 26 * side",
                "peg.y"
              ],
              [
                "H",
                "peg.x + 5 * side + (37 - 10 * inline) * side"
              ],
              [
                "M",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side) + 4",
                "peg.y - 11"
              ],
              [
                "H",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side) + 34"
              ],
              [
                "L",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side) + 38",
                "peg.y - 7"
              ],
              [
                "V",
                "peg.y + 7"
              ],
              [
                "L",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side) + 34",
                "peg.y + 11"
              ],
              [
                "H",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side) + 4"
              ],
              [
                "L",
                "peg.x + 5 * side + (37 - 10 * inline) * side + min(0, 38 * side)",
                "peg.y + 7"
              ],
              [
                "V",
                "peg.y - 7"
              ],
              [
                "Z"
              ]
            ]
          },
          {
            path: "tick",
            d: [
              [
                "M",
                "peg.x + 5 * side + (56 - 10 * inline) * side - 12",
                "peg.y + .5"
              ],
              [
                "L",
                "peg.x + 5 * side + (56 - 10 * inline) * side - 8",
                "peg.y + 5"
              ],
              [
                "L",
                "peg.x + 5 * side + (56 - 10 * inline) * side - 1",
                "peg.y - 4.5"
              ]
            ]
          }
        ]
      }
    ],
    number: [
      {
        x: "peg.x + 5 * side",
        y: "peg.y + 6",
        room: 24,
        size: 18,
        weight: 650,
        ink: "light",
        on: [
          {
            when: [
              "chosen"
            ],
            ink: "nowBright"
          },
          {
            when: [
              "done"
            ],
            ink: "mint"
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "tuned",
            size: 0.1667,
            when: [
              "chosen",
              "done",
              "not live",
              "not checkPeg",
              "not readFlat",
              "not readSharp"
            ],
            steady: !0
          },
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ]
          },
          {
            colour: "tuned",
            size: 0.67,
            when: [
              "done",
              "not chosen"
            ],
            steady: !0
          }
        ]
      },
      {
        x: "peg.x + 5 * side + (56 - 10 * inline) * side + 8",
        y: "peg.y + 5.5",
        room: 22,
        size: 15,
        weight: 650,
        ink: "mint",
        when: [
          "done"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "tuned",
            size: 0.1667,
            when: [
              "chosen",
              "done",
              "not live",
              "not checkPeg",
              "not readFlat",
              "not readSharp"
            ],
            steady: !0
          },
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ]
          },
          {
            colour: "tuned",
            size: 0.67,
            when: [
              "done",
              "not chosen"
            ],
            steady: !0
          }
        ]
      }
    ]
  },
  gauge: {
    space: "picture",
    side: "chosen",
    layers: [
      {
        per: "side",
        shapes: [
          {
            path: "lead",
            d: [
              [
                "M",
                "centre + 94 * d",
                279
              ],
              [
                "H",
                "centre + 80 * d"
              ],
              [
                "L",
                "centre + 69 * d",
                290
              ]
            ]
          },
          {
            dot: "leadEnd",
            x: "centre + 68 * d",
            y: 291,
            r: 2.5
          },
          {
            path: "label",
            d: [
              [
                "M",
                "centre + 124 * d - 23",
                266
              ],
              [
                "H",
                "centre + 124 * d + 23"
              ],
              [
                "L",
                "centre + 124 * d + 30",
                273
              ],
              [
                "V",
                285
              ],
              [
                "L",
                "centre + 124 * d + 23",
                292
              ],
              [
                "H",
                "centre + 124 * d - 23"
              ],
              [
                "L",
                "centre + 124 * d - 30",
                285
              ],
              [
                "V",
                273
              ],
              [
                "Z"
              ]
            ]
          },
          {
            path: "labelWide",
            d: [
              [
                "M",
                "centre + 123 * d - 61",
                298
              ],
              [
                "H",
                "centre + 123 * d + 61"
              ],
              [
                "L",
                "centre + 123 * d + 68",
                305
              ],
              [
                "V",
                317
              ],
              [
                "L",
                "centre + 123 * d + 61",
                324
              ],
              [
                "H",
                "centre + 123 * d - 61"
              ],
              [
                "L",
                "centre + 123 * d - 68",
                317
              ],
              [
                "V",
                305
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      },
      {
        per: "side",
        glow: [
          {
            colour: "haloGlow",
            size: 0.5,
            steady: !0
          }
        ],
        shapes: [
          {
            fan: "band",
            x: "centre + 66 * d",
            y: 425,
            spread: 60,
            d: [
              [
                "M",
                1,
                80
              ],
              [
                "A",
                "band",
                80
              ],
              [
                "L",
                "band",
                72
              ],
              [
                "A",
                1,
                72
              ],
              [
                "Z"
              ],
              [
                "M",
                "-band",
                80
              ],
              [
                "A",
                -1,
                80
              ],
              [
                "L",
                -1,
                72
              ],
              [
                "A",
                "-band",
                72
              ],
              [
                "Z"
              ]
            ]
          },
          {
            fan: "bandGood",
            x: "centre + 66 * d",
            y: 425,
            spread: 60,
            d: [
              [
                "M",
                "band",
                80
              ],
              [
                "A",
                "-band",
                80
              ],
              [
                "L",
                "-band",
                72
              ],
              [
                "A",
                "band",
                72
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      },
      {
        per: "side",
        shapes: [
          {
            cents: [
              5,
              -5,
              10,
              -10,
              50,
              -50,
              75,
              -75
            ],
            shapes: [
              {
                fan: "ticks",
                x: "centre + 66 * d",
                y: 425,
                spread: 60,
                d: [
                  [
                    "M",
                    "v",
                    69
                  ],
                  [
                    "L",
                    "v",
                    63
                  ]
                ]
              }
            ]
          },
          {
            cents: [
              25,
              -25,
              100,
              -100
            ],
            shapes: [
              {
                fan: "ticksLong",
                x: "centre + 66 * d",
                y: 425,
                spread: 60,
                d: [
                  [
                    "M",
                    "v",
                    69
                  ],
                  [
                    "L",
                    "v",
                    57
                  ]
                ]
              }
            ]
          },
          {
            fan: "middle",
            x: "centre + 66 * d",
            y: 425,
            spread: 60,
            d: [
              [
                "M",
                0,
                60
              ],
              [
                "L",
                0,
                83
              ]
            ]
          },
          {
            fan: "above",
            x: "centre + 66 * d",
            y: 425,
            spread: 60,
            d: [
              [
                "M",
                1.09,
                71
              ],
              [
                "L",
                1.17,
                76
              ],
              [
                "L",
                1.09,
                81
              ],
              [
                "M",
                1.17,
                71
              ],
              [
                "L",
                1.25,
                76
              ],
              [
                "L",
                1.17,
                81
              ]
            ]
          },
          {
            fan: "below",
            x: "centre + 66 * d",
            y: 425,
            spread: 60,
            d: [
              [
                "M",
                -1.09,
                71
              ],
              [
                "L",
                -1.17,
                76
              ],
              [
                "L",
                -1.09,
                81
              ],
              [
                "M",
                -1.17,
                71
              ],
              [
                "L",
                -1.25,
                76
              ],
              [
                "L",
                -1.17,
                81
              ]
            ]
          }
        ]
      },
      {
        per: "side",
        on: [
          "read",
          "needle < .22361"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            path: "waves",
            d: [
              [
                "M",
                "centre + 86 * d + 17",
                389
              ],
              [
                "Q",
                "centre + 86 * d + 20",
                393,
                "centre + 86 * d + 17",
                397
              ],
              [
                "M",
                "centre + 86 * d - 17",
                389
              ],
              [
                "Q",
                "centre + 86 * d - 20",
                393,
                "centre + 86 * d - 17",
                397
              ],
              [
                "M",
                "centre + 86 * d + 21",
                387
              ],
              [
                "Q",
                "centre + 86 * d + 25",
                393,
                "centre + 86 * d + 21",
                399
              ],
              [
                "M",
                "centre + 86 * d - 21",
                387
              ],
              [
                "Q",
                "centre + 86 * d - 25",
                393,
                "centre + 86 * d - 21",
                399
              ]
            ]
          }
        ]
      },
      {
        per: "side",
        on: [
          "read",
          "needle > .22361"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            path: "waves",
            d: [
              [
                "M",
                "centre + 86 * d + 17",
                454
              ],
              [
                "Q",
                "centre + 86 * d + 20",
                458,
                "centre + 86 * d + 17",
                462
              ],
              [
                "M",
                "centre + 86 * d - 17",
                454
              ],
              [
                "Q",
                "centre + 86 * d - 20",
                458,
                "centre + 86 * d - 17",
                462
              ],
              [
                "M",
                "centre + 86 * d + 21",
                452
              ],
              [
                "Q",
                "centre + 86 * d + 25",
                458,
                "centre + 86 * d + 21",
                464
              ],
              [
                "M",
                "centre + 86 * d - 21",
                452
              ],
              [
                "Q",
                "centre + 86 * d - 25",
                458,
                "centre + 86 * d - 21",
                464
              ]
            ]
          }
        ]
      },
      {
        per: "side",
        on: [
          "read"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: [
          {
            colour: "now",
            size: 1,
            when: [
              "live"
            ]
          }
        ],
        shapes: [
          {
            needle: [
              {
                path: "needle",
                d: [
                  [
                    "M",
                    "centre + 72 * d",
                    420.5
                  ],
                  [
                    "L",
                    "centre + 130 * d",
                    423.5
                  ],
                  [
                    "V",
                    426.5
                  ],
                  [
                    "L",
                    "centre + 72 * d",
                    429.5
                  ]
                ]
              },
              {
                dot: "needle",
                x: "centre + 66 * d",
                y: 425,
                r: 7
              }
            ],
            about: [
              "centre + 66 * d",
              425
            ],
            turn: "-60 * d"
          }
        ]
      }
    ],
    words: {
      note: {
        x: "centre + 124 * d",
        y: 285.5,
        room: 60,
        size: 18,
        weight: 700,
        ink: "sky"
      },
      heardNote: {
        x: "centre + 86 * d",
        y: 398,
        room: 34,
        size: 17,
        weight: 700,
        ink: "now",
        on: [
          {
            when: [
              "needle > .22361"
            ],
            y: 463
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        }
      },
      reading: {
        x: "centre + 123 * d",
        y: 316,
        room: 136,
        size: 14,
        weight: 700,
        ink: "soft",
        on: [
          {
            when: [
              "read"
            ],
            ink: "now"
          },
          {
            when: [
              "checkPeg"
            ],
            ink: "now"
          },
          {
            when: [
              "pegAsked"
            ],
            caps: !0
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        }
      },
      age: {
        x: "centre + 123 * d",
        y: 341,
        room: 136,
        size: 14,
        ink: "soft"
      },
      cents: {
        x: "centre + 152 * d",
        y: 430,
        align: "out",
        room: 48,
        size: 14,
        weight: 700,
        ink: "now"
      },
      heardHz: {
        x: "centre + 122 * d",
        y: 514,
        room: 144,
        size: 14,
        ink: "light",
        tabular: !0
      },
      targetHz: {
        x: "centre + 122 * d",
        y: 530,
        room: 144,
        size: 14,
        ink: "light",
        tabular: !0
      },
      low: {
        x: "centre + 118 * d",
        y: 498,
        align: "out",
        room: 76,
        size: 14,
        ink: "light"
      },
      high: {
        x: "centre + 118 * d",
        y: 359,
        align: "out",
        room: 76,
        size: 14,
        ink: "light"
      }
    }
  },
  page: {
    caption: {
      ink: "ink",
      size: 18,
      weight: 600,
      on: [
        {
          when: [
            "finished"
          ],
          ink: "tuned"
        }
      ],
      long: {
        over: 42,
        size: 15
      }
    },
    advice: {
      ink: "sky",
      size: 17,
      on: [
        {
          when: [
            "not live"
          ],
          alpha: 0.7
        }
      ]
    },
    count: {
      ink: "soft",
      size: 12,
      spacing: 0.03
    },
    string: {
      ink: "soft",
      size: 12,
      spacing: 0.03
    },
    strung: {
      ink: "soft",
      size: 16
    }
  },
  arrange: {
    header: "under",
    footer: "row",
    menu: 280,
    footerMost: 480,
    widest: 1e3
  },
  buttons: {
    menu: {
      ink: "ink",
      size: 18
    },
    start: {
      fill: "accent",
      ink: "back",
      edge: "sky",
      size: 15,
      weight: 700
    },
    again: {
      fill: "raised",
      ink: "ink",
      edge: "accent",
      size: 15,
      weight: 600
    }
  },
  margins: {
    page: [
      0,
      -8,
      0,
      -8
    ]
  },
  panels: {
    menu: {
      corner: {
        kind: "cut",
        size: 13
      },
      edge: {
        colour: "accent",
        width: 1.6
      },
      fill: "frame",
      glow: {
        colour: "haloGlow",
        size: 0.83
      }
    },
    footer: {
      corner: {
        kind: "cut",
        size: 14
      },
      notch: {
        at: 115,
        depth: 3
      },
      edge: {
        colour: "accent",
        width: 1.6
      },
      fill: "frame",
      glow: {
        colour: "haloGlow",
        size: 0.83
      }
    }
  },
  frame: {
    paints: {
      circuit: {
        fill: "none",
        stroke: "dull",
        width: 1.2,
        alpha: 0.8
      },
      corner: {
        fill: "none",
        stroke: "accent",
        width: 3
      },
      cornerEnd: {
        fill: "none",
        stroke: "accent",
        width: 1,
        alpha: 0.6
      },
      faintCorner: {
        fill: "none",
        stroke: "accent",
        width: 1.5,
        alpha: 0.55
      },
      hatch: {
        fill: "none",
        stroke: "accent",
        width: 2.5,
        alpha: 0.55
      }
    },
    values: {
      mid: "W / 2"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              path: "circuit",
              d: [
                [
                  "M",
                  "mid - 900",
                  18
                ],
                [
                  "H",
                  "mid - 190"
                ],
                [
                  "L",
                  "mid - 164",
                  44
                ],
                [
                  "H",
                  "mid - 156"
                ],
                [
                  "M",
                  "mid - 900",
                  66
                ],
                [
                  "H",
                  "mid - 200"
                ],
                [
                  "L",
                  "mid - 188",
                  54
                ],
                [
                  "M",
                  "mid - 900",
                  88
                ],
                [
                  "H",
                  "mid - 192"
                ],
                [
                  "L",
                  "mid - 166",
                  62
                ],
                [
                  "H",
                  "mid - 156"
                ],
                [
                  "M",
                  "mid - 186",
                  88
                ],
                [
                  "V",
                  112
                ],
                [
                  "M",
                  "mid - 240",
                  0
                ],
                [
                  "V",
                  18
                ],
                [
                  "M",
                  "mid - 176",
                  0
                ],
                [
                  "V",
                  8
                ],
                [
                  "L",
                  "mid - 150",
                  34
                ],
                [
                  "M",
                  "mid - 260",
                  190
                ],
                [
                  "V",
                  170
                ],
                [
                  "H",
                  "mid - 240"
                ],
                [
                  "M",
                  "mid - 330",
                  200
                ],
                [
                  "V",
                  290
                ],
                [
                  "H",
                  "mid - 280"
                ],
                [
                  "M",
                  "mid - 260",
                  560
                ],
                [
                  "V",
                  620
                ],
                [
                  "M",
                  "mid - 230",
                  590
                ],
                [
                  "H",
                  "mid - 290"
                ],
                [
                  "M",
                  "mid - 450",
                  88
                ],
                [
                  "L",
                  "mid - 420",
                  122
                ],
                [
                  "V",
                  260
                ],
                [
                  "M",
                  "mid - 560",
                  18
                ],
                [
                  "L",
                  "mid - 600",
                  58
                ],
                [
                  "V",
                  208
                ],
                [
                  "M",
                  "mid - 520",
                  430
                ],
                [
                  "H",
                  "mid - 430"
                ],
                [
                  "L",
                  "mid - 400",
                  460
                ],
                [
                  "V",
                  550
                ]
              ],
              when: [
                "H > 600"
              ]
            },
            {
              path: "circuit",
              d: [
                [
                  "M",
                  "mid - 178",
                  130
                ],
                [
                  "V",
                  152
                ],
                [
                  "M",
                  "mid - 189",
                  141
                ],
                [
                  "H",
                  "mid - 167"
                ],
                [
                  "M",
                  "mid - 400",
                  553
                ],
                [
                  "L",
                  "mid - 393",
                  557
                ],
                [
                  "V",
                  565
                ],
                [
                  "L",
                  "mid - 400",
                  569
                ],
                [
                  "L",
                  "mid - 407",
                  565
                ],
                [
                  "V",
                  557
                ],
                [
                  "Z"
                ],
                [
                  "M",
                  "mid - 156",
                  44
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 150",
                  44
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 156",
                  44
                ],
                [
                  "M",
                  "mid - 156",
                  62
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 150",
                  62
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 156",
                  62
                ],
                [
                  "M",
                  "mid - 188.5",
                  115
                ],
                [
                  "A",
                  2.5,
                  2.5,
                  0,
                  1,
                  1,
                  "mid - 183.5",
                  115
                ],
                [
                  "A",
                  2.5,
                  2.5,
                  0,
                  1,
                  1,
                  "mid - 188.5",
                  115
                ],
                [
                  "M",
                  "mid - 423",
                  263
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 417",
                  263
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 423",
                  263
                ],
                [
                  "M",
                  "mid - 603",
                  211
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 597",
                  211
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid - 603",
                  211
                ]
              ]
            },
            {
              path: "circuit",
              d: [
                [
                  "M",
                  "mid + 900",
                  18
                ],
                [
                  "H",
                  "mid + 190"
                ],
                [
                  "L",
                  "mid + 164",
                  44
                ],
                [
                  "H",
                  "mid + 156"
                ],
                [
                  "M",
                  "mid + 900",
                  66
                ],
                [
                  "H",
                  "mid + 200"
                ],
                [
                  "L",
                  "mid + 188",
                  54
                ],
                [
                  "M",
                  "mid + 900",
                  88
                ],
                [
                  "H",
                  "mid + 192"
                ],
                [
                  "L",
                  "mid + 166",
                  62
                ],
                [
                  "H",
                  "mid + 156"
                ],
                [
                  "M",
                  "mid + 186",
                  88
                ],
                [
                  "V",
                  112
                ],
                [
                  "M",
                  "mid + 240",
                  0
                ],
                [
                  "V",
                  18
                ],
                [
                  "M",
                  "mid + 176",
                  0
                ],
                [
                  "V",
                  8
                ],
                [
                  "L",
                  "mid + 150",
                  34
                ],
                [
                  "M",
                  "mid + 260",
                  190
                ],
                [
                  "V",
                  170
                ],
                [
                  "H",
                  "mid + 240"
                ],
                [
                  "M",
                  "mid + 330",
                  200
                ],
                [
                  "V",
                  290
                ],
                [
                  "H",
                  "mid + 280"
                ],
                [
                  "M",
                  "mid + 260",
                  560
                ],
                [
                  "V",
                  620
                ],
                [
                  "M",
                  "mid + 230",
                  590
                ],
                [
                  "H",
                  "mid + 290"
                ],
                [
                  "M",
                  "mid + 450",
                  88
                ],
                [
                  "L",
                  "mid + 420",
                  122
                ],
                [
                  "V",
                  260
                ],
                [
                  "M",
                  "mid + 560",
                  18
                ],
                [
                  "L",
                  "mid + 600",
                  58
                ],
                [
                  "V",
                  208
                ],
                [
                  "M",
                  "mid + 520",
                  430
                ],
                [
                  "H",
                  "mid + 430"
                ],
                [
                  "L",
                  "mid + 400",
                  460
                ],
                [
                  "V",
                  550
                ]
              ],
              when: [
                "H > 600"
              ]
            },
            {
              path: "circuit",
              d: [
                [
                  "M",
                  "mid + 178",
                  130
                ],
                [
                  "V",
                  152
                ],
                [
                  "M",
                  "mid + 189",
                  141
                ],
                [
                  "H",
                  "mid + 167"
                ],
                [
                  "M",
                  "mid + 400",
                  553
                ],
                [
                  "L",
                  "mid + 393",
                  557
                ],
                [
                  "V",
                  565
                ],
                [
                  "L",
                  "mid + 400",
                  569
                ],
                [
                  "L",
                  "mid + 407",
                  565
                ],
                [
                  "V",
                  557
                ],
                [
                  "Z"
                ],
                [
                  "M",
                  "mid + 150",
                  44
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 156",
                  44
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 150",
                  44
                ],
                [
                  "M",
                  "mid + 150",
                  62
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 156",
                  62
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 150",
                  62
                ],
                [
                  "M",
                  "mid + 183.5",
                  115
                ],
                [
                  "A",
                  2.5,
                  2.5,
                  0,
                  1,
                  1,
                  "mid + 188.5",
                  115
                ],
                [
                  "A",
                  2.5,
                  2.5,
                  0,
                  1,
                  1,
                  "mid + 183.5",
                  115
                ],
                [
                  "M",
                  "mid + 417",
                  263
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 423",
                  263
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 417",
                  263
                ],
                [
                  "M",
                  "mid + 597",
                  211
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 603",
                  211
                ],
                [
                  "A",
                  3,
                  3,
                  0,
                  1,
                  1,
                  "mid + 597",
                  211
                ]
              ]
            }
          ]
        }
      },
      {
        shapes: {
          all: [
            {
              path: "corner",
              d: [
                [
                  "M",
                  "menu.x - 4.5",
                  "menu.y + 20"
                ],
                [
                  "V",
                  "menu.y + 10"
                ],
                [
                  "L",
                  "menu.x + 10",
                  "menu.y - 4.5"
                ],
                [
                  "H",
                  "menu.x + 28"
                ],
                [
                  "M",
                  "menu.right + 4.5",
                  "menu.bottom - 20"
                ],
                [
                  "V",
                  "menu.bottom - 10"
                ],
                [
                  "L",
                  "menu.right - 10",
                  "menu.bottom + 4.5"
                ],
                [
                  "H",
                  "menu.right - 28"
                ]
              ],
              when: [
                "menu.width > 0"
              ]
            },
            {
              path: "cornerEnd",
              d: [
                [
                  "M",
                  "menu.x + 28",
                  "menu.y - 5"
                ],
                [
                  "H",
                  "menu.x + 52"
                ],
                [
                  "L",
                  "menu.x + 58",
                  "menu.y + 1"
                ],
                [
                  "M",
                  "menu.right - 28",
                  "menu.bottom + 5"
                ],
                [
                  "H",
                  "menu.right - 52"
                ],
                [
                  "L",
                  "menu.right - 58",
                  "menu.bottom - 1"
                ]
              ],
              when: [
                "menu.width > 0"
              ]
            },
            {
              path: "faintCorner",
              d: [
                [
                  "M",
                  "menu.right - 18",
                  "menu.y - 5"
                ],
                [
                  "H",
                  "menu.right - 10"
                ],
                [
                  "L",
                  "menu.right + 5",
                  "menu.y + 10"
                ],
                [
                  "V",
                  "menu.y + 18"
                ],
                [
                  "M",
                  "menu.x + 18",
                  "menu.bottom + 5"
                ],
                [
                  "H",
                  "menu.x + 10"
                ],
                [
                  "L",
                  "menu.x - 5",
                  "menu.bottom - 10"
                ],
                [
                  "V",
                  "menu.bottom - 18"
                ]
              ],
              when: [
                "menu.width > 0"
              ]
            },
            {
              path: "hatch",
              d: [
                [
                  "M",
                  "menu.right - 44",
                  "menu.y - 2"
                ],
                [
                  "L",
                  "menu.right - 40",
                  "menu.y - 6"
                ],
                [
                  "M",
                  "menu.right - 38",
                  "menu.y - 2"
                ],
                [
                  "L",
                  "menu.right - 34",
                  "menu.y - 6"
                ],
                [
                  "M",
                  "menu.right - 32",
                  "menu.y - 2"
                ],
                [
                  "L",
                  "menu.right - 28",
                  "menu.y - 6"
                ],
                [
                  "M",
                  "menu.right - 26",
                  "menu.y - 2"
                ],
                [
                  "L",
                  "menu.right - 22",
                  "menu.y - 6"
                ],
                [
                  "M",
                  "menu.x + 22",
                  "menu.bottom + 6"
                ],
                [
                  "L",
                  "menu.x + 26",
                  "menu.bottom + 2"
                ],
                [
                  "M",
                  "menu.x + 28",
                  "menu.bottom + 6"
                ],
                [
                  "L",
                  "menu.x + 32",
                  "menu.bottom + 2"
                ],
                [
                  "M",
                  "menu.x + 34",
                  "menu.bottom + 6"
                ],
                [
                  "L",
                  "menu.x + 38",
                  "menu.bottom + 2"
                ],
                [
                  "M",
                  "menu.x + 40",
                  "menu.bottom + 6"
                ],
                [
                  "L",
                  "menu.x + 44",
                  "menu.bottom + 2"
                ]
              ],
              when: [
                "menu.width > 0"
              ]
            },
            {
              path: "corner",
              d: [
                [
                  "M",
                  "footer.x - 4.5",
                  "footer.y + 20"
                ],
                [
                  "V",
                  "footer.y + 10"
                ],
                [
                  "L",
                  "footer.x + 10",
                  "footer.y - 4.5"
                ],
                [
                  "H",
                  "footer.x + 28"
                ],
                [
                  "M",
                  "footer.right + 4.5",
                  "footer.bottom - 20"
                ],
                [
                  "V",
                  "footer.bottom - 10"
                ],
                [
                  "L",
                  "footer.right - 10",
                  "footer.bottom + 4.5"
                ],
                [
                  "H",
                  "footer.right - 28"
                ]
              ],
              when: [
                "footer.width > 0"
              ]
            },
            {
              path: "cornerEnd",
              d: [
                [
                  "M",
                  "footer.x + 28",
                  "footer.y - 5"
                ],
                [
                  "H",
                  "footer.x + 52"
                ],
                [
                  "L",
                  "footer.x + 58",
                  "footer.y + 1"
                ],
                [
                  "M",
                  "footer.right - 28",
                  "footer.bottom + 5"
                ],
                [
                  "H",
                  "footer.right - 52"
                ],
                [
                  "L",
                  "footer.right - 58",
                  "footer.bottom - 1"
                ]
              ],
              when: [
                "footer.width > 0"
              ]
            },
            {
              path: "faintCorner",
              d: [
                [
                  "M",
                  "footer.right - 18",
                  "footer.y - 5"
                ],
                [
                  "H",
                  "footer.right - 10"
                ],
                [
                  "L",
                  "footer.right + 5",
                  "footer.y + 10"
                ],
                [
                  "V",
                  "footer.y + 18"
                ],
                [
                  "M",
                  "footer.x + 18",
                  "footer.bottom + 5"
                ],
                [
                  "H",
                  "footer.x + 10"
                ],
                [
                  "L",
                  "footer.x - 5",
                  "footer.bottom - 10"
                ],
                [
                  "V",
                  "footer.bottom - 18"
                ]
              ],
              when: [
                "footer.width > 0"
              ]
            },
            {
              path: "hatch",
              d: [
                [
                  "M",
                  "footer.right - 44",
                  "footer.y - 2"
                ],
                [
                  "L",
                  "footer.right - 40",
                  "footer.y - 6"
                ],
                [
                  "M",
                  "footer.right - 38",
                  "footer.y - 2"
                ],
                [
                  "L",
                  "footer.right - 34",
                  "footer.y - 6"
                ],
                [
                  "M",
                  "footer.right - 32",
                  "footer.y - 2"
                ],
                [
                  "L",
                  "footer.right - 28",
                  "footer.y - 6"
                ],
                [
                  "M",
                  "footer.right - 26",
                  "footer.y - 2"
                ],
                [
                  "L",
                  "footer.right - 22",
                  "footer.y - 6"
                ],
                [
                  "M",
                  "footer.x + 22",
                  "footer.bottom + 6"
                ],
                [
                  "L",
                  "footer.x + 26",
                  "footer.bottom + 2"
                ],
                [
                  "M",
                  "footer.x + 28",
                  "footer.bottom + 6"
                ],
                [
                  "L",
                  "footer.x + 32",
                  "footer.bottom + 2"
                ],
                [
                  "M",
                  "footer.x + 34",
                  "footer.bottom + 6"
                ],
                [
                  "L",
                  "footer.x + 38",
                  "footer.bottom + 2"
                ],
                [
                  "M",
                  "footer.x + 40",
                  "footer.bottom + 6"
                ],
                [
                  "L",
                  "footer.x + 44",
                  "footer.bottom + 2"
                ]
              ],
              when: [
                "footer.width > 0"
              ]
            }
          ]
        },
        glow: {
          colour: "haloGlow",
          size: 0.83
        }
      }
    ]
  }
};

// looks/terminal/theme.json
var theme_default4 = {
  name: "Terminal",
  menuOrder: 2,
  tuner: {
    view: "terminal"
  },
  theme: {
    colours: {
      back: "#150f07",
      panel: "#2a1b08",
      shadow: "#000000",
      ink: "#ffbe66",
      soft: "#d59a52",
      quiet: "#d59a52",
      bright: "#ffffff",
      core: "#ffe08a",
      line: "#c4832f",
      faint: "#b0762d",
      edge: "#80572a",
      note: "#ffa51f",
      sharp: "#ff7145",
      good: "#45d07a",
      ask: "#ffe3b0",
      noteInk: "#1a1003",
      goodInk: "#06230f",
      accent: "#ffa92b",
      play: "#ffa92b",
      focus: "#fff0d4",
      bandEarly: "#c8902a",
      bandRight: "#38b47e",
      bandLate: "#d0705e",
      string1: "#150f07",
      string2: "#150f07",
      string3: "#150f07",
      string4: "#150f07",
      string5: "#150f07",
      string6: "#150f07",
      tabInk: "#ffbe66",
      stateNew: "#ffa92b",
      stateOther: "#ffd28a",
      stateAlready: "#cc8a35",
      stateBroken: "#ff7145",
      stateInk: "#150f07",
      trim: "#c4832f",
      trim2: "#ffbe66",
      trim3: "#ffa51f",
      addYes: "#ffa92b",
      addNo: "#c4832f",
      wash1: "#1a1208",
      wash2: "#0d0904",
      gridColour: "#80572a",
      button1: "none",
      button2: "none",
      button3: "none",
      buttonInk: "#ffbe66",
      buttonEdge: "#c4832f",
      buttonGlow: "#ffa92b55",
      chipFill: "none",
      chipInk: "#ffa51f",
      chipEdge: "#ffa51f",
      title: "#ffbe66",
      titleGlow: "#ffa92b88"
    },
    font: "typewriter",
    smallFont: "typewriter",
    letters: "none",
    glow: 8,
    round: 7,
    pressRound: 2,
    texture: [
      {
        glow: {
          from: "wash1",
          to: "wash2"
        }
      }
    ],
    film: {
      lines: {
        every: 3,
        thick: 1,
        colour: "shadow",
        alpha: 0.267
      }
    },
    strip: "none",
    buttonRound: 2
  }
};

// looks/terminal/game.json
var game_default4 = {
  room: "thin",
  tab: "bracket",
  regions: {
    fill: {
      sides: 0.18,
      right: 0.25
    },
    lines: {
      width: 2,
      dash: "none",
      strength: 1
    },
    fade: "none",
    light: "none",
    words: "spread"
  },
  playLine: {
    width: 5,
    glow: "look"
  },
  barLines: {
    width: 2,
    strength: 0.55
  },
  noteRound: 7,
  verdictRound: "pill",
  frame: {
    paints: {
      grid: {
        stroke: "edge",
        width: 1,
        alpha: 0.35
      },
      tube: {
        fill: "none",
        stroke: "edge",
        width: 3
      },
      amber: {
        fill: "trim2"
      },
      deep: {
        fill: "trim"
      },
      dim: {
        fill: "edge"
      },
      rule: {
        stroke: "trim",
        width: 1.5
      }
    },
    defaults: {
      elements: [
        "path"
      ],
      fill: "none"
    },
    values: {
      up: {
        upright: "1",
        other: "0"
      },
      left: "lanes.x",
      a: "tabs - 4",
      right: "lanes.right",
      middle: "lanes.middle",
      low: "lanes.bottom",
      topRow: {
        upright: "header.bottom",
        other: "max(header.bottom, footer.bottom)"
      },
      mid: "header.middle",
      h: {
        upright: "clamp(header.y - 6, 2, 6)",
        other: "clamp(header.y - 8, 2, 6)"
      },
      foot: {
        upright: "footer.y - 8",
        other: "H - 5"
      },
      turn: "left + a + 24",
      topStart: {
        upright: "turn + 3",
        other: "left"
      },
      column: "ceil(topRow + 6)"
    },
    layers: [
      {
        class: "grid",
        shapes: {
          all: [
            {
              grid: "grid",
              every: 24,
              alignX: "lanes.x + tabs",
              alignY: "lanes.y"
            }
          ]
        }
      },
      {
        class: "edge",
        glow: "edge",
        shapes: {
          all: [
            {
              rect: "tube",
              x: 2.5,
              y: 2.5,
              width: "W - 5",
              height: "H - 5",
              round: "clamp(min(W, H) * .05, 10, 28)"
            }
          ]
        }
      },
      {
        class: "rest",
        shapes: {
          all: [
            {
              when: [
                "up > 0"
              ],
              elbow: "amber",
              x: "left",
              top: 4,
              bottom: "mid",
              arm: "a",
              thick: "h",
              end: "turn",
              turn: "up",
              inner: 3
            },
            {
              when: [
                "up > 0"
              ],
              rect: "deep",
              x: "left",
              y: "mid + 3",
              width: "a",
              height: "middle - (mid + 3)"
            },
            {
              when: [
                "up < 1"
              ],
              rect: "deep",
              x: "left",
              y: "column",
              width: "a",
              height: "middle - column"
            },
            {
              elbow: "dim",
              x: "left",
              top: "middle",
              bottom: "foot",
              arm: "a",
              thick: "h",
              end: "turn",
              turn: "down",
              inner: 3
            },
            {
              bar: [
                [
                  4,
                  "deep"
                ],
                [
                  3,
                  "amber"
                ],
                [
                  3,
                  "deep"
                ],
                [
                  4,
                  "amber"
                ],
                [
                  3,
                  "deep"
                ],
                [
                  2,
                  "amber"
                ]
              ],
              from: "topStart",
              to: "right",
              y: 4,
              thick: "h",
              gap: 3,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              bar: [
                [
                  3,
                  "amber"
                ],
                [
                  2,
                  "deep"
                ],
                [
                  4,
                  "amber"
                ],
                [
                  2,
                  "deep"
                ],
                [
                  3,
                  "amber"
                ],
                [
                  4,
                  "deep"
                ]
              ],
              from: "turn + 3",
              to: "right",
              y: "foot - h",
              thick: "h",
              gap: 3,
              gapFirst: !1,
              roundEnd: !1
            },
            {
              when: [
                "lanes.y - topRow >= 20"
              ],
              ticks: "rule",
              from: "left + tabs",
              to: "right",
              y: "lanes.y - 6",
              every: 24,
              short: [
                2,
                2
              ],
              long: [
                4,
                4
              ],
              longEvery: 4,
              until: "right - 4",
              cross: 5
            },
            {
              when: [
                "low + 6 < foot - h - 6"
              ],
              ticks: "rule",
              from: "left + tabs",
              to: "right",
              y: "low + 6",
              every: 24,
              short: [
                2,
                2
              ],
              long: [
                4,
                4
              ],
              longEvery: 4,
              until: "right - 4",
              cross: 5
            }
          ]
        }
      }
    ]
  }
};

// looks/terminal/addlist.json
var addlist_default4 = {
  rows: {
    row: {
      corner: "square",
      gap: 0,
      padding: [
        4,
        6
      ],
      fill: "tint",
      edge: {
        mix: 35,
        width: 1
      },
      brackets: {
        size: 14,
        thick: 2
      }
    },
    cap: {
      side: "first",
      width: 88,
      fill: "none",
      corner: 0,
      padding: [
        6,
        4
      ],
      number: {
        size: 22,
        brackets: {
          size: 6,
          thick: 2,
          pad: 9
        }
      }
    },
    panel: {
      fill: "none",
      corner: 0,
      padding: [
        10,
        12
      ]
    },
    tint: 14,
    warning: "triangles"
  },
  buttons: {
    kind: "brackets",
    size: 12,
    thick: 2,
    out: 7,
    gap: 20,
    inset: 6,
    padding: 12
  },
  letters: "uppercase"
};

// looks/terminal/home.json
var home_default4 = {
  number: "brackets",
  buttons: "brackets",
  change: "accent",
  tune: "accent",
  add: "accent",
  rows: "brackets",
  row: "accent",
  rowTitle: "ink",
  rowDetail: "soft",
  carryOnEdge: "accent",
  carryOnTitle: "ink",
  linkBox: "brackets",
  linkEdge: "accent",
  linkLabel: "ink",
  name: "brackets",
  strip: {
    blocks: [
      [
        19,
        "trim2"
      ],
      [
        1,
        "none"
      ],
      [
        19,
        "trim2"
      ],
      [
        1,
        "none"
      ],
      [
        19,
        "trim2"
      ],
      [
        1,
        "none"
      ],
      [
        19,
        "trim2"
      ],
      [
        1,
        "none"
      ],
      [
        20,
        "edge"
      ]
    ]
  },
  frame: {
    paints: {
      x: {
        stroke: "trim",
        width: 1.5,
        fill: "none"
      }
    },
    values: {
      s: "4",
      m: "8",
      r: "W - 8",
      cl: "carryOn.x - 6",
      cr: "carryOn.right + 6",
      ct: "carryOn.y - 6",
      cb: "carryOn.bottom + 6"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              when: [
                "carryOn.height > 0"
              ],
              path: "x",
              d: [
                [
                  "M",
                  "cl - s",
                  "ct"
                ],
                [
                  "H",
                  "cl + s"
                ],
                [
                  "M",
                  "cl",
                  "ct - s"
                ],
                [
                  "V",
                  "ct + s"
                ]
              ]
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              path: "x",
              d: [
                [
                  "M",
                  "cr - s",
                  "ct"
                ],
                [
                  "H",
                  "cr + s"
                ],
                [
                  "M",
                  "cr",
                  "ct - s"
                ],
                [
                  "V",
                  "ct + s"
                ]
              ]
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              path: "x",
              d: [
                [
                  "M",
                  "cl - s",
                  "cb"
                ],
                [
                  "H",
                  "cl + s"
                ],
                [
                  "M",
                  "cl",
                  "cb - s"
                ],
                [
                  "V",
                  "cb + s"
                ]
              ]
            },
            {
              when: [
                "carryOn.height > 0"
              ],
              path: "x",
              d: [
                [
                  "M",
                  "cr - s",
                  "cb"
                ],
                [
                  "H",
                  "cr + s"
                ],
                [
                  "M",
                  "cr",
                  "cb - s"
                ],
                [
                  "V",
                  "cb + s"
                ]
              ]
            },
            {
              path: "x",
              d: [
                [
                  "M",
                  "m - s",
                  "songs.y + 40"
                ],
                [
                  "H",
                  "m + s"
                ],
                [
                  "M",
                  "m",
                  "songs.y + 40 - s"
                ],
                [
                  "V",
                  "songs.y + 40 + s"
                ]
              ]
            },
            {
              path: "x",
              d: [
                [
                  "M",
                  "r - s",
                  "link.middle"
                ],
                [
                  "H",
                  "r + s"
                ],
                [
                  "M",
                  "r",
                  "link.middle - s"
                ],
                [
                  "V",
                  "link.middle + s"
                ]
              ]
            }
          ]
        }
      }
    ]
  },
  footFrame: {
    paints: {
      rule: {
        stroke: "edge",
        width: 1,
        fill: "none"
      },
      x: {
        stroke: "trim",
        width: 1.5,
        fill: "none"
      }
    },
    values: {
      y: "4.5",
      s: "4",
      a: "floor(W * .14)",
      b: "floor(W * .86)"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              path: "rule",
              d: [
                [
                  "M",
                  "0",
                  "y"
                ],
                [
                  "H",
                  "W"
                ]
              ]
            },
            {
              path: "x",
              d: [
                [
                  "M",
                  "a - s",
                  "y"
                ],
                [
                  "H",
                  "a + s"
                ],
                [
                  "M",
                  "a",
                  "y - s"
                ],
                [
                  "V",
                  "y + s"
                ]
              ]
            },
            {
              path: "x",
              d: [
                [
                  "M",
                  "b - s",
                  "y"
                ],
                [
                  "H",
                  "b + s"
                ],
                [
                  "M",
                  "b",
                  "y - s"
                ],
                [
                  "V",
                  "y + s"
                ]
              ]
            }
          ]
        }
      }
    ]
  },
  nameShort: 27
};

// looks/terminal/settings.json
var settings_default4 = {};

// looks/terminal/controls.json
var controls_default4 = {
  focus: {
    colour: "good",
    width: 3,
    offset: 2,
    shape: "ring"
  },
  settings: {
    kind: "brackets",
    edge: "buttonEdge",
    ink: "buttonInk",
    gear: "buttonInk"
  }
};

// looks/terminal/tuner.json
var tuner_default4 = {
  colours: {
    quietMix: {
      of: "note",
      into: "soft",
      part: 50
    },
    pale: {
      of: "asking",
      into: "bright",
      part: 55
    },
    coreSharp: {
      of: "pale",
      into: "now",
      part: 70
    },
    coreInTune: {
      of: "bright",
      into: "now",
      part: 66
    },
    rim: {
      of: "line",
      into: "back",
      part: 75
    },
    outlineGlow: {
      of: "trim",
      into: "transparent",
      part: 25
    },
    menuGlow: {
      of: "trim",
      into: "transparent",
      part: 18
    },
    menuFill: {
      of: "line",
      into: "back",
      part: 20
    },
    litFill: {
      of: "now",
      into: "back",
      part: 20
    },
    pegGlow: {
      of: "now",
      into: "transparent",
      part: 55
    },
    statusGlow: {
      of: "now",
      into: "transparent",
      part: 50
    },
    donePost: {
      of: "tuned",
      into: "back",
      part: 80
    },
    doneGlow: {
      of: "tuned",
      into: "transparent",
      part: 50
    },
    glass: {
      of: "edge",
      into: "back",
      part: 30
    }
  },
  tones: {
    idle: {
      now: "quietMix",
      hot: "quietMix",
      glow: 0
    },
    flat: {
      hot: "core"
    },
    sharp: {
      hot: "coreSharp"
    },
    inTune: {
      hot: "coreInTune"
    },
    checkPeg: {
      hot: "pale"
    }
  },
  timing: {
    rise: 0.12,
    fade: 0.9
  },
  paints: {
    rim: {
      fill: "none",
      stroke: "rim",
      width: 13,
      caps: "round"
    },
    cover: {
      fill: "none",
      stroke: "back",
      width: 10.4,
      caps: "round"
    },
    guide: {
      fill: "none",
      stroke: "edge",
      width: 1.1,
      caps: "round"
    },
    arrow: {
      fill: "edge"
    },
    fret: {
      fill: "none",
      stroke: "line",
      width: 2,
      caps: "round",
      alpha: 0.85
    },
    dot: {
      fill: "edge"
    },
    outline: {
      fill: "none",
      stroke: "line",
      width: 2.4,
      caps: "round"
    },
    nut: {
      fill: "back",
      stroke: "line",
      width: 2.4,
      caps: "round"
    },
    post: {
      fill: "none",
      stroke: "line",
      width: 1.3,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "donePost"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    inner: {
      fill: "none",
      stroke: "line",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "hot",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "tuned",
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "done",
            "live"
          ],
          fill: "now",
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "checkPeg"
          ],
          fill: "now",
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    string: {
      fill: "none",
      stroke: "faint",
      width: 1.5,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "pale",
          width: 2.6,
          dash: [
            7,
            6
          ]
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    sounding: {
      fill: "none",
      stroke: "now",
      width: 2.8,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          width: 5
        },
        {
          when: [
            "done",
            "not live",
            "not checkPeg"
          ],
          stroke: "tuned"
        }
      ]
    },
    core: {
      fill: "none",
      stroke: "hot",
      width: 2,
      caps: "round",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 1
        },
        {
          when: [
            "done",
            "not live",
            "not checkPeg"
          ],
          stroke: "tuned"
        }
      ]
    },
    ring: {
      fill: "none",
      stroke: "none",
      width: 1.1,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "not live",
            "not checkPeg"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "focused"
          ],
          stroke: "bright",
          width: 4
        },
        {
          when: [
            "chosen",
            "live"
          ],
          width: 2.6
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          width: 2.6
        }
      ]
    },
    mark: {
      fill: "none",
      stroke: "none",
      width: 2.2,
      caps: "round",
      on: [
        {
          when: [
            "suspected"
          ],
          stroke: "pale",
          dash: [
            5,
            5
          ]
        },
        {
          when: [
            "focused",
            "not chosen"
          ],
          stroke: "bright",
          width: 4
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    second: {
      fill: "none",
      stroke: "none",
      width: 2.2,
      caps: "round",
      on: [
        {
          when: [
            "chosen",
            "inTune"
          ],
          stroke: "now",
          width: 1.5
        },
        {
          when: [
            "chosen",
            "checkPeg"
          ],
          stroke: "now",
          width: 2,
          dash: [
            2,
            7
          ]
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    shaft: {
      fill: "none",
      stroke: "line",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "done",
            "live"
          ],
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "checkPeg"
          ],
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    knob: {
      fill: "back",
      stroke: "line",
      width: 2.2,
      caps: "round",
      on: [
        {
          when: [
            "chosen"
          ],
          fill: "litFill",
          stroke: "now"
        },
        {
          when: [
            "done"
          ],
          fill: "tuned",
          stroke: "tuned"
        },
        {
          when: [
            "chosen",
            "done",
            "live"
          ],
          fill: "now",
          stroke: "now"
        },
        {
          when: [
            "chosen",
            "done",
            "checkPeg"
          ],
          fill: "now",
          stroke: "now"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    tick: {
      fill: "none",
      stroke: "none",
      width: 2,
      caps: "round",
      on: [
        {
          when: [
            "done"
          ],
          stroke: "goodInk"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    wave1: {
      fill: "now",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0.95
        }
      ]
    },
    wave2: {
      fill: "now",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0.7
        }
      ]
    },
    wave3: {
      fill: "now",
      alpha: 0,
      on: [
        {
          when: [
            "live"
          ],
          alpha: 0.45
        }
      ]
    },
    status: {
      fill: "litFill",
      stroke: "now",
      width: 1.5,
      on: [
        {
          when: [
            "not live",
            "not checkPeg"
          ],
          fill: "none",
          dash: [
            4.5,
            4.5
          ]
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    gap: {
      fill: "back",
      on: [
        {
          when: [
            "not live",
            "not checkPeg"
          ],
          fill: "none"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    arc: {
      fill: "none",
      stroke: "now",
      width: 1.5,
      caps: "round",
      alpha: 0.7,
      on: [
        {
          when: [
            "live"
          ],
          width: 7,
          alpha: 1
        }
      ]
    },
    minor: {
      fill: "none",
      stroke: "line",
      width: 1.4,
      caps: "round"
    },
    major: {
      fill: "none",
      stroke: "now",
      width: 2.4,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          stroke: "hot"
        }
      ],
      timing: {
        rise: 0,
        fade: 0
      }
    },
    needle: {
      fill: "back",
      stroke: "now",
      width: 1.6,
      caps: "round",
      on: [
        {
          when: [
            "live"
          ],
          fill: "hot"
        },
        {
          when: [
            "not read"
          ],
          fill: "none",
          stroke: "none"
        }
      ]
    }
  },
  picture: {
    crop: {
      x: 20,
      y: 0,
      width: 320,
      height: 548
    },
    spill: [
      30,
      60,
      0
    ],
    layers: [
      {
        shapes: [
          {
            group: [
              {
                line: "rim",
                of: "head"
              },
              {
                line: "cover",
                of: "head"
              }
            ],
            inside: "head"
          },
          {
            path: "guide",
            d: [
              [
                "M",
                "99 - crown + 7 * inline",
                "9 - 10 * inline"
              ],
              [
                "V",
                "33 - 20 * inline"
              ],
              [
                "M",
                "261 + crown + 4 * inline",
                "9 - 10 * inline"
              ],
              [
                "V",
                "33 - 20 * inline"
              ],
              [
                "M",
                "99 - crown + 7 * inline",
                "14 - 10 * inline"
              ],
              [
                "H",
                "261 + crown + 4 * inline"
              ],
              [
                "M",
                "180 + 5.5 * inline",
                "9 - 10 * inline"
              ],
              [
                "V",
                "14 - 10 * inline"
              ]
            ]
          },
          {
            path: "arrow",
            d: [
              [
                "M",
                "99 - crown + 7 * inline",
                "14 - 10 * inline"
              ],
              [
                "L",
                "107 - crown + 7 * inline",
                "11.4 - 10 * inline"
              ],
              [
                "V",
                "16.6 - 10 * inline"
              ],
              [
                "Z"
              ],
              [
                "M",
                "261 + crown + 4 * inline",
                "14 - 10 * inline"
              ],
              [
                "L",
                "253 + crown + 4 * inline",
                "11.4 - 10 * inline"
              ],
              [
                "V",
                "16.6 - 10 * inline"
              ],
              [
                "Z"
              ]
            ]
          },
          {
            when: [
              "inline < 1"
            ],
            path: "guide",
            d: [
              [
                "M",
                "centre - 7",
                62
              ],
              [
                "H",
                "centre + 7"
              ],
              [
                "M",
                "centre",
                55
              ],
              [
                "V",
                69
              ],
              [
                "M",
                "centre",
                98
              ],
              [
                "V",
                238
              ],
              [
                "M",
                "centre - 7",
                169
              ],
              [
                "H",
                "centre + 7"
              ]
            ]
          },
          {
            when: [
              "inline < 1"
            ],
            repeat: 13,
            shapes: [
              {
                path: "guide",
                d: [
                  [
                    "M",
                    "centre - 4",
                    "106 + 11 * k"
                  ],
                  [
                    "H",
                    "centre + 4"
                  ]
                ]
              }
            ]
          }
        ]
      },
      {
        on: [
          "right"
        ],
        timing: {
          rise: 0.3,
          fade: 0.3
        },
        shapes: [
          {
            path: "guide",
            d: [
              [
                "M",
                "centre - 58",
                "nut.y + 5"
              ],
              [
                "H",
                "centre - 80"
              ],
              [
                "M",
                "centre - 74",
                "nut.y + 8"
              ],
              [
                "V",
                544
              ]
            ]
          },
          {
            repeat: 15,
            shapes: [
              {
                path: "guide",
                d: [
                  [
                    "M",
                    "centre - 74",
                    "nut.y + 22 + 14.5 * k"
                  ],
                  [
                    "H",
                    "centre - 79"
                  ]
                ]
              }
            ]
          },
          {
            path: "guide",
            d: [
              [
                "M",
                "centre - 99",
                276
              ],
              [
                "H",
                "centre - 85"
              ],
              [
                "M",
                "centre - 92",
                269
              ],
              [
                "V",
                283
              ]
            ]
          },
          {
            path: "arrow",
            d: [
              [
                "M",
                "centre - 74",
                "nut.y + 5"
              ],
              [
                "L",
                "centre - 76.6",
                "nut.y + 13"
              ],
              [
                "H",
                "centre - 71.4"
              ],
              [
                "Z"
              ],
              [
                "M",
                "centre - 74",
                544
              ],
              [
                "L",
                "centre - 76.6",
                536
              ],
              [
                "H",
                "centre - 71.4"
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      },
      {
        on: [
          "left"
        ],
        timing: {
          rise: 0.3,
          fade: 0.3
        },
        shapes: [
          {
            path: "guide",
            d: [
              [
                "M",
                "centre + 58",
                "nut.y + 5"
              ],
              [
                "H",
                "centre + 80"
              ],
              [
                "M",
                "centre + 74",
                "nut.y + 8"
              ],
              [
                "V",
                544
              ]
            ]
          },
          {
            repeat: 15,
            shapes: [
              {
                path: "guide",
                d: [
                  [
                    "M",
                    "centre + 74",
                    "nut.y + 22 + 14.5 * k"
                  ],
                  [
                    "H",
                    "centre + 79"
                  ]
                ]
              }
            ]
          },
          {
            path: "guide",
            d: [
              [
                "M",
                "centre + 85",
                276
              ],
              [
                "H",
                "centre + 99"
              ],
              [
                "M",
                "centre + 92",
                269
              ],
              [
                "V",
                283
              ]
            ]
          },
          {
            path: "arrow",
            d: [
              [
                "M",
                "centre + 74",
                "nut.y + 5"
              ],
              [
                "L",
                "centre + 71.4",
                "nut.y + 13"
              ],
              [
                "H",
                "centre + 76.6"
              ],
              [
                "Z"
              ],
              [
                "M",
                "centre + 74",
                544
              ],
              [
                "L",
                "centre + 71.4",
                536
              ],
              [
                "H",
                "centre + 76.6"
              ],
              [
                "Z"
              ]
            ]
          }
        ]
      },
      {
        per: "string",
        shapes: [
          {
            when: [
              "inline < 1"
            ],
            path: "guide",
            d: [
              [
                "M",
                "post.x",
                "post.y - post.r - 5"
              ],
              [
                "V",
                "post.y - post.r - 12"
              ],
              [
                "M",
                "post.x",
                "post.y + post.r + 5"
              ],
              [
                "V",
                "post.y + post.r + 12"
              ],
              [
                "M",
                "post.x - side * (post.r + 5)",
                "post.y"
              ],
              [
                "H",
                "post.x - side * (post.r + 11)"
              ],
              [
                "M",
                "peg.x + 29 * side",
                "peg.y"
              ],
              [
                "H",
                "peg.x + 38 * side"
              ]
            ]
          }
        ]
      },
      {
        shapes: [
          {
            line: "fret",
            of: "frets"
          },
          {
            dot: "dot",
            x: "centre",
            y: 515,
            r: 5
          }
        ]
      },
      {
        glow: [
          {
            colour: "outlineGlow",
            size: 0.375,
            steady: !0
          }
        ],
        shapes: [
          {
            line: "outline",
            of: "headAndNeck"
          },
          {
            line: "nut",
            of: "nut",
            thick: 11,
            spare: 2,
            round: 3
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "now",
            size: 0.333,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 1,
            when: [
              "chosen"
            ],
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            dot: "post",
            x: "post.x",
            y: "post.y",
            r: "post.r + 2.5"
          },
          {
            path: "post",
            d: [
              [
                "M",
                "post.x",
                "post.y - (post.r + .5)"
              ],
              [
                "L",
                "post.x + 0.866 * (post.r + .5)",
                "post.y - 0.5 * (post.r + .5)"
              ],
              [
                "L",
                "post.x + 0.866 * (post.r + .5)",
                "post.y + 0.5 * (post.r + .5)"
              ],
              [
                "L",
                "post.x",
                "post.y + (post.r + .5)"
              ],
              [
                "L",
                "post.x - 0.866 * (post.r + .5)",
                "post.y + 0.5 * (post.r + .5)"
              ],
              [
                "L",
                "post.x - 0.866 * (post.r + .5)",
                "post.y - 0.5 * (post.r + .5)"
              ],
              [
                "Z"
              ]
            ]
          },
          {
            dot: "inner",
            x: "post.x",
            y: "post.y",
            r: ".58 * post.r"
          }
        ]
      },
      {
        per: "string",
        on: [
          "not chosen"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        shapes: [
          {
            line: "string",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        on: [
          "chosen"
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        raise: [
          "chosen"
        ],
        glow: [
          {
            colour: "now",
            size: 0.333,
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          },
          {
            colour: "now",
            size: 1,
            on: [
              {
                when: [
                  "chosen",
                  "done",
                  "not live",
                  "not checkPeg"
                ],
                colour: "tuned"
              }
            ]
          }
        ],
        shapes: [
          {
            line: "sounding",
            of: "string"
          },
          {
            line: "core",
            of: "string"
          }
        ]
      },
      {
        per: "string",
        glow: [
          {
            colour: "pegGlow",
            size: 0.6,
            when: [
              "chosen",
              "not done"
            ]
          },
          {
            colour: "doneGlow",
            size: 0.75,
            when: [
              "done"
            ],
            steady: !0
          }
        ],
        shapes: [
          {
            dot: "ring",
            x: "peg.x + 6 * side",
            y: "peg.y",
            r: "25 - 5 * inline"
          },
          {
            dot: "mark",
            x: "peg.x + 6 * side",
            y: "peg.y",
            r: "25 - 5 * inline"
          },
          {
            dot: "second",
            x: "peg.x + 6 * side",
            y: "peg.y",
            r: "29 - 6 * inline"
          },
          {
            group: [
              {
                path: "shaft",
                d: [
                  [
                    "M",
                    10,
                    -7
                  ],
                  [
                    "H",
                    14
                  ],
                  [
                    "V",
                    7
                  ],
                  [
                    "H",
                    10
                  ],
                  [
                    "M",
                    14,
                    -4.5
                  ],
                  [
                    "H",
                    27
                  ],
                  [
                    "M",
                    14,
                    4.5
                  ],
                  [
                    "H",
                    27
                  ]
                ]
              },
              {
                path: "knob",
                d: [
                  [
                    "M",
                    -14,
                    -16
                  ],
                  [
                    "H",
                    1.5
                  ],
                  [
                    "Q",
                    4,
                    -16,
                    5,
                    -13.5
                  ],
                  [
                    "L",
                    10,
                    -6
                  ],
                  [
                    "V",
                    6
                  ],
                  [
                    "L",
                    5,
                    13.5
                  ],
                  [
                    "Q",
                    4,
                    16,
                    1.5,
                    16
                  ],
                  [
                    "H",
                    -14
                  ],
                  [
                    "Q",
                    -17,
                    16,
                    -19.5,
                    11
                  ],
                  [
                    "Q",
                    -24,
                    0,
                    -19.5,
                    -11
                  ],
                  [
                    "Q",
                    -17,
                    -16,
                    -14,
                    -16
                  ],
                  [
                    "Z"
                  ]
                ]
              }
            ],
            at: [
              "peg.x",
              "peg.y"
            ],
            turn: "peg.angle",
            scale: [
              1,
              "1 - .15 * inline"
            ]
          },
          {
            path: "tick",
            d: [
              [
                "M",
                "post.x - 3.6",
                "post.y + .2"
              ],
              [
                "L",
                "post.x - 1",
                "post.y + 3"
              ],
              [
                "L",
                "post.x + 3.7",
                "post.y - 2.6"
              ]
            ]
          }
        ]
      }
    ],
    number: [
      {
        x: "peg.x + 6 * side",
        y: "peg.y + 6",
        room: 20,
        size: 17,
        weight: 600,
        ink: "soft",
        on: [
          {
            when: [
              "chosen"
            ],
            ink: "hot"
          },
          {
            when: [
              "done"
            ],
            ink: "goodInk"
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        }
      }
    ]
  },
  gauge: {
    space: {
      least: 120,
      most: 210,
      height: {
        units: 284,
        least: 176
      }
    },
    side: "chosen",
    layers: [
      {
        per: "side",
        glow: [
          {
            colour: "now",
            size: 1
          }
        ],
        shapes: [
          {
            path: "wave1",
            d: [
              [
                "M",
                "W / 2 - 23.35",
                8
              ],
              [
                "A",
                2.5,
                6,
                0,
                0,
                0,
                "W / 2 - 23.35",
                20
              ],
              [
                "A",
                0.5,
                6,
                0,
                0,
                1,
                "W / 2 - 23.35",
                8
              ],
              [
                "Z"
              ],
              [
                "M",
                "W / 2 + 23.35",
                8
              ],
              [
                "A",
                2.5,
                6,
                0,
                0,
                1,
                "W / 2 + 23.35",
                20
              ],
              [
                "A",
                0.5,
                6,
                0,
                0,
                0,
                "W / 2 + 23.35",
                8
              ],
              [
                "Z"
              ]
            ]
          },
          {
            path: "wave2",
            d: [
              [
                "M",
                "W / 2 - 30.35",
                4.5
              ],
              [
                "A",
                2.5,
                9.5,
                0,
                0,
                0,
                "W / 2 - 30.35",
                23.5
              ],
              [
                "A",
                0.5,
                9.5,
                0,
                0,
                1,
                "W / 2 - 30.35",
                4.5
              ],
              [
                "Z"
              ],
              [
                "M",
                "W / 2 + 30.35",
                4.5
              ],
              [
                "A",
                2.5,
                9.5,
                0,
                0,
                1,
                "W / 2 + 30.35",
                23.5
              ],
              [
                "A",
                0.5,
                9.5,
                0,
                0,
                0,
                "W / 2 + 30.35",
                4.5
              ],
              [
                "Z"
              ]
            ]
          },
          {
            path: "wave3",
            d: [
              [
                "M",
                "W / 2 - 37.35",
                1
              ],
              [
                "A",
                2.5,
                13,
                0,
                0,
                0,
                "W / 2 - 37.35",
                27
              ],
              [
                "A",
                0.5,
                13,
                0,
                0,
                1,
                "W / 2 - 37.35",
                1
              ],
              [
                "Z"
              ],
              [
                "M",
                "W / 2 + 37.35",
                1
              ],
              [
                "A",
                2.5,
                13,
                0,
                0,
                1,
                "W / 2 + 37.35",
                27
              ],
              [
                "A",
                0.5,
                13,
                0,
                0,
                0,
                "W / 2 + 37.35",
                1
              ],
              [
                "Z"
              ]
            ]
          },
          {
            group: [
              {
                fan: "arc",
                x: "-38 * d",
                y: 75,
                spread: 55,
                d: [
                  [
                    "M",
                    1,
                    80
                  ],
                  [
                    "A",
                    -1,
                    80
                  ]
                ]
              },
              {
                cents: [
                  5,
                  -5,
                  10,
                  -10,
                  50,
                  -50,
                  75,
                  -75
                ],
                shapes: [
                  {
                    fan: "minor",
                    x: "-38 * d",
                    y: 75,
                    spread: 55,
                    d: [
                      [
                        "M",
                        "v",
                        63
                      ],
                      [
                        "L",
                        "v",
                        70
                      ]
                    ]
                  }
                ]
              },
              {
                cents: [
                  0,
                  25,
                  -25,
                  100,
                  -100
                ],
                shapes: [
                  {
                    fan: "major",
                    x: "-38 * d",
                    y: 75,
                    spread: 55,
                    d: [
                      [
                        "M",
                        "v",
                        60
                      ],
                      [
                        "L",
                        "v",
                        83
                      ]
                    ]
                  }
                ]
              },
              {
                needle: [
                  {
                    path: "needle",
                    d: [
                      [
                        "M",
                        "-38 * d",
                        70.5
                      ],
                      [
                        "L",
                        "16 * d",
                        73.8
                      ],
                      [
                        "Q",
                        "18 * d",
                        75,
                        "16 * d",
                        76.2
                      ],
                      [
                        "L",
                        "-38 * d",
                        79.5
                      ],
                      [
                        "Z"
                      ]
                    ]
                  },
                  {
                    dot: "needle",
                    x: "-38 * d",
                    y: 75,
                    r: 7
                  }
                ],
                about: [
                  "-38 * d",
                  75
                ],
                turn: "-55 * d"
              }
            ],
            at: [
              "W / 2",
              73
            ],
            scale: [
              "(H - 103.5) / 150",
              "(H - 103.5) / 150"
            ]
          }
        ]
      },
      {
        glow: [
          {
            colour: "statusGlow",
            size: 0.5
          }
        ],
        shapes: [
          {
            rect: "status",
            x: "W / 2 - 63.25",
            y: 31.75,
            width: 126.5,
            height: 20.5,
            round: 5.25
          },
          {
            rect: "gap",
            x: "W / 2 - 53.5",
            y: 30.5,
            width: 4,
            height: 2
          },
          {
            rect: "gap",
            x: "W / 2 + 49.5",
            y: 30.5,
            width: 4,
            height: 2
          },
          {
            rect: "gap",
            x: "W / 2 - 53.5",
            y: 51.5,
            width: 4,
            height: 2
          },
          {
            rect: "gap",
            x: "W / 2 + 49.5",
            y: 51.5,
            width: 4,
            height: 2
          }
        ]
      }
    ],
    words: {
      note: {
        x: "W / 2",
        y: 22,
        room: 37,
        size: 23,
        weight: 600,
        ink: "ink",
        on: [
          {
            when: [
              "live"
            ],
            ink: "hot"
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        },
        glow: {
          colour: "now",
          size: 1
        }
      },
      heardNote: {
        x: "W / 2 + min(20, 15 + H / 100) * d",
        y: "H - 31.6",
        room: 40,
        size: 11,
        ink: "soft",
        on: [
          {
            when: [
              "live"
            ],
            ink: "now"
          }
        ],
        align: "out"
      },
      reading: {
        x: "W / 2",
        y: 46.2,
        room: 117,
        size: 12,
        weight: 600,
        ink: "hot",
        on: [
          {
            when: [
              "not live",
              "not checkPeg"
            ],
            ink: "soft"
          },
          {
            when: [
              "pegAsked"
            ],
            caps: !0
          }
        ],
        timing: {
          rise: 0,
          fade: 0
        }
      },
      age: {
        x: "W / 2",
        y: 66.7,
        room: 120,
        size: 11,
        ink: "soft"
      },
      cents: {
        x: "W / 2 + min(20, 15 + H / 100) * d",
        y: 81.7,
        room: 40,
        size: 11,
        ink: "soft",
        on: [
          {
            when: [
              "live"
            ],
            ink: "now"
          }
        ],
        align: "out"
      },
      heardHz: {
        x: "W / 2 - 50",
        y: "H - 16.8",
        align: "start",
        room: 100,
        size: 11,
        ink: "soft",
        tabular: !0
      },
      targetHz: {
        x: "W / 2 - 50",
        y: "H - 3.1",
        align: "start",
        room: 100,
        size: 11,
        ink: "soft",
        tabular: !0
      },
      low: {
        x: "W / 2 - d * ((H - 103.5) / 75 + 13.3)",
        room: 27,
        size: 11,
        ink: "soft",
        y: "H - 31.6"
      },
      high: {
        x: "W / 2 - d * ((H - 103.5) / 75 + 13.3)",
        room: 27,
        size: 11,
        ink: "soft",
        y: 81.7
      },
      doubt: {
        x: "W / 2 - d * ((H - 103.5) / 75 + 13.3)",
        y: "H / 2 + 36.5",
        room: 27,
        size: 44,
        weight: 600,
        ink: "hot",
        glow: {
          colour: "now",
          size: 1
        }
      }
    }
  },
  page: {
    caption: {
      ink: "ink",
      size: 16,
      weight: 500,
      on: [
        {
          when: [
            "finished"
          ],
          ink: "tuned"
        }
      ],
      long: {
        over: 60,
        size: 12.5
      }
    },
    advice: {
      ink: "ink",
      size: 17,
      on: [
        {
          when: [
            "not live"
          ],
          alpha: 0.75
        }
      ]
    },
    count: {
      size: 11,
      ink: "soft"
    },
    string: {
      size: 11,
      ink: "soft"
    },
    strung: {
      ink: "ink",
      size: 16
    }
  },
  arrange: {
    header: "sides"
  },
  buttons: {
    menu: {
      ink: "ink",
      size: {
        least: 11.5,
        percent: 5.56,
        plus: -8.5,
        most: 17
      },
      weight: 500
    },
    start: {
      fill: "accent",
      ink: "noteInk",
      size: 15,
      weight: 600
    },
    again: {
      fill: "back",
      ink: "ink",
      edge: "line",
      size: 15,
      weight: 500
    }
  },
  margins: {
    advice: [
      6,
      0,
      4,
      0
    ],
    header: [
      0,
      6,
      0,
      6
    ]
  },
  panels: {
    menu: {
      corner: {
        kind: "round",
        size: 7
      },
      edge: {
        colour: "line",
        width: 2
      },
      gaps: {
        from: 11,
        size: 4
      },
      fill: "menuFill",
      glow: {
        colour: "menuGlow",
        size: 1.5
      }
    }
  },
  frame: {
    values: {},
    paints: {
      corner: {
        fill: "edge"
      },
      small: {
        fill: "faint"
      },
      curve: {
        fill: "line",
        alpha: 0.8
      }
    },
    layers: [
      {
        shapes: {
          all: [
            {
              rect: "corner",
              x: "stage.x",
              y: "stage.y",
              width: 13,
              height: 1.5
            },
            {
              rect: "corner",
              x: "stage.x",
              y: "stage.y",
              width: 1.5,
              height: 13
            },
            {
              rect: "corner",
              x: "stage.right - 13",
              y: "stage.y",
              width: 13,
              height: 1.5
            },
            {
              rect: "corner",
              x: "stage.right - 1.5",
              y: "stage.y",
              width: 1.5,
              height: 13
            },
            {
              rect: "corner",
              x: "stage.x",
              y: "stage.bottom - 1.5",
              width: 13,
              height: 1.5
            },
            {
              rect: "corner",
              x: "stage.x",
              y: "stage.bottom - 13",
              width: 1.5,
              height: 13
            },
            {
              rect: "corner",
              x: "stage.right - 13",
              y: "stage.bottom - 1.5",
              width: 13,
              height: 1.5
            },
            {
              rect: "corner",
              x: "stage.right - 1.5",
              y: "stage.bottom - 13",
              width: 1.5,
              height: 13
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.x - 14",
              y: "advice.middle - 17",
              width: 8,
              height: 1.5
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.x - 14",
              y: "advice.middle - 17",
              width: 1.5,
              height: 8
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.right + 14 - 8",
              y: "advice.middle - 17",
              width: 8,
              height: 1.5
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.right + 14 - 1.5",
              y: "advice.middle - 17",
              width: 1.5,
              height: 8
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.x - 14",
              y: "advice.middle + 17 - 1.5",
              width: 8,
              height: 1.5
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.x - 14",
              y: "advice.middle + 17 - 8",
              width: 1.5,
              height: 8
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.right + 14 - 8",
              y: "advice.middle + 17 - 1.5",
              width: 8,
              height: 1.5
            },
            {
              when: [
                "advice.width > 0"
              ],
              rect: "small",
              x: "advice.right + 14 - 1.5",
              y: "advice.middle + 17 - 8",
              width: 1.5,
              height: 8
            },
            {
              path: "curve",
              d: [
                [
                  "M",
                  "footer.x - 8",
                  "footer.y + 6"
                ],
                [
                  "A",
                  "footer.width / 2 + 8",
                  6,
                  0,
                  0,
                  1,
                  "footer.right + 8",
                  "footer.y + 6"
                ],
                [
                  "A",
                  "footer.width / 2 + 8",
                  4.5,
                  0,
                  0,
                  0,
                  "footer.x - 8",
                  "footer.y + 6"
                ],
                [
                  "Z"
                ]
              ]
            }
          ]
        }
      }
    ]
  },
  backdrop: {
    outside: "shadow",
    edge: {
      colour: "glass",
      width: 1.5
    },
    d: [
      [
        "M",
        "W * .06",
        "H * .016"
      ],
      [
        "Q",
        "W * .5",
        "-H * .008",
        "W * .94",
        "H * .016"
      ],
      [
        "Q",
        "W * .98",
        "H * .019",
        "W * .984",
        "H * .05"
      ],
      [
        "Q",
        "W * 1.01",
        "H * .5",
        "W * .984",
        "H * .95"
      ],
      [
        "Q",
        "W * .98",
        "H * .981",
        "W * .94",
        "H * .984"
      ],
      [
        "Q",
        "W * .5",
        "H * 1.008",
        "W * .06",
        "H * .984"
      ],
      [
        "Q",
        "W * .02",
        "H * .981",
        "W * .016",
        "H * .95"
      ],
      [
        "Q",
        "-W * .01",
        "H * .5",
        "W * .016",
        "H * .05"
      ],
      [
        "Q",
        "W * .02",
        "H * .019",
        "W * .06",
        "H * .016"
      ],
      [
        "Z"
      ]
    ]
  }
};

// src/shared/look-files.ts
function assemble(files) {
  let { name: name2, menuOrder, theme, tuner } = files.theme;
  return { name: name2, menuOrder, theme, shapes: { ...files.addlist, ...files.controls }, game: files.game, home: files.home, settings: files.settings, ...files.choose === void 0 ? {} : { choose: files.choose }, tuner };
}
var LOOK_FILES = {
  headstock: assemble({ theme: theme_default2, game: game_default2, addlist: addlist_default2, home: home_default2, settings: settings_default2, controls: controls_default2 }),
  console: assemble({ theme: theme_default, game: game_default, addlist: addlist_default, home: home_default, settings: settings_default, choose: choose_default, controls: controls_default }),
  terminal: assemble({ theme: theme_default4, game: game_default4, addlist: addlist_default4, home: home_default4, settings: settings_default4, controls: controls_default4 }),
  neon: assemble({ theme: theme_default3, game: game_default3, addlist: addlist_default3, home: home_default3, settings: settings_default3, controls: controls_default3 })
}, TUNER_DRAWINGS = { headstock: tuner_default2, console: tuner_default, terminal: tuner_default4, neon: tuner_default3 }, TUNER_DRAWN = {
  headstock: !1,
  console: !1,
  terminal: !1,
  neon: !0
};

// src/shared/checked-look.ts
var CHECKED = /* @__PURE__ */ new WeakSet(), freeze = (value) => (typeof value == "object" && value !== null && (Object.values(value).forEach(freeze), Object.freeze(value)), value);
function markChecked(look2) {
  return CHECKED.add(freeze(look2)), look2;
}
var isChecked = (look2) => typeof look2 == "object" && look2 !== null && CHECKED.has(look2);

// src/shared/look-expr.ts
var RECTS = ["header", "board", "footer", "lanes"], FIELDS = ["x", "y", "width", "height", "right", "bottom", "middle"], BARE = ["tabs", "W", "H"], FUNCTIONS = { min: [1, 8], max: [1, 8], clamp: [3, 3], floor: [1, 1], ceil: [1, 1] }, FUNCTION_NAMES = Object.keys(FUNCTIONS), ExprError = class extends Error {
};
function tokens(text2) {
  let found = [], pattern = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z]+)?)|(>=|<=|[-+*/(),<>]))/y, at = 0;
  for (; at < text2.length && !/^\s*$/.test(text2.slice(at)); ) {
    pattern.lastIndex = at;
    let m = pattern.exec(text2);
    if (!m) throw new ExprError(`can't read "${text2.slice(at).trim().slice(0, 12)}"`);
    at = pattern.lastIndex, m[1] !== void 0 ? found.push({ kind: "number", value: Number(m[1]) }) : m[2] !== void 0 ? found.push({ kind: "name", name: m[2] }) : found.push({ kind: "sym", sym: m[3] });
  }
  return found;
}
function parse(text2, comparison2) {
  if (typeof text2 != "string") throw new ExprError("not text");
  if (text2.length > 200) throw new ExprError("longer than 200 characters");
  let list3 = tokens(text2), i = 0, peek = () => list3[i], sym = (s) => {
    let t = list3[i];
    return t?.kind === "sym" && t.sym === s ? (i++, !0) : !1;
  }, deeper = (depth2) => {
    if (depth2 + 1 > 8) throw new ExprError("deeper than 8 levels");
    return depth2 + 1;
  }, sum2 = (depth2) => {
    let left2 = product(depth2);
    for (; ; )
      if (sym("+")) left2 = { kind: "op", op: "+", left: left2, right: product(depth2) };
      else if (sym("-")) left2 = { kind: "op", op: "-", left: left2, right: product(depth2) };
      else return left2;
  }, product = (depth2) => {
    let left2 = unary(depth2);
    for (; ; )
      if (sym("*")) left2 = { kind: "op", op: "*", left: left2, right: unary(depth2) };
      else if (sym("/")) {
        let right = unary(depth2);
        if (right.kind !== "number" || !(right.value > 0)) throw new ExprError('"/" divides only by a positive number written out');
        left2 = { kind: "op", op: "/", left: left2, right };
      } else return left2;
  }, unary = (depth2) => sym("-") ? { kind: "negate", of: unary(deeper(depth2)) } : atom(depth2), atom = (depth2) => {
    let t = peek();
    if (!t) throw new ExprError("ends too soon");
    if (sym("(")) {
      let inside = sum2(deeper(depth2));
      if (!sym(")")) throw new ExprError("a bracket is not closed");
      return inside;
    }
    if (i++, t.kind === "number") return { kind: "number", value: t.value };
    if (t.kind === "sym") throw new ExprError(`"${t.sym}" where a number belongs`);
    if (Object.hasOwn(FUNCTIONS, t.name) && sym("(")) {
      let args = [], next2 = deeper(depth2);
      do
        args.push(sum2(next2));
      while (sym(","));
      if (!sym(")")) throw new ExprError(`${t.name}( is not closed`);
      let [least, most] = FUNCTIONS[t.name];
      if (args.length < least || args.length > most) throw new ExprError(`${t.name} takes ${least === most ? least : `${least} to ${most}`} numbers`);
      return { kind: "call", fn: t.name, args };
    }
    return { kind: "name", name: t.name };
  }, left = sum2(0), result = left;
  if (comparison2) {
    let op = [">=", "<=", ">", "<"].find((o) => sym(o));
    if (!op) throw new ExprError("is not a comparison (>=, <=, >, <)");
    result = { op, left, right: sum2(0) };
  }
  if (i < list3.length) throw new ExprError(`more after the end: "${String(list3[i].sym ?? list3[i].name ?? list3[i].value)}"`);
  return result;
}
var parseExpr = (text2) => parse(text2, !1), parseComparison = (text2) => parse(text2, !0);
function namesIn(e) {
  if ("op" in e && !("kind" in e)) return [...namesIn(e.left), ...namesIn(e.right)];
  let x = e;
  switch (x.kind) {
    case "number":
      return [];
    case "name":
      return [x.name];
    case "negate":
      return namesIn(x.of);
    case "op":
      return [...namesIn(x.left), ...namesIn(x.right)];
    case "call":
      return x.args.flatMap(namesIn);
  }
}
function partsOf(e) {
  return 1 + (e.kind === "negate" ? partsOf(e.of) : e.kind === "op" ? partsOf(e.left) + partsOf(e.right) : e.kind === "call" ? e.args.reduce((n5, a) => n5 + partsOf(a), 0) : 0);
}
var isAnchorName = (name2, rects = RECTS, bare = BARE) => bare.includes(name2) || rects.some((r) => FIELDS.some((f) => name2 === `${r}.${f}`));
function evaluate(e, names) {
  switch (e.kind) {
    case "number":
      return e.value;
    case "name":
      return names(e.name);
    case "negate":
      return -evaluate(e.of, names);
    case "op": {
      let l = evaluate(e.left, names), r = evaluate(e.right, names);
      return e.op === "+" ? l + r : e.op === "-" ? l - r : e.op === "*" ? l * r : l / r;
    }
    case "call": {
      let v = e.args.map((a) => evaluate(a, names));
      return e.fn === "floor" ? Math.floor(v[0]) : e.fn === "ceil" ? Math.ceil(v[0]) : e.fn === "min" ? Math.min(...v) : e.fn === "max" ? Math.max(...v) : Math.max(v[1], Math.min(v[2], v[0]));
    }
  }
}
function holds(c, names) {
  let l = evaluate(c.left, names), r = evaluate(c.right, names);
  return c.op === ">=" ? l >= r : c.op === "<=" ? l <= r : c.op === ">" ? l > r : l < r;
}
function bounds(e, names) {
  switch (e.kind) {
    case "number":
      return [e.value, e.value];
    case "name":
      return names(e.name);
    case "negate": {
      let [lo, hi] = bounds(e.of, names);
      return [-hi, -lo];
    }
    case "op": {
      let [a, b] = bounds(e.left, names), [c, d] = bounds(e.right, names);
      if (e.op === "+") return [a + c, b + d];
      if (e.op === "-") return [a - d, b - c];
      if (e.op === "/") {
        if (!(c > 0)) return [-1 / 0, 1 / 0];
        let q = [a / c, a / d, b / c, b / d];
        return [Math.min(...q), Math.max(...q)];
      }
      let all = [a * c, a * d, b * c, b * d];
      return all.some(Number.isNaN) ? [NaN, NaN] : [Math.min(...all), Math.max(...all)];
    }
    case "call": {
      let v = e.args.map((a) => bounds(a, names));
      if (e.fn === "min") return [Math.min(...v.map((x2) => x2[0])), Math.min(...v.map((x2) => x2[1]))];
      if (e.fn === "max") return [Math.max(...v.map((x2) => x2[0])), Math.max(...v.map((x2) => x2[1]))];
      if (e.fn === "floor") return [Math.floor(v[0][0]), Math.floor(v[0][1])];
      if (e.fn === "ceil") return [Math.ceil(v[0][0]), Math.ceil(v[0][1])];
      let [x, lo, hi] = v;
      return [Math.max(lo[0], Math.min(hi[0], x[0])), Math.max(lo[1], Math.min(hi[1], x[1]))];
    }
  }
}

// src/shared/art-data.ts
var SVG = "http://www.w3.org/2000/svg", refuse = (what, v) => {
  throw new Error(`not drawn: ${what} ${String(JSON.stringify(v)).slice(0, 40)}`);
}, finite = (v) => typeof v == "number" && Number.isFinite(v) ? v : refuse("not a finite number", v), known = (list3, what, v) => typeof v == "string" && list3.includes(v) ? v : refuse(`not ${what}`, v), word = (v) => typeof v == "string" && /^[a-z][a-z0-9-]{0,39}$/i.test(v) ? v : refuse("not a plain name", v), LETTERS = Object.keys(COMMANDS), written = (text2, ...numbers2) => String.raw({ raw: text2 }, ...numbers2.map(finite)), at1 = (v) => Math.round(finite(v) * 10) / 10, rect = (cls, x, y, w, h, round2 = 0, always = !1) => always || finite(w) > 0 && finite(h) > 0 ? `<rect class="${cls}" x="${at1(x)}" y="${at1(y)}" width="${at1(w)}" height="${at1(h)}" rx="${at1(round2)}"/>` : "";
function elbow(cls, x, top2, bottom, a, b, end, down, outer, inner) {
  let d = down ? written`M${x} ${top2}H${x + a}V${bottom - b - inner}A${inner} ${inner} 0 0 0 ${x + a + inner} ${bottom - b}H${end}V${bottom}H${x + outer}A${outer} ${outer} 0 0 1 ${x} ${bottom - outer}Z` : written`M${x} ${bottom}V${top2 + outer}A${outer} ${outer} 0 0 1 ${x + outer} ${top2}H${end}V${top2 + b}H${x + a + inner}A${inner} ${inner} 0 0 0 ${x + a} ${top2 + b + inner}V${bottom}Z`;
  return bottom - top2 > b + inner && end - x > a + inner ? `<path class="${cls}" d="${d.replace(/\d+\.\d+/g, (v) => String(at1(Number(v))))}"/>` : "";
}
function bar(x, end, y, h, gap, gapFirst, roundEnd, blocks) {
  let room = end - x - gap * blocks.length, total = blocks.reduce((s, [share]) => s + share, 0), from = gapFirst ? x + gap : x;
  return blocks.map(([share, cls], i) => {
    let w = room * share / total, drawn2 = i === blocks.length - 1 && roundEnd ? rect(cls, from, y, w, h, h / 2) + rect(cls, from, y, w - h / 2, h) : rect(cls, from, y, w, h);
    return from += w + gap, drawn2;
  }).join("");
}
var path = (cls, d) => `<path class="${cls}" d="${d.replace(/-?\d+\.\d+/g, (v) => String(at1(Number(v))))}"/>`, dot = (cls, x, y, r) => `<circle class="${cls}" cx="${at1(x)}" cy="${at1(y)}" r="${finite(r)}"/>`, apart = (every, least, across) => {
  (finite(every) < least || finite(across) / every > LINES.most) && refuse("too many lines, every", every);
};
function grid(cls, W, H, every, alignX, alignY) {
  let d = [];
  apart(every, LINES.gridEvery, Math.max(W, H));
  for (let x = alignX % every; x < W; x += every) d.push(`M${at1(x)} 0V${finite(H)}`);
  for (let y = alignY % every; y < H; y += every) d.push(`M0 ${at1(y)}H${finite(W)}`);
  return `<path class="${cls}" d="${d.join("")}"/>`;
}
function ticks(cls, from, to, y, every, short, long, longEvery, until, cross) {
  let d = [`M${at1(from)} ${at1(y)}H${at1(to)}`];
  apart(every, LINES.ticksEvery, until - from);
  for (let x = from + every, i = 1; x < until; x += every, i++) {
    let [up, down] = i % longEvery ? short : long;
    d.push(`M${at1(x)} ${at1(y - finite(up))}V${at1(y + finite(down))}`);
  }
  if (cross !== null) for (let x of [from, (from + to) / 2, to]) d.push(`M${at1(x - cross)} ${at1(y)}H${at1(x + cross)}M${at1(x)} ${at1(y - cross)}V${at1(y + cross)}`);
  return `<path class="${cls}" d="${d.join("")}"/>`;
}
var cssNumber = (n5) => String(finite(n5)).replace(/^(-?)0\./, "$1."), colour = (role3) => role3 === "none" ? "none" : `var(--${known(COLOURS, "a colour of the look", role3)})`, stopsOf = (frame, name2) => frame.blends && Object.hasOwn(frame.blends, name2) ? frame.blends[name2].map(([at, role3]) => [finite(at) / 100, known(COLOURS, "a colour of the look", role3)]) : refuse("not a blend", name2);
function paintRule(p) {
  let out = [];
  for (let [k, v] of Object.entries(p))
    k === "fill" ? out.push(`fill:${colour(v)}`) : k === "stroke" ? out.push(`stroke:${colour(v)}`) : k === "width" ? out.push(`stroke-width:${cssNumber(v)}`) : k === "alpha" ? out.push(`opacity:${cssNumber(v)}`) : k === "caps" ? out.push(`stroke-linecap:${known(CAPS, "a line's end", v)}`) : k === "dash" && out.push(`stroke-dasharray:${Array.isArray(v) ? v.map(cssNumber).join(" ") : refuse("not a dash", v)}`);
  return out.join(";");
}
function frameCss(frame) {
  let css = "svg{position:absolute;inset:0;display:block}";
  if (frame.defaults) {
    let { elements, ...rest } = frame.defaults;
    css += `${elements.map((e) => known(ELEMENTS, "an element", e)).join(",")}{${paintRule({ ...rest })}}`;
  }
  for (let layer of frame.layers) layer.glow && (known(COLOURS, "a colour of the look", layer.glow), css += `svg.${word(layer.class)}{filter:drop-shadow(0 0 var(--glow) var(--${layer.glow}))}`);
  for (let [name2, p] of Object.entries(frame.paints)) css += `.${word(name2)}{${paintRule(p)}}`;
  for (let role3 of new Set(Object.values(frame.paints).flatMap((p) => p.blend === void 0 ? [] : stopsOf(frame, p.blend).map(([, r]) => r)))) css += `.stop-${role3}{stop-color:${colour(role3)}}`;
  return css;
}
var parsed = /* @__PURE__ */ new Map(), compared = /* @__PURE__ */ new Map(), expr = (v) => {
  if (typeof v == "number") return { kind: "number", value: v };
  let e = parsed.get(v);
  return e || (e = parseExpr(v), parsed.set(v, e)), e;
}, comparison = (v) => {
  let c = compared.get(v);
  return c || (c = parseComparison(v), compared.set(v, c)), c;
};
function anchorValue(box2, at, name2) {
  if (name2 === "W") return box2.width;
  if (name2 === "H") return box2.height;
  if (name2 === "tabs") return at.tabs;
  let [part2, which] = name2.split("."), r = at[part2];
  return which === "right" ? r.x + r.width : which === "bottom" ? r.y + r.height : which === "middle" ? r.y + r.height / 2 : r[which];
}
function drawFrame(frame, box2, at) {
  let screen = at.shape === "upright" ? "upright" : "other", values = /* @__PURE__ */ new Map(), look2 = (n5) => values.has(n5) ? values.get(n5) : anchorValue(box2, at, n5);
  for (let [name2, v] of Object.entries(frame.values)) values.set(name2, evaluate(expr(typeof v == "object" ? v[screen] : v), look2));
  let num2 = (v, otherwise = 0) => v === void 0 ? otherwise : evaluate(expr(v), look2), paint = (name2) => Object.hasOwn(frame.paints, name2) ? word(name2) : refuse("not a paint", name2), draw = (s) => {
    if (s.when && !s.when.every((w) => holds(comparison(w), look2))) return "";
    if (s.rect !== void 0) return rect(paint(s.rect), num2(s.x), num2(s.y), num2(s.width), num2(s.height), num2(s.round), s.always === !0);
    if (s.bar !== void 0) return bar(num2(s.from), num2(s.to), num2(s.y), num2(s.thick), num2(s.gap), s.gapFirst === !0, s.roundEnd === !0, s.bar.map(([share, name2]) => [finite(share), paint(name2)]));
    if (s.elbow !== void 0) {
      let x = num2(s.x), top2 = num2(s.top), bottom = num2(s.bottom), a = num2(s.arm), b = num2(s.thick), end = num2(s.end), outer = s.outer === void 0 ? Math.min(a * 1.6, a * 0.5 + b * 2, (bottom - top2) / 2, (end - x) / 2) : num2(s.outer), inner = s.inner === void 0 ? Math.min(b, a) * 0.9 : num2(s.inner);
      return elbow(paint(s.elbow), x, top2, bottom, a, b, end, s.turn === "down", outer, inner);
    }
    if (s.path !== void 0) return path(paint(s.path), s.d.map(([letter, ...ns]) => known(LETTERS, "a path command", letter) + ns.map((n5) => finite(num2(n5))).join(" ")).join(""));
    if (s.dot !== void 0) return dot(paint(s.dot), num2(s.x), num2(s.y), num2(s.r));
    if (s.grid !== void 0) return grid(paint(s.grid), box2.width, box2.height, s.every, num2(s.alignX), num2(s.alignY));
    if (s.ticks !== void 0) return ticks(paint(s.ticks), num2(s.from), num2(s.to), num2(s.y), s.every, s.short, s.long, s.longEvery, s.until === void 0 ? num2(s.to) : num2(s.until), s.cross === void 0 ? null : num2(s.cross));
    throw new Error(`not a shape: ${JSON.stringify(s)}`);
  }, blends = "", blended = [];
  for (let [name2, { blend: blend2, from, to }] of Object.entries(frame.paints)) if (blend2 !== void 0) {
    let [x1, y1] = from.map((v) => at1(num2(v))), [x2, y2] = to.map((v) => at1(num2(v)));
    blends += written`<linearGradient id="blend-` + word(name2) + written`" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` + stopsOf(frame, blend2).map(([at2, role3]) => `<stop class="stop-${role3}" offset="${at2}"/>`).join("") + "</linearGradient>", blended.push(name2);
  }
  let lined = (shape2) => blended.reduce((s, name2) => s.replaceAll(` class="${name2}"`, ` class="${name2}" stroke="url(#blend-${name2})"`), shape2);
  return { svg: frame.layers.map((layer, i) => {
    let inside = (i ? "" : blends) + [...layer.shapes.all ?? [], ...layer.shapes[screen] ?? []].map((s) => lined(draw(s))).join("");
    return `<svg xmlns="${SVG}"${layer.class ? ` class="${word(layer.class)}"` : ""} ${written`viewBox="0 0 ${box2.width} ${box2.height}" width="${box2.width}" height="${box2.height}"`}>${inside}</svg>`;
  }).join(""), css: frameCss(frame) };
}

// src/shared/frames/index.ts
var withBlends = (frame, theme) => {
  let blends = theme?.blends;
  return frame && blends ? { ...frame, blends } : frame;
}, partOf = (frame) => frame ? (box2, at) => drawFrame(frame, box2, at) : plain, homePart = (frame) => frame ? (box2, at) => drawFrame(frame, box2, at) : null, chooseDressOf = (choose2, theme) => homePart(withBlends(choose2?.frame, theme)), homeDressOf = (home, theme) => ({ page: homePart(withBlends(home?.frame, theme)), foot: homePart(withBlends(home?.footFrame, theme)) });

// src/shared/look-fields/addlist.ts
var FIELDS2 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--addlistLetters, var(--letters)).
  letters: { write: (v) => String(v) }
};

// src/shared/look-check/blends.ts
var BLENDS = { most: 4, stops: 9 }, EDGES = ["buttons", "boxes"];
function blendColours(stops, c) {
  let all = [{ at: stops[0][0], hex: c[stops[0][1]] }];
  for (let i = 1; i < stops.length; i++) {
    let [from, a] = stops[i - 1], [to, b] = stops[i], x = c[a], y = c[b], steps2 = to === from ? 1 : Math.max(1, ...[1, 3, 5].map((n5) => Math.abs(parseInt(x.slice(n5, n5 + 2), 16) - parseInt(y.slice(n5, n5 + 2), 16))));
    for (let k = 1; k <= steps2; k++) all.push({ at: from + (to - from) * k / steps2, hex: over(y, x, k / steps2) });
  }
  return all;
}
var isBlend = (theme, name2) => isObj(theme) && isObj(theme.blends) && typeof name2 == "string" && own(theme.blends, name2);
function readable(stops) {
  return Array.isArray(stops) && stops.every((s) => Array.isArray(s) && s.length === 2 && typeof s[0] == "number" && Number.isFinite(s[0])) && stops[0]?.[0] === 0 && stops.at(-1)?.[0] === 100 && stops.every((s, i) => i === 0 || s[0] >= stops[i - 1][0]);
}
function checkBlends(theme, c, say2, keys) {
  let good = /* @__PURE__ */ new Map();
  if (own(theme, "blends") && !isObj(theme.blends)) say2("keys", "theme.blends is not a set of named values");
  else if (isObj(theme.blends)) {
    let all = Object.entries(theme.blends);
    all.length > BLENDS.most && say2("limits", `theme.blends has ${all.length} blends, more than ${BLENDS.most}`);
    for (let [name2, stops] of all.slice(0, BLENDS.most)) {
      let where2 = `theme.blends.${name2.slice(0, 40)}`;
      if (!/^[a-z][a-z0-9]{0,39}$/i.test(name2)) {
        say2("pattern", `${where2}: a blend's name is letters and digits, 40 at most`);
        continue;
      }
      if (!Array.isArray(stops) || stops.length < 2 || stops.length > BLENDS.stops) {
        say2("pattern", `${where2} is not 2 to ${BLENDS.stops} stops`);
        continue;
      }
      if (!readable(stops)) {
        say2("pattern", `${where2} is not stops [how far along, colour] from 0 to 100, in order`);
        continue;
      }
      let ok = !0;
      for (let [, role3] of stops)
        typeof role3 != "string" || !colourOf(role3) ? (say2("pattern", `${where2} ${show(role3)} is not a colour of the look`), ok = !1) : DECORATION.includes(role3) ? own(c, role3) || (ok = !1) : (say2("decoration", `${where2} ${show(role3)} is a meaning colour; blends use only decoration colours`), ok = !1);
      ok && good.set(name2, stops);
    }
  }
  let colours = new Map([...good].map(([name2, stops]) => [name2, blendColours(stops, c)]));
  for (let [name2, all] of colours) for (let m of MEANING) if (own(c, m)) {
    let meant = labOf(c[m]), least = all.map((p) => {
      let l = labOf(p.hex);
      return { ...p, d: Math.hypot(l[0] - meant[0], l[1] - meant[1], l[2] - meant[2]) };
    }).reduce((a, b) => b.d < a.d ? b : a);
    least.d < APART && say2("near", `theme.blends.${name2} is ${least.d.toFixed(1)} from ${m} "${c[m]}" at ${Math.round(least.at)}% ("${least.hex}"); decoration must be ${APART} away all along`);
  }
  if (!(!own(theme, "edges") || !keys(theme.edges, "theme.edges", [], [...EDGES]))) {
    for (let k of EDGES) if (own(theme.edges, k)) {
      let name2 = theme.edges[k];
      if (!isBlend(theme, name2)) {
        say2("pattern", `theme.edges.${k} ${show(name2)} is not one of theme.blends`);
        continue;
      }
      for (let on of ["back", "panel"]) if (own(c, on)) {
        let least = (colours.get(name2) ?? []).map((p) => ({ ...p, k: contrast(p.hex, c[on]) })).reduce((a, b) => b.k < a.k ? b : a, { at: 0, hex: "", k: 1 / 0 });
        least.k < SEE && say2("lines", `theme.edges.${k} (${name2}) on ${on}: ${least.k.toFixed(2)} at ${Math.round(least.at)}% ("${least.hex}"), under ${SEE}`);
      }
    }
  }
}

// src/shared/look-check/game-style.ts
var REGION_WORDS = ["spread", "close"], PLAIN_STYLE = {
  regions: { fill: { sides: BAND_STRENGTH.early, right: BAND_STRENGTH.right }, lines: { width: 2, dash: "none", strength: 1 }, fade: "none", light: "none", words: "spread" },
  playLine: { width: 5, glow: "look" },
  barLines: { width: 2, strength: 0.55 },
  noteRound: 7,
  verdictRound: "pill"
}, STYLE_KEYS = Object.keys(PLAIN_STYLE), STYLE_BOUNDS = {
  sides: [0, 0.4],
  right: [0.05, 0.5],
  lineWidth: [1, 4],
  lineStrength: [0.4, 1],
  dashOn: [4, 40],
  dashOff: [2, 12],
  fade: [0, 0.4],
  light: [0.02, 0.3],
  lightSize: [0.2, 1],
  playWidth: [4, 8],
  playGlow: [0, 12],
  barWidth: [1, 3],
  barStrength: [0.2, 0.7],
  noteRound: [0, 12],
  verdictRound: [0, 24]
}, RIGHT_STRONGER = 0.05;
function checkStyle(g, say2, keys) {
  let within3 = (path2, v, [low, high]) => typeof v == "number" && Number.isFinite(v) && v >= low && v <= high ? !0 : (say2("size", `game.${path2} ${show(v)} is not ${low} to ${high}`), !1), B = STYLE_BOUNDS;
  if (own(g, "regions") && keys(g.regions, "game.regions", ["fill", "lines", "fade", "light", "words"])) {
    let { fill, lines, fade, light: light2, words } = g.regions;
    if (keys(fill, "game.regions.fill", ["sides", "right"])) {
      let sides = within3("regions.fill.sides", fill.sides, B.sides), right = within3("regions.fill.right", fill.right, B.right);
      sides && right && fill.right < fill.sides + RIGHT_STRONGER - 1e-9 && say2("bands", `game.regions.fill.right ${show(fill.right)} is not ${RIGHT_STRONGER} stronger than sides ${show(fill.sides)}: Right must stand out`);
    }
    if (keys(lines, "game.regions.lines", ["width", "dash", "strength"])) {
      within3("regions.lines.width", lines.width, B.lineWidth), within3("regions.lines.strength", lines.strength, B.lineStrength);
      let dash = lines.dash;
      Array.isArray(dash) && dash.length === 2 ? (within3("regions.lines.dash[0]", dash[0], B.dashOn), within3("regions.lines.dash[1]", dash[1], B.dashOff)) : dash !== "none" && say2("shapes", `game.regions.lines.dash ${show(dash)} is not none or [drawn, left out]`);
    }
    if (fade !== "none" && keys(fade, "game.regions.fade", ["top", "bottom"])) for (let k of ["top", "bottom"]) within3(`regions.fade.${k}`, fade[k], B.fade);
    if (light2 !== "none" && keys(light2, "game.regions.light", ["strength", "across", "down"])) {
      within3("regions.light.strength", light2.strength, B.light);
      for (let k of ["across", "down"]) within3(`regions.light.${k}`, light2[k], B.lightSize);
    }
    REGION_WORDS.includes(words) || say2("shapes", `game.regions.words ${show(words)} is not ${REGION_WORDS.join(" or ")}`);
  }
  own(g, "playLine") && keys(g.playLine, "game.playLine", ["width", "glow"]) && (within3("playLine.width", g.playLine.width, B.playWidth), g.playLine.glow !== "look" && within3("playLine.glow", g.playLine.glow, B.playGlow)), own(g, "barLines") && keys(g.barLines, "game.barLines", ["width", "strength"]) && (within3("barLines.width", g.barLines.width, B.barWidth), within3("barLines.strength", g.barLines.strength, B.barStrength)), own(g, "noteRound") && within3("noteRound", g.noteRound, B.noteRound), own(g, "verdictRound") && g.verdictRound !== "pill" && within3("verdictRound", g.verdictRound, B.verdictRound);
}
function regionStrengths(game2) {
  let regions = isObj(game2) && isObj(game2.regions) ? game2.regions : {}, plain3 = PLAIN_STYLE.regions, share = (o, k, otherwise) => {
    let v = isObj(o) && own(o, k) ? o[k] : void 0;
    return typeof v == "number" && v >= 0 && v <= 1 ? v : otherwise;
  }, STEPS = [0, 0.25, 0.5, 0.75, 1], light2 = share(regions.light, "strength", 0), of = (fill) => {
    let all = (isObj(regions.fade) ? STEPS : [1]).flatMap((f) => (light2 ? STEPS : [0]).map((l) => l ? 1 - (1 - f * fill) * (1 - l * light2) : f * fill));
    return [...new Set(all)].filter((a) => a > 0);
  }, sides = of(share(regions.fill, "sides", plain3.fill.sides));
  return { early: sides, right: of(share(regions.fill, "right", plain3.fill.right)), late: sides };
}
function lineInk(game2) {
  let regions = isObj(game2) && isObj(game2.regions) ? game2.regions : {}, lines = isObj(regions.lines) ? regions.lines : {}, fade = isObj(regions.fade) ? regions.fade : {}, plain3 = PLAIN_STYLE.regions.lines, number = (v, low, high, otherwise) => typeof v == "number" && v >= low && v <= high ? v : otherwise, dash = Array.isArray(lines.dash) ? lines.dash : [], on = number(dash[0], 0, Number.MAX_VALUE, 0), off = number(dash[1], 0, Number.MAX_VALUE, 0), drawn2 = on > 0 ? on / (on + off) : 1, whole2 = 1 - (number(fade.top, 0, 1, 0) + number(fade.bottom, 0, 1, 0)) / 2;
  return number(lines.strength, 0, 1, plain3.strength) * Math.min(1, number(lines.width, 0, Number.MAX_VALUE, plain3.width) / plain3.width * drawn2 * whole2);
}
function lineWidths(game2) {
  let of = (o, plain3) => isObj(o) && typeof o.width == "number" && o.width > 0 ? o.width : plain3;
  return { play: of(game2.playLine, PLAIN_STYLE.playLine.width), bar: of(game2.barLines, PLAIN_STYLE.barLines.width) };
}

// src/shared/look-check/game.ts
var NEXT_NOTE = ["dashes", "corners"];
function checkGame(g, say2, keys, used, theme = null) {
  if (own(g, "stale") && say2("stale", typeof g.stale == "string" && g.stale.trim().length >= 10 ? `game.stale: the frame is not the one the game draws (${g.stale})` : `game.stale ${show(g.stale)} is not a reason`), own(g, "room") && !ROOMS.includes(g.room) && say2("shapes", `game.room ${show(g.room)} is not none, thin or boxed`), own(g, "tabEdge") && (colourOf(g.tabEdge) ? DECORATION.includes(g.tabEdge) ? used.set(g.tabEdge, "game.tabEdge") : say2("decoration", `game.tabEdge ${show(g.tabEdge)} is not a decoration colour`) : say2("shapes", `game.tabEdge ${show(g.tabEdge)} is not a colour of the look`)), own(g, "nextNote") && !NEXT_NOTE.includes(g.nextNote) && say2("shapes", `game.nextNote ${show(g.nextNote)} is not dashes or corners`), own(g, "tab") && !TABS.includes(g.tab) && say2("shapes", `game.tab ${show(g.tab)} is not box, block, pill, bracket or label`), own(g, "stringLines") && !["plain", "tabColours"].includes(g.stringLines) && say2("shapes", `game.stringLines ${show(g.stringLines)} is not plain or tabColours`), own(g, "buttonEdges")) {
    let edges = g.buttonEdges, solid = COLOURS.filter((k) => !SEE_THROUGH.includes(k));
    if (!Array.isArray(edges) || edges.length !== 3 || !edges.every((e) => solid.includes(e))) say2("shapes", "game.buttonEdges is not three colours of the look");
    else for (let e of edges) MEANING.includes(e) ? say2("decoration", `game.buttonEdges ${show(e)} is a meaning colour; an edge is only decoration`) : DECORATION.includes(e) ? used.set(e, "game.buttonEdges") : say2("decoration", `game.buttonEdges ${show(e)} is not a decoration colour`);
  }
  checkStyle(g, say2, keys), own(g, "frame") && g.frame !== null && checkFrame(g.frame, "game.frame", say2, keys, used, GAME_SCREEN, theme);
}
var GAME_SCREEN = { rects: RECTS, bare: BARE, sizes: sizesToTry };
function checkFrame(frame, path2, say2, keys, used, on = GAME_SCREEN, theme = null) {
  let isAnchor = (n5) => isAnchorName(n5, on.rects, on.bare);
  if (!keys(frame, path2, ["paints", "values", "layers"], ["defaults"])) return;
  let colourRole = (where2, v) => {
    if (typeof v != "string" || !COLOURS.includes(v)) {
      say2("frame", `${where2} ${show(v)} is not a colour of the look`);
      return;
    }
    DECORATION.includes(v) || say2("decoration", `${where2} ${show(v)} is a meaning colour; art uses only decoration colours`), used.set(v, where2);
  }, ends = [], paints = isObj(frame.paints) ? Object.keys(frame.paints) : [];
  if (!isObj(frame.paints)) say2("frame", `${path2}.paints is not a set of paints`);
  else for (let [name2, p] of Object.entries(frame.paints)) {
    let where2 = `${path2}.paints.${name2}`;
    if (/^[a-z][a-z0-9]{0,39}$/i.test(name2) || say2("frame", `${where2.slice(0, 60)}: a paint's name is letters and digits, 40 at most`), !!keys(p, where2, [], ["fill", "stroke", "width", "alpha", "caps", "dash", "blend", "from", "to"])) {
      if (own(p, "blend")) {
        isBlend(theme, p.blend) || say2("frame", `${where2}.blend ${show(p.blend)} is not one of theme.blends`), own(p, "stroke") && say2("frame", `${where2} has a stroke and a blend; its line is one or the other`), isObj(frame.defaults) && own(frame.defaults, "stroke") && say2("frame", `${path2}.defaults.stroke can't be used with a blend (${where2}): the default would hide it`);
        for (let k of ["from", "to"]) !Array.isArray(p[k]) || p[k].length !== 2 ? say2("frame", `${where2}.${k} ${show(p[k])} is not [x, y]`) : p[k].forEach((n5, i) => ends.push([`${where2}.${k}[${i}]`, n5]));
      } else for (let k of ["from", "to"]) own(p, k) && say2("frame", `${where2}.${k} is only for a blend`);
      for (let k of ["fill", "stroke"]) own(p, k) && p[k] !== "none" && colourRole(`${where2}.${k}`, p[k]);
      own(p, "width") && !(typeof p.width == "number" && p.width > 0 && p.width <= 20) && say2("frame", `${where2}.width ${show(p.width)} is not 0 to 20`), own(p, "alpha") && !(typeof p.alpha == "number" && p.alpha >= 0 && p.alpha <= 1) && say2("frame", `${where2}.alpha ${show(p.alpha)} is not 0 to 1`), own(p, "caps") && !CAPS.includes(p.caps) && say2("frame", `${where2}.caps ${show(p.caps)}`), own(p, "dash") && !(Array.isArray(p.dash) && p.dash.length <= 8 && p.dash.every((n5) => typeof n5 == "number" && (n5 === 0 || n5 >= 0.5) && n5 <= 100)) && say2("frame", `${where2}.dash ${show(p.dash)} is not up to 8 lengths, each 0 or 0.5 to 100`);
    }
  }
  if (ends.length / 4 > LIMITS.blended && say2("limits", `${path2} has ${ends.length / 4} paints with a blend, more than ${LIMITS.blended}`), own(frame, "defaults") && keys(frame.defaults, `${path2}.defaults`, ["elements"], ["fill", "stroke", "caps"])) {
    let d = frame.defaults;
    (!Array.isArray(d.elements) || !d.elements.every((e) => ELEMENTS.includes(e))) && say2("frame", `${path2}.defaults.elements ${show(d.elements)}`);
    for (let k of ["fill", "stroke"]) own(d, k) && d[k] !== "none" && colourRole(`${path2}.defaults.${k}`, d[k]);
    own(d, "caps") && !CAPS.includes(d.caps) && say2("frame", `${path2}.defaults.caps ${show(d.caps)}`);
  }
  let exprs = /* @__PURE__ */ new Map(), parsed3 = (where2, v, known3) => {
    if (typeof v == "number") return Number.isFinite(v) ? { kind: "number", value: v } : (say2("expr", `${where2} is not a finite number`), null);
    if (typeof v != "string")
      return say2("expr", `${where2} ${show(v)} is not a number or an expression`), null;
    try {
      let e = parseExpr(v);
      for (let n5 of namesIn(e)) !isAnchor(n5) && !known3.has(n5) && say2("expr", isObj(frame.values) && Object.hasOwn(frame.values, n5) ? `${where2.slice(path2.length + 1)} uses "${n5}", not made above it` : `${where2}: unknown name "${n5}"`);
      return e;
    } catch (err) {
      if (err instanceof ExprError)
        return say2("expr", `${where2}: ${err.message}`), null;
      throw err;
    }
  };
  if (!isObj(frame.values)) say2("frame", `${path2}.values is not a set of values`);
  else {
    let names = Object.keys(frame.values);
    names.length > LIMITS.values && say2("limits", `${path2}.values has ${names.length} values, more than ${LIMITS.values}`);
    let known3 = /* @__PURE__ */ new Set();
    for (let name2 of names) {
      let v = frame.values[name2], where2 = `${path2}.values.${name2}`;
      if ((!/^[a-z][a-zA-Z0-9]*$/.test(name2) || isAnchor(name2) || FUNCTION_NAMES.includes(name2)) && say2("expr", `${where2}: a value's name is a word of letters and digits, not an anchor or function`), isObj(v)) {
        if (keys(v, where2, ["upright", "other"])) {
          let u = parsed3(`${where2}.upright`, v.upright, known3), o = parsed3(`${where2}.other`, v.other, known3);
          u && o && exprs.set(name2, { upright: u, other: o });
        }
      } else {
        let e = parsed3(where2, v, known3);
        e && exprs.set(name2, { upright: e, other: e });
      }
      known3.add(name2);
    }
  }
  let known2 = new Set(exprs.keys()), along = { where: "", numbers: ends.flatMap(([where2, v]) => {
    let e = parsed3(where2, v, known2);
    return e ? [[where2, e]] : [];
  }) };
  if (!Array.isArray(frame.layers)) {
    say2("frame", `${path2}.layers is not a list`);
    return;
  }
  let glows = frame.layers.filter((l) => isObj(l) && own(l, "glow")).length;
  glows > LIMITS.glows && say2("limits", `${path2} has ${glows} glowing layers, more than ${LIMITS.glows}`);
  let placed = { upright: [], other: [] }, classes = /* @__PURE__ */ new Set();
  frame.layers.forEach((layer, li) => {
    let lw = `${path2}.layers[${li}]`;
    if (keys(layer, lw, ["shapes"], ["class", "glow"]) && (own(layer, "glow") && !own(layer, "class") && say2("frame", `${lw} glows, so it needs a class`), own(layer, "class") && (classes.has(String(layer.class)) && say2("frame", `${lw}.class ${show(layer.class)} is another layer's too`), classes.add(String(layer.class))), own(layer, "class") && isObj(frame.paints) && own(frame.paints, String(layer.class)) && say2("frame", `${lw}.class ${show(layer.class)} is a paint's name too`), (own(layer, "class") && typeof layer.class != "string" || own(layer, "class") && !/^[a-z][a-z0-9-]{0,19}$/.test(String(layer.class))) && say2("frame", `${lw}.class ${show(layer.class)} is not a short lower-case name`), own(layer, "glow") && colourRole(`${lw}.glow`, layer.glow), !!keys(layer.shapes, `${lw}.shapes`, [], ["all", "upright", "other"])))
      for (let group of ["all", "upright", "other"]) {
        let list3 = layer.shapes[group];
        if (list3 !== void 0) {
          if (!Array.isArray(list3)) {
            say2("frame", `${lw}.shapes.${group} is not a list`);
            continue;
          }
          list3.forEach((shape2, si) => {
            let sw = `${lw}.shapes.${group}[${si}]`;
            if (!isObj(shape2)) {
              say2("frame", `${sw} is not a shape`);
              return;
            }
            own(shape2, "glow") && say2("frame", `${sw}: a glow goes on a layer, not a shape (Safari draws no filter on a shape inside an SVG)`);
            let kind3 = Object.keys(KINDS).find((k) => own(shape2, k));
            if (!kind3) {
              say2("frame", `${sw} is not a kind of shape (${Object.keys(KINDS).join(", ")})`);
              return;
            }
            let spec = KINDS[kind3], given = Object.keys(shape2).filter((k) => k !== "glow");
            for (let k of given) k !== kind3 && k !== "when" && !spec.needs.includes(k) && !spec.may.includes(k) && say2("keys", `${sw}: unknown key "${k}"`);
            for (let k of spec.needs) own(shape2, k) || say2("keys", `${sw}.${k} is missing`);
            if (own(layer, "glow"))
              if (!["rect", "path", "dot"].includes(kind3)) say2("limits", `${sw}: a ${kind3} can't glow; a glowing layer draws rect, path and dot`);
              else {
                let paint = isObj(frame.paints) && isObj(frame.paints[shape2[kind3]]) ? frame.paints[shape2[kind3]] : {}, element = kind3 === "dot" ? "circle" : kind3, d = isObj(frame.defaults) ? frame.defaults : {};
                (own(paint, "fill") ? paint.fill : Array.isArray(d.elements) && d.elements.includes(element) && own(d, "fill") ? d.fill : "the default fill") !== "none" && say2("limits", `${sw}: paint ${show(shape2[kind3])} is filled; a glowing layer draws outlines only`);
              }
            if (kind3 === "bar" && Array.isArray(shape2.bar) && shape2.bar.length > LIMITS.barBlocks && say2("limits", `${sw}.bar has ${shape2.bar.length} blocks, more than ${LIMITS.barBlocks}`), kind3 === "bar")
              if (!Array.isArray(shape2.bar) || !shape2.bar.length || !shape2.bar.every((b) => Array.isArray(b) && b.length === 2 && typeof b[0] == "number" && b[0] > 0)) say2("frame", `${sw}.bar is not a list of [share, paint]`);
              else for (let b of shape2.bar) paints.includes(b[1]) || say2("frame", `${sw}: paint ${show(b[1])} is not one of the frame's paints`);
            else paints.includes(shape2[kind3]) || say2("frame", `${sw}: paint ${show(shape2[kind3])} is not one of the frame's paints`);
            let numbers2 = [];
            for (let k of spec.numbers) if (own(shape2, k)) {
              let e = parsed3(`${sw}.${k}`, shape2[k], known2);
              e && numbers2.push([k, e]);
            }
            kind3 === "elbow" && !["down", "up"].includes(shape2.turn) && say2("frame", `${sw}.turn ${show(shape2.turn)} is not down or up`);
            for (let k of ["gapFirst", "roundEnd", "always"]) own(shape2, k) && typeof shape2[k] != "boolean" && say2("frame", `${sw}.${k} is not true or false`);
            if (kind3 === "grid" && (typeof shape2.every != "number" || !(shape2.every >= LIMITS.gridEvery)) && say2("limits", `${sw}: grid every ${show(shape2.every)} is under ${LIMITS.gridEvery}`), kind3 === "ticks") {
              (typeof shape2.every != "number" || !(shape2.every >= LIMITS.ticksEvery)) && say2("limits", `${sw}: ticks every ${show(shape2.every)} is under ${LIMITS.ticksEvery}`);
              for (let k of ["short", "long"]) Array.isArray(shape2[k]) && shape2[k].length === 2 && shape2[k].every((n5) => typeof n5 == "number" && n5 >= 0 && n5 <= 40) || say2("frame", `${sw}.${k} is not [up, down]`);
              (!Number.isInteger(shape2.longEvery) || shape2.longEvery < 1) && say2("frame", `${sw}.longEvery is not a whole number`);
            }
            kind3 === "path" && (Array.isArray(shape2.d) ? (shape2.d.length > LIMITS.commands && say2("limits", `${sw}.d has ${shape2.d.length} commands, more than ${LIMITS.commands}`), shape2.d.forEach((cmd, ci) => {
              if (!Array.isArray(cmd) || typeof cmd[0] != "string" || !Object.hasOwn(COMMANDS, cmd[0])) {
                say2("frame", `${sw}.d[${ci}]: path command ${show(Array.isArray(cmd) ? cmd[0] : cmd)} is not one of M H V L A Z`);
                return;
              }
              if (cmd.length - 1 !== COMMANDS[cmd[0]]) {
                say2("frame", `${sw}.d[${ci}]: ${cmd[0]} takes ${COMMANDS[cmd[0]]} numbers`);
                return;
              }
              cmd.slice(1).forEach((n5, ni) => {
                cmd[0] === "A" && (ni === 3 || ni === 4) && !(n5 === 0 || n5 === 1) && say2("frame", `${sw}.d[${ci}]: an arc's flags are 0 or 1`);
                let e = parsed3(`${sw}.d[${ci}][${ni + 1}]`, n5, known2);
                e && numbers2.push([`d[${ci}][${ni + 1}]`, e]);
              });
            })) : say2("frame", `${sw}.d is not a list of commands`));
            let when = [];
            if (own(shape2, "when"))
              if (!Array.isArray(shape2.when) || shape2.when.length > 4) say2("expr", `${sw}.when is not a list of up to 4 comparisons`);
              else for (let [wi, w] of shape2.when.entries())
                try {
                  if (typeof w != "string") throw new ExprError("is not a comparison (>=, <=, >, <)");
                  let cmp = parseComparison(w);
                  for (let n5 of namesIn(cmp)) !isAnchor(n5) && !known2.has(n5) && say2("expr", `${sw}.when[${wi}]: unknown name "${n5}"`);
                  when.push(cmp);
                } catch (err) {
                  if (err instanceof ExprError) say2("expr", `${sw}.when[${wi}] ${err.message}`);
                  else throw err;
                }
            let p = { where: sw, kind: kind3, shape: shape2, when, numbers: numbers2, glowing: own(layer, "glow") };
            group !== "other" && placed.upright.push(p), group !== "upright" && placed.other.push(p);
          });
        }
      }
  });
  for (let shape2 of ["upright", "other"]) {
    placed[shape2].length > LIMITS.shapes && say2("limits", `${path2} has ${placed[shape2].length} shapes ${shape2}, more than ${LIMITS.shapes}`);
    let glowing = placed[shape2].filter((p) => p.glowing).length;
    glowing > LIMITS.glowingShapes && say2("limits", `${path2} has ${glowing} glowing shapes ${shape2}, more than ${LIMITS.glowingShapes}`);
    let grids = placed[shape2].filter((p) => p.kind === "grid").length;
    grids > LIMITS.grids && say2("limits", `${path2} has ${grids} grids ${shape2}, more than ${LIMITS.grids}`);
    let dashes = placed[shape2].reduce((sum2, p) => {
      let every = (p.kind === "bar" ? (Array.isArray(p.shape.bar) ? p.shape.bar : []).map((b) => Array.isArray(b) ? b[1] : null) : [p.shape[p.kind]]).flatMap((n5) => {
        let paint = isObj(frame.paints) && typeof n5 == "string" && own(frame.paints, n5) ? frame.paints[n5] : null, total = isObj(paint) && Array.isArray(paint.dash) ? paint.dash.reduce((a, d) => a + (typeof d == "number" ? d : 0), 0) : 0;
        return total > 0 ? [total / paint.dash.length] : [];
      }), lines2 = p.kind === "path" && Array.isArray(p.shape.d) ? p.shape.d.length : p.kind === "grid" || p.kind === "ticks" ? 2 * GAME_SIZES.most / Math.max(1, Number(p.shape.every)) : 4;
      return sum2 + every.reduce((a, e) => a + lines2 * GAME_SIZES.most / e, 0);
    }, 0);
    dashes > LIMITS.dashes && say2("limits", `${path2} draws up to ${Math.round(dashes)} dashes, more than ${LIMITS.dashes} ${shape2}`);
    let most2 = GAME_SIZES.most, values = /* @__PURE__ */ new Map(), look2 = (n5) => values.get(n5) ?? (isAnchor(n5) ? [0, most2] : [NaN, NaN]);
    for (let [name2, e] of exprs) values.set(name2, bounds(e[shape2], look2));
    let lines = 0;
    for (let p of placed[shape2]) {
      let every = p.shape.every;
      if (p.kind === "grid" && every > 0 && (lines += 2 * Math.ceil(most2 / every)), p.kind === "ticks" && every > 0) {
        let of = (k) => p.numbers.find(([n5]) => n5 === k)?.[1], from = of("from"), until = of("until") ?? of("to"), span = from && until ? bounds(until, look2)[1] - bounds(from, look2)[0] : NaN;
        lines += 1 + (own(p.shape, "cross") ? 6 : 0) + (Number.isFinite(span) ? Math.max(0, Math.floor(span / every)) : 1 / 0);
      }
    }
    lines > LIMITS.lines && say2("limits", `${path2} draws up to ${Number.isFinite(lines) ? lines : "unbounded"} lines ${shape2}, more than ${LIMITS.lines}`);
  }
  let told = /* @__PURE__ */ new Set();
  for (let { width, height, at } of on.sizes()) {
    let screen = at.shape === "upright" ? "upright" : "other", far = 2 * Math.max(width, height), values = /* @__PURE__ */ new Map(), anchor = (n5) => {
      if (n5 === "W") return width;
      if (n5 === "H") return height;
      if (n5 === "tabs") return at.tabs;
      let [r, f] = n5.split("."), rect2 = at[r];
      return f === "right" ? rect2.x + rect2.width : f === "bottom" ? rect2.y + rect2.height : f === "middle" ? rect2.y + rect2.height / 2 : rect2[f];
    }, look2 = (n5) => values.has(n5) ? values.get(n5) : isAnchor(n5) ? anchor(n5) : NaN;
    for (let [name2, e] of exprs) {
      let v = evaluate(e[screen], look2);
      values.set(name2, v), !Number.isFinite(v) && !told.has(name2) && (told.add(name2), say2("numbers", `${path2}.values.${name2} is not a finite number at ${width} \xD7 ${height}`));
    }
    for (let p of [...placed[screen], along])
      for (let [at12, e] of p.numbers) {
        let v = evaluate(e, look2), key2 = p.where ? `${p.where}.${at12}` : at12;
        told.has(key2) || (Number.isFinite(v) ? Math.abs(v) > far && (told.add(key2), say2("numbers", `${key2} is ${Math.round(v)} at ${width} \xD7 ${height}, beyond twice the box`)) : (told.add(key2), say2("numbers", `${key2} is not a finite number at ${width} \xD7 ${height}`)));
      }
  }
  let { least, most, cell } = GAME_SIZES, sums = [...exprs.values()].reduce((n5, e) => n5 + partsOf(e.upright) + partsOf(e.other), 0) + [...placed.upright, ...placed.other, along].reduce((n5, p) => n5 + p.numbers.reduce((m, [, e]) => m + partsOf(e), 0), 0), work = 0, within3 = (w0, w1, h0, h1) => {
    if (work > LIMITS.work) return;
    if (work += sums, work > LIMITS.work) {
      say2("limits", `${path2}'s numbers take too much working out`);
      return;
    }
    let strict = 4 * Math.max(w0, h0), small = w1 - w0 <= cell && h1 - h0 <= cell, far = small ? 4 * Math.max(w1, h1) : strict, found = [];
    for (let screen of ["upright", "other"]) {
      if (screen === "upright" ? h1 < w0 : w1 <= h0) continue;
      let values = /* @__PURE__ */ new Map(), anchor = (n5) => n5 === "W" ? [w0, w1] : n5 === "H" ? [h0, h1] : n5 === "tabs" ? [0, w1] : ["x", "width", "right"].includes(n5.split(".")[1]) ? [0, w1] : [0, h1], look2 = (n5) => values.get(n5) ?? (isAnchor(n5) ? anchor(n5) : [NaN, NaN]);
      for (let [name2, e] of exprs) values.set(name2, bounds(e[screen], look2));
      for (let p of [...placed[screen], { ...along, glowing: !1, kind: "" }]) for (let [at12, e] of p.numbers) {
        let key2 = p.where ? `${p.where}.${at12}` : at12;
        if (told.has(key2)) continue;
        let [lo, hi] = bounds(e, look2);
        if (p.glowing && p.kind === "dot" && at12 === "r" && hi > LIMITS.glowingDot) {
          told.add(key2), say2("limits", `${key2} can be more than ${LIMITS.glowingDot}: ${Math.round(hi)} at ${w0}\u2013${w1} \xD7 ${h0}\u2013${h1}`);
          continue;
        }
        Number.isNaN(lo) || Number.isNaN(hi) ? found.push([key2, `${key2} can be not a number, at ${w0}\u2013${w1} \xD7 ${h0}\u2013${h1}`]) : Number.isFinite(lo) && Number.isFinite(hi) ? Math.max(-lo, hi) > far && found.push([key2, `${key2} can be beyond four times the box: ${Math.round(Math.abs(lo) > Math.abs(hi) ? lo : hi)} at ${w0}\u2013${w1} \xD7 ${h0}\u2013${h1}`]) : found.push([key2, `${key2} can be infinite, at ${w0}\u2013${w1} \xD7 ${h0}\u2013${h1}`]);
      }
    }
    if (!found.length) return;
    if (small) {
      for (let [key2, text2] of found) told.has(key2) || (told.add(key2), say2("numbers", text2));
      return;
    }
    let wm = w1 - w0 > cell ? Math.round((w0 + w1) / 2) : w1, hm = h1 - h0 > cell ? Math.round((h0 + h1) / 2) : h1;
    for (let [a, b] of wm < w1 ? [[w0, wm], [wm, w1]] : [[w0, w1]]) for (let [c, d] of hm < h1 ? [[h0, hm], [hm, h1]] : [[h0, h1]]) within3(a, b, c, d);
  };
  within3(least, most, least, most);
}

// src/shared/look-check/choose.ts
var CHOOSE_KINDS = {
  // Two playing cards, as large as fit, one above the other where that is larger; or always side by side, each filling its half.
  layout: ["cards", "columns"],
  // A card: a panel with an edge; or filled with its colour, a numbered strip on top and a pill in it that says what it does.
  cards: ["plain", "solid"],
  // Room for a frame: a rail at the left, and two bars under the heading and at the foot.
  room: ["none", "bordered"],
  // Back: an outline, or filled as Home's buttons can be.
  back: ["plain", "filled"]
}, CHOOSE_FILLS = ["card", "card2", "pill", "pill2"], CHOOSE_COLOURS = ["cardInk", "backFill"], TOLD = [...MEANING, ...BANDS, ...STATES];
function checkChoose(choose2, keys, say2) {
  let kinds = Object.keys(CHOOSE_KINDS);
  if (!(!keys(choose2, "choose", [], [...kinds, ...CHOOSE_FILLS, ...CHOOSE_COLOURS, "frame"]) || !isObj(choose2))) {
    for (let [k, values] of Object.entries(CHOOSE_KINDS))
      own(choose2, k) && !values.includes(choose2[k]) && say2("shapes", `choose.${k} ${show(choose2[k])} is not ${values.join(" or ")}`);
    for (let k of [...CHOOSE_FILLS, ...CHOOSE_COLOURS]) if (own(choose2, k)) {
      let v = choose2[k];
      typeof v != "string" || !COLOURS.includes(v) ? say2("colour", `choose.${k} ${show(v)} is not a colour of the look`) : CHOOSE_FILLS.includes(k) && TOLD.includes(v) && say2("decoration", `choose.${k} ${show(v)} is a colour that means something; a card is only decoration`);
    }
    choose2.back === "filled" && !own(choose2, "backFill") && say2("keys", "choose.backFill is missing: a filled Back needs its colour"), choose2.cards === "solid" && !own(choose2, "card") && say2("keys", "choose.card is missing: a solid card needs its colour");
  }
}
function checkChooseColours(choose2, c, none2, say2) {
  for (let k of [...CHOOSE_FILLS, ...CHOOSE_COLOURS]) if (own(choose2, k)) {
    let r = choose2[k];
    if (typeof r != "string") continue;
    let hex = Object.hasOwn(c, r) ? c[r] : null;
    if (none2.has(r) || hex?.length === 9) {
      say2("colour", `choose.${k} ${show(r)} is not a solid colour in this look`);
      continue;
    }
    if (!hex || !CHOOSE_FILLS.includes(k) || TOLD.includes(r)) continue;
    for (let m of MEANING) if (Object.hasOwn(c, m)) {
      let d = distance(hex, c[m]);
      d < APART && say2("near", `choose.${k} ${r} "${hex}" is ${d.toFixed(1)} from ${m} "${c[m]}"; a card must be ${APART} away`);
    }
  }
}
var CHOOSE_ANCHORS = { rects: ["heading", "deck", "card1", "card2", "foot"], bare: ["W", "H"] };
function chooseSizes() {
  let seed = 4444, next2 = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0, seed / 2 ** 32), fixed = [[390, 844], [844, 390], [412, 915], [820, 1180], [1180, 820], [568, 320], [320, 568], [1366, 1024]], sizes = [];
  for (let i = 0; i < 40; i++) {
    let [w, h] = fixed[i] ?? [Math.round(300 + next2() * 1100), Math.round(300 + next2() * 1100)], upright = h >= w, shape2 = upright ? "upright" : h < 600 ? "sideways" : "wide", big = w >= 700 && h >= 600, left = 16 + (next2() > 0.2 ? big ? 45 : 33 : 0), across = w - 16 - left, bars = big ? 42 : upright ? 33 : 20, heading = { x: left, y: 12, width: across, height: upright && w <= 520 ? 84 + Math.round(next2() * 34) : 48 }, foot = upright ? { x: left, y: h - 12 - 52, width: across, height: 52 } : { x: 0, y: 0, width: 0, height: 0 }, top2 = heading.y + heading.height + bars, deck = { x: left, y: top2, width: across, height: Math.max(60, (upright ? foot.y : h - 12) - bars - top2) }, width = Math.round((across - 10) / 2), height = Math.min(deck.height, width * 3), y = deck.y + (deck.height - height) / 2;
    sizes.push({ width: w, height: h, at: { shape: shape2, heading, deck, foot, card1: { x: left, y, width, height }, card2: { x: left + width + 10, y, width, height } } });
  }
  return sizes;
}
function checkChooseFrame(choose2, say2, keys, used, theme = null) {
  if (!own(choose2, "frame")) return;
  let mine = /* @__PURE__ */ new Map();
  checkFrame(choose2.frame, "choose.frame", say2, keys, mine, { ...CHOOSE_ANCHORS, sizes: chooseSizes }, theme);
  for (let [colour3, where2] of mine) used.has(colour3) || used.set(colour3, where2);
}

// src/shared/look-fields/choose.ts
var FIELDS3 = {
  ...Object.fromEntries(Object.keys(CHOOSE_KINDS).map((k) => [k, { kind: !0, write: (v) => String(v) }])),
  ...Object.fromEntries([...CHOOSE_FILLS, ...CHOOSE_COLOURS].map((k) => [k, { write: (v) => `var(--${String(v)})` }]))
};

// src/shared/look-fields/control.ts
var role = (v) => `var(--${String(v)})`, FIELDS4 = {
  kind: { kind: !0, write: (v) => String(v) },
  fill: { write: role },
  edge: { write: role },
  ink: { write: role },
  gear: { write: role }
};

// src/shared/look-fields/game.ts
var part = (from, write) => ({ from, write: (v) => write(v) }), list = (v) => v === "none" ? v : v.join(" "), edge = (n5) => ({ from: "buttonEdges", write: (v) => `var(--${String(v[n5])})` }), FIELDS5 = {
  // Whether each string is drawn in its tab's colour, not the faint line's: data-game-string-lines.
  stringLines: { kind: !0, write: (v) => String(v) },
  // The string names' tabs' edge, none unless the look gives one; the next note's mark, for the view.
  tabEdge: { write: (v) => `var(--${String(v)})` },
  nextNote: { write: (v) => String(v) },
  // Each button's own edge, in order (Pause, Songs, Settings); left out, all the look's buttonEdge.
  edge1: edge(0),
  edge2: edge(1),
  edge3: edge(2),
  regionSides: part("regions", (r) => String(r.fill.sides)),
  regionRight: part("regions", (r) => String(r.fill.right)),
  regionLine: part("regions", (r) => String(r.lines.width)),
  regionLineStrength: part("regions", (r) => String(r.lines.strength)),
  playWidth: part("playLine", (p) => String(p.width)),
  barWidth: part("barLines", (b) => String(b.width)),
  barStrength: part("barLines", (b) => String(b.strength)),
  // For the view: a list as its numbers.
  regionDash: part("regions", (r) => list(r.lines.dash)),
  regionFade: part("regions", (r) => list(r.fade === "none" ? "none" : [r.fade.top, r.fade.bottom])),
  regionLight: part("regions", (r) => list(r.light === "none" ? "none" : [r.light.strength, r.light.across, r.light.down])),
  regionWords: part("regions", (r) => r.words),
  playGlow: part("playLine", (p) => String(p.glow)),
  noteRound: part("noteRound", String),
  verdictRound: part("verdictRound", (v) => v === "pill" ? "999px" : `${v}px`)
};

// src/shared/look-check/home.ts
var HOME_KINDS = {
  // Each song row's number: none, plain, or between brackets (X8).
  number: ["none", "plain", "brackets"],
  // Change, Tune and Add: today's outline, filled pills, bracket corners, or cut corners.
  buttons: ["plain", "filled", "brackets", "cut"],
  // A song row: today's, capped: a cap at the left with the number and a filled block at the right, bracket corners, or cut corners.
  rows: ["plain", "capped", "brackets", "cut"],
  carryOn: ["plain", "cut"],
  playSign: ["disc", "hollow"],
  linkBox: ["plain", "brackets", "cut"],
  // The name: plain, or between drawn brackets.
  name: ["plain", "brackets"],
  // Room at the left for the frame's rail beside the heading, Carry on, the link box and the foot (H.c.1).
  room: ["none", "indent"],
  // The footer (session/views/footer.css). The streak's and the points' outline: whole, open at the top and
  // the foot, bracket corners or cut corners; left out, the link box's (plain, brackets, cut). Their label:
  // over the value, or set into the outline's top. And the bar over the footer: none, or the look's strip.
  readouts: ["plain", "open", "brackets", "cut"],
  readoutLabel: ["above", "border"],
  footStrip: ["none", "strip"]
}, HOME_COLOURS = ["change", "tune", "add", "row", "row2", "row3", "row4", "row5", "rowTitle", "rowDetail", "carryOnEdge", "carryOnTitle", "linkEdge", "linkLabel", "streak"], list2 = (values) => values.length > 1 ? `${values.slice(0, -1).join(", ")} or ${values.at(-1)}` : values[0];
function checkHome(home, keys, say2) {
  if (!keys(home, "home", [], ["letters", ...Object.keys(HOME_KINDS), ...HOME_COLOURS, "strip", "nameSpacing", "nameShort", "frame", "footFrame"]) || !isObj(home)) return;
  own(home, "letters") && !["none", "uppercase"].includes(home.letters) && say2("font", `home.letters ${show(home.letters)} is not none or uppercase`);
  for (let [k, values] of Object.entries(HOME_KINDS))
    own(home, k) && !values.includes(home[k]) && say2("shapes", `home.${k} ${show(home[k])} is not ${list2(values)}`);
  let isRole = (v) => typeof v == "string" && COLOURS.includes(v);
  for (let k of HOME_COLOURS) own(home, k) && !isRole(home[k]) && say2("colour", `home.${k} ${show(home[k])} is not a colour of the look`);
  if (own(home, "strip")) {
    let s = home.strip;
    if (isObj(s) && keys(s, "home.strip", ["blocks"], ["ends"]), !isObj(s) || !Array.isArray(s.blocks) || s.blocks.length < 1 || s.blocks.length > 12) say2("pattern", "home.strip is not 1 to 12 blocks");
    else {
      let sum2 = 0;
      s.blocks.forEach((b, i) => {
        if (!Array.isArray(b) || b.length !== 2 || typeof b[0] != "number" || !(b[0] > 0)) {
          say2("pattern", `home.strip block ${i + 1} is not [share, colour]`);
          return;
        }
        sum2 += b[0], b[1] !== "none" && !isRole(b[1]) ? say2("pattern", `home.strip block ${i + 1} ${show(b[1])} is not a colour of the look or none`) : b[1] !== "none" && !DECORATION.includes(b[1]) && say2("decoration", `home.strip block ${i + 1} ${show(b[1])} is a meaning colour; patterns use only decoration colours`);
      }), Math.abs(sum2 - 100) > 1e-9 && say2("pattern", `home.strip's shares add up to ${sum2}, not 100`), own(s, "ends") && !["square", "round"].includes(s.ends) && say2("pattern", `home.strip.ends ${show(s.ends)} is not square or round`);
    }
  }
  own(home, "nameShort") && !(typeof home.nameShort == "number" && home.nameShort >= 24 && home.nameShort <= 32) && say2("size", `home.nameShort ${show(home.nameShort)} is not 24 to 32`), own(home, "nameSpacing") && !(typeof home.nameSpacing == "number" && home.nameSpacing >= 0 && home.nameSpacing <= 4) && say2("size", `home.nameSpacing ${show(home.nameSpacing)} is not 0 to 4`);
}
var HOME_ANCHORS = {
  frame: { rects: ["heading", "carryOn", "link", "songs", "foot"], bare: ["W", "H"] },
  footFrame: { rects: ["settings"], bare: ["W", "H"] }
}, none = { x: 0, y: 0, width: 0, height: 0 };
function homeSizes(kind3) {
  let seed = 4242, next2 = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0, seed / 2 ** 32), fixed = [[422, 868], [876, 414], [852, 1204], [1212, 844], [352, 504]], sizes = [];
  for (let i = 0; i < 50; i++) {
    let [w, h] = fixed[i] ?? [Math.round(300 + next2() * 1100), Math.round(300 + next2() * 1100)], upright = h >= w, shape2 = upright ? "upright" : h < 600 ? "sideways" : "wide";
    if (kind3 === "footFrame") {
      let across2 = upright ? w - 32 : Math.round((w - 44) * 5 / 11), end = 16 + across2, W = upright ? w : end, four = upright && w >= 600, low = shape2 === "sideways", tall = low ? 44 : 50, each = Math.round((across2 - 8 * (four ? 3 : 1)) / (four ? 4 : 2)), y = low ? 16 : 22 + (four ? 0 : tall + 8), width = low ? 0 : each;
      sizes.push({ width: W, height: y + tall + 12 + Math.round(next2() * 22), at: { shape: shape2, settings: { x: end - width, y, width, height: tall } } });
      continue;
    }
    let H = upright ? Math.round(h * (1 + next2() * 2)) : h, left = 16 + Math.round(next2() * 44), right = w - 16, across = right - left, heading = { x: left, y: 12, width: across, height: 60 + Math.round(next2() * 60) }, played = next2() > 0.25, top2 = heading.y + heading.height + 12;
    if (upright) {
      let carryOn = played ? { x: left, y: top2, width: across, height: 96 + Math.round(next2() * 50) } : { ...none }, link = { x: left, y: (played ? carryOn.y + carryOn.height : top2 - 12) + 12, width: across, height: 140 + Math.round(next2() * 40) }, tall = Math.max(H, link.y + link.height + 12 + 64 + 12 + 64 + 12), foot = { x: left, y: tall - 12 - 64, width: across, height: 64 }, songs = { x: 16, y: link.y + link.height + 12, width: w - 32, height: Math.max(0, foot.y - 12 - (link.y + link.height + 12)) };
      sizes.push({ width: w, height: tall, at: { shape: shape2, heading, carryOn, link, songs, foot } });
    } else {
      let column = Math.round(across * 5 / 11), deep = shape2 === "sideways" ? 72 : 138, foot = { x: left, y: H - deep, width: column, height: deep }, bottom = foot.y, end = H - 12, carryOn = played ? { x: left, y: top2, width: column, height: 96 + Math.round(next2() * 104) } : { ...none }, linkTop = (played ? carryOn.y + carryOn.height : top2 - 12) + 12, link = { x: left, y: Math.min(linkTop, bottom - 40), width: column, height: Math.max(0, Math.min(170, bottom - Math.min(linkTop, bottom - 40))) }, songs = { x: left + column + 12, y: top2, width: across - column - 12, height: end - top2 };
      sizes.push({ width: w, height: H, at: { shape: shape2, heading, carryOn, link, songs, foot } });
    }
  }
  return sizes;
}
function checkHomeFrames(home, say2, keys, used, theme = null) {
  for (let kind3 of ["frame", "footFrame"]) if (own(home, kind3)) {
    let mine = /* @__PURE__ */ new Map();
    checkFrame(home[kind3], `home.${kind3}`, say2, keys, mine, { ...HOME_ANCHORS[kind3], sizes: () => homeSizes(kind3) }, theme);
    for (let [colour3, where2] of mine) used.has(colour3) || used.set(colour3, where2);
  }
}

// src/shared/look-fields/home.ts
function homeStrip(strip2) {
  if (strip2.ends === "round") return roundStrip(strip2.blocks);
  let at = 0;
  return `linear-gradient(90deg,${strip2.blocks.map(([share, role3], i, all) => {
    let from = at, colour3 = role3 === "none" ? "transparent" : `var(--${role3})`;
    return at += share, i === 0 ? `${colour3} 0 ${at}%` : i === all.length - 1 ? `${colour3} ${from}%` : `${colour3} ${from}% ${at}%`;
  }).join(",")})`;
}
function roundStrip(blocks) {
  let place = " 0 100%/100% 5px no-repeat", ends = [], stops = [], at = 0, open = "transparent 0";
  for (let [share, role3] of blocks) {
    let from = at, to = at + share;
    if (at = to, role3 === "none") continue;
    let a = `calc(${from}% + ${2.5}px)`, b = `calc(${to}% - ${2.5}px)`, c = `var(--${role3})`;
    ends.push(`radial-gradient(circle ${2.5}px at ${a} 50%,${c} 98%,transparent)${place}`, `radial-gradient(circle ${2.5}px at ${b} 50%,${c} 98%,transparent)${place}`), stops.push(`${open} ${a}`, `${c} ${a} ${b}`), open = `transparent ${b}`;
  }
  return [...ends, `linear-gradient(90deg,${[...stops, open].join(",")})`].join(",");
}
var kind = { kind: !0, write: (v) => String(v) }, role2 = { write: (v) => `var(--${String(v)})` }, FIELDS6 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--homeLetters, var(--letters)).
  letters: { write: (v) => String(v) },
  ...Object.fromEntries(Object.keys(HOME_KINDS).map((k) => [k, kind])),
  ...Object.fromEntries(HOME_COLOURS.map((k) => [k, role2])),
  strip: { write: (v) => homeStrip(v) },
  // Space between the name's letters, in pixels (Neon's wide heading, D13).
  nameSpacing: { write: (v) => `${Number(v)}px` },
  // The name's size, in pixels, on a short screen on its side, where it must share a row with Change, Tune
  // and Settings (Terminal's and Neon's wide headings, Matt 2026-12-19).
  nameShort: { write: (v) => `${Number(v)}px` }
};

// src/shared/look-fields/settings.ts
var FIELDS7 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--settingsLetters, var(--letters)).
  letters: { write: (v) => String(v) },
  // Whether a switch shows its On and Off words (X7): data-settings-on-off.
  onOff: { kind: !0, write: (v) => String(v) },
  // The menu rows' shape (S.c.3): data-settings-rows.
  rows: { kind: !0, write: (v) => String(v) }
};

// src/shared/look-fields/edges.ts
var kind2 = { kind: !0, write: () => "blend" }, line = (from) => ({ from, write: (v) => String(v) }), FIELDS8 = {
  buttons: kind2,
  buttonsLine: line("buttons"),
  boxes: kind2,
  boxesLine: line("boxes"),
  // The game's round chip with neither fill nor edge: only words, with no room kept round them.
  chip: { kind: !0, write: () => "bare" }
};

// src/shared/off-colour.ts
var OFF_CONTRAST = READ + 0.5, HEX = /^#[0-9a-f]{6}$/i;
function offColour(back2, quiet) {
  if (!HEX.test(back2) || !HEX.test(quiet)) return quiet;
  for (let share = 0.2; share < 1; share += 0.02) {
    let mixed3 = over(quiet, back2, share);
    if (contrast(mixed3, back2) >= OFF_CONTRAST) return mixed3;
  }
  return quiet;
}

// src/shared/themes.ts
var KINDS2 = ["rowCorner", "rowFill", "rowBrackets", "capSide", "capFill", "numberBrackets", "panelFill", "warning", "buttons", "cancel"], system = "system-ui,sans-serif", typewriter = 'Menlo,"Roboto Mono","Cascadia Mono",Consolas,"DejaVu Sans Mono",ui-monospace,monospace', FONT_STACKS = {
  system,
  typewriter,
  condensed: '"Roboto Condensed","sans-serif-condensed","Avenir Next Condensed","Arial Narrow",sans-serif'
}, see = (c, role3, alpha) => c[role3] + Math.round(alpha * 255).toString(16).padStart(2, "0"), offset = (v) => typeof v == "number" ? v ? `${v}px` : "0" : v;
function texture(t) {
  return t.texture === "none" ? "none" : t.texture.map((layer) => {
    if ("grid" in layer) {
      let { every, offsetX, offsetY, colour: colour3, alpha } = layer.grid, line3 = see(t.colours, colour3, alpha), size2 = `${every}px ${every}px`;
      return `linear-gradient(${line3} 1px,#0000 1px) ${offset(offsetX)} ${offset(offsetY)}/${size2},linear-gradient(90deg,${line3} 1px,#0000 1px) ${offset(offsetX)} 0/${size2}`;
    }
    let [w, h] = layer.glow.size ?? [75, 75];
    return `radial-gradient(${w}% ${h}%,${t.colours[layer.glow.from]},${t.colours[layer.glow.to]})`;
  }).join(",");
}
function film(t) {
  if (t.film === "none") return "none";
  let { every, thick, colour: colour3, alpha } = t.film.lines;
  return `repeating-linear-gradient(#0000 0 ${every - thick}px,${see(t.colours, colour3, alpha)} ${every - thick}px ${every}px)`;
}
var blend = (t, name2, angle) => `linear-gradient(${angle}deg,${t.blends[name2].map(([at, role3]) => `var(--${role3}) ${at}%`).join(",")})`, edgesOf = (t) => ({ ...Object.fromEntries(Object.entries(t.edges ?? {}).map(([what, name2]) => [what, blend(t, name2, 105)])), ...t.colours.chipFill === "none" && t.colours.chipEdge === "none" ? { chip: !0 } : {} });
function strip(t) {
  if (t.strip === "none") return "none";
  if ("blend" in t.strip) return blend(t, t.strip.blend, 90);
  let at = 0;
  return `linear-gradient(90deg,${t.strip.blocks.map(([share, role3], i, all) => {
    let from = at, colour3 = role3 === "none" ? "#0000" : `var(--${role3})`;
    return at += share, i === 0 ? `${colour3} 0 ${at}%` : i === all.length - 1 ? `${colour3} ${from}%` : `${colour3} ${from}% ${at}%`;
  }).join(",")})`;
}
var px = (v) => `${v}px`, corner = (v) => v === "pill" ? "999px" : px(v), size = (v) => v ? px(v) : "0", pad = (p) => typeof p == "number" ? size(p) : p.map(size).join(" "), innerCut = (outer, edge2) => outer - Math.round(edge2 * (2 - Math.SQRT2));
function rowsOf(t, rows, buttons) {
  let { row: row2, cap, panel } = rows, cut = row2.corner === "square" ? 0 : row2.corner.cut, edge2 = row2.edge === "none" ? 0 : row2.edge.width, outer = (c, first) => {
    if (c === 0) return "0";
    let r = corner(t[c]);
    return first ? `${r} 0 0 ${r}` : `0 ${r} ${r} 0`;
  }, rowBrackets = row2.brackets === "none" ? { size: 0, thick: 0 } : row2.brackets, number = cap.number.brackets === "none" ? { size: 0, thick: 0, pad: 0 } : cap.number.brackets, b = buttons, of = (k) => k in b ? b[k] : 0;
  return {
    rowCorner: row2.corner === "square" ? "square" : "cut",
    rowCut: size(cut),
    rowCutIn: size(cut && innerCut(cut, edge2)),
    rowGap: size(row2.gap),
    rowPadding: pad(row2.padding),
    rowFill: row2.fill,
    rowEdge: size(edge2),
    rowEdgeMix: `${row2.edge === "none" ? 0 : row2.edge.mix}%`,
    rowBrackets: row2.brackets === "none" ? "none" : "brackets",
    rowBracket: size(rowBrackets.size),
    rowBracketThick: size(rowBrackets.thick),
    capSide: cap.side,
    capWidth: cap.width === "auto" ? "auto" : px(cap.width),
    capMinWidth: cap.minWidth === void 0 ? "auto" : px(cap.minWidth),
    capFill: cap.fill,
    capCorner: outer(cap.corner, cap.side === "first"),
    capPadding: pad(cap.padding),
    numberSize: px(cap.number.size),
    numberBrackets: cap.number.brackets === "none" ? "none" : "brackets",
    numberBracket: size(number.size),
    numberBracketThick: size(number.thick),
    numberPad: size(number.pad),
    panelFill: panel.fill,
    panelCorner: outer(panel.corner, cap.side !== "first"),
    panelPadding: pad(panel.padding),
    rowTint: `${rows.tint}%`,
    warning: rows.warning,
    buttons: b.kind,
    cancel: b.kind === "filled" ? b.cancel : "edged",
    buttonHeight: size(of("height")),
    buttonPadding: size(of("padding")),
    buttonsGap: size(of("gap")),
    buttonsInset: size(of("inset")),
    buttonMark: size(b.kind === "brackets" ? b.size : 0),
    buttonMarkThick: size(of("thick")),
    buttonMarkOut: size(-of("out")),
    buttonCut: size(b.kind === "cut" ? b.size : 0),
    buttonCutIn: size(b.kind === "cut" ? innerCut(b.size, b.edge) : 0),
    buttonCutEdge: size(of("edge")),
    buttonTint: `${b.kind === "cut" ? b.tint : 0}%`
  };
}
var SECTION_FIELDS = { edges: FIELDS8, choose: FIELDS3, home: FIELDS6, settings: FIELDS7, addlist: FIELDS2, control: FIELDS4, game: FIELDS5 };
function sectionValues(look2, tables = SECTION_FIELDS) {
  let out = {};
  for (let [section, table] of Object.entries(tables)) for (let [field, { from = field, write }] of Object.entries(table ?? {})) {
    let fields = look2[section];
    fields && Object.hasOwn(fields, from) && (out[section + field[0].toUpperCase() + field.slice(1)] = write(fields[from]));
  }
  return out;
}
var sectionNames = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.keys(table ?? {}).map((field) => section + field[0].toUpperCase() + field.slice(1))), sectionKinds = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.entries(table ?? {}).filter(([, f]) => f.kind).map(([field]) => section + field[0].toUpperCase() + field.slice(1)));
function themeOf(look2) {
  let t = look2.theme, c = t.colours, colour3 = (k) => c[k] === "none" ? "#0000" : c[k], colours = Object.fromEntries(COLOUR_KEYS.map((k) => [k, colour3(k)]));
  return {
    ...colours,
    ...Object.fromEntries(MORE_KEYS.filter((k) => c[k] !== void 0).map((k) => [k, c[k]])),
    off: offColour(colours.back, colours.quiet),
    texture: texture(t),
    film: film(t),
    strip: strip(t),
    font: FONT_STACKS[t.font],
    smallFont: FONT_STACKS[t.smallFont],
    letters: t.letters,
    glow: px(t.glow),
    round: px(t.round),
    pressRound: corner(t.pressRound),
    buttonRound: corner(t.buttonRound),
    ...rowsOf(t, look2.shapes.rows, look2.shapes.buttons),
    // Each screen's own fields (none yet).
    ...sectionValues({
      edges: edgesOf(t),
      choose: look2.choose,
      home: look2.home,
      settings: look2.settings,
      game: look2.game,
      addlist: look2.shapes,
      control: look2.shapes.settings
    })
  };
}
var MORE_KEYS = ["trim4", "trim5", "trim6", "trim7", "trim8", "trim9", "trim10", "trim11"], COLOUR_KEYS = [
  "back",
  "panel",
  "shadow",
  "ink",
  "soft",
  "quiet",
  "bright",
  "core",
  "line",
  "faint",
  "edge",
  "note",
  "sharp",
  "good",
  "ask",
  "noteInk",
  "goodInk",
  "accent",
  "play",
  "focus",
  "bandEarly",
  "bandRight",
  "bandLate",
  "string1",
  "string2",
  "string3",
  "string4",
  "string5",
  "string6",
  "tabInk",
  "stateNew",
  "stateOther",
  "stateAlready",
  "stateBroken",
  "stateInk",
  "trim",
  "trim2",
  "trim3",
  "button1",
  "button2",
  "button3",
  "buttonInk",
  "buttonEdge",
  "buttonGlow",
  "chipFill",
  "chipInk",
  "chipEdge",
  "title",
  "titleGlow",
  "addYes",
  "addNo"
];

// src/shared/looks.ts
var REGISTRY = /* @__PURE__ */ new Map(), RESERVED_IDS = ["plain", "text"], THEMES = {};
function registerLook(look2) {
  if (!isChecked(look2)) throw new Error("a look from outside is registered only as the reader gave it: this one is not checked");
  return register(look2, !1);
}
function register(entry, builtIn) {
  let { id, file } = entry;
  if (!/^[a-z][\w:-]*$/.test(id) || id === "__proto__") throw new Error(`a look's id must be a plain name: ${JSON.stringify(id)}`);
  if (RESERVED_IDS.includes(id)) throw new Error(`a look's id may not be ${JSON.stringify(id)}: it is reserved`);
  let game2 = file.game ?? {}, settings2 = file.settings ?? {}, theme = file.theme, look2 = {
    id,
    name: String(file.name ?? id),
    menuOrder: typeof file.menuOrder == "number" ? file.menuOrder : 99,
    builtIn,
    file,
    theme: themeOf(file),
    game: { framed: !!game2.frame, art: partOf(withBlends(game2.frame, theme)), room: game2.room ?? "none", tab: game2.tab ?? "box" },
    home: homeDressOf(file.home, theme),
    settingsFrame: withBlends(settings2.frame, theme),
    choose: chooseDressOf(file.choose, theme),
    tuner: { view: String(file.tuner?.view ?? "") },
    grade: entry.grade ?? null
  };
  return REGISTRY.set(id, look2), THEMES[id] = look2.theme, look2;
}
function forgetLook(id) {
  if (REGISTRY.get(id)?.builtIn) throw new Error(`a built-in look stays: ${JSON.stringify(id)}`);
  REGISTRY.delete(id), delete THEMES[id];
}
var lookById = (id) => REGISTRY.get(id), allLooks = () => [...REGISTRY.values()].sort((a, b) => a.menuOrder - b.menuOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), lookOr = (id) => (id ? lookById(id) : void 0) ?? lookById(DEFAULT_LOOK);
for (let [id, file] of Object.entries(LOOK_FILES)) register({ id, file }, !0);

// src/shared/look-data.ts
var FIELDS9 = {
  /** The art around the game: none, or the frame of a look that has one, by the look's id (looks.ts). */
  get frame() {
    return ["plain", ...allLooks().filter((l) => l.game.framed).map((l) => l.id)];
  },
  /** How much room the screen keeps around its parts for the frame: none; thin; or boxed, room for a
   * border round the header and another round the board, two bars where they meet (Console, Q3). */
  room: ROOMS,
  /** The string names' tabs: small boxes; tall blocks filling each string's row; tall pills, round at
   * the right; or tall blocks between brackets (Matt's mocks: Console, Neon, Terminal). */
  tab: TABS
}, PLAIN = { frame: "plain", room: "none", tab: "box" };
function checkLook(value) {
  if (typeof value != "object" || value === null || Array.isArray(value)) return ["not a set of fields"];
  let problems = [];
  for (let key2 of Object.keys(value)) Object.hasOwn(FIELDS9, key2) || problems.push(`unknown key ${key2}`);
  for (let [key2, values] of Object.entries(FIELDS9)) {
    if (!Object.hasOwn(value, key2)) {
      problems.push(`no ${key2}`);
      continue;
    }
    let v = value[key2];
    (typeof v != "string" || !values.includes(v)) && problems.push(`${key2} is not one of ${values.join(", ")}`);
  }
  return problems;
}
function lookData(id) {
  let look2 = lookById(id);
  if (!look2) return PLAIN;
  let data = { frame: look2.game.framed ? look2.id : "plain", room: look2.game.room, tab: look2.game.tab };
  return checkLook(data).length === 0 ? data : PLAIN;
}
var dressFor = (look2) => ({ art: look2.frame === "plain" ? plain : lookById(look2.frame)?.game.art ?? plain, room: look2.room, tab: look2.tab });

// src/shared/broken-view.ts
var BROKEN = "Broken (for testing)";
function brokenView(place) {
  let shown3 = !1;
  return {
    show() {
      if (shown3) throw new Error("The broken look fails to draw, for testing");
      shown3 = !0, place.append("Half drawn by the broken look");
    }
  };
}

// src/shared/report.ts
function report(error) {
  typeof reportError == "function" ? reportError(error) : console.error(error);
}
function guard(listener) {
  return (...args) => {
    try {
      listener(...args);
    } catch (error) {
      report(error);
    }
  };
}

// src/shared/stage.ts
var Stage = class {
  view = null;
  /** Whether the view on the page is the one asked for or the fallback. */
  kind = "asked";
  last = null;
  place;
  actions;
  options;
  constructor(place, actions, options) {
    this.place = place, this.actions = actions, this.options = options;
  }
  use(make3) {
    this.draw(make3, "asked");
  }
  show(snapshot) {
    if (this.last = snapshot, this.view !== null)
      try {
        this.view.show(snapshot);
      } catch (error) {
        this.failed(error, this.kind);
      }
  }
  /** Takes the view off the page: it is shown nothing more, as what it would draw on is gone. The
   * latest snapshot is kept, for the next view. */
  clear() {
    this.place.replaceChildren(), this.view = null;
  }
  /** Makes a view in an empty place and shows it the latest snapshot. */
  draw(make3, kind3) {
    this.clear();
    try {
      let view = make3(this.place, this.actions);
      this.view = view, this.kind = kind3, this.last !== null && view.show(this.last);
    } catch (error) {
      this.failed(error, kind3);
    }
  }
  /** A view failed: it goes, emptying the place it may have half drawn; then the fallback, unless that was what failed. */
  failed(error, kind3) {
    this.clear(), this.options.report(error), kind3 === "asked" && this.options.fallback && this.draw(this.options.fallback, "fallback");
  }
};

// src/shared/listening.ts
var Listening = class {
  mic = null;
  wanted = !1;
  attempt = 0;
  open;
  report;
  constructor(open, report2) {
    this.open = open, this.report = report2;
  }
  async start() {
    this.wanted = !0, this.close();
    let attempt = this.attempt, stopped = !1, tell = () => this.report(stopped ? "interrupted" : "on", this.mic);
    this.report("starting", null);
    try {
      let mic2 = await this.open((now3) => {
        stopped = now3, attempt === this.attempt && this.mic && tell();
      });
      if (attempt !== this.attempt) return mic2.close();
      this.mic = mic2, tell();
    } catch (e) {
      if (attempt !== this.attempt) return;
      this.wanted = !1, this.report("failed", null, e);
    }
  }
  hide() {
    this.close();
  }
  /** Lets go of the microphone until the next `start`, so returning to the page doesn't open it. */
  stop() {
    this.wanted = !1, this.close(), this.report("off", null);
  }
  async see() {
    this.wanted && !this.mic && await this.start();
  }
  close() {
    this.attempt++, this.mic?.close(), this.mic = null;
  }
};

// src/practice/conductor.ts
var Conductor = class {
  /** Beats a second in this round. */
  rate;
  from;
  since;
  holdAt;
  constructor(song, round2, now3) {
    this.rate = song.tempo / 60 * (round2.mode === "waits" ? 1 : round2.speed), this.from = -song.beatsPerBar, this.since = now3, this.holdAt = 1 / 0;
  }
  position(now3) {
    return Math.min(this.from + (now3 - this.since) * this.rate, this.holdAt);
  }
  /** Stop at this place until told otherwise. */
  holdFor(position, now3) {
    this.from = this.position(now3), this.since = now3, this.holdAt = position;
  }
  /** Go straight to a place, for a player who is ahead of the notes. */
  jumpTo(position, now3) {
    this.from = position, this.since = now3;
  }
  seconds(beats2) {
    return beats2 / this.rate;
  }
};

// src/practice/leeway.ts
var FLOOR = { full: 0.08, close: 0.15, reach: 0.3 }, SHARE = { full: 0.12, close: 0.25, reach: 0.45 }, CAP = { full: 0.2, close: 0.4, reach: 0.6 }, side = (seconds2) => ({
  full: Math.min(CAP.full, Math.max(FLOOR.full, seconds2 * SHARE.full)),
  close: Math.min(CAP.close, Math.max(FLOOR.close, seconds2 * SHARE.close)),
  reach: Math.min(CAP.reach, Math.max(FLOOR.reach, seconds2 * SHARE.reach))
});
function leeway(song, secondsPerBeat) {
  let starts = [...new Set(song.notes.map((n5) => n5.start))].sort((a, b) => a - b), longest = /* @__PURE__ */ new Map();
  for (let n5 of song.notes) longest.set(n5.start, Math.max(longest.get(n5.start) ?? 0, n5.length));
  let at = new Map(starts.map((start2, k) => {
    let own2 = longest.get(start2), before = k > 0 ? start2 - starts[k - 1] : own2, after = k < starts.length - 1 ? starts[k + 1] - start2 : own2;
    return [start2, { early: side(before * secondsPerBeat), late: side(after * secondsPerBeat) }];
  }));
  return song.notes.map((n5) => at.get(n5.start));
}

// src/practice/matcher.ts
var Matcher = class {
  song;
  open;
  /** Notes due when something was played that the listener couldn't name, or a strum it refused. */
  unsure = /* @__PURE__ */ new Set();
  /** The ears check whole strummed chords, so a chord is always asked for whole. */
  chords;
  /** Each note's leeway at this round's speed; without it, every note has the fixed reach. */
  leeway;
  constructor(song, { chords = !1, leeway: leeway2 = null } = {}) {
    this.song = song, this.open = new Set(song.notes.keys()), this.chords = chords, this.leeway = leeway2;
  }
  /** The leeway on the side a sound `late` seconds from note `i` falls (negative is early). */
  side(i, late) {
    let w = this.leeway?.[i];
    return w && (late < 0 ? w.early : w.late);
  }
  inReach(i, late) {
    return Math.abs(late) <= (this.side(i, late)?.reach ?? 0.3);
  }
  /** Pitches of the next notes, which the listener may use as a hint. With chords, the whole chord, even if part of it was heard. */
  get due() {
    let next2 = this.next();
    return next2 === null ? [] : this.song.notes.filter((n5, i) => n5.start === next2 && (this.chords || this.open.has(i)));
  }
  /** The notes just before the next ones, which a late strum may still be: the last notes once nothing is due. Empty at the start. */
  get before() {
    let next2 = this.next() ?? 1 / 0, starts = this.song.notes.map((n5) => n5.start).filter((s) => s < next2);
    return starts.length ? this.song.notes.filter((n5) => n5.start === Math.max(...starts)) : [];
  }
  /** Where the next unplayed notes start, or null at the end. */
  next() {
    for (let i of this.open) return this.song.notes[i].start;
    return null;
  }
  /** In time with the music. `position` is where the song was when the sound began. */
  inTime(heard, position, secondsPerBeat) {
    let late = (i) => (position - this.song.notes[i].start) * secondsPerBeat, near = [...this.open].filter((i) => this.inReach(i, late(i)));
    return !heard.pitches.length && near.length && this.unsure.add(near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0]), this.chords && heard.pitches.length > 1 ? this.strum(heard, near, late) : this.pair(heard, near, late);
  }
  /**
   * A strum is one chord, so it is paired as a whole with the nearest chord in reach (or the one before) that
   * has all its pitches, never split between two. A chord already played or judged, strummed again (down
   * and back up), is no fact at all; when that and a chord still to play are as near, it's the one played.
   * A strum that is no chord in reach is all wrong notes.
   */
  strum(heard, near, late) {
    let notes = this.song.notes, at = (start2) => [...notes.keys()].filter((i) => notes[i].start === start2), inReach = [...new Set([...notes.keys()].filter((i) => this.inReach(i, late(i))).map((i) => notes[i].start))].sort((a, b) => Math.abs(late(at(a)[0])) - Math.abs(late(at(b)[0])) || a - b), fits = (start2) => heard.pitches.every((p) => at(start2).some((i) => Math.abs(p - notes[i].pitch) * 100 <= 60)), chord = [...inReach, ...this.before.slice(0, 1).map((n5) => n5.start)].find(fits);
    if (chord === void 0) {
      let nearest2 = near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0] ?? null;
      return heard.pitches.map((pitch) => ({ kind: "wrong", near: nearest2, pitch }));
    }
    return this.pair(heard, at(chord).filter((i) => this.open.has(i)), late, at(chord));
  }
  /** A strum the listener refused, in time with the music: the nearest chord in reach is unsure, so it is never called missed.
   * Returns that chord's notes still to be played, or none if no chord was in reach. */
  refused(position, secondsPerBeat) {
    let late = (i) => (position - this.song.notes[i].start) * secondsPerBeat, nearest2 = [...this.open].filter((i) => this.inReach(i, late(i))).sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0];
    if (nearest2 === void 0) return [];
    let chord = [...this.open].filter((i) => this.song.notes[i].start === this.song.notes[nearest2].start);
    return chord.forEach((i) => this.unsure.add(i)), chord;
  }
  /** Judges these notes a wrong chord: one fact each, and nothing can pair with them or call them missed after. */
  close(notes) {
    return notes.filter((note) => this.open.has(note)).map((note) => (this.open.delete(note), this.unsure.delete(note), { kind: "wrongChord", note }));
  }
  /** Notes whose time has passed. */
  passed(position, secondsPerBeat) {
    return [...this.open].filter((i) => {
      let late = (position - this.song.notes[i].start) * secondsPerBeat;
      return late > 0 && !this.inReach(i, late);
    }).map((note) => (this.open.delete(note), { kind: this.unsure.has(note) ? "cannotTell" : "missed", note }));
  }
  /** Waiting for the player: only the next notes count, whenever they come. With chords, notes of
   * the chord that were already heard may sound again at no cost, as the whole chord is strummed again. */
  waiting(heard) {
    let next2 = this.next(), at = (i) => this.song.notes[i].start === next2, again = this.chords ? [...this.song.notes.keys()].filter((i) => at(i) && !this.open.has(i)) : [];
    return this.pair(heard, [...this.open].filter(at), () => 0, again);
  }
  /** Leaves out the notes that are due. */
  skip() {
    let next2 = this.next();
    return [...this.open].filter((i) => this.song.notes[i].start === next2).map((note) => (this.open.delete(note), { kind: "cannotTell", note }));
  }
  /** The note shares its start with another note of the song. */
  inChord(i) {
    let start2 = this.song.notes[i].start;
    return this.song.notes.some((n5, j) => j !== i && n5.start === start2) || void 0;
  }
  pair(heard, near, late, again = []) {
    let byTime = near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b))), facts = [];
    for (let pitch of heard.pitches) {
      let off = (i) => (pitch - this.song.notes[i].pitch) * 100, note = byTime.find((i) => this.open.has(i) && Math.abs(off(i)) <= 60);
      if (note !== void 0) {
        this.open.delete(note);
        let lateBy = late(note), leeway2 = this.side(note, lateBy), chord = this.inChord(note);
        facts.push({ kind: "played", note, centsOff: Math.round(off(note)), lateBy, ...leeway2 && { leeway: leeway2 }, ...chord && { chord } });
      } else again.some((i) => Math.abs(off(i)) <= 60) || facts.push({ kind: "wrong", near: byTime[0] ?? null, pitch });
    }
    return facts;
  }
};

// src/practice/strictness.ts
var LEVELS = ["relaxed", "normal", "picky"], GUITARSET = "GuitarSet held-out 03-05, 2026-12-17 (docs/chords-checkpoint.md); replace with her recordings", UNMEASURED = "unmeasured: copied from guitar until there are ukulele recordings", TABLE = [
  { instrument: "Guitar", level: "relaxed", maxMissing: 1, maxUnexplainedShare: 0.4, redAfter: 3, source: GUITARSET },
  { instrument: "Guitar", level: "normal", maxMissing: 1, maxUnexplainedShare: 0.4, redAfter: 2, source: GUITARSET },
  { instrument: "Guitar", level: "picky", maxMissing: 0, maxUnexplainedShare: 0.3, redAfter: 2, source: GUITARSET },
  { instrument: "Ukulele", level: "relaxed", maxMissing: 1, maxUnexplainedShare: 0.4, redAfter: 3, source: UNMEASURED },
  { instrument: "Ukulele", level: "normal", maxMissing: 1, maxUnexplainedShare: 0.4, redAfter: 2, source: UNMEASURED },
  { instrument: "Ukulele", level: "picky", maxMissing: 0, maxUnexplainedShare: 0.3, redAfter: 2, source: UNMEASURED }
];
function rulesFor(instrument, level) {
  let row2 = TABLE.find((r) => r.instrument === instrument && r.level === level) ?? TABLE.find((r) => r.instrument === "Guitar" && r.level === level);
  return { maxMissing: row2.maxMissing, maxUnexplainedShare: row2.maxUnexplainedShare, redAfter: row2.redAfter };
}
var readStrictness = (saved) => LEVELS.find((l) => l === saved) ?? "normal";

// src/practice/strum-run.ts
var StrumRun = class _StrumRun {
  key = "";
  count = 0;
  /** The chord due now. A different one from the run's starts it again. */
  chord(pitches) {
    let key2 = _StrumRun.key(pitches);
    key2 !== this.key && (this.key = key2, this.count = 0);
  }
  /** A strum of this chord was refused. Returns how many in a row, this one included. */
  refused(pitches) {
    return this.chord(pitches), ++this.count;
  }
  accepted() {
    this.count = 0;
  }
  static key(pitches) {
    return pitches.map(Math.round).sort((a, b) => a - b).join();
  }
};

// src/practice/controller.ts
var WHY = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "microphoneMissing", ListenerError: "listenerMissing" }, RESULT_SECONDS = 4, KEPT_SECONDS = 3, TRIES = 3, THINKING = 0.15, THINKING_CHORDS = 0.35, SOUND_LAG = 2, QUIET = 60, NOT_PLAYED = 1, Controller = class {
  parts;
  publish;
  /** Counted at each tick(), so a view can tell drawings of one frame from the next (Snapshot.frame). */
  frame = 0;
  microphone;
  listening = "no";
  problem = "notStarted";
  screen = "songs";
  song = null;
  history = [];
  round = { mode: "waits" };
  chosenSpeed = null;
  conductor = null;
  matcher = null;
  facts = [];
  marks = [];
  heard = null;
  /** What was heard while waiting was a refused strum. Means nothing while `heard` is null. */
  refusedChord = !1;
  tries = 0;
  startsAt = 0;
  /** The player asked to play, and is waiting for the microphone. */
  wants = !1;
  result = null;
  resultAt = 0;
  /** When this round began, on the game's clock. Nothing heard before then belongs to it. */
  roundAt = 0;
  rest = RESULT_SECONDS;
  leeway = [];
  showTiming = !1;
  /** Facts about the open song that only the page knows (the tuning chosen, the best kept). */
  about = { tuning: null, best: null };
  /** The game's own clock stops while paused. */
  pausedAt = null;
  pausedFor = 0;
  /** Rounds begun in this game, and when the one under way began on the parts' clock. */
  plays = 0;
  began = 0;
  skipped = 0;
  /** When something was last heard this round (or it began), on the game's clock, and its quiet stretches so far. */
  lastHeard = 0;
  quietFor = 0;
  /** Anything was heard this round, a sound that couldn't be named or a refused strum too, which leave no fact. */
  heardAny = !1;
  /** The song's longest rest, in seconds at this round's speed. */
  longestRest = 0;
  /** How strictly strummed chords are checked, and the run of refused strums so far this round. */
  strictness = "normal";
  run = new StrumRun();
  /** Some notes of the song start together. */
  songHasChords = !1;
  constructor(parts, publish) {
    this.parts = parts, this.publish = publish, this.microphone = new Listening((interrupted) => parts.ears.open((h) => this.hear(h), interrupted), (status, _mic, error) => {
      this.listening = status === "on" ? "yes" : status === "starting" ? "starting" : "no", this.problem === "cannotHearChords" || (status === "on" ? (this.problem = null, parts.stayAwake(!0), this.wants && this.carryOn(), this.wants = !1, this.song && this.screen === "playing" && !this.conductor && this.beginRound()) : status === "off" || status !== "starting" && (this.problem = status === "interrupted" ? "microphoneStopped" : WHY[error.name] ?? "microphoneFailed", this.wants = !1, this.stop())), this.send();
    }), this.send();
  }
  openSong(id) {
    let song = this.parts.library.get(id);
    song && this.play(song);
  }
  playAgain() {
    this.song && this.play(this.song);
  }
  leave() {
    this.leaveSong(), this.screen = "songs", this.send();
  }
  /** Asks for the microphone if needed, and carries on if paused. */
  start() {
    if (this.problem !== "cannotHearChords") {
      if (this.listening === "yes")
        return this.carryOn(), this.send();
      this.wants = !0, this.listening === "no" && this.microphone.start();
    }
  }
  setSpeed(speed2) {
    speed2 && this.tell(!1), this.chosenSpeed = speed2, speed2 && this.screen === "roundOver" && this.result ? this.result = { ...this.result, next: speed2 } : speed2 ? (this.round = speed2, this.conductor && this.beginRound()) : this.screen === "roundOver" && this.result && (this.result = { ...this.result, next: this.upcoming() }, this.result.next === "finished" && (this.screen = "finished")), this.send();
  }
  setRest(rest) {
    this.rest = rest, this.send();
  }
  setShowTiming(show2) {
    this.showTiming = show2, this.send();
  }
  /** The page tells the game the tuning chosen and this song's best, for the facts line. */
  setFacts(facts) {
    this.about = { ...facts }, this.send();
  }
  setStrictness(level) {
    this.strictness = level, this.screen === "playing" && this.matcher && this.hint(), this.send();
  }
  nextRound() {
    this.screen !== "roundOver" || !this.result || this.result.next === "finished" || this.pausedAt !== null || (this.round = this.result.next, this.beginRound(), this.send());
  }
  pause() {
    this.stop(), this.send();
  }
  resume() {
    this.song && this.start();
  }
  /** Lets go of the microphone: the game is off screen until the next song. */
  release() {
    this.wants = !1, this.stop(), this.problem || (this.problem = "notStarted"), this.microphone.stop();
  }
  skip() {
    if (!this.canSkip || !this.matcher || !this.conductor || !this.song) return;
    let skipped = this.matcher.skip();
    this.skipped += skipped.length, this.take(skipped), this.conductor.holdFor(this.matcher.next() ?? this.song.length, this.clock()), this.tries = 0, this.heard = null, this.hint(), this.send();
  }
  pageHidden() {
    this.tell(!1), this.wants = !1, this.stop(), this.microphone.hide(), this.send();
  }
  /** Stays paused, so the player isn't caught out. */
  pageShown() {
    this.microphone.see();
  }
  /** Call for every frame drawn. */
  tick() {
    if (this.frame++, this.parts.stayAwake(!1), this.pausedAt !== null || !this.song) return;
    let now3 = this.clock();
    if (this.screen === "roundOver" && this.rest !== "tap" && now3 - this.resultAt >= this.rest && this.result)
      this.result.next !== "finished" && (this.round = this.result.next, this.beginRound(this.rest === 0));
    else if (this.screen === "playing" && this.conductor && this.matcher) {
      if (this.result && (this.round.mode === "keepsTime" ? this.conductor.position(now3) >= this.startsAt : now3 - this.roundAt >= KEPT_SECONDS) && (this.result = null), this.round.mode === "keepsTime") {
        let chords = this.hearsChords, passed = this.matcher.passed(this.conductor.position(this.judgedUntil(now3) - this.parts.delay.seconds - (chords ? THINKING_CHORDS : THINKING)), this.conductor.seconds(1));
        this.take(passed), chords && passed.length && this.hint();
      }
      (this.round.mode === "waits" ? this.matcher.next() === null : this.conductor.position(now3) >= this.song.length && this.matcher.next() === null) && this.endRound(now3);
    } else return;
    this.send();
  }
  /** How far notes may be judged: up to now, but no further than the sound has been heard, unless it stopped coming (SOUND_LAG). */
  judgedUntil(now3) {
    let heard = this.parts.ears.heardUntil?.() ?? null;
    return heard === null ? now3 : Math.min(now3, Math.max(heard - this.pausedFor, now3 - SOUND_LAG));
  }
  hear(heard) {
    let played = heard.at - this.parts.delay.seconds;
    if (this.pausedAt !== null && played > this.pausedAt || this.screen !== "playing" || !this.conductor || !this.matcher || !this.song) return;
    this.parts.stayAwake(!0);
    let at = played - this.pausedFor, position = this.conductor.position(at);
    if (!(at < this.roundAt)) {
      if (this.quietFor += this.stretch(at), this.lastHeard = Math.max(this.lastHeard, at), this.heardAny = !0, this.round.mode === "keepsTime")
        if (heard.refused && this.hearsChords) this.refused(position);
        else {
          let facts = this.matcher.inTime(heard, position, this.conductor.seconds(1));
          this.take(position < this.startsAt ? facts.filter((f) => f.kind !== "wrong") : facts), heard.pitches.length && this.run.accepted();
        }
      else {
        let due3 = this.matcher.next(), facts = this.matcher.waiting(heard);
        this.take(facts);
        let right = facts.some((f) => f.kind !== "wrong");
        this.heard = right ? null : heard.pitches, this.refusedChord = !!heard.refused, this.tries = right ? 0 : this.tries + 1;
        let next2 = this.matcher.next();
        next2 !== due3 && (due3 !== null && position < due3 && this.conductor.jumpTo(due3, at), this.conductor.holdFor(next2 ?? this.song.length, this.clock()));
      }
      this.hint(), this.send();
    }
  }
  /** A strum refused in a timed round: its chord is unsure, and judged wrong once enough of them come in a row.
   * Only the strum that completes the run is marked; earlier ones stay unmarked, so no mark changes once shown. */
  refused(position) {
    let notes = this.matcher.refused(position, this.conductor.seconds(1));
    if (!notes.length || position < this.startsAt) return;
    let start2 = this.song.notes[notes[0]].start, chord = this.song.notes.filter((n5) => n5.start === start2).map((n5) => n5.pitch);
    this.run.refused(chord) >= this.rules.redAfter && this.take(this.matcher.close(notes));
  }
  play(song) {
    this.leaveSong(), this.song = song, this.screen = "playing", this.parts.ears.lowest?.(this.parts.library.lowest(song)), this.songHasChords = song.notes.some((n5, i) => n5.start === song.notes[i + 1]?.start);
    let first = this.upcoming();
    this.round = first === "finished" ? { mode: "waits" } : first, this.marks = song.notes.map(() => null), !this.parts.ears.chords && this.songHasChords ? this.problem = "cannotHearChords" : this.listening === "yes" && this.beginRound(), this.send();
  }
  /** Keeping the score shows it during the count. */
  beginRound(keepScore = !1) {
    let song = this.song, now3 = this.clock();
    this.screen = "playing", this.heard = null, keepScore || (this.result = null), this.tries = this.startsAt = 0, this.facts = [], this.marks = song.notes.map(() => null), this.conductor = new Conductor(song, this.round, now3), this.roundAt = now3, this.leeway = leeway(song, this.conductor.seconds(1)), this.matcher = new Matcher(song, { chords: this.hearsChords, leeway: this.leeway }), this.run = new StrumRun(), this.plays++, this.began = this.parts.now(), this.skipped = 0, this.lastHeard = now3, this.quietFor = 0, this.heardAny = !1, this.longestRest = this.conductor.seconds(Math.max(...song.notes.map((n5, i) => (song.notes[i + 1]?.start ?? song.length) - n5.start))), this.round.mode === "waits" && this.conductor.holdFor(this.matcher.next(), now3), this.hint();
  }
  endRound(now3) {
    if (this.round.mode === "keepsTime") {
      let delay = this.parts.delay.learn(this.facts.flatMap((f) => f.kind === "played" ? [f.lateBy] : [])), facts = this.facts.map((f) => {
        if (f.kind !== "played") return f;
        let lateBy = f.lateBy - delay, w = this.leeway[f.note];
        return { ...f, lateBy, ...w && { leeway: lateBy < 0 ? w.early : w.late } };
      });
      this.facts = [], this.take(facts);
    }
    let result = { round: this.round, facts: this.facts, score: this.parts.scorer.score(this.facts, this.song, this.round) };
    this.history.push(result);
    let next2 = this.upcoming();
    this.result = { score: result.score, of: this.round, next: next2 }, this.resultAt = now3, this.screen = next2 === "finished" ? "finished" : "roundOver", this.parts.ears.expect([]), this.tell(!0, result.score, now3);
  }
  /** Tells the recorder about the round under way, finished or not. Nothing is under way between rounds. */
  tell(done, score = null, now3 = this.clock()) {
    if (!this.parts.record || !this.song || !this.conductor || !done && this.screen !== "playing" || !done && !this.facts.length && now3 - this.roundAt < NOT_PLAYED) return;
    let count3 = (kind3) => this.facts.filter((f) => f.kind === kind3).length, named3 = count3("played") + count3("wrong") + this.wrongChords, unclear = Math.max(count3("cannotTell") - this.skipped, this.heardAny && !named3 ? 1 : 0);
    try {
      this.parts.record.round({
        play: this.plays,
        began: this.began,
        song: this.song,
        round: this.round,
        chosen: this.chosenSpeed !== null,
        done,
        score,
        seconds: now3 - this.roundAt - this.quietFor - this.stretch(now3),
        counts: { right: count3("played"), missed: count3("missed"), unclear, wrong: count3("wrong") + this.wrongChords, skipped: this.skipped }
      });
    } catch {
    }
  }
  /** How much of the time since something was last heard nobody played in: all of it past the song's own rest, if that is long enough; else none. */
  stretch(now3) {
    let quiet = now3 - this.lastHeard - this.longestRest;
    return quiet > QUIET ? quiet : 0;
  }
  upcoming() {
    return this.chosenSpeed ?? this.parts.pacer.next(this.history);
  }
  take(facts) {
    if (facts.length) {
      this.round.mode === "waits" && (this.result = null), this.facts.push(...facts);
      for (let f of facts) {
        let mark = this.parts.scorer.mark(f, this.round);
        mark && (this.marks[mark.note] = mark);
      }
    }
  }
  hint() {
    let due3 = this.matcher.due.map((n5) => n5.pitch);
    if (!this.hearsChords) return this.parts.ears.expect(due3);
    this.run.chord(due3);
    let before = this.round.mode === "waits" ? [] : this.matcher.before.map((n5) => n5.pitch);
    due3.length < 2 && before.length < 2 ? this.parts.ears.expect(due3) : this.parts.ears.expect(due3, { before, rules: this.rules });
  }
  /** These ears check strums, and the song has some. Otherwise single notes are heard exactly as before. */
  get hearsChords() {
    return this.parts.ears.chords && this.songHasChords;
  }
  get rules() {
    return rulesFor(this.song.instrument, this.strictness);
  }
  /** Chords judged wrong this round, each counted once. */
  get wrongChords() {
    return new Set(this.facts.flatMap((f) => f.kind === "wrongChord" ? [this.song.notes[f.note].start] : [])).size;
  }
  leaveSong() {
    this.tell(!1), this.song = this.conductor = this.matcher = this.result = this.heard = null, this.problem === "cannotHearChords" && (this.problem = this.listening === "yes" ? null : "notStarted"), this.history = [], this.facts = [], this.marks = [], this.wants = !1, this.round = { mode: "waits" }, this.go(), this.parts.ears.expect([]);
  }
  get canSkip() {
    return this.screen === "playing" && this.round.mode === "waits" && this.tries >= TRIES;
  }
  /** After a pause in a timed round, count in again before the place where it stopped. */
  carryOn() {
    this.pausedAt !== null && (this.go(), !(!this.conductor || !this.song || this.screen !== "playing" || this.round.mode !== "keepsTime") && (this.startsAt = Math.max(this.startsAt, this.conductor.position(this.clock())), this.conductor.jumpTo(this.startsAt - this.song.beatsPerBar, this.clock())));
  }
  clock() {
    return (this.pausedAt ?? this.parts.now()) - this.pausedFor;
  }
  stop() {
    this.song && (this.pausedAt ??= this.parts.now());
  }
  go() {
    this.pausedAt !== null && (this.pausedFor += this.parts.now() - this.pausedAt, this.pausedAt = null);
  }
  send() {
    this.publish({
      screen: this.screen,
      song: this.song,
      frame: this.frame,
      roundNumber: this.history.length + (this.screen === "playing" ? 1 : 0),
      round: this.round,
      chosenSpeed: this.chosenSpeed,
      position: this.conductor ? this.conductor.position(this.clock()) : -(this.song?.beatsPerBar ?? 0),
      startsAt: this.startsAt,
      marks: [...this.marks],
      heard: this.heard,
      ...this.heard && this.refusedChord ? { refusedChord: !0 } : {},
      canSkip: this.canSkip,
      result: this.result,
      rest: this.rest,
      leeway: this.leeway,
      showTiming: this.showTiming,
      tuning: this.about.tuning,
      best: this.about.best,
      paused: this.pausedAt !== null,
      listening: this.listening,
      problem: this.problem
    });
  }
};

// src/practice/delay.ts
var Delay = class {
  store;
  seconds = 0;
  constructor(store) {
    this.store = store;
    try {
      this.seconds = this.allowed(Number(store.read()));
    } catch {
    }
  }
  /** Takes how late each note of a round was, and returns how much of that was newly put down to delay. */
  learn(late) {
    if (late.length < 4) return 0;
    let sorted = [...late].sort((a, b) => a - b), middle = (sorted[sorted.length - 1 >> 1] + sorted[sorted.length >> 1]) / 2, before = this.seconds;
    this.seconds = this.allowed(before + middle);
    try {
      this.store.write(String(this.seconds));
    } catch {
    }
    return this.seconds - before;
  }
  allowed(n5) {
    return Math.min(0.25, Math.max(0, n5 || 0));
  }
};

// src/shared/microphone.ts
async function openMicrophone(onSound, onInterrupted, gaps2) {
  if (!navigator.mediaDevices) throw new DOMException("", "NotSupportedError");
  let stream2 = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: !1, noiseSuppression: !1, autoGainControl: !1, channelCount: 1 }
  }), track = stream2.getAudioTracks()[0], context = new AudioContext(), check2 = () => {
    gaps2?.interrupted(), onInterrupted(track.muted || track.readyState === "ended" || context.state !== "running");
  }, close = () => {
    context.onstatechange = null, track.stop(), context.close();
  };
  try {
    await context.audioWorklet.addModule("capture-worklet.js");
    let capture = new AudioWorkletNode(context, "capture", { numberOfOutputs: 0, ...gaps2 && { processorOptions: { watch: !0 } } });
    capture.port.onmessage = gaps2 ? (e) => {
      if (!(e.data instanceof Float32Array)) return gaps2.found(e.data);
      gaps2.arrived(e.data.length), onSound(e.data);
    } : (e) => onSound(e.data), gaps2?.opened(context.sampleRate, () => track.stats), context.createMediaStreamSource(stream2).connect(capture), await context.resume();
  } catch (e) {
    throw close(), e;
  }
  return track.onmute = track.onunmute = track.onended = context.onstatechange = check2, check2(), { rate: context.sampleRate, settings: track.getSettings(), label: track.label, close };
}

// src/practice/ears.ts
var Listener = class _Listener {
  wasm;
  constructor(wasm) {
    this.wasm = wasm;
  }
  static async load(bytes) {
    return new _Listener((await WebAssembly.instantiate(await WebAssembly.compile(bytes), {})).exports);
  }
  /** Forgets everything, what is due too. */
  start(rate) {
    this.wasm.start(rate);
  }
  /** The instrument's lowest open string: single notes well below it are heard, not named. Until told, a guitar's. */
  lowest(pitch) {
    this.wasm.lowest?.(pitch);
  }
  /** What is due. With `chords`, a strum is checked against the due chord and the one before; without, only single notes are heard. */
  expect(pitches, chords) {
    let numbers2 = chords ? [chords.rules.maxMissing, chords.rules.maxUnexplainedShare, pitches.length, ...pitches, chords.before.length, ...chords.before] : [0, 0, 0, 0];
    if (numbers2.length > this.wasm.expect_numbers()) {
      this.expect([]);
      return;
    }
    new Float64Array(this.wasm.memory.buffer, this.wasm.expect_ptr(), numbers2.length).set(numbers2), this.wasm.expect(numbers2.length);
  }
  /** Times are in seconds of sound since the start. */
  push(sound) {
    let heard = [], most = this.wasm.input_samples();
    for (let from = 0; from < sound.length; from += most) {
      let part2 = sound.subarray(from, from + most), at = this.wasm.input_ptr();
      new Float32Array(this.wasm.memory.buffer, at, part2.length).set(part2);
      let length = this.wasm.push(part2.length), out = this.wasm.output_ptr(), numbers2 = [...new Float64Array(this.wasm.memory.buffer, out, length)];
      for (; numbers2.length; ) {
        let [time, count3] = numbers2.splice(0, 2);
        heard.push(count3 < 0 ? { at: time, pitches: [], refused: !0 } : { at: time, pitches: numbers2.splice(0, count3) });
      }
    }
    return heard;
  }
}, SoundClock = class {
  zero = 1 / 0;
  latest = 0;
  /** `soundSeconds` of sound had arrived by `now`. */
  arrived(soundSeconds, now3) {
    let zero2 = now3 - soundSeconds;
    this.zero = Math.min(zero2, this.zero + Math.max(0, now3 - this.latest) * 5e-4), this.latest = now3;
  }
  at(soundSeconds) {
    return this.zero + soundSeconds;
  }
}, MicrophoneEars = class {
  /** Whether strummed chords are checked. Without, these ears hear one note at a time and send the listener nothing that is due. */
  chords;
  listener;
  now;
  openMicrophone;
  /** The listener once it's listening, and the latest expectation, for a listener that starts later. */
  listening = null;
  latest = [[], void 0];
  /** The instrument's lowest open string, once told. */
  lowestString = null;
  /** When the sound taken so far was recorded, on the game's clock. Null until this opening takes some. */
  until = null;
  /** `open` defaults to the page's own microphone; a page with other listeners passes a shared one. */
  constructor(listener, now3, open = openMicrophone, { chords = !1 } = {}) {
    this.listener = listener, this.now = now3, this.openMicrophone = open, this.chords = chords;
  }
  async open(hear, interrupted) {
    let listener = await this.listener();
    this.until = null;
    let samples = 0, rate = 0, clock = new SoundClock(), cut = !1, onInterrupted = (now3) => {
      now3 ? cut = !0 : cut && (cut = !1, clock = new SoundClock()), interrupted(now3);
    }, take = (sound) => {
      samples += sound.length, clock.arrived(samples / rate, this.now());
      for (let h of listener.push(sound)) hear({ ...h, at: clock.at(h.at) });
      this.until = clock.at(samples / rate);
    }, early = [], microphone = await this.openMicrophone((sound) => {
      rate ? take(sound) : early.push(sound);
    }, onInterrupted);
    return listener.start(microphone.rate), rate = microphone.rate, this.listening = listener, this.lowestString !== null && listener.lowest(this.lowestString), this.chords && listener.expect(...this.latest), early.forEach(take), microphone;
  }
  heardUntil() {
    return this.until;
  }
  lowest(pitch) {
    this.lowestString = pitch, this.listening?.lowest(pitch);
  }
  /** Only needed to check chords: single notes are heard without it. */
  expect(pitches, chords) {
    this.chords && (this.latest = [[...pitches], chords], this.listening?.expect(pitches, chords));
  }
};

// src/practice/frame-times.ts
var FrameTimes = class {
  frames = [];
  before = null;
  longest = 0;
  /** A frame is being drawn, at `at`: the one before it took until now. */
  frame(at) {
    if (this.before !== null) {
      let took = at - this.before;
      for (this.frames.push({ at, took }), this.longest = Math.max(this.longest, took); this.frames[0].at <= at - 5e3; ) this.frames.shift();
    }
    this.before = at;
  }
  /** Everything starts again, from the last frame. */
  songBegan() {
    this.frames = [], this.longest = 0;
  }
  /** No frames are drawn while the page is hidden: the next one says nothing of how long it took. */
  pageHidden() {
    this.before = null;
  }
  read() {
    if (!this.frames.length) return null;
    let took = this.frames.map((f) => f.took).sort((a, b) => a - b);
    return { typical: took[took.length >> 1], worst: took.at(-1), over: took.filter((t) => t > 50).length, longest: this.longest };
  }
};
function frameWords(r, gaps2) {
  let n5 = (v) => v === void 0 ? "\u2013" : String(Math.round(v)), most = (v, top2 = 99) => Math.min(top2, Math.round(v));
  return [
    `Frame ${n5(r?.typical)} ms, worst ${n5(r?.worst)}`,
    `Over 50: ${n5(r?.over)}, longest ${n5(r?.longest)}`,
    gaps2 ? `Gaps ${most(gaps2.ten)}/${most(gaps2.twenty)}/${most(gaps2.other)}${gaps2.other ? ` (${most(gaps2.longest, 999)})` : ""} q${most(gaps2.quiet)}` : "Gaps \u2013"
  ];
}

// src/practice/frame-readout.ts
var EVERY = 500, CSS2 = `#frame-times{position:fixed;z-index:1;pointer-events:none;contain:content;white-space:nowrap;background:var(--back);color:var(--ink);border-radius:4px;
font-family:var(--smallFont);font-weight:600;font-variant-numeric:tabular-nums;line-height:1.35;padding:0 .4em}#frame-times.row{display:flex;gap:.8em}`;
function frameReadout(place, times2, gaps2) {
  let style = document.createElement("style"), box2 = document.createElement("div"), lines = [1, 2, 3].map(() => document.createElement("div"));
  style.textContent = CSS2, box2.id = "frame-times", box2.hidden = !0, box2.setAttribute("aria-hidden", "true"), box2.append(...lines), document.head.append(style), document.body.append(box2);
  let put3 = () => {
    let seen = (css) => {
      let e = place.querySelector(css), r = e?.getBoundingClientRect();
      return r && r.width && r.height ? r : null;
    }, facts = seen(".play .facts"), at = facts ?? seen(".play .ribbon") ?? seen(".play .speed"), board = seen(".play .board");
    if (!at || !board) {
      box2.hidden = !0;
      return;
    }
    let zoom = Number(place.style.getPropertyValue("--z")) || 1, upright = innerHeight >= innerWidth, row2 = !!facts && !upright;
    box2.hidden = !1, box2.className = row2 ? "row" : "", box2.style.fontSize = `${(facts ? 14 : 11) * zoom}px`, box2.style.top = `${at.top}px`, upright ? (box2.style.left = "auto", box2.style.right = `${document.documentElement.clientWidth - board.right}px`) : (box2.style.left = `${at.left}px`, box2.style.right = "auto");
  }, written4 = -1 / 0;
  return (at, open) => {
    if (times2.frame(at), !open) {
      box2.hidden = !0, written4 = -1 / 0;
      return;
    }
    at - written4 < EVERY || (written4 = at, frameWords(times2.read(), gaps2()).forEach((words, i) => {
      lines[i].textContent = words;
    }), put3());
  };
}

// src/practice/pacer.ts
var round = (n5) => Math.round(n5 * 100) / 100, stepPacer = {
  next(history2) {
    let last = history2.at(-1);
    if (!last) return { mode: "waits" };
    if (last.round.mode === "waits") return { mode: "keepsTime", speed: 0.5 };
    let { speed: speed2 } = last.round;
    return last.score >= 85 ? speed2 >= 1 ? "finished" : { mode: "keepsTime", speed: Math.min(1, round(speed2 + 0.1)) } : last.score >= 60 ? last.round : speed2 <= 0.5 ? { mode: "waits" } : { mode: "keepsTime", speed: Math.max(0.5, round(speed2 - 0.1)) };
  }
};

// src/practice/pretend.ts
var PLAYERS = {
  "Plays well": { off: 0.03, misses: 0, wrong: 0, upStrums: !1 },
  "Plays unevenly": { off: 0.13, misses: 0.08, wrong: 0.05, upStrums: !1 },
  Struggles: { off: 0.22, misses: 0.45, wrong: 0.2, upStrums: !1 },
  /** Plays well, and strums each chord down, then back up halfway to the next. */
  "Strums down and up": { off: 0.03, misses: 0, wrong: 0, upStrums: !0 }
}, STRUM_GAP = { least: 0.015, most: 0.03 }, Pretend = class {
  chords = !0;
  player = "Plays well";
  hear = null;
  due = [];
  plans = [];
  round = "";
  /** Where in the song the last snapshot played was. */
  position = -1 / 0;
  ready = 0;
  /** Strums of a chord so far this round, and the rules the listener checks the one due by. */
  strums = 0;
  counting = "";
  rules = null;
  now;
  sound;
  random;
  /** When it last played to a snapshot: it has played everything due before then. */
  until = null;
  players;
  /** `sound` plays a pitch, `after` seconds from now. `random` is Math.random unless a test gives a seeded one.
   * `players` are those it can be, by name. */
  constructor(now3, sound, random = () => Math.random(), players = PLAYERS) {
    this.now = now3, this.sound = sound, this.random = random, this.players = players;
  }
  heardUntil() {
    return this.until;
  }
  async open(hear) {
    return this.hear = hear, { close: () => {
      this.hear = null;
    } };
  }
  expect(pitches, chords) {
    pitches.join() !== this.due.join() && (this.ready = this.now() + 0.45), this.due = pitches, this.rules = chords?.rules ?? null;
  }
  /** Call after each snapshot has been sent out, never while one is. */
  play(s) {
    if (this.until = this.now(), !this.hear || s.screen !== "playing" || s.paused || !s.song) {
      s.screen !== "playing" && (this.round = this.counting = "");
      return;
    }
    let now3 = this.now(), p = this.players[this.player] ?? PLAYERS["Plays well"], key2 = `${s.song.title} ${s.roundNumber}`, again = s.position < this.position;
    if (this.position = s.position, (`${s.round.mode} ${key2}` !== this.counting || again) && (this.counting = `${s.round.mode} ${key2}`, this.strums = 0), s.round.mode === "waits") {
      this.due.length && now3 >= this.ready && s.position >= (s.song.notes[s.marks.findIndex((m) => !m)]?.start ?? 0) - 0.05 && (this.ready = now3 + (this.pluck(now3, [...this.due], !1) ? 1.5 : 0.45));
      return;
    }
    let beat = 60 / s.song.tempo / s.round.speed;
    if (key2 !== this.round || again) {
      this.round = key2;
      let wobble = /* @__PURE__ */ new Map();
      this.plans = s.song.notes.flatMap((n5) => {
        wobble.has(n5.start) || wobble.set(n5.start, this.random() < p.misses ? null : (this.random() + this.random() - 1) * p.off * 1.6);
        let off = wobble.get(n5.start);
        if (off === null) return [];
        let wrong = this.random() < p.wrong;
        return [{ at: n5.start + off / beat, pitch: n5.pitch + (wrong ? 1 : 0), wrong }];
      }).sort((a, b) => a.at - b.at), p.upStrums && this.plans.push(...this.upStrums(s.song.notes, wobble, beat)), this.plans.sort((a, b) => a.at - b.at);
    }
    for (; this.plans.length && this.plans[0].at <= s.position; ) {
      let { at } = this.plans[0], together = [], wrong = !1, up = !1;
      for (; this.plans.length && this.plans[0].at === at; ) {
        let plan3 = this.plans.shift();
        together.push(plan3.pitch), wrong ||= plan3.wrong, up ||= !!plan3.up;
      }
      this.pluck(now3 - (s.position - at) * beat, up ? together.reverse() : together, wrong, up);
    }
  }
  /** Each chord played, strummed again from the thinnest string, halfway to the next notes (or through its own length, at the end). */
  upStrums(notes, wobble, beat) {
    return [...wobble].flatMap(([start2, off]) => {
      let chord = notes.filter((n5) => n5.start === start2);
      if (off === null || chord.length < 2) return [];
      let next2 = notes.find((n5) => n5.start > start2)?.start ?? start2 + Math.max(...chord.map((n5) => n5.length));
      return chord.map((n5) => ({ at: (start2 + next2) / 2 + off / beat, pitch: n5.pitch, wrong: !1, up: !0 }));
    });
  }
  /** True if the listener would have refused it. */
  pluck(at, pitches, wrong, up = !1) {
    if (pitches.length < 2) {
      for (let pitch of pitches) this.sound(pitch);
      return this.hear({ at, pitches }), !1;
    }
    let style = this.players[this.player], how = !wrong && !up && style?.strum ? style.strum(this.strums++, pitches, this.rules) : null, refused2 = wrong || !!how?.refused, after = 0;
    return (how?.sounds ?? pitches).forEach((pitch, i) => {
      i && (after += STRUM_GAP.least + this.random() * (STRUM_GAP.most - STRUM_GAP.least)), this.sound(pitch, after);
    }), this.hear(refused2 ? { at, pitches: [], refused: !0 } : { at, pitches }), refused2;
  }
};

// src/practice/scorer.ts
var simpleScorer = {
  mark(fact, round2) {
    if (fact.kind === "wrong") return null;
    if (fact.kind === "cannotTell") return { note: fact.note, good: null, why: "notJudged" };
    if (fact.kind === "missed") return { note: fact.note, good: 0, why: "missed" };
    if (fact.kind === "wrongChord") return { note: fact.note, good: 0, why: "wrongChord" };
    let off = Math.abs(fact.lateBy), onTime = fact.leeway?.full ?? 0.08, close = fact.leeway?.close ?? 0.15;
    return round2.mode === "waits" ? { note: fact.note, good: 1, why: "right" } : off <= onTime ? { note: fact.note, good: fact.chord ? 1 : 1 - 0.1 * off / onTime, why: "right" } : { note: fact.note, good: off <= close ? 0.7 : 0.4, why: fact.lateBy < 0 ? "early" : "late" };
  },
  score(facts, _song, round2) {
    let marks = facts.map((f) => simpleScorer.mark(f, round2)).filter((m) => m !== null && m.good !== null);
    if (!marks.length) return 0;
    let earned = marks.reduce((sum2, m) => sum2 + m.good, 0), wrong = facts.filter((f) => f.kind === "wrong").length;
    return Math.round(100 * Math.max(0, earned - wrong * 0.25) / marks.length);
  }
};

// src/practice/show-timing.ts
var showTimingFrom = (saved) => saved !== "off";

// src/shared/sealed-art.ts
var NUMBER = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?%?$/i, COLOUR = /^(none|transparent|#[0-9a-f]{3,8}|var\(--[a-z0-9]+\))$/i, BLEND_ID = /^blend-[a-z0-9]+$/i, ANY = { class: /^[a-z][a-z0-9 -]*$/i, fill: COLOUR, stroke: new RegExp(`${COLOUR.source}|^url\\(#blend-[a-z0-9]+\\)$`, "i"), "fill-opacity": NUMBER, "stroke-width": NUMBER }, numbers = (...names) => Object.fromEntries(names.map((n5) => [n5, NUMBER])), ELEMENTS2 = {
  svg: { ...ANY, ...numbers("width", "height"), viewBox: /^[-\d.e]+( [-\d.e]+){3}$/ },
  rect: { ...ANY, ...numbers("x", "y", "width", "height", "rx") },
  circle: { ...ANY, ...numbers("cx", "cy", "r") },
  path: { ...ANY, d: /^[MLHVCSQTAZ\d\s.,e+-]*$/i },
  // A blend (art-data.ts): a plain gradient from one place to another, in the look's colours by its stops' classes.
  linearGradient: { id: BLEND_ID, gradientUnits: /^userSpaceOnUse$/, ...numbers("x1", "y1", "x2", "y2") },
  stop: { class: ANY.class, offset: NUMBER }
};
function cleanSvg(svg3) {
  let top2 = { name: "", attributes: {}, children: [] }, open = [];
  for (let [, end, name2, rest] of svg3.replace(/<!--[\s\S]*?(-->|$)/g, "").matchAll(/<(\/?)([^\s<>/"']+)((?:"[^"]*"|'[^']*'|[^<>"'])*)>/g)) {
    if (end) {
      open.at(-1)?.name === name2 && open.pop();
      continue;
    }
    let into = open.length ? open.at(-1).node : top2, may = Object.hasOwn(ELEMENTS2, name2) ? ELEMENTS2[name2] : null, node2 = into && may ? { name: name2, attributes: {}, children: [] } : null;
    if (node2 && may) {
      for (let [, key2, value] of rest.matchAll(/([^\s"'=/]+)="([^"]*)"/g)) Object.hasOwn(may, key2) && may[key2].test(value) && (node2.attributes[key2] = value);
      into.children.push(node2);
    }
    rest.endsWith("/") || open.push({ name: name2, node: node2 });
  }
  return top2.children;
}
var FUNCTIONS2 = ["var", "drop-shadow"], cleanCss = (css) => /[@\\"'<]|\/\*/.test(css) || [...css.matchAll(/([^\s:;,{}()]*)\s*\(/g)].some(([, name2]) => !FUNCTIONS2.includes(name2)) ? "" : css, SealedArt = class {
  host;
  backing;
  drawing;
  drawn = "";
  /** Puts the layer and its backing at the end of `place`; whatever is added after them is drawn over both.
   * Its box is the window, unless `box` places it otherwise (Home's art scrolls with the page: its box is
   * absolute in `place`); it is always under everything and never takes the pointer. */
  constructor(place, box2 = "position:fixed;inset:0;") {
    let host = this.host = document.createElement("div"), backing = this.backing = document.createElement("div");
    for (let e of [host, backing])
      e.inert = !0, e.setAttribute("aria-hidden", "true");
    let bottom = `${box2}z-index:-1;pointer-events:none;`;
    host.style.cssText = `${bottom}contain:strict;overflow:hidden`, backing.style.cssText = `${bottom}background:var(--texture,none),var(--back);clip-path:inset(50%)`;
    let outer = host.attachShadow({ mode: "closed" }), inner = document.createElement("div");
    inner.style.cssText = "position:absolute;inset:0;overflow:hidden;contain:strict", outer.append(inner), this.drawing = inner.attachShadow({ mode: "closed" }), place.append(host, backing);
  }
  /** The box art is drawn in: the window, in the units of what it is drawn round (the game's, when the
   * game is zoomed: practice/fit.ts). */
  box() {
    return { width: this.host.clientWidth, height: this.host.clientHeight };
  }
  /** Screen px to one unit of the art's box: 1, unless what it is drawn in is scaled (the zoomed game). */
  // (Its width as laid out, not clientWidth, which is rounded to a whole unit: 586 for 586.55 would put
  // the backing's edge most of a pixel off at the foot of an iPad's screen.)
  scale() {
    let w = parseFloat(getComputedStyle(this.host).width);
    return w > 0 ? this.host.getBoundingClientRect().width / w : 1;
  }
  /** A box measured on the screen (getBoundingClientRect), in the art's box's units and from its corner. */
  local(r) {
    let o = this.host.getBoundingClientRect(), k = this.scale();
    return { x: (r.x - o.x) / k, y: (r.y - o.y) / k, width: r.width / k, height: r.height / k };
  }
  /** Draws `part` around the screen's parts, and the backing over the art behind each of `covered`.
   * Drawn again only when something changed. A part that fails draws nothing; the screen goes on. */
  draw(part2, at, covered) {
    if (!CSS.supports("clip-path", "path('M0 0H1V1Z')")) {
      this.clear();
      return;
    }
    let box2 = this.box(), k = this.scale(), whole2 = covered.map((r) => {
      let out = (v, round2) => {
        let p = v * k, near = Math.round(p);
        return (Math.abs(p - near) < 1e-3 ? near : round2(p)) / k;
      }, x = out(r.x, Math.floor), y = out(r.y, Math.floor);
      return `M${x} ${y}H${out(r.x + r.width, Math.ceil)}V${out(r.y + r.height, Math.ceil)}H${x}Z`;
    }).join(""), key2 = JSON.stringify([box2, at, whole2]);
    if (key2 === this.drawn && this.part === part2) return;
    this.drawn = key2, this.part = part2, this.backing.style.clipPath = whole2 ? `path('${whole2}')` : "inset(50%)";
    let art = { svg: "", css: "" };
    try {
      art = part2(box2, at);
    } catch {
    }
    this.fill(art.svg, art.css);
  }
  part = null;
  filled = "";
  /** No art, and no backing. */
  clear() {
    this.drawn = "", this.part = null, this.backing.style.clipPath = "inset(50%)", this.fill("", "");
  }
  /** Drawn from the known shapes in the part's text alone (cleanSvg), made one by one: the text itself
   * is never parsed as markup here. */
  fill(svg3, css) {
    let text2 = `${css}
${svg3}`;
    if (text2 === this.filled) return;
    this.filled = text2;
    let make3 = ({ name: name2, attributes, children }) => {
      let e = document.createElementNS("http://www.w3.org/2000/svg", name2);
      for (let [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
      return e.append(...children.map(make3)), e;
    }, style = document.createElement("style");
    style.textContent = cleanCss(css), this.drawing.replaceChildren(style, ...cleanSvg(svg3).map(make3));
  }
};

// src/practice/views/timing-bands.ts
function band(line3, perSecond, early, late) {
  return { x: line3 - late * perSecond, width: (early + late) * perSecond };
}
function bands(window2, line3, perSecond) {
  let { early, late } = window2;
  return {
    right: band(line3, perSecond, early.full, late.full),
    early: { x: line3 + early.full * perSecond, width: (early.close - early.full) * perSecond },
    late: { x: line3 - late.close * perSecond, width: (late.close - late.full) * perSecond }
  };
}
function rowBandLabels(r, widths, row2, room = 10, least = 4, close = !1) {
  let seen = (g) => ({ left: Math.max(g.x, row2.left), right: Math.min(g.x + g.width, row2.right) }), shows = (k) => r[k].width > 0 && seen(r[k]).right > seen(r[k]).left, middle = (k) => close ? r.right.x + r.right.width / 2 : (seen(r[k]).left + seen(r[k]).right) / 2, kinds = ["late", "right", "early"].filter((k) => k === "right" || shows(k)), lay = (space) => {
    let half = (i) => widths[kinds[i]] / 2, at2 = kinds.map((k) => k === "right" ? r.right.x + r.right.width / 2 : middle(k)), c = kinds.indexOf("right");
    for (let i = c - 1; i >= 0; i--) at2[i] = Math.min(at2[i], at2[i + 1] - half(i + 1) - space - half(i));
    for (let i = c + 1; i < at2.length; i++) at2[i] = Math.max(at2[i], at2[i - 1] + half(i - 1) + space + half(i));
    let shift = Math.max(0, row2.left - (at2[0] - half(0))) - Math.max(0, at2.at(-1) + half(at2.length - 1) - row2.right);
    for (let i = 0; i < at2.length; i++) at2[i] += shift;
    return at2[0] - half(0) >= row2.left - 1e-9 && at2.at(-1) + half(at2.length - 1) <= row2.right + 1e-9 ? at2 : null;
  }, at = lay(room) ?? lay(least), out = { right: null, early: null, late: null };
  return at ? kinds.forEach((k, i) => {
    out[k] = at[i];
  }) : out.right = Math.min(row2.right - widths.right / 2, Math.max(row2.left + widths.right / 2, r.right.x + r.right.width / 2)), out;
}

// src/practice/views/region-paint.ts
var REGIONS = ["late", "right", "early"];
function gameLook(value) {
  let numbers2 = (count3, text2) => {
    let all = text2.trim().split(/\s+/).map(Number);
    return text2.trim() && all.length === count3 && all.every(Number.isFinite) ? all : null;
  }, dash = numbers2(2, value("--gameRegionDash")), fade = numbers2(2, value("--gameRegionFade")), light2 = numbers2(3, value("--gameRegionLight"));
  return {
    dash: dash ? [dash[0], dash[1]] : "none",
    fade: fade ? { top: fade[0], bottom: fade[1] } : "none",
    light: light2 ? { strength: light2[0], across: light2[1], down: light2[2] } : "none",
    close: value("--gameRegionWords").trim() === "close",
    playGlow: numbers2(1, value("--gamePlayGlow"))?.[0] ?? "look",
    noteRound: numbers2(1, value("--gameNoteRound"))?.[0] ?? 7,
    corners: value("--gameNextNote").trim() === "corners"
  };
}
function sideDashes(width, height, dash) {
  let across = Math.max(0, width), side2 = [];
  if (dash === "none") side2.push(height);
  else for (let at = 0; at < height; ) for (let long of dash) {
    let n5 = Math.min(long, height - at);
    side2.push(n5), at += n5;
  }
  return side2.length % 2 === 0 && side2.push(0), [0, across, ...side2, across, ...[...side2].reverse()].join(" ");
}
function cornerMarks(side2, wanted) {
  let round2 = Math.min(wanted, side2 * 0.2), arm = Math.min(side2 * 0.2, side2 * 0.35 - round2), corner2 = 2 * arm + Math.PI * round2 / 2, gap = side2 - 2 * round2 - 2 * arm;
  return { round: round2, dashes: [arm, gap, corner2, gap, corner2, gap, corner2, gap, corner2 - arm].map((n5) => Math.round(n5 * 100) / 100).join(" ") };
}
var named = (what, kind3) => `region${what}-${kind3}`, fadeId = (kind3) => named("Fade", kind3), lightId = (kind3) => named("Light", kind3);
function regionGradients({ fade, light: light2 }) {
  return REGIONS.flatMap((kind3) => [
    ...fade === "none" ? [] : [{
      tag: "linearGradient",
      id: fadeId(kind3),
      kind: kind3,
      set: { x1: 0, y1: 0, x2: 0, y2: 1 },
      stops: [{ offset: 0, opacity: fade.top ? 0 : 1 }, { offset: fade.top, opacity: 1 }, { offset: 1 - fade.bottom, opacity: 1 }, { offset: 1, opacity: fade.bottom ? 0 : 1 }]
    }],
    ...light2 === "none" ? [] : [{ tag: "radialGradient", id: lightId(kind3), kind: kind3, set: {}, stops: [{ offset: 0, opacity: light2.strength }, { offset: 1, opacity: 0 }] }]
  ]);
}
function lightShape(light2, width, top2, height) {
  let across = Math.max(0, width);
  return { cx: across / 2, cy: top2 + height / 2, rx: across * light2.across / 2, ry: height * light2.down / 2 };
}

// src/practice/views/spacing.ts
function spacing(lengths, width, gap, line3, speed2) {
  let sorted = [...lengths].sort((a, b) => a - b), shortest = sorted[0], typical = sorted[sorted.length >> 1], longest = sorted.at(-1), usual = Math.max(60, width / (width < 520 ? 5.5 : 8.5)), full = Math.max(usual, Math.min(usual * 6, (gap * 1.05 + 8) / shortest)), enough = Math.max(gap * 3 / typical, (width - line3 - gap) / longest), beat = Math.max(full, Math.min(full / speed2, enough));
  return { beat, spread: beat / full };
}
var WORD_ROW = 16;
function lanes(room, strings2, cap = 1 / 0) {
  let row2 = WORD_ROW, gap = Math.max(26, Math.min(cap, (room - row2) / (strings2 + 0.17)));
  return { gap, top: row2 + gap * 0.5, row: row2, extra: Math.max(0, room - row2 - gap * (strings2 + 0.17)) };
}
function shapeFor(w, h) {
  return h >= w ? "upright" : h < 560 ? "sideways" : "wide";
}

// src/practice/views/chord-marks.ts
function wordsShownOn(notes) {
  return notes.map((n5, i) => !notes.some((m, j) => j !== i && m.start === n5.start && (m.string < n5.string || m.string === n5.string && j < i)));
}

// src/practice/views/words.ts
var MARK = {
  right: "Right",
  early: "Early",
  late: "Late",
  missed: "Missed",
  notJudged: "Not scored",
  // Approved by Matt (2026-12-17).
  wrongChord: "Wrong chord"
}, scoreText = (right, of) => `${right} of ${of}`, RIGHT_SO_FAR = "Right so far", lastText = (k) => `Last ${k}:`, speed = (r) => r.mode === "waits" ? "Waits for you" : r.speed === 1 ? "Full speed" : `${Math.round(r.speed * 100)}% speed`, NOTES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"], name = (pitch) => NOTES[pitch % 12];
function heardText(pitches, due3, refusedChord = !1) {
  if (!pitches) return "";
  if (refusedChord) return "Again";
  let heard = pitches.map(Math.round);
  if (!heard.length) return "Not sure which note that was";
  let same = heard.length === 1 && due3.find((d) => d % 12 === heard[0] % 12);
  return `Heard ${heard.map(name).join(" and ")}${same ? heard[0] < same ? ", but lower" : heard[0] > same ? ", but higher" : "" : ""}`;
}
function nextRound(now3, next2) {
  return next2 === "finished" ? "You played it at full speed!" : next2.mode === "waits" ? "Next round: the notes wait for you" : now3.mode === "waits" ? `Next round: in time, at ${speed(next2)}` : next2.speed > now3.speed ? `Faster next round: ${speed(next2)}` : next2.speed < now3.speed ? `Slower next round: ${speed(next2)}` : "Next round: same speed";
}
var STARTING = "Getting the microphone ready\u2026", pausedText = (starting) => starting ? STARTING : "Paused";
function problemText(p, starting = !1) {
  if (starting) return STARTING;
  switch (p) {
    case "notStarted":
      return "Get ready to play, then tap Start.";
    case "microphoneBlocked":
      return "The microphone is blocked. Allow it for this site, then try again.";
    case "microphoneStopped":
      return "The microphone stopped. Another app may be using it. Tap Start to try again.";
    case "microphoneMissing":
      return "This device doesn't seem to have a microphone.";
    case "listenerMissing":
      return "The game didn't finish loading. Check your connection, then tap Start to try again.";
    case "noMicrophone":
      return "This browser can't use the microphone. Try opening this page in Chrome.";
    case "cannotHearChords":
      return "This song has chords, and the game can only hear one note at a time for now.";
    case "microphoneFailed":
      return "The microphone didn't start. Close other apps that use it, then try again.";
  }
}

// src/practice/views/verdicts.ts
function follow(log, marks, shown3) {
  let kept2 = log.filter((v) => marks[v.note]), had = new Set(kept2.map((v) => v.note));
  return marks.forEach((m, i) => {
    m && shown3[i] && !had.has(i) && kept2.push({ note: i, why: m.why });
  }), kept2;
}
function ribbon(log, k) {
  let last = log.slice(-k);
  return [...Array(k - last.length).fill(null), ...last];
}
function scoreOf(marks) {
  return { right: marks.filter((m) => m?.why === "right").length, of: marks.length };
}
var NAMES = { 6: "EADGBE", 4: "GCEA" }, E_STRINGS = { high: "High E", low: "Low E" };
function stringLabel(song, i) {
  let n5 = song.notes[i];
  if (song.notes.some((m, j) => j !== i && m.start === n5.start)) return "Chord";
  let names = NAMES[song.strings] ?? "", name2 = names[song.strings - n5.string] ?? "";
  return `${[...names].filter((c) => c === name2).length > 1 ? n5.string === 1 ? E_STRINGS.high : E_STRINGS.low : name2} string`;
}
var newFlash = () => ({ frame: NaN, atStart: -1, last: -1 });
function flash(f, frame, right) {
  return frame !== f.frame && (f.frame = frame, f.atStart = f.last), f.last = right, f.atStart >= 0 && right > f.atStart;
}

// src/practice/views/game-words.ts
function due(s) {
  let song = s.song, next2 = s.marks.findIndex((m) => !m);
  return next2 < 0 || s.screen !== "playing" ? [] : song.notes.filter((n5, i) => n5.start === song.notes[next2].start && !s.marks[i]);
}
function gameWords(s) {
  let song = s.song, counting = !!s.result && s.screen === "playing" && s.round.mode === "keepsTime" && !s.problem && !s.paused, chip = counting ? `${s.result.score}% \xB7 ${nextRound(s.result.of, s.result.next)}` : `Round ${Math.max(1, s.roundNumber)} \xB7 ${speed(s.round)}`, message = s.problem ? [problemText(s.problem, s.listening === "starting")] : s.paused ? [pausedText(s.listening === "starting")] : s.result && !counting ? [`${s.result.score}%`, nextRound(s.result.of, s.result.next)] : [], best2 = s.best && `Best ${s.best.score}% at ${s.best.speed === 1 ? "full speed" : `${Math.round(s.best.speed * 100)}% speed`}`, facts = [s.tuning ? `${song.instrument} \xB7 ${s.tuning}` : song.instrument, best2].filter((f) => !!f), { right, of } = scoreOf(s.marks), heard = s.screen === "playing" && !s.paused && !s.problem ? heardText(s.heard, due(s).map((n5) => n5.pitch), s.refusedChord) : "", count3 = s.round.mode === "keepsTime" && s.position < s.startsAt && s.screen === "playing" && !s.problem ? String(Math.ceil(s.startsAt - s.position)) : "";
  return { title: song.title, chip, score: scoreText(right, of), facts, heard, count: count3, message };
}

// src/practice/views/menus.ts
function make(tag, css = "", ...children) {
  let e = document.createElement(tag);
  return css && (e.className = css), e.append(...children.filter((c) => c !== null && c !== !1)), e;
}
function button(text2, act, css = "") {
  let b = make("button", css, text2);
  return b.onclick = act, b;
}
function menu(s) {
  return s.screen === "songs" ? make("section", "menu") : null;
}

// src/practice/views/tab.css
var tab_default = `/* Colours, type and glow come from shared/themes.ts, so nothing here belongs to one look. */
.screen{width:100%;margin:auto;text-transform:var(--letters)}
.screen h1{font-size:24px;line-height:1.15;margin:0;overflow-wrap:anywhere}.screen p{margin:.4em 0}
.screen button{font:600 17px var(--font);text-transform:inherit;min-height:48px;padding:0 22px;border-radius:var(--pressRound);border:2px solid var(--faint);background:none;color:var(--ink)}
.screen button.main{background:var(--accent);border-color:var(--accent);color:var(--noteInk);box-shadow:0 0 var(--glow) var(--accent)}
.screen button:focus-visible,.screen input:focus-visible{outline:3px solid var(--good);outline-offset:2px}.screen button:disabled{opacity:.5}
.screen .buttons{display:flex;flex-wrap:wrap;gap:10px}
.screen .menu{max-width:900px;margin:auto;padding-bottom:56px}@media(orientation:landscape){.screen .menu{padding:0 52px 0 0}}.screen .menu h1,.screen .play header{padding-bottom:8px;background:var(--strip) 0 100%/100% 5px no-repeat}/* Fills the screen, so the notes are as big as they can be. */

/* As tall as the screen less the page's padding, in the game's units when it is zoomed (practice/fit.ts: --gh). */
.screen .play{display:grid;grid-template:auto auto auto minmax(0,1fr) auto/minmax(0,1fr);gap:10px;height:calc(var(--gh,100dvh) - 24px)}
/* The round chip, and the facts line (instrument, notes right, best): the facts that don't fit left off (tab-view.ts).
   Always the same height (two lines: see below), so leaving facts off changes no size the view watches. */
.screen .speed{padding:1px 10px;border:2px solid var(--note);border-radius:var(--pressRound)}
.screen .play .facts{display:flex;gap:0 18px;margin:-4px 0 0;overflow:hidden;white-space:nowrap;color:var(--soft);font-size:15px;line-height:1.4;height:1.4em}.screen .facts [hidden]{display:none}
.screen .play header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 20px}.screen .speed{color:var(--note);font-weight:600}
.screen .play .buttons{padding-right:52px}
/* With the board, Settings is one of the buttons and the gear is hidden (practice.html), so no room is kept for it. */
.screen .play:has(.board) .buttons{padding-right:0}
/* On its side the facts sit in the top row, between the chip and the buttons: a line of their own would
   take the strings below the plan's floor. */
@media(orientation:landscape){.screen .play:has(.board){grid-template:auto minmax(0,1fr)/minmax(0,max-content) minmax(0,1fr) auto;gap:8px 16px}.screen .play:has(.board) .facts{margin:0}.screen .play:has(.board)>:not(.board){align-self:center}.screen .play:has(.board) .buttons button{padding:0 14px}.screen .play:has(.board) .board{grid-area:2/1/3/4}.screen .play:has(.board) .buttons{grid-area:1/3}.screen .play:has(.board) .scoreboard{grid-area:1/2}/* The title over a smaller chip, both inside the buttons' height, so the title is never cut short by the chip. */
.screen .play:has(.board) header{flex-direction:column;align-items:flex-start;flex-wrap:nowrap;gap:2px;padding-bottom:4px}.screen .play:has(.board) h1{font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.screen .speed{white-space:nowrap}.screen .play:has(.board) .speed{margin:0;font-size:14px;line-height:1.25;padding:0 8px}}
.screen .board{position:relative;display:grid;align-content:start;overflow:hidden}.screen .board svg{display:block;width:100%;font-family:var(--font)}
.screen .bracket{stroke:var(--tabInk)}.screen .string{stroke:var(--faint)}.screen .bar{stroke:var(--faint);stroke-width:var(--gameBarWidth,2);opacity:var(--gameBarStrength,.55)}.screen .line{stroke:var(--play);stroke-width:var(--gamePlayWidth,5);stroke-linecap:round;filter:url(#playGlow)}.screen .name{fill:var(--tabInk)}
.screen .tab.s1{fill:var(--string1)}.screen .tab.s2{fill:var(--string2)}.screen .tab.s3{fill:var(--string3)}.screen .tab.s4{fill:var(--string4)}.screen .tab.s5{fill:var(--string5)}.screen .tab.s6{fill:var(--string6)}
/* Or each string's line in its tab's colour (game.json stringLines). */
.screen:where([data-game-string-lines=tabColours] *) .string.s1{stroke:var(--string1)}.screen:where([data-game-string-lines=tabColours] *) .string.s2{stroke:var(--string2)}.screen:where([data-game-string-lines=tabColours] *) .string.s3{stroke:var(--string3)}.screen:where([data-game-string-lines=tabColours] *) .string.s4{stroke:var(--string4)}.screen:where([data-game-string-lines=tabColours] *) .string.s5{stroke:var(--string5)}.screen:where([data-game-string-lines=tabColours] *) .string.s6{stroke:var(--string6)}
.screen .note rect{fill:var(--note)}.screen .fret{font-weight:700;fill:var(--noteInk)}
/* A note's body has its own glow (its filter attribute: tab-view.ts), on only while it is right. */
.screen .note.right rect{fill:var(--good)}.screen .note:not(.right) rect{filter:none}.screen .note.early rect,.screen .note.late rect{fill:var(--ink)}
.screen .note.missed rect,.screen .note.notJudged rect{fill:var(--panel);stroke:var(--soft);stroke-dasharray:4 4}.screen .note.missed .fret,.screen .note.notJudged .fret{fill:var(--soft)}
.screen .note.wrongChord rect{fill:var(--sharp)}
/* Show timing: the due note's leeway, Right stronger than Early and Late, each in its own colour and
   with its word. Each band is a unit-wide rectangle placed and stretched by tab-view.ts, so it slides from
   one note's window to the next; its edges keep their width. How strong the fill is, and its two sides' width
   and strength, are the look's (game.json regions); so are its dashes, fade and soft light (region-paint.ts). */
.screen .timing rect,.screen .timing text,.screen .timing ellipse{transform-box:view-box;transform-origin:0 0;transition:transform .15s}.screen .timing rect{stroke-width:var(--gameRegionLine,2);stroke-opacity:var(--gameRegionLineStrength,1);vector-effect:non-scaling-stroke;fill-opacity:var(--gameRegionSides,.18)}.screen .timing text{font-weight:600}
.screen .timing .right{fill:var(--bandRight);stroke:var(--bandRight)}.screen .timing rect.right{fill-opacity:var(--gameRegionRight,.25)}.screen .timing .early{fill:var(--bandEarly);stroke:var(--bandEarly)}.screen .timing .late{fill:var(--bandLate);stroke:var(--bandLate)}
.screen .timing.still rect,.screen .timing.still text,.screen .timing.still ellipse{transition:none}@media(prefers-reduced-motion:reduce){.screen .timing rect,.screen .timing text,.screen .timing ellipse{transition:none}}
/* A look's fade and light: gradients in the region's own colour (tab-view.ts puts them in the drawing's defs). */
.screen .region-colour.right{stop-color:var(--bandRight)}.screen .region-colour.early{stop-color:var(--bandEarly)}.screen .region-colour.late{stop-color:var(--bandLate)}
.screen .timing.faded rect{vector-effect:none}.screen .timing.faded rect.right{fill:url(#regionFade-right);stroke:url(#regionFade-right)}.screen .timing.faded rect.early{fill:url(#regionFade-early);stroke:url(#regionFade-early)}.screen .timing.faded rect.late{fill:url(#regionFade-late);stroke:url(#regionFade-late)}
.screen .timing ellipse.right{fill:url(#regionLight-right);stroke:none}.screen .timing ellipse.early{fill:url(#regionLight-early);stroke:none}.screen .timing ellipse.late{fill:url(#regionLight-late);stroke:none}
.screen .ghost rect{fill:none;stroke:var(--ink);stroke-width:2.5;stroke-dasharray:6 4}.screen .ghost-number rect{fill:var(--back)}.screen .ghost-number text{font-weight:700;fill:var(--ink)}
.screen .help{position:absolute;right:0;bottom:0;display:flex;gap:10px;align-items:center}.screen .help button{background:var(--back)}.screen .help button[hidden]{display:none}.screen .heard{margin:0!important;padding:4px 14px;border-radius:var(--round);background:var(--panel);color:var(--ink);font-size:19px;font-weight:600}.screen .heard:empty{display:none}
.screen .count{position:absolute;display:grid;place-items:center;font-weight:750;pointer-events:none;text-shadow:0 0 calc(var(--glow) * 3) var(--back),0 0 var(--glow) var(--back)}
/* The message keeps clear of the string names' tabs (30 px), the frame's left column. */
.screen .message{position:absolute;inset:0 0 0 34px;margin:auto;width:min(calc(100% - 44px),440px);height:fit-content;padding:14px 22px;border-radius:calc(var(--round) + 4px);background:var(--ink);color:var(--back);text-align:center;font-size:20px;font-weight:600}.screen .message[hidden]{display:none}.screen .message strong{display:block;font-size:52px;line-height:1}

/* Glows are SVG filters (tab-view.ts), which Safari draws on a shape inside an SVG; a CSS drop-shadow there it doesn't. Their colour is the look's. */
.screen .playGlow{flood-color:var(--play)}.screen .goodGlow{flood-color:var(--good)}
/* Room for a look's frame (look data, room: thin): upright, a wider gap between the parts and a little more
   at the left; on its side, nothing, so the strings keep their height. The frame is drawn in it, under the screen.
   The string names' tabs (26 px wide) are the frame's left column, as in Matt's mocks: upright, the parts
   beside it (the title, the facts, the buttons) stand right of that column, and the board keeps its place
   and size. On its side the title keeps its room (a built-in title is never cut short), so there the
   column starts under the top row. */
@media(orientation:portrait){.screen:not([data-room=none]) .play{gap:18px;padding-left:10px}.screen:not([data-room=none]) .play>.scoreboard{margin:-10px 0 -12px}.screen:not([data-room=none]) .play>:not(.board){margin-left:34px}}
/* The frame goes round the header, so the heading's colour strip is not drawn under it. */
.screen:not([data-room=none]) .play header{background:none}
/* As each look's mock draws the game (theme data: buttons, chip, title). Buttons other than the main one
   take the look's fills in order, its edge, writing, glow and corners; Settings, with its gear, goes right. */
.screen .play .buttons button{font-size:16px;padding:0 16px;display:inline-flex;align-items:center;gap:7px}
.screen .play .buttons button:not(.main){border-color:var(--buttonEdge);color:var(--buttonInk);border-radius:var(--buttonRound);box-shadow:0 0 var(--glow) var(--buttonGlow),inset 0 0 var(--glow) color-mix(in srgb,var(--buttonGlow) 40%,transparent)}
.screen .play .buttons button:not(.main):nth-child(1){background:var(--button1)}.screen .play .buttons button:not(.main):nth-child(2){background:var(--button2)}.screen .play .buttons button:not(.main):nth-child(3){background:var(--button3)}
/* Each button's own edge, where the look gives them (game.json buttonEdges). */
.screen .play .buttons button:not(.main):nth-child(1){border-color:var(--gameEdge1,var(--buttonEdge))}.screen .play .buttons button:not(.main):nth-child(2){border-color:var(--gameEdge2,var(--buttonEdge))}.screen .play .buttons button:not(.main):nth-child(3){border-color:var(--gameEdge3,var(--buttonEdge))}
.screen .play .buttons .settings{margin-left:auto}.screen .play .buttons .gear{flex:none}
.screen .play .speed{background:var(--chipFill);color:var(--chipInk);border-color:var(--chipEdge)}
.screen .play h1{color:var(--title);text-shadow:0 0 var(--glow) var(--titleGlow)}
/* Upright, the chip goes under the title, as in the mock, however wide the screen. */
@media(orientation:portrait){.screen .play header{flex-direction:column;align-items:flex-start;gap:6px}}
/* The facts in the plain font, joined by dots (each after the first starts with one: tab-view.ts fitFacts()).
   They wrap between facts, never inside one, onto a second line (as Console's upright mock), which is
   always kept, so wrapping or leaving facts off changes no size the view watches. */
.screen .play .facts{gap:0 .28em;font-family:var(--smallFont);font-size:14px;flex-wrap:wrap;height:2.8em;white-space:normal}
.screen .play .facts span{white-space:nowrap}
/* A fact that starts a row starts it without its dot, and keeps the row (tab-view.ts fitFacts()). */
.screen .play .facts span[data-row]{flex-basis:100%}
/* On its side, in the top row, a single line of facts sits in the middle of its two, level with the buttons. */
@media(orientation:landscape){.screen .play .facts{align-content:center}}
/* The bands' words plain, with no outline: they sit on the background, above the bands. */
.screen .timing text[class]{stroke:none}
/* On a narrow phone, a moment's three buttons (Carry on, Songs, Settings) still keep to one row in every look.
   (Sizes in the game's units, as the zoom gives them: practice/fit.ts data-narrow, data-broad, data-shape.) */
.screen:where([data-narrow] *) .play .buttons{gap:6px}.screen:where([data-narrow] *) .play .buttons button{padding:0 10px;font-size:15px;gap:5px}
/* Each marked note shows its verdict by its own look, never by hue alone (docs/verdict-ribbon-plan.md,
   Matt 2026-12-19): Right solid; Wrong chord bars on its top and bottom edges; Early a bar on its top
   edge; Late on its bottom edge; Missed dashed and empty; Not scored dashed and empty with a filled notch
   hanging from its top edge. The bars are the background's colour, cut across the fill; the cues keep to
   the box's edges, clear of the number, which is dimmed once the note is marked. */
.screen g.note rect.cue,.screen g.note .notch{display:none;fill:var(--back);stroke:none}
.screen g.note.wrongChord rect.cue,.screen g.note.early rect.cue.top,.screen g.note.late rect.cue.bottom{display:inline}
.screen g.note.notJudged .notch{display:inline;fill:var(--soft)}
.screen .note.right .fret,.screen .note.early .fret,.screen .note.late .fret,.screen .note.wrongChord .fret,.screen .note.missed .fret,.screen .note.notJudged .fret{opacity:.55}
/* The header's verdicts: the score, the latest verdict's pill with its string under it, and the ribbon of
   the last few, newest at the right. Upright on a phone: score left, pill right, the ribbon under them. */
.screen .scoreboard{display:grid;grid-template:"tally verdict" auto "ribbon ribbon" auto/minmax(0,1fr) auto;gap:4px 12px;align-items:start}
.screen .tally{grid-area:tally;display:flex;flex-direction:column;gap:2px;min-width:0}.screen .score-line{white-space:nowrap}
.screen .score{font-size:44px;line-height:1;font-weight:750;color:var(--note)}
.screen .so-far,.screen .string-name,.screen .recent{font-family:var(--smallFont);font-size:14px;color:var(--soft);white-space:nowrap}
.screen .verdict{grid-area:verdict;display:flex;flex-direction:column;align-items:center;gap:4px}
.screen .said{display:inline-block;box-sizing:border-box;min-width:6.6em;min-height:1.6em;padding:2px 16px;border-radius:var(--gameVerdictRound,999px);border:2px solid transparent;font-size:22px;line-height:1.3;font-weight:700;text-align:center;white-space:nowrap;color:var(--noteInk);background:var(--panel)}
.screen .said.right{background:var(--good);color:var(--goodInk)}.screen .said.wrongChord{background:var(--sharp)}.screen .said.early{background:var(--bandEarly)}.screen .said.late{background:var(--bandLate)}
.screen .said.missed,.screen .said.notJudged{background:none;border:2px dashed var(--soft);color:var(--soft)}.screen .said.blank{visibility:hidden}
.screen .ribbon{grid-area:ribbon;display:flex;align-items:center;gap:8px}
/* The ribbon's blocks carry the notes' cues, at their size. */
.screen .slots{position:relative;display:inline-flex;gap:6px;padding:4px 12px}
.screen .slots::before,.screen .slots::after{content:'';position:absolute;top:0;bottom:0;width:5px;border:2px solid var(--soft)}.screen .slots::before{left:0;border-right:none}.screen .slots::after{right:0;border-left:none}
.screen .slot{position:relative;display:inline-block;box-sizing:border-box;width:20px;height:20px;border-radius:4px;border:2px solid transparent}.screen .slot[hidden]{display:none}
.screen .slot.empty{border:2px solid var(--faint);opacity:.6}
.screen .slot.right{background:var(--good)}.screen .slot.early,.screen .slot.late{background:var(--ink)}.screen .slot.wrongChord{background:var(--sharp)}
.screen .slot.missed,.screen .slot.notJudged{background:var(--panel);border:2px dashed var(--soft)}
.screen .slot.early::before,.screen .slot.wrongChord::before,.screen .slot.late::after,.screen .slot.wrongChord::after{content:'';position:absolute;left:-2px;right:-2px;height:4px;background:var(--back)}
.screen .slot.early::before,.screen .slot.wrongChord::before{top:1px}.screen .slot.late::after,.screen .slot.wrongChord::after{bottom:1px}
.screen .slot.notJudged::before{content:'';position:absolute;right:1px;top:-2px;border:6px solid transparent;border-top:8px solid var(--soft);border-bottom:none}
.screen .slot.newest{outline:2px solid var(--ink);outline-offset:2px}
/* Heard by a screen reader only. */
.screen .voice{position:absolute;width:1px;height:1px;margin:0!important;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* The score brightens a moment each time it goes up; not with less motion asked for. */
.screen .score{transition:filter .6s ease-out}.screen .score.rose{filter:brightness(1.8);transition:none}
@media(prefers-reduced-motion:reduce){.screen .score.rose{filter:none}}
/* When the words don't fit their row: the pill's on two lines, and upright the score's type smaller (tab-view.ts fitVerdicts()). */
.screen .scoreboard[data-wrap] .said{white-space:normal;min-width:0;width:min-content;line-height:1.05;padding:2px 12px}
@media(orientation:portrait){.screen .scoreboard[data-small="1"] .score{font-size:38px}.screen .scoreboard[data-small="2"] .score{font-size:32px}.screen .scoreboard[data-small="3"] .score{font-size:27px}}
/* No room for even 3 blocks beside the buttons: no ribbon (tab-view.ts fitVerdicts()). */
.screen .scoreboard[data-bare] .ribbon{display:none}
@media(orientation:landscape){.screen .scoreboard[data-bare][data-small]{gap:8px}.screen .scoreboard[data-bare][data-small] .score{font-size:19px}}
/* Upright, the count before a round: in the header, in the pill and ribbon's place, which keep their room (tab-view.ts placeCount()). */
.screen .scoreboard .count{position:static;grid-area:1/2/3/3;justify-self:end;align-self:center;color:var(--note)}
.screen .scoreboard[data-counting] .verdict,.screen .scoreboard[data-counting] .ribbon{visibility:hidden}
/* (Each keyed on the game's place, an ancestor, by :where(), which adds nothing to the rule's weight, as the media queries it replaces didn't.) */
.screen:where([data-shape=upright][data-broad] *) .scoreboard .count{grid-area:1/2/2/4}
/* An iPad upright: score left, ribbon in the middle, pill right, in one row. */
.screen:where([data-shape=upright][data-broad] *) .scoreboard{grid-template:"tally ribbon verdict" auto/minmax(0,1fr) auto minmax(0,1fr)}.screen:where([data-shape=upright][data-broad] *) .verdict{justify-self:end}.screen:where([data-shape=upright][data-broad] *) .ribbon{align-self:end;padding-bottom:2px}
/* On its side, one row: while notes are being played, the score, pill and ribbon in the title and chip's
   place, then the buttons; the title and chip back when paused, between rounds and during the count
   (Matt, 2026-12-19). No labels under the score or pill. Blocks go first, down to 3, then the pill's words
   take two lines (tab-view.ts fitVerdicts()). A phone leaves the facts off; an iPad's header is below. */
@media(orientation:landscape){.screen .scoreboard{display:flex;align-items:center;gap:14px;min-width:0}.screen .so-far,.screen .string-name{display:none}
.screen .score{font-size:24px}.screen .said{font-size:18px;padding:2px 12px}.screen .ribbon .slots{padding:3px 11px}.screen .slot{width:18px;height:18px}
.screen .tally{order:1}.screen .verdict{order:2}.screen .ribbon{order:3}.screen .scoreboard>*{flex:none}
.screen .play:has(.board)[data-playing]{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}.screen .play:has(.board)[data-playing] header{display:none}.screen .play:has(.board)[data-playing] .scoreboard{grid-area:1/1/2/3}.screen .play:has(.board):not([data-playing]) .scoreboard{display:none}
}
.screen:where([data-shape=sideways] *) .play:has(.board) .facts{display:none}
/* No empty band over 16 px between the header and the timing words (Q1, Q3): on a phone on its side the
   top row's score and pill are shorter than its buttons, so the row's gap is small; upright, a look with
   room for its frame keeps 12 px over the board, not 18. */
.screen:where([data-shape=sideways] *) .play:has(.board){row-gap:4px}
@media(orientation:portrait){.screen[data-room=thin] .play>.board{margin-top:-6px}}
/* An iPad on its side (Q3, round 4): a taller header with big buttons. While notes are played the score
   with the facts under it, the pill with the string's name under it, and the buttons, with the ribbon
   (Last 5) under them: the scoreboard's parts laid out in the play's own grid. (Round 4's mock had the
   ribbon between the pill and the buttons, room for 3 blocks there; Last 5 was asked back.) The facts are
   one small line (as before, and round 4's mock); the buttons, score and pill are the mock's: the game's
   own on its side, scaled by the zoom. Paused, the title beside the
   buttons, and the chip under it with the facts after it: the title and chip never cut short (2026-12-19). */
.screen:where([data-shape=wide] *) .play:has(.board),.screen:where([data-shape=wide] *) .play:has(.board)[data-playing]{grid-template:auto auto minmax(0,1fr)/minmax(0,max-content) auto minmax(0,1fr) auto;gap:2px 16px}
.screen:where([data-shape=wide] *) .play:has(.board) header{display:contents}.screen:where([data-shape=wide] *) .play:has(.board) h1{grid-area:1/1/2/4;align-self:center}
.screen:where([data-shape=wide] *) .play:has(.board) .speed{grid-area:2/1/3/2;justify-self:start;align-self:start}
.screen:where([data-shape=wide] *) .play:has(.board) .facts{grid-area:2/2/3/5;height:1.4em;flex-wrap:nowrap;align-self:start;align-content:start;font-size:13px}
/* The longest facts in the widest type, beside the widest verdict: a size smaller, not cut (tab-view.ts fitFacts()). */
.screen:where([data-shape=wide] *) .play:has(.board) .facts[data-small]{font-size:12px;height:calc(1.4 * 13px);line-height:calc(1.4 * 13px)}
.screen:where([data-shape=wide] *) .play:has(.board) .board{grid-area:3/1/4/-1;margin-top:6px}.screen:where([data-shape=wide] *) .play:has(.board) .buttons{grid-area:1/4/2/5;justify-self:end;flex-wrap:nowrap}
.screen:where([data-shape=wide] *) .play:has(.board)[data-playing] .scoreboard{display:contents}.screen:where([data-shape=wide] *) .play:has(.board)[data-playing] .facts{grid-area:2/1/3/2}
.screen:where([data-shape=wide] *) .play:has(.board) .tally{grid-area:1/1/2/2;align-self:end}.screen:where([data-shape=wide] *) .play:has(.board) .score{display:inline-block}
.screen:where([data-shape=wide] *) .play:has(.board) .verdict{grid-area:1/2/3/3;align-self:center;gap:2px}.screen:where([data-shape=wide] *) .play:has(.board) .string-name{display:inline}
.screen:where([data-shape=wide] *) .play:has(.board) .ribbon{grid-area:2/3/3/5;justify-self:end;align-self:center;min-width:0;overflow:hidden}
/* The look's glow as a width, so a change of it is noticed (tab-view.ts glowing()): never seen. */
.screen+.glow-size{position:absolute;visibility:hidden;width:var(--glow);height:0;pointer-events:none}
/* The count's type, measured (tab-view.ts placeCount()): never seen. */
.screen .measure{position:absolute;left:0;top:0;visibility:hidden;font-weight:750;line-height:normal;pointer-events:none}
/* Room for a boxed frame (look data, room: boxed; Console, Q3): a border round the header and another round
   the board, two bars where they meet, a few px apart (the frame: looks/console/game.json). From the
   header's foot: 5 px, its bottom bar, 6 px, the board's top bar, 4 px, then the board. The bars are 10 px,
   4 on a phone on its side (option a, Matt 2026-12-21), where the header's rail runs from the screen's top,
   so its parts stand right of the rail as upright. There the room is tightest (the 38 px floor at 800x340):
   5 px, its bottom bar, 3 px, the board's top bar, and the board at once, its first row the timing words. */
/* (Upright, 4 px more under the board: its foot bar keeps 5 px or more from the buttons, art.spec.) */
@media(orientation:portrait){.screen[data-room=boxed] .play>.board{margin:17px 0 4px}}
.screen[data-room=boxed]:where([data-shape=sideways] *) .play:has(.board){row-gap:16px;padding-left:10px}
.screen[data-room=boxed]:where([data-shape=sideways] *) .play:has(.board)>:not(.board):not(.buttons){margin-left:34px}
.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board){padding-left:10px}
.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board) h1{margin-left:34px}.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board) .speed{margin-left:34px}.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board) .facts{margin-left:34px}.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board) .tally{margin-left:34px}
.screen[data-room=boxed]:where([data-shape=wide] *) .play:has(.board) .board{margin-top:33px}
/* The string names' tabs' edge, where the look gives one (game.json tabEdge). */
.screen .tab{stroke:var(--gameTabEdge,none);stroke-width:1.5}
/* A blend round the buttons (theme.json edges): over the whole button, and inside its edge the button's own fill on the
   look's back. No pictures and no filters: two plain layers of the button itself. */
.screen:where([data-edges-buttons=blend] *) .play .buttons button:not(.main):nth-child(n){border-color:transparent;
  background:linear-gradient(var(--fill,var(--back)) 0 0) padding-box,linear-gradient(var(--back) 0 0) padding-box,var(--edgesButtonsLine) border-box}
.screen:where([data-edges-buttons=blend] *) .play .buttons button:nth-child(1){--fill:var(--button1)}.screen:where([data-edges-buttons=blend] *) .play .buttons button:nth-child(2){--fill:var(--button2)}.screen:where([data-edges-buttons=blend] *) .play .buttons button:nth-child(3){--fill:var(--button3)}
/* A chip with neither fill nor edge is only words, in line with the title. */
.screen:where([data-edges-chip=bare] *) .play:nth-child(n) .speed{padding-left:0;padding-right:0;border-left-width:0;border-right-width:0}
`;

// src/shared/settings-control.css
var settings_control_default = `/* The Settings control (settings-control.ts; rules.md G): gear first, then the word, 7 px apart, one line,
   at least 44 px each way, in the look's kind and colours. */
/* The page's control is sized and drawn in its look's kind here. The game's Settings is one of the game's
   buttons, as the game's mocks draw it (tab.css; mock-match.spec): it shares the gear, drawn first, the
   gap and the gear's colour, and stays the last of the row. */
#gear{display:inline-flex;align-items:center;justify-content:center;gap:7px;box-sizing:border-box;
  min-width:44px;min-height:44px;padding:0 16px;margin:0;font:600 17px/1 var(--font);text-transform:var(--letters);letter-spacing:normal;white-space:nowrap;cursor:pointer}
#gear{color:var(--controlInk);background:none;border:0;border-radius:0;box-shadow:none;position:relative;isolation:isolate}
#gear .gear{flex:none;width:18px;height:18px;color:var(--controlGear)}
.screen .play .buttons button.control .gear{flex:none;width:16px;height:16px;color:var(--controlGear)}
#gear:focus-visible{outline:3px solid var(--good);outline-offset:2px}
/* Console: a filled pill, no edge. */
[data-control-kind=filled] #gear{background:var(--controlFill);border-radius:999px}
/* Headstock: an outlined pill. */
[data-control-kind=outlined] #gear{border:1.5px solid var(--controlEdge);border-radius:999px}
/* Outlined in the look's blend (theme.json edges), as its other buttons are. */
[data-edges-buttons=blend][data-control-kind=outlined] #gear{border:2px solid transparent;background:linear-gradient(var(--back) 0 0) padding-box,var(--edgesButtonsLine) border-box}
/* Terminal: bracket corners, as the add list's buttons have them. */
[data-control-kind=brackets] #gear::before{content:'';position:absolute;inset:0;pointer-events:none;--mark:var(--controlEdge);
  background:linear-gradient(var(--mark) 0 0) 0 0/10px 2px no-repeat,linear-gradient(var(--mark) 0 0) 0 0/2px 10px no-repeat,
    linear-gradient(var(--mark) 0 0) 100% 0/10px 2px no-repeat,linear-gradient(var(--mark) 0 0) 100% 0/2px 10px no-repeat,
    linear-gradient(var(--mark) 0 0) 0 100%/10px 2px no-repeat,linear-gradient(var(--mark) 0 0) 0 100%/2px 10px no-repeat,
    linear-gradient(var(--mark) 0 0) 100% 100%/10px 2px no-repeat,linear-gradient(var(--mark) 0 0) 100% 100%/2px 10px no-repeat}
/* Neon: a cut-corner outline with its glow, drawn behind the control (not cut from it, so the focus
   ring is whole): the edge, and inside it the screen's back. */
[data-control-kind=cut] #gear{filter:drop-shadow(0 0 calc(var(--glow) / 2) var(--buttonGlow))}
[data-control-kind=cut] #gear::before,[data-control-kind=cut] #gear::after{content:'';position:absolute;z-index:-1;pointer-events:none}
[data-control-kind=cut] #gear::before{inset:0;background:var(--controlEdge);
  clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)}
[data-control-kind=cut] #gear::after{inset:1.5px;background:var(--back);
  clip-path:polygon(9.4px 0,100% 0,100% calc(100% - 9.4px),calc(100% - 9.4px) 100%,0 100%,0 9.4px)}
/* The page's control: bottom right upright, top right on its side (X4), but on Home over its place in the footer
   (session/views/footer.css); hidden while a song shows, where
   the game's own is the last of its buttons (G.all.6). */
:root{--safeBottom:max(12px,env(safe-area-inset-bottom,0px))}
#gear{position:fixed;z-index:2;right:max(12px,env(safe-area-inset-right));bottom:var(--safeBottom)}
@media(orientation:landscape){#gear{top:12px;bottom:auto}}
body:has(.screen .play .board) #gear{display:none}
`;

// src/shared/settings-control.ts
function gearIcon() {
  let NS = "http://www.w3.org/2000/svg", make3 = (tag, set2) => {
    let e = document.createElementNS(NS, tag);
    for (let [k, v] of Object.entries(set2)) e.setAttribute(k, String(v));
    return e;
  }, g = make3("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2.4, "aria-hidden": "true", class: "gear" });
  return g.append(
    make3("circle", { cx: 12, cy: 12, r: 3.2 }),
    make3("circle", { cx: 12, cy: 12, r: 7 }),
    make3("path", { "stroke-width": 3.4, d: "M12 1.5V5M12 19v3.5M1.5 12H5M19 12h3.5M4.6 4.6L7 7M17 17l2.4 2.4M4.6 19.4L7 17M17 7l2.4-2.4" })
  ), g;
}
var controlCss = settings_control_default;
function mountControl(control) {
  if (control.querySelector("svg.gear") || control.prepend(gearIcon()), control.classList.add("control"), !document.getElementById("control-style")) {
    let style = document.createElement("style");
    style.id = "control-style", style.textContent = settings_control_default, document.head.append(style);
  }
  let root = document.documentElement.style, keep = () => {
    let r = control.getBoundingClientRect(), width = `${Math.ceil(r.width)}px`, height = `${Math.ceil(r.height)}px`;
    !r.width || root.getPropertyValue("--settingsWidth") === width && root.getPropertyValue("--settingsHeight") === height || (root.setProperty("--settingsWidth", width), root.setProperty("--settingsHeight", height));
  };
  keep(), new ResizeObserver(() => requestAnimationFrame(keep)).observe(control);
}
function seatControl(place) {
  let r = place?.getBoundingClientRect(), root = document.documentElement.style;
  r?.width && (root.setProperty("--seatLeft", `${r.left}px`), root.setProperty("--seatWidth", `${r.width}px`));
}

// src/practice/views/tab-view.ts
var WAITING = 0.5, NAMES2 = { 6: "EADGBE", 4: "GCEA" }, TAB = 30, WORDS = 11, LINE_LEAST = 94, VOICE_EVERY = 1, svg = (tag, set2 = {}) => {
  let e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (let k in set2) e.setAttribute(k, String(set2[k]));
  return e;
}, box = (tag, css = "", ...children) => {
  let e = document.createElement(tag);
  return css && (e.className = css), e.append(...children), e;
}, put = (parent, ...nodes) => parent.replaceChildren(...nodes), add = (parent, ...nodes) => parent.append(...nodes), addFirst = (parent, ...nodes) => parent.prepend(...nodes), TabView = class {
  place;
  actions;
  /** Between songs, the empty menu is drawn once. */
  between = !1;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  song = null;
  last = null;
  parts;
  width = 0;
  height = 0;
  /** Between strings. Everything else is sized from it, so the notes fill whatever screen there is. */
  gap = 38;
  said = "";
  /** What move() last showed in the board over the strings (a heard note, Skip, the count). */
  shown = "";
  /** The speed the spacing is for. */
  speed = 1;
  beat = 60;
  /** Where the timing bands go: as tall as the line, so they show above and below the notes. */
  band = { top: 0, height: 0 };
  /** The notes whose verdict the header shows: each single note, and one note of each chord (chord-marks.ts). */
  verdictNotes = [];
  /** The verdicts so far this round, in the order they arrived (verdicts.ts). */
  log = [];
  /** How many verdicts the ribbon shows: 5, fewer where 5 don't fit (layOut()). */
  k = 5;
  /** The ribbon and pill as drawn, so only changes are redrawn. */
  drawn = "";
  /** The score shown, so a rise is seen. */
  scored = newFlash();
  /** What the screen reader was last told, and when (seconds, the page's clock); one waiting to be told. */
  voiced = { text: "", said: "", at: -1 / 0 };
  /** Lays out again when the screen or the facts line changes size. */
  resized;
  /** The look's art, drawn under the screen in a sealed layer (shared/sealed-art.ts), and what draws it. */
  art;
  dress;
  /** How the look has the regions, the play line and the notes' corners drawn, where that is a shape (the rest:
   * tab.css). Read when laying out, as the glow is. */
  look = gameLook(() => "");
  /** Draws the art again when any part of the screen changes size. */
  framing = new ResizeObserver(() => this.frame());
  /** The state whose buttons the verdicts were last fitted beside: on its side the verdicts' room is
   * what the buttons leave ("Pause" and "Carry on" differ). Refitted in show(), when the game's state
   * changes them, not from an observer: fitting moves the header, which an observer would see in the
   * same frame (a loop the browser reports). */
  fittedFor = "";
  constructor(place, actions, dress4 = { art: () => ({ svg: "", css: "" }), room: "none" }) {
    this.place = place, this.actions = actions, this.dress = dress4;
    let style = box("style");
    this.say(style, tab_default + controlCss), add(place, style), this.art = new SealedArt(place), add(place, box("div", "screen"), this.glowSize), this.glowChanged.observe(this.glowSize), this.screen.dataset.room = dress4.room, this.resized = new ResizeObserver(() => {
      this.song && this.last && (this.layOut(), this.move(this.last), this.fitFacts(), this.clearMessage());
    }), this.resized.observe(this.screen);
  }
  /** The one place the game screen's words are written. */
  say(e, text2) {
    e.textContent !== text2 && (e.textContent = text2);
  }
  get screen() {
    return this.place.querySelector(".screen");
  }
  show(s) {
    this.last = s;
    let between = menu(s);
    if (between) {
      this.between || (put(this.screen, between), this.framing.disconnect(), this.art.clear()), this.between = !0, this.song = null;
      return;
    }
    if (this.between = !1, !s.song) return;
    let pace = s.round.mode === "waits" ? WAITING : Math.min(1, s.round.speed), moved = pace !== this.speed;
    this.speed = pace, s.song !== this.song ? (this.song = s.song, this.build(s.song)) : moved && (this.width = 0, this.layOut()), s.marks.forEach((m, i) => {
      let b = this.parts.blocks[i], look2 = `note ${m ? m.why : ""}`;
      b.getAttribute("class") !== look2 && b.setAttribute("class", look2);
    }), this.log = follow(this.log, s.marks, this.verdictNotes);
    let words = gameWords(s);
    this.move(s, words), this.words(s, words), this.verdicts(s, words), this.clearMessage();
    let buttons = `${s.screen} ${s.paused} ${words.message.length > 0} ${!!s.problem}`;
    buttons !== this.fittedFor && (this.fittedFor = buttons, this.fitVerdicts(), this.parts.count.dataset.key = "", this.placeCount(words.count));
  }
  /** What the message (Paused, the score) would half cover, see-through while it shows: a number or word
   * cut by its edge reads as something else. */
  underMessage = /* @__PURE__ */ new Set();
  clearMessage() {
    let { message, lanes: lanes2, ghost, number } = this.parts, now3 = /* @__PURE__ */ new Set();
    if (!message.hidden) {
      let m = message.getBoundingClientRect(), under = (e) => {
        let r = e.getBoundingClientRect();
        return r.width > 0 && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top;
      };
      for (let e of lanes2.querySelectorAll(".note .fret, .timing text")) under(e) && now3.add(e);
      [...ghost.children].forEach((box2, i) => {
        let trio = [box2, number.children[2 * i], number.children[2 * i + 1]].filter(Boolean);
        if (trio.some(under)) for (let e of trio) now3.add(e);
      });
    }
    for (let e of this.underMessage) now3.has(e) || e.style.removeProperty("opacity");
    for (let e of now3) e.style.opacity = "0";
    this.underMessage = now3;
  }
  build(song) {
    let board = box("div", "board"), lanes2 = svg("svg", { role: "img", "aria-label": "Notes moving along the strings" }), moving = svg("g"), ghost = svg("g", { class: "ghost" }), number = svg("g", { class: "ghost-number" }), timing = svg("g", { class: "timing" }), blocks = song.notes.map((n5, i) => {
      let g = svg("g", { class: "note" }), fret = svg("text", { class: "fret", "text-anchor": "middle" });
      return this.say(fret, String(n5.fret)), add(g, svg("rect", { filter: `url(#goodGlow${i})` }), fret, svg("rect", { class: "cue top" }), svg("rect", { class: "cue bottom" }), svg("path", { class: "notch" })), g;
    });
    add(moving, ...blocks), this.verdictNotes = wordsShownOn(song.notes), this.log = [], this.drawn = "", this.scored = newFlash(), this.covered.clear(), this.edged.clear();
    let title = box("h1"), tempo = box("p", "speed"), facts = box("p", "facts"), heard = box("p", "heard"), skip = button("Skip this note", () => this.actions.skip()), count3 = box("div", "count"), measure = box("span", "measure"), message = box("div", "message"), controls = box("div", "buttons");
    message.setAttribute("role", "status"), heard.setAttribute("role", "status"), add(board, lanes2, box("div", "help", heard, skip), count3, message, measure), this.say(measure, "0");
    let score = box("strong", "score"), soFar = box("span", "so-far"), pill = box("span", "said"), string = box("span", "string-name"), last = box("span", "recent"), slots = Array.from({ length: 5 }, () => box("i", "slot")), voice = box("p", "voice"), ribbon2 = box("div", "ribbon", last, box("span", "slots", ...slots));
    ribbon2.setAttribute("role", "img"), pill.setAttribute("aria-hidden", "true"), string.setAttribute("aria-hidden", "true"), voice.setAttribute("aria-live", "polite");
    let scoreboard = box("div", "scoreboard", box("div", "tally", box("span", "score-line", score), soFar), ribbon2, box("div", "verdict", pill, string), voice);
    this.parts = { lanes: lanes2, moving, ghost, number, timing, blocks, title, scoreboard, score, soFar, pill, string, ribbon: ribbon2, last, slots, voice, speed: tempo, facts, heard, skip, board, count: count3, measure, message, controls }, put(this.screen, box("section", "play", box("header", "", title, tempo), scoreboard, facts, board, controls)), this.said = this.shown = "", this.made.clear(), this.width = this.height = 0, this.layOut(), this.resized.observe(facts);
    let play = this.screen.firstElementChild;
    this.framing.disconnect();
    for (let e of [play, ...play.children]) this.framing.observe(e);
  }
  /** How far the strings' drawing is moved right, in game px, so the frame's column ends on a whole screen pixel (frame()). */
  snap = 0;
  /** The art goes round the screen's parts, and a plain backing goes over it behind each of them. */
  frame() {
    let play = this.screen.querySelector(".play");
    if (!play || !this.song) return;
    let rect2 = (e) => this.art.local(e.getBoundingClientRect()), union2 = (a, b) => {
      if (!b.width && !b.height) return a;
      if (!a.width && !a.height) return b;
      let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
    }, { width, height } = this.art.box(), { title, board, controls, lanes: lanes2 } = this.parts, shape2 = shapeFor(width, height);
    if (this.dress.room !== "none") {
      let k = this.art.scale(), moved = this.snap, edge2 = lanes2.getBoundingClientRect().x - moved * k + (TAB - 4) * k, snap = Math.abs(edge2 - Math.round(edge2)) < 1e-3 ? 0 : (Math.ceil(edge2) - edge2) / k;
      snap !== moved && (this.snap = snap, lanes2.style.transform = snap ? `translateX(${snap}px)` : "");
    }
    let at = {
      shape: shape2,
      // The header and the facts line under it, as one: the frame goes round them all. (An iPad on its
      // side lays the scoreboard's parts out in the play's own grid, the facts under the score: tab.css.)
      // (Not the spoken words: their one-pixel box, clipped away, sits at the scoreboard's corner.)
      header: [title.closest("header") ?? title, title, this.parts.speed, this.parts.scoreboard, ...[...this.parts.scoreboard.children].filter((e) => e !== this.parts.voice), this.parts.facts].map(rect2).reduce(union2),
      board: rect2(board),
      footer: rect2(controls),
      lanes: rect2(lanes2),
      tabs: TAB
    }, open = () => {
      let l = rect2(lanes2), tabs = [...lanes2.querySelectorAll(".tab")].map(rect2), column = TAB - 4, top2 = Math.min(...tabs.map((t) => t.y)), bottom = Math.max(...tabs.map((t) => t.y + t.height)), shown3 = [...board.querySelectorAll(".help > *, .message")].filter((e) => e.checkVisibility()).map(rect2), count3 = this.parts.count;
      if (count3.firstChild && board.contains(count3)) {
        let c = rect2(count3);
        shown3.push({ x: c.x - 1, y: c.y - 1, width: c.width + 2, height: c.height + 2 });
      }
      return [{ x: l.x + column, y: l.y, width: l.width - column, height: l.height }, { x: l.x, y: top2, width: column, height: bottom - top2 }, ...shown3];
    }, covered = [...play.children].flatMap((e) => e === board && this.dress.room !== "none" ? open() : [rect2(e)]);
    this.art.draw(this.dress.art, at, [...covered, ...(this.dress.cover?.() ?? []).map((r) => this.art.local(r))]);
  }
  /** A string's tab, in the look's shape (look data, tab): a small box; or, as in Matt's mocks, tall
   * (as tall as a note) in the frame's left column: a block, a pill round at the right, or a block
   * between brackets in the tab's writing colour. */
  tab(string, gap) {
    let shape2 = this.dress.tab ?? "box", w = TAB - 4, h = gap * 0.8, top2 = this.y(string) - h / 2, cls = `tab s${string}`;
    if (shape2 === "box") return [svg("rect", { class: cls, x: 0, y: top2, width: w, height: h, rx: 4 })];
    if (shape2 === "label") {
      let low = Math.min(h, Math.max(24, gap * 0.46)), y = this.y(string) - low / 2, r = 6;
      return [svg("path", { class: cls, d: `M0 ${y}H${w - r}A${r} ${r} 0 0 1 ${w} ${y + r}V${y + low - r}A${r} ${r} 0 0 1 ${w - r} ${y + low}H0` })];
    }
    if (shape2 === "pill") {
      let r = Math.min(w, h / 2);
      return [svg("path", { class: cls, d: h / 2 <= w ? `M0 ${top2}H${w - r}A${r} ${r} 0 0 1 ${w - r} ${top2 + h}H0Z` : `M0 ${top2}H${w - r}A${r} ${r} 0 0 1 ${w} ${top2 + r}V${top2 + h - r}A${r} ${r} 0 0 1 ${w - r} ${top2 + h}H0Z` })];
    }
    let block = svg("rect", { class: cls, x: 0, y: top2, width: w, height: h, rx: 3 });
    if (shape2 === "block") return [block];
    let arm = 5, s = 2;
    return [block, svg("path", { class: "bracket", d: `M${arm} ${top2 + s / 2}H${s / 2}V${top2 + h - s / 2}H${arm}M${w - arm} ${top2 + s / 2}H${w - s / 2}V${top2 + h - s / 2}H${w - arm}`, fill: "none", "stroke-width": s })];
  }
  /** Where the top string is: under the timing words' row and half a gap of band (spacing.ts lanes()). */
  top = 0;
  y(string) {
    return this.top + this.gap * (string - 1);
  }
  /** A note's height (0.70 of the gap, at most 96 screen px: Q2, Q3), and the box the notes' parts are
   * sized from (a note is 0.8 of it, as when notes were 0.8 of the gap). */
  note = 26;
  get nb() {
    return this.note / 0.8;
  }
  /** The box a note's number is sized by: the note's, but never so small that the number is under 19 px,
   * large type that reads against the note when it is faded (practice.spec: a phone on its side; themes.spec). */
  get fb() {
    return Math.max(this.nb, 19 / 0.52);
  }
  spacing() {
    return spacing(this.song.notes.map((n5) => n5.length), this.width, this.gap, this.line, this.speed);
  }
  get line() {
    return Math.max(LINE_LEAST, this.width * 0.16);
  }
  /** Screen px to a game px (practice/fit.ts), as last laid out. */
  zoom = 1;
  /** Everything that depends on the size of the screen. */
  layOut() {
    let song = this.song, { lanes: lanes2, moving, ghost, blocks, board } = this.parts, width = board.clientWidth, room = board.clientHeight, zoom = this.art.scale();
    if (width === this.width && room === this.height && zoom === this.zoom) return;
    this.width = width, this.height = room, this.zoom = zoom, this.glowing();
    let values = getComputedStyle(this.place);
    this.look = gameLook((name2) => values.getPropertyValue(name2)), { gap: this.gap, top: this.top } = lanes(room, song.strings, 160 / zoom), this.note = Math.min(this.gap * 0.7, 96 / zoom);
    let gap = this.gap, nb = this.nb, { beat, spread } = this.spacing(), big = this.fb * 0.52;
    this.beat = beat;
    let low = this.y(song.strings), height = low + gap * 0.67, top2 = this.y(1), names = NAMES2[song.strings] ?? "", letter = Math.min(22, Math.max(16, gap * 0.8 * 0.31));
    lanes2.setAttribute("viewBox", `0 0 ${width} ${height}`), lanes2.setAttribute("height", String(height));
    let still = Array.from({ length: song.strings }, (_, i) => [
      svg("path", { class: `string s${i + 1}`, d: `M${TAB} ${this.y(i + 1)}H${width}`, "stroke-width": 1.1 + i * 0.4 }),
      // Each string's name on its own tab, coloured by string (string 1 the thinnest).
      ...this.tab(i + 1, gap),
      this.named(svg("text", { class: "name", x: (TAB - 4) / 2, y: this.y(i + 1) + letter * 0.37, "font-size": letter, "text-anchor": "middle" }), names[song.strings - 1 - i] ?? "")
    ]).flat(), clip = svg("clipPath", { id: "lanes" });
    add(clip, svg("rect", { x: TAB, y: 0, width, height }));
    let clipped = svg("g", { "clip-path": "url(#lanes)" });
    add(clipped, moving), moving.querySelectorAll(".bar").forEach((b) => b.remove());
    for (let b = song.pickup; b <= song.length; b += song.beatsPerBar) addFirst(moving, svg("path", { class: "bar", d: `M${b * beat - 4 * spread - 5} ${top2}V${low}` }));
    blocks.forEach((g, i) => {
      let n5 = song.notes[i], x = n5.start * beat, [rect2, fret, top3, bottom, notch] = g.children, y = this.y(n5.string), wide = Math.max(20, n5.length * beat - 8 * spread), set2 = (e, to) => {
        for (let k in to) e.setAttribute(k, String(to[k]));
      };
      set2(rect2, { x, y: y - nb * 0.4, width: wide, height: nb * 0.8, rx: this.look.noteRound }), set2(fret, { x: x + Math.min(wide / 2, nb * 0.42), y: y + big * 0.35, "font-size": big });
      let bar2 = nb * 0.1, inset = nb * 0.05, edge2 = y - nb * 0.4, deep = nb * 0.16, end = x + wide - Math.min(nb * 0.18, wide * 0.25);
      set2(top3, { x, y: edge2 + inset, width: wide, height: bar2 }), set2(bottom, { x, y: y + nb * 0.4 - inset - bar2, width: wide, height: bar2 }), notch.setAttribute("d", `M${end - 2 * deep} ${edge2}L${end} ${edge2}L${end - deep} ${edge2 + deep}Z`);
    }), this.band = { top: top2 - gap * 0.5, height: low - top2 + gap };
    let timed2 = svg("g", { "clip-path": "url(#lanes)" });
    add(timed2, this.parts.timing);
    let glowFilter = (id, kind3, region, glow = this.glow) => {
      let f = svg("filter", { id, filterUnits: "userSpaceOnUse", ...region });
      return add(f, svg("feDropShadow", { class: kind3, dx: 0, dy: 0, stdDeviation: glow / 2 })), f;
    }, defs = svg("defs");
    add(defs, glowFilter("playGlow", "playGlow", { x: -100, y: -100, width: Math.max(width, song.length * beat) + 200, height: height + 200 }, this.playGlow), ...blocks.map((_, i) => glowFilter(`goodGlow${i}`, "goodGlow", {}))), add(defs, ...regionGradients(this.look).map(({ tag, id, kind: kind3, set: set2, stops }) => {
      let g = svg(tag, { id, ...set2 });
      return add(g, ...stops.map((s) => svg("stop", { class: `region-colour ${kind3}`, offset: s.offset, "stop-opacity": s.opacity }))), g;
    })), put(lanes2, defs, clip, ...still, timed2, ghost, clipped, svg("path", { class: "line", d: `M${this.line} ${top2 - gap * 0.5}V${low + gap * 0.5}` }), this.parts.number), this.numberWide.clear(), song.notes.forEach((n5, i) => {
      this.numberWide.has(n5.fret) || this.numberWide.set(n5.fret, blocks[i].children[1].getComputedTextLength());
    }), this.glowRegions(), this.parts.count.dataset.key = "", this.fitVerdicts(), this.frame();
  }
  /** The count before a round, big enough to read from a few feet and clear of the bands, their words and
   * the notes: left of the bands where there is room for it, else over the strings, else under them. */
  placeCount(shown3) {
    let { count: count3, timing, lanes: lanes2, board, scoreboard } = this.parts, upright = innerHeight >= innerWidth, home = upright ? scoreboard : board;
    if (count3.parentElement !== home && (add(home, count3), count3.removeAttribute("style"), count3.dataset.key = ""), shown3 && upright ? scoreboard.dataset.counting = "" : delete scoreboard.dataset.counting, !shown3) return;
    if (upright) {
      let key3 = `upright ${scoreboard.clientHeight} ${shown3.length}`;
      if (count3.dataset.key === key3) return;
      count3.dataset.key = key3;
      let font2 = Math.max(44, Math.min(96, Math.floor(scoreboard.clientHeight / 1.4)));
      Object.assign(count3.style, { fontSize: `${font2}px`, lineHeight: "1" });
      return;
    }
    let xs = [...timing.querySelectorAll("rect")].map((r) => Number(r.getAttribute("data-x"))), left = Math.min(this.line - this.gap * 0.45, ...xs), beside = left - TAB - 8, k = this.art.scale(), top2 = (lanes2.getBoundingClientRect().top - board.getBoundingClientRect().top) / k, room = board.clientHeight, FRAME = 21, foot = top2 + lanes2.getBoundingClientRect().height / k, above = top2 + this.band.top - (WORDS + 1) - 8 - FRAME, below = room - foot - FRAME + 1, key2 = `${beside} ${above} ${below} ${room} ${shown3.length}`;
    if (count3.dataset.key === key2) return;
    count3.dataset.key = key2;
    let READ2 = 44, x, y, w, h;
    beside >= READ2 || beside >= above && beside >= below ? [x, y, w, h] = [TAB + 4, 0, beside, room] : (h = Math.max(above, below), y = above >= below ? 0 : room - below - 2, w = Math.min(2 * h, this.width - TAB), x = Math.max(TAB, this.line - w / 2));
    let put3 = (font2) => {
      this.parts.measure.style.fontSize = `${font2}px`;
      let r = this.parts.measure.getBoundingClientRect(), type = { width: r.width / k, height: r.height / k }, line3 = Math.ceil(type.height - 0.01), wide = Math.ceil(type.width * shown3.length + font2 * 0.1);
      return Object.assign(count3.style, { left: `${x + (w - wide) / 2}px`, width: `${wide}px`, top: `${y + (h - line3) / 2}px`, height: `${line3}px`, fontSize: `${font2}px`, lineHeight: `${line3}px` }), Math.max(line3 / h, wide / w);
    }, font = Math.round(Math.min(w * 0.9, h / 1.15, 160)), over2 = put3(font);
    over2 > 1 && put3(Math.floor(font / over2));
  }
  /** Something with other words and look in an element's place, never painted, until the returned call puts
   * the element back: for measuring the widest it can be. The element as shown keeps its words and brightening. */
  standIn(e, text2, look2) {
    let p = e.cloneNode(!1);
    p.className = look2, this.say(p, text2);
    let swap = (on, off) => {
      off.parentNode.insertBefore(on, off), off.remove();
    };
    return swap(p, e), () => swap(e, p);
  }
  /** The facts that fit on their line, the rest left off: the best first, then the instrument (plan 1b). */
  fitFacts() {
    let line3 = this.parts.facts, spans = [...line3.children], hidden = spans.map(() => !1), show2 = () => {
      let before = null;
      spans.forEach((f, i) => {
        delete f.dataset.row, f.hidden = hidden[i], this.say(f, before && !hidden[i] ? `\xB7 ${this.facts[i] ?? ""}` : this.facts[i] ?? ""), !hidden[i] && (before && f.offsetTop > before.offsetTop && (f.dataset.row = "", this.say(f, this.facts[i] ?? "")), before = f);
      });
    }, back2 = this.standIn(this.parts.pill, MARK.wrongChord, "said wrongChord");
    delete line3.dataset.small, show2();
    let over2 = () => line3.scrollHeight > line3.clientHeight + 0.5 || line3.scrollWidth > line3.clientWidth + 0.5;
    over2() && (line3.dataset.small = "", show2());
    for (let i of [1, 0]) spans[i] && over2() && (hidden[i] = !0, show2());
    back2();
  }
  /** The facts' words, as gameWords() gives them. */
  facts = [];
  /** An element with its words. */
  named(e, text2) {
    return this.say(e, text2), e;
  }
  /** How far bright things glow, in px: the look's --glow, read when laying out and when it changes, never
   * each frame (reading a style in a frame makes the browser work them all out again first). */
  glow = 6;
  /** As wide as the look's glow, never seen (tab.css), so that a change of it is told as a change of size. */
  glowSize = box("div", "glow-size");
  glowChanged = new ResizeObserver(() => this.glowing());
  /** The play line's: the look's own for it, or as everything's. */
  get playGlow() {
    let { playGlow } = this.look;
    return playGlow === "look" ? this.glow : playGlow;
  }
  glowing() {
    let glow = parseFloat(getComputedStyle(this.place).getPropertyValue("--glow")) || 0;
    glow !== this.glow && (this.glow = glow, this.song && (this.parts.lanes.querySelectorAll("feDropShadow").forEach((f) => {
      let glow2 = f.matches(".playGlow") ? this.playGlow : this.glow;
      f.setAttribute("stdDeviation", String(glow2 / 2));
    }), this.glowRegions()));
  }
  /** Each note's glow reaches as far round its body as its blur does (3 standard deviations, where Chrome and
   * WebKit both end it, and a little for rounding), whatever the note's length. */
  glowRegions() {
    let reach2 = Math.ceil(this.glow * 1.5) + 2;
    this.parts.lanes.querySelectorAll("filter:not(#playGlow)").forEach((f, i) => {
      let body = this.parts.blocks[i].children[0], at = (k) => Number(body.getAttribute(k));
      for (let [k, v] of [["x", at("x") - reach2], ["y", at("y") - reach2], ["width", at("width") + 2 * reach2], ["height", at("height") + 2 * reach2]]) f.setAttribute(k, String(v));
    });
  }
  move(s, words = gameWords(s)) {
    let { moving, ghost, number, count: count3, heard, skip } = this.parts, shift = this.line - s.position * this.beat;
    moving.setAttribute("transform", `translate(${shift} 0)`);
    let next2 = s.marks.findIndex((m) => !m), dueNow = due(s), key2 = dueNow.map((n5) => `${n5.string}-${n5.fret}`).join() + this.width + this.gap + " " + this.note;
    if (ghost.dataset.key !== key2) {
      ghost.dataset.key = key2;
      let g = this.nb, middle = this.line + g * 0.42, marks = this.look.corners ? cornerMarks(g * 0.84, this.look.noteRound + 1) : null;
      put(ghost, ...dueNow.map((n5) => svg("rect", { x: this.line, y: this.y(n5.string) - g * 0.42, width: g * 0.84, height: g * 0.84, rx: marks?.round ?? this.look.noteRound + 1, ...marks && { style: `stroke-dasharray:${marks.dashes}` } }))), put(number, ...dueNow.flatMap((n5) => {
        let f = this.fb, wide = f * (0.14 + 0.3 * String(n5.fret).length);
        return [
          svg("rect", { x: middle - wide / 2, y: this.y(n5.string) - f * 0.3, width: wide, height: f * 0.6, rx: 4 }),
          this.named(svg("text", { x: middle, y: this.y(n5.string) + f * 0.18, "font-size": f * 0.52, "text-anchor": "middle" }), String(n5.fret))
        ];
      }));
    }
    this.uncover(dueNow, shift), this.timing(s, next2), this.say(heard, words.heard);
    let noSkip = !s.canSkip || s.paused || !!s.problem;
    skip.hidden !== noSkip && (skip.hidden = noSkip), this.say(this.parts.count, words.count), this.placeCount(words.count);
    let shown3 = JSON.stringify([words.heard, skip.hidden, words.count, count3.dataset.key]);
    shown3 !== this.shown && (this.shown = shown3, this.frame());
  }
  /** The notes whose number is hidden because it lies under the next note's number at the line, or is
   * cut by either edge of the strings. */
  covered = /* @__PURE__ */ new Set();
  /** The notes whose number is unpainted because an edge of the strings cuts it. */
  edged = /* @__PURE__ */ new Set();
  /** How wide each number is drawn, by fret: measured when laid out, as measuring in a frame makes the
   * browser lay the drawing out again. */
  numberWide = /* @__PURE__ */ new Map();
  /** A note's own number is hidden while it lies under the patch showing the next note's number, so
   * the two never show as one ("00"): the patch says the same, or what comes next. */
  uncover(dueNow, shift) {
    let song = this.song, g = this.nb, middle = this.line + g * 0.42, now3 = /* @__PURE__ */ new Set(), edged = /* @__PURE__ */ new Set(), patches = dueNow.map((n5) => ({ string: n5.string, half: this.fb * (0.14 + 0.3 * String(n5.fret).length) / 2 }));
    for (let [i, n5] of song.notes.entries()) {
      let fret = this.parts.blocks[i].children[1], x = Number(fret.getAttribute("x")) + shift, atEdge = Math.abs(x - this.width) < g || Math.abs(x - TAB) < g;
      if (Math.abs(x - middle) > g * 2 && !atEdge) continue;
      let half = (atEdge ? this.numberWide.get(n5.fret) : Number(fret.getAttribute("font-size")) * 0.62 * String(n5.fret).length) / 2, spare = Math.max(6, Number(fret.getAttribute("font-size")) * 0.25);
      if (x - half < this.width && x + half + spare > this.width || x - half < TAB + spare && x + half > TAB) {
        edged.add(i);
        continue;
      }
      patches.some((p) => p.string === n5.string && Math.abs(x - middle) < p.half + half + g * 0.25) && now3.add(i);
    }
    for (let i of this.covered) now3.has(i) || this.parts.blocks[i].children[1].removeAttribute("visibility");
    for (let i of now3) this.parts.blocks[i].children[1].setAttribute("visibility", "hidden");
    this.covered = now3;
    for (let i of this.edged) edged.has(i) || this.parts.blocks[i].children[1].removeAttribute("fill-opacity");
    for (let i of edged) this.parts.blocks[i].children[1].setAttribute("fill-opacity", "0");
    this.edged = edged;
  }
  /** How much of the header's verdicts fits this size, decided for the widest they can be ("999 of
   * 999", "Wrong chord"), never by the song (Matt, 2026-12-19): 5 blocks in the ribbon, else fewer,
   * never under 3. (No "Score:" before the score any more: Q2, the game layout decisions.) */
  fitVerdicts() {
    let { scoreboard, score, pill, slots } = this.parts, play = scoreboard.parentElement, playing = play.hasAttribute("data-playing");
    play.dataset.playing = "";
    let scoreBack = this.standIn(score, scoreText(999, 999), "score"), pillBack = this.standIn(pill, MARK.wrongChord, "said wrongChord"), tally = scoreboard.querySelector(".tally"), ribbon2 = this.parts.ribbon, inside = (e) => e.scrollWidth <= e.clientWidth + 0.5, fits = () => inside(scoreboard) && inside(tally) && inside(ribbon2), tryIt = ([k, wrap, small, bare]) => (bare ? scoreboard.dataset.bare = "" : delete scoreboard.dataset.bare, wrap ? scoreboard.dataset.wrap = "" : delete scoreboard.dataset.wrap, small ? scoreboard.dataset.small = String(small) : delete scoreboard.dataset.small, slots.forEach((e, i) => {
      e.hidden = i < slots.length - k;
    }), fits()), choices = innerHeight >= innerWidth ? [[5, !1, 0], [5, !0, 0], [5, !0, 1], [5, !0, 2], [5, !0, 3], [4, !0, 3], [3, !0, 3]] : [[5, !1, 0], [4, !1, 0], [3, !1, 0], [5, !0, 0], [4, !0, 0], [3, !0, 0], [3, !1, 0, !0], [3, !0, 0, !0], [3, !0, 1, !0]], choice = choices.find(tryIt) ?? choices.at(-1);
    tryIt(choice), this.k = choice[0], playing || delete play.dataset.playing, scoreBack(), pillBack(), this.drawn = "", this.last?.song ? this.verdicts(this.last, gameWords(this.last)) : (this.say(score, ""), this.say(pill, ""));
  }
  /** The header's verdicts: the score (brighter a moment when it goes up), the latest verdict's pill
   * with its string, and the ribbon's last k, newest at the right. The pill changes the moment a verdict
   * comes, to the latest: nothing waits. */
  verdicts(s, w) {
    let { score, soFar, pill, string, ribbon: strip2, last, slots } = this.parts, song = this.song;
    this.say(score, w.score), this.say(soFar, RIGHT_SO_FAR);
    let right = s.marks.filter((m) => m?.why === "right").length;
    score.classList.toggle("rose", flash(this.scored, s.frame, right)), this.voice();
    let play = this.parts.scoreboard.parentElement, playing = s.screen === "playing" && !s.paused && !s.problem && !w.count && !w.message.length;
    playing !== play.hasAttribute("data-playing") && (playing ? play.dataset.playing = "" : delete play.dataset.playing);
    let latest = this.log.at(-1), shown3 = ribbon(this.log, this.k), key2 = `${this.k} ${shown3.map((v) => v ? `${v.note}${v.why}` : "-").join()}`;
    key2 !== this.drawn && (this.drawn = key2, pill.className = `said ${latest?.why ?? "blank"}`, this.say(pill, latest ? MARK[latest.why] : ""), this.say(string, latest ? stringLabel(song, latest.note) : ""), this.say(last, lastText(this.k)), slots.forEach((e, i) => {
      let v = shown3[i - (slots.length - this.k)];
      e.hidden = i < slots.length - this.k, e.className = `slot ${v ? v.why : "empty"}${v && v === latest ? " newest" : ""}`;
    }), strip2.setAttribute("aria-label", `${lastText(this.k)} ${shown3.filter((v) => v).map((v) => MARK[v.why]).join(", ") || "none yet"}`));
  }
  /** The screen reader's line: the latest verdict, changed at most once every VOICE_EVERY seconds (checked
   * each frame). A verdict coming sooner waits, and then only the latest is said: none are queued. */
  voice() {
    let v = this.voiced, latest = this.log.at(-1), now3 = performance.now() / 1e3;
    if (v.text = latest ? `${MARK[latest.why]}, ${stringLabel(this.song, latest.note)}` : "", !v.text) {
      v.said = "", this.say(this.parts.voice, "");
      return;
    }
    v.text !== v.said && now3 - v.at >= VOICE_EVERY && (v.said = v.text, v.at = now3, this.say(this.parts.voice, v.text));
  }
  /** With "Show timing", the due note's leeway as three bands around the line: Right (full marks) across
   * it, Early right of it and Late left of it (0.7), each with its word above it. The note scores best
   * when its front edge reaches the line inside Right. The bands are kept while they show, so from one
   * note to the next they slide (tab.css); they appear and go at once. */
  timing(s, next2) {
    let { timing } = this.parts, song = this.song, w = s.leeway[next2], round2 = s.round, show2 = s.showTiming && round2.mode === "keepsTime" && s.screen === "playing" && !s.problem && next2 >= 0 && w, perSecond = show2 && round2.mode === "keepsTime" ? this.beat / (60 / song.tempo / round2.speed) : 0, key2 = show2 ? `${next2} ${perSecond} ${this.band.top} ${this.band.height}` : "";
    if (timing.dataset.key === key2) return;
    if (timing.dataset.key = key2, !show2) {
      put(timing);
      return;
    }
    let KINDS3 = REGIONS, { dash, light: light2, fade, close } = this.look, fresh = !timing.firstChild;
    timing.classList.toggle("still", fresh), timing.classList.toggle("faded", fade !== "none"), fresh && add(timing, ...KINDS3.map((k) => svg("rect", { class: k, x: 0, width: 1 })), ...light2 === "none" ? [] : KINDS3.map((k) => svg("ellipse", { class: k })), ...KINDS3.map((k) => this.named(svg("text", { class: k, x: 0, "text-anchor": "middle" }), MARK[k])));
    let regions = bands(w, this.line, perSecond), words = /* @__PURE__ */ new Map();
    timing.querySelectorAll("text").forEach((t) => {
      t.setAttribute("font-size", String(WORDS)), t.setAttribute("y", String(this.band.top - 4)), words.set(t.getAttribute("class"), t);
    });
    let wide = (k) => words.get(k).getComputedTextLength() || WORDS * 0.62 * MARK[k].length, at = rowBandLabels(regions, { right: wide("right"), early: wide("early"), late: wide("late") }, { left: TAB, right: this.width }, void 0, void 0, close);
    for (let k of KINDS3) {
      let r = timing.querySelector(`rect.${k}`), { x, width } = regions[k], word3 = words.get(k), place = at[k];
      for (let [a, v] of [["y", this.band.top], ["height", this.band.height], ["data-x", x], ["data-width", width]]) r.setAttribute(a, String(v));
      r.setAttribute("width", String(Math.max(0, width))), r.style.strokeDasharray = sideDashes(width, this.band.height, dash), r.style.transform = `translate(${x}px,0)`;
      let lit = timing.querySelector(`ellipse.${k}`);
      if (lit && light2 !== "none") {
        for (let [a, v] of Object.entries(lightShape(light2, width, this.band.top, this.band.height))) lit.setAttribute(a, String(v));
        lit.style.transform = `translate(${x}px,0)`;
      }
      place === null ? word3.setAttribute("display", "none") : word3.removeAttribute("display"), place !== null && (word3.style.transform = `translate(${place}px,0px)`);
    }
  }
  words(s, w) {
    let { title, speed: tempo, facts, message } = this.parts, state = JSON.stringify([w.title, w.chip, w.facts, w.message, s.screen, s.rest, s.paused, s.problem, s.listening]);
    if (state === this.said) return;
    this.said = state, this.say(title, w.title), this.say(tempo, w.chip), facts.children.length !== w.facts.length && put(facts, ...w.facts.map(() => box("span"))), this.facts = w.facts, this.fitFacts(), message.className = `message ${s.result && !s.problem && !s.paused ? "result" : ""}`, message.hidden = !w.message.length, put(message, ...w.message.map((l, i) => this.named(box(i || w.message.length === 1 ? "p" : "strong"), l)));
    let a = this.actions, first = s.screen === "finished" ? ["Play again", () => a.playAgain(), "main"] : s.problem === "cannotHearChords" ? ["", () => {
    }, ""] : s.problem ? ["Start", () => a.start(), "main"] : s.paused ? ["Carry on", () => a.resume(), "main"] : s.screen === "roundOver" && s.rest === "tap" ? ["Next round", () => a.nextRound(), "main"] : ["Pause", () => a.pause(), ""];
    this.buttons([
      ...first[0] ? [first] : [],
      ["Songs", () => a.leave(), ""],
      // Settings, where the page has them: the gear hides while the game shows (practice.html).
      ...a.openSettings ? [["Settings", () => a.openSettings(), "settings"]] : []
    ]);
    let start2 = this.made.get("Start");
    start2 && (start2.disabled = s.listening === "starting"), this.frame();
  }
  /** The buttons made, by their words: each is kept while it shows, so one that stays where it is keeps
   * the keyboard's focus (closing the settings gives it back to Settings). */
  made = /* @__PURE__ */ new Map();
  buttons(wanted) {
    let { controls } = this.parts, nodes = wanted.map(([words, act, css]) => {
      let b = this.made.get(words) ?? button(words, act, css);
      return css === "settings" && !b.querySelector("svg") && addFirst(b, gearIcon()), this.made.set(words, b), b.onclick = act, b.className = css === "settings" ? "settings control" : css, b;
    });
    for (let old of [...controls.children]) nodes.includes(old) || old.remove();
    nodes.forEach((n5, i) => {
      controls.children[i] !== n5 && controls.insertBefore(n5, controls.children[i] ?? null);
    });
  }
};

// src/practice/views/words-view.ts
var WordsView = class {
  screen = make("div", "screen");
  actions;
  key = "";
  constructor(place, actions) {
    this.actions = actions, place.append(make("style", "", tab_default), this.screen);
  }
  show(s) {
    let lines = this.lines(s), key2 = JSON.stringify([s.screen, lines, s.canSkip, s.rest, s.paused, s.problem, s.listening]);
    if (key2 === this.key) return;
    this.key = key2;
    let between = menu(s);
    if (between) return this.screen.replaceChildren(between);
    let start2 = button("Start", () => this.actions.start(), "main");
    start2.disabled = s.listening === "starting", this.screen.replaceChildren(make("section", "play", make("h1", "", s.song.title), ...lines.map((l) => make("p", "", l)), make(
      "div",
      "buttons",
      s.screen === "finished" ? button("Play again", () => this.actions.playAgain(), "main") : s.problem === "cannotHearChords" ? null : s.problem ? start2 : s.paused ? button("Carry on", () => this.actions.resume(), "main") : s.screen === "roundOver" && s.rest === "tap" ? button("Next round", () => this.actions.nextRound(), "main") : button("Pause", () => this.actions.pause()),
      s.canSkip && !s.paused && !s.problem && button("Skip this note", () => this.actions.skip()),
      button("Songs", () => this.actions.leave())
    )));
  }
  lines(s) {
    if (!s.song) return [];
    let next2 = s.marks.findIndex((m) => !m), start2 = s.song.notes[next2]?.start, due3 = s.song.notes.filter((n5, i) => n5.start === start2 && !s.marks[i]), last = s.marks.filter((m) => m).at(-1);
    return [
      `Round ${Math.max(1, s.roundNumber)}, ${speed(s.round)}`,
      s.problem ? problemText(s.problem, s.listening === "starting") : s.paused ? pausedText(s.listening === "starting") : s.result ? `${s.result.score}%. ${nextRound(s.result.of, s.result.next)}` : due3.length ? `Play ${due3.map((n5) => `string ${n5.string}, ${n5.fret ? `fret ${n5.fret}` : "open"}`).join(" with ")}` : "",
      s.result || s.paused ? "" : heardText(s.heard, due3.map((n5) => n5.pitch), s.refusedChord),
      last && !s.result ? `Last note: ${MARK[last.why]}` : ""
    ].filter(Boolean);
  }
};

// src/practice/views/index.ts
var VIEWS = {
  "Scrolling tab": (place, actions, dress4) => new TabView(place, actions, dress4),
  "Words only": (place, actions) => new WordsView(place, actions)
};

// src/practice/page-cover.ts
var pageCover = () => {
  let r = document.getElementById("gear")?.getBoundingClientRect();
  return r && r.width > 0 ? [{ x: r.x, y: r.y, width: r.width, height: r.height }] : [];
};

// src/practice/fit.ts
function zoomFor(w, h) {
  return h >= w ? Math.max(1, Math.min(w / 390, h / 844)) : Math.max(1, Math.min(w / 844, h / 390));
}
var CSS3 = `[data-fit]{position:fixed;left:0;top:0;margin:0;box-sizing:border-box;transform-origin:0 0;
padding:12px max(16px,calc(env(safe-area-inset-right) / var(--z))) 12px max(16px,calc(env(safe-area-inset-left) / var(--z)));
background:var(--texture,none),var(--back)}
html:has([data-fit]:not([hidden])),html:has([data-fit]:not([hidden]))>body{overflow:hidden}`;
function applyFit(place) {
  if (!document.getElementById("fit-style")) {
    let style = document.createElement("style");
    style.id = "fit-style", style.textContent = CSS3, document.head.append(style);
  }
  place.dataset.fit = "";
  let fit = () => {
    let w = document.documentElement.clientWidth, h = innerHeight, z = zoomFor(w, h), s = place.style;
    s.setProperty("--z", String(z)), s.setProperty("--gh", `${h / z}px`), s.width = `${w / z}px`, s.height = `${h / z}px`, s.transform = `scale(${z})`, place.dataset.shape = shapeFor(w / z, h / z), place.toggleAttribute("data-narrow", w / z <= 420), place.toggleAttribute("data-broad", w / z >= 700), !place.hidden && (scrollX || scrollY) && scrollTo(0, 0);
  };
  return fit(), addEventListener("resize", fit), addEventListener("orientationchange", fit), fit;
}

// src/practice/page.ts
var $ = (id) => document.getElementById(id), now = () => performance.now() / 1e3, audio = null;
function pluck(pitch, after = 0) {
  if (!$("sound").checked) return;
  audio ??= new AudioContext(), audio.resume();
  let out = audio.createGain(), t = audio.currentTime + after, hz5 = 440 * 2 ** ((pitch - 69) / 12);
  out.gain.setValueAtTime(0.16, t), out.gain.exponentialRampToValueAtTime(1e-3, t + 1.3), out.connect(audio.destination);
  for (let [k, level] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.15]]) {
    let o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz5 * k, g.gain.value = level, o.connect(g).connect(out), o.start(t), o.stop(t + 1.3);
  }
}
function startGame(place, { library: library2, openMicrophone: openMicrophone2, awake: awake2, debug: debug2, gaps: gaps2, news, record, players = {} }) {
  applyFit(place);
  let pretenders = { ...PLAYERS, ...players }, player = new Pretend(now, pluck, void 0, pretenders), YOU = "You, with the microphone", loading = null, you = new MicrophoneEars(() => loading ??= fetch("listener_wasm.wasm").then(async (a) => {
    if (!a.ok) throw new Error(`The listener didn't load: ${a.status}`);
    return Listener.load(await a.arrayBuffer());
  }).catch((e) => {
    throw loading = null, Object.assign(new Error(String(e)), { name: "ListenerError" });
  }), now, openMicrophone2, { chords: !0 }), playing = you, ears = {
    get chords() {
      return playing.chords;
    },
    open: (hear, interrupted) => playing.open(hear, interrupted),
    expect: (pitches, chords) => playing.expect(pitches, chords),
    lowest: (pitch) => you.lowest(pitch),
    heardUntil: () => playing.heardUntil?.() ?? null
  }, delay = new Delay({ read: () => localStorage.getItem("delay"), write: (t) => localStorage.setItem("delay", t) }), scorer = {
    mark: (fact, round2) => simpleScorer.mark(fact, round2),
    score(facts, song, round2) {
      $("timing").dataset.facts = JSON.stringify(facts);
      let late = facts.flatMap((f) => f.kind === "played" ? [Math.abs(f.lateBy * 1e3)] : []).sort((a, b) => a - b);
      return round2.mode === "keepsTime" && ($("timing").textContent = `Last round: ${late.length} of ${song.notes.length} notes heard${late.length ? `, half of them within ${Math.round(late[late.length >> 1])} ms` : ""}. Allowing for a delay of ${Math.round(delay.seconds * 1e3)} ms.`), simpleScorer.score(facts, song, round2);
    }
  }, times2 = new FrameTimes(), latest, stage = null, controller = new Controller({
    ears,
    scorer,
    pacer: stepPacer,
    now,
    library: library2,
    // Only the player with the microphone is recorded: pretend players' rounds aren't practice.
    record: { round: (r) => {
      playing === you && record?.round(r);
    } },
    // Pretend players have no delay to learn.
    delay: { get seconds() {
      return playing === you ? delay.seconds : 0;
    }, learn: (late) => playing === you ? delay.learn(late) : 0 },
    stayAwake: (heard) => awake2.update(heard, performance.now())
  }, guard((s) => {
    (s.song !== latest?.song || latest.screen === "finished" && s.screen !== "finished") && (times2.songBegan(), gaps2?.songBegan()), latest = s, stage?.show(s), news(s);
  })), openSettings = () => $("gear").click(), actions = new Proxy(controller, { get: (c, k) => k === "openSettings" ? openSettings : typeof c[k] == "function" ? c[k].bind(c) : c[k] });
  stage = new Stage(place, actions, { report, fallback: Object.values(VIEWS)[0] });
  let SPEEDS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5], menu2 = $("speed");
  menu2.append(new Option("Automatic", ""), new Option("Waits for you", "waits"), ...SPEEDS.map((s) => new Option(`${Math.round(s * 100)}%`, String(s)))), menu2.onchange = () => controller.setSpeed(menu2.value ? menu2.value === "waits" ? { mode: "waits" } : { mode: "keepsTime", speed: Number(menu2.value) } : null);
  let RESTS = [["Keep going", "0"], ["Short break", "4"], ["Long break", "10"], ["Wait for me", "tap"]], rest = $("rest");
  rest.append(...RESTS.map(([words, value]) => new Option(words, value))), rest.value = (() => {
    try {
      return localStorage.getItem("rest") ?? "4";
    } catch {
      return "4";
    }
  })(), rest.value || (rest.value = "4");
  let useRest = () => controller.setRest(rest.value === "tap" ? "tap" : Number(rest.value));
  rest.onchange = () => {
    useRest();
    try {
      localStorage.setItem("rest", rest.value);
    } catch {
    }
  }, useRest();
  let showTiming = $("showTiming");
  showTiming.checked = showTimingFrom((() => {
    try {
      return localStorage.getItem("showTiming");
    } catch {
      return null;
    }
  })()), showTiming.onchange = () => {
    controller.setShowTiming(showTiming.checked);
    try {
      localStorage.setItem("showTiming", showTiming.checked ? "on" : "off");
    } catch {
    }
  }, controller.setShowTiming(showTiming.checked);
  let saved = (name2) => {
    try {
      return localStorage.getItem(name2);
    } catch {
      return null;
    }
  }, level = $("chordStrictness");
  level.value = readStrictness(saved("chordStrictness"));
  let useLevel = () => controller.setStrictness(readStrictness(level.value));
  level.onchange = () => {
    useLevel();
    try {
      localStorage.setItem("chordStrictness", level.value);
    } catch {
    }
  }, useLevel();
  let pausedHere = !1;
  $("gear").addEventListener("click", () => {
    pausedHere = !!latest.song && !latest.paused && !latest.problem, pausedHere && controller.pause();
  }), $("settings").addEventListener("close", () => {
    pausedHere && controller.resume(), pausedHere = !1;
  }), $("testing").hidden = !debug2;
  let fill = (id, names, choose2) => {
    let menu3 = $(id);
    menu3.replaceChildren(...names.map((n5) => new Option(n5))), menu3.onchange = () => choose2(menu3.value);
  }, chosen = Object.values(VIEWS)[0], dress4 = { ...dressFor(PLAIN), cover: pageCover }, draw = () => stage.use(chosen ? (place2, actions2) => chosen(place2, actions2, dress4) : brokenView);
  fill("view", [...Object.keys(VIEWS), ...debug2 ? [BROKEN] : []], (name2) => {
    chosen = name2 === BROKEN ? null : VIEWS[name2], draw();
  }), fill("player", [YOU, ...Object.keys(pretenders)], (name2) => {
    let before = playing;
    name2 === YOU ? playing = you : (playing = player, player.player = name2), playing !== before && (controller.leave(), controller.pageHidden(), controller.pageShown());
  }), stage.show(latest), draw();
  let timed2 = debug2 && new URLSearchParams(location.search).get("debug") === "" ? frameReadout(place, times2, () => gaps2?.read() ?? null) : null;
  document.addEventListener("visibilitychange", () => {
    document.hidden && times2.pageHidden();
  });
  let frame = (at) => {
    requestAnimationFrame(frame), timed2?.(at, !!latest.song), controller.tick(), player.play(latest);
  };
  return frame(performance.now()), { controller, dress(look2) {
    dress4 = { ...dressFor(look2), cover: pageCover }, draw();
  } };
}

// src/session/views/home-art.ts
var NONE = { page: null, foot: null }, dress = NONE, drawn = /* @__PURE__ */ new Set();
function dressHome(d) {
  dress = d ?? NONE;
  for (let a of drawn) a.draw();
}
var PAGE = "position:absolute;inset:-12px calc(-1 * max(16px, env(safe-area-inset-right))) -12px calc(-1 * max(16px, env(safe-area-inset-left)));", FOOT = "position:absolute;top:0;bottom:0;left:calc(-1 * max(16px, env(safe-area-inset-left)));right:calc(-1 * max(16px, env(safe-area-inset-right)));", COVERED = ".home-top h1, .head-icon, .home-top button, .warning, .carry-on, .add, .cap-tap, .cap-preview, .songs li, .readout, .rewards, [data-slot=settings], #gear", zero = { x: 0, y: 0, width: 0, height: 0 }, toJSON = (r) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
function within(r, origin, clip) {
  let top2 = r.top, bottom = r.bottom;
  return clip && (top2 = Math.max(top2, clip.top), bottom = Math.min(bottom, clip.bottom)), r.width <= 0 || bottom - top2 <= 0 ? zero : { x: r.left - origin.left, y: top2 - origin.top, width: r.width, height: bottom - top2 };
}
function lastPlace(foot, slot, origin) {
  let r = slot?.getBoundingClientRect(), f = foot.getBoundingClientRect(), last = foot.querySelector(".rewards")?.getBoundingClientRect();
  return r && r.top >= f.top ? within(r, origin, null) : last ? { x: last.right - origin.left, y: last.top - origin.top, width: 0, height: last.height } : zero;
}
var HomeArt = class {
  page;
  host;
  foot = null;
  footPlace = null;
  watching;
  column = null;
  queued = 0;
  place;
  screen;
  laidOut;
  /** `place` holds the screen (`screen`), and the page's layer after it. `laidOut` is called whenever Home may
   * have been laid out anew. */
  constructor(place, screen, laidOut) {
    this.place = place, this.screen = screen, this.laidOut = laidOut, place.style.position = "relative", this.page = new SealedArt(place, PAGE), this.host = place.lastElementChild.previousElementSibling, this.watching = new ResizeObserver(() => this.soon()), this.watching.observe(screen), addEventListener("resize", () => this.soon()), drawn.add(this);
  }
  soon() {
    this.queued || (this.queued = requestAnimationFrame(() => {
      this.queued = 0, this.draw();
    }));
  }
  /** After Home is drawn (or anything on it moves): the page's art and the foot's. Elsewhere, none. */
  draw() {
    let home = this.screen.classList.contains("home") && !this.screen.hidden;
    home && (hugName(this.screen), this.laidOut());
    let column = home ? this.screen.querySelector(".start") : null;
    column !== this.column && (this.column?.removeEventListener("scroll", this.onScroll), column?.addEventListener("scroll", this.onScroll, { passive: !0 }), this.column = column), !home || !dress.page ? (this.page.clear(), delete this.place.dataset.homeArt) : this.drawPage(dress.page);
    let shown3 = home ? this.screen.querySelector(".home-foot") : null;
    shown3 !== this.footPlace && (this.foot = shown3 ? new SealedArt(shown3, FOOT) : null, this.footPlace = shown3), shown3 && this.foot && dress.foot ? this.drawFoot(shown3, this.foot, dress.foot) : (this.foot?.clear(), shown3 && delete shown3.dataset.homeArt);
  }
  onScroll = () => this.soon();
  drawPage(part2) {
    let origin = this.host.getBoundingClientRect(), s = this.screen, column = this.column && getComputedStyle(this.column).overflowY !== "visible" ? this.column.getBoundingClientRect() : null, rect2 = (sel, clip = null) => {
      let e = s.querySelector(sel);
      return e ? within(e.getBoundingClientRect(), origin, clip) : zero;
    }, at = {
      shape: innerHeight >= innerWidth ? "upright" : innerHeight < 600 ? "sideways" : "wide",
      heading: rect2(".home-top"),
      carryOn: rect2(".carry-on", column),
      link: rect2(".add", column),
      songs: rect2(".songs"),
      foot: rect2(".home-foot")
    }, covered = [...s.querySelectorAll(COVERED), ...document.querySelectorAll("#gear")].map((e) => within(e.getBoundingClientRect(), origin, null)).filter((r) => r.width > 0), box2 = this.page.box();
    this.place.dataset.homeArt = JSON.stringify({ box: box2, at }), this.page.draw(part2, at, covered);
  }
  drawFoot(foot, art, part2) {
    let origin = foot.lastElementChild.previousElementSibling.getBoundingClientRect(), slot = foot.querySelector("[data-slot=settings]"), gear = document.getElementById("gear"), at = { shape: innerHeight >= innerWidth ? "upright" : innerHeight < 600 ? "sideways" : "wide", settings: lastPlace(foot, slot, origin) }, covered = [...foot.querySelectorAll(".readout, .rewards"), slot, gear].filter((e) => !!e).map((e) => within(e.getBoundingClientRect(), origin, null)).filter((r) => r.width > 0), box2 = art.box();
    foot.dataset.homeArt = JSON.stringify({ box: box2, at: { ...at, settings: toJSON(at.settings) } }), art.draw(part2, at, covered);
  }
};
function hugName(screen) {
  let h1 = screen.querySelector(".home-top h1");
  if (!h1 || (h1.style.width = "", document.documentElement.dataset.homeName !== "brackets")) return;
  let range = document.createRange();
  range.selectNodeContents(h1);
  let lines = [...range.getClientRects()];
  if (!lines.length) return;
  let s = getComputedStyle(h1), left = h1.getBoundingClientRect().left;
  h1.style.width = `${Math.ceil(Math.max(...lines.map((r) => r.right)) - left + parseFloat(s.paddingRight) + parseFloat(s.borderRightWidth))}px`;
}

// src/session/views/choose-art.ts
var dress2 = null, shown = /* @__PURE__ */ new Set();
function dressChoose(d) {
  dress2 = d ?? null;
  for (let again of shown) again();
}
var PAGE2 = "position:absolute;inset:-12px calc(-1 * max(16px, env(safe-area-inset-right))) -12px calc(-1 * max(16px, env(safe-area-inset-left)));", COVERED2 = ".step-top h1, .step-back, .step-count, .deck .card", RING = 5, NOWHERE = { x: 0, y: 0, width: 0, height: 0 }, ChooseArt = class {
  art;
  place;
  screen;
  constructor(place, screen, again) {
    this.place = place, this.screen = screen, this.art = new SealedArt(place, PAGE2), shown.add(again);
    let queued = 0;
    addEventListener("resize", () => {
      queued || (queued = requestAnimationFrame(() => {
        queued = 0, again();
      }));
    });
  }
  /** After the cards are laid out. On any other screen, none. */
  draw() {
    let s = this.screen, deck = s.classList.contains("choose") && !s.hidden ? s.querySelector(".deck") : null, heading = s.querySelector(".step-top");
    if (!dress2 || !deck || !heading) {
      this.art.clear(), delete this.place.dataset.chooseArt;
      return;
    }
    let local2 = (e) => this.art.local(e.getBoundingClientRect()), [card1 = NOWHERE, card2 = NOWHERE] = [...deck.querySelectorAll(".card")].map(local2), whole2 = local2(s), foot = parseFloat(getComputedStyle(s).paddingBottom) || 0, at = {
      shape: innerHeight >= innerWidth ? "upright" : innerHeight < 600 ? "sideways" : "wide",
      heading: local2(heading),
      deck: local2(deck),
      card1,
      card2,
      foot: foot ? { x: whole2.x, y: whole2.y + whole2.height - foot, width: whole2.width, height: foot } : NOWHERE
    }, grown = (e) => {
      let r = local2(e), by = e.matches(".card") ? RING : 0;
      return { x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by };
    }, covered = [...s.querySelectorAll(COVERED2), ...document.querySelectorAll("#gear")].map(grown).filter((r) => r.width > 0);
    this.place.dataset.chooseArt = JSON.stringify({ box: this.art.box(), at }), this.art.draw(dress2, at, covered);
  }
};

// src/shared/settings-art.ts
var PARTS = { heading: "h2", menus: ".menus", switches: ".switches", end: ".end" }, SettingsArt = class {
  art;
  frame = null;
  queued = 0;
  form;
  constructor(form) {
    this.form = form, this.art = new SealedArt(form, "position:absolute;inset:0;");
    let size2 = new ResizeObserver(() => this.soon());
    size2.observe(form);
    for (let part2 of form.children) part2.inert || (size2.observe(part2), new MutationObserver(() => this.soon()).observe(part2, { subtree: !0, childList: !0, characterData: !0, attributes: !0, attributeFilter: ["hidden", "open", "class"] }));
    addEventListener("resize", () => this.soon());
  }
  /** The look's rail, or none. */
  dress(frame) {
    this.frame = frame ?? null, this.soon();
  }
  soon() {
    this.queued || (this.queued = requestAnimationFrame(() => {
      this.queued = 0, this.draw();
    }));
  }
  draw() {
    let form = this.form;
    if (!this.frame || !form.checkVisibility()) {
      this.art.clear(), delete form.dataset.settingsArt;
      return;
    }
    let o = form.getBoundingClientRect(), within3 = (r) => ({ x: r.left - o.left, y: r.top - o.top, width: r.width, height: r.height }), at = { shape: innerHeight >= innerWidth ? "upright" : innerHeight < 500 ? "sideways" : "wide" };
    for (let [name2, sel] of Object.entries(PARTS)) at[name2] = within3(form.querySelector(sel).getBoundingClientRect());
    let covered = [];
    for (let c of form.querySelectorAll("button, a, input, select, label")) covered.push(within3(c.getBoundingClientRect()));
    let walk = document.createTreeWalker(form, NodeFilter.SHOW_TEXT);
    for (let n5 = walk.nextNode(); n5; n5 = walk.nextNode()) {
      if (!n5.textContent?.trim()) continue;
      let range = document.createRange();
      range.selectNodeContents(n5);
      for (let r of range.getClientRects()) covered.push(within3(r));
    }
    let frame = this.frame, box2 = this.art.box();
    form.dataset.settingsArt = JSON.stringify({ box: box2, at }), this.art.draw((b, a) => drawFrame(frame, b, a), at, covered.filter((r) => r.width > 0));
  }
};

// src/practice/songs.ts
var BUILT_IN = [
  "v=1&title=Jingle%20Bells%20chorus&for=guitar&tempo=110&beats=4&notes=2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=Jingle%20Bells&for=guitar&tempo=110&beats=4&notes=4-0:1,2-0:1,3-2:1,3-0:1/4-0:3,4-0:0.5,4-0:0.5/4-0:1,2-0:1,3-2:1,3-0:1/4-2:4/4-2:1,2-1:1,2-0:1,3-2:1/4-4:4/2-3:1,2-3:1,2-1:1,3-2:1/2-0:4/4-0:1,2-0:1,3-2:1,3-0:1/4-0:4/4-0:1,2-0:1,3-2:1,3-0:1/4-2:3,4-2:1/4-2:1,2-1:1,2-0:1,3-2:1/2-3:1,2-3:1,2-3:1,2-3:1/1-0:1,2-3:1,2-1:1,3-2:1/3-0:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=A%20minor%20pentatonic&for=guitar&tempo=80&beats=4&notes=6-5:1,6-8:1,5-5:1,5-7:1/4-5:1,4-7:1,3-5:1,3-7:1/2-5:1,2-8:1,1-5:1,1-8:1",
  "v=1&title=Jingle%20Bells%20chords&for=guitar&tempo=90&beats=4&notes=6-3+5-2+4-0+3-0+2-0:1,2-0:1,2-0:2/6-3+5-2+4-0+3-0+2-0:1,2-0:1,2-0:2/6-3+5-2+4-0+3-0+2-0:1,2-3:1,3-0:1.5,3-2:0.5/6-3+5-2+4-0+3-0+2-0:4/5-3+4-2+3-0+2-1:1,2-1:1,2-1:1.5,2-1:0.5/6-3+5-2+4-0+3-0+2-0+1-3:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/5-0+4-2+3-0+2-2+1-0:1,3-2:1,3-2:1,2-0:1/4-0+3-2+2-1+1-2:2,2-3:2/6-3+5-2+4-0+3-0+2-0:1,2-0:1,2-0:2/6-3+5-2+4-0+3-0+2-0:1,2-0:1,2-0:2/6-3+5-2+4-0+3-0+2-0:1,2-3:1,3-0:1.5,3-2:0.5/6-3+5-2+4-0+3-0+2-0:4/5-3+4-2+3-0+2-1:1,2-1:1,2-1:1.5,2-1:0.5/6-3+5-2+4-0+3-0+2-0+1-3:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/4-0+3-2+2-1+1-2:1,2-3:1,2-1:1,3-2:1/6-3+5-2+4-0+3-0+2-0+1-3:4",
  "v=1&title=We%20Wish%20You%20a%20Merry%20Christmas%20chords&for=guitar&tempo=80&beats=3&pickup=1&notes=4-0:1/6-3+5-2+4-0+3-0+2-0+1-3:1,3-0:0.5,3-2:0.5,3-0:0.5,4-4:0.5/5-3+4-2+3-0+2-1+1-0:1,4-2:1,4-2:1/5-0+4-2+3-0+2-2+1-0:1,3-2:0.5,2-0:0.5,3-2:0.5,3-0:0.5/4-0+3-2+2-3+1-2:1,4-0:1,4-0:1/6-0+5-2+4-2+3-0+2-0:1,2-0:0.5,2-1:0.5,2-0:0.5,3-2:0.5/6-0+5-2+4-2+3-0:1,4-2:1,4-0:0.5,4-0:0.5/5-3+4-2+3-0+2-1+1-0:1,4-0+3-2+2-3+1-2:1,4-4:1/6-3+5-2+4-0+3-0+2-0+1-3:2,4-0:1/6-3+5-2+4-0+3-0+2-0+1-3:1,3-0:1,3-0:1/4-0+3-2+2-3+1-2:2,4-4:1/5-0+4-2+3-0+2-2+1-0:1,4-4:1,4-2:1/4-0+3-2+2-1+1-2:2,3-2:1/6-3+5-2+4-0+3-0+2-0:1,3-2:0.5,3-2:0.5,3-0:0.5,3-0:0.5/4-0+3-2+2-1+1-2:1,4-0:1,4-0:0.5,4-0:0.5/5-3+4-2+3-0+2-1+1-0:1,4-0+3-2+2-3+1-2:1,4-4:1/6-3+5-2+4-0+3-0+2-0+1-3:3",
  "v=1&title=Silent%20Night%20chords&for=guitar&tempo=72&beats=3&notes=6-3+5-2+4-0+3-0+2-3:1.5,4-2:0.5,4-0:1/6-3+5-2+4-0+3-0+2-0:3/6-3+5-2+4-0+3-0+2-3:1.5,4-2:0.5,4-0:1/6-3+5-2+4-0+3-0+2-0:3/4-0+3-2+2-1+1-2:2,3-2:1/4-0+3-2+2-1+1-2:3/6-3+5-2+4-0+3-0+2-0+1-3:2,3-0:1/6-3+5-2+4-0+3-0+2-3:3/5-3+4-2+3-0+2-1+1-0:2,4-2:1/5-3+4-2+3-0:1.5,4-4:0.5,4-2:1/6-3+5-2+4-0+3-0+2-3:1.5,4-2:0.5,4-0:1/6-3+5-2+4-0+3-0+2-0:3/5-3+4-2+3-0+2-1+1-0:2,4-2:1/5-3+4-2+3-0:1.5,4-4:0.5,4-2:1/6-3+5-2+4-0+3-0+2-3:1.5,4-2:0.5,4-0:1/6-3+5-2+4-0+3-0+2-0:3/4-0+3-2+2-1+1-2:2,3-2:1/4-0+3-2+2-1+1-2:1.5,3-2:0.5,4-4:1/6-3+5-2+4-0+3-0+2-0+1-3:3/6-3+5-2+4-0+3-0+2-0:3/6-3+5-2+4-0+3-0+2-0+1-3:1.5,4-0:0.5,5-2:1/4-0+3-2+2-1+1-2:1.5,5-3:0.5,5-0:1/6-3+5-2+4-0+3-0+2-0+1-3:3/6-3+5-2+4-0+3-0+2-0+1-3:3",
  // The same as the link sent for the ukulele, so a copy saved from it is the same song.
  "v=1&title=Jingle%20Bells%20ukulele&for=ukulele&tempo=90&beats=4&notes=2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=First%20ukulele%20notes&for=ukulele&tempo=70&beats=4&notes=3-0:1,3-2:1,2-0:1,2-1:1/2-3:2,1-0:2",
  "v=1&title=Jingle%20Bells%20chords&for=ukulele&tempo=80&beats=4&notes=4-0+3-0+2-0+1-3:1,2-0:1,2-0:2/4-0+3-0+2-0+1-3:1,2-0:1,2-0:2/4-0+3-0+2-0+1-3:1,4-0:1,3-0:1.5,3-2:0.5/4-0+3-0+2-0+1-3:4/4-2+3-0+2-1+1-0:1,2-1:1,2-1:1.5,2-1:0.5/4-0+3-0+2-0+1-3:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/4-0+3-2+2-3+1-2:1,3-2:1,3-2:1,2-0:1/4-0+3-2+2-1+1-2:2,4-0:2/4-0+3-0+2-0+1-3:1,2-0:1,2-0:2/4-0+3-0+2-0+1-3:1,2-0:1,2-0:2/4-0+3-0+2-0+1-3:1,4-0:1,3-0:1.5,3-2:0.5/4-0+3-0+2-0+1-3:4/4-2+3-0+2-1+1-0:1,2-1:1,2-1:1.5,2-1:0.5/4-0+3-0+2-0+1-3:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/4-0+3-2+2-1+1-2:1,4-0:1,2-1:1,3-2:1/4-0+3-0+2-0+1-3:4",
  "v=1&title=We%20Wish%20You%20a%20Merry%20Christmas%20chords&for=ukulele&tempo=70&beats=3&pickup=1&notes=4-0:1/4-0+3-0+2-0+1-3:1,3-0:0.5,3-2:0.5,3-0:0.5,1-2:0.5/4-2+3-0+2-1+1-0:1,1-0:1,1-0:1/4-0+3-2+2-3+1-2:1,3-2:0.5,2-0:0.5,3-2:0.5,3-0:0.5/4-0+3-2+2-1+1-2:1,4-0:1,4-0:1/4-2+3-0+2-0+1-0:1,2-0:0.5,2-1:0.5,2-0:0.5,3-2:0.5/4-2+3-0+2-0+1-3:1,4-2:1,4-0:0.5,4-0:0.5/4-2+3-0+2-1+1-0:1,4-0+3-2+2-3+1-2:1,1-2:1/4-0+3-0+2-0+1-3:2,4-0:1/4-0+3-0+2-0+1-3:1,1-3:1,1-3:1/4-0+3-2+2-3+1-2:2,1-2:1/4-2+3-0+2-1+1-3:1,1-2:1,4-2:1/4-0+3-2+2-1+1-2:2,3-2:1/4-0+3-0+2-0+1-3:1,3-2:0.5,3-2:0.5,3-0:0.5,3-0:0.5/4-0+3-2+2-1+1-2:1,4-0:1,4-0:0.5,4-0:0.5/4-2+3-0+2-1+1-0:1,4-0+3-2+2-3+1-2:1,1-2:1/4-0+3-0+2-0+1-3:3",
  "v=1&title=Silent%20Night%20chords&for=ukulele&tempo=70&beats=3&notes=4-0+3-0+2-0:1.5,1-0:0.5,4-0:1/4-0+3-0+2-0+1-3:3/4-0+3-0+2-0:1.5,1-0:0.5,4-0:1/4-0+3-0+2-0+1-3:3/4-0+3-2+2-1+1-2:2,3-2:1/4-0+3-2+2-1+1-2:3/4-0+3-0+2-0+1-3:2,1-3:1/4-0+3-0+2-0:3/4-2+3-0+2-1+1-0:2,1-0:1/4-2+3-0+2-1+1-3:1.5,1-2:0.5,4-2:1/4-0+3-0+2-0:1.5,1-0:0.5,4-0:1/4-0+3-0+2-0+1-3:3/4-2+3-0+2-1+1-0:2,1-0:1/4-2+3-0+2-1+1-3:1.5,1-2:0.5,4-2:1/4-0+3-0+2-0:1.5,1-0:0.5,4-0:1/4-0+3-0+2-0+1-3:3/4-0+3-2+2-1+1-2:2,3-2:1/4-0+3-2+2-1+1-2:1.5,3-2:0.5,1-2:1/4-0+3-0+2-0+1-3:3/4-0+3-0+2-0+1-3:3/4-0+3-0+2-0+1-3:1.5,4-0:0.5,2-0:1/4-0+3-2+2-1+1-2:1.5,2-1:0.5,3-2:1/4-0+3-0+2-0+1-3:3/4-0+3-0+2-0+1-3:3"
], WITH_CHORDS = [
  "v=1&title=Chords%20and%20bass&for=guitar&tempo=70&beats=4&notes=6-0+5-2+4-2:2,5-0+4-2+3-2:2/6-0:4+1-0:1,1-3:1,2-0:1,1-0:1"
];

// src/shared/one-microphone.ts
var OneMicrophone = class {
  openDevice;
  /** In the order they opened; the last one hears. */
  holders = [];
  device = null;
  /** The device once it has opened. */
  current = null;
  stopped = !1;
  hidden = !1;
  /** Changes whenever the device is let go, so a let-go device's news is ignored. */
  generation = 0;
  constructor(openDevice = openMicrophone) {
    this.openDevice = openDevice;
  }
  /** Has the same shape as `openMicrophone`, to be passed where it was. */
  open = async (onSound, onInterrupted) => {
    let holder = { sound: onSound, interrupted: onInterrupted };
    this.current && this.stopped && this.letGo(), this.holders.push(holder);
    let device;
    try {
      device = await this.wake();
    } catch (e) {
      throw this.drop(holder), e;
    }
    holder.interrupted(this.stopped);
    let now3 = () => this.current ?? device;
    return {
      get rate() {
        return now3().rate;
      },
      get settings() {
        return now3().settings;
      },
      get label() {
        return now3().label;
      },
      close: () => this.drop(holder)
    };
  };
  pageHidden() {
    this.hidden = !0, this.holders.length || this.letGo();
  }
  pageShown() {
    this.hidden = !1;
  }
  wake() {
    if (this.device) return this.device;
    let generation = this.generation, mine = () => generation === this.generation;
    this.stopped = !1;
    let device = this.device = this.openDevice(
      (sound) => {
        mine() && this.holders.at(-1)?.sound(sound);
      },
      (now3) => {
        if (mine()) {
          this.stopped = now3;
          for (let h of [...this.holders]) h.interrupted(now3);
        }
      }
    );
    return device.then((d) => {
      mine() && (this.current = d);
    }, () => {
      mine() && (this.device = null);
    }), device;
  }
  drop(holder) {
    let at = this.holders.indexOf(holder);
    at < 0 || (this.holders.splice(at, 1), this.hidden && !this.holders.length && this.letGo());
  }
  letGo() {
    let { device, current } = this;
    this.generation++, this.device = this.current = null, current ? current.close() : device?.then((d) => d.close(), () => {
    });
  }
};

// src/shared/added-looks.ts
function el(tag, cls = "", ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children.filter((c) => c !== null && c !== !1)), e;
}
function addedLooks(looks, actions) {
  let warning = actions.notSaved && el("p", "warning", "That change couldn't be saved on this device.");
  if (!looks.length) return warning ? el("div", "added", warning) : null;
  let box2 = el("details", "added", el("summary", "", `Added looks (${looks.length})`), el("ul", "", ...looks.map((l) => row(l, actions))), warning);
  return (actions.asking !== null || actions.notSaved) && (box2.open = !0), box2;
}
function row(l, { asking: asking2, ask, remove }) {
  if (asking2 !== l.id) {
    let offer = el("button", "", "Remove");
    return offer.type = "button", offer.setAttribute("aria-label", `Remove ${l.name}`), offer.dataset.keep = `offer ${l.id}`, offer.onclick = () => ask(l.id), el("li", "", el("span", "", l.name), offer, l.reasons.length > 0 && el("span", "why", ["Can't be used.", ...l.reasons.slice(0, 3)].join(" ")));
  }
  let yes = el("button", "remove", "Remove"), no = el("button", "", "Cancel");
  yes.type = no.type = "button", yes.setAttribute("aria-label", `Remove ${l.name}`), no.dataset.keep = `cancel ${l.id}`, yes.onclick = () => remove(l.id), no.onclick = () => ask(null);
  let question = el("div", "confirm", el("span", "", `Remove ${l.name}?`), yes, no);
  return question.addEventListener("keydown", (e) => {
    e.key === "Escape" && (e.preventDefault(), e.stopPropagation(), ask(null));
  }), el("li", "", question);
}

// src/shared/first-paint.ts
function keepBack(write, { back: back2 }, root = document.documentElement) {
  root.style.removeProperty("--firstBack");
  try {
    write("lookBack", back2);
  } catch {
  }
}

// src/shared/look-check/addlist.ts
function checkAddlistShapes(shapes, say2, keys) {
  let range = (v, path2, lo, hi) => {
    let ok = typeof v == "number" && Number.isFinite(v) && v >= lo && v <= hi;
    return ok || say2("shapes", `${path2} ${show(v)} is not ${lo} to ${hi}`), ok;
  }, oneOf = (v, path2, kinds) => {
    let ok = kinds.includes(v);
    return ok || say2("shapes", `${path2} ${show(v)} is not ${kinds.length > 2 ? kinds.slice(0, -1).join(", ") + " or " + kinds.at(-1) : kinds.join(" or ")}`), ok;
  }, padding = (v, path2, sides, hi) => {
    if (typeof v == "number") return range(v, path2, 0, hi);
    if (!Array.isArray(v) || !sides.includes(v.length)) {
      say2("shapes", `${path2} ${show(v)} is not a number or ${sides.join(" or ")} numbers`);
      return;
    }
    v.forEach((n5, i) => range(n5, `${path2}[${i}]`, 0, hi));
  };
  function rows(r) {
    let p = "shapes.rows";
    if (!isObj(r)) {
      say2("shapes", `${p} is not a set of named values`);
      return;
    }
    if (!keys(r, p, ["row", "cap", "panel", "tint", "warning"])) return;
    let { row: row2, cap, panel } = r, cut = !1, edged = !1, bracketed = !1;
    if (keys(row2, `${p}.row`, ["corner", "gap", "padding", "fill", "edge", "brackets"]) && (isObj(row2.corner) ? (cut = !0, keys(row2.corner, `${p}.row.corner`, ["cut"]) && range(row2.corner.cut, `${p}.row.corner.cut`, 4, 24)) : row2.corner !== "square" && say2("shapes", `${p}.row.corner ${show(row2.corner)} is not square or { cut }`), range(row2.gap, `${p}.row.gap`, 0, 12), padding(row2.padding, `${p}.row.padding`, [2], 12), oneOf(row2.fill, `${p}.row.fill`, ["tint", "none"]), row2.edge !== "none" && keys(row2.edge, `${p}.row.edge`, ["mix", "width"]) && (edged = !0, range(row2.edge.mix, `${p}.row.edge.mix`, 10, 100), range(row2.edge.width, `${p}.row.edge.width`, 1, 3)), row2.brackets !== "none" && keys(row2.brackets, `${p}.row.brackets`, ["size", "thick"]) && (bracketed = !0, range(row2.brackets.size, `${p}.row.brackets.size`, 4, 24), range(row2.brackets.thick, `${p}.row.brackets.thick`, 1, 4)), cut && !edged && say2("shapes", `${p}.row: a cut row is drawn by its edge, and has none`), cut && bracketed && say2("shapes", `${p}.row: brackets go on a square row, not a cut one`)), keys(cap, `${p}.cap`, ["side", "width", "fill", "corner", "padding", "number"], ["minWidth"])) {
      if (oneOf(cap.side, `${p}.cap.side`, ["first", "last"]), cap.width !== "auto" && !(typeof cap.width == "number" && cap.width >= 44 && cap.width <= 160) && say2("shapes", `${p}.cap.width ${show(cap.width)} is not auto or 44 to 160`), oneOf(cap.fill, `${p}.cap.fill`, ["state", "none"]), oneOf(cap.corner, `${p}.cap.corner`, ["round", "pressRound", 0]), padding(cap.padding, `${p}.cap.padding`, [2, 4], 24), own(cap, "minWidth") && range(cap.minWidth, `${p}.cap.minWidth`, 44, 160) && (Array.isArray(cap.padding) || typeof cap.padding == "number")) {
        let pad2 = cap.padding, across = typeof pad2 == "number" ? 2 * pad2 : pad2.length === 4 ? Number(pad2[1]) + Number(pad2[3]) : 2 * Number(pad2[1]);
        Number(cap.minWidth) > across || say2("shapes", `${p}.cap.minWidth ${show(cap.minWidth)} is no more than its padding across`);
      }
      if (keys(cap.number, `${p}.cap.number`, ["size", "brackets"])) {
        range(cap.number.size, `${p}.cap.number.size`, 16, 32);
        let nb = cap.number.brackets;
        nb !== "none" && keys(nb, `${p}.cap.number.brackets`, ["size", "thick", "pad"]) && (range(nb.size, `${p}.cap.number.brackets.size`, 2, 12), range(nb.thick, `${p}.cap.number.brackets.thick`, 1, 4), range(nb.pad, `${p}.cap.number.brackets.pad`, 0, 16));
      }
    }
    keys(panel, `${p}.panel`, ["fill", "corner", "padding"]) && (oneOf(panel.fill, `${p}.panel.fill`, ["tint", "none"]), oneOf(panel.corner, `${p}.panel.corner`, ["round", 0]), padding(panel.padding, `${p}.panel.padding`, [2], 24), isObj(row2) && row2.fill !== "tint" && panel.fill !== "tint" && say2("shapes", `${p}: neither the row nor the panel shows the tint`)), range(r.tint, `${p}.tint`, 5, 49), oneOf(r.warning, `${p}.warning`, ["none", "triangles", "sign"]);
  }
  let BUTTON_KINDS = { page: [], filled: ["height", "padding", "cancel"], brackets: ["size", "thick", "out", "gap", "inset", "padding"], cut: ["size", "edge", "tint"] };
  function buttons(b) {
    let p = "shapes.buttons";
    if (!isObj(b)) {
      say2("shapes", `${p} is not a set of named values`);
      return;
    }
    if (!oneOf(b.kind, `${p}.kind`, Object.keys(BUTTON_KINDS)) || !keys(b, p, ["kind", ...BUTTON_KINDS[b.kind]])) return;
    let sizes = { height: [44, 96], padding: [8, 48], size: [4, 24], thick: [1, 4], out: [0, 12], gap: [8, 32], inset: [0, 16], edge: [1, 4], tint: [5, 49] };
    for (let k of BUTTON_KINDS[b.kind]) k === "cancel" ? oneOf(b.cancel, `${p}.cancel`, ["filled", "edged"]) : own(b, k) && range(b[k], `${p}.${k}`, ...sizes[k]);
  }
  own(shapes, "letters") && !["none", "uppercase"].includes(shapes.letters) && say2("font", `shapes.letters ${show(shapes.letters)} is not none or uppercase`), own(shapes, "rows") && rows(shapes.rows), own(shapes, "buttons") && buttons(shapes.buttons);
}
function checkAddlistWords(value, c, has2, say2) {
  let rowsLook = isObj(value.shapes) && isObj(value.shapes.rows) ? value.shapes.rows : null;
  if (rowsLook && isObj(rowsLook.row) && isObj(rowsLook.cap) && isObj(rowsLook.panel) && typeof rowsLook.tint == "number" && has2(...STATES, "stateInk", "panel", "back", "ink", "soft"))
    for (let s of STATES) {
      let tint = over(c[s], c.panel, rowsLook.tint / 100), inside = rowsLook.row.fill === "tint" ? tint : c.back, panel = rowsLook.panel.fill === "tint" ? tint : inside, [ink2, on, what] = rowsLook.cap.fill === "state" ? [c.stateInk, c[s], `stateInk over ${s}`] : [c[s], inside, `${s} over its row`], k = contrast(ink2, on);
      k < READ && say2("words", `the add list's number and state, ${what}: ${k.toFixed(2)}, under ${READ}`);
      for (let w of ["ink", "soft"]) {
        let t = contrast(c[w], panel);
        t < READ && say2("words", `the add list's ${w} on ${s}'s panel: ${t.toFixed(2)}, under ${READ}`);
      }
    }
  let buttonsLook = isObj(value.shapes) && isObj(value.shapes.buttons) ? value.shapes.buttons : null;
  if (buttonsLook && has2("addYes", "addNo", "noteInk", "ink", "back")) {
    let sits = buttonsLook.kind === "cut" && typeof buttonsLook.tint == "number" ? [["Add", c.addYes, over(c.addYes, c.back, Number(buttonsLook.tint) / 100)], ["Cancel", c.addNo, over(c.addNo, c.back, Number(buttonsLook.tint) / 100)]] : [["Add", c.noteInk, c.addYes], buttonsLook.kind === "filled" && buttonsLook.cancel === "filled" ? ["Cancel", c.noteInk, c.addNo] : ["Cancel", c.ink, c.back]];
    for (let [which, ink2, on] of sits) {
      let k = contrast(ink2, on);
      k < READ && say2("words", `the add list's ${which} button: ${k.toFixed(2)}, under ${READ}`);
    }
  }
}

// src/shared/look-check/drawn.ts
var mixed = (top2, pct, under) => ({ name: `${pct}% ${top2.name} in ${under.name}`, hex: over(top2.hex, under.hex, pct / 100) });
function pageBehind(theme, c) {
  if (!("back" in c)) return [];
  let all = [{ name: "back", hex: c.back }];
  for (let layer of isObj(theme) && Array.isArray(theme.texture) ? [...theme.texture].reverse() : [])
    if (isObj(layer)) {
      if (isObj(layer.glow)) {
        let { from, to } = layer.glow, a = c[String(from)], b = c[String(to)];
        a && b && (all = [...all, ...Array.from({ length: 9 }, (_, i) => ({ name: i === 0 ? `texture ${from}` : i === 8 ? `texture ${to}` : `texture ${from} to ${to}`, hex: over(b, a, i / 8) }))]);
      }
      if (isObj(layer.grid)) {
        let { colour: colour3, alpha } = layer.grid, line3 = c[String(colour3)];
        line3 && typeof alpha == "number" && (all = [...all, ...all.map((s) => ({ name: `texture ${String(colour3)} on ${s.name}`, hex: over(line3, s.hex, alpha) }))]);
      }
    }
  return all;
}
function drawnIn(look2, c, none2) {
  let found = [], page = pageBehind(look2.theme, c), part2 = (v) => isObj(v) ? v : {}, home = part2(look2.home), shapes = part2(look2.shapes), settings2 = part2(look2.settings), game2 = part2(look2.game), role3 = (name2) => typeof name2 != "string" ? void 0 : none2.has(name2) ? null : name2 in c && Object.hasOwn(c, name2) ? { name: name2, hex: c[name2] } : void 0, need = (name2) => role3(name2) ?? { name: name2, hex: "" }, mix = (top2, pct, under2) => {
    let a = role3(top2), b = role3(under2);
    return a && b ? mixed(a, pct, b) : { name: top2, hex: "" };
  }, fill = (name2, under2 = page) => {
    let s = role3(name2);
    return s === null ? under2 : s ? [s] : [];
  }, add2 = (screen, what, ink2, on, least = READ) => {
    let behind = on.filter((s) => s.hex);
    ink2 !== void 0 && ink2?.hex !== "" && behind.length && found.push({ screen, what, ink: ink2, on: behind, least });
  }, words = (screen, what, ink2, on) => add2(screen, what, role3(ink2), on), sign = (screen, what, ink2, on) => add2(screen, what, role3(ink2), on, SEE), panel = [need("panel")], back2 = [need("back")], accent = [need("accent")], pagePanel = [...page, ...panel], named3 = (section, key2, otherwise) => typeof section[key2] == "string" ? section[key2] : otherwise, H = "Home";
  words(H, "the name", "title", page);
  let glow = role3("titleGlow");
  if (glow) for (let screen of [H, "the game"]) add2(screen, "the title on its glow", role3("title"), page.map((s) => ({ name: `the glow on ${s.name}`, hex: over(glow.hex.slice(0, 7), s.hex, (glow.hex.length === 9 ? parseInt(glow.hex.slice(7), 16) / 255 : 1) / 2) })), SEE);
  sign(H, "the head's picture", home.name === "brackets" ? "title" : home.room === "indent" ? "accent" : "line", page);
  let buttons = named3(home, "buttons", "plain");
  for (let [what, key2, on] of [["Change", "change", page], ["Tune", "tune", page], ["Add", "add", panel]]) {
    let colour3 = named3(home, key2, "faint");
    buttons === "filled" ? words(H, what, "buttonInk", fill(colour3, on)) : buttons === "brackets" ? add2(H, what, role3(colour3), role3(colour3) ? on.map((s) => s.hex ? mixed(need(colour3), 10, s) : s) : on) : buttons === "cut" ? words(H, what, colour3, [mix(colour3, 14, "back")]) : words(H, what, "ink", on);
  }
  let carryOnEdge = named3(home, "carryOnEdge", "accent");
  words(H, "Carry on", named3(home, "carryOnTitle", "ink"), panel), words(H, "Carry on's best", "soft", panel), home.playSign === "hollow" ? sign(H, "Carry on's play sign", carryOnEdge, panel) : (sign(H, "Carry on's play sign", "noteInk", accent), sign(H, "Carry on's play disc", "accent", panel)), words(H, "the link box's label", named3(home, "linkLabel", "soft"), panel), words(H, "How to add", "soft", panel);
  let read = home.readouts === "open" || home.readoutLabel === "border" ? back2 : panel;
  words(H, "the streak", named3(home, "streak", "ink"), read), words(H, "the streak's label", named3(home, "streak", "soft"), read), words(H, "Points, not made yet", "quiet", back2), words(H, "Rewards, not made yet", "quiet", back2), words(H, "a pasted link", "ink", back2);
  let rows = named3(home, "rows", "plain"), first = named3(home, "row", "edge");
  for (let n5 of [1, 2, 3, 4, 5]) {
    let row3 = n5 === 1 ? first : named3(home, `row${n5}`, first), song = rows === "capped" ? [mix(row3, 16, "back")] : panel, s = `song ${n5}'s`;
    words(H, `${s} title`, rows === "capped" && n5 > 1 ? "button3" : named3(home, "rowTitle", "ink"), song), words(H, `${s} details`, rows === "capped" ? row3 : named3(home, "rowDetail", "soft"), song), rows === "capped" ? (words(H, `${s} number`, "buttonInk", fill(row3, song)), sign(H, `${s} speaker`, "buttonInk", fill(row3, song))) : ((home.number === "plain" || home.number === "brackets") && words(H, `${s} number`, "ink", song), sign(H, `${s} speaker`, "accent", rows === "cut" ? [mix(row3, 22, "panel")] : panel));
  }
  rows === "capped" && (words(H, "the list's caption", "buttonInk", fill("button1")), words(H, "Preview", "buttonInk", fill("button2"))), words(H, "Remove, offered", "ink", panel), words(H, "the question about removing a song", "ink", rows === "capped" ? [mix("sharp", 16, "back")] : panel), words(H, "a warning", "note", page);
  let S = "the session's screens";
  words(S, "headings, words and buttons", "ink", pagePanel), words(S, "the main button", "noteInk", accent), words(S, "the step", "soft", page), words(S, "a card's small words", "soft", panel), words(S, `a card's "yours"`, "accent", panel), sign(S, "a card's drawing", "line", panel), sign(S, "a card's G string", "accent", panel);
  let choose2 = part2(look2.choose);
  if (choose2.back === "filled" && words(S, "Back, filled", "buttonInk", fill(choose2.backFill)), choose2.cards === "solid") {
    let ink2 = named3(choose2, "cardInk", "buttonInk"), one = fill(choose2.card), two = own(choose2, "card2") ? fill(choose2.card2) : one, pill = own(choose2, "pill") ? fill(choose2.pill) : null, pill2 = own(choose2, "pill2") ? fill(choose2.pill2) : pill;
    words(S, "a filled card's words", ink2, [...one, ...two]), sign(S, "a filled card's drawing", ink2, [...one, ...two]), words(S, "a filled card's pill", ink2, [...pill ?? one, ...pill2 ?? two]), sign(S, "the ring round a picked card", "accent", page);
  }
  sign(S, "the keyboard's ring", "good", pagePanel), sign("Settings", "the keyboard's ring", "focus", pagePanel);
  let list3 = part2(shapes.rows), row2 = part2(list3.row), cap = part2(list3.cap), rowPanel = part2(list3.panel), A = "the add list";
  if (typeof list3.tint == "number") for (let state of ["stateNew", "stateOther", "stateAlready", "stateBroken"]) {
    let tint = mix(state, list3.tint, "panel"), edge2 = part2(row2.edge), inside = row2.fill === "tint" ? [tint] : isObj(row2.corner) ? [mix(state, typeof edge2.mix == "number" ? edge2.mix : 0, "back")] : page, on = rowPanel.fill === "tint" ? [tint] : inside;
    cap.fill === "state" ? words(A, `${state}'s number and state`, "stateInk", fill(state)) : words(A, `${state}'s number and state`, state, inside), words(A, `${state}'s title`, "ink", on), words(A, `${state}'s details`, "soft", on);
  }
  let press = part2(shapes.buttons);
  press.kind === "cut" && typeof press.tint == "number" ? (words(A, "Add", "addYes", [mix("addYes", press.tint, "back")]), words(A, "Cancel", "addNo", [mix("addNo", press.tint, "back")])) : (words(A, "Add", "noteInk", [need("addYes")]), press.kind === "filled" && press.cancel === "filled" ? words(A, "Cancel", "noteInk", [need("addNo")]) : words(A, "Cancel", "ink", page));
  let control = part2(shapes.settings), kind3 = control.kind, under = kind3 === "filled" ? fill(control.fill) : kind3 === "cut" ? back2 : page;
  if (typeof control.ink == "string" && words("every screen", "the Settings control's word", control.ink, under), typeof control.gear == "string") {
    sign("every screen", "the Settings control's gear", control.gear, under);
    for (let b of ["button2", "button3"]) sign("the game", "the Settings button's gear", control.gear, fill(b));
  }
  let G = "the game";
  words(G, "the title", "title", page), words(G, "the round", "chipInk", fill("chipFill"));
  for (let b of ["button1", "button2", "button3"]) words(G, `the buttons on ${b}`, "buttonInk", fill(b));
  words(G, "the main button", "noteInk", accent), words(G, "the facts and the string's name", "soft", page), words(G, "the score and the count", "note", page), words(G, "the count over the strings", "ink", page), words(G, "Skip", "ink", back2), words(G, "a heard note", "ink", panel), words(G, "a message", "back", [need("ink")]);
  for (let [what, ink2, on] of [["Right", "goodInk", "good"], ["Wrong chord", "noteInk", "sharp"], ["Early", "noteInk", "bandEarly"], ["Late", "noteInk", "bandLate"]]) words(G, `the verdict ${what}`, ink2, [need(on)]);
  words(G, "the verdicts Missed and Not scored", "soft", page);
  for (let [what, band2] of [["Early", "bandEarly"], ["Right", "bandRight"], ["Late", "bandLate"]]) words(G, `the band's word ${what}`, band2, page);
  words(G, "a note's number", "noteInk", [need("note")]), words(G, "the next note's number", "ink", back2);
  for (let [what, ink2, on] of [["a right note", "noteInk", "good"], ["an early or late note", "noteInk", "ink"], ["a wrong chord", "noteInk", "sharp"], ["a missed note", "soft", "panel"]]) add2(G, `${what}'s number`, mix(ink2, 55, on), [need(on)], SEE);
  sign(G, "a note", "note", page), sign(G, "a note played right", "good", page), sign(G, "a wrong chord", "sharp", page), sign(G, "an early or late note, and the next note's outline", "ink", page), sign(G, "a missed note's outline", "soft", pagePanel), sign(G, "the play line", "play", page);
  let strengths = regionStrengths(game2), sides = Math.round(lineInk(game2) * 255).toString(16).padStart(2, "0"), regions = [["bandEarly", strengths.early], ["bandRight", strengths.right], ["bandLate", strengths.late]], bands2 = regions.flatMap(([band2, all]) => {
    let s = role3(band2);
    return s ? all.flatMap((a) => page.map((under2) => mixed(s, Math.round(a * 1e3) / 10, under2))) : [];
  });
  for (let [band2] of regions) {
    let s = role3(band2);
    s && add2(G, "a timing region's sides", { name: s.name, hex: s.hex + (sides === "ff" ? "" : sides) }, page, SEE);
  }
  sign(G, "the play line over the bands", "play", bands2), sign(G, "a note over the bands", "note", bands2);
  for (let n5 = 1; n5 <= 6; n5++)
    words(G, `string ${n5}'s name`, "tabInk", [need(`string${n5}`)]), sign(G, `string ${n5}`, game2.stringLines === "tabColours" ? `string${n5}` : "faint", page);
  let T = "Settings", capped = settings2.rows === "capped";
  if (words(T, "the heading", "title", page), capped) for (let [n5, colour3] of ["button1", "trim3", "button2", "button3", "trim2"].entries()) words(T, `menu ${n5 + 1}'s name and choice`, "buttonInk", fill(colour3));
  else
    words(T, "a menu's name", "ink", page), words(T, "a menu's choice", "ink", panel);
  words(T, "a switch that is off", "ink", panel), words(T, "a switch that is on", "goodInk", [need("good")]), words(T, "the small print", "soft", page), words(T, "Licenses", capped ? "buttonInk" : "soft", capped ? fill("button2") : page), capped ? words(T, "Done", "buttonInk", fill("button1")) : words(T, "Done", "goodInk", accent);
  let P = "the tuner page";
  return words(P, "the small print and the gear", "quiet", page), words(P, "Start", "goodInk", accent), words(P, "Settings' words", "ink", panel), words(P, "Settings' Licenses", "soft", panel), words(P, "Settings' Done", "back", [need("ink")]), found;
}
function checkStringsUnder(look2, c, say2) {
  let game2 = isObj(look2.game) ? look2.game : {}, strengths = regionStrengths(game2), page = pageBehind(look2.theme, c), lines = isObj(look2.theme) && isObj(look2.theme.film) && isObj(look2.theme.film.lines) ? look2.theme.film.lines : {}, film2 = c[String(lines.colour)], dark = lines.alpha, films = film2 && typeof dark == "number" ? [0, dark] : [0], strings2 = (game2.stringLines === "tabColours" ? STRINGS : ["faint"]).filter((s) => Object.hasOwn(c, s));
  for (let [name2, band2, all] of [["Early", "bandEarly", strengths.early], ["Right", "bandRight", strengths.right], ["Late", "bandLate", strengths.late]]) {
    if (!Object.hasOwn(c, band2)) continue;
    let least = { ratio: 1 / 0, string: "", filmed: !1 };
    for (let string of strings2) for (let under of page) for (let a of all) for (let f of films) {
      let seen = (hex) => {
        let through = over(c[band2], hex, a);
        return f ? over(film2, through, f) : through;
      }, ratio = contrast(seen(c[string]), seen(under.hex));
      ratio < least.ratio && (least = { ratio, string, filmed: f > 0 });
    }
    least.ratio < SEE && say2("lines", `the strings (${least.string}) under the region ${name2}: ${least.ratio.toFixed(2)}${least.filmed ? " with the film" : ""}, under ${SEE}`);
  }
}
function tunerDrawn(look2, c) {
  let found = [], page = pageBehind(look2.theme, c), screen = "the tuner";
  if (["back", "panel", "ink", "soft", "bright", "accent", "faint", "edge", "line", "note", "sharp", "good", "ask", "core", "trim2", "noteInk", "goodInk"].some((k) => !Object.hasOwn(c, k))) return found;
  let at = (name2) => ({ name: name2, hex: c[name2] }), of = (v) => typeof v == "string" ? at(v) : v, mix = (top2, pct, under) => mixed(of(top2), pct, of(under)), add2 = (what, ink2, ...on) => found.push({ screen, what, ink: of(ink2), on: on.flatMap((o) => Array.isArray(o) ? o : [of(o)]), least: READ }), deep = mix("back", 50, "panel"), sky = mix("accent", 65, "ink"), light2 = mix("faint", 55, "ink"), pale = mix("ask", 55, "bright"), idle = mix("note", 50, "soft");
  add2("words", "ink", page, "panel", deep, mix("line", 20, "back")), add2("small words", "soft", page, "back", "panel"), add2("advice", mix("bright", 35, "soft"), page), add2("advice", sky, page, "panel"), add2("the count", "ask", page), add2("the menu", "note", "panel"), add2("the name", "trim2", page), add2("Start", "noteInk", "accent"), add2("Start", "goodInk", "accent"), add2("Start", "back", "accent"), add2("a button", "noteInk", "ask"), add2("a button", "ink", mix("accent", 12, "panel")), add2("a peg's number", mix("ink", 80, "soft"), mix("edge", 50, "back")), add2("a peg's number", light2, "panel", page), add2("a finished peg", "goodInk", "good", mix("good", 65, "edge")), add2("a finished peg", mix("good", 70, "bright"), mix("good", 30, "back")), add2("a tag", mix("ink", 20, "soft"), mix("faint", 10, "panel")), add2("a reading at rest", "line", page, mix("line", 22, "back")), add2("a reading at rest", idle, page, mix(idle, 20, "back"));
  for (let [now3, hot] of [["note", at("core")], ["sharp", mix(pale, 70, "sharp")], ["good", mix("bright", 66, "good")], ["ask", pale]])
    add2("a reading", now3, page, "panel", mix(now3, 22, "back")), add2("the string being tuned", mix(now3, 35, "bright"), mix(now3, 42, deep)), add2("the string being tuned", mix(now3, 18, "bright"), mix(now3, 14, "back")), add2("the string being tuned", hot, page, mix(now3, 20, "back")), now3 !== "good" && add2("the string sounding", "noteInk", now3);
  return found;
}

// src/shared/look-check/settings.ts
function checkSettings(settings2, keys, say2) {
  !keys(settings2, "settings", [], ["letters", "onOff", "rows", "frame"]) || !isObj(settings2) || (own(settings2, "letters") && !["none", "uppercase"].includes(settings2.letters) && say2("font", `settings.letters ${show(settings2.letters)} is not none or uppercase`), own(settings2, "onOff") && !["shown", "hidden"].includes(settings2.onOff) && say2("shapes", `settings.onOff ${show(settings2.onOff)} is not shown or hidden`), own(settings2, "rows") && !["plain", "capped"].includes(settings2.rows) && say2("shapes", `settings.rows ${show(settings2.rows)} is not plain or capped`));
}
var SETTINGS_ANCHORS = { rects: ["heading", "menus", "switches", "end"], bare: ["W", "H"] };
function settingsSizes() {
  let seed = 4343, next2 = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0, seed / 2 ** 32), fixed = [[390, 844], [412, 915], [844, 390], [820, 1180], [1180, 820], [320, 568]], sizes = [];
  for (let i = 0; i < 40; i++) {
    let [w, h] = fixed[i] ?? [Math.round(300 + next2() * 1100), Math.round(300 + next2() * 1100)], upright = h >= w, side2 = h < 500, shape2 = upright ? "upright" : side2 ? "sideways" : "wide", row2 = 48 + Math.round(next2() * 8), gap = 12 + Math.round(next2() * 4);
    if (side2) {
      let across = w - 32, half = Math.round((across - 28) / 2), right = 16 + half + 28, heading = { x: 16, y: 8, width: across, height: 36 + Math.round(next2() * 12) }, top2 = heading.y + heading.height + gap, menus = { x: 16, y: top2, width: half, height: 5 * row2 + 4 * gap }, switches = { x: right, y: top2, width: half, height: 2 * row2 + gap }, end = { x: right, y: switches.y + switches.height + gap, width: half, height: row2 };
      sizes.push({ width: w, height: Math.max(h, menus.y + menus.height + 16), at: { shape: shape2, heading, menus, switches, end } });
    } else {
      let form = Math.min(w, 720), left = Math.round((w - form) / 2) + 16, across = form - 32, heading = { x: left, y: 16, width: across, height: 50 + Math.round(next2() * 20) }, menus = { x: left, y: heading.y + heading.height + gap, width: across, height: 5 * row2 + 4 * gap }, switches = { x: left, y: menus.y + menus.height + gap, width: across, height: 2 * row2 + gap }, end = { x: left, y: switches.y + switches.height + gap, width: across, height: row2 };
      sizes.push({ width: w, height: Math.max(h, end.y + end.height + 60), at: { shape: shape2, heading, menus, switches, end } });
    }
  }
  return sizes;
}
function checkSettingsFrame(settings2, say2, keys, used, theme = null) {
  if (!own(settings2, "frame")) return;
  let mine = /* @__PURE__ */ new Map();
  checkFrame(settings2.frame, "settings.frame", say2, keys, mine, { ...SETTINGS_ANCHORS, sizes: settingsSizes }, theme);
  for (let [colour3, where2] of mine) used.has(colour3) || used.set(colour3, where2);
}

// src/shared/look-check.ts
function findProblems(value, { off = [], excused = {}, tuner = !1 } = {}) {
  let problems = [], say2 = (rule, text2) => {
    off.includes(rule) || problems.push({ rule, text: text2 });
  };
  if (!isObj(value))
    return say2("keys", "the look is not a set of named values"), problems;
  let keys = (o, path2, needs, may = []) => {
    if (!isObj(o))
      return say2("keys", `${path2} is not a set of named values`), !1;
    for (let k of Object.keys(o)) !needs.includes(k) && !may.includes(k) && say2("keys", `${path2 ? path2 + ": " : ""}unknown key "${k}"`);
    for (let k of needs) own(o, k) || say2("keys", `${path2 ? path2 + "." : ""}${k} is missing`);
    return !0;
  };
  if (!keys(value, "", ["name", "menuOrder", "theme", "shapes", "game", "home", "settings", "tuner"], ["choose"])) return problems;
  own(value, "tuner") && keys(value.tuner, "tuner", ["view"]) && own(value.tuner, "view") && !(typeof value.tuner.view == "string" && /^[a-z]{1,20}$/.test(value.tuner.view)) && say2("shapes", `tuner.view ${show(value.tuner.view)} is not a short lower-case name`), own(value, "home") && checkHome(value.home, keys, say2), own(value, "settings") && checkSettings(value.settings, keys, say2), own(value, "choose") && checkChoose(value.choose, keys, say2);
  try {
    JSON.stringify(value).length > LIMITS.bytes && say2("limits", "the look's files together are over 32 KB");
  } catch {
    say2("keys", "the look can't be written as JSON");
  }
  own(value, "name") && (typeof value.name != "string" || value.name.length < 1 || value.name.length > 20) ? say2("name", `name ${show(value.name)} is not 1 to 20 characters`) : own(value, "name") && !/^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/.test(value.name) && say2("name", `name ${show(value.name)} may have only letters, digits and single spaces between them`), own(value, "menuOrder") && !(Number.isInteger(value.menuOrder) && value.menuOrder >= 0 && value.menuOrder <= 99) && say2("menuOrder", `menuOrder ${show(value.menuOrder)} is not a whole number 0 to 99`);
  let theme = own(value, "theme") ? value.theme : void 0, c = {}, none2 = /* @__PURE__ */ new Set(), more = [...MORE_COLOURS];
  if (theme !== void 0 && keys(theme, "theme", ["colours", "font", "smallFont", "letters", "glow", "round", "pressRound", "buttonRound", "texture", "film", "strip"], ["blends", "edges"])) {
    if (keys(theme.colours, "theme.colours", COLOURS.filter((k) => !more.includes(k)), more)) for (let k of COLOURS) {
      let v = theme.colours[k];
      if (!own(theme.colours, k)) continue;
      let forms = SEE_THROUGH.includes(k) ? "#rrggbb, #rrggbbaa or none" : MAY_BE_NONE.includes(k) ? "#rrggbb or none" : "#rrggbb";
      v === "none" && MAY_BE_NONE.includes(k) ? none2.add(k) : typeof v == "string" && SEE_THROUGH.includes(k) && /^#[0-9a-f]{8}$/i.test(v) ? c[k] = v.toLowerCase() : typeof v != "string" || !/^#[0-9a-f]{6}$/i.test(v) ? say2("colour", `theme.colours.${k} ${show(v)} is not ${forms}`) : c[k] = v.toLowerCase();
    }
    for (let k of ["font", "smallFont"]) own(theme, k) && !FONTS.includes(theme[k]) && say2("font", `theme.${k} ${show(theme[k])} is not one of ${FONTS.join(", ")}`);
    own(theme, "letters") && !["none", "uppercase"].includes(theme.letters) && say2("font", `theme.letters ${show(theme.letters)} is not none or uppercase`);
    let within3 = (path2, v, low, high, rule) => typeof v != "number" || !Number.isFinite(v) || v < low || v > high ? (say2(rule, `${path2} ${show(v)} is not ${low} to ${high}`), !1) : !0;
    own(theme, "glow") && within3("theme.glow", theme.glow, 0, 12, "size"), own(theme, "round") && within3("theme.round", theme.round, 0, 24, "size"), own(theme, "pressRound") && theme.pressRound !== "pill" && within3("theme.pressRound", theme.pressRound, 0, 24, "size"), own(theme, "buttonRound") && theme.buttonRound !== "pill" && within3("theme.buttonRound", theme.buttonRound, 0, 24, "size");
    let role3 = (path2, v) => {
      if (typeof v != "string" || !COLOURS.includes(v)) {
        say2("pattern", `${path2} ${show(v)} is not a colour of the look`);
        return;
      }
      DECORATION.includes(v) || say2("decoration", `${path2} ${show(v)} is a meaning colour; patterns use only decoration colours`);
    };
    if (own(theme, "texture") && theme.texture !== "none" && (Array.isArray(theme.texture) ? (theme.texture.length > 2 && say2("pattern", `theme.texture has ${theme.texture.length} layers; at most 2`), theme.texture.forEach((layer, i) => {
      let path2 = `theme.texture[${i}]`;
      if (isObj(layer) && own(layer, "grid")) {
        if (keys(layer, path2, ["grid"]) && keys(layer.grid, `${path2}.grid`, ["every", "offsetX", "offsetY", "colour", "alpha"])) {
          within3(`${path2}.grid.every`, layer.grid.every, 12, 64, "pattern"), within3(`${path2}.grid.alpha`, layer.grid.alpha, 0, 0.2, "pattern");
          for (let k of ["offsetX", "offsetY"]) {
            let o = layer.grid[k];
            !(typeof o == "number" && Number.isFinite(o) && Math.abs(o) <= 64) && !(typeof o == "string" && /^(100|\d{1,2})%$/.test(o)) && say2("pattern", `${path2}.grid.${k} ${show(o)} is not pixels or a share`);
          }
          role3(`${path2}.grid.colour`, layer.grid.colour);
        }
      } else if (isObj(layer) && own(layer, "glow")) {
        if (keys(layer, path2, ["glow"]) && keys(layer.glow, `${path2}.glow`, ["from", "to"], ["size"])) {
          role3(`${path2}.glow.from`, layer.glow.from), role3(`${path2}.glow.to`, layer.glow.to);
          let size2 = layer.glow.size;
          own(layer.glow, "size") && !(Array.isArray(size2) && size2.length === 2 && size2.every((n5) => Number.isInteger(n5) && n5 >= 10 && n5 <= 200)) && say2("pattern", `${path2}.glow.size ${show(size2)} is not [across, down], each 10 to 200 (%)`);
        }
      } else say2("pattern", `${path2} is not a grid or a glow`);
    })) : say2("pattern", `theme.texture ${show(theme.texture)} is not none or a list of layers`)), own(theme, "film") && theme.film !== "none") {
      if (!isObj(theme.film) || !own(theme.film, "lines")) say2("pattern", `theme.film ${show(theme.film)} is not none or lines`);
      else if (keys(theme.film, "theme.film", ["lines"]) && keys(theme.film.lines, "theme.film.lines", ["every", "thick", "colour", "alpha"])) {
        let l = theme.film.lines;
        within3("theme.film.lines.every", l.every, 2, 6, "pattern"), within3("theme.film.lines.thick", l.thick, 1, 1, "pattern"), within3("theme.film.lines.alpha", l.alpha, 0, 0.3, "pattern"), role3("theme.film.lines.colour", l.colour);
      }
    }
    own(theme, "strip") && theme.strip !== "none" && (isObj(theme.strip) && own(theme.strip, "blend") ? keys(theme.strip, "theme.strip", ["blend"]) && !isBlend(theme, theme.strip.blend) && say2("pattern", `theme.strip.blend ${show(theme.strip.blend)} is not one of theme.blends`) : !isObj(theme.strip) || !keys(theme.strip, "theme.strip", ["blocks"]) || !Array.isArray(theme.strip.blocks) || theme.strip.blocks.length < 1 || theme.strip.blocks.length > 8 ? say2("pattern", "theme.strip is not none or 1 to 8 blocks") : theme.strip.blocks.forEach((b, i) => {
      !Array.isArray(b) || b.length !== 2 || typeof b[0] != "number" || !(b[0] > 0 && b[0] <= 100) ? say2("pattern", `theme.strip.blocks[${i}] is not [share, colour]`) : b[1] !== "none" && role3(`theme.strip.blocks[${i}]`, b[1]);
    }));
  }
  isObj(theme) && checkBlends(theme, c, say2, keys);
  let asked2 = new Set(colourFields(value).filter((v) => more.includes(v) && !Object.hasOwn(c, v)));
  for (let k of asked2) say2("colour", `${k} is used, but this look has no such colour`);
  let has2 = (...names) => names.every((n5) => n5 in c);
  if (isObj(value.game) && Array.isArray(value.game.buttonEdges)) for (let r of value.game.buttonEdges) typeof r == "string" && none2.has(r) && say2("shapes", `game.buttonEdges ${show(r)} is not a solid colour in this look`);
  if (isObj(value.game) && value.game.stringLines === "tabColours" && has2("play", ...STRINGS)) for (let s of STRINGS) {
    let d = distance(c.play, c[s]);
    d < APART && say2("tabs", `play "${c.play}" is too like ${s} "${c[s]}", a string's own colour: ${d.toFixed(1)}`);
  }
  if (isObj(value.home)) {
    for (let k of HOME_COLOURS) if (own(value.home, k)) {
      let r = value.home[k];
      typeof r == "string" && (none2.has(r) || Object.hasOwn(c, r) && c[r].length === 9) && say2("colour", `home.${k} ${show(r)} is not a solid colour in this look`);
    }
  }
  if (isObj(value.choose) && checkChooseColours(value.choose, c, none2, say2), own(value, "shapes") && keys(value.shapes, "shapes", ["rows", "buttons", "focus", "settings"], ["letters"])) {
    let s = value.shapes;
    if (checkAddlistShapes(s, say2, keys), own(s, "focus") && keys(s.focus, "shapes.focus", ["colour", "width", "offset", "shape"])) {
      let f = s.focus;
      COLOURS.includes(f.colour) ? (none2.has(f.colour) || c[f.colour]?.length === 9) && say2("shapes", `shapes.focus.colour ${show(f.colour)} is not a solid colour in this look`) : say2("shapes", `shapes.focus.colour ${show(f.colour)} is not a colour of the look`), (typeof f.width != "number" || f.width < 2 || f.width > 4) && say2("shapes", `shapes.focus.width ${show(f.width)} is not 2 to 4`), (typeof f.offset != "number" || f.offset < 0 || f.offset > 4) && say2("shapes", `shapes.focus.offset ${show(f.offset)} is not 0 to 4`), ["ring", "underline"].includes(f.shape) || say2("shapes", `shapes.focus.shape ${show(f.shape)} is not ring or underline`);
    }
    let SETTINGS_KINDS = { filled: ["fill"], brackets: ["edge"], cut: ["edge"], outlined: ["edge"] };
    if (own(s, "settings") && isObj(s.settings)) {
      let g = s.settings, p = "shapes.settings", kind3 = g.kind;
      if (typeof kind3 != "string" || !Object.hasOwn(SETTINGS_KINDS, kind3)) say2("shapes", `${p}.kind ${show(g.kind)} is not filled, brackets, cut or outlined`);
      else if (keys(g, p, ["kind", "ink", "gear", ...SETTINGS_KINDS[kind3]])) {
        let ok = !0;
        for (let k of ["fill", "edge", "ink", "gear"]) own(g, k) && (COLOURS.includes(g[k]) ? none2.has(g[k]) ? (say2("shapes", `${p}.${k} ${show(g[k])} is none in this look`), ok = !1) : c[g[k]]?.length === 9 && (say2("shapes", `${p}.${k} ${show(g[k])} is not a solid colour in this look`), ok = !1) : (say2("shapes", `${p}.${k} ${show(g[k])} is not a colour of the look`), ok = !1));
        let on = kind3 === "filled" ? g.fill : "back";
        if (ok && has2(g.ink, g.gear, on)) {
          let w = contrast(c[g.ink], c[on]), r = contrast(c[g.gear], c[on]);
          w < READ && say2("words", `the Settings control's word in ${g.ink}, on ${on}: ${w.toFixed(2)}, under ${READ}`), r < SEE && say2("lines", `the Settings control's gear in ${g.gear}, on ${on}: ${r.toFixed(2)}, under ${SEE}`);
        }
      }
    } else own(s, "settings") && say2("keys", "shapes.settings is not a set of named values");
  }
  let used = /* @__PURE__ */ new Map();
  if (isObj(theme)) {
    for (let [i, layer] of (Array.isArray(theme.texture) ? theme.texture : []).entries())
      isObj(layer) && isObj(layer.grid) && used.set(layer.grid.colour, `theme.texture[${i}]`), isObj(layer) && isObj(layer.glow) && (used.set(layer.glow.from, `theme.texture[${i}]`), used.set(layer.glow.to, `theme.texture[${i}]`));
    if (isObj(theme.film) && isObj(theme.film.lines) && used.set(theme.film.lines.colour, "theme.film"), isObj(theme.strip) && Array.isArray(theme.strip.blocks)) for (let b of theme.strip.blocks) Array.isArray(b) && used.set(b[1], "theme.strip");
  }
  own(value, "game") && keys(value.game, "game", ["room", "tab", "frame"], ["stale", "stringLines", "buttonEdges", "tabEdge", "nextNote", ...STYLE_KEYS]) && checkGame(value.game, say2, keys, used, theme), own(value, "home") && isObj(value.home) && checkHomeFrames(value.home, say2, keys, used, theme), own(value, "settings") && isObj(value.settings) && checkSettingsFrame(value.settings, say2, keys, used, theme), own(value, "choose") && isObj(value.choose) && checkChooseFrame(value.choose, say2, keys, used, theme);
  for (let [name2, where2] of used) if (name2 in c && DECORATION.includes(name2)) {
    for (let m of MEANING) if (m in c) {
      let d = distance(c[name2], c[m]);
      d < APART && say2("near", `${name2} "${c[name2]}" (used in ${where2}) is ${d.toFixed(1)} from ${m} "${c[m]}"; decoration must be ${APART} away`);
    }
  }
  if (has2("back", "panel", "ink", "soft", "quiet") && isObj(theme)) {
    let behind = [["back", c.back], ["panel", c.panel]];
    for (let layer of Array.isArray(theme.texture) ? theme.texture : [])
      if (isObj(layer) && isObj(layer.grid) && layer.grid.colour in c && typeof layer.grid.alpha == "number" && behind.push([`texture ${layer.grid.colour}`, over(c[layer.grid.colour], c.back, layer.grid.alpha)]), isObj(layer) && isObj(layer.glow)) for (let k of ["from", "to"]) layer.glow[k] in c && behind.push([`texture ${layer.glow[k]}`, c[layer.glow[k]]]);
    let film3 = isObj(theme.film) && isObj(theme.film.lines) && theme.film.lines.colour in c && typeof theme.film.lines.alpha == "number" ? { colour: c[theme.film.lines.colour], alpha: theme.film.lines.alpha } : null;
    for (let w of ["ink", "soft", "quiet"]) for (let [what, colour3] of behind.filter(([what2]) => w !== "quiet" || what2 !== "panel")) {
      let k = contrast(c[w], colour3);
      if (k < READ) say2("words", `${w} on ${what}: ${k.toFixed(2)}, under ${READ}`);
      else if (film3) {
        let f = contrast(over(film3.colour, c[w], film3.alpha), over(film3.colour, colour3, film3.alpha));
        f < READ && say2("words", `${w} on ${what} with the film: ${f.toFixed(2)}, under ${READ}`);
      }
    }
  }
  checkAddlistWords(value, c, has2, say2), checkStringsUnder(value, c, say2);
  let pair = (rule, ink2, on, least = READ) => {
    if (has2(ink2, on)) {
      let k = contrast(c[ink2], c[on]);
      k < least && say2(rule, `${ink2} on ${on}: ${k.toFixed(2)}, under ${least}`);
    }
  };
  for (let b of ["button1", "button2", "button3"]) none2.has(b) || pair("words", "buttonInk", b);
  if (["button1", "button2", "button3"].some((b) => none2.has(b)) && has2("buttonInk", "back")) {
    let k = contrast(c.buttonInk, c.back);
    k < READ && say2("words", `buttonInk on back (a button with no fill): ${k.toFixed(2)}, under ${READ}`);
  }
  if (none2.has("chipFill")) {
    if (has2("chipInk", "back")) {
      let k = contrast(c.chipInk, c.back);
      k < READ && say2("words", `chipInk on back (the chip has no fill): ${k.toFixed(2)}, under ${READ}`);
    }
  } else pair("words", "chipInk", "chipFill");
  pair("words", "title", "back");
  for (let s of STRINGS) pair("inks", "tabInk", s);
  for (let s of STATES) pair("inks", "stateInk", s);
  pair("inks", "noteInk", "note"), pair("inks", "goodInk", "good");
  let strengths = regionStrengths(value.game);
  if (has2("back", ...BANDS, "ink", "good", "sharp")) for (let [band2, all] of [["bandEarly", strengths.early], ["bandRight", strengths.right], ["bandLate", strengths.late]])
    for (let word3 of ["ink", "good", "sharp"]) {
      let k = Math.min(...all.map((a) => contrast(c[word3], over(c[band2], c.back, a))));
      k < READ && say2("inks", `${word3} over ${band2}: ${k.toFixed(2)}, under ${READ}`);
    }
  let film2 = isObj(theme) && isObj(theme.film) && isObj(theme.film.lines) && typeof theme.film.lines.alpha == "number" ? { colour: c[String(theme.film.lines.colour)], alpha: theme.film.lines.alpha } : null, worst = /* @__PURE__ */ new Map();
  for (let d of [...drawnIn(value, c, none2), ...tuner ? tunerDrawn(value, c) : []]) {
    let ink2 = d.ink?.name ?? "nothing", lost = lostOn(d, film2?.colour ? { colour: film2.colour, alpha: film2.alpha } : null).filter(([on]) => !problems.some((p) => p.text.startsWith(`${ink2} on ${on}: `)));
    if (!lost.length) continue;
    let text2 = `${ink2} is ${lost.map(([on, ratio]) => `${ratio.toFixed(2)} against ${on}`).join(", ")}, under ${d.least}`;
    worst.set(text2, [...worst.get(text2) ?? [], `${d.screen}, ${d.what}`]);
  }
  for (let [text2, [first, ...more2]] of worst) say2("drawn", `${first}: ${text2}${more2.length ? ` (and ${more2.length} more: ${more2.join("; ")})` : ""}`);
  let focus = isObj(value.shapes) && isObj(value.shapes.focus) ? value.shapes.focus.colour : "focus";
  if (focus in c && has2("back", "panel")) for (let on of ["back", "panel"]) {
    let k = contrast(c[focus], c[on]);
    k < SEE && say2("lines", `the focus ring (${focus}) on ${on}: ${k.toFixed(2)}, under ${SEE}`);
  }
  if (has2("play", "faint", "back")) for (let [what, line3] of [["play line", "play"], ["strings", "faint"]]) {
    let k = contrast(c[line3], c.back);
    k < SEE && say2("lines", `the ${what} (${line3}) on back: ${k.toFixed(2)}, under ${SEE}`);
  }
  if (has2(...MEANING) && MEANING.forEach((m, i) => {
    for (let o of MEANING.slice(i + 1)) {
      let d = distance(c[m], c[o]);
      d < APART && say2("meanings", `${m} "${c[m]}" is too like ${o} "${c[o]}": ${d.toFixed(1)}`);
    }
  }), has2("ink", "good", "note")) for (let o of ["good", "note"]) {
    let d = distance(c.ink, c[o]);
    d < APART && say2("meanings", `ink "${c.ink}" is too like ${o} "${c[o]}": ${d.toFixed(1)}`);
  }
  if (has2("play", "faint") && isObj(value.game)) {
    let d = distance(c.play, c.faint), { play, bar: bar2 } = lineWidths(value.game);
    d < APART && play < 2 * bar2 && say2("lines", `the play line (play) is too like the bar lines (faint): ${d.toFixed(1)} apart, and ${play} px wide to their ${bar2}`);
  }
  if (has2(...BANDS, ...MEANING, "play")) {
    for (let b of BANDS) for (let o of [...MEANING, "play"]) if (!excused.bands?.[b]?.includes(o)) {
      let d = distance(c[b], c[o]);
      d < APART && say2("bands", `${b} "${c[b]}" is too like ${o} "${c[o]}": ${d.toFixed(1)}`);
    }
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      let d = distance(c[BANDS[i]], c[BANDS[j]]);
      d < APART && say2("bands", `${BANDS[i]} and ${BANDS[j]} are alike: ${d.toFixed(1)}`);
    }
  }
  if (has2(...STATES, "addYes", "addNo", ...BANDS)) {
    for (let s of STATES) for (let o of ["addYes", "addNo", ...BANDS]) if (!excused.states?.[s]?.includes(o)) {
      let d = distance(c[s], c[o]);
      d < APART && say2("states", `${s} "${c[s]}" is too like ${o} "${c[o]}": ${d.toFixed(1)}`);
    }
    if (new Set(STATES.map((s) => c[s])).size > 1) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      let d = distance(c[STATES[i]], c[STATES[j]]);
      d < STATES_APART && say2("states", `${STATES[i]} and ${STATES[j]} are alike: ${d.toFixed(1)}`);
    }
  }
  if (has2(...STRINGS, ...MEANING)) {
    for (let s of STRINGS) for (let m of MEANING) {
      let d = distance(c[s], c[m]);
      d < APART && say2("tabs", `${s} "${c[s]}" is too like ${m} "${c[m]}": ${d.toFixed(1)}`);
    }
    if (new Set(STRINGS.map((s) => c[s])).size > 1) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      let d = distance(c[STRINGS[i]], c[STRINGS[j]]);
      d < TABS_APART && say2("tabs", `${STRINGS[i]} and ${STRINGS[j]} are alike: ${d.toFixed(1)}`);
    }
  }
  return problems;
}
function colourFields(look2) {
  let part2 = (o) => isObj(o) ? o : {}, list3 = (v) => Array.isArray(v) ? v : [], at = (o, ...keys) => keys.map((k) => part2(o)[k]), { theme, home, game: game2, shapes } = { theme: part2(look2.theme), home: part2(look2.home), game: part2(look2.game), shapes: part2(look2.shapes) }, seconds2 = (v) => list3(v).map((b) => list3(b)[1]), frames = [game2.frame, home.frame, home.footFrame, part2(look2.settings).frame, part2(look2.choose).frame].map(part2);
  return [
    ...list3(theme.texture).flatMap((l) => [...at(part2(l).grid, "colour"), ...at(part2(l).glow, "from", "to")]),
    ...at(part2(theme.film).lines, "colour"),
    ...seconds2(part2(theme.strip).blocks),
    ...Object.values(part2(theme.blends)).flatMap(seconds2),
    ...list3(game2.buttonEdges),
    game2.tabEdge,
    ...at(home, ...HOME_COLOURS),
    ...at(look2.choose, ...CHOOSE_FILLS, ...CHOOSE_COLOURS),
    ...seconds2(part2(home.strip).blocks),
    ...at(shapes.focus, "colour"),
    ...at(shapes.settings, "fill", "edge", "ink", "gear"),
    ...frames.flatMap((f) => [...Object.values(part2(f.paints)).flatMap((p) => at(p, "fill", "stroke")), ...at(f.defaults, "fill", "stroke"), ...list3(f.layers).flatMap((l) => at(l, "glow"))])
  ];
}
function lostOn(d, film2) {
  let lost = /* @__PURE__ */ new Map();
  for (let under of d.on) for (let filmed of film2 ? [!1, !0] : [!1]) {
    let hex = d.ink?.hex, ink2 = hex ? hex.length === 9 ? over(hex.slice(0, 7), under.hex, parseInt(hex.slice(7), 16) / 255) : hex : under.hex, ratio = filmed ? contrast(over(film2.colour, ink2, film2.alpha), over(film2.colour, under.hex, film2.alpha)) : contrast(ink2, under.hex), on = `${under.name}${filmed ? " with the film" : ""}`;
    ratio < d.least && lost.set(on, Math.min(ratio, lost.get(on) ?? 1 / 0));
  }
  return [...lost].sort((a, b) => a[1] - b[1]);
}

// src/shared/look-version.ts
var NEW_IN_2 = [
  ...["trim4", "trim5", "trim6", "trim7", "trim8", "trim9", "trim10", "trim11"].map((k) => `theme.colours.${k}`),
  "theme.blends",
  "theme.edges",
  "theme.strip.blend",
  "game.tabEdge",
  "game.nextNote",
  "game.tab=label",
  "frame.paints.NAME.blend",
  "frame.paints.NAME.from",
  "frame.paints.NAME.to",
  "path.d=Q",
  // Home's footer, and the screen where an instrument is chosen (release 2).
  "home.streak",
  "home.readouts",
  "home.readoutLabel",
  "home.footStrip",
  "choose"
];

// src/shared/look-read.ts
var FORMAT = "look", VERSION2 = 2, MOST_BYTES = LIMITS.bytes, MOST_DEEP = 12, LAST = 99, NEVER = ["__proto__", "constructor", "prototype"], TOP = ["format", "version", "name", "tuner", "theme", "game", "addlist", "home", "settings", "controls"], MAY = ["choose"], ADDLIST = ["rows", "buttons", "letters"], CONTROLS = ["focus", "settings"], REASONS = {
  notALook: "This isn't a look, or part of it is missing.",
  newer: "This look was made by a newer version of the app.",
  tooBig: "This look is too big.",
  taken: "Its name is too like one of the app's own looks.",
  keys: "It has a part a look can't have, or one is missing.",
  name: "Its name must be short, with only letters, numbers and spaces.",
  menuOrder: "It can't choose its place in the menu.",
  colour: "One of its colours isn't a colour the app knows.",
  font: "It asks for lettering the app doesn't have.",
  size: "One of its sizes is too big or too small.",
  pattern: "One of its patterns isn't one the app can draw.",
  decoration: "It decorates with a colour that means something in the game.",
  near: "A decoration is too like a colour that means something in the game.",
  words: "Some of its words would be too hard to read.",
  inks: "Some words or numbers in the game would be too hard to read.",
  lines: "Some of its lines would be too faint to see.",
  drawn: "Some words or buttons would be too hard to see.",
  meanings: "The colours for right, wrong, early or late, and still to play are too alike.",
  bands: "The colours for early, right and late are too like others.",
  states: "The colours in the list of new songs are too alike.",
  tabs: "The strings' colours are too like others.",
  shapes: "One of its shapes isn't one the app can draw.",
  frame: "Its frame isn't one the app can draw.",
  expr: "Its frame has a sum the app can't work out.",
  numbers: "One of its numbers is too big, or not a number.",
  limits: "There is too much in it to draw.",
  stale: "Its frame is out of date."
}, refused = (problems) => ({
  ok: !1,
  reasons: [...new Set(problems.map((p) => REASONS[p.rule]))],
  details: problems.slice(0, 50).map((p) => p.text.slice(0, 200))
});
function depthOf(text2) {
  let depth2 = 0, most = 0, quoted = !1;
  for (let i = 0; i < text2.length; i++) {
    let c = text2[i];
    quoted ? c === "\\" ? i++ : c === '"' && (quoted = !1) : c === '"' ? quoted = !0 : c === "{" || c === "[" ? most = Math.max(most, ++depth2) : (c === "}" || c === "]") && depth2--;
  }
  return most;
}
function strays(value, path2 = "the look") {
  return typeof value == "number" ? Number.isFinite(value) ? [] : [{ rule: "numbers", text: `${path2} is not a finite number` }] : typeof value != "object" || value === null ? [] : Object.entries(value).flatMap(([k, v]) => [...NEVER.includes(k) ? [{ rule: "keys", text: `${path2}: a key can't be ${k}` }] : [], ...strays(v, `${path2}.${k}`)]);
}
async function readLook(text2) {
  if (typeof text2 != "string") return refused([{ rule: "notALook", text: "not text" }]);
  if (text2.length > MOST_BYTES || new TextEncoder().encode(text2).length > MOST_BYTES) return refused([{ rule: "tooBig", text: `over ${MOST_BYTES} bytes` }]);
  if (depthOf(text2) > MOST_DEEP) return refused([{ rule: "notALook", text: `more than ${MOST_DEEP} deep` }]);
  let data;
  try {
    data = JSON.parse(text2);
  } catch {
    return refused([{ rule: "notALook", text: "not JSON" }]);
  }
  if (!isObj(data) || !Object.hasOwn(data, "format") || data.format !== FORMAT) return refused([{ rule: "notALook", text: `format is not "${FORMAT}"` }]);
  let version = Object.hasOwn(data, "version") ? data.version : void 0;
  if (!Number.isInteger(version) || version < 1) return refused([{ rule: "notALook", text: "version is not a whole number from 1" }]);
  if (version > VERSION2) return refused([{ rule: "newer", text: `version ${version}, newer than ${VERSION2}` }]);
  let file, problems;
  try {
    ({ file, problems } = check(data));
  } catch (e) {
    return refused([{ rule: "notALook", text: `can't be checked: ${String(e)}` }]);
  }
  if (problems.length) return refused(problems);
  let hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data))), id = `user:${[...new Uint8Array(hash)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  return { ok: !0, look: markChecked({ id, file, grade: null }) };
}
function check(data) {
  let problems = strays(data), stray = problems.length > 0, only = (o, where2, may) => {
    for (let k of Object.keys(o)) !may.includes(k) && !NEVER.includes(k) && problems.push({ rule: "keys", text: `${where2}unknown key "${k}"` });
  };
  only(data, "", [...TOP, ...MAY]);
  for (let k of TOP) Object.hasOwn(data, k) || problems.push({ rule: "keys", text: `${k} is missing` });
  let { addlist, controls } = data;
  for (let [name2, section, may] of [["addlist", addlist, ADDLIST], ["controls", controls, CONTROLS]])
    isObj(section) ? only(section, `${name2}: `, may) : problems.push({ rule: "keys", text: `${name2} is not a set of named values` });
  if (stray || !TOP.every((k) => Object.hasOwn(data, k)) || !isObj(addlist) || !isObj(controls)) return { file: data, problems };
  let file = assemble({
    theme: { name: data.name, menuOrder: LAST, theme: data.theme, tuner: data.tuner },
    game: data.game,
    addlist,
    home: data.home,
    settings: data.settings,
    controls,
    ...Object.hasOwn(data, "choose") ? { choose: data.choose } : {}
  });
  problems.push(...findProblems(file, { tuner: !0 })), typeof data.name == "string" && [data.name, data.name.replace(/[\d ]+$/, "")].some((n5) => TAKEN.includes(asSeen(n5))) && problems.push({ rule: "taken", text: `name "${data.name}" is too like a built-in look's` }), problems.length || problems.push(...undrawable(file));
  let view = isObj(data.tuner) ? data.tuner.view : void 0;
  return DRAWINGS.includes(view) || problems.push({ rule: "shapes", text: "tuner.view is not one of the tuner's drawings" }), { file, problems };
}
function undrawable(file) {
  let part2 = (k) => file[k];
  return [
    ["game.frame", part2("game").frame, sizesToTry()],
    ["home.frame", part2("home").frame, homeSizes("frame")],
    ["home.footFrame", part2("home").footFrame, homeSizes("footFrame")],
    ["settings.frame", part2("settings").frame, settingsSizes()],
    ["choose.frame", (isObj(file.choose) ? file.choose : {}).frame, chooseSizes()]
  ].flatMap(([where2, frame, sizes]) => {
    try {
      if (frame) for (let { width, height, at } of sizes.slice(0, 8)) drawFrame(withBlends(frame, file.theme), { width, height }, at);
      return [];
    } catch (e) {
      return [{ rule: "frame", text: `${where2} can't be drawn: ${String(e)}` }];
    }
  });
}
var asSeen = (name2) => name2.toLowerCase().replace(/ /g, "").replace(/[i1]/g, "l").replace(/0/g, "o").replace(/5/g, "s").replace(/3/g, "e").replace(/4/g, "a").replace(/rn/g, "m").replace(/cl/g, "d"), TAKEN = [...Object.entries(LOOK_FILES).flatMap(([id, f]) => [id, String(f.name)]), "Text"].map(asSeen), mayBeName = (name2) => typeof name2 == "string" && name2.length <= 20 && /^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/.test(name2) && !TAKEN.includes(asSeen(name2)), DRAWINGS = Object.values(LOOK_FILES).map((f) => f.tuner.view);

// src/shared/look-link.ts
var PART = "look=";
function lookIn(word3) {
  let code = /#look=([A-Za-z0-9_-]+)/.exec(word3)?.[1];
  return code && !/[#&](v|notes)=/.test(word3) ? `#${PART}${code}` : null;
}
var MOST_CODE = Math.ceil((MOST_BYTES + 1024) * 4 / 3), PIECE = 512;
async function gather(from, most) {
  let reader = from.getReader(), pieces = [], size2 = 0;
  for (; ; ) {
    let { done, value } = await reader.read();
    if (done) break;
    if (size2 += value.length, size2 > most)
      return reader.cancel().catch(() => {
      }), null;
    pieces.push(value);
  }
  let all = new Uint8Array(size2), at = 0;
  for (let p of pieces)
    all.set(p, at), at += p.length;
  return all;
}
function stream(bytes) {
  let at = 0;
  return new ReadableStream({
    pull(to) {
      if (at >= bytes.length) {
        to.close();
        return;
      }
      to.enqueue(bytes.slice(at, at + PIECE)), at += PIECE;
    }
  }, { highWaterMark: 0 });
}
var CantUnpack = class extends Error {
};
async function unpackLook(link) {
  let hash = link.indexOf("#"), code = hash < 0 ? void 0 : link.slice(hash + 1).split("&").find((p) => p.startsWith(PART))?.slice(PART.length);
  if (!code || code.length > MOST_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let undo;
  try {
    undo = new DecompressionStream("deflate-raw");
  } catch (e) {
    throw new CantUnpack(String(e));
  }
  try {
    let bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), text2 = await gather(stream(bytes).pipeThrough(undo), MOST_BYTES);
    return text2 && new TextDecoder("utf-8", { fatal: !0, ignoreBOM: !0 }).decode(text2);
  } catch {
    return null;
  }
}

// src/shared/look-shelf.ts
var MOST_LOOKS = 20, FULL = `You already have ${MOST_LOOKS} added looks. Remove one in Settings to add another.`, CANT_OPEN = "This device can't open looks. Updating it may help.", NAMELESS = "Added look", isEntry = (e) => {
  let x = e;
  return typeof x == "object" && x !== null && typeof x.id == "string" && /^user:[0-9a-f]{16}$/.test(x.id) && typeof x.link == "string";
}, baseOf = (name2) => {
  let base = typeof name2 == "string" ? name2.replace(/ \((?:[2-9]|1\d|20)\)$/, "") : null;
  return mayBeName(base) ? base : null;
};
async function checked(link) {
  let answer = await reading(link);
  return await new Promise((go) => {
    setTimeout(go);
  }), answer;
}
async function reading(link) {
  try {
    let text2 = await unpackLook(link);
    if (text2 === null) return { reasons: [REASONS.notALook] };
    let read = await readLook(text2);
    return read.ok ? { look: read.look } : { reasons: read.reasons };
  } catch (e) {
    return { reasons: [e instanceof CantUnpack ? CANT_OPEN : REASONS.notALook] };
  }
}
var LookShelf = class {
  store;
  /** As stored: what this version doesn't know is kept as it is. */
  saved;
  /** The kept looks read on this visit. */
  read = /* @__PURE__ */ new Map();
  /** Looks opened from a link, until they are kept or another link is opened. */
  opened = /* @__PURE__ */ new Map();
  grade;
  /** `grade` is the place for the readability grade ((h) in the plan, not built): asked when a look is
   * opened and when it is kept. */
  constructor(store, grade = () => null) {
    this.store = store, this.grade = grade, this.saved = this.load() ?? [];
  }
  /** Every look kept, in the order they were added. */
  list() {
    return this.entries().map(({ id, name: name2 }) => {
      let r = this.read.get(id);
      return { id, name: name2, look: this.usable(id) ?? null, reasons: r && "reasons" in r ? r.reasons : [] };
    });
  }
  /** The Look menu: the built-in looks, then those kept. `off`: not read yet, or can't be used. */
  menu() {
    return [
      ...allLooks().filter((l) => l.builtIn).map(({ id, name: name2 }) => ({ id, name: name2, off: !1 })),
      ...this.list().map(({ id, name: name2, look: look2, reasons }) => ({ id, name: reasons.length ? `${name2} (can't be used)` : name2, off: !look2 }))
    ];
  }
  /** A look kept or opened, if it can be worn. */
  look(id) {
    return this.usable(id) ?? this.opened.get(id)?.look;
  }
  /** A kept look, read and of use. */
  usable(id) {
    let r = this.read.get(id);
    return r && "look" in r ? r.look : void 0;
  }
  /** Reads one kept look, so it can be worn. False if there is none under this id, or it can't be used. */
  async ready(id) {
    let entry = this.entries().find((e) => e.id === id);
    if (!entry) return !1;
    if (!this.read.has(id)) {
      let r = await checked(entry.link);
      if (this.read.has(id) || !this.entries().some((e) => e.id === id)) return this.usable(id) !== void 0;
      this.read.set(id, "reasons" in r ? r : r.look.id === id ? { look: registerLook(r.look) } : { reasons: [REASONS.notALook] });
    }
    return this.usable(id) !== void 0;
  }
  /** Reads every kept look not read yet, one after another. */
  async readRest() {
    for (let { id } of this.entries()) await this.ready(id);
  }
  /** Reads looks from their links, in order, to be looked at. Nothing is kept, and nothing changes until the
   * answer is called, which takes the place of the looks opened before: until then one on offer can still be used. */
  async open(links2) {
    let found = [];
    for (let link of links2) found.push({ link, read: await checked(link) });
    return () => this.take(found);
  }
  take(found) {
    for (let id of this.opened.keys()) this.usable(id) || forgetLook(id);
    this.opened.clear();
    let out = [], fresh = /* @__PURE__ */ new Set(), kept2 = new Set(this.entries().map((e) => e.id));
    for (let { link, read: r } of found) {
      if ("reasons" in r) {
        out.push(r);
        continue;
      }
      let { id } = r.look;
      if (!kept2.has(id) && !fresh.has(id) && kept2.size + fresh.size >= MOST_LOOKS) {
        out.push({ reasons: [FULL] });
        continue;
      }
      let look2 = this.look(id) ?? registerLook(r.look);
      look2.grade = this.grade(look2, "preview"), kept2.has(id) || fresh.add(id), this.opened.set(id, { look: look2, link }), out.push({ look: { id, name: look2.name } });
    }
    return out;
  }
  /** For each look opened, in order: the name it would be kept under, and whether it is kept already. One whose
   * name another look has is numbered, "Sunset (2)", as songs are. Writes nothing. */
  plan(ids) {
    let kept2 = this.entries().map(({ id, name: name2 }) => ({ id, name: name2 }));
    return ids.map((id) => {
      let same = kept2.find((k) => k.id === id);
      if (same) return { title: same.name, already: !0 };
      let name2 = this.look(id)?.name ?? "", taken = new Set(kept2.map((k) => k.name.toLowerCase())), title = name2;
      for (let n5 = 2; taken.has(title.toLowerCase()); n5++) title = `${name2} (${n5})`;
      return kept2.push({ id, name: title }), { title, already: !1 };
    });
  }
  /** Keeps the looks opened; one kept already keeps its place and name, and has its link again. False if they couldn't all be
   * kept for next time, or one is neither opened nor kept. */
  addMany(ids) {
    let wanted = [...new Set(ids)].filter((id) => this.opened.has(id)), known2 = ids.every((id) => this.opened.has(id) || this.entries().some((e) => e.id === id));
    if (!wanted.length) return known2;
    for (let id of wanted) {
      let { look: look2 } = this.opened.get(id);
      look2.grade = this.grade(look2, "save");
    }
    let room = !0, saved = this.change(() => {
      let fresh = wanted.filter((id) => !this.entries().some((e) => e.id === id)), fits = fresh.slice(0, Math.max(0, MOST_LOOKS - this.entries().length));
      room = fits.length === fresh.length;
      let names = this.plan(fits);
      return [...this.saved.map((e) => isEntry(e) && wanted.includes(e.id) ? { ...e, link: this.opened.get(e.id).link } : e), ...fits.map((id, i) => ({ id, name: names[i].title, link: this.opened.get(id).link }))];
    });
    for (let { id } of this.entries()) {
      let o = this.opened.get(id);
      o && (this.read.set(id, { look: o.look }), this.opened.delete(id));
    }
    return saved && room && known2;
  }
  /** Removes a look. It must not be worn any more. False if that couldn't be saved for next time. */
  remove(id) {
    let saved = this.change(() => this.saved.filter((e) => !isEntry(e) || e.id !== id));
    return this.read.delete(id), this.opened.delete(id), forgetLook(id), saved;
  }
  /** The looks kept, each once, and no more than may be: a longer list, which only another hand could have
   * made, would all be checked on every visit. The rest is left as stored. A name is the look's own, or that
   * numbered, whatever is stored. */
  entries() {
    let out = [], seen = /* @__PURE__ */ new Set();
    for (let e of this.saved) {
      if (out.length >= MOST_LOOKS) break;
      if (!isEntry(e) || seen.has(e.id)) continue;
      seen.add(e.id);
      let base = baseOf(e.name), own2 = this.usable(e.id)?.name;
      out.push({ id: e.id, name: base !== null && (own2 === void 0 || own2 === base) ? e.name : own2 ?? NAMELESS, link: e.link });
    }
    return out;
  }
  /** As the song library's: reads again first, in case another tab saved something, and never writes over
   * what can't be read. */
  change(make3) {
    let stored = this.load();
    if (!stored)
      return this.saved = make3(), !1;
    this.saved = stored, this.saved = make3();
    try {
      return this.store.write(JSON.stringify(this.saved)), !0;
    } catch {
      return !1;
    }
  }
  load() {
    try {
      let list3 = JSON.parse(this.store.read() ?? "[]");
      return Array.isArray(list3) ? list3 : null;
    } catch {
      return null;
    }
  }
};

// src/shared/settings.css
var settings_default5 = `/* Settings as a full view (docs/settings-view-plan.md): the whole screen, colours by the look's roles.
   One column, at most 720 px and centred; a phone on its side two columns (three with the testing rows),
   Done always on screen. Every target at least 44 px; a switch's whole row is its target. */
#settings.full{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;overflow:auto;background:var(--texture,none),var(--back);color:var(--ink);font:16px/21px var(--font)}
#settings.full::backdrop{background:var(--back)}
#settings.full::after{content:'';position:fixed;inset:0;pointer-events:none;background:var(--film)}
/* (Placed, so a look's art, drawn in the form, has the form's box: settings-art.ts.) */
#settings.full form{position:relative;width:min(100%,720px);min-height:100%;margin:0 auto;display:flex;flex-direction:column;gap:12px;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
#settings.full h2{margin:0 0 4px;font-size:30px;line-height:36px;color:var(--title);overflow-wrap:anywhere}
#settings.full :focus-visible{outline:3px solid var(--focus);outline-offset:2px}
#settings.full h2:focus-visible{outline:none}
#settings.full .menus,#settings.full .switches,#settings.full #testing,#settings.full #testing>div{display:flex;flex-direction:column;gap:8px}
/* A menu: its name at the left, its box at the right, 44% of the row; a name that can't fit goes above. */
#settings.full label{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-height:44px}
#settings.full label>span:first-of-type{flex:1 0 auto;max-width:100%}
#settings.full select{flex:0 0 44%;min-width:0;min-height:44px;margin-left:auto;padding:0 10px;font:inherit;background:var(--panel);color:var(--ink);border:1.5px solid var(--edge);border-radius:var(--pressRound)}
/* A switch: the whole row, off on the panel, on in good; its box drawn 44 px square. */
#settings.full .switch{flex-wrap:nowrap;gap:8px;padding-right:16px;background:var(--panel);color:var(--ink);outline:1.5px solid var(--edge);outline-offset:-1.5px;border-radius:var(--pressRound);cursor:pointer}
#settings.full .switch:has(input:checked){background:var(--good);color:var(--goodInk);outline-color:var(--good)}
#settings.full .switch input{appearance:none;-webkit-appearance:none;flex:none;width:44px;height:44px;margin:0;display:grid;place-items:center;color:inherit;background:none;border:0;border-radius:var(--pressRound);cursor:pointer}
#settings.full .switch input::before,#settings.full .switch input::after{content:'';grid-area:1/1}
#settings.full .switch input::before{width:22px;height:22px;box-sizing:border-box;border:2px solid currentColor;border-radius:5px}
#settings.full .switch input::after{width:6px;height:12px;box-sizing:border-box;border:solid currentColor;border-width:0 3px 3px 0;transform:translateY(-2px) rotate(45deg)}
#settings.full .switch input:not(:checked)::after{visibility:hidden}
/* On and Off (X7): written by the page, for the eye only; shown where the look asks (settings.onOff). */
#settings.full .switch .words{display:none;margin-left:auto}
:root[data-settings-on-off=shown] #settings.full .switch .words{display:block}
#settings.full .switch:has(input:checked) .off,#settings.full .switch:not(:has(input:checked)) .on{display:none}
#settings.full #testing>p:first-child,#settings.full #timing,#settings.full .privacy{margin:0;font-size:14px;color:var(--soft)}
#settings.full #testing>p:first-child{margin-top:4px}
#settings.full #timing:empty{display:none}
#settings.full .end{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px}
#settings.full .end a{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;color:var(--soft)}
#settings.full .end button{min-height:46px;padding:0 32px;font:inherit;font-weight:650;background:var(--accent);color:var(--goodInk);border:0;border-radius:var(--pressRound)}
/* A look from a link, looked at here: its two answers in Done's place, the one that keeps things as they are plain. */
#settings.full .end #lookNo{background:none;color:var(--ink);border:2px solid var(--faint)}
/* The looks added from links (added-looks.ts): one row until it is opened. */
#settings.full #addedLooks:empty{display:none}
#settings.full .added summary{padding:11px 0;cursor:pointer}
#settings.full .added ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
#settings.full .added li,#settings.full .added .confirm{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-height:44px}
#settings.full .added li>span:first-child{flex:1 1 0;min-width:0;overflow-wrap:anywhere}
#settings.full .added .confirm{flex:1}
#settings.full .added .confirm span,#settings.full .added .why{flex:1 1 100%;overflow-wrap:anywhere}
#settings.full .added .why{font-size:14px;color:var(--soft)}
#settings.full .added button{min-height:44px;padding:0 16px;font:inherit;background:var(--panel);color:var(--ink);border:1.5px solid var(--edge);border-radius:var(--pressRound)}
#settings.full .added .remove{border-color:var(--sharp)}
#settings.full .added .warning{margin:8px 0 0;color:var(--note)}
/* A phone on its side: menus at the left; the switches, Licenses, Done and the note at the right. With
   the testing rows, three columns: they go under the switches, and Licenses, Done and the note right. */
@media (max-height:500px){
  #settings.full form{width:100%;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto auto 1fr;grid-template-areas:"h h" "m s" "m e" "m n" "m .";gap:8px 28px;align-content:start;padding-top:max(8px,env(safe-area-inset-top));padding-bottom:max(8px,env(safe-area-inset-bottom))}
  /* The switches and the end columns as narrow as their words allow, the menus the rest: Terminal's
     typewriter face needs nearly all 844 px for "Check tuning after" beside its box. */
  #settings.full form:has(#testing:not([hidden])){grid-template-columns:minmax(0,1fr) min-content min-content;grid-template-areas:"h h h" "m s e" "m t n" "m t .";gap:8px 12px;padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right))}
  #settings.full h2{grid-area:h;margin:0;font-size:22px;line-height:26px}
  #settings.full .menus{grid-area:m}
  #settings.full .switches{grid-area:s}
  #settings.full #testing{grid-area:t}
  #settings.full #testing>p:first-child{margin-top:0}
  /* Smaller than 844 \xD7 390 the view may scroll; Done stays pinned on screen (Matt, 2026-12-19). */
  #settings.full .end{grid-area:e;align-self:start;margin:0;position:sticky;top:0;bottom:0;z-index:1;background:var(--back)}
  #settings.full .end button{padding:0 24px}
  #settings.full .privacy{grid-area:n}
}
/* Smaller phones on their side, with the testing rows: three columns don't fit, so two, Done pinned at
   the bottom while the rest scrolls clear of it (Matt, 2026-12-19). */
@media (max-height:500px) and (max-width:759px){
  #settings.full:has(#testing:not([hidden])){scroll-padding-bottom:56px}
  #settings.full form:has(#testing:not([hidden])){grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto auto auto auto 1fr;grid-template-areas:"h h" "m s" "m t" "m e" "m n" "m .";gap:8px 16px}
  #settings.full form:has(#testing:not([hidden])) .end{padding:4px 0}
}
/* Capped rows (Console; rules.md S.c.2 to S.c.9, its mock): the rail is the look's frame art (settings.json
   frame, settings-art.ts) and the caps here, all one 22 px column at the content's left. A menu row is one
   filled bar in its colour: the cap, 6 px of background, the label block, and the value pill set off by a
   4 px line of background. Switches indented past the rail, their cap in it; Licenses and Done pills. The
   heading and Done in the look's letters; the rest as every look has it. */
:root[data-settings-rows=capped] #settings.full h2{padding:0 0 18px 34px;font-size:40px;line-height:46px;text-transform:var(--settingsLetters,var(--letters))}
:root[data-settings-rows=capped] #settings.full .menus,:root[data-settings-rows=capped] #settings.full .switches{gap:14px}
:root[data-settings-rows=capped] #settings.full .menus>label,:root[data-settings-rows=capped] #settings.full #testing label:not(.switch){--row:var(--button1);position:relative;gap:0;padding-left:28px;color:var(--buttonInk);font-size:20px;background:28px 50%/calc(100% - 28px) calc(100% - 8px) no-repeat linear-gradient(var(--row),var(--row))}
:root[data-settings-rows=capped] #settings.full .menus>label:nth-child(2){--row:var(--trim3)}
:root[data-settings-rows=capped] #settings.full .menus>label:nth-child(3){--row:var(--button2)}
:root[data-settings-rows=capped] #settings.full .menus>label:nth-child(4){--row:var(--button3)}
:root[data-settings-rows=capped] #settings.full .menus>label:nth-child(5){--row:var(--trim2)}
:root[data-settings-rows=capped] #settings.full .menus>label::before,:root[data-settings-rows=capped] #settings.full #testing label:not(.switch)::before{content:'';position:absolute;left:0;top:4px;bottom:4px;width:22px;background:var(--row)}
:root[data-settings-rows=capped] #settings.full .menus>label>span:first-of-type,:root[data-settings-rows=capped] #settings.full #testing label:not(.switch)>span:first-of-type{padding-left:14px}
/* The value pill: its own filled down-triangle drawn after the words, set off by an even 4 px C of the
   background (the bar 4 px shorter at top and bottom, so they don't show), 44 px high inside it. */
:root[data-settings-rows=capped] #settings.full .menus select,:root[data-settings-rows=capped] #settings.full #testing select{flex-basis:calc(44% + 12px);appearance:none;-webkit-appearance:none;min-height:52px;padding:0 40px 0 18px;text-align:end;font-size:20px;color:var(--buttonInk);border:4px solid var(--back);border-right:0;border-radius:999px;
  background:conic-gradient(from -30deg at 50% 100%,var(--buttonInk) 60deg,transparent 0) calc(100% - 18px) 50%/14px 12px no-repeat,var(--row)}
/* A switch's whole row is its target (S.all.8): the pill is its fill, one cap's width in (S.c.6), past a
   clear border; its cap in the rail on ::before, its edge (and on, its glow) on ::after. */
:root[data-settings-rows=capped] #settings.full .switch{position:relative;isolation:isolate;min-height:48px;font-size:20px;border-left:34px solid transparent;background-clip:padding-box;outline:0}
:root[data-settings-rows=capped] #settings.full .switch::after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;border:1.5px solid var(--button1)}
:root[data-settings-rows=capped] #settings.full .switch:has(input:checked)::after{border-color:var(--good);filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--good))}
:root[data-settings-rows=capped] #settings.full .switch::before{content:'';position:absolute;left:-34px;top:0;bottom:0;width:22px;background:var(--button1)}
:root[data-settings-rows=capped] #settings.full .switch:has(input:checked)::before{background:var(--good)}
:root[data-settings-rows=capped] #settings.full .switch input{width:52px;border-right:4px solid var(--back);border-radius:0}
:root[data-settings-rows=capped] #settings.full .end{margin-top:14px}
:root[data-settings-rows=capped] #settings.full .end a{padding:0 24px;min-height:48px;border-radius:999px;background:var(--button2);color:var(--buttonInk);text-decoration:none;font-size:20px}
:root[data-settings-rows=capped] #settings.full .end button{min-height:48px;background:var(--button1);color:var(--buttonInk);border-radius:999px;font-size:20px;text-transform:var(--settingsLetters,var(--letters))}
:root[data-settings-rows=capped] #settings.full .end #lookNo{background:var(--button2);color:var(--buttonInk);border:0}
:root[data-settings-rows=capped] #settings.full .added{padding-left:34px;font-size:20px}
/* Upright, room for the rail's foot beside Licenses and the note. */
@media (min-height:501px){:root[data-settings-rows=capped] #settings.full .end,:root[data-settings-rows=capped] #settings.full .privacy{padding-left:34px}}
/* Not much over a phone's height (an iPad on its side, 820), or a phone held up: tighter, so everything, the testing rows too,
   fits without scrolling; every target still at least 44 px. */
@media (min-height:501px) and (max-height:900px),(min-height:501px) and (max-width:599px){
  :root[data-settings-rows=capped] #settings.full form{gap:8px}
  :root[data-settings-rows=capped] #settings.full h2{padding-bottom:14px;font-size:34px;line-height:40px}
  :root[data-settings-rows=capped] #settings.full .menus,:root[data-settings-rows=capped] #settings.full .switches,:root[data-settings-rows=capped] #settings.full #testing>div{gap:4px}
  :root[data-settings-rows=capped] #settings.full .switch,:root[data-settings-rows=capped] #settings.full .end a,:root[data-settings-rows=capped] #settings.full .end button{min-height:44px}
  :root[data-settings-rows=capped] #settings.full .end{margin-top:4px}
}
/* A phone on its side: closer together, so the six menus fit with nothing to scroll (S.all.13). */
@media (max-height:500px){
  :root[data-settings-rows=capped] #settings.full h2{padding-bottom:12px;font-size:28px;line-height:32px}
  :root[data-settings-rows=capped] #settings.full .menus,:root[data-settings-rows=capped] #settings.full .switches{gap:1px}
}
`;

// src/shared/settings.ts
function addSettings(gear, sheet, looks, current, use) {
  if (sheet.classList.contains("full") && !document.getElementById("settings-style")) {
    let style = document.createElement("style");
    style.id = "settings-style", style.textContent = settings_default5, document.head.append(style);
  }
  let menu2 = sheet.querySelector("#look"), previewing = !1, fill = () => {
    menu2.replaceChildren(...looks.map((look2) => {
      let o = new Option(look2.name, look2.id);
      return look2.off && (o.disabled = !0), o;
    })), menu2.value = current;
  };
  fill(), menu2.onchange = () => {
    current = menu2.value, use(menu2.value);
  };
  let opener = null;
  gear.onclick = () => {
    let was = document.activeElement;
    opener = was instanceof HTMLElement && was !== document.body ? was : gear, sheet.showModal(), menu2.focus();
  }, sheet.addEventListener("close", () => {
    let now3 = document.activeElement;
    (!now3 || now3 === document.body || sheet.contains(now3)) && opener?.checkVisibility() && opener.focus();
  }), sheet.classList.contains("full") || (sheet.onclick = (e) => {
    e.target === sheet && sheet.close();
  });
  let part2 = (selector) => sheet.querySelector(selector), heading = null;
  return {
    looks(list3, now3) {
      looks = list3, current = now3, previewing || fill();
    },
    preview(look2, answers) {
      if (!look2 && !previewing) return;
      previewing = look2 !== null;
      let title = part2("h2"), no = part2("#lookNo"), yes = part2("#lookYes");
      heading ??= title.textContent, title.textContent = look2 ? `${look2.already ? "Look" : "New look"}: ${look2.name}` : heading;
      for (let s of [".menus", ".switches", "#testing"]) {
        let p = part2(s);
        p && (p.inert = previewing);
      }
      for (let s of [".end a", ".end button"]) part2(s).hidden = previewing;
      if (no.hidden = yes.hidden = !previewing, !look2) {
        fill(), opener = null, sheet.close();
        return;
      }
      menu2.replaceChildren(new Option(look2.name, "")), menu2.value = "", no.onclick = () => answers.notNow(), yes.onclick = () => answers.use(), sheet.open || (opener = null, sheet.showModal()), title.tabIndex = -1, title.focus();
    }
  };
}

// src/shared/sound-gaps.ts
var SLIP = 0.02, ClockWatch = class {
  second = -1 / 0;
  soonest = 1 / 0;
  usual = null;
  moved = null;
  /** `sound` seconds of sound had arrived by `now`. Returns the seconds lost (below 0: put in twice), once sure. */
  arrived(sound, now3) {
    let slip = null;
    return now3 - this.second >= 1 && (this.soonest < 1 / 0 && (slip = this.close(this.soonest)), this.second = now3, this.soonest = 1 / 0), this.soonest = Math.min(this.soonest, now3 - sound), slip;
  }
  close(soonest) {
    if (this.usual === null || Math.abs(soonest - this.usual) < SLIP)
      return this.usual = soonest, this.moved = null, null;
    if (this.moved === null || Math.sign(this.moved - this.usual) !== Math.sign(soonest - this.usual))
      return this.moved = soonest, null;
    let slip = (soonest < this.usual ? Math.max : Math.min)(this.moved, soonest) - this.usual;
    return this.usual = soonest, this.moved = null, slip;
  }
}, SAME = 4, NONE2 = { ten: 0, twenty: 0, other: 0, longest: 0, quiet: 0 }, BESIDE = 2, SoundGaps = class {
  now;
  rate = 0;
  samples = 0;
  clock = new ClockWatch();
  counts = { ...NONE2 };
  last = null;
  stats = () => {
  };
  dropped = null;
  /** `now` in seconds. */
  constructor(now3) {
    this.now = now3;
  }
  /** A microphone opened, at this rate. */
  opened(rate, stats = () => {
  }) {
    this.rate = rate, this.stats = stats, this.dropped = this.droppedNow(), this.restart();
  }
  /** The sound stopped or came back (a call, Siri): the clock starts again. */
  interrupted() {
    this.restart();
  }
  /** This much sound arrived. */
  arrived(samples) {
    if (!this.rate) return;
    this.samples += samples;
    let slip = this.clock.arrived(this.samples / this.rate, this.now());
    slip !== null && this.add("clock", Math.abs(slip));
  }
  found({ kind: kind3, samples, live }) {
    let buffer = Math.round(this.rate / 100), long = (n5) => kind3 === "silent" && samples >= n5 * buffer && samples <= n5 * buffer + BESIDE;
    this.add("blocks", samples / this.rate, live ? long(1) ? "ten" : long(2) ? "twenty" : "other" : "quiet");
  }
  songBegan() {
    this.counts = { ...NONE2 }, this.last = null;
  }
  /** Since the song began. Null until a microphone opens. */
  read() {
    if (!this.rate) return null;
    let dropped = this.droppedNow();
    return dropped !== null && this.dropped !== null && dropped > this.dropped && this.add("track", (dropped - this.dropped) / this.rate), this.dropped = dropped, { ...this.counts };
  }
  restart() {
    this.samples = 0, this.clock = new ClockWatch();
  }
  droppedNow() {
    let { totalFrames, deliveredFrames } = this.stats() ?? {};
    return totalFrames === void 0 || deliveredFrames === void 0 ? null : totalFrames - deliveredFrames;
  }
  /** Seen again another way soon after is the same gap. */
  add(how, seconds2, what = "other") {
    let at = this.now(), again = this.last && this.last.how !== how && at - this.last.at < SAME;
    again || (this.counts[what]++, what === "other" && (this.counts.longest = Math.max(this.counts.longest, seconds2 * 1e3))), this.last = { how: again ? this.last.how : how, at };
  }
};

// src/shared/stay-awake.ts
var StayAwake = class {
  screen;
  lock = null;
  asking = !1;
  until = -1 / 0;
  askAgainAt = -1 / 0;
  constructor(screen) {
    this.screen = screen;
  }
  /** Call often. Browsers drop the lock when the page is hidden, so this also gets it back. */
  update(heard, now3) {
    if (heard && (this.until = now3 + 3e5), now3 >= this.until) {
      let old = this.lock;
      this.lock = null, old?.release().catch(() => {
      });
    } else !this.lock && !this.asking && now3 >= this.askAgainAt && this.ask(now3);
  }
  async ask(now3) {
    if (this.screen) {
      this.asking = !0;
      try {
        let lock = await this.screen.request("screen");
        lock.addEventListener("release", () => {
          this.lock === lock && (this.lock = null);
        }), this.lock = lock;
      } catch {
        this.askAgainAt = now3 + 5e3;
      }
      this.asking = !1;
    }
  }
};

// src/shared/tunings.ts
function tuned(instrument) {
  return instrument.tunings?.length ? instrument.tunings.map((t) => ({ ...instrument, strings: t.strings, tuning: { name: t.name }, heads: instrument.heads.map((h) => ({ ...h })) })) : [{ ...instrument }];
}
var allTuned = (instruments3) => instruments3.flatMap((i) => tuned(i));
function findTuned(all, instrument, tuning) {
  let mine = all.filter((i) => i.name.toLowerCase() === instrument.toLowerCase());
  return mine.find((i) => i.tuning?.name === tuning) ?? mine[0] ?? null;
}

// src/shared/voice.ts
var RANGES = {
  decay: [0.3, 6],
  bright: [0.05, 1],
  highFade: [0, 1],
  pick: [0.05, 0.5],
  level: [0.05, 0.8]
}, BODY = { most: 3, hz: [50, 1e3], db: [0, 12] }, PLAIN2 = { kind: "string", decay: 2.5, bright: 0.5, highFade: 0.7, pick: 0.2, level: 0.5, body: [] }, within2 = (value, [low, high], usual) => typeof value == "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : usual;
function voiceFrom(data) {
  let d = data && typeof data == "object" ? data : {};
  if (d.kind !== void 0 && d.kind !== "string") return { ...PLAIN2 };
  let body = (Array.isArray(d.body) ? d.body : []).filter((b) => !!b && typeof b == "object").slice(0, BODY.most).map((b) => ({ hz: within2(b.hz, BODY.hz, 100), db: within2(b.db, BODY.db, 0) })), number = (name2) => within2(d[name2], RANGES[name2], PLAIN2[name2]);
  return { kind: "string", decay: number("decay"), bright: number("bright"), highFade: number("highFade"), pick: number("pick"), level: number("level"), body };
}

// src/shared/wear.ts
var FUNCTIONS3 = ["var", "calc", "linear-gradient", "repeating-linear-gradient", "radial-gradient"], plainValue = (v) => typeof v == "string" && /^[\w #%.,()'"+*/-]+$/.test(v) && !v.includes("/*") && [...v.matchAll(/([\w-]*) *\(/g)].every(([, name2]) => name2 === "" || FUNCTIONS3.includes(name2));
function wear(theme, on = document.documentElement, kinds = sectionKinds()) {
  let values = theme;
  for (let [what, value] of Object.entries(values)) if (!/^[a-z]\w*$/i.test(what) || !plainValue(value)) throw new Error(`not worn: ${what} ${String(value).slice(0, 40)}`);
  for (let [what, value] of Object.entries(values)) on.style.setProperty(`--${what}`, value);
  for (let what of [...sectionNames(), ...MORE_KEYS]) Object.hasOwn(values, what) || on.style.removeProperty(`--${what}`);
  for (let kind3 of KINDS2) on.dataset[kind3] = theme[kind3];
  for (let kind3 of kinds) values[kind3] === void 0 ? delete on.dataset[kind3] : on.dataset[kind3] = values[kind3];
}

// src/tuner/octave.ts
var centsBetween = (hz5, reference) => 1200 * Math.log2(hz5 / reference);
function strungAs(chosen, requested, cents, others) {
  let target = chosen.strings[requested].hz, heard = target * 2 ** (cents / 1200);
  return others.find((o) => {
    let there = o.strings[requested]?.hz;
    return !o.tuning || there === void 0 || Math.abs(centsBetween(there, target)) < 100 ? !1 : Math.abs(centsBetween(heard, there)) <= (there < target ? 250 : 50);
  })?.tuning.name ?? null;
}

// src/tuner/controller.ts
var WHY2 = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "noMicrophone" }, beginning = () => ({ requested: 0, done: [], phase: "tuning" }), checkBeginning = () => ({ requested: 0, done: [], phase: "checking" }), NOTICE_HOLD = 1e3, Controller2 = class {
  parts;
  publish;
  choices;
  choice;
  progress = beginning();
  mode = "tune";
  heard = null;
  news = null;
  listening = "no";
  /** The string being tuned, heard where another tuning has it; until it is heard otherwise. */
  strung = null;
  /** When the notice last fired. */
  strungAt = 0;
  /** The tuning last in use, kept while on an instrument with only one, such as a guitar. */
  lastTuning;
  problem = "notStarted";
  /** Zero until the core has been started. */
  rate = 0;
  microphone;
  constructor(parts, publish) {
    this.parts = parts, this.publish = publish, this.choices = allTuned(parts.instruments).flatMap((instrument) => instrument.heads.map((head) => ({ instrument, head }))), this.lastTuning = parts.tuningName ?? null, this.choice = this.find(parts.headName, this.lastTuning), parts.headName && this.choice.head.name !== parts.headName && this.choice.head.formerly?.includes(parts.headName) && parts.remember(this.choice.head.name, this.tuning()), this.microphone = new Listening(
      (interrupted) => parts.openMicrophone((s) => this.hear(s), interrupted),
      (status, mic2, error) => {
        status === "starting" ? this.listening = "starting" : status === "on" ? this.listenAt(mic2.rate) : status === "off" ? (this.listening = "no", this.heard = null) : (this.listening = "no", this.heard = null, this.problem = status === "interrupted" ? "microphoneStopped" : WHY2[error.name] ?? "microphoneFailed"), this.send();
      }
    ), this.send();
  }
  start() {
    this.microphone.start();
  }
  /** Lets go of the microphone until the next `start`, as when a check ends. */
  release() {
    this.microphone.stop();
  }
  pageHidden() {
    this.microphone.hide();
  }
  pageShown() {
    this.microphone.see();
  }
  /** Generated sound instead of a microphone: call this, then `hear`. */
  startWithoutMicrophone(rate) {
    this.listenAt(rate), this.send();
  }
  startOver() {
    this.rate && this.parts.core.startOver(), this.mode = "tune", this.progress = beginning(), this.heard = this.news = this.strung = null, this.send();
  }
  /** Shows the check's start at once, so an earlier check's "finished" isn't reported again. */
  startCheck() {
    this.rate && this.parts.core.startCheck(), this.mode = "check", this.progress = checkBeginning(), this.heard = this.news = this.strung = null, this.send();
  }
  chooseString(string) {
    this.rate && this.parts.core.request(string), this.moveTo({ ...this.progress, requested: string }), this.send();
  }
  chooseHead(name2, tuning) {
    this.change(this.find(name2, tuning === void 0 ? this.tuning() ?? this.lastTuning : tuning)), this.send();
  }
  chooseTuning(name2) {
    this.change(this.find(this.choice.head.name, name2)), this.send();
  }
  /** To another head, tuning or both. Changing only the head keeps what has been tuned. Another
   * tuning is another instrument, so the core starts again. */
  change(choice) {
    let old = this.choice.instrument;
    this.choice = choice, this.lastTuning = this.tuning() ?? this.lastTuning, this.parts.remember(choice.head.name, this.tuning()), choice.instrument !== old && (this.progress = this.mode === "check" ? checkBeginning() : beginning(), this.heard = this.news = this.strung = null, this.rate && this.startCore(this.rate));
  }
  hear(sound) {
    if (this.listening !== "yes") return;
    this.parts.recorder?.sound(sound);
    let result = this.parts.core.push(sound);
    if (!result) return;
    let { state, progress } = result, old = this.progress, at = this.parts.now(), passed = progress.done.some((d, i) => d && !old.done[i]);
    if (this.parts.stayAwake(state.kind !== "notSure" || passed), this.parts.recorder?.state(progress.requested, state), progress.requested !== old.requested && (this.moveTo(progress), progress.phase === "tuning" && (old.phase === "checking" ? this.news = { kind: "slipped", string: progress.requested, at } : old.phase === "tuning" && progress.done[old.requested] && (this.news = { kind: "inTune", string: old.requested, at }))), this.progress = progress, state.kind !== "notSure") {
      let { instrument } = this.choice, tuning = strungAs(instrument, progress.requested, state.cents, this.tunings().filter((i) => i !== instrument));
      tuning ? (this.strung = { tuning, set: this.tuning() }, this.strungAt = at) : this.strung && at - this.strungAt >= NOTICE_HOLD && (this.strung = null), this.heard = this.strung ? null : { reading: state, at };
    }
    this.send();
  }
  /** The chosen instrument in each of its tunings. */
  tunings() {
    return [...new Set(this.choices.map((c) => c.instrument))].filter((i) => i.name === this.choice.instrument.name);
  }
  moveTo(progress) {
    progress.requested !== this.progress.requested && (this.heard = this.news = this.strung = null), this.progress = progress;
  }
  listenAt(rate) {
    this.listening = "yes", this.problem = null, rate !== this.rate && this.startCore(rate), this.parts.stayAwake(!0);
  }
  startCore(rate) {
    this.rate = rate, this.mode === "check" && (this.progress = checkBeginning(), this.heard = this.news = null), this.parts.core.start(this.choice.instrument, rate), this.parts.core.request(this.progress.requested), this.mode === "check" && this.parts.core.startCheck();
  }
  /** By head, or a name it had before, and tuning; a missing or unknown tuning is the instrument's first. */
  find(name2, tuning) {
    let inTuning = (cs) => cs.find((c) => c.instrument.tuning?.name === tuning) ?? cs[0];
    return inTuning(this.choices.filter((c) => c.head.name === name2)) ?? inTuning(this.choices.filter((c) => name2 !== null && c.head.formerly?.includes(name2))) ?? this.choices[0];
  }
  tuning() {
    return this.choice.instrument.tuning?.name ?? null;
  }
  send() {
    let now3 = this.parts.now(), { heard, news, progress } = this;
    this.publish({
      ...this.choice,
      headNames: [...new Set(this.choices.map((c) => c.head.name))],
      progress,
      tunings: this.tunings().flatMap((i) => i.tuning ? [i.tuning.name] : []),
      heard: heard && { reading: heard.reading, msAgo: now3 - heard.at },
      news: news && { kind: news.kind, string: news.string, msAgo: now3 - news.at },
      listening: this.listening,
      problem: this.problem,
      canStartOver: progress.phase !== "tuning" || progress.done.includes(!0),
      mode: this.mode,
      strungAs: this.strung,
      lowGOffered: this.parts.lowGOffered?.() ?? !0
    });
  }
};

// src/tuner/core.ts
var Core = class _Core {
  wasm;
  constructor(wasm) {
    this.wasm = wasm;
  }
  static async load(bytes) {
    let module = await WebAssembly.compile(bytes), instance = await WebAssembly.instantiate(module, {});
    return new _Core(instance.exports);
  }
  start(instrument, rate) {
    let json = new TextEncoder().encode(JSON.stringify(instrument)), at = this.wasm.input_ptr();
    if (new Uint8Array(this.wasm.memory.buffer, at, json.length).set(json), !this.wasm.start(json.length, rate)) throw new Error("The instrument file could not be read");
  }
  request(string) {
    this.wasm.request(string);
  }
  startOver() {
    this.wasm.start_over();
  }
  startCheck() {
    this.wasm.start_check();
  }
  push(sound) {
    let at = this.wasm.input_ptr();
    new Float32Array(this.wasm.memory.buffer, at, sound.length).set(sound);
    let length = this.wasm.push(sound.length);
    if (!length) return null;
    let from = this.wasm.output_ptr(), bytes = new Uint8Array(this.wasm.memory.buffer, from, length);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
};

// src/shared/instrument-drawing.ts
var OUTLINES = {
  open: "M130 300C129 282 122 271 112 262Q109 259 109 255L99 59Q99 52 106 52C142 49 152 33 180 33C208 33 218 49 254 52Q261 52 261 59L251 255Q251 259 248 262C238 271 231 282 230 300",
  crown: "M130 300C130 268 106 262 105 240L98 62Q98 54 108 54C140 54 160 46 172 37Q180 32 188 37C200 46 220 54 252 54Q262 54 262 62L255 240C254 262 230 268 230 300",
  inline: "M130 300C130 278 104 278 112 256L187 47C198 8 258 6 264 50C267 80 238 84 236 108C234 146 258 190 257 226C256 250 230 256 230 300"
}, NECK_EDGES = "M130 300L124 560M230 300L236 560", NECK = "M130 300L124 560H236L230 300Z", halfNeck = (y) => 50 + 6 * (y - 300) / 260, FRETS = [352, 402, 449, 494, 536], DOT = { x: 180, y: 515 }, fretLine = (y, dy = 0) => {
  let w = halfNeck(y);
  return `M${180 - w} ${y + dy}H${180 + w}`;
}, FRET_LINES = FRETS.map((y) => fretLine(y)).join(""), nutBox = (thick, spare = 2) => `x="${180 - 100 / 2 - spare}" y="${300 - thick / 2}" width="${100 + 2 * spare}" height="${thick}"`;
function layout(strings2, head) {
  let n5 = strings2;
  return Array.from({ length: n5 }, (_, i) => {
    let nutX = 138 + 84 * i / (n5 - 1), endX = 133 + 94 * i / (n5 - 1);
    if (head.shape === "inline") {
      let postX2 = 143 + 69 * i / (n5 - 1), postY2 = 238 - 192 * i / (n5 - 1);
      return { postX: postX2, postY: postY2, postRadius: 8, stringX: postX2, pegX: postX2 - 49, pegY: postY2 - 17.6, pegAngle: 19.8, nutX, endX, side: "left" };
    }
    let left = head.left.includes(i), side2 = left ? head.left : head.right, up = side2.indexOf(i), open = head.shape === "open", postX = open ? 134 - up : 126 + 4 * up, pegX = open ? 82 - 2.7 * up : 74, postY = open ? 232 - 63 * up : 205 - 95 * up, mirror = (x) => left ? x : 360 - x;
    return { postX: mirror(postX), postY, postRadius: 11, stringX: mirror(postX + (open ? 6 : 0)), pegX: mirror(pegX), pegY: postY, pegAngle: left ? 0 : 180, nutX, endX, side: left ? "left" : "right" };
  });
}
var stringLine = (p) => `M${p.stringX} ${p.postY}L${p.nutX} 300L${p.endX} 560`, headParts = (strings2, head) => ({ outline: OUTLINES[head.shape], places: layout(strings2, head) });

// src/tuner/drawing.ts
var PAINTS = [
  "back",
  "panel",
  "shadow",
  "ink",
  "soft",
  "quiet",
  "bright",
  "core",
  "line",
  "faint",
  "edge",
  "accent",
  "focus",
  "noteInk",
  "goodInk",
  "trim",
  "trim2",
  "trim3",
  "wash1",
  "wash2",
  "gridColour"
], PLATFORM_COLOURS = ["now", "hot", "tuned", "asking"], TINTS = ["tint1", "tint2", "tint3"], LINES_OF = ["head", "neck", "headAndNeck", "neckShape", "headAndNeckShape", "frets", "nut", "string"], STYLES = ["twoDigits", "brackets"], ALIGNS = ["start", "middle", "end", "in", "out"], MARGINS = ["page", "header", "advice", "stage", "footer"], HEADERS = ["stack", "under", "sides", "bar"], FOOTERS = ["stack", "row"], ADVICE = ["middle", "end"], PANELS = ["menu", "string", "advice", "footer"];
var MOVING = ["needle", "away"], FRAME_PARTS = ["header", "count", "menu", "string", "advice", "stage", "footer", "caption", "buttons"];

// src/tuner/views/screen.ts
var PAGE_SLOTS = ["caption", "advice", "count", "string", "strung"], FACT_SLOTS = ["note", "heardNote", "reading", "age", "cents", "heardHz", "targetHz"], GAUGE_SLOTS = ["gaugeName", "low", "lowQuarter", "middle", "highQuarter", "high", "doubt"], TONES = ["idle", "flat", "sharp", "inTune", "checkPeg"], MARKS = [
  ...TONES,
  /** A note sounds now. */
  "live",
  /** There is a reading, sounding or faded; and which way it was, which stays after it fades. */
  "read",
  "readFlat",
  "readSharp",
  "readInTune",
  /** What was heard is a peg that needs checking, sounding or faded: for how its words are written. */
  "pegAsked",
  /** The reading is past the gauge's end. */
  "below",
  "above",
  /** The note heard is another than the one wanted, its octave counted. Only for the note heard to wait for (check.ts). */
  "anotherNote",
  /** The side of the neck the chosen string's peg is on. */
  "left",
  "right",
  "problem",
  "checking",
  "finished"
], STRING_MARKS = ["chosen", "done", "suspected"];

// src/tuner/check.ts
var MOST = {
  shapes: 800,
  nested: 4,
  repeat: 40,
  cents: 24,
  commands: 60,
  layers: 40,
  paints: 80,
  colours: 60,
  glowCost: 30,
  glowsEach: 4,
  glowSize: 2,
  rules: 12,
  tests: 6,
  rise: 0.3,
  linger: 1,
  far: 4e3,
  depth: 24,
  values: 2e4,
  text: 200,
  width: 20,
  pulses: 3
}, LEAST = { pulse: 0.4, alpha: 0.5, size: 6 }, HEADS = [
  [6, { shape: "open", left: [2, 1, 0], right: [3, 4, 5] }],
  [6, { shape: "crown", left: [2, 1, 0], right: [3, 4, 5] }],
  [6, { shape: "inline", left: [0, 1, 2, 3, 4, 5], right: [] }],
  [4, { shape: "open", left: [1, 0], right: [2, 3] }],
  [4, { shape: "crown", left: [1, 0], right: [2, 3] }],
  [4, { shape: "inline", left: [0, 1, 2, 3], right: [] }]
], heads = [], strings = [];
for (let [n5, head] of HEADS) {
  let places2 = layout(n5, head), all = {
    centre: 180,
    "nut.y": 300,
    "end.y": 560,
    strings: n5,
    crown: head.shape === "crown" ? 1 : 0,
    inline: head.shape === "inline" ? 1 : 0,
    "posts.top": Math.min(...places2.map((p) => p.postY)),
    "posts.left": Math.min(...places2.map((p) => p.postX)),
    band: Math.sqrt(3 / 100)
  };
  heads.push(all), places2.forEach((p, i) => strings.push({
    ...all,
    i,
    "post.x": p.postX,
    "post.y": p.postY,
    "post.r": p.postRadius,
    "string.x": p.stringX,
    "peg.x": p.pegX,
    "peg.y": p.pegY,
    "peg.angle": p.pegAngle,
    "nut.x": p.nutX,
    "end.x": p.endX,
    side: p.side === "left" ? -1 : 1,
    octaves: 3 * i / (n5 - 1)
  }));
}
var times = (envs, more) => envs.flatMap((e) => more.map((m) => ({ ...e, ...m }))), SIDES = [{ d: -1 }, { d: 1 }], SCREEN = { rects: FRAME_PARTS, bare: ["W", "H"], sizes: () => [[360, 640], [412, 785], [820, 1180], [1180, 820], [844, 390]].map(([width, height]) => {
  let none2 = width === 360, upright = height >= width, x = upright ? 8 : width * 0.55, w = width - x - 8, r = (y, tall, from = x, wide = w) => ({ x: from, y, width: wide, height: tall });
  return { width, height, at: {
    shape: upright ? "upright" : height < 600 ? "sideways" : "wide",
    header: r(8, 80),
    count: r(8, 18),
    menu: r(30, 40, x, none2 ? 0 : w),
    string: r(30, 40, x + w - 60, none2 ? 0 : 60),
    advice: r(92, 24, x, none2 ? 0 : w),
    stage: upright ? r(120, height - 230) : r(8, height - 16, 8, x - 16),
    footer: r(height - 105, 97),
    caption: r(height - 100, 44),
    buttons: r(height - 50, 40)
  } };
}) };
function plain2(value) {
  let todo = [[value, "", 0]], found = [], count3 = 0;
  for (; todo.length; ) {
    let [v, path2, depth2] = todo.pop();
    if (++count3 > MOST.values) return [`more than ${MOST.values} values`];
    if (depth2 > MOST.depth) return [`${path2.slice(0, 80)}: nested too deep`];
    if (typeof v == "number" && !Number.isFinite(v) && found.push(`${path2} is not a finite number`), typeof v == "string" && v.length > MOST.text && found.push(`${path2} is longer than ${MOST.text} letters`), typeof v == "object" && v !== null) for (let [k, x] of Object.entries(v)) todo.push([x, path2 ? `${path2}.${k}` : k, depth2 + 1]);
  }
  return found;
}
function checkDrawing(value, { pending = !1 } = {}) {
  let first = plain2(value);
  if (first.length) return first;
  let problems = /* @__PURE__ */ new Set(), say2 = (text2) => {
    problems.add(text2);
  }, keys = (o, path2, needs, may = []) => {
    if (!isObj(o))
      return say2(`${path2 || "the drawing"} is not a set of fields`), !1;
    for (let k of Object.keys(o)) !needs.includes(k) && !may.includes(k) && say2(`${path2}: unknown key ${JSON.stringify(k)}`);
    for (let k of needs) own(o, k) || say2(`${path2 ? path2 + "." : ""}${k} is missing`);
    return !0;
  }, list3 = (v, path2, most, least = 0) => Array.isArray(v) ? ((v.length > most || v.length < least) && say2(`${path2} has ${v.length}, not ${least} to ${most}`), v.slice(0, most)) : (say2(`${path2} is not a list`), []), between = (v, low, high, path2) => {
    (typeof v != "number" || v < low || v > high) && say2(`${path2} ${show(v)} is not ${low} to ${high}`);
  }, oneOf = (v, of, path2) => {
    (typeof v != "string" || !of.includes(v)) && say2(`${path2} ${show(v)} is not one of ${of.join(", ")}`);
  }, yes = (v, path2) => {
    typeof v != "boolean" && say2(`${path2} is not true or false`);
  }, some = (o, path2, of) => {
    for (let [k, f] of Object.entries(of)) own(o, k) && f(o[k], `${path2}.${k}`);
  }, num2 = (v, at, path2, low = -MOST.far, high = MOST.far, why = "too far") => {
    if (typeof v == "number") {
      (v < low || v > high) && say2(`${path2} ${show(v)} is ${why}`);
      return;
    }
    if (typeof v != "string") {
      say2(`${path2} ${show(v)} is not a number or a sum`);
      return;
    }
    try {
      let e = parseExpr(v), unknown = namesIn(e).filter((n5) => !own(at.envs[0], n5));
      if (unknown.length) {
        say2(`${path2}: unknown name "${unknown[0]}" here`);
        return;
      }
      for (let env of at.envs) {
        let r = evaluate(e, (n5) => env[n5]);
        if (!(r >= low && r <= high)) {
          say2(`${path2} ${show(v)} is ${why}`);
          return;
        }
      }
    } catch (e) {
      say2(`${path2}: ${e.message}`);
    }
  }, tests = (v, at, path2) => {
    let must = [];
    for (let t of list3(v, path2, MOST.tests, 1)) {
      if (typeof t != "string") {
        say2(`${path2} ${show(t)} is not a mark`);
        continue;
      }
      if (/[<>]/.test(t)) {
        try {
          for (let n5 of namesIn(parseComparison(t))) !own(at.envs[0], n5) && !MOVING.includes(n5) && say2(`${path2}: unknown name "${n5}" here`);
        } catch (e) {
          say2(`${path2}: ${e.message}`);
        }
        continue;
      }
      let m = t.replace(/^not /, "");
      m === "anotherNote" && path2 !== "gauge.words.heardNote.when" && say2(`${path2}: ${show(m)} is only for the note heard to wait for`), MARKS.includes(m) ? m === t && must.push(m) : [...STRING_MARKS, "focused"].includes(m) ? at.string ? m === t && must.push(m) : say2(`${path2}: ${show(m)} is a string's, so only in a layer per string`) : say2(`${path2}: no mark ${show(m)}`);
    }
    return must;
  };
  if (!keys(value, "", ["tones", "timing", "paints", "picture", "gauge", "page", "frame"], ["colours", "tints", "gradients", "arrange", "buttons", "margins", "panels", "backdrop"])) return [...problems];
  let made = new Map([...PAINTS, "none"].map((c) => [c, /* @__PURE__ */ new Set()]));
  for (let c of PLATFORM_COLOURS) made.set(c, /* @__PURE__ */ new Set([c]));
  let plainName = (n5, path2) => /^[a-z][a-zA-Z0-9]{0,29}$/.test(n5) ? !0 : (say2(`${path2} ${show(n5)} is not a plain name`), !1), taken = (n5, path2) => made.has(n5) || COLOURS.includes(n5) || n5 === "transparent" || TINTS.includes(n5) ? (say2(`${path2} ${show(n5)} is taken`), !0) : !1, holds3 = (c, path2, more = []) => {
    if (typeof c == "string" && more.includes(c)) return /* @__PURE__ */ new Set([c]);
    let got = typeof c == "string" ? made.get(c) : void 0;
    return got || say2(`${path2} ${show(c)} is ${typeof c == "string" && MEANING.includes(c) ? "a meaning colour: use now, hot, tuned or asking" : "not a colour a drawing may use"}`), got ?? /* @__PURE__ */ new Set();
  };
  if (own(value, "tints") && keys(value.tints, "tints", [], TINTS)) for (let [n5, t] of Object.entries(value.tints))
    keys(t, `tints.${n5}`, ["as", "pending"]) && (oneOf(t.as, MEANING, `tints.${n5}.as`), (typeof t.pending != "string" || t.pending.trim().length < 10) && say2(`tints.${n5}.pending doesn't say what is waited for`), pending || say2(`tints.${n5} is pending a decision, so not for this look`), made.set(n5, /* @__PURE__ */ new Set(["tint"])));
  if (own(value, "colours")) {
    if (!isObj(value.colours)) say2("colours is not a set of mixes");
    else for (let [n5, m] of Object.entries(value.colours).slice(0, MOST.colours + 1)) {
      let path2 = `colours.${n5}`;
      !plainName(n5, "colours") || taken(n5, "colours") || !keys(m, path2, ["of", "into", "part"]) || (between(m.part, 0, 100, `${path2}.part`), made.set(n5, /* @__PURE__ */ new Set([...holds3(m.of, `${path2}.of`, ["note"]), ...holds3(m.into, `${path2}.into`, ["note", "transparent"])])), (m.of === "none" || m.into === "none") && say2(`${path2} mixes none`));
    }
    isObj(value.colours) && Object.keys(value.colours).length > MOST.colours && say2(`more than ${MOST.colours} colours`);
  }
  let gradients = /* @__PURE__ */ new Set();
  if (own(value, "gradients"))
    if (!isObj(value.gradients)) say2("gradients is not a set of gradients");
    else for (let [n5, g] of Object.entries(value.gradients).slice(0, 12)) {
      let path2 = `gradients.${n5}`, inside = /* @__PURE__ */ new Set();
      if (!(!plainName(n5, "gradients") || taken(n5, "gradients") || !keys(g, path2, ["from", "to", "stops"]))) {
        for (let k of ["from", "to"]) list3(g[k], `${path2}.${k}`, 2, 2).forEach((v) => between(v, 0, 1, `${path2}.${k}`));
        list3(g.stops, `${path2}.stops`, 6, 2).forEach((s, i) => {
          let sp = `${path2}.stops.${i}`;
          keys(s, sp, ["at", "colour"], ["alpha"]) && (between(s.at, 0, 1, `${sp}.at`), some(s, sp, { alpha: (v, p) => between(v, 0, 1, p) }), holds3(s.colour, `${sp}.colour`).forEach((h) => inside.add(h)));
        }), made.set(n5, inside), gradients.add(n5);
      }
    }
  let colour3 = (c, at, path2, { fill = !1, words = !1 } = {}) => {
    let h = holds3(c, path2);
    gradients.has(c) && !fill && say2(`${path2} ${show(c)} is a gradient, only for a fill`), words && (c === "none" || h.has("transparent")) && say2(`${path2} ${show(c)}: ink can't be ${c === "none" ? "none" : "see-through"}`), h.has("note") && say2(`${path2} ${show(c)} holds note, which only the quiet colour (tones.idle) may`), h.has("tint") && !at.tint && say2(`${path2} ${show(c)} (${[...TINTS].join(", ")}) is only for the frame, panels, page words and art that never changes`);
    let may = (marks) => at.held.some((m) => marks.includes(m));
    h.has("tuned") && !(may(at.message ? ["done", "inTune", "finished"] : ["done", "inTune"]) || at.band || at.tone === "inTune") && say2(`${path2} ${show(c)} needs done or inTune to be true there`), h.has("asking") && !(may(["suspected", "checkPeg"]) || at.tone === "checkPeg" || at.tone && h.has("now")) && say2(`${path2} ${show(c)} needs suspected or checkPeg to be true there`);
  }, still = (c, path2) => {
    typeof c == "string" && ["now", "hot"].some((n5) => made.get(c)?.has(n5)) && say2(`${path2} ${show(c)} is the state's, and what is round the screen stays the same`);
  }, ruled = (at, marks) => ({ ...at, tint: !1, band: !1, held: [...at.held, ...marks] }), page = { envs: heads, string: !1, held: [], tint: !0 };
  if (keys(value.tones, "tones", ["idle"], TONES)) for (let [t, v] of Object.entries(value.tones)) {
    let path2 = `tones.${t}`;
    if (keys(v, path2, t === "idle" ? ["now"] : [], ["hot", "glow"])) {
      some(v, path2, { glow: (g, p) => between(g, 0, 1, p) });
      for (let k of ["now", "hot"]) if (own(v, k)) {
        let h = holds3(v[k], `${path2}.${k}`, t === "idle" ? ["note"] : []);
        (v[k] === "none" || h.has("transparent") || h.has("tint") || gradients.has(v[k])) && say2(`${path2}.${k} ${show(v[k])} is not a solid colour`), t === "idle" ? (h.has("tuned") || h.has("asking") || k === "now" && (h.has("now") || h.has("hot"))) && say2(`${path2}.${k} ${show(v[k])}: quiet must not look like a state`) : h.has("hot") ? say2(`${path2}.${k} ${show(v[k])} is made of itself`) : colour3(v[k], { ...page, tint: !1, tone: t }, `${path2}.${k}`);
      }
    }
  }
  let timing = (v, path2) => {
    keys(v, path2, ["rise", "fade"], ["wait"]) && (between(v.rise, 0, MOST.rise, `${path2}.rise`), between(v.fade, 0, MOST.linger, `${path2}.fade`), own(v, "wait") && between(v.wait, 0, MOST.linger, `${path2}.wait`), Number(v.fade) + Number(v.wait ?? 0) > MOST.linger && say2(`${path2}: fade and wait are over ${MOST.linger} second together, so an old state would linger`));
  };
  timing(value.timing, "timing");
  let paints = isObj(value.paints) ? value.paints : {}, used = /* @__PURE__ */ new Set();
  isObj(value.paints) || say2("paints is not a set of paints"), Object.keys(paints).length > MOST.paints && say2(`more than ${MOST.paints} paints`);
  let ink2 = { alpha: (v, p) => between(v, 0, 1, p), dash: (v, p) => list3(v, p, 8, 1).forEach((n5) => between(n5, 0, 1e3, p)) }, pulses = 0;
  for (let [n5, p] of Object.entries(paints).slice(0, MOST.paints)) {
    let path2 = `paints.${n5}`;
    if (!(!plainName(n5, "paints") || !keys(p, path2, [], ["fill", "stroke", "width", "alpha", "dash", "caps", "around", "dashFrom", "on", "timing", "pulse"])) && (some(p, path2, { ...ink2, timing, caps: (v, q) => oneOf(v, CAPS, q), around: (v, q) => between(v, 1, 1e3, q), dashFrom: (v, q) => between(v, -1e3, 1e3, q) }), own(p, "on") && list3(p.on, `${path2}.on`, MOST.rules).forEach((r, i) => {
      keys(r, `${path2}.on.${i}`, ["when"], ["fill", "stroke", "width", "alpha", "dash"]) && some(r, `${path2}.on.${i}`, ink2);
    }), own(p, "pulse") && keys(p.pulse, `${path2}.pulse`, ["when", "from", "to", "seconds"]))) {
      ++pulses > MOST.pulses && say2(`more than ${MOST.pulses} paints pulse`);
      for (let k of ["from", "to"]) between(p.pulse[k], 0, 1, `${path2}.pulse.${k}`);
      between(p.pulse.seconds, LEAST.pulse, 10, `${path2}.pulse.seconds`);
    }
  }
  let paint = (name2, at, path2) => {
    let p = typeof name2 == "string" && own(paints, name2) ? paints[name2] : void 0;
    if (!isObj(p)) {
      say2(`${path2}: no paint ${show(name2)}`);
      return;
    }
    used.add(name2);
    let each = (o, where2, q) => some(o, q, { fill: (v, r) => colour3(v, where2, r, { fill: !0 }), stroke: (v, r) => colour3(v, where2, r), width: (v, r) => num2(v, where2, r, 0, MOST.width, `not a width of 0 to ${MOST.width}`) });
    each(p, at, `paints.${name2}`), Array.isArray(p.on) && p.on.slice(0, MOST.rules).forEach((r, i) => {
      if (isObj(r)) {
        let q = `paints.${name2}.on.${i}`;
        each(r, ruled(at, tests(r.when, at, `${q}.when`)), q);
      }
    }), isObj(p.pulse) && tests(p.pulse.when, at, `paints.${name2}.pulse.when`);
  }, FAN = { M: 2, L: 2, A: 2, Z: 0 }, commands2 = (v, of, at, path2) => list3(v, path2, MOST.commands).forEach((c, i) => {
    let letter = Array.isArray(c) ? c[0] : c;
    if (!Array.isArray(c) || typeof letter != "string" || !own(of, letter)) {
      say2(`${path2}.${i}: path command ${show(letter)} is not one of ${Object.keys(of).join(" ")}`);
      return;
    }
    if (c.length - 1 !== of[letter]) {
      say2(`${path2}.${i}: ${letter} takes ${of[letter]} numbers`);
      return;
    }
    c.slice(1).forEach((n5, k) => {
      letter === "A" && of[letter] === 7 && (k === 3 || k === 4) && n5 !== 0 && n5 !== 1 && say2(`${path2}.${i}: an arc's flags are 0 or 1`), num2(n5, at, `${path2}.${i}.${k + 1}`);
    });
  }), SPECS = {
    ...Object.fromEntries(["rect", "bar", "elbow", "path", "dot"].map((k) => [k, KINDS[k]])),
    line: { needs: ["of"], may: ["dy", "thick", "spare", "round"] },
    group: { needs: [], may: ["at", "turn", "scale", "inside"] },
    along: { needs: ["at", "shapes"], may: [] },
    wave: { needs: ["size", "reach"], may: [] },
    fan: { needs: ["x", "y", "spread", "d"], may: [] },
    repeat: { needs: ["shapes"], may: [] },
    cents: { needs: ["shapes"], may: [] },
    needle: { needs: [], may: ["about", "turn", "slide"] }
  }, shapes = (v, at, path2, depth2) => {
    if (depth2 > MOST.nested)
      return say2(`${path2}: nested more than ${MOST.nested} deep`), 0;
    let drawn3 = 0;
    for (let [i, s] of list3(v, path2, 200, 1).entries()) drawn3 += shape2(s, at, `${path2}.${i}`, depth2);
    return drawn3;
  }, shape2 = (s, at, path2, depth2) => {
    let kind3 = isObj(s) ? Object.keys(SPECS).find((k) => own(s, k)) : void 0;
    if (!isObj(s) || !kind3)
      return say2(`${path2} is not a kind of shape (${Object.keys(SPECS).join(", ")})`), 0;
    if (!keys(s, path2, [kind3, ...SPECS[kind3].needs], ["when", ...SPECS[kind3].may])) return 0;
    if (own(s, "when")) for (let w of list3(s.when, `${path2}.when`, 4, 1))
      try {
        if (typeof w != "string") throw new Error("is not a comparison");
        for (let n6 of namesIn(parseComparison(w))) own(at.envs[0], n6) || say2(`${path2}.when: unknown name "${n6}" here`);
      } catch (e) {
        say2(`${path2}.when: ${e.message}`);
      }
    let here = kind3 === "fan" && at.band ? at : { ...at, band: !1 }, n5 = (k, low, high) => {
      own(s, k) && num2(s[k], at, `${path2}.${k}`, low, high);
    }, pair = (k, low, high) => {
      own(s, k) && list3(s[k], `${path2}.${k}`, 2, 2).forEach((v, i) => num2(v, at, `${path2}.${k}.${i}`, low, high));
    };
    switch (["rect", "path", "dot", "elbow", "line", "fan", "wave"].includes(kind3) && paint(s[kind3], here, path2), kind3) {
      case "rect":
      case "dot":
      case "elbow":
        for (let k of KINDS[kind3].numbers) n5(k);
        return kind3 === "dot" && n5("r", 0, 400), kind3 === "elbow" && oneOf(s.turn, ["down", "up"], `${path2}.turn`), some(s, path2, { always: yes }), 1;
      case "bar": {
        for (let k of KINDS.bar.numbers) n5(k);
        some(s, path2, { gapFirst: yes, roundEnd: yes });
        let blocks = list3(s.bar, `${path2}.bar`, 12, 1);
        return blocks.forEach((b, i) => {
          !Array.isArray(b) || b.length !== 2 ? say2(`${path2}.bar.${i} is not [share, paint]`) : (between(b[0], 0.01, 1e3, `${path2}.bar.${i}`), paint(b[1], here, `${path2}.bar.${i}`));
        }), blocks.length + 1;
      }
      case "path":
        return commands2(s.d, COMMANDS, at, `${path2}.d`), 1;
      case "fan":
        return n5("x"), n5("y"), between(s.spread, 1, 180, `${path2}.spread`), commands2(s.d, FAN, at, `${path2}.d`), 1;
      case "line":
        oneOf(s.of, LINES_OF, `${path2}.of`), s.of === "string" && !at.string && say2(`${path2}: a string is only in a layer per string`);
        for (let k of ["dy", "thick", "spare", "round"]) n5(k, -100, 100);
        return 1;
      case "wave":
        return between(s.size, 0, 60, `${path2}.size`), between(s.reach, 1, 200, `${path2}.reach`), 2;
      case "group":
        return pair("at"), pair("scale", -10, 10), n5("turn", -360, 360), own(s, "inside") && oneOf(s.inside, ["head"], `${path2}.inside`), shapes(s.group, here, `${path2}.group`, depth2 + 1);
      case "along":
        return oneOf(s.along, ["head", "neck"], `${path2}.along`), between(s.at, 0, 1, `${path2}.at`), at.string || say2(`${path2}: along a string is only in a layer per string`), shapes(s.shapes, here, `${path2}.shapes`, depth2 + 1);
      case "needle":
        return pair("about"), pair("slide"), n5("turn", -180, 180), shapes(s.needle, here, `${path2}.needle`, depth2 + 1);
      case "repeat": {
        if (!Number.isInteger(s.repeat) || Number(s.repeat) < 1 || Number(s.repeat) > MOST.repeat)
          return say2(`${path2}.repeat ${show(s.repeat)} is not a whole number of 1 to ${MOST.repeat}`), 0;
        let times_ = Number(s.repeat), ks = [.../* @__PURE__ */ new Set([0, times_ >> 1, times_ - 1])].map((k) => ({ k }));
        return times_ * shapes(s.shapes, { ...at, envs: times(at.envs, ks) }, `${path2}.shapes`, depth2 + 1);
      }
      case "cents": {
        let cents = list3(s.cents, `${path2}.cents`, MOST.cents, 1);
        return cents.forEach((c) => between(c, -100, 100, `${path2}.cents`)), cents.length * shapes(s.shapes, { ...at, envs: times(at.envs, [{ v: -1 }, { v: 0 }, { v: 1 }]) }, `${path2}.shapes`, depth2 + 1);
      }
    }
    return 0;
  }, drawn2 = 0, layers = (v, box2, path2) => list3(v, path2, MOST.layers).forEach((l, i) => {
    let q = `${path2}.${i}`;
    if (!keys(l, q, ["shapes"], ["per", "on", "timing", "raise", "glow"])) return;
    own(l, "per") && oneOf(l.per, ["string", "side"], `${q}.per`);
    let base = l.per === "string" ? strings : l.per === "side" ? times(heads, SIDES) : heads, at = { envs: box2 ? times(base, box2) : base, string: l.per === "string", held: [], band: path2.startsWith("gauge"), tint: !l.per && !own(l, "on") && !path2.startsWith("gauge") };
    own(l, "on") && (at.held = tests(l.on, at, `${q}.on`)), own(l, "raise") && tests(l.raise, at, `${q}.raise`), some(l, q, { timing }), own(l, "glow") && list3(l.glow, `${q}.glow`, MOST.glowsEach, 1).forEach((g, k) => {
      let gp = `${q}.glow.${k}`;
      keys(g, gp, ["colour", "size"], ["when", "steady", "on"]) && (between(g.size, 0, MOST.glowSize, `${gp}.size`), some(g, gp, { steady: yes }), own(g, "on") && list3(g.on, `${gp}.on`, 4, 1).forEach((o, j) => {
        keys(o, `${gp}.on.${j}`, ["when", "colour"]) && colour3(o.colour, ruled(at, tests(o.when, at, `${gp}.on.${j}.when`)), `${gp}.on.${j}.colour`);
      }), colour3(g.colour, own(g, "when") ? ruled(at, tests(g.when, at, `${gp}.when`)) : { ...at, band: !1 }, `${gp}.colour`));
    }), drawn2 += shapes(l.shapes, at, `${q}.shapes`, 0) * (l.per === "string" ? 6 : l.per === "side" ? 2 : 1);
  }), styles2 = (v, p) => list3(v, p, STYLES.length).forEach((s) => oneOf(s, STYLES, p)), written4 = (w, at, path2) => {
    between(w.size, LEAST.size, 60, `${path2}.size`), colour3(w.ink, at, `${path2}.ink`, { words: !0 }), some(w, path2, { weight: (v, p) => between(v, 100, 900, p), caps: yes, style: styles2, tabular: yes, spacing: (v, p) => between(v, -0.05, 0.2, p) });
  }, rules = (w, at, path2, more = {}) => {
    own(w, "on") && list3(w.on, `${path2}.on`, MOST.rules).forEach((r, i) => {
      let q = `${path2}.on.${i}`;
      if (!keys(r, q, ["when"], ["ink", "weight", "alpha", "caps", ...Object.keys(more)])) return;
      let marks = tests(r.when, at, `${q}.when`);
      some(r, q, { ...more, ink: (v, p) => colour3(v, ruled(at, marks), p, { words: !0 }), weight: (v, p) => between(v, 100, 900, p), alpha: (v, p) => between(v, LEAST.alpha, 1, p), caps: yes });
    });
  }, inBox = { x: [0, 0], y: [0, 0] }, place = (p, at, path2, always, own_) => {
    if (!keys(p, path2, ["x", "y", "room", "size", "ink"], ["align", "weight", "caps", "style", "tabular", "spacing", "when", "on", "timing", "glow", "slide", "octave"])) return;
    own(p, "when") && (always && !(path2 === "gauge.words.heardNote" && JSON.stringify(p.when) === '["anotherNote"]') && say2(`${path2}: this is always shown, so it takes no when`), at = { ...at, held: tests(p.when, at, `${path2}.when`) });
    let spot = (k) => (v, q) => num2(v, at, q, ...inBox[k], own_ === "picture" ? "outside the picture" : "outside the gauge");
    written4(p, at, path2), spot("x")(p.x, `${path2}.x`), spot("y")(p.y, `${path2}.y`), num2(p.room, at, `${path2}.room`, 1, 1e3, "not a width"), rules(p, at, path2, { x: spot("x"), y: spot("y"), size: (v, q) => between(v, LEAST.size, 60, q) }), some(p, path2, {
      timing,
      align: (v, q) => oneOf(v, ALIGNS, q),
      glow: (v, q) => (Array.isArray(v) ? list3(v, q, MOST.glowsEach, 1) : [v]).forEach((g, i) => {
        let gp = Array.isArray(v) ? `${q}.${i}` : q;
        keys(g, gp, ["colour", "size"], ["when", "steady"]) && (between(g.size, 0, MOST.glowSize, `${gp}.size`), some(g, gp, { steady: yes }), colour3(g.colour, own(g, "when") ? ruled(at, tests(g.when, at, `${gp}.when`)) : at, `${gp}.colour`));
      }),
      slide: (v, q) => {
        keys(v, q, ["by", "least", "most"]) && (num2(v.by, at, `${q}.by`), spot("x")(v.least, `${q}.least`), spot("x")(v.most, `${q}.most`));
      },
      octave: (v, q) => {
        keys(v, q, ["size", "drop"]) && (between(v.size, LEAST.size, 60, `${q}.size`), between(v.drop, -20, 20, `${q}.drop`));
      }
    });
  };
  if (keys(value.picture, "picture", ["crop", "layers", "number"], ["spill"])) {
    let pic = value.picture;
    if (keys(pic.crop, "picture.crop", ["x", "y", "width", "height"])) {
      let c = pic.crop;
      for (let k of ["x", "y"]) between(c[k], -200, 200, `picture.crop.${k}`);
      for (let k of ["width", "height"]) between(c[k], 100, 1e3, `picture.crop.${k}`);
      inBox.x = [Number(c.x), Number(c.x) + Number(c.width)], inBox.y = [Number(c.y), Number(c.y) + Number(c.height)];
    }
    own(pic, "spill") && list3(pic.spill, "picture.spill", 3, 3).forEach((v) => between(v, 0, 1e3, "picture.spill")), layers(pic.layers, null, "picture.layers"), list3(pic.number, "picture.number", 4, 1).forEach((p, i) => place(p, { envs: strings, string: !0, held: [] }, `picture.number.${i}`, i === 0, "picture"));
  }
  if (keys(value.gauge, "gauge", ["space", "side", "layers", "words"])) {
    let g = value.gauge, box2 = null;
    if (oneOf(g.side, ["chosen", "right"], "gauge.side"), g.space !== "picture" && keys(g.space, "gauge.space", ["least", "most", "height"], ["wants"]) && (own(g.space, "wants") && between(g.space.wants, Number(g.space.least), Number(g.space.most), "gauge.space.wants"), between(g.space.least, 80, 600, "gauge.space.least"), between(g.space.most, 80, 600, "gauge.space.most"), g.space.height !== "full" && keys(g.space.height, "gauge.space.height", ["units", "least"]) && (between(g.space.height.units, 50, 600, "gauge.space.height.units"), between(g.space.height.least, 50, 600, "gauge.space.height.least")), box2 = [g.space.least, g.space.most].flatMap((W) => [[176, 0.5], [330, 0.6], [900, 1.7]].map(([H, u]) => ({ W: Number(W), H, u }))), inBox.x = [0, 600], inBox.y = [0, 900]), layers(g.layers, box2, "gauge.layers"), keys(g.words, "gauge.words", FACT_SLOTS, GAUGE_SLOTS)) for (let [slot, p] of Object.entries(g.words)) {
      let path2 = `gauge.words.${slot}`, always = FACT_SLOTS.includes(slot);
      always && isObj(p) && own(p, "at") ? (oneOf(p.at, ["page", "string"], `${path2}.at`), keys(p, path2, ["at", "ink", "size"], ["weight", "caps", "style", "tabular", "spacing", "on"]) && (written4(p, page, path2), rules(p, page, path2))) : place(p, { envs: box2 ? times(times(heads, SIDES), box2) : times(heads, SIDES), string: !1, held: [] }, path2, always, box2 ? "box" : "picture");
    }
  }
  if (keys(value.page, "page", PAGE_SLOTS)) for (let [slot, w] of Object.entries(value.page)) keys(w, `page.${slot}`, ["ink", "size"], ["weight", "caps", "style", "tabular", "spacing", "on", ...slot === "caption" ? ["long"] : []]) && (own(w, "long") && keys(w.long, `page.${slot}.long`, ["over", "size"]) && (between(w.long.over, 20, 200, `page.${slot}.long.over`), between(w.long.size, 12, 24, `page.${slot}.long.size`)), written4(w, page, `page.${slot}`), rules(w, { ...page, message: slot === "caption" }, `page.${slot}`));
  if (own(value, "margins") && keys(value.margins, "margins", [], MARGINS)) for (let [n5, m] of Object.entries(value.margins)) list3(m, `margins.${n5}`, 4, 4).forEach((v) => between(v, n5 === "page" ? -16 : 0, 48, `margins.${n5}`));
  if (own(value, "arrange") && keys(value.arrange, "arrange", [], ["header", "footer", "advice", "menu", "footerMost", "stageLeast", "widest"]) && some(value.arrange, "arrange", {
    header: (v, p) => oneOf(v, HEADERS, p),
    footer: (v, p) => oneOf(v, FOOTERS, p),
    advice: (v, p) => oneOf(v, ADVICE, p),
    menu: (v, p) => {
      v !== "fill" && between(v, 120, 400, p);
    },
    footerMost: (v, p) => between(v, 280, 1e3, p),
    stageLeast: (v, p) => between(v, 200, 400, p),
    widest: (v, p) => between(v, 480, 1400, p)
  }), own(value, "buttons") && keys(value.buttons, "buttons", [], ["menu", "start", "again"])) for (let [n5, b] of Object.entries(value.buttons)) keys(b, `buttons.${n5}`, n5 === "menu" ? ["ink"] : ["fill", "ink"], n5 === "menu" ? ["size", "weight"] : ["edge", "size", "weight"]) && (some(b, `buttons.${n5}`, { size: (v, p) => {
    if (n5 !== "menu" || typeof v != "object") return void between(v, 12, 24, p);
    keys(v, p, ["least", "percent", "most"], ["plus"]) && (between(v.least, 11, 24, `${p}.least`), between(v.percent, 0, 10, `${p}.percent`), between(v.most, typeof v.least == "number" ? v.least : 11, 24, `${p}.most`), own(v, "plus") && between(v.plus, -20, 20, `${p}.plus`));
  }, weight: (v, p) => between(v, 100, 900, p) }), own(b, "fill") && colour3(b.fill, page, `buttons.${n5}.fill`), colour3(b.ink, page, `buttons.${n5}.ink`, { words: !0 }), own(b, "edge") && colour3(b.edge, page, `buttons.${n5}.edge`));
  if (own(value, "panels") && keys(value.panels, "panels", [], PANELS)) for (let [n5, p] of Object.entries(value.panels)) {
    let path2 = `panels.${n5}`, edged = (v, q) => {
      keys(v, q, ["colour", "width"]) && (colour3(v.colour, page, `${q}.colour`), between(v.width, 0, 6, `${q}.width`));
    };
    keys(p, path2, ["corner", "fill"], ["notch", "edge", "gaps", "glow"]) && (keys(p.corner, `${path2}.corner`, ["kind", "size"]) && (oneOf(p.corner.kind, ["round", "cut"], `${path2}.corner.kind`), between(p.corner.size, 0, 40, `${path2}.corner.size`)), colour3(p.fill, page, `${path2}.fill`, { fill: !0 }), some(p, path2, {
      edge: edged,
      notch: (v, q) => {
        keys(v, q, ["at", "depth"]) && (between(v.at, 0, 400, `${q}.at`), between(v.depth, 0, 20, `${q}.depth`));
      },
      gaps: (v, q) => {
        keys(v, q, ["from", "size"]) && (between(v.from, 0, 100, `${q}.from`), between(v.size, 0, 40, `${q}.size`));
      },
      glow: (v, q) => {
        keys(v, q, ["colour", "size"]) && (colour3(v.colour, page, `${q}.colour`), between(v.size, 0, MOST.glowSize, `${q}.size`));
      }
    }));
  }
  if (own(value, "backdrop") && keys(value.backdrop, "backdrop", ["outside", "d"], ["edge"])) {
    let b = value.backdrop;
    Array.isArray(b.d) && b.d.length < 4 && say2("backdrop.d is not an outline"), colour3(b.outside, { ...page, tint: !1 }, "backdrop.outside"), still(b.outside, "backdrop.outside"), commands2(b.d, COMMANDS, { ...page, envs: [[280, 280], [360, 640], [1366, 1024], [3840, 3840]].map(([W, H]) => ({ W, H })) }, "backdrop.d"), some(b, "backdrop", { edge: (v, q) => {
      keys(v, q, ["colour", "width"]) && (colour3(v.colour, page, `${q}.colour`), between(v.width, 0, 6, `${q}.width`), still(v.colour, `${q}.colour`));
    } });
  }
  if (own(value, "frame") && value.frame !== null) {
    let frame = JSON.parse(JSON.stringify(value.frame)), stand = (o, k, path2) => {
      typeof o[k] == "string" && o[k] !== "none" && made.has(o[k]) && (colour3(o[k], page, path2), still(o[k], path2), o[k] = "trim");
    };
    if (isObj(frame)) {
      if (isObj(frame.paints)) {
        for (let [n5, p] of Object.entries(frame.paints)) if (isObj(p)) for (let k of ["fill", "stroke"]) stand(p, k, `frame.paints.${n5}.${k}`);
      }
      if (isObj(frame.defaults)) for (let k of ["fill", "stroke"]) stand(frame.defaults, k, `frame.defaults.${k}`);
      Array.isArray(frame.layers) && frame.layers.forEach((l, i) => {
        if (!isObj(l)) return;
        let g = l.glow, gp = `frame.layers.${i}.glow`;
        own(l, "glow") && (keys(g, gp, ["colour", "size"]) && (between(g.size, 0, MOST.glowSize, `${gp}.size`), colour3(g.colour, page, `${gp}.colour`), still(g.colour, `${gp}.colour`)), l.glow = "trim", l.class ??= `glow${i}`);
      });
    }
    checkFrame(frame, "frame", (_rule, text2) => say2(text2), keys, /* @__PURE__ */ new Map(), SCREEN);
  }
  for (let n5 of Object.keys(paints)) used.has(n5) || say2(`paints.${n5} is not used`);
  if (drawn2 > MOST.shapes && say2(`draws ${drawn2} shapes, more than ${MOST.shapes}`), !problems.size) {
    let cost = glowCost(value);
    cost > MOST.glowCost && say2(`its glows would cost ${n1(cost)} pictures at once, more than ${MOST.glowCost}`);
  }
  return !problems.size && marksFocus(value) && !drawsFocus(value) && say2("paints: focused is used, but not so that the keyboard's ring always shows, whatever the string's state"), [...problems];
}
var marksFocus = (d) => [...Object.values(d.paints).flatMap((p) => [...p.on ?? [], ...p.pulse ? [p.pulse] : []].map((r) => r.when)), ...[...d.picture.layers, ...d.gauge.layers].flatMap((l) => [l.on ?? [], l.raise ?? [], ...(l.glow ?? []).map((g) => g.when ?? [])])].some((w) => w.some((t) => /\bfocused$/.test(t)));
function drawsFocus(d) {
  let holds3 = (when, marks) => when.every((t) => !/[<>]/.test(t) && marks.has(t.replace(/^not /, "")) !== t.startsWith("not ")), gather2 = (list3, names) => {
    for (let s of list3)
      if (!s.when) {
        for (let k of ["path", "line", "dot", "rect", "elbow", "fan", "wave"]) k in s && names.add(s[k]);
        for (let k of ["group", "shapes"]) k in s && gather2(s[k], names);
      }
    return names;
  }, layers = d.picture.layers.filter((l) => l.per === "string").map((l) => ({ on: l.on ?? [], names: [...gather2(l.shapes, /* @__PURE__ */ new Set())] })), look2 = (p, marks) => (p.on ?? []).filter((r) => holds3(r.when, marks)).reduce((o, { when: _, ...more }) => ({ ...o, ...more }), { stroke: p.stroke, width: p.width, alpha: p.alpha, dash: p.dash });
  return TONES.every((tone) => [0, 1, 2, 3, 4, 5, 6, 7].every((bits) => {
    let marks = /* @__PURE__ */ new Set([tone, ...tone !== "idle" && tone !== "checkPeg" ? ["live"] : [], ...STRING_MARKS.filter((_, i) => bits >> i & 1)]);
    return layers.filter((l) => holds3(l.on, /* @__PURE__ */ new Set([...marks, "focused"]))).flatMap((l) => l.names).some((n5) => {
      let p = d.paints[n5], on = look2(p, /* @__PURE__ */ new Set([...marks, "focused"])), off = look2(p, marks);
      return JSON.stringify(on) !== JSON.stringify(off) && (on.stroke ?? "none") !== "none" && (typeof on.width != "number" || on.width >= 1.5) && on.width !== void 0 && (on.alpha ?? 1) >= LEAST.alpha;
    });
  }));
}
var n1 = (v) => Math.round(v * 10) / 10;
function glowCost(d) {
  let each = (g) => Math.max(1, g.size), worst = 0;
  for (let tone of TONES) for (let done of [!1, !0]) for (let others of [!1, !0]) for (let focused of [0, 1]) {
    let live = tone !== "idle" && tone !== "checkPeg", page = /* @__PURE__ */ new Set([tone, ...live ? ["live"] : []]), marks = Array.from({ length: 6 }, (_, i) => /* @__PURE__ */ new Set([...page, ...i ? others ? ["done"] : [] : done ? ["chosen", "done"] : ["chosen"], ...i === 2 && live ? ["suspected"] : [], ...i === focused ? ["focused"] : []])), known2 = [...TONES, "live", ...STRING_MARKS, "focused"], on = (when, now3) => (when ?? []).every((t) => {
      let m = t.replace(/^not /, "");
      return !known2.includes(m) || now3.has(m) === (m === t);
    }), cost = 0;
    for (let l of [...d.picture.layers, ...d.gauge.layers]) for (let g of l.glow ?? []) for (let now3 of l.per === "string" ? marks : [page]) on(l.on, now3) && on(g.when, now3) && (cost += each(g));
    let word3 = (p, now3) => on(p.when, now3) ? Math.max(0, ...[p.glow ?? []].flat().filter((g) => on(g.when, now3)).map(each)) : 0;
    for (let p of d.picture.number) for (let now3 of marks) cost += word3(p, now3);
    for (let p of Object.values(d.gauge.words)) "at" in p || (cost += word3(p, page));
    for (let l of d.frame?.layers ?? []) l.glow && (cost += 2 * each(l.glow));
    for (let p of Object.values(d.panels ?? {})) p.glow && (cost += each(p.glow) / 4);
    worst = Math.max(worst, cost);
  }
  return worst;
}
var CHECKED2 = /* @__PURE__ */ new WeakSet(), freeze2 = (value) => (typeof value == "object" && value !== null && (Object.values(value).forEach(freeze2), Object.freeze(value)), value);
function checkedDrawing(value, options = {}) {
  let problems = checkDrawing(value, options);
  if (problems.length) return { problems };
  let good = freeze2({ drawing: JSON.parse(JSON.stringify(value)) });
  return CHECKED2.add(good), good;
}
var isCheckedDrawing = (value) => typeof value == "object" && value !== null && CHECKED2.has(value);

// src/tuner/art.ts
var refuse2 = (what, v) => {
  throw new Error(`not drawn: ${what} ${String(JSON.stringify(v)).slice(0, 40)}`);
}, finite2 = (v) => typeof v == "number" && Number.isFinite(v) ? v : refuse2("not a finite number", v), word2 = (v) => typeof v == "string" && /^[a-z][a-zA-Z0-9]{0,29}$/.test(v) ? v : refuse2("not a plain name", v), n3 = (v) => String(Math.round(finite2(v) * 1e3) / 1e3 + 0), n12 = (v) => String(Math.round(finite2(v) * 10) / 10 + 0), node = (name2, attributes = {}, children = [], string) => ({ name: name2, attributes, children, ...string === void 0 ? {} : { string } }), parsed2 = /* @__PURE__ */ new Map(), sum = (v, env) => {
  if (typeof v == "number") return finite2(v);
  let e = parsed2.get(v);
  return e || (e = parseExpr(v), parsed2.set(v, e)), finite2(evaluate(e, (name2) => Object.hasOwn(env, name2) ? env[name2] : refuse2("unknown name", name2)));
}, placeOf = (cents) => Math.sign(cents) * Math.sqrt(Math.min(Math.abs(cents), 100) / 100), mixed2 = (name2) => `--c-${word2(name2)}`;
function colourOf2(d) {
  return (c) => {
    if (c === "none" || c === "transparent") return c;
    if (c === "now" || c === "hot") return `var(--${c})`;
    if (c === "tuned") return "var(--good)";
    if (c === "asking") return "var(--ask)";
    if (c === "note") return "var(--note)";
    if (PAINTS.includes(c)) return `var(--${c})`;
    if (TINTS.includes(c)) {
      let t = d.tints?.[c];
      return t && ["note", "sharp", "good", "ask"].includes(t.as) ? `var(--${t.as})` : refuse2("not a tint", c);
    }
    return d.colours && Object.hasOwn(d.colours, c) ? `var(${mixed2(c)})` : d.gradients && Object.hasOwn(d.gradients, c) ? `url(#g-${word2(c)})` : refuse2("not a colour", c);
  };
}
var CLIP = "inside-head", TAKES = { M: 2, L: 2, H: 1, V: 1, A: 7, Q: 4, Z: 0 }, commands = (d, env, takes = TAKES) => d.map(([letter, ...ns]) => ((!Object.hasOwn(takes, letter) || ns.length !== takes[letter]) && refuse2("not a path command", [letter, ...ns]), [letter, ...ns.map((v) => sum(v, env))])), written2 = (d, n5 = n3) => d.map(([letter, ...ns]) => letter + ns.map(n5).join(" ")).join("");
function fan(d, x, y, spread, side2) {
  let from = 0, point = (place, radius) => {
    let a = place * spread * Math.PI / 180;
    return `${n12(x + side2 * radius * Math.cos(a))} ${n12(y - radius * Math.sin(a))}`;
  };
  return d.map(([letter, place = 0, radius = 0]) => {
    if (letter === "Z") return "Z";
    let turn = Math.abs(place - from) * spread, sweep = side2 > 0 == from > place ? 1 : 0;
    return from = place, letter === "A" ? `A${n3(radius)} ${n3(radius)} 0 ${turn > 180 ? 1 : 0} ${sweep} ${point(place, radius)}` : `${letter}${point(place, radius)}`;
  }).join("");
}
var wave = (size2, reach2) => [1, -1].flatMap((way) => Array.from({ length: 37 }, (_, i) => {
  let u = (i - 18) / 18;
  return [i ? "L" : "M", u * reach2, way * size2 * Math.cos(u * Math.PI * 1.5) * (1 - u * u)];
}));
function bent(d, to) {
  let x = 0, y = 0;
  return d.map(([letter, ...n5]) => letter === "Z" ? ["Z"] : letter === "H" ? (x = n5[0], ["L", ...to(x, y)]) : letter === "V" ? (y = n5[0], ["L", ...to(x, y)]) : letter === "A" ? refuse2("an arc along a string", n5) : ([x, y] = n5.slice(-2), [letter, ...Array.from({ length: n5.length / 2 }, (_, i) => to(n5[i * 2], n5[i * 2 + 1])).flat()]));
}
function shape(s, at) {
  let { env } = at, num2 = (v, otherwise = 0) => v === void 0 ? otherwise : sum(v, env);
  if (s.when && !s.when.every((w) => holds(parseComparison(w), (name2) => Object.hasOwn(env, name2) ? env[name2] : refuse2("unknown name", name2)))) return [];
  let all = (list3, more = {}) => {
    let inside = at.with({ ...env, ...more });
    return list3.flatMap((x) => shape(x, inside));
  }, path2 = (paint, d) => [at.ink(node("path", { d }), paint)];
  if ("line" in s) {
    let outline = OUTLINES[at.shape], thick = num2(s.thick, 12), spare = num2(s.spare, 2);
    switch (s.of) {
      case "head":
        return path2(s.line, outline);
      case "neck":
        return path2(s.line, NECK_EDGES);
      case "headAndNeck":
        return path2(s.line, outline + NECK_EDGES);
      case "neckShape":
        return path2(s.line, NECK);
      case "headAndNeckShape":
        return path2(s.line, `${outline}Z${NECK}`);
      case "frets":
        return path2(s.line, FRETS.map((y) => fretLine(y, finite2(num2(s.dy)))).join(""));
      case "nut":
        return [at.ink(node("rect", { x: n3(180 - 100 / 2 - spare), y: n3(300 - thick / 2), width: n3(100 + 2 * spare), height: n3(thick), rx: n3(num2(s.round)) }), s.line)];
      case "string":
        return path2(s.line, stringLine(at.seat ?? refuse2("no string here", s.of)));
      default:
        return refuse2("not a line", s.of);
    }
  }
  if ("group" in s) {
    let moves = [s.at && `translate(${s.at.map((v) => n3(sum(v, env))).join(" ")})`, s.turn !== void 0 && `rotate(${n3(num2(s.turn))})`, s.scale && `scale(${s.scale.map((v) => n3(sum(v, env))).join(" ")})`].filter(Boolean).join(" "), g = node("g", moves ? { transform: moves } : {}, all(s.group));
    return s.inside ? [node("g", { "clip-path": `url(#${CLIP})` }, [g])] : [g];
  }
  if ("along" in s) {
    let p = at.seat ?? refuse2("no string here", s.along), [x1, y1, x2, y2] = s.along === "head" ? [p.stringX, p.postY, p.nutX, 300] : [p.nutX, 300, p.endX, 560], length = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length, t = finite2(s.at) * length, to = (x, y) => [x1 + dx * (t + x) - dy * y, y1 + dy * (t + x) + dx * y];
    return s.shapes.flatMap((x) => "path" in x && x.path !== void 0 && !x.when ? path2(x.path, written2(bent(commands(x.d, env), to), n12)) : "wave" in x ? path2(x.wave, written2(bent(wave(finite2(x.size), finite2(x.reach)), to), n12)) : [node("g", { transform: `translate(${to(0, 0).map(n3).join(" ")}) rotate(${n3(Math.atan2(dy, dx) * 180 / Math.PI)})` }, shape(x, at))]);
  }
  if ("wave" in s) return path2(s.wave, written2(wave(finite2(s.size), finite2(s.reach)), n12));
  if ("fan" in s) return path2(s.fan, fan(commands(s.d, env, { M: 2, L: 2, A: 2, Z: 0 }), num2(s.x), num2(s.y), finite2(s.spread), env.d ?? 1));
  if ("repeat" in s) return Array.from({ length: Math.min(40, finite2(s.repeat)) }, (_, k) => all(s.shapes, { k })).flat();
  if ("cents" in s) return s.cents.flatMap((c) => all(s.shapes, { v: placeOf(finite2(c)) }));
  if ("needle" in s) return [at.moved(node("g", {}, all(s.needle)), (s.about ?? [0, 0]).map((v) => sum(v, env)), num2(s.turn), (s.slide ?? [0, 0]).map((v) => sum(v, env)))];
  if (s.path !== void 0) return path2(s.path, written2(commands(s.d, env)));
  if (s.dot !== void 0) return [at.ink(node("circle", { cx: n3(num2(s.x)), cy: n3(num2(s.y)), r: n3(num2(s.r)) }), s.dot)];
  if (s.rect !== void 0) {
    let w = num2(s.width), h = num2(s.height);
    return s.always || w > 0 && h > 0 ? [at.ink(node("rect", { x: n3(num2(s.x)), y: n3(num2(s.y)), width: n3(w), height: n3(h), rx: n3(num2(s.round)) }), s.rect)] : [];
  }
  if (s.bar !== void 0 || s.elbow !== void 0) {
    let names = s.bar ? s.bar.map(([, name2]) => name2) : [s.elbow], numbers2 = Object.fromEntries(Object.entries(s).filter(([k]) => ["from", "to", "x", "y", "thick", "gap", "top", "bottom", "arm", "end", "outer", "inner"].includes(k)).map(([k, v]) => [k, sum(v, env)])), { when: _, ...plain3 } = s, none2 = { x: 0, y: 0, width: 0, height: 0 }, { svg: svg3 } = drawFrame({ values: {}, paints: Object.fromEntries(names.map((name2) => [word2(name2), {}])), layers: [{ shapes: { all: [{ ...plain3, ...numbers2 }] } }] }, { width: 1, height: 1 }, { shape: "upright", header: none2, board: none2, footer: none2, lanes: none2, tabs: 0 });
    return cleanSvg(svg3).flatMap((n5) => n5.children).map(({ name: name2, attributes: { class: paint, ...attributes } }) => at.ink(node(name2, attributes), paint));
  }
  return refuse2("not a shape", s);
}
function inkCss(p, colour3, width) {
  let out = [];
  return p.fill !== void 0 && out.push(`fill:${colour3(p.fill)}`), p.stroke !== void 0 && out.push(`stroke:${colour3(p.stroke)}`), width !== void 0 && out.push(`stroke-width:${n3(width)}`), p.alpha !== void 0 && out.push(`opacity:${n3(p.alpha)}`), p.caps !== void 0 && out.push(`stroke-linecap:${["round", "butt", "square"].includes(p.caps) ? p.caps : refuse2("not a line's end", p.caps)}${p.caps === "round" ? ";stroke-linejoin:round" : ""}`), p.dash !== void 0 && out.push(`stroke-dasharray:${p.dash.map(n3).join(" ")}`), p.dashFrom !== void 0 && out.push(`stroke-dashoffset:${n3(p.dashFrom)}`), out.join(";");
}
var States = class {
  names = /* @__PURE__ */ new Map();
  tests = /* @__PURE__ */ new Map();
  /** `target` while these hold; `own`: the target is itself what takes the string's marks. */
  selector(when, target, own2 = !1) {
    let root = ".art", string = "", compared2 = "";
    for (let t of when) {
      if (/[<>]/.test(t)) {
        compared2 += `.${this.name(t)}`;
        continue;
      }
      let mark = t.replace(/^not /, ""), as = mark === t ? `.${mark}` : `:not(.${mark})`;
      MARKS.includes(mark) ? root += as : [...STRING_MARKS, "focused"].includes(mark) ? string += as : refuse2("not a mark", t);
    }
    return own2 ? `:where(${root}) ${target}${string || compared2 ? `:where(${string}${compared2})` : ""}` : `:where(${root}${string ? ` .s${string}` : ""}) ${target}${compared2 ? `:where(${compared2})` : ""}`;
  }
  name(t) {
    let n5 = this.names.get(t);
    return n5 || (n5 = `c${this.names.size}`, this.names.set(t, n5), this.tests.set(t, parseComparison(t))), n5;
  }
  /** Puts on a node the comparisons that its rules ask about. */
  watched(n5, when, env) {
    let list3 = [...new Set(when.flatMap((w) => (w ?? []).filter((t) => /[<>]/.test(t))))].map((t) => ({ name: this.name(t), test: this.tests.get(t), env }));
    return list3.length ? { ...n5, watch: [...n5.watch ?? [], ...list3] } : n5;
  }
}, seconds = (v) => `${n3(v)}s`, change = (target, properties, t) => properties.length === 0 ? "" : `${target}{transition:${properties.map((p) => `${p} ${seconds(t.fade)}${t.wait ? ` ${seconds(t.wait)}` : ""}`).join(",")}}
:where(.art.on) ${target}{transition-duration:${seconds(t.rise)};transition-delay:0s}`, Paints = class {
  made = /* @__PURE__ */ new Map();
  css = [];
  d;
  colour;
  states;
  constructor(d, colour3, states) {
    this.d = d, this.colour = colour3, this.states = states;
  }
  ink(n5, name2, env) {
    let p = Object.hasOwn(this.d.paints, name2) ? this.d.paints[name2] : refuse2("no paint", name2), rules = p.on ?? [], widths = [p, ...rules].map((i) => i.width === void 0 ? void 0 : sum(i.width, env)), key2 = `${word2(name2)} ${widths.join()}`, css = this.made.get(key2);
    return css || (css = `p-${name2}${[...this.made.keys()].some((k) => k.startsWith(`${name2} `)) ? `-${this.made.size}` : ""}`, this.made.set(key2, css), this.write(`.${css}`, name2, p, widths)), this.states.watched({ ...n5, attributes: { class: css, ...p.around === void 0 ? {} : { pathLength: n3(p.around) }, ...n5.attributes } }, [...rules.map((i) => i.when), p.pulse?.when], env);
  }
  write(target, name2, p, widths) {
    let { colour: colour3, states } = this, rules = p.on ?? [], changes = (k) => rules.some((i) => i[k] !== void 0);
    this.css.push(`${target}{${inkCss({ ...p, fill: p.fill ?? "none", stroke: p.stroke ?? "none" }, colour3, widths[0])}}`);
    let moving = [changes("width") && "stroke-width", changes("alpha") && "opacity", p.timing && changes("fill") && "fill", p.timing && changes("stroke") && "stroke"].filter((x) => typeof x == "string");
    this.css.push(change(target, moving, p.timing ?? this.d.timing)), rules.forEach((i, k) => this.css.push(`${states.selector(i.when, target)}{${inkCss(i, colour3, widths[k + 1])}}`)), p.pulse && this.css.push(`@media (prefers-reduced-motion:no-preference){${states.selector(p.pulse.when, target)}{opacity:1}}`);
  }
};
function pulseOf(s, d) {
  for (let [k, v] of Object.entries(s)) {
    if (typeof v == "string" && ["path", "line", "dot", "rect", "elbow", "fan", "wave"].includes(k) && Object.hasOwn(d.paints, v) && d.paints[v].pulse) return v;
    if (["group", "shapes", "needle"].includes(k) && Array.isArray(v)) for (let x of v) {
      let p = pulseOf(x, d);
      if (p) return p;
    }
  }
  return null;
}
function pulseCss(name2, layer, sides, target, d, states) {
  let { when, from, to, seconds: t } = d.paints[name2].pulse, on = [...when, ...layer.on ?? []];
  return [
    `@keyframes k-${word2(name2)}{from{opacity:${n3(from)}}to{opacity:${n3(to)}}}`,
    ...(sides ? ["left", "right"] : [null]).map((side2) => `${states.selector(side2 ? [side2, ...on] : on, `${target}${side2 ? `.on-${side2}` : ""}`, !0)}{animation:k-${name2} ${seconds(t)} ease-in-out infinite alternate}`)
  ];
}
var glowCss = (g, colour3) => `drop-shadow(0 0 calc(var(--${g.steady ? "glow" : "shine"}) * ${n3(g.size)}) ${colour3(g.colour)})`;
function levelsOf(layer) {
  let apart3 = (a, b) => a.some((t) => b.includes(t.startsWith("not ") ? t.slice(4) : `not ${t}`)), on = [];
  return (layer.glow ?? []).map(({ when = [] }) => {
    let found = on.findIndex((l) => l.every((w) => apart3(w, when))), i = found < 0 ? on.length : found;
    return (on[i] ??= []).push(when), i;
  });
}
function layerCss(layer, sides, target, d, colour3, states) {
  let out = [], on = layer.on ?? [];
  if (on.length || sides) {
    out.push(`${target}{opacity:0}`, on.length || layer.timing ? change(target, ["opacity"], layer.timing ?? d.timing) : "");
    for (let side2 of sides ? ["left", "right"] : [null]) out.push(`${states.selector(side2 ? [side2, ...on] : on, `${target}${side2 ? `.on-${side2}` : ""}`, !0)}{opacity:1}`);
  }
  if (layer.raise) for (let l of /* @__PURE__ */ new Set([0, ...levelsOf(layer)])) out.push(`${states.selector(layer.raise, l ? `${target}-g${l}` : target, !0)}{z-index:1}`);
  let levels2 = levelsOf(layer), holder = (i) => levels2[i] ? `${target}-g${levels2[i]}` : target;
  return (layer.glow ?? []).map((g, i) => {
    if (!g.on) return { when: g.when ?? [], css: glowCss(g, colour3) };
    let beam = `--beam${i}`;
    return out.push(`${holder(i)}{${beam}:${colour3(g.colour)}}`, ...g.on.map((o) => `${states.selector(o.when, holder(i), !0)}{${beam}:${colour3(o.colour)}}`)), { when: g.when ?? [], css: glowCss(g, () => `var(${beam})`) };
  }).forEach((g, i) => out.push(`${states.selector(g.when, holder(i), !0)}{filter:${g.css}}`)), out;
}
function gradientOf(name2, g, colour3) {
  let id = `g-${word2(name2)}`;
  return {
    node: node("linearGradient", { id, x1: n3(g.from[0]), y1: n3(g.from[1]), x2: n3(g.to[0]), y2: n3(g.to[1]) }, g.stops.map((s, i) => node("stop", { class: `${id}-${i}`, offset: n3(s.at) }))),
    css: g.stops.map((s, i) => `.${id}-${i}{stop-color:${colour3(s.colour)}${s.alpha === void 0 ? "" : `;stop-opacity:${n3(s.alpha)}`}}`).join("")
  };
}
function drawTuner(good, { head, hz: hz5 }, box2) {
  if (!isCheckedDrawing(good)) throw new Error("a tuner drawing that is not checked is not drawn");
  let d = good.drawing, colour3 = colourOf2(d), states = new States(), paints = new Paints(d, colour3, states), seats = layout(hz5.length, head), css = [], all = {
    centre: 180,
    "nut.y": 300,
    "end.y": 560,
    strings: hz5.length,
    crown: head.shape === "crown" ? 1 : 0,
    inline: head.shape === "inline" ? 1 : 0,
    "posts.top": Math.min(...seats.map((p) => p.postY)),
    "posts.left": Math.min(...seats.map((p) => p.postX)),
    band: placeOf(3)
  }, ofString = seats.map((p, i) => ({
    i,
    "post.x": p.postX,
    "post.y": p.postY,
    "post.r": p.postRadius,
    "string.x": p.stringX,
    "peg.x": p.pegX,
    "peg.y": p.pegY,
    "peg.angle": p.pegAngle,
    "nut.x": p.nutX,
    "end.x": p.endX,
    side: p.side === "left" ? -1 : 1,
    octaves: Math.log2(finite2(hz5[i]) / 82)
  }));
  css.push(".layer,.layer div,.layer svg{position:absolute;inset:0;width:100%;height:100%}.layer{isolation:isolate}.layer svg{display:block;overflow:visible}");
  let mixes = Object.entries(d.colours ?? {}).map(([n5, m]) => `${mixed2(n5)}:color-mix(in srgb,${colour3(m.of)} ${n3(m.part)}%,${colour3(m.into)})`).join(";");
  mixes && css.push(`.art{${mixes}}`), css.push(`:where(.art.inTune) .s.done.chosen{--now:var(--good);--hot:${d.tones.inTune?.hot ? colour3(d.tones.inTune.hot) : "var(--good)"};${mixes}}`);
  let gradients = Object.entries(d.gradients ?? {}).map(([n5, g]) => gradientOf(n5, g, colour3));
  css.push(...gradients.map((g) => g.css));
  let moves = /* @__PURE__ */ new Map(), moved = (n5, about, turn, slide) => {
    let by = (v, unit) => `calc(var(--needle) * ${n3(v)}${unit})`, way = [slide.some(Boolean) && `translate(${slide.map((v) => by(v, "px")).join(",")})`, turn && `rotate(${by(turn, "deg")})`].filter(Boolean).join(" ");
    if (!way) return n5;
    let rule = `transform-origin:${about.map((v) => `${n3(v)}px`).join(" ")};transform:${way}`, name2 = moves.get(rule) ?? `n${moves.size}`;
    return moves.has(rule) || (moves.set(rule, name2), css.push(`.${name2}{${rule}}`)), { ...n5, attributes: { ...n5.attributes, class: `needle ${name2}` }, moves: { about, turns: turn !== 0, slide } };
  };
  css.push(".needle{transition:transform .12s linear}", ".glows{will-change:transform}");
  let defs = () => node("svg", { viewBox: "0 0 1 1" }, [node("defs", {}, [node("clipPath", { id: CLIP }, [node("path", { d: OUTLINES[head.shape] })]), ...gradients.map((g) => structuredClone(g.node))])]), layers = (list3, viewBox, more, box3) => [node("div", { class: "layer" }, [defs()]), ...list3.map((layer, l) => {
    let name2 = `${box3}${l}`, watches = [layer.on, layer.raise, ...(layer.glow ?? []).map((g) => g.when)], stays = box3 === "b" && d.gauge.side === "right", sides = layer.per === "side" && !stays;
    css.push(...layerCss(layer, sides, `.${name2}`, d, colour3, states));
    let pulsing = [...new Set(layer.shapes.map((s) => pulseOf(s, d)).filter((p) => p !== null))];
    for (let p of pulsing) css.push(...pulseCss(p, layer, sides, `.${name2}-${word2(p)}`, d, states));
    let draw = (own3, seat, classes = "", string) => {
      let env = { ...all, ...more, ...own3 }, at = (e) => ({ env: e, seat, shape: head.shape, with: at, moved, ink: (n5, paint) => paints.ink(n5, paint, e) }), round2 = Math.max(0, ...levelsOf(layer)), svg3 = (list4, more2 = "") => Array.from({ length: round2 }, (_, i) => i + 1).reduce((inside, l2) => states.watched(node("div", { class: `${name2}-g${l2}${l2 === round2 ? more2 : ""}${classes} glows` }, [inside], string), watches, env), drawing2(list4, round2 ? "" : more2)), drawing2 = (list4, more2) => states.watched(node("svg", { class: `${name2}${more2}${classes}${layer.glow ? " glows" : ""}`, viewBox }, list4.flatMap((s) => shape(s, at(env))), string), watches, env), runs = [];
      for (let s of layer.shapes) {
        let p = pulseOf(s, d), last = runs.at(-1);
        last?.p === p ? last.shapes.push(s) : runs.push({ p, shapes: [s] });
      }
      return runs.map(({ p, shapes }) => svg3(shapes, p ? ` ${name2}-${word2(p)}` : ""));
    };
    return node("div", { class: "layer" }, layer.per === "string" ? seats.flatMap((p, i) => draw(ofString[i], p, " s", i)) : layer.per === "side" && stays ? draw({ d: 1 }, null) : layer.per === "side" ? [...draw({ d: -1 }, null, " on-left"), ...draw({ d: 1 }, null, " on-right")] : draw({}, null));
  })], { x, y, width, height } = d.picture.crop, [up, across, down] = d.picture.spill ?? [0, 0, 0], view = [x - across, y - up, width + 2 * across, height + up + down].map(n3).join(" "), own2 = d.gauge.space !== "picture";
  if (own2 && !box2) throw new Error("this gauge needs a box of its own");
  let gaugeView = own2 ? `0 0 ${n3(box2.W)} ${n3(box2.H)}` : view, picture2 = { viewBox: view, nodes: layers(d.picture.layers, view, {}, "a") }, gauge2 = { viewBox: gaugeView, nodes: layers(d.gauge.layers, gaugeView, own2 ? { W: box2.W, H: box2.H, u: box2.u } : {}, "b") };
  return css.push(...paints.css, "@media (prefers-reduced-motion:reduce){.art *{animation:none!important}.needle{transition:none}}"), { picture: picture2, gauge: gauge2, css: css.filter(Boolean).join(`
`) };
}
var stateOf = (s, focused = null) => ({
  classes: ["art", ...MARKS.filter((m) => s.marks[m]), ...s.marks.live || s.marks.checkPeg ? ["on"] : []],
  strings: s.strings.map((x, i) => [...STRING_MARKS.filter((m) => x[m]), ...focused === i ? ["focused"] : []]),
  needle: finite2(s.gauge.needle),
  style: [["--needle", String(finite2(s.gauge.needle))]]
});
function classesOf(n5, state) {
  let names = (n5.watch ?? []).filter((w) => holds(w.test, (name2) => name2 === "needle" ? state.needle : name2 === "away" ? Math.abs(state.needle) : Object.hasOwn(w.env, name2) ? w.env[name2] : refuse2("unknown name", name2))).map((w) => w.name);
  return [n5.attributes.class ?? "", ...n5.string === void 0 ? [] : state.strings[n5.string] ?? [], ...names].filter(Boolean).join(" ");
}
function frameOf(good) {
  if (!isCheckedDrawing(good)) throw new Error("a tuner drawing that is not checked is not drawn");
  let { frame, backdrop } = good.drawing, d = good.drawing, css = colourOf2(d), variables = [];
  if (!frame && !backdrop) return null;
  let colour3 = (c) => {
    if (!d.colours || !Object.hasOwn(d.colours, c)) return css(c);
    let name2 = `--frame-${word2(c)}`, value = (x) => x !== "transparent" && Object.hasOwn(d.colours, x) ? mix(x) : css(x), mix = (x) => {
      let m = d.colours[x];
      return `color-mix(in srgb,${value(m.of)} ${n3(m.part)}%,${value(m.into)})`;
    };
    return variables.some(([n5]) => n5 === name2) || variables.push([name2, mix(c)]), `var(${name2})`;
  }, rules = ["svg{position:absolute;inset:0;display:block}"], plain3 = frame && { values: frame.values, paints: Object.fromEntries(Object.keys(frame.paints).map((n5) => [n5, {}])), layers: frame.layers.map(({ glow, ...l }, i) => glow ? { ...l, class: l.class ?? `glow${i}` } : l) };
  frame?.defaults && rules.push(`${frame.defaults.elements.map((e) => ["path", "rect", "circle"].includes(e) ? e : refuse2("not an element", e)).join(",")}{${inkCss(frame.defaults, colour3)}}`), frame?.layers.forEach((l, i) => {
    if (l.glow) {
      let name2 = `--frame-glow${i}`;
      variables.push([name2, glowCss({ ...l.glow, steady: !0 }, colour3)]), rules.push(`svg.${/^[a-z][a-z0-9-]*$/.test(plain3.layers[i].class) ? plain3.layers[i].class : refuse2("not a class", l.class)}{filter:var(${name2})}`);
    }
  });
  for (let [name2, p] of Object.entries(frame?.paints ?? {})) rules.push(`.${word2(name2)}{${inkCss(p, colour3, p.width)}}`);
  backdrop && rules.push(`.backdrop-outside{fill:${colour3(backdrop.outside)};fill-rule:evenodd}`, backdrop.edge ? `.backdrop-edge{fill:none;stroke:${colour3(backdrop.edge.colour)};stroke-width:${n3(backdrop.edge.width)}}` : "");
  let text2 = rules.filter(Boolean).join("");
  return { variables, draw: (box2, at) => {
    let W = finite2(box2.width), H = finite2(box2.height), outline = backdrop && written2(commands(backdrop.d, { W, H }));
    return { svg: (outline ? `<svg viewBox="0 0 ${n3(W)} ${n3(H)}" width="${n3(W)}" height="${n3(H)}"><path class="backdrop-outside" d="M0 0H${n3(W)}V${n3(H)}H0Z${outline}"/>${backdrop.edge ? `<path class="backdrop-edge" d="${outline}"/>` : ""}</svg>` : "") + (plain3 ? drawFrame(plain3, box2, at).svg : ""), css: text2 };
  } };
}

// src/tuner/art-host.ts
var SVG2 = "http://www.w3.org/2000/svg";
function around([vx, vy, vw, vh], { width: W, height: H }, what, margin) {
  let k = Math.min(W / vw, H / vh), ox = (W - k * vw) / 2, oy = (H - k * vh) / 2, left = Math.max(0, Math.floor(ox + (what.x - vx) * k - margin)), top2 = Math.max(0, Math.floor(oy + (what.y - vy) * k - margin)), width = Math.max(1, Math.min(Math.ceil(W), Math.ceil(ox + (what.x + what.width - vx) * k + margin)) - left), height = Math.max(1, Math.min(Math.ceil(H), Math.ceil(oy + (what.y + what.height - vy) * k + margin)) - top2);
  return { left, top: top2, width, height, viewBox: [vx + (left - ox) / k, vy + (top2 - oy) / k, width / k, height / k] };
}
var union = (a, b) => {
  let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};
function reach(b, { about: [ax = 0, ay = 0], turns, slide: [sx = 0, sy = 0] }) {
  let far = turns ? Math.max(...[b.x, b.x + b.width].flatMap((x) => [b.y, b.y + b.height].map((y) => Math.hypot(x - ax, y - ay)))) : 0, all = turns ? { x: ax - far, y: ay - far, width: 2 * far, height: 2 * far } : b;
  return { x: all.x - Math.abs(sx), y: all.y - Math.abs(sy), width: all.width + 2 * Math.abs(sx), height: all.height + 2 * Math.abs(sy) };
}
var STROKE = 10;
function mountArt(good) {
  return (boxes) => {
    let hosts = ["picture", "gauge"].map((name2) => {
      let host = document.createElement("div");
      host.style.cssText = "position:absolute;inset:0", boxes[name2].append(host);
      let inside = host.attachShadow({ mode: "closed" }), style = document.createElement("style"), root = document.createElement("div");
      return inside.append(style, root), { name: name2, style, root };
    }), changing = [], glowing = [], moving = [], fresh = !1, fit = () => {
      for (let { e, box: box2, view, moving: moving2 } of glowing) {
        let size2 = { width: parseFloat(getComputedStyle(box2).width), height: parseFloat(getComputedStyle(box2).height) }, glow = parseFloat(getComputedStyle(box2).getPropertyValue("--glow")) || 0;
        if (!(size2.width > 0 && size2.height > 0)) continue;
        let k = Math.min(size2.width / view[2], size2.height / view[3]), own2 = e.getBBox(), what = moving2.reduce((all, m) => union(all, reach(m.e.getBBox(), m.n.moves)), own2), at = around(view, size2, what, STROKE * k + 3 * glow), outer = e;
        for (let up = outer.parentNode; up?.getAttribute?.("class")?.split(" ").includes("glows"); up = up.parentNode) outer = up;
        outer.style.cssText = `left:${at.left}px;top:${at.top}px;right:auto;bottom:auto;width:${at.width}px;height:${at.height}px`, e.setAttribute("viewBox", at.viewBox.join(" "));
      }
    }, make3 = (n5) => {
      let e = n5.name === "div" ? document.createElement("div") : document.createElementNS(SVG2, n5.name);
      for (let [k, v] of Object.entries(n5.attributes)) e.setAttribute(k, v);
      (n5.string !== void 0 || n5.watch) && changing.push({ e, n: n5, was: n5.attributes.class ?? "" });
      let before = moving.length;
      return e.append(...n5.children.map(make3)), n5.moves && moving.push({ e, n: n5 }), n5.name === "svg" && n5.attributes.class?.split(" ").includes("glows") && glowing.push({ e, box: hosts[0].root, view: n5.attributes.viewBox.split(" ").map(Number), moving: moving.slice(before) }), e;
    }, sizes = new ResizeObserver(fit);
    for (let { root } of hosts) sizes.observe(root);
    return {
      draw({ head, hz: hz5, box: box2 }) {
        let art = drawTuner(good, { head, hz: hz5 }, box2 ?? void 0);
        changing = [], glowing = [], moving = [];
        for (let { name: name2, style, root } of hosts) {
          style.textContent = `.art{position:absolute;inset:0}
${art.css}`;
          let from = glowing.length;
          root.replaceChildren(...art[name2].nodes.map(make3));
          for (let g of glowing.slice(from)) g.box = root;
        }
        fresh = !0;
      },
      state(screen, focused) {
        let state = stateOf(screen, focused), names = state.classes.join(" ");
        for (let { root } of hosts) {
          root.className !== names && (root.className = names);
          for (let [k, v] of state.style) root.style.setProperty(k, v);
        }
        for (let c of changing) {
          let now3 = classesOf(c.n, state);
          now3 !== c.was && (c.e.setAttribute("class", now3), c.was = now3);
        }
        fresh && (fresh = !1, fit());
      }
    };
  };
}
var named2 = (names) => (n5) => {
  if (!Object.hasOwn(names, n5)) throw new Error(`no name ${n5}`);
  return names[n5];
}, SUMS = { number: (sum2, names) => evaluate(parseExpr(sum2), named2(names)), holds: (test, names) => holds(parseComparison(test), named2(names)) };
function tunerLook(good, page = {}) {
  let frame = frameOf(good);
  return { ...page, drawing: good.drawing, sums: SUMS, art: mountArt(good), frame: frame && ((box2, at) => frame.draw(box2, at)), frameStyle: frame?.variables ?? [], ownRing: drawsFocus(good.drawing) };
}

// src/tuner/views/console.css
var console_default = `/* Only when this view is the whole page (directly in its main). */
body:has(>main>.console){padding:8px}
.console{--rail:16px;--gap:4px;
flex:1;width:100%;max-width:36em;display:flex;flex-direction:column;gap:var(--gap);color:var(--ink);text-transform:var(--letters);line-height:1.15;
font-family:var(--font);font-weight:600;font-stretch:condensed}
.console p{margin:0}.console i{display:block}

/* Frame: an elbow is a box with two thick borders and one round corner. */
.console header,.console section,.console footer{position:relative;padding-left:calc(var(--rail) + 6px)}
.elbow{position:absolute;left:0;top:0;width:44px;height:26px;color:var(--trim);border:0 solid;border-width:14px 0 0 var(--rail);border-top-left-radius:24px}
.elbow.low{top:auto;bottom:0;border-width:0 0 14px var(--rail);border-radius:0 0 0 24px}
.title,.bars,.order,.choice{display:flex;gap:var(--gap)}
.title{height:18px;align-items:center;padding-left:28px;margin-bottom:8px}.title .elbow{height:30px;border-top-width:18px}
.count{color:var(--ask);font-size:17px;white-space:nowrap;padding:0 4px}
.bar{flex:1;height:100%;background:var(--trim);border-radius:0 9px 9px 0}
.choice{height:38px;margin-bottom:8px}.cap{width:18px;background:var(--note);border-radius:19px 0 0 19px}.block{width:7px;background:var(--note)}
.console #instrument{flex:1;min-width:0;height:100%;border:0;border-radius:0;background:var(--panel);color:var(--note);font:inherit;font-size:clamp(14.5px,4.1vw,22px);text-transform:inherit;padding:0 8px;align-items:center;white-space:nowrap}
.string{background:var(--panel);font-size:13px;padding:0 7px;text-align:right;display:grid;align-content:center;white-space:nowrap}
header .bars{height:8px;padding-left:22%}header .bars i:nth-child(1){flex:3;background:var(--ask)}header .bars i:nth-child(2){flex:5;background:var(--ink)}header .bars i:nth-child(3){width:14px;background:var(--trim2)}
header>.elbow.low{top:34px;width:calc(22% + 13px);height:auto;color:var(--trim2);border-bottom-width:8px}
.console section{flex:1;display:flex;flex-direction:column}
section>.elbow{color:var(--trim2);height:54px;border-top-width:9px}
.rail{position:absolute;left:0;top:58px;bottom:0;width:var(--rail);background:var(--trim)}
.order{min-height:20px;padding-left:26px;align-items:start}.order i{height:9px;background:var(--trim3);flex:1;min-width:8px}.order i:last-child{flex:0 0 14px}
#advice{font-size:16px;line-height:1;padding:0 3px;text-align:center;transition:opacity .15s}#advice.long{font-size:13.5px}#advice:empty{display:none}#advice.faded{opacity:.65;transition:opacity .9s}
.console footer{padding:0 24px 0 calc(var(--rail) + 8px)}
footer .elbow{color:var(--note);width:34px;height:38px;border-width:10px 0 0 var(--rail);border-radius:0}
footer .elbow.right{left:auto;right:0;width:34px;border-width:10px var(--rail) 0 0;border-top-right-radius:20px}
footer .elbow.low{color:var(--trim2);top:42px;height:auto;border-width:0 0 10px var(--rail);border-radius:0 0 0 20px}
footer .elbow.low.right{border-width:0 var(--rail) 10px 0;border-radius:0 0 20px 0}
footer .bars{height:10px;padding:0 14px}footer .bars i{flex:3;background:var(--ink)}footer .bars i:nth-child(2){background:var(--ask)}footer .bars i:nth-child(3){flex:2;background:var(--trim)}footer .bars i:nth-child(4){background:linear-gradient(var(--trim) 35%,var(--back) 35% 55%,color-mix(in srgb,var(--trim2) 85%,var(--back)) 55%)}
footer .bar{height:10px;border-radius:0;margin:0 14px}
.console #caption{min-height:44px;max-width:none;margin:5px 0;display:grid;place-content:center;font-size:19px;color:var(--ink)}.console #caption.long{font-size:14.5px}
.buttons{display:flex;justify-content:center;gap:14px;height:40px;margin-bottom:7px}
/* In a check the menu is hidden and the bar fills its place. Its only button is Try again, when that can help. */
.choice:has(#instrument[hidden]) .block{flex:1}.buttons:not(:has(button:not([hidden]))){display:none}
.console button{font:inherit;font-size:18px;white-space:nowrap;text-transform:inherit;color:var(--noteInk);border:0;padding:0 1.2em;background:var(--ask)}.console #start{position:relative;background:var(--accent);font-weight:600;padding:0 1.2em}.console #start::before{content:'';position:absolute;inset:1px -5px;border:solid var(--accent);border-width:0 2px;border-radius:inherit}

/* One unit of the drawing is --u. The neck's right edge is 200 of them from the left, and the meter gets what is left. */
.stage{flex:1 1 0;min-height:330px;container-type:size;position:relative}
#picture,.gauge{--u:min(100cqh / 532,70cqw / 288);--left:max(0px,min((100cqw - 288 * var(--u)) / 2,100cqw - 200 * var(--u) - 220px));position:absolute;bottom:0}
#picture{left:var(--left);width:calc(288 * var(--u));height:calc(532 * var(--u));overflow:visible;clip-path:inset(-30px -30px 0);touch-action:manipulation;max-width:none}

/* Colour and glow rise quickly when a note starts and fade slowly when it ends. */
@property --now{syntax:'<color>';inherits:true;initial-value:transparent}
@property --shine{syntax:'<length>';inherits:true;initial-value:0px}
#picture,.gauge{--now:var(--note);--shine:0px;transition:--now .9s ease-out,--shine .9s ease-out}
#picture.live,.gauge.live{--shine:var(--glow);transition:--now .15s,--shine .15s}
#picture.live.sharp,.gauge.live.sharp{--now:var(--sharp)}#picture.live.inTune,.gauge.live.inTune,#picture.live.inTune .done.chosen{--now:var(--good)}#picture.checkPeg,.gauge.checkPeg{--now:var(--ask);--shine:var(--glow)}

#picture path,#picture rect,#picture circle{fill:none;stroke-linecap:round;stroke-linejoin:round}
#picture .outline{stroke:var(--line);stroke-width:3}#picture rect.outline{fill:var(--back)}.fret{stroke:var(--faint);stroke-width:2.5}
#picture .inset{stroke:var(--edge);stroke-width:15}#picture .inset.cover{stroke:var(--back);stroke-width:12.5}.guide{stroke:var(--edge);stroke-width:1.2}
.post{stroke:var(--faint);stroke-width:2}#picture .string{stroke:var(--faint);stroke-width:2}
#picture .touch{stroke:transparent;stroke-width:13;stroke-linecap:butt;cursor:pointer}
#picture .string.chosen{stroke:var(--now);stroke-width:3;transition:stroke-width .9s}#picture.live .string.chosen{stroke-width:5.5;transition:stroke-width .15s}
.post.chosen{stroke:var(--now)}#picture .post.chosen .inner{fill:var(--now)}
.string.chosen,.post.chosen,.peg.chosen{filter:drop-shadow(0 0 var(--shine) var(--now)) drop-shadow(0 0 calc(var(--shine) / 2) var(--now))}
#picture .core{stroke:transparent;stroke-width:1.8;transition:stroke .9s}#picture.live .core.chosen{stroke:color-mix(in srgb,var(--now) 50%,var(--bright));transition:stroke .15s}
.buzz{stroke:var(--now);stroke-width:1.2;opacity:0;transition:opacity .9s}.live .buzz.chosen{opacity:.75;transition:opacity .15s;animation:buzz .5s ease-in-out infinite alternate}@keyframes buzz{from{opacity:.4}to{opacity:.9}}
.peg{cursor:pointer;outline:none;--peg:color-mix(in srgb,var(--ink) 80%,var(--soft))}.peg text{font-size:19px;fill:var(--peg)}
#picture .knob{fill:color-mix(in srgb,var(--edge),var(--back))}#picture :is(.knob,.shaft){stroke:color-mix(in srgb,var(--edge) 73%,var(--peg));stroke-width:2.5}
#picture .ring{fill:transparent;stroke:transparent;stroke-width:2.5}#picture .tick{display:none;stroke:var(--goodInk);stroke-width:2.5}
#picture .peg.chosen .knob{stroke:var(--now);fill:color-mix(in srgb,var(--now) 22%,var(--back));transition:fill .9s}.peg.chosen .shaft{stroke:var(--now)!important}.peg.chosen text{fill:var(--now);transition:fill .9s}
/* Finished: green, with a tick. */
#picture .post.done .inner{fill:color-mix(in srgb,var(--good) 55%,var(--back));stroke:var(--good)}#picture .peg.done .knob{fill:var(--good);stroke:color-mix(in srgb,var(--good) 80%,var(--bright))}#picture .peg.done .shaft{stroke:var(--good)!important}
.peg.done{filter:drop-shadow(0 0 calc(var(--glow) * .83) color-mix(in srgb,var(--good) 80%,var(--back)))}#picture .peg.done text{fill:var(--goodInk);transform:translateX(6px)}#picture .peg.done .tick{display:inline}
#picture:not(.live,.checkPeg) .done.chosen{--now:var(--good)}
/* Sounding: the peg fills and gets a ring. */
#picture.live .peg.chosen .knob,#picture.checkPeg .peg.chosen .knob{fill:var(--now);stroke:color-mix(in srgb,var(--now) 65%,var(--bright));transition:fill .15s}#picture.live .peg.chosen text,#picture.checkPeg .peg.chosen text{fill:var(--noteInk);transition:fill .15s}
#picture.live.inTune .peg.done.chosen text{fill:var(--goodInk);transition:none}
#picture .peg.chosen .ring{transition:stroke .9s}#picture.live .peg.chosen .ring,#picture.checkPeg .peg.chosen .ring{stroke:var(--now);transition:stroke .15s}
#picture .peg.suspected .ring{stroke:var(--bright);stroke-dasharray:5 5}#picture .string.suspected{stroke:var(--bright);stroke-width:3;stroke-dasharray:7 6}
#picture .peg:focus-visible .ring{stroke:color-mix(in srgb,var(--focus) 45%,var(--bright));stroke-width:4}

.gauge{left:calc(var(--left) + 200 * var(--u) + 10px);right:2px;max-width:300px;display:grid;gap:4px;font-size:13px}
.gauge{overflow-x:clip}.gauge p{white-space:nowrap}
.name{display:flex;gap:6px;color:var(--trim2);font-size:14px}.name i{flex:1;background:var(--trim2)}
.status{background:var(--panel);color:var(--now);padding:3px 6px;font-size:14px}
.stripe{display:flex;gap:3px;height:4px}.stripe i{flex:3;background:var(--trim2)}.stripe i:nth-child(2){flex:1;background:var(--trim)}.stripe i:nth-child(3){flex:4;background:var(--trim3)}
.scale{position:relative;height:13px;font-size:12px;margin:0 12px}.scale span{position:absolute;transform:translateX(-50%)}
.track{position:relative;height:42px;display:flex;margin:0 12px}
.light{flex:1;margin:0 1px;display:grid!important;align-content:space-between;--lamp:var(--ink)}.light:nth-child(-n+4),.light:nth-child(n+17):nth-child(-n+20){--lamp:var(--trim3)}
.light::before,.light::after{content:'';height:14px;border:1px solid var(--edge);transition:background .9s,border-color .9s,box-shadow .9s}
.lit::before,.lit::after{background:color-mix(in srgb,var(--lamp) 45%,var(--back));border-color:transparent}
.live .lit::before,.live .lit::after{background:var(--lamp);box-shadow:0 0 calc(var(--glow) * .83) var(--lamp);transition-duration:.15s}.gauge.inTune .light.lit{--lamp:var(--good)}
.track::before{content:'';position:absolute;left:0;right:0;top:19px;height:4px;background:var(--edge)}
.zero{position:absolute;left:50%;top:-1px;bottom:-1px;width:6px;margin-left:-3px;background:var(--trim2);outline:2px solid var(--back)}
.needle{position:absolute;inset:0;transition:transform .12s linear}.needle i{position:absolute;left:50%;top:-2px;bottom:-5px;width:2px;margin-left:-1px;background:var(--now)}
.needle i::after{content:'';position:absolute;left:-5px;top:17px;width:12px;height:12px;background:var(--now);outline:2px solid var(--back);box-shadow:0 0 var(--shine) var(--now)}
.gauge:not(.read) .needle{display:none}
.value{position:relative;left:clamp(36px,12px + (100% - 24px) * var(--at),100% - 36px);width:max-content;height:16px;transform:translateX(-50%);color:var(--now);font-size:15px;line-height:16px}
.numbers{display:grid;gap:2px;border-left:6px solid var(--edge)}.numbers p{background:var(--panel);padding:2px 6px}
@container (max-height:350px){.gauge{gap:2px}.stripe{display:none}}
@supports (appearance:base-select){.console #instrument::picker(select){background:var(--back);border:2px solid var(--note);border-radius:0 var(--round) var(--round) 0}
.console #instrument option{border-color:var(--edge);color:var(--ink);font-size:17px}.console #instrument option::checkmark{color:var(--note)}}
@media (prefers-reduced-motion:reduce){.buzz,.live .buzz.chosen{animation:none}.needle{transition:none}}

/* A phone on its side: the drawing and meter fill the height on the left, and the rest of the frame sits beside them. */
@media (orientation:landscape) and (max-height:600px){
.console{min-height:0;max-width:60em;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:var(--gap) 10px}
.console section{grid-area:1/1/3;min-height:0}.console header{grid-area:1/2}.console footer{grid-area:2/2;align-self:end}
.stage{min-height:0}
/* On the tuner page, room under the buttons for the note about sound. */
body:has(>main>.console) .console footer{margin-bottom:30px}
}
/* The string being tuned sounds where the other tuning has it: a notice, and no reading (docs/low-g-plan.md, "Manual only"). */
#strung{margin:6px 0;text-align:center;text-wrap:balance}
/* With nothing to say it stays in the page, out of the way, so its words are announced when they come. */
#strung:empty{position:absolute;margin:0}
`;

// src/tuner/views/problem-text.ts
var ANDROID = "On Android, also check that your browser has the microphone permission in your device's Settings.";
function problemText2(problem, pluck2, checking = !1) {
  switch (problem) {
    case "notStarted":
      return checking ? "Getting the microphone ready\u2026" : `Tap Start tuning. ${pluck2}.`;
    case "microphoneBlocked":
      return checking ? `The microphone is blocked. Allow it for this site, then tap Try again. ${ANDROID}` : `The microphone is blocked. Allow it for this site, then try again. ${ANDROID}`;
    case "microphoneStopped":
      return checking ? "The microphone stopped. Another app may be using it. Tap Try again." : "The microphone stopped. Another app may be using it. Tap Start tuning to try again.";
    case "noMicrophone":
      return "This browser can't use the microphone. Try opening this page in Chrome.";
    case "microphoneFailed":
      return checking ? "The microphone didn't start. Close other apps that use it, then tap Try again." : "The microphone didn't start. Close other apps that use it, then try again.";
  }
}
var canTryAgain = (problem) => problem === "microphoneBlocked" || problem === "microphoneStopped" || problem === "microphoneFailed";

// src/tuner/views/headstock-picture.ts
function needle(cents) {
  return Math.sign(cents) * Math.sqrt(Math.min(Math.abs(cents), 100) / 100);
}
function picture(state) {
  let nothing = { look: "listening", needle: null, cents: null, turn: null, suspected: null };
  switch (state.kind) {
    case "notSure":
      return nothing;
    // No needle or cents: any of them would hint at a direction.
    case "notMoving":
      return { ...nothing, look: "checkPeg" };
    case "inTune":
      return { ...nothing, look: "inTune", needle: needle(state.cents), cents: state.cents };
    case "offPitch":
      return {
        look: state.direction === "tighten" ? "flat" : "sharp",
        needle: needle(state.cents),
        cents: state.cents,
        turn: state.direction,
        suspected: state.soundsLike
      };
  }
}
var NAMES4 = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
function noteName(hz5) {
  let n5 = Math.round(69 + 12 * Math.log2(hz5 / 440));
  return [NAMES4[n5 % 12], Math.floor(n5 / 12) - 1];
}
var heardHz = (target, cents) => target * 2 ** (cents / 1200), stringNumber = (instrument, i) => instrument.strings.length - i;

// src/tuner/views/words.ts
var NEWS_MS = 2500;
function instructions(s, shown3, sounding) {
  let { instrument, progress, problem, news } = s, name2 = (i, start2 = !1) => {
    let n5 = instrument.strings[i].name;
    return start2 ? n5[0].toUpperCase() + n5.slice(1) : n5;
  }, p = shown3.last, wanted = name2(progress.requested), pluck2 = `Pluck string ${stringNumber(instrument, progress.requested)}, ${wanted}`, advice = p?.suspected != null ? `If it is the ${wanted} string, ${p.turn} it slowly` : p?.turn ? `${p.turn === "tighten" ? "Tighten" : "Loosen"} the peg` : "";
  return {
    advice: progress.phase === "checking" ? "" : advice,
    caption: problem ? problemText2(problem, pluck2, s.mode === "check") : progress.phase === "checking" ? "Final check: play each string once" : shown3.checkPeg ? `The pitch isn't changing. Are you turning the ${wanted} peg?` : p?.suspected != null ? `Is that the ${wanted} string? It sounds like ${name2(p.suspected)}.` : shown3.live ? sounding : progress.phase === "finished" ? "All in tune. Ready to play!" : news && news.msAgo < NEWS_MS ? news.kind === "slipped" ? `${name2(news.string, !0)} is a little off. Pluck it again.` : `${name2(news.string, !0)} is in tune. Next: ${wanted}` : pluck2
  };
}
var centsText = (cents) => `${cents > 0 ? "+" : "\u2212"}${Math.abs(cents).toFixed(0)}\xA2`, readingText = (p) => p.look === "inTune" ? "IN TUNE \u2713" : `${p.look === "flat" ? "FLAT" : "SHARP"} \u2022 ${centsText(p.cents).replace("\xA2", " cents")}`, agoText = (seconds2) => seconds2 < 1 ? "just now" : seconds2 < 60 ? `${seconds2}s ago` : "a while ago";
function say(e, text2) {
  e.textContent !== text2 && (e.textContent = text2);
}
var strungText = (tuning, set2, offered) => offered ? `Heard a ${tuning} string, but the G string setting says ${set2}.` : `Heard a ${tuning} string. If yours is ${tuning}, turn on Offer Low G strings in the game's settings.`;

// src/tuner/views/controls.ts
var Controls = class {
  menu = document.createElement("select");
  start = document.createElement("button");
  again = document.createElement("button");
  /** Says the string sounds as another tuning has it. Always in the page, with words only when there is
   * something to say, so screen readers announce them. */
  strung = document.createElement("p");
  names = "";
  constructor(actions) {
    this.menu.id = "instrument", this.menu.setAttribute("aria-label", "Instrument"), this.start.id = "start", this.start.textContent = "Start tuning", this.again.id = "again", this.again.textContent = "Start over", this.menu.onchange = () => actions.chooseHead(this.menu.value), this.start.onclick = () => actions.start(), this.again.onclick = () => actions.startOver(), this.strung.id = "strung", this.strung.setAttribute("role", "status");
  }
  show(s) {
    this.names !== s.headNames.join() && (this.names = s.headNames.join(), this.menu.replaceChildren(...s.headNames.map((n5) => new Option(n5)))), this.menu.value !== s.head.name && (this.menu.value = s.head.name);
    let checking = s.mode === "check";
    this.menu.hidden = checking, this.start.textContent = checking ? "Try again" : "Start tuning", this.start.hidden = checking ? !canTryAgain(s.problem) : s.listening === "yes", this.start.disabled = s.listening === "starting", this.again.hidden = checking || !s.canStartOver, say(this.strung, s.strungAs ? strungText(s.strungAs.tuning, s.strungAs.set, s.lowGOffered) : "");
  }
};
function chooseByTouch(picture2, actions) {
  let pick2 = (e) => {
    let s = e.target.closest("[data-string]")?.dataset.string;
    s !== void 0 && actions.chooseString(Number(s));
  };
  picture2.addEventListener("click", pick2), picture2.addEventListener("keydown", (e) => {
    (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick2(e));
  });
}

// src/tuner/views/shown.ts
var GAP_MS = 250;
function shown2(heard) {
  return heard ? heard.reading.kind === "notMoving" ? { last: null, live: !1, checkPeg: !0, secondsAgo: 0 } : { last: picture(heard.reading), live: heard.msAgo < GAP_MS, checkPeg: !1, secondsAgo: Math.floor(heard.msAgo / 1e3) } : { last: null, live: !1, checkPeg: !1, secondsAgo: 0 };
}

// src/tuner/views/console-view.ts
var END_CENTS = 50, LIGHTS = 20, CROP = { x: 36, y: 8, width: 288, height: 532 }, twoDigits = (n5) => String(n5).padStart(2, "0"), hz = (n5) => `${n5.toFixed(1)} Hz`, ConsoleView = class {
  svg;
  gauge;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place, actions) {
    this.controls = new Controls(actions);
    let label = (cents, text2 = String(cents).replace("-", "\u2212")) => `<span style="left:${50 + cents}%">${text2}</span>`;
    place.innerHTML = `<style>${console_default}</style><div class="console">
      <header>
        <div class="title"><i class="elbow"></i><p class="count"></p><i class="bar"></i></div>
        <div class="choice"><i class="cap"></i><i class="block"></i><div class="string"><p class="which"></p><p class="note"></p></div></div>
        <div class="bars"><i></i><i></i><i></i></div><i class="elbow low"></i>
      </header>
      <section>
        <i class="elbow"></i><i class="rail"></i>
        <div class="order"><i></i><p id="advice"></p><i></i></div>
        <div class="stage"><svg id="picture" role="group" aria-label="Tuning head" viewBox="${CROP.x} ${CROP.y} ${CROP.width} ${CROP.height}"></svg>
          <div role="group" aria-label="Pitch deviation">
            <div class="name"><span>Pitch deviation</span><i></i></div>
            <p class="status"></p><div class="stripe"><i></i><i></i><i></i><i></i></div>
            <div class="scale">${label(-50)}${label(-25)}${label(0, "[0]")}${label(25, "+25")}${label(50, "+50")}</div>
            <div class="track">${'<i class="light"></i>'.repeat(LIGHTS)}<i class="zero"></i><div class="needle"><i></i></div></div>
            <p class="value"></p>
            <div class="numbers"><p class="heard"></p><p class="target"></p></div>
          </div></div>
      </section>
      <footer>
        <i class="elbow"></i><i class="elbow right"></i><div class="bars"><i></i><i></i><i></i><i></i></div>
        <p id="caption" role="status"></p><div class="buttons"></div>
        <i class="elbow low"></i><i class="elbow low right"></i><i class="bar"></i>
      </footer></div>`, this.find = (css) => place.querySelector(css), this.svg = place.querySelector("svg"), this.gauge = this.find('[aria-label="Pitch deviation"]'), this.find(".cap").after(this.controls.menu), this.find(".buttons").before(this.controls.strung), this.find(".buttons").append(this.controls.start, this.controls.again), chooseByTouch(this.svg, actions);
  }
  show(s) {
    let { instrument, progress } = s, now3 = shown2(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now3.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    let look2 = `${now3.checkPeg ? "checkPeg" : now3.last?.look ?? "listening"} ${now3.live ? "live" : ""}`;
    this.svg.setAttribute("class", look2), this.gauge.className = `gauge here ${now3.last ? "read" : ""} ${look2}`;
    let number = stringNumber(instrument, string), { advice, caption } = instructions(s, now3, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${instrument.name} // ${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`), say(this.find(".which"), `String ${twoDigits(number)}`), say(this.find(".note"), `Note ${noteName(target.hz).join("")}`), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now3.live), this.find("#advice").classList.toggle("long", advice.length > 20), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 60), say(this.find(".target"), `Target ${hz(target.hz)}`), this.meter(now3, s.listening, target.hz);
  }
  meter({ last: p, live, checkPeg, secondsAgo }, listening, target) {
    say(this.find(".status"), checkPeg ? "Check the peg" : p ? live ? readingText(p) : `Last heard ${agoText(secondsAgo)}` : { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening]), say(this.find(".heard"), `Heard ${p ? hz(heardHz(target, p.cents)) : "\u2014"}`);
    let cents = p?.cents ?? 0, at = Math.max(-END_CENTS, Math.min(END_CENTS, cents)), text2 = centsText(cents);
    say(this.find(".value"), p ? cents < -END_CENTS ? `\u25C0 [${text2}]` : cents > END_CENTS ? `[${text2}] \u25B6` : `[${text2}]` : ""), this.gauge.style.setProperty("--at", String(0.5 + at / 100)), this.find(".needle").style.transform = `translateX(${at}%)`, this.gauge.querySelectorAll(".light").forEach((e, i) => {
      let fromEnd = cents < 0 ? i : LIGHTS - 1 - i, reached = Math.max(1, Math.floor((END_CENTS - Math.abs(at)) / 5));
      e.classList.toggle("lit", !!p && (p.look === "inTune" || fromEnd < reached));
    });
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset.string))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    let places2 = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], each = (make3) => places2.map(make3).join("");
    this.svg.innerHTML = `
      <clipPath id="inside"><path d="${outline}"/></clipPath>
      <g clip-path="url(#inside)"><path class="inset" d="${outline}"/><path class="inset cover" d="${outline}"/></g>
      <path class="guide" d="M${180} ${CROP.y}V${560}${each((p) => {
      let r = p.postRadius + 9;
      return `M${p.postX - r} ${p.postY}h${2 * r}M${p.postX} ${p.postY - r}v${2 * r}`;
    })}"/>
      <path class="fret" d="${FRET_LINES}"/>
      <path class="outline" d="${outline}${NECK_EDGES}"/>
      <rect class="outline" ${nutBox(10)} rx="3"/>
      ${each((p, i) => `<g class="post" data-string="${i}"><circle cx="${p.postX}" cy="${p.postY}" r="${p.postRadius + 2}"/><circle class="inner" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius * 0.5}"/></g>`)}
      ${each((p, i) => `<path data-string="${i}" class="string" d="${stringLine(p)}"/>`)}
      ${each((p, i) => `<path data-string="${i}" class="core" d="${stringLine(p)}"/>`)}
      ${each((p, i) => `<path data-string="${i}" class="buzz" d="${buzz(p)}"/>`)}
      ${each((p, i) => `<path data-string="${i}" class="touch" d="${stringLine(p)}"/>`)}
      ${each((p, i) => peg(p, stringNumber(instrument, i), instrument.strings[i].name, i, head.shape === "inline"))}`;
  }
};
function buzz(p) {
  let run = (x1, y1, x2, y2, t) => {
    let length = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length;
    return [4, 7, 10, 7, 4].map((half, n5) => {
      let along = length * t + (n5 - 2) * 4, x = x1 + dx * along, y = y1 + dy * along;
      return `M${(x - dy * half).toFixed(1)} ${(y + dx * half).toFixed(1)}L${(x + dy * half).toFixed(1)} ${(y - dx * half).toFixed(1)}`;
    }).join("");
  };
  return run(p.stringX, p.postY, p.nutX, 300, 0.5) + run(p.nutX, 300, p.endX, 560, 0.3) + run(p.nutX, 300, p.endX, 560, 0.67);
}
function peg(p, number, name2, i, crowded) {
  let x = p.pegX + (p.side === "right" ? 5 : -5), y = p.pegY;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name2}">
    <circle class="ring" cx="${x}" cy="${y}" r="${crowded ? 23 : 29}"/>
    <g transform="translate(${p.pegX} ${y}) rotate(${p.pegAngle}) scale(1 ${crowded ? 0.8 : 1})">
      <path class="shaft" d="M14 -7H19V7H14M19 -5H25M19 5H25"/>
      <path class="knob" d="M-12 -19H5Q9 -19 10.5 -15L14.5 -6V6L10.5 15Q9 19 5 19H-12Q-25 12 -25 0Q-25 -12 -12 -19Z"/></g>
    <path class="tick" d="M${x - 16} ${y + 0.5}l3.5 4l6 -9"/>
    <text x="${x}" y="${y + 6.5}" text-anchor="middle">${twoDigits(number)}</text></g>`;
}

// src/tuner/views/headstock.css
var headstock_default = `/* Upright, the parts sit straight in the page's column. Its type and buttons are its own, so it looks the same on any page. */
.headstock{display:contents;font:16px var(--smallFont)}
.headstock #caption{min-height:2.8em;margin:8px 0;font-size:1.2em;font-weight:600;text-align:center;max-width:24em;text-wrap:balance}
.headstock button{font:inherit;color:var(--ink);background:var(--panel);border:1.5px solid var(--edge);border-radius:var(--pressRound);padding:.6em 1.2em}
.headstock button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.headstock #start{background:var(--accent);border-color:var(--accent);color:var(--goodInk);font-weight:650;padding:.8em 2em}.headstock #start:disabled{opacity:.6}
#picture{flex:1 1 0;min-height:360px;width:100%;max-width:30em;margin-top:6px;touch-action:manipulation}
#advice{min-height:1.4em;margin:12px 0 0;color:color-mix(in srgb,var(--bright) 35%,var(--soft));text-align:center;transition:opacity .15s}#advice.faded{opacity:.6;transition:opacity .9s}
/* Colour and glow rise quickly when a note starts and fade slowly when it ends. */
@property --now{syntax:'<color>';inherits:true;initial-value:transparent}
@property --shine{syntax:'<length>';inherits:true;initial-value:0px}
#picture{--now:var(--line);--shine:0px;transition:--now .9s ease-out,--shine .9s ease-out}
#picture.live{--shine:var(--glow);transition:--now .15s,--shine .15s}
#picture.flat{--now:var(--note)}#picture.sharp{--now:var(--sharp)}#picture.inTune{--now:var(--good)}#picture.checkPeg{--now:var(--ask);--shine:var(--glow)}
.outline,.nut,.fret,.string,.knob,.post,.ring{fill:none;stroke:var(--line);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.nut{fill:var(--back)}.fret{stroke:var(--faint);stroke-width:1.5}.dot{fill:var(--faint)}
.string{stroke:var(--faint);stroke-width:1.5}.string.chosen{stroke:var(--now);stroke-width:4.5}
.post{stroke:var(--faint);fill:var(--back)}.knob{fill:var(--back)}.ring{stroke:none}.tap{fill:transparent}
.peg{cursor:pointer;outline:none}.peg:focus-visible .ring{stroke:var(--focus)}
.peg.chosen .knob,.peg.chosen .post,.peg.chosen .ring{stroke:var(--now)}.peg.chosen .inner{fill:var(--now)}
.peg.chosen .knob{fill:none}
.peg.chosen .ring{fill:color-mix(in srgb,var(--now) 14%,transparent)}
.chosen{filter:drop-shadow(0 0 var(--shine) var(--now))}
.suspected .knob,.suspected .post,.peg.suspected .ring{stroke:var(--bright)}.peg.suspected .ring{stroke-dasharray:5 5}.string.suspected{stroke:var(--bright);stroke-width:3;stroke-dasharray:7 6}
.checkPeg .peg.chosen .ring{stroke-width:5}.checkPeg .string.chosen{stroke-width:3}
.number{font:600 13px var(--font);fill:var(--soft)}.tick{display:none;fill:none;stroke:var(--goodInk);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.peg.chosen .number{fill:color-mix(in srgb,var(--now) 18%,var(--bright))}
/* Finished: filled green, with a tick on the post. */
.peg.done{--done:color-mix(in srgb,var(--good) 65%,var(--edge))}.peg.done .knob{fill:var(--done);stroke:var(--done);filter:drop-shadow(0 0 calc(var(--glow) * .67) color-mix(in srgb,var(--good) 60%,var(--back)))}.peg.done .number{fill:var(--goodInk)}.peg.done .inner{fill:var(--done);stroke:var(--done);r:7px}.peg.done .tick{display:inline}
/* The string being tuned: ringed while it sounds, dashed while it's quiet. */
.peg.chosen .ring{opacity:0;transition:opacity .9s}.live .peg.chosen .ring,.checkPeg .peg.chosen .ring{opacity:1;transition:opacity .15s}
#picture:not(.live):not(.checkPeg) .peg.chosen:not(.done) .knob{stroke-dasharray:3.5 3.5}
.string.chosen{stroke-width:3;transition:stroke-width .9s}.live .string.chosen{stroke-width:4.5;transition:stroke-width .15s}
.tag rect{fill:color-mix(in srgb,var(--faint) 10%,var(--panel));stroke:none}.tag text{font-size:9.5px;letter-spacing:.04em;fill:color-mix(in srgb,var(--ink) 20%,var(--soft));stroke:none;font-weight:600}.tag{transition:opacity .4s .6s}.live .tag{opacity:0;transition:none}.gauge:not(.read) .tag{display:none}
.gauge text{font-family:var(--font)}.gauge{opacity:0;transition:opacity .3s}.gauge.here{opacity:1}
.now,.old{stroke-linecap:round;stroke-linejoin:round}
.now{opacity:0;transition:opacity .9s ease-out;fill:none;stroke:var(--now);stroke-width:2;filter:drop-shadow(0 0 var(--shine) var(--now))}
.old{opacity:1;transition:opacity .9s ease-out;fill:none;stroke:color-mix(in srgb,var(--faint) 65%,var(--soft));stroke-width:1.3;stroke-dasharray:4 4}
.live .gauge.here .now{opacity:1;transition:opacity .15s}.live .gauge.here .old{opacity:0;transition:opacity .15s}
.now .arc{stroke-width:7}.now .needle{fill:var(--now)}.now text{fill:var(--now);stroke:none}
.needle{transition:transform .12s linear}.gauge:not(.read) .needle,.gauge:not(.read) .reading{display:none}
.note{font-size:20px;font-weight:650}.octave{font-size:13px}.reading{font-size:12px;font-weight:700}
.old .reading{fill:var(--soft);stroke:none;font-weight:500;transition:opacity .4s .6s}.live .old .reading{opacity:0;transition:none}.pill{fill:color-mix(in srgb,var(--now) 22%,var(--back));stroke-width:1.5}
.waves{stroke-width:1.6;animation:ring 1s ease-in-out infinite alternate}@keyframes ring{from{opacity:.25}to{opacity:.9}}
@media (prefers-reduced-motion:reduce){.waves{animation:none}.needle{transition:none}}
.reading.long{font-size:10.5px}.reading.longer{font-size:10px}

/* A phone on its side: the drawing fills the height on the left, and everything else sits beside it. */
@media (orientation:landscape) and (max-height:600px){
.headstock{display:grid;flex:1 1 0;min-height:0;width:100%;max-width:52em;container-type:size;grid-template-columns:auto minmax(0,26em);grid-template-rows:1fr repeat(6,auto) 1fr;column-gap:32px;justify-content:center;justify-items:center;align-items:center}
.headstock>#picture{grid-area:1/1/-1;width:calc(100cqh * 360 / 560);height:100cqh;min-height:0;max-width:none;margin:0}
.headstock>#instrument{grid-area:2/2}.headstock>#advice{grid-area:3/2;margin-top:0}.headstock>#caption{grid-area:4/2}.headstock>#strung{grid-area:5/2}.headstock>#again{grid-area:6/2}.headstock>#start{grid-area:7/2}
.headstock>#again:not([hidden])+#start{margin-top:10px}
}
/* The string being tuned sounds where the other tuning has it: a notice, and no reading (docs/low-g-plan.md, "Manual only"). */
#strung{margin:6px 0;text-align:center;text-wrap:balance}
/* With nothing to say it stays in the page, out of the way, so its words are announced when they come. */
#strung:empty{position:absolute;margin:0}
`;

// src/tuner/views/headstock-view.ts
var GAUGE = { pivot: 74, y: 452, radius: 80, spread: 60 }, HeadstockView = class {
  svg;
  caption;
  advice;
  controls;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  instrument;
  requested = -1;
  places = [];
  constructor(place, actions) {
    this.controls = new Controls(actions), place.innerHTML = `<style>${headstock_default}</style><div class="headstock"><p id="advice"></p>
      <svg id="picture" role="group" aria-label="Tuning head" viewBox="0 0 360 ${560}"></svg><p id="caption" role="status"></p></div>`;
    let svg3 = this.svg = place.querySelector("svg"), root = place.querySelector(".headstock");
    this.caption = place.querySelector("#caption"), this.advice = place.querySelector("#advice"), root.prepend(this.controls.menu), root.append(this.controls.strung, this.controls.again, this.controls.start), chooseByTouch(svg3, actions);
  }
  show(s) {
    this.controls.show(s), s.head !== this.head && this.draw(s.instrument, s.head), s.progress.requested !== this.requested && this.choose(s.progress.requested), this.mark("done", (i) => s.progress.done[i] ?? !1);
    let now3 = shown2(s.heard), p = now3.last, look2 = now3.checkPeg ? "checkPeg" : now3.live ? p.look : "listening";
    this.svg.setAttribute("class", `${look2} ${now3.live ? "live" : ""}`), this.mark("suspected", (i) => i === p?.suspected), this.gauges(now3), this.words(now3, s);
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.instrument = instrument, this.head = head, this.requested = -1;
    let places2 = this.places = layout(instrument.strings.length, head);
    this.svg.innerHTML = `
      <path class="outline" d="${OUTLINES[head.shape]}"/>
      <path class="outline" d="${NECK_EDGES}"/>
      <path class="fret" d="${FRET_LINES}"/>
      <circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="5"/>
      <rect class="nut" ${nutBox(12)} rx="3"/>
      <g class="strings">${places2.map((p, i) => `<path data-string="${i}" class="string" d="${stringLine(p)}"/>`).join("")}</g>
      ${places2.map((p, i) => this.peg(p, i)).join("")}${this.gauge("left")}${this.gauge("right")}`;
  }
  choose(string) {
    this.requested = string, this.mark("chosen", (i) => i === this.requested), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === this.requested))), this.svg.querySelector(".strings").append(this.svg.querySelector(`.string[data-string="${this.requested}"]`));
    let [letter, octave] = noteName(this.instrument.strings[this.requested].hz);
    this.svg.querySelectorAll(".note").forEach((e) => {
      e.innerHTML = `${letter}<tspan class="octave" dy="3">${octave}</tspan>`;
    });
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset.string))));
  }
  words(shown3, s) {
    let hz5 = shown3.live ? `${heardHz(this.instrument.strings[this.requested].hz, shown3.last.cents).toFixed(1)} Hz` : "", { advice, caption } = instructions(s, shown3, hz5);
    say(this.advice, advice), this.advice.classList.toggle("faded", !shown3.live), say(this.caption, caption);
  }
  gauges({ last: p, secondsAgo }) {
    let side2 = this.places[this.requested].side;
    for (let s of ["left", "right"]) {
      let g = this.svg.querySelector(`.gauge.${s}`), here = s === side2;
      if (g.classList.toggle("here", here), g.classList.toggle("read", here && p !== null), !here || !p) continue;
      let angle = p.needle * GAUGE.spread * (s === "left" ? 1 : -1);
      g.querySelectorAll(".needle").forEach((n5) => {
        n5.style.transform = `rotate(${angle}deg)`;
      });
      let cents = centsText(p.cents), liveText = g.querySelector(".now .reading"), oldText = g.querySelector(".old .reading"), words = readingText(p);
      liveText.textContent !== words && (liveText.textContent = words), liveText.classList.toggle("long", words.length > 16), liveText.classList.toggle("longer", words.length > 18);
      let old = `[${p.look === "inTune" ? "in tune" : cents}] ${agoText(secondsAgo)}`;
      oldText.textContent !== old && (oldText.textContent = old);
    }
  }
  gauge(side2) {
    let d = side2 === "left" ? -1 : 1, { y, radius: r, spread } = GAUGE, x = 180 + d * GAUGE.pivot, middle = 180 + d * 118, at = (v, radius) => {
      let a = v * spread * Math.PI / 180;
      return `${(x + d * radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
    }, arc = (radius) => `M${at(1, radius)}A${radius} ${radius} 0 0 ${d < 0 ? 0 : 1} ${at(-1, radius)}`, ticks2 = Array.from({ length: 13 }, (_, i) => {
      let v = (i - 6) / 6;
      return `M${at(v, r)}L${at(v, r - (i % 3 ? 7 : 15))}`;
    }).join(""), needle2 = `<g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 4}L${x + d * 58} ${y - 1}V${y + 1}L${x} ${y + 4}Z"/><circle cx="${x}" cy="${y}" r="5.5"/></g>`, wave2 = (n5, way) => `M${middle + way * (18 + n5 * 5)} ${316 - n5 * 2}q${way * (4 + n5)} ${5 + n5 * 2} 0 ${10 + n5 * 4}`;
    return `<g class="gauge ${side2}">
      <g class="old"><path d="${arc(r + 3)}${arc(r - 3)}"/><path d="${ticks2}"/>${needle2}
        <text class="reading" x="${middle}" y="346" text-anchor="middle"></text>
        <g class="tag"><rect x="${middle - 37}" y="352" width="74" height="15" rx="4"/><text x="${middle}" y="363" text-anchor="middle">LAST HEARD</text></g></g>
      <g class="now"><path class="arc" d="${arc(r)}"/><path d="${ticks2}"/>${needle2}
        <path class="waves" d="${[0, 1, 2].map((n5) => wave2(n5, 1) + wave2(n5, -1)).join("")}"/>
        <text class="note" x="${middle}" y="327" text-anchor="middle"></text>
        <path class="pill" d="M${middle - 50} 336h100a11 11 0 0 1 0 22h-44l-6 7l-6 -7h-44a11 11 0 0 1 0 -22Z"/>
        <text class="reading" x="${middle}" y="352" text-anchor="middle"></text></g></g>`;
  }
  peg(p, i) {
    let x = p.pegX + (p.side === "right" ? 2 : -2);
    return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${stringNumber(this.instrument, i)}, ${this.instrument.strings[i].name}">
      <circle class="tap" cx="${p.pegX}" cy="${p.pegY}" r="21"/><circle class="ring" cx="${p.pegX}" cy="${p.pegY}" r="20"/>
      <g transform="translate(${p.pegX} ${p.pegY}) rotate(${p.pegAngle})"><path class="knob" d="M-9 -12Q-13 0 -9 12Q-2 15 5 11L9 5V-5L5 -11Q-2 -15 -9 -12ZM9 -4H14V4H9M14 -3H23M14 3H23"/></g>
      <circle class="post" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius}"/><circle class="post inner" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius * 0.55}"/>
      <path class="tick" d="M${p.postX - 3.4} ${p.postY + 0.2}l2.4 2.6l4.4 -5.2"/>
      <text class="number" x="${x}" y="${p.pegY + 5}" text-anchor="middle">${stringNumber(this.instrument, i)}</text></g>`;
  }
};

// src/tuner/views/neon.css
var neon_default = `/* Only when this view is the whole page (directly in its main). */
body:has(>main>.neon){padding:8px}
/* Shades in between, all made from the theme. */
.neon{--deep:color-mix(in srgb,var(--back),var(--panel));--raised:color-mix(in srgb,var(--accent) 12%,var(--panel));--dull:color-mix(in srgb,var(--edge) 70%,var(--panel));--light:color-mix(in srgb,var(--faint) 55%,var(--ink));--halo:color-mix(in srgb,var(--accent) 70%,var(--panel));--sky:color-mix(in srgb,var(--accent) 65%,var(--ink));--leaf:color-mix(in srgb,var(--good) 30%,var(--back));--mint:color-mix(in srgb,var(--good) 70%,var(--bright));
flex:1;width:100%;position:relative;display:flex;flex-direction:column;align-items:center;padding-bottom:84px;color:var(--soft);font-family:var(--font)}
.neon p{margin:0}
/* Circuit lines, running in to the menu. */
.neon::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.8;background:var(--dull);mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1800' height='900' viewBox='-900 0 1800 900' fill='none' stroke='currentColor' stroke-width='1.2'%3E%3Cg id='a'%3E%3Cpath d='M-900 18H-190L-164 44H-156M-900 66H-200L-188 54M-900 88H-192L-166 62H-156M-186 88V112M-240 0V18M-176 0V8L-150 34M-260 190v-20h20M-330 200v90h50M-260 560v60M-230 590h-60M-450 88l30 34V260M-560 18l-40 40v150M-520 430h90l30 30v90M-178 130v22M-189 141h22'/%3E%3Ccircle cx='-153' cy='44' r='3'/%3E%3Ccircle cx='-153' cy='62' r='3'/%3E%3Ccircle cx='-186' cy='115' r='2.5'/%3E%3Ccircle cx='-420' cy='263' r='3'/%3E%3Ccircle cx='-600' cy='211' r='3'/%3E%3Cpath d='M-400 553l7 4v8l-7 4l-7 -4v-8z'/%3E%3C/g%3E%3Cuse href='%23a' transform='scale(-1 1)'/%3E%3C/svg%3E") 50% 0/1800px 900px no-repeat}

/* A frame is a cyan shape with a dark one just inside it, and brighter pieces at two corners. */
.frame{position:relative;filter:drop-shadow(0 0 calc(var(--glow) * .83) color-mix(in srgb,var(--halo) 53%,transparent))}
.frame::before,.frame::after{content:'';position:absolute;inset:0;background:var(--accent);clip-path:var(--shape)}
.frame::after{inset:1.6px;background:linear-gradient(var(--panel),var(--deep) 60%,var(--panel))}
.frame>:not(i){position:relative;z-index:1}
.frame>i{position:absolute;inset:-6px;background:var(--accent);mask:
url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='30' fill='none' stroke='currentColor'%3E%3Cpath d='M1.5 26V16L16 1.5H34' stroke-width='3'/%3E%3Cpath d='M34 1H58L64 7' stroke-opacity='.6'/%3E%3C/svg%3E") 0 0 no-repeat,
url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='30' fill='none' stroke='currentColor'%3E%3Cpath d='M88.500 4V14L74 28.500H56' stroke-width='3'/%3E%3Cpath d='M56 29H32L26 23' stroke-opacity='.6'/%3E%3C/svg%3E") 100% 100% no-repeat,
url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='30' stroke='currentColor' stroke-opacity='.55' fill='none'%3E%3Cpath d='M66 1H74L89 16V24' stroke-width='1.500'/%3E%3Cpath d='M40 4l4 -4M46 4l4 -4M52 4l4 -4M58 4l4 -4' stroke-width='2.500'/%3E%3C/svg%3E") 100% 0 no-repeat,
url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='30' stroke='currentColor' stroke-opacity='.55' fill='none'%3E%3Cpath d='M24 29H16L1 14V6' stroke-width='1.500'/%3E%3Cpath d='M28 30l4 -4M34 30l4 -4M40 30l4 -4M46 30l4 -4' stroke-width='2.500'/%3E%3C/svg%3E") 0 100% no-repeat}

.neon header{display:grid;justify-items:center;margin-top:7px}
header .frame{--shape:polygon(13px 0,calc(100% - 13px) 0,100% 13px,100% calc(100% - 13px),calc(100% - 13px) 100%,13px 100%,0 calc(100% - 13px),0 13px);width:280px;height:46px;display:grid}
.neon #instrument{width:100%;min-width:0;border:0;background:transparent;color:var(--ink);font-size:18px;padding:0 18px;text-align:center;text-align-last:center;align-items:center;justify-content:center;white-space:nowrap;cursor:pointer}
.neon #instrument::picker-icon{color:var(--accent);font-size:13px;align-self:center;margin-left:6px}
.count{font-size:12px;line-height:14px;margin-top:8px!important;color:var(--soft);letter-spacing:.03em}
.neon #advice{min-height:23px;font-size:17px;line-height:23px;color:var(--sky);text-align:center;transition:opacity .15s}.neon #advice.faded{opacity:.7;transition:opacity .9s}

/* Laid over the end of the neck. A long message makes it grow upwards, so the picture never moves. */
.neon footer{--shape:polygon(0 17px,14px 3px,calc(100% - 118px) 3px,calc(100% - 115px) 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 17px),calc(100% - 14px) calc(100% - 3px),118px calc(100% - 3px),115px 100%,14px 100%,0 calc(100% - 14px));
position:absolute;bottom:6px;z-index:2;width:calc(100% - 12px);max-width:480px;min-height:72px;display:flex;align-items:center;justify-content:center;gap:12px;padding:8px 18px}
.neon #caption{flex:1;min-height:0;margin:0;font-size:18px;line-height:1.25;color:var(--ink)}.neon #caption.long{font-size:clamp(14px,3.9vw,16px)}
.problem footer:has(.long){flex-direction:column;gap:8px;padding:12px 18px}.problem footer:has(.long) .buttons{grid-auto-flow:column}.problem:has(#caption.long) .dial{display:none}
.finished #caption{color:var(--good)}
.buttons{display:grid;gap:8px}.buttons:not(:has(button:not([hidden]))){display:none}
/* In a check the menu is hidden, and so is its frame. */
header .frame:has(>#instrument[hidden]){display:none}
.neon button{height:40px;padding:0 14px;font-size:15px;font-weight:600;white-space:nowrap;border:1.5px solid var(--accent);border-radius:var(--pressRound) calc(var(--pressRound) * .375);background:var(--raised);color:var(--ink)}
.neon #start{background:var(--accent);border-color:var(--sky);color:var(--back);padding:0 14px;font-weight:700}

.stage{flex:1 1 0;min-height:300px;width:100%;position:relative}
#picture{position:absolute;inset:0;width:100%;height:100%;overflow:visible;clip-path:inset(-40px -100vw -12px);touch-action:manipulation}

/* Colour and glow rise quickly when a note starts and fade slowly when it ends. */
@property --now{syntax:'<color>';inherits:true;initial-value:transparent}
@property --shine{syntax:'<length>';inherits:true;initial-value:0px}
#picture{--now:var(--note);--shine:calc(var(--glow) / 6);transition:--now .9s ease-out,--shine .9s ease-out}
#picture.live{--shine:var(--glow);transition:--now .15s,--shine .15s}
#picture.sharp{--now:var(--sharp)}#picture.inTune{--now:var(--good)}#picture.checkPeg{--now:var(--ask);--shine:var(--glow)}

#picture path,#picture circle,#picture rect{fill:none;stroke-linecap:round;stroke-linejoin:round}
#picture .glass{fill:url(#glass)}#glass :first-child{stop-color:var(--focus)}#glass :last-child{stop-color:var(--dull)}#picture .sheen{fill:color-mix(in srgb,var(--soft) 11%,transparent)}
#metal :nth-child(1){stop-color:var(--ink)}#metal :nth-child(2){stop-color:var(--dull)}#metal :nth-child(3){stop-color:var(--light)}#metal :nth-child(4){stop-color:var(--raised)}
#picture .outline{stroke:var(--line);stroke-width:3;filter:drop-shadow(0 0 calc(var(--glow) / 3) var(--accent)) drop-shadow(0 0 calc(var(--glow) * 1.17) var(--halo))}
#picture .nut{fill:var(--raised);stroke:var(--line);stroke-width:1.8}.fret{stroke:var(--dull);stroke-width:1}#picture .dot{stroke:var(--faint);stroke-width:1.4}
.plan{stroke:var(--dull);stroke-width:1}
#picture .washer{fill:var(--deep);stroke:var(--dull);stroke-width:1.5}#picture .hex{fill:url(#metal);stroke:var(--light);stroke-width:.8}#picture .hole{fill:var(--deep);stroke:var(--light);stroke-width:1.8}#picture .shine{fill:var(--light)}
.line{stroke:var(--light);stroke-width:var(--thick)}#picture .touch{stroke:transparent;stroke-width:13;stroke-linecap:butt;cursor:pointer}
#picture .core{stroke:transparent;stroke-width:1.6;transition:stroke .9s}.ripple{stroke:var(--now);stroke-width:1.3;opacity:0;transition:opacity .9s}
.chosen .line{stroke:var(--now);stroke-width:3;transition:stroke-width .9s}.live .chosen .line{stroke-width:5;transition:stroke-width .15s}
#picture.live .chosen .core{stroke:color-mix(in srgb,var(--now) 35%,var(--bright));transition:stroke .15s}
.live .chosen .ripple{opacity:.9;transition:opacity .15s;animation:ripple .45s ease-in-out infinite alternate}@keyframes ripple{from{opacity:.4}to{opacity:1}}
.string.chosen,.post.chosen{filter:drop-shadow(0 0 var(--shine) var(--now)) drop-shadow(0 0 calc(var(--shine) / 2) var(--now))}.peg.chosen{filter:drop-shadow(0 0 var(--shine) var(--now))}
.aim{stroke:var(--now);stroke-width:1.6;opacity:0;transition:opacity .9s}.post.chosen .aim{opacity:.45}.live .post.chosen .aim,.checkPeg .post.chosen .aim{opacity:1;transition:opacity .15s}
#picture .post.chosen :is(.washer,.hole){stroke:var(--now)}#picture .post.chosen .hex{stroke:var(--now);fill:color-mix(in srgb,var(--now) 38%,var(--deep))}#picture .post.chosen .shine{fill:var(--now)}

#picture text{font-family:inherit;stroke:none;text-anchor:middle}
.peg{cursor:pointer;outline:none}#picture .tap{fill:transparent}
#picture .knob{fill:var(--panel);stroke:var(--faint);stroke-width:2}.shaft{stroke:var(--faint);stroke-width:1.8}.edge{stroke:var(--faint);stroke-width:1;opacity:.6}
.number{font-size:18px;font-weight:650;fill:var(--light)}
.tag,.ring{visibility:hidden}
.ring{stroke:var(--now);stroke-width:1.4;opacity:.5;transition:opacity .9s}.ring .part{stroke-width:3.6;stroke-linecap:butt!important}
.peg.chosen .ring{visibility:visible}.live .peg.chosen .ring,.checkPeg .peg.chosen .ring{opacity:1;transition:opacity .15s}
#picture .peg.chosen .knob{stroke:var(--now);fill:color-mix(in srgb,var(--now) 14%,var(--deep));transition:fill .9s}#picture.live .peg.chosen .knob,#picture.checkPeg .peg.chosen .knob{fill:color-mix(in srgb,var(--now) 42%,var(--deep));transition:fill .15s}
.peg.chosen :is(.shaft,.edge){stroke:var(--now)}.peg.chosen .number{fill:color-mix(in srgb,var(--now) 35%,var(--bright))}
/* Finished: green, with a tick beside it. */
#picture .done:is(.post) :is(.washer,.hole){stroke:var(--good)}#picture .post.done .hex{stroke:var(--good);fill:var(--leaf)}#picture .post.done .shine{fill:var(--good)}
#picture .peg.done .knob{stroke:var(--good);fill:var(--leaf)}.peg.done :is(.shaft,.edge){stroke:var(--good)}.peg.done .number{fill:var(--mint)}
.peg.done:not(.chosen){filter:drop-shadow(0 0 calc(var(--glow) * .67) var(--good))}
.peg.done .tag{visibility:visible}.tag{stroke:var(--good);stroke-width:1.4}#picture .tag path:first-child{fill:var(--leaf)}.tag .tick{stroke-width:2.2}.tag text{font-size:15px;font-weight:650;fill:var(--mint)}
#picture:not(.live,.checkPeg,.flat,.sharp):has(.peg.done.chosen){--now:var(--good)}
/* Maybe this one instead, or check which peg is turning: dashes, so not by colour alone. */
.peg.suspected .ring{visibility:visible;stroke:var(--bright);opacity:1}.peg.suspected .ring .part{stroke-width:2;stroke-dasharray:9 9}.string.suspected .line{stroke:var(--bright);stroke-width:2.6;stroke-dasharray:7 6}.checkPeg .peg.chosen .ring .part{stroke-dasharray:12 12}
.checkPeg .string.chosen .line{stroke-dasharray:10 6}
.peg:focus-visible .ring{visibility:visible;opacity:1;stroke:var(--ink)}.peg:focus-visible .knob{stroke-width:3.5!important}

.gauge{display:none;pointer-events:none}.gauge.here{display:inline}
.lead{stroke:var(--accent);stroke-width:1.2}#picture .lead-end{fill:var(--accent)}
#picture .label{fill:var(--panel);stroke:var(--accent);stroke-width:1.5}#picture .label.wide{stroke:var(--edge)}
.wanted{font-size:18px;font-weight:700;fill:var(--sky)}.reading{font-size:14px;font-weight:700;fill:var(--soft)}
.read .reading,.checkPeg .reading{fill:var(--now)}.live .label.wide,.checkPeg .label.wide{stroke:var(--now)!important}
.age{font-size:14px;fill:var(--soft)}.heard,.target{font-size:14px;fill:var(--light);font-variant-numeric:tabular-nums}
#picture .band{stroke:var(--accent);stroke-width:1.5;fill:var(--raised);filter:drop-shadow(0 0 calc(var(--glow) / 2) color-mix(in srgb,var(--halo) 53%,transparent))}#picture .band.good{stroke:var(--good);fill:var(--leaf)}.live.inTune .band.good{fill:var(--good)!important}
.ticks{stroke:var(--edge);stroke-width:1.3}.ticks.long{stroke:var(--accent);stroke-width:2}.middle{stroke:var(--mint);stroke-width:2}
#picture .scale{font-size:14px;fill:var(--light)}#picture .gauge.right :is(.scale,.cents){text-anchor:start}#picture .gauge.left :is(.scale,.cents){text-anchor:end}
.cents{font-size:14px;font-weight:700;fill:var(--now)}.sounding{font-size:17px;font-weight:700;fill:var(--now)}
.waves{stroke:var(--now);stroke-width:1.5;opacity:0;transition:opacity .9s}.live .waves{opacity:.9;transition:opacity .15s}
.needle{stroke:var(--now);stroke-width:2.2;transition:transform .12s linear,opacity .9s;opacity:.6}#picture .needle path,#picture .needle circle{fill:color-mix(in srgb,var(--now) 25%,var(--deep))}
.live .needle{opacity:1;transition:transform .12s linear,opacity .15s;filter:drop-shadow(0 0 var(--shine) var(--now))}
.gauge:not(.read) :is(.needle,.note){display:none}
.over{display:none;stroke:var(--now);stroke-width:2.4}.above .up,.below .down{display:inline}

@media (max-height:700px){.neon header{margin-top:5px}header .frame{height:42px}.count{margin-top:7px!important}.neon{padding-bottom:74px}.neon footer{bottom:4px;min-height:68px}.neon #advice{font-size:15.5px;min-height:20px;line-height:20px}}
@supports (appearance:base-select){.neon #instrument::picker(select){background:var(--deep);border:1.5px solid var(--accent);border-radius:calc(var(--round) / 3.5) var(--round)}
.neon #instrument option{border-color:var(--dull);color:var(--ink);font-size:17px}.neon #instrument option::checkmark{color:var(--accent)}}
@media (prefers-reduced-motion:reduce){.live .chosen .ripple{animation:none}.needle,.live .needle{transition:none}}

/* A phone on its side: the drawing fills the height on the left, and the menu and message sit beside it. */
@media (orientation:landscape) and (max-height:600px){
.neon{min-height:0;max-width:62em;padding-bottom:0;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr;column-gap:14px;align-items:center}
.neon header{grid-area:2/2;margin:0}/* The top pegs of a head reach a little above the drawing's box, so it starts a little lower. */
.neon .stage{grid-area:1/1/-1;align-self:stretch;min-height:0;margin-top:12px}
.neon footer{grid-area:3/2;position:relative;bottom:auto;width:100%;margin-top:16px}
}
/* The string being tuned sounds where the other tuning has it: a notice, and no reading (docs/low-g-plan.md, "Manual only"). */
#strung{margin:6px 0;text-align:center;text-wrap:balance}
/* With nothing to say it stays in the page, out of the way, so its words are announced when they come. */
#strung:empty{position:absolute;margin:0}
/* With the notice, the footer stacks: the caption, then the notice. */
.neon footer:has(#strung:not(:empty)){flex-direction:column;gap:6px;padding:10px 18px}
`;

// src/tuner/views/neon-view.ts
var CROP2 = { x: -14, y: 8, width: 388, height: 534 }, GAUGE2 = { pivot: 66, y: 425, outer: 80, inner: 72, spread: 60 }, MIDDLE_CENTS = 3, TICKS = [5, 10, 25, 50, 75, 100], LONG_TICKS = [25, 100], hz2 = (n5) => `${n5.toFixed(1)} Hz`, NeonView = class {
  root;
  svg;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place, actions) {
    this.controls = new Controls(actions), place.innerHTML = `<style>${neon_default}</style><div class="neon">
      <header><div class="frame"><i></i></div><p class="count"></p><p id="advice"></p></header>
      <div class="stage"><svg id="picture" role="group" aria-label="Tuning head" viewBox="${CROP2.x} ${CROP2.y} ${CROP2.width} ${CROP2.height}" preserveAspectRatio="xMidYMax meet"></svg></div>
      <footer class="frame"><i></i><p id="caption" role="status"></p><div class="buttons"></div></footer></div>`, this.find = (css) => place.querySelector(css), this.root = this.find(".neon"), this.svg = place.querySelector("svg"), this.find("header .frame").append(this.controls.menu), this.find(".buttons").before(this.controls.strung), this.find(".buttons").append(this.controls.start, this.controls.again), chooseByTouch(this.svg, actions);
  }
  show(s) {
    let { instrument, progress } = s, now3 = shown2(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now3.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string))), this.svg.querySelector(".strings").append(this.svg.querySelector(`.string[data-string="${string}"]`));
    let look2 = now3.checkPeg ? "checkPeg" : now3.last?.look ?? "listening";
    this.svg.setAttribute("class", `${look2} ${now3.live ? "live" : ""}`), this.root.classList.toggle("problem", s.problem !== null), this.root.classList.toggle("finished", progress.phase === "finished" && !s.problem);
    let { advice, caption } = instructions(s, now3, `String ${stringNumber(instrument, string)}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now3.live), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 42), this.gauges(now3, s, target.hz, layout(instrument.strings.length, s.head)[string].side);
  }
  gauges({ last: p, live, checkPeg, secondsAgo }, { listening, problem }, target, side2) {
    let cents = p?.cents ?? 0, full = p ? readingText(p) : "", words = full.length > 16 ? full.replace(" cents", "\xA2") : full, reading2 = checkPeg ? "CHECK THE PEG" : words || { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening];
    for (let s of ["left", "right"]) {
      let g = this.svg.querySelector(`.gauge.${s}`), text2 = (css, words2) => say(g.querySelector(css), words2);
      g.setAttribute("class", `gauge ${s} ${s === side2 ? "here" : ""} ${p ? "read" : ""} ${cents > 100 ? "above" : cents < -100 ? "below" : ""}`), text2(".wanted", noteName(target).join("")), text2(".reading", reading2), text2(".age", p && !live ? `Heard ${agoText(secondsAgo)}` : ""), text2(".cents", p ? centsText(cents) : ""), text2(".sounding", p ? noteName(heardHz(target, cents)).join("") : ""), text2(".heard", p && !problem ? `Heard ${hz2(heardHz(target, cents))}` : ""), text2(".target", problem ? "" : `Target ${hz2(target)}`), g.querySelector(".needle").style.transform = `rotate(${(p?.needle ?? 0) * GAUGE2.spread * (s === "left" ? 1 : -1)}deg)`, g.querySelector(".note").setAttribute("transform", `translate(0 ${cents > 5 ? 38 : -27})`);
    }
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset.string))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    let places2 = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], inline = head.shape === "inline", each = (make3) => places2.map(make3).join("");
    this.svg.innerHTML = `<defs>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-opacity=".2"/><stop offset="1" stop-opacity=".08"/></linearGradient>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop/><stop offset=".35"/><stop offset=".55"/><stop offset="1"/></linearGradient>
        <clipPath id="inside"><path d="${outline}"/></clipPath></defs>
      <g clip-path="url(#inside)"><path class="sheen" d="M60 20H158L204 310H60Z"/></g>
      <path class="glass" d="${outline}Z${NECK}"/>
      ${inline ? "" : plan2(places2)}
      <path class="fret" d="${FRETS.map((y) => fretLine(y, -1.6) + fretLine(y, 1.6)).join("")}"/><circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="5"/>
      <path class="outline" d="${outline}${NECK_EDGES}"/>
      <rect class="nut" ${nutBox(11, 2.5)} rx="2"/>
      ${each((p, i) => post(p, i, inline))}
      <g class="strings">${each((p, i) => `<g data-string="${i}" class="string" style="--thick:${thickness(instrument.strings[i].hz)}">
        <path class="line" d="${stringLine(p)}"/><path class="core" d="${stringLine(p)}"/><path class="ripple" d="${ripple(p)}"/><path class="touch" d="${stringLine(p)}"/></g>`)}</g>
      ${each((p, i) => peg2(p, stringNumber(instrument, i), instrument.strings[i].name, i, inline))}${gauge("left")}${gauge("right")}`;
  }
}, thickness = (hz5) => Math.max(1.3, Math.min(2.6, 2.6 - 0.65 * Math.log2(hz5 / 82))).toFixed(2), hexagon = (x, y, r) => `M${[0, 60, 120, 180, 240, 300].map((a) => `${(x + r * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(y + r * Math.sin(a * Math.PI / 180)).toFixed(1)}`).join("L")}Z`;
function plan2(places2) {
  let rows = [...new Set(places2.map((p) => p.postY))], top2 = Math.min(...rows), edge2 = Math.min(...places2.map((p) => p.postX)), y = top2 - 36;
  return `<path class="plan" d="M${180} ${y - 22}V${292}${rows.map((r) => `M${edge2 + 22} ${r}H${338 - edge2}`).join("")}
    M${edge2} ${y - 6}V${top2 - 20}M${360 - edge2} ${y - 6}V${top2 - 20}M${edge2 + 3} ${y}H${357 - edge2}m-5 -3l5 3l-5 3M${edge2 + 8} ${y - 3}l-5 3l5 3"/>
    ${rows.map((r) => `<circle class="plan" cx="${180}" cy="${r}" r="3"/>`).join("")}`;
}
function post({ postX: x, postY: y, postRadius }, i, crowded) {
  let r = postRadius + (crowded ? 3 : 4), aim = r + 6, cross = (dx, dy) => `M${x + dx * (aim - 3)} ${y + dy * (aim - 3)}L${x + dx * (aim + 5)} ${y + dy * (aim + 5)}`;
  return `<g class="post" data-string="${i}"><circle class="washer" cx="${x}" cy="${y}" r="${r}"/><path class="hex" d="${hexagon(x, y, r - 1.5)}"/>
    <circle class="hole" cx="${x}" cy="${y}" r="${r * 0.52}"/><circle class="shine" cx="${x - 1.5}" cy="${y - 1.5}" r="${r * 0.2}"/>
    <g class="aim"><circle cx="${x}" cy="${y}" r="${aim}" pathLength="360" stroke-dasharray="60 30" stroke-dashoffset="-15"/><path d="${cross(1, 0)}${cross(-1, 0)}${cross(0, 1)}${cross(0, -1)}"/></g></g>`;
}
function ripple(p) {
  let run = (x1, y1, x2, y2, t, size2, spikes) => {
    let length = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length, at = (along, across) => `${(x1 + dx * (length * t + along) - dy * across).toFixed(1)} ${(y1 + dy * (length * t + along) + dx * across).toFixed(1)}`;
    return spikes ? [3, 6, 10, 14, 9, 13, 7, 4].map((half, n5) => `M${at((n5 - 3.5) * 2.8, half)}L${at((n5 - 3.5) * 2.8, -half)}`).join("") : [1, -1].map((way) => `M${Array.from({ length: 37 }, (_, n5) => {
      let u = (n5 - 18) / 18;
      return at(u * 34, way * size2 * Math.cos(u * Math.PI * 1.5) * (1 - u * u));
    }).join("L")}`).join("");
  }, head = (t, size2, spikes = !1) => run(p.stringX, p.postY, p.nutX, 300, t, size2, spikes), neck = (t, size2, spikes = !1) => run(p.nutX, 300, p.endX, 560, t, size2, spikes);
  return (300 - p.postY > 110 ? head(0.3, 7) + head(0.68, 0, !0) : "") + neck(0.22, 10) + neck(0.52, 0, !0) + neck(0.78, 8);
}
function peg2(p, number, name2, i, crowded) {
  let d = p.side === "right" ? 1 : -1, x = p.pegX + d * 5, y = p.pegY, r = crowded ? 20 : 29, tag = x + d * (r + (crowded ? 7 : 8)), c = r * 0.86, corner2 = (dx, dy) => `M${x + dx * c} ${y + dy * (c + 6)}h${dx * 6}v${-dy * 6}`;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name2}">
    <circle class="tap" cx="${x}" cy="${y}" r="${crowded ? 19 : 29}"/>
    <g class="ring"><circle cx="${x}" cy="${y}" r="${r + 2}"/><circle class="part" cx="${x}" cy="${y}" r="${r - 1}" pathLength="360" stroke-dasharray="46 44" stroke-dashoffset="-22"/>
      <path d="${corner2(1, 1)}${corner2(-1, 1)}${corner2(1, -1)}${corner2(-1, -1)}"/></g>
    <g transform="translate(${p.pegX} ${y}) rotate(${p.pegAngle}) scale(1 ${crowded ? 0.8 : 1})">
      <path class="shaft" d="M16 -6H26M16 6H26M11 -8H14Q16 -8 16 -6V6Q16 8 14 8H11"/>
      <path class="knob" d="M-14 -19H1Q4 -19 5 -16L10.5 -7V7L5 16Q4 19 1 19H-14Q-17 19 -18 16Q-26 0 -18 -16Q-17 -19 -14 -19Z"/><path class="edge" d="M1 -15L6 -6V6L1 15"/></g>
    <g class="tag"><path d="M${x + d * 21} ${y}H${tag}M${Math.min(tag, tag + d * 38) + 4} ${y - 11}h30l4 4v14l-4 4h-30l-4 -4v-14Z"/>
      <path class="tick" d="M${tag + d * 19 - 12} ${y + 0.5}l4 4.5l7 -9.5"/><text x="${tag + d * 19 + 8}" y="${y + 5.5}">${number}</text></g>
    <text class="number" x="${x}" y="${y + 6}">${number}</text></g>`;
}
function gauge(side2) {
  let d = side2 === "left" ? -1 : 1, { y, outer, inner, spread } = GAUGE2, x = 180 + d * GAUGE2.pivot, label = 180 + d * 124, at = (v, radius) => {
    let a = v * spread * Math.PI / 180;
    return `${(x + d * radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
  }, arc = (from, to, r, start2 = "M") => `${start2}${at(from, r)}A${r} ${r} 0 0 ${d > 0 == from > to ? 1 : 0} ${at(to, r)}`, band2 = (from, to) => `${arc(from, to, outer)}${arc(to, from, inner, "L")}Z`, ticks2 = (some, length) => some.flatMap((c) => [c, -c]).map((c) => `M${at(needle(c), inner - 3)}L${at(needle(c), inner - 3 - length)}`).join(""), middle = needle(MIDDLE_CENTS), noteX = x + d * 20, wave2 = (n5, way) => `M${noteX + way * (17 + n5 * 4)} ${y - 5 - 4 - n5 * 2}q${way * (3 + n5)} ${4 + n5 * 2} 0 ${8 + n5 * 4}`, box2 = (middle2, top2, w, h) => `M${middle2 - w / 2 + 7} ${top2}H${middle2 + w / 2 - 7}l7 7V${top2 + h - 7}l-7 7H${middle2 - w / 2 + 7}l-7 -7V${top2 + 7}Z`, beyond = (v, css) => `<path class="${css}" d="M${at(v * 1.09, inner - 1)}L${at(v * 1.17, (inner + outer) / 2)}L${at(v * 1.09, outer + 1)}M${at(v * 1.17, inner - 1)}L${at(v * 1.25, (inner + outer) / 2)}L${at(v * 1.17, outer + 1)}"/>`, end = d > 0 ? "start" : "end";
  return `<g class="gauge ${side2}">
    <path class="lead" d="M${label - d * 30} 279H${180 + d * 80}L${180 + d * 69} 290"/><circle class="lead-end" cx="${180 + d * 68}" cy="291" r="2.5"/>
    <path class="label" d="${box2(label, 266, 60, 26)}"/><text class="wanted" x="${label}" y="285.5"></text>
    <path class="label wide" d="${box2(180 + d * 123, 298, 136, 26)}"/><text class="reading" x="${180 + d * 123}" y="316"></text>
    <text class="age" x="${180 + d * 123}" y="341"></text>
    <g class="dial"><path class="band" d="${band2(1, middle)}${band2(-middle, -1)}"/><path class="band good" d="${band2(middle, -middle)}"/>
    <path class="ticks" d="${ticks2(TICKS.filter((c) => !LONG_TICKS.includes(c)), 6)}"/><path class="ticks long" d="${ticks2(LONG_TICKS, 12)}"/><path class="middle" d="M${at(0, inner - 12)}L${at(0, outer + 3)}"/>
    ${beyond(1, "over up")}${beyond(-1, "over down")}
    <text class="scale" x="${x + d * 52}" y="${y - 63}" text-anchor="${end}">+100</text><text class="scale" x="${x + d * 52}" y="${y + 69}" text-anchor="${end}">\u2212100</text>
    <text class="cents" x="${x + d * (outer + 6)}" y="${y + 5}" text-anchor="${end}"></text>
    <g class="note"><text class="sounding" x="${noteX}" y="${y}"></text><path class="waves" d="${[0, 1].map((n5) => wave2(n5, 1) + wave2(n5, -1)).join("")}"/></g>
    <g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x + d * 6} ${y - 4.5}L${x + d * 64} ${y - 1.5}V${y + 1.5}L${x + d * 6} ${y + 4.5}"/><circle cx="${x}" cy="${y}" r="7"/></g>
    <text class="heard" x="${180 + d * 122}" y="514"></text><text class="target" x="${180 + d * 122}" y="530"></text></g></g>`;
}

// src/tuner/views/terminal.css
var terminal_default = `/* When this view is the whole page (directly in its main), the page behind becomes the screen.
   Anywhere else, such as inside another app's page, the screen is this view's own box. */
:root:has(body>main>.terminal){background:var(--shadow)}
body:has(>main>.terminal){padding:14px 14px 12px;position:relative;z-index:0}
body:has(>main>.terminal)>.quiet{font-size:11px;margin:6px 0 0}
:not(main)>.terminal{position:relative;z-index:0;padding:14px 14px 12px}
.terminal::before{content:'';position:absolute;inset:0;z-index:-1;background:var(--texture),var(--back);clip-path:url(#tube)}
.glass{position:absolute;inset:0;width:100%;height:100%;z-index:-1}.glass>path{fill:none;stroke:color-mix(in srgb,var(--edge) 30%,var(--back));stroke-width:1.5;vector-effect:non-scaling-stroke}
.terminal{flex:1;width:100%;max-width:38em;display:flex;flex-direction:column;color:var(--ink);font-family:var(--font);line-height:1.25}
.terminal p{margin:0}

.terminal header{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;font-size:11px;color:var(--soft);white-space:nowrap}
.terminal header>:first-child{padding-left:4px}.terminal header>:last-child{padding-right:4px;text-align:right}
/* A box with a small gap near each corner. */
.notched{position:relative;border:2px solid var(--frame,var(--line));border-radius:var(--round);background:color-mix(in srgb,var(--frame,var(--line)) 20%,var(--back))}
.notched::before{content:'';position:absolute;inset:-2px;pointer-events:none;--gap:linear-gradient(var(--back),var(--back));background:var(--gap) 11px 0/4px 2px,var(--gap) right 11px top 0/4px 2px,var(--gap) 11px 100%/4px 2px,var(--gap) right 11px bottom 0/4px 2px;background-repeat:no-repeat}
.menu{box-shadow:0 0 calc(var(--glow) * 1.5) color-mix(in srgb,var(--note) 18%,transparent)}
.terminal #instrument{display:flex;height:38px;border:0;border-radius:calc(var(--round) - 2px);background:none;color:var(--ink);font:500 clamp(11.5px,5.56vw - 8.5px,17px) var(--font);align-items:center;gap:6px;padding:0 clamp(5px,5.6vw - 15px,12px);white-space:nowrap}
/* Four corner marks. */
.corners,.order:has(p:not(:empty)){--c:linear-gradient(var(--corner,var(--edge)),var(--corner,var(--edge)));--k:13px;background:var(--c) 0 0/var(--k) 1.5px,var(--c) 0 0/1.5px var(--k),var(--c) 100% 0/var(--k) 1.5px,var(--c) 100% 0/1.5px var(--k),var(--c) 0 100%/var(--k) 1.5px,var(--c) 0 100%/1.5px var(--k),var(--c) 100% 100%/var(--k) 1.5px,var(--c) 100% 100%/1.5px var(--k);background-repeat:no-repeat}
.order{height:34px;margin:8px auto 6px;padding:0 14px;display:grid;place-content:center;text-align:center}.order:has(p:not(:empty)){--k:8px;--corner:var(--faint)}
#advice{font-size:17px;transition:opacity .15s}#advice.long{font-size:12.5px}#advice.faded{opacity:.75;transition:opacity .9s}

/* One unit of the drawing is --u. The neck is 56 of them each side of the middle, and the gauge gets what is left. */
.stage{flex:1 1 0;min-height:300px;container-type:size;position:relative}
#picture,.gauge{--u:min(100cqh / 548,(50cqw - 126px) / 57);position:absolute;bottom:0}
#picture{left:calc(50% - 160 * var(--u));width:calc(320 * var(--u));height:calc(548 * var(--u));max-width:none;touch-action:manipulation;overflow:visible;clip-path:inset(-30px -60px 0)}

/* Colour and glow rise quickly when a note starts and fade slowly when it ends. */
@property --now{syntax:'<color>';inherits:true;initial-value:transparent}
@property --hot{syntax:'<color>';inherits:true;initial-value:transparent}
@property --shine{syntax:'<length>';inherits:true;initial-value:0px}
#picture,.gauge{--idle:color-mix(in srgb,var(--note),var(--soft));--pale:color-mix(in srgb,var(--ask) 55%,var(--bright));--now:var(--idle);--hot:var(--idle);--shine:0px;transition:--now .9s ease-out,--hot .9s ease-out,--shine .9s ease-out}
#picture.live,.gauge.live,#picture.checkPeg,.gauge.checkPeg{--now:var(--note);--hot:var(--core);--shine:var(--glow);transition:--now .12s,--hot .12s,--shine .12s}
#picture.live.sharp,.gauge.live.sharp{--now:var(--sharp);--hot:color-mix(in srgb,var(--pale) 70%,var(--sharp))}#picture.live.inTune,.gauge.live.inTune,#picture.live.inTune .done.chosen{--now:var(--good);--hot:color-mix(in srgb,var(--bright) 66%,var(--good))}#picture.checkPeg,.gauge.checkPeg{--now:var(--ask);--hot:var(--pale)}

#picture :is(path,rect,circle){fill:none;stroke-linecap:round;stroke-linejoin:round}
#picture .rim{stroke:color-mix(in srgb,var(--line) 75%,var(--back));stroke-width:13}#picture .rim.cover{stroke:var(--back);stroke-width:10.4}#picture .outline{stroke:var(--line);stroke-width:2.4;filter:drop-shadow(0 0 calc(var(--glow) * .375) color-mix(in srgb,var(--note) 25%,transparent))}#picture rect.outline{fill:var(--back)}
.fret{stroke:var(--line);stroke-width:2;opacity:.85}#picture .dot,#picture .arrow{fill:var(--edge)}.guide{stroke:var(--edge);stroke-width:1.1}
.ruler{transition:opacity .3s}.gauge-left .ruler.left,.gauge-right .ruler.right{opacity:0}
.post{stroke:var(--line);stroke-width:1.3}.post .inner{stroke-width:2}
#picture .string{stroke:var(--faint);stroke-width:1.5}#picture .touch{stroke:transparent;stroke-width:13;stroke-linecap:butt;cursor:pointer}
#picture .string.chosen{stroke:var(--now);stroke-width:2.8;transition:stroke-width .9s}#picture.live .string.chosen{stroke-width:5;transition:stroke-width .12s}
#picture .core{stroke:var(--hot);stroke-width:2;opacity:0;transition:opacity .9s}#picture.live .core.chosen{opacity:1;transition:opacity .12s}
.string.chosen,.post.chosen,.peg.chosen{filter:drop-shadow(0 0 calc(var(--shine) / 3) var(--now)) drop-shadow(0 0 var(--shine) var(--now))}
/* Softer round the peg, so the ring stays a line and the knob stays readable. */
.peg.chosen{filter:drop-shadow(0 0 calc(var(--shine) * .6) color-mix(in srgb,var(--now) 55%,transparent))}
.post.chosen{stroke:var(--now)}#picture .post.chosen .inner{fill:var(--hot)}

.peg{cursor:pointer;outline:none}.peg text{font:600 17px var(--font);fill:var(--soft)}
#picture .knob{fill:var(--back);stroke:var(--line);stroke-width:2.2}#picture .shaft{stroke:var(--line);stroke-width:2}
#picture .ring{fill:transparent;stroke:transparent;stroke-width:2.2}#picture .tick{display:none;stroke:var(--goodInk);stroke-width:2}
#picture .peg.chosen .knob,#picture .peg.chosen .shaft{stroke:var(--now)}#picture .peg.chosen .knob{fill:color-mix(in srgb,var(--now) 20%,var(--back))}.peg.chosen text{fill:var(--hot)}
/* The string being tuned is ringed: thinly while it's quiet, brightly while it sounds, twice when in tune. */
#picture .peg.chosen .ring:not(.second){stroke:var(--now);stroke-width:1.1;transition:stroke-width .9s}
#picture:is(.live,.checkPeg) .peg.chosen .ring:not(.second){stroke-width:2.6;transition:stroke-width .12s}
#picture.live.inTune .peg.chosen .ring.second{stroke:var(--now);stroke-width:1.5}#picture.checkPeg .peg.chosen .ring.second{stroke:var(--now);stroke-width:2;stroke-dasharray:2 7}
/* Finished: filled green, with a tick in the post. */
#picture .done:not(.chosen),#picture:not(.live,.checkPeg) .done.chosen{--now:var(--good);--hot:var(--good)}
.post.done{stroke:color-mix(in srgb,var(--good) 80%,var(--back))}#picture .post.done .inner{fill:var(--now);stroke:var(--now)}
#picture .peg.done .knob{fill:var(--now);stroke:var(--now)}#picture .peg.done .shaft{stroke:var(--now)}#picture .peg.done text{fill:var(--goodInk)}#picture .peg.done .tick{display:inline}
.peg.done{filter:drop-shadow(0 0 calc(var(--glow) * .75) color-mix(in srgb,var(--good) 50%,transparent))}
#picture .peg.suspected .ring:not(.second){stroke:var(--pale);stroke-dasharray:5 5}#picture .string.suspected{stroke:var(--pale);stroke-width:2.6;stroke-dasharray:7 6}
#picture .peg:focus-visible .ring:not(.second){stroke:var(--bright);stroke-width:4}

.gauge{--frame:var(--now);--half:calc(50% + 57 * var(--u) + 6px);height:calc(284 * var(--u));max-width:210px;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center;white-space:nowrap;color:var(--now)}
.gauge-right.gauge{left:var(--half);right:0;margin-right:auto}.gauge-left.gauge{right:var(--half);left:0;margin-left:auto}
.name{display:flex;align-items:center;gap:2px;height:28px;filter:drop-shadow(0 0 var(--shine) var(--now))}
.note{font-size:23px;font-weight:600;line-height:1;color:var(--ink);padding:0 5px!important}.live .note{color:var(--hot)}
/* Sound waves either side of the note. */
.name i{width:5px;height:12px;border:solid var(--now);border-width:0 0 0 2px;border-radius:50%;opacity:0;transition:opacity .9s}.name .note~i{border-width:0 2px 0 0}
.name i:nth-child(1),.name i:nth-child(7){height:26px}.name i:nth-child(2),.name i:nth-child(6){height:19px}
.live .name i{transition:opacity .12s;opacity:.95}.live .name i:nth-child(1),.live .name i:nth-child(7){opacity:.45}.live .name i:nth-child(2),.live .name i:nth-child(6){opacity:.7}
.status{font-size:12px;font-weight:600;padding:2px 5px;border-radius:calc(var(--round) - 1px);border-width:1.5px;color:var(--hot);box-shadow:0 0 var(--shine) color-mix(in srgb,var(--now) 50%,transparent)}.status.long{font-size:11px;padding:2px 3px}
.gauge:not(.live,.checkPeg) .status{background:none;border-style:dashed;color:var(--soft)}.gauge:not(.live,.checkPeg) .status::before{display:none}
.when{font-size:11px;height:14px;color:var(--soft)}
.dial{flex:1 1 0;min-height:0;aspect-ratio:2/3;position:relative;font-size:11px;color:var(--soft)}
.dial svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke:var(--now);stroke-linecap:round;filter:drop-shadow(0 0 var(--shine) var(--now))}.gauge-left .dial svg{transform:scaleX(-1)}
.arc{stroke-width:1.5;opacity:.7;transition:stroke-width .9s,opacity .9s}.live .arc{stroke-width:7;opacity:1;transition:stroke-width .12s,opacity .12s}
.minor{stroke:var(--line);stroke-width:1.4}.major{stroke-width:2.4}.live .major{stroke:var(--hot)}
.needle{transition:transform .12s linear}.needle :is(path,circle){fill:var(--back);stroke-width:1.6;transition:fill .9s}.live .needle :is(path,circle){fill:var(--hot);transition:fill .12s}.gauge:not(.read) .needle{display:none}
.dial span{position:absolute}.dial .top{top:-2px}.dial .bottom{bottom:-2px}.gauge-right .dial span{right:52%}.gauge-left .dial span{left:52%}
.dial .ask{display:none;top:50%;transform:translateY(-50%);font-size:44px;font-weight:600;color:var(--hot);text-shadow:0 0 var(--shine) var(--now)}.checkPeg .dial .ask{display:block}
.numbers{font-size:11px;color:var(--soft);white-space:pre;text-align:left}

/* A faint curve divides off the bottom of the screen. */
.terminal footer{position:relative;padding:9px 8px 0;text-align:center}
.terminal footer::before{content:'';position:absolute;inset:0 -8px auto;height:6px;border-top:1.5px solid var(--line);border-radius:50%/100% 100% 0 0;opacity:.8}
.terminal #caption{min-height:42px;max-width:none;margin:0 0 6px;display:grid;place-content:center;font-size:16px;font-weight:500;line-height:1.3}.terminal #caption.long{font-size:12.5px}
.buttons{display:flex;justify-content:center;gap:22px;height:38px}
/* In a check the menu is hidden, and its box keeps its place in the header. Its only button is Try again, when that can help. */
.menu:has(>[hidden]){visibility:hidden}.buttons:not(:has(button:not([hidden]))){display:none}
.terminal button{font:500 15px var(--font);color:var(--ink);background:var(--back);border:1.5px solid var(--line);padding:0 1.2em}
.terminal #start{position:relative;padding:0 1.5em;font-weight:600;color:var(--noteInk);background:var(--accent);border-color:var(--accent);box-shadow:0 0 calc(var(--glow) * 1.75) color-mix(in srgb,var(--note) 40%,transparent)}
.terminal #start::before,.terminal #start::after{content:'';position:absolute;top:-5px;bottom:-5px;width:8px;border:2px solid var(--accent)}.terminal #start::before{left:-7px;border-right:0}.terminal #start::after{right:-7px;border-left:0}
@supports (appearance:base-select){.terminal #instrument::picker(select){background:var(--back);border:2px solid var(--line);border-radius:var(--round);font-family:var(--font)}
.terminal #instrument option{border-color:var(--edge);color:var(--ink);font-size:15px}.terminal #instrument option::checkmark{color:var(--good)}}
@media (prefers-reduced-motion:reduce){.needle,.ruler{transition:none}}

/* A phone on its side: the drawing and gauge fill the height on the left, and the words and buttons sit beside them. */
@media (orientation:landscape) and (max-height:600px){
.terminal{min-height:0;max-width:62em;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);column-gap:14px}
.terminal header{grid-area:1/2}.order{grid-area:2/2}.stage{grid-area:1/1/4;min-height:0}
/* A short screen would squash the dial, so the gauge keeps a height that its words and dial fit in. */
.gauge{height:max(calc(284 * var(--u)),min(176px,100%))}.terminal footer{grid-area:3/2;align-self:end}
/* On the tuner page, room under the buttons for the note about sound. */
body:has(>main>.terminal) .terminal footer{margin-bottom:30px}
}
/* The string being tuned sounds where the other tuning has it: a notice, and no reading (docs/low-g-plan.md, "Manual only"). */
#strung{margin:6px 0;text-align:center;text-wrap:balance}
/* With nothing to say it stays in the page, out of the way, so its words are announced when they come. */
#strung:empty{position:absolute;margin:0}
`;

// src/tuner/views/terminal-view.ts
var CROP3 = { x: 20, y: 0, width: 320, height: 548 }, DIAL = { x: 12, y: 75, radius: 80, spread: 55 }, END_CENTS2 = 100, SPANS = { open: [99, 261, 14], crown: [98, 262, 14], inline: [106, 265, 4] }, TUBE = "M6 1.6Q50 -.8 94 1.6Q98 1.9 98.4 5Q101 50 98.4 95Q98 98.1 94 98.4Q50 100.8 6 98.4Q2 98.1 1.6 95Q-1 50 1.6 5Q2 1.9 6 1.6Z", hz3 = (n5) => `${n5.toFixed(1)} Hz`, TerminalView = class {
  svg;
  gauge;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place, actions) {
    this.controls = new Controls(actions), place.innerHTML = `<style>${terminal_default}</style><div class="terminal">
      <header><div><p>Tuned</p><p class="count"></p></div><div class="menu notched"></div><div><p>String</p><p class="which"></p></div></header>
      <div class="order"><p id="advice"></p></div>
      <div class="stage corners">
        <svg id="picture" role="group" aria-label="Tuning head" viewBox="${CROP3.x} ${CROP3.y} ${CROP3.width} ${CROP3.height}"></svg>
        <div role="group" aria-label="Pitch">
          <div class="name"><i></i><i></i><i></i><p class="note"></p><i></i><i></i><i></i></div>
          <p class="status notched"></p><p class="when"></p>
          <div class="dial">${dial()}<span class="top">+${END_CENTS2}</span><span class="bottom">\u2212${END_CENTS2}</span><span class="ask">?</span></div>
          <div class="numbers"><p class="heard"></p><p class="target"></p></div>
        </div>
      </div>
      <footer><p id="caption" role="status"></p><div class="buttons"></div></footer>
      <svg class="glass" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <clipPath id="tube" clipPathUnits="objectBoundingBox"><path transform="scale(.01)" d="${TUBE}"/></clipPath><path d="${TUBE}"/></svg>
    </div>`, this.find = (css) => place.querySelector(css), this.svg = place.querySelector("svg"), this.gauge = this.find('[aria-label="Pitch"]'), this.find(".menu").append(this.controls.menu), this.find(".buttons").before(this.controls.strung), this.find(".buttons").append(this.controls.start, this.controls.again), chooseByTouch(this.svg, actions);
  }
  show(s) {
    let { instrument, progress } = s, now3 = shown2(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now3.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    let side2 = layout(instrument.strings.length, s.head)[string].side, look2 = `${now3.checkPeg ? "checkPeg" : now3.last?.look ?? "listening"} ${now3.live ? "live" : ""} gauge-${side2}`;
    this.svg.setAttribute("class", look2), this.gauge.className = `gauge here ${now3.last ? "read" : ""} ${look2}`;
    let number = stringNumber(instrument, string), { advice, caption } = instructions(s, now3, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length}`), say(this.find(".which"), `${number} of ${instrument.strings.length}`), say(this.find(".note"), noteName(target.hz).join("")), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now3.live), this.find("#advice").classList.toggle("long", advice.length > 20), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 60), this.reading(now3, s.listening, target.hz);
  }
  reading({ last: p, live, checkPeg, secondsAgo }, listening, target) {
    let status = checkPeg ? "CHECK THE PEG" : p ? readingText(p) : { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening];
    say(this.find(".status"), status), this.find(".status").classList.toggle("long", status.length > 16), say(this.find(".when"), p ? live ? Math.abs(p.cents) > END_CENTS2 ? "Off the gauge" : "Sounding now" : `Heard ${agoText(secondsAgo)}` : ""), say(this.find(".heard"), `Heard  ${p ? hz3(heardHz(target, p.cents)) : "\u2014"}`), say(this.find(".target"), `Target ${hz3(target)}`), this.find(".needle").style.transform = `rotate(${-(p?.needle ?? 0) * DIAL.spread}deg)`;
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset.string))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    let places2 = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], inline = head.shape === "inline", each = (make3) => places2.map(make3).join(""), strings2 = (css) => each((p, i) => `<path data-string="${i}" class="${css}" d="${stringLine(p)}"/>`);
    this.svg.innerHTML = `
      <clipPath id="inside"><path d="${outline}"/></clipPath>
      <g clip-path="url(#inside)"><path class="rim" d="${outline}"/><path class="rim cover" d="${outline}"/></g>
      ${measures(head)}
      <path class="guide" d="${each((p) => inline ? "" : crosshair(p))}"/>
      <path class="fret" d="${FRET_LINES}"/>
      <circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="5"/>
      <path class="outline" d="${outline}${NECK_EDGES}"/>
      <rect class="outline" ${nutBox(11)} rx="3"/>
      ${each((p, i) => `<g class="post" data-string="${i}"><circle cx="${p.postX}" cy="${p.postY}" r="${p.postRadius + 2.5}"/><path d="${hexagon2(p.postX, p.postY, p.postRadius + 0.5)}"/><circle class="inner" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius * 0.58}"/></g>`)}
      ${strings2("string")}${strings2("core")}${strings2("touch")}
      ${each((p, i) => peg3(p, stringNumber(instrument, i), instrument.strings[i].name, i, inline))}`;
  }
};
function hexagon2(x, y, r) {
  return `M${[0, 1, 2, 3, 4, 5].map((i) => `${(x + r * Math.sin(i * Math.PI / 3)).toFixed(1)} ${(y - r * Math.cos(i * Math.PI / 3)).toFixed(1)}`).join("L")}Z`;
}
function crosshair(p) {
  let d = p.side === "left" ? -1 : 1, r = p.postRadius + 5, out = p.pegX + d * 29;
  return `M${p.postX} ${p.postY - r}v-7M${p.postX} ${p.postY + r}v7M${p.postX - d * r} ${p.postY}h${-d * 6}M${out} ${p.pegY}h${d * 9}`;
}
function measures(head) {
  let [left, right, y] = SPANS[head.shape], bottom = 544, plus = (x, y2) => `M${x - 7} ${y2}h14M${x} ${y2 - 7}v14`, ticks2 = (from, to, step, make3) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => make3(from + i * step)).join(""), ruler = (side2) => {
    let d = side2 === "left" ? -1 : 1, x = 180 + d * 74;
    return `<g class="ruler ${side2}"><path class="guide" d="M${x - d * 16} ${305}H${x + d * 6}M${x} ${308}V${bottom}${ticks2(322, bottom - 8, 14.5, (y2) => `M${x} ${y2}h${d * 5}`)}${plus(180 + d * 92, 276)}"/>
      <path class="arrow" d="M${x} ${305}l-2.6 8h5.2ZM${x} ${bottom}l-2.6 -8h5.2Z"/></g>`;
  };
  return `<path class="guide" d="M${left} ${y - 5}v${head.shape === "inline" ? 14 : 24}M${right} ${y - 5}v${head.shape === "inline" ? 14 : 24}M${left} ${y}H${right}M${(left + right) / 2} ${y - 5}v5"/>
    <path class="arrow" d="M${left} ${y}l8 -2.6v5.2ZM${right} ${y}l-8 -2.6v5.2Z"/>
    ${head.shape === "inline" ? "" : `<path class="guide" d="${plus(180, 62)}M${180} 98V238${ticks2(106, 238, 11, (y2) => `M${176} ${y2}h8`)}M${173} 169h14"/>`}${ruler("left")}${ruler("right")}`;
}
function peg3(p, number, name2, i, crowded) {
  let x = p.pegX + (p.side === "right" ? 6 : -6), y = p.pegY;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name2}">
    <circle class="ring" cx="${x}" cy="${y}" r="${crowded ? 20 : 25}"/><circle class="ring second" cx="${x}" cy="${y}" r="${crowded ? 23 : 29}"/>
    <g transform="translate(${p.pegX} ${y}) rotate(${p.pegAngle}) scale(1 ${crowded ? 0.85 : 1})">
      <path class="shaft" d="M10 -7H14V7H10M14 -4.5H27M14 4.5H27"/>
      <path class="knob" d="M-14 -16H1.5Q4 -16 5 -13.5L10 -6V6L5 13.5Q4 16 1.5 16H-14Q-17 16 -19.5 11Q-24 0 -19.5 -11Q-17 -16 -14 -16Z"/></g>
    <path class="tick" d="M${p.postX - 3.6} ${p.postY + 0.2}l2.6 2.8l4.7 -5.6"/>
    <text x="${x}" y="${y + 6}" text-anchor="middle">${number}</text></g>`;
}
function dial() {
  let { x, y, radius: r, spread } = DIAL, at = (v, radius) => {
    let a = v * spread * Math.PI / 180;
    return `${(x + radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
  }, marks = (cents, from, to) => cents.flatMap((c) => c ? [c, -c] : [c]).map((c) => `M${at(needle(c), from)}L${at(needle(c), to)}`).join("");
  return `<svg viewBox="0 0 100 150" aria-hidden="true"><path class="arc" d="M${at(1, r)}A${r} ${r} 0 0 1 ${at(-1, r)}"/>
    <path class="minor" d="${marks([5, 10, 50, 75], r - 17, r - 10)}"/><path class="major" d="${marks([0, 25, 100], r - 20, r + 3)}"/>
    <g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 4.5}L${x + 54} ${y - 1.2}Q${x + 56} ${y} ${x + 54} ${y + 1.2}L${x} ${y + 4.5}Z"/><circle cx="${x}" cy="${y}" r="7"/></g></svg>`;
}

// src/tuner/views/text-view.ts
var TextView = class {
  controls;
  caption = document.createElement("p");
  constructor(place, actions) {
    this.controls = new Controls(actions), this.caption.id = "caption", this.caption.setAttribute("role", "status"), place.append(this.controls.menu, this.caption, this.controls.strung, this.controls.again, this.controls.start);
  }
  show(s) {
    this.controls.show(s);
    let text2 = this.words(s);
    this.caption.textContent !== text2 && (this.caption.textContent = text2);
  }
  words({ instrument, progress, heard, problem, mode }) {
    let name2 = (i) => instrument.strings[i].name, wanted = name2(progress.requested);
    if (problem) return problemText2(problem, `Pluck the ${wanted} string`, mode === "check");
    if (progress.phase === "checking") return "Final check. Play each string once";
    let { last: p, live, checkPeg } = shown2(heard);
    if (checkPeg) return `Check the peg. The pitch isn't changing. Are you turning the ${wanted} peg?`;
    if (!live || !p) return progress.phase === "finished" ? "All strings are in tune" : `Listening\u2026 Pluck the ${wanted} string`;
    if (p.look === "inTune") return "In tune";
    let turn = p.turn === "tighten" ? "Too low: tighten" : "Too high: loosen";
    return p.suspected === null ? `${turn}. ${Math.abs(p.cents).toFixed(0)} cents off` : `Is that the ${wanted} string? It sounds like ${name2(p.suspected)}. If it is the ${wanted} string: ${turn.toLowerCase()}, slowly.`;
  }
};

// src/tuner/views/index.ts
var VIEWS2 = {
  headstock: (place, actions) => new HeadstockView(place, actions),
  console: (place, actions) => new ConsoleView(place, actions),
  terminal: (place, actions) => new TerminalView(place, actions),
  neon: (place, actions) => new NeonView(place, actions),
  text: (place, actions) => new TextView(place, actions)
};

// src/tuner/views/arrange.ts
var GAP = 8, NARROW = 300, NECK2 = halfNeck(560);
function arrange(stage, crop, space, on, side2) {
  let { width: w, height: h } = stage;
  if (!(w > 0 && h > 0)) return null;
  let middle = 180 - crop.x, fits = Math.min(w / crop.width, h / crop.height), put3 = (u2, x2) => ({ x: x2, y: h - crop.height * u2, width: crop.width * u2, height: crop.height * u2 });
  if (space === "picture") return { u: fits, picture: put3(fits, (w - crop.width * fits) / 2), gauge: null };
  let right = on === "right", reach2 = right ? middle + NECK2 : NECK2, room = right ? w : w / 2, u = Math.min(fits, right ? 1 / 0 : room / Math.max(middle, crop.width - middle), Math.max((room - GAP - Math.min(space.least, w < NARROW ? w / 2 : w)) / reach2, 0.3 * room / reach2)), x = right ? Math.max(0, Math.min((w - crop.width * u) / 2, w - reach2 * u - GAP - (space.wants ?? space.most))) : room - middle * u, neck = x + middle * u, width = Math.max(0, Math.min(space.most, right || side2 > 0 ? w - neck - NECK2 * u - GAP : neck - NECK2 * u - GAP)), height = space.height === "full" ? crop.height * u : Math.min(h, Math.max(space.height.units * u, space.height.least));
  return { u, picture: put3(u, x), gauge: { x: right || side2 > 0 ? neck + NECK2 * u + GAP : neck - NECK2 * u - GAP - width, y: h - height, width, height } };
}
function apart2(boxes) {
  let out = [];
  for (let box2 of boxes) {
    let left = [box2];
    for (let o of out) left = left.flatMap((r) => {
      let right = r.x + r.width, foot = r.y + r.height, top2 = Math.max(r.y, o.y), low = Math.min(foot, o.y + o.height), from = Math.max(r.x, o.x), to = Math.min(right, o.x + o.width);
      return top2 >= low || from >= to ? [r] : [[r.x, r.y, right, top2], [r.x, low, right, foot], [r.x, top2, from, low], [to, top2, right, low]].filter(([a, b, c, d]) => c > a && d > b).map(([a, b, c, d]) => ({ x: a, y: b, width: c - a, height: d - b }));
    });
    out.push(...left);
  }
  return out;
}

// src/tuner/views/look.ts
var PANELS2 = ["menu", "string", "advice", "footer"], MARGINS2 = ["page", "header", "advice", "stage", "footer"];

// src/tuner/views/nearest.ts
var REACH = 40, toSegment = (x, y, x0, y0, x1, y1) => {
  let dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
};
function distance2(p, x, y) {
  return Math.min(
    toSegment(x, y, p.stringX, p.postY, p.nutX, 300),
    toSegment(x, y, p.nutX, 300, p.endX, 560),
    Math.max(0, Math.hypot(x - p.postX, y - p.postY) - p.postRadius),
    Math.hypot(x - p.pegX, y - p.pegY)
  );
}
function nearest(places2, x, y) {
  let best2 = null, far = REACH;
  return places2.forEach((p, i) => {
    let d = distance2(p, x, y);
    (d < far || d === far && best2 === null) && (best2 = i, far = d);
  }), best2;
}

// src/tuner/views/written.ts
var TONE_COLOUR = { flat: "note", sharp: "sharp", inTune: "good", checkPeg: "ask" }, PLATFORM = { now: "var(--now)", hot: "var(--hot)", tuned: "var(--good)", asking: "var(--ask)", none: "none" }, MEANINGS = Object.values(TONE_COLOUR), has = (o, k) => o !== void 0 && Object.hasOwn(o, k), finite3 = (n5) => {
  if (typeof n5 != "number" || !Number.isFinite(n5)) throw new Error(`not a number: ${String(n5)}`);
  return n5;
}, or = (read, otherwise) => {
  try {
    return read();
  } catch {
    return otherwise;
  }
};
function colour2(d, name2, depth2 = 0) {
  if (typeof name2 != "string" || !/^[a-z][a-zA-Z0-9]*$/.test(name2) || depth2 > 8) throw new Error(`not a colour: ${String(name2)}`);
  if (has(PLATFORM, name2)) return PLATFORM[name2];
  if (has(d.colours, name2)) {
    let m = d.colours[name2], side2 = (c) => c === "transparent" ? c : c === "note" ? "var(--note)" : colour2(d, c, depth2 + 1);
    return `color-mix(in srgb,${side2(m.of)} ${finite3(m.part)}%,${side2(m.into)})`;
  }
  let tint = has(d.tints, name2) ? d.tints[name2] : void 0;
  if (tint) {
    if (!MEANINGS.includes(tint.as)) throw new Error(`not a tint: ${tint.as}`);
    return `var(--${tint.as})`;
  }
  if (MEANINGS.includes(name2) || !/^(back|panel|shadow|ink|soft|quiet|bright|core|line|faint|edge|accent|focus|noteInk|goodInk|trim|trim2|trim3|wash1|wash2|gridColour)$/.test(name2)) throw new Error(`not a colour of a drawing: ${name2}`);
  return `var(--${name2})`;
}
function toneStyle(d, tone) {
  let own2 = or(() => d.tones[tone], void 0), { rise, fade, wait = 0 } = d.timing, quiet = (c) => c === "note" ? "var(--note)" : colour2(d, c), now3 = tone === "idle" ? or(() => quiet(d.tones.idle.now), "var(--soft)") : `var(--${TONE_COLOUR[tone]})`;
  return [
    ["--now", now3],
    ["--hot", own2?.hot === void 0 ? now3 : or(() => (tone === "idle" ? quiet : (c) => colour2(d, c))(own2.hot), now3)],
    ["--shine", `calc(var(--glow) * ${or(() => finite3(own2?.glow ?? (tone === "idle" ? 0 : 1)), 0)})`],
    ["--ease", or(() => tone === "idle" ? `${finite3(fade)}s ease-out ${finite3(wait)}s` : `${finite3(rise)}s`, "0s")]
  ];
}
function namesFor(s, screen) {
  let places2 = layout(s.instrument.strings.length, s.head), { needle: needle2, band: band2 } = screen.gauge;
  return {
    centre: 180,
    "nut.y": 300,
    "end.y": 560,
    strings: places2.length,
    crown: s.head.shape === "crown" ? 1 : 0,
    inline: s.head.shape === "inline" ? 1 : 0,
    "posts.top": Math.min(...places2.map((p) => p.postY)),
    "posts.left": Math.min(...places2.map((p) => p.postX)),
    band: band2,
    needle: needle2,
    away: Math.abs(needle2)
  };
}
var LOW_E = 82;
function stringNames(s, all, i) {
  let p = layout(s.instrument.strings.length, s.head)[i];
  return {
    ...all,
    i,
    "post.x": p.postX,
    "post.y": p.postY,
    "post.r": p.postRadius,
    "string.x": p.stringX,
    "peg.x": p.pegX,
    "peg.y": p.pegY,
    "peg.angle": p.pegAngle,
    "nut.x": p.nutX,
    "end.x": p.endX,
    side: p.side === "left" ? -1 : 1,
    octaves: Math.log2(s.instrument.strings[i].hz / LOW_E)
  };
}
var sideNames = (all, d) => ({ ...all, d }), holds2 = (tests, names, marks, sums) => tests.every((t) => {
  if (/[<>]/.test(t)) return sums.holds(t, names);
  let not = t.startsWith("not "), mark = not ? t.slice(4) : t;
  if (!Object.hasOwn(marks, mark)) throw new Error(`no mark ${mark}`);
  return marks[mark] !== not;
}), now2 = (w, names, marks, sums) => {
  let { on = [], ...plain3 } = w;
  return on.filter((r) => holds2(r.when, names, marks, sums)).reduce((f, { when: _, ...more }) => ({ ...f, ...more }), plain3);
}, ink = (f) => ({ ink: f.ink, size: finite3(f.size), weight: finite3(f.weight ?? 400), alpha: Math.max(0.5, Math.min(1, finite3(f.alpha ?? 1))), caps: f.caps === !0, tabular: f.tabular === !0, spacing: finite3(f.spacing ?? 0) }), written3 = (w, names, marks, sums) => ink(now2(w, names, marks, sums));
function wordAt(p, names, marks, sums) {
  let num2 = (v) => finite3(typeof v == "string" ? sums.number(v, names) : v), f = now2(p, names, marks, sums), x = num2(f.x ?? p.x);
  p.slide && (x = Math.max(num2(p.slide.least), Math.min(num2(p.slide.most), x + num2(p.slide.by) * names.needle)));
  let right = (names.side ?? names.d ?? 1) > 0, align = p.align === "out" ? right ? "start" : "end" : p.align === "in" ? right ? "end" : "start" : p.align === "start" || p.align === "end" ? p.align : "middle";
  return {
    ...ink(f),
    shown: !p.when || holds2(p.when, names, marks, sums),
    x,
    y: num2(f.y ?? p.y),
    align,
    room: num2(p.room),
    octave: p.octave ? { size: finite3(p.octave.size), drop: finite3(p.octave.drop) } : null
  };
}
function styled(words, style) {
  if (!words || !style) return words;
  let two = style.includes("twoDigits") ? words.replace(/\d+/, (n5) => n5.padStart(2, "0")) : words;
  return style.includes("brackets") ? `[${two}]` : two;
}

// src/tuner/views/panel.ts
var n = (v) => Math.round(finite3(v) * 100) / 100;
function panelLines({ width: W, height: H }, { corner: corner2, notch, gaps: gaps2 }) {
  let s = Math.max(0, Math.min(finite3(corner2.size), W / 2, H / 2)), at = notch ? finite3(notch.at) : 0, d = notch && at >= s && at + notch.depth + s <= W && 2 * (s + notch.depth) <= H ? finite3(notch.depth) : 0, top2 = d ? [[s, d], [W - at - d, d], [W - at, 0], [W - s, 0]] : [[s, 0], [W - s, 0]], foot = top2.map(([x, y]) => [W - x, H - y]), start2 = [0, s + d], right = [[W, s], [W, H - s - d]], end = [0, H - s], turn = ([x, y]) => corner2.kind === "round" && s > 0 ? `A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y)}` : `L${n(x)} ${n(y)}`, line3 = ([x, y]) => `L${n(x)} ${n(y)}`, side2 = (points, open) => {
    let from = points[0], to = points.at(-1), way = to[0] > from[0] ? 1 : -1;
    if (!open || !gaps2 || d || gaps2.from < s || 2 * (gaps2.from + gaps2.size) > W) return points.slice(1).map(line3).join("");
    let a = way > 0 ? 0 : W, x = (v) => a + way * v, y = from[1];
    return `L${n(x(gaps2.from))} ${n(y)}M${n(x(gaps2.from + gaps2.size))} ${n(y)}L${n(x(W - gaps2.from - gaps2.size))} ${n(y)}M${n(x(W - gaps2.from))} ${n(y)}${line3(to)}`;
  }, draw = (open) => `M${n(start2[0])} ${n(start2[1])}${turn(top2[0])}${side2(top2, open)}${turn(right[0])}${line3(right[1])}${turn(foot[0])}${side2(foot, open)}${turn(end)}`, outline = `${draw(!1)}Z`, edge2 = draw(!0);
  return { outline, edge: edge2.indexOf("M", 1) < 0 ? outline : `${edge2}${line3(start2)}` };
}

// src/tuner/views/platform.css
var platform_default = `/* The tuner's screen (platform-view.ts): the controls, the words, the peg buttons and where they stand. The
   same in every look: a look's colours come from its theme, and how its words are written from its drawing,
   as styles on the elements. The art is in sealed layers under all of this. */

/* The state's colours, which the words and the art share. Registered here, in the page: a registration
   inside a shadow root counts for nothing (docs/look-platform-plan.md). */
@property --now{syntax:'<color>';inherits:true;initial-value:transparent}
@property --hot{syntax:'<color>';inherits:true;initial-value:transparent}
@property --shine{syntax:'<length>';inherits:true;initial-value:0px}
.tuner-screen{--ease:0s;transition:--now var(--ease),--hot var(--ease),--shine var(--ease);
flex:1 1 auto;width:100%;max-width:var(--widest,38em);min-height:0;display:flex;flex-direction:column;gap:6px;color:var(--ink);font:16px var(--font);text-transform:var(--letters)}
.tuner-screen p{margin:0}
.tuner-screen [hidden]{display:none}

/* Told to a screen reader, not seen. */
.tuner-screen .told{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

/* Each word is only as wide as it is, so a frame's art can run right up to it. */
.header{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:4px}
.header p,.advice p,.footer p{width:fit-content;max-width:100%}.string{display:grid;justify-items:center}
.menu,.string,.advice,.footer{position:relative}.string p{position:relative}
.menu #instrument{position:relative;max-width:100%}
/* As tall with nothing to say, the frame's room in it counted, so the picture doesn't move as advice comes. */
.advice{display:grid;justify-items:center;box-sizing:content-box;min-height:1.5em;text-align:center}
.advice p{position:relative;transition:opacity var(--ease)}
.footer{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 14px;text-align:center}
.footer>:not(.panel){position:relative}
/* Room for two lines, so the picture doesn't move as messages come and go. */
.footer #caption{min-height:2.6em;max-width:24em;margin:0;display:grid;place-content:center;line-height:1.3;text-wrap:balance}
.buttons{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
/* The string being tuned sounds where the other tuning has it (docs/low-g-plan.md): with nothing to say it
   stays in the page, out of the way, so its words are announced when they come. */
.footer #strung{text-wrap:balance}.footer #strung:empty{position:absolute}
.tuner-screen button,.menu #instrument{font:inherit;text-transform:inherit;min-height:44px;color:var(--ink);background:var(--panel);border:1.5px solid var(--edge);border-radius:var(--pressRound);padding:.5em 1.2em}
.menu:has(>.panel) #instrument{border-color:transparent;background:none}
.tuner-screen #start{padding:.5em 1.8em;background:var(--accent);border-color:var(--accent);color:var(--goodInk);font-weight:650}.tuner-screen #start:disabled{opacity:.6}
/* Whatever has the keyboard is ringed, whatever the look draws (B18). */
.tuner-screen :is(button,select):focus-visible{outline:3px solid var(--focus);outline-offset:2px}

/* How a look may have the page stand (platform-view.ts, arrangement). */
[data-header=under] .header{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:3px 14px}[data-header=under] .menu{grid-area:1/1/2/3;justify-self:center}[data-header=under] .header>p{justify-self:end}[data-header=under] .string{justify-self:start}[data-header=under] #instrument{text-align:center;text-align-last:center}
[data-header=sides] .header{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px}[data-header=sides] .header>p{justify-self:start;grid-area:1/1}[data-header=sides] .string{justify-self:end;grid-area:1/3;justify-items:end}
[data-header=bar] .header{grid-template-columns:minmax(0,1fr) auto;gap:8px 15px}[data-header=bar] .header>p{grid-column:1/3;justify-self:start;margin-left:6px;height:18px;line-height:18px}
[data-header=bar] .string{min-height:44px;padding:0 7px;align-content:center;justify-items:end;line-height:1.15;grid-column:2}[data-header=bar] #instrument{text-align:left}
.menu[style*=width]{max-width:100%}.menu[style*=width] #instrument{width:100%}
[data-advice=end] .advice{justify-items:end;line-height:1}
/* As tall for a message of three lines as for one. */
[data-footer=row]:not([data-long]) .footer{flex-direction:row;justify-content:center;min-height:76px}[data-footer=row]:not([data-long]) #caption{flex:1;min-height:0}
[data-long] #caption{max-width:none}
.footer{width:100%;align-self:center;box-sizing:border-box}

/* The stage: the art's sealed boxes, then the pegs and the drawing's words over them, each placed by arrange.ts. */
.stage{flex:1 1 0;min-height:var(--least,min(300px,45vh));position:relative;touch-action:manipulation}
/* A long message takes room from the picture on a small phone, rather than from the page's foot. */
[data-long] .stage{min-height:var(--least,min(220px,34vh))}
/* A short phone upright: less room between the parts, and more for the picture. */
@media (orientation:portrait) and (max-height:700px){.tuner-screen{gap:2px}.footer{gap:4px;padding-block:4px}[data-long] .footer{padding-block:10px}.advice{min-height:1.3em}}
#picture{position:absolute;inset:0}
.over,.beside{position:absolute}
.over,.beside{overflow:visible}.beside{pointer-events:none}
.stage text{font-family:var(--font);pointer-events:none}
.peg{cursor:pointer;outline:none}.tap{fill:transparent}
.focus{fill:none;stroke:none;stroke-width:3;pointer-events:none}/* One ring on whatever has the keyboard: this, unless the look's art draws its own. */
.tuner-screen:not(.own-ring) .peg:focus-visible .focus{stroke:var(--focus)}
.lit{filter:drop-shadow(0 0 var(--beam) var(--beamInk))}
.panel{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.panel .edge{fill:none}

/* As tall however big its words are, so a frame round it stays put. */
.tuner-screen .menu #instrument{padding-block:0}

/* What the frame is drawn in: the whole page, under everything. */
.framed{position:absolute;left:0;top:0;width:100%;z-index:-1;pointer-events:none}

/* As big as the page, only to be measured. */
.tuner-screen>.extent{position:fixed;inset:0;visibility:hidden;pointer-events:none}

/* Facts the look leaves to the page. */
.facts{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 14px}.facts:empty{display:none}

/* A phone on its side: the picture fills the height on the left, and the rest sits beside it. */
@media (orientation:landscape) and (max-height:600px){
.tuner-screen{margin-top:0!important;max-width:62em;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr);gap:4px 14px}
.stage,[data-long] .stage{grid-area:1/1/-1;min-height:0}.header{grid-area:1/2}.advice{grid-area:2/2}.facts{grid-area:3/2}.footer{grid-area:4/2;align-self:end}
/* The page's note about sound is in the corner under it (index.html). */
body:has(>.quiet) .footer{margin-bottom:34px}
.footer{gap:4px;padding-block:4px}
[data-long] #caption{line-height:1.2}
}
@media (orientation:landscape) and (max-height:600px) and (min-width:701px){[data-long] .footer{padding-block:10px}}
/* A very small one: the message over the buttons, as beside them it would be a word to a line. */
@media (orientation:landscape) and (max-height:600px) and (max-width:700px){[data-footer=row]:not([data-long]) .footer{flex-direction:column}[data-footer=row]:not([data-long]) #caption{flex:none}}
/* In a check the page never scrolls, so the picture gives what room it must. */
#check>.tuner-screen .stage{min-height:min(70px,25vh)}
/* A check gives no advice and has no button but in a problem, so their room is the picture's. */
#check .advice{display:none}#check .footer:has(>.buttons[hidden]){min-height:60px}
@media (orientation:portrait) and (max-width:340px){#check #caption{font-size:14px!important;min-height:0}#check .footer:has(>.buttons[hidden]){min-height:36px}}
/* The picture makes way for a problem's message (platform-view.ts). */
[data-bare] .stage>:not(.told){visibility:hidden}
/* In a check it is under the page's own heading, which it leaves alone. */
#check>.tuner-screen{margin-top:0!important}
@media (prefers-reduced-motion:reduce){.tuner-screen,.advice p{transition:none}.stage text{transition:none!important}}
`;

// src/tuner/views/present.ts
var END_CENTS3 = 100, LONG = 16, hz4 = (n5) => `${n5.toFixed(1)} Hz`, LISTENING = { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" };
function present(s) {
  let once = s.heard?.reading.kind === "notMoving" && s.heard.msAgo >= GAP_MS, { instrument, progress } = s, now3 = once ? { ...shown2(null), secondsAgo: Math.floor(s.heard.msAgo / 1e3) } : shown2(s.heard), p = now3.last, string = progress.requested, target = instrument.strings[string], number = stringNumber(instrument, string), { advice, caption } = instructions(s, now3, `String ${number}, ${target.name}`), cents = p?.cents ?? 0, below = cents < -END_CENTS3, above = cents > END_CENTS3, full = p ? readingText(p) : "", tone = now3.checkPeg ? "checkPeg" : now3.live && p && p.look !== "listening" ? p.look : "idle", note = noteName(target.hz).join(""), heardNote = p ? noteName(heardHz(target.hz, cents)).join("") : "", finished = progress.phase === "finished" && s.problem === null && tone === "idle" && p?.suspected == null, checking = s.mode === "check", side2 = layout(instrument.strings.length, s.head)[string].side;
  return {
    words: {
      caption,
      // Not beside "All in tune": a string plucked again may have faded a few cents out, which the tuner lets be.
      advice: finished ? "" : advice,
      count: `${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`,
      string: `String ${number}`,
      strung: s.strungAs ? strungText(s.strungAs.tuning, s.strungAs.set, s.lowGOffered) : "",
      note,
      heardNote,
      reading: now3.checkPeg || once ? "Check the peg" : p ? full.length > LONG ? full.replace(" cents", "\xA2") : full : LISTENING[s.listening],
      age: once ? `Heard ${agoText(now3.secondsAgo)}` : p ? now3.live ? below || above ? "Off the gauge" : "Sounding now" : `Heard ${agoText(now3.secondsAgo)}` : "",
      cents: p ? centsText(cents) : "",
      heardHz: `Heard ${p ? hz4(heardHz(target.hz, cents)) : "\u2014"}`,
      targetHz: `Target ${hz4(target.hz)}`,
      gaugeName: "Pitch deviation",
      low: `\u2212${END_CENTS3}`,
      lowQuarter: `\u2212${END_CENTS3 / 4}`,
      middle: "0",
      highQuarter: `+${END_CENTS3 / 4}`,
      high: `+${END_CENTS3}`,
      doubt: now3.checkPeg ? "?" : ""
    },
    strings: instrument.strings.map((each, i) => ({
      number: String(stringNumber(instrument, i)),
      name: `String ${stringNumber(instrument, i)}, ${each.name}`,
      chosen: i === string,
      done: progress.done[i] ?? !1,
      suspected: i === p?.suspected
    })),
    tone,
    marks: {
      idle: tone === "idle",
      flat: tone === "flat",
      sharp: tone === "sharp",
      inTune: tone === "inTune",
      checkPeg: tone === "checkPeg",
      live: now3.live,
      read: p !== null,
      readFlat: p?.look === "flat",
      readSharp: p?.look === "sharp",
      readInTune: p?.look === "inTune",
      pegAsked: now3.checkPeg || once,
      below,
      above,
      anotherNote: heardNote !== "" && heardNote !== note,
      left: side2 === "left",
      right: side2 === "right",
      problem: s.problem !== null,
      checking: progress.phase === "checking",
      finished
    },
    gauge: { needle: p?.needle ?? 0, band: needle(3) },
    controls: {
      menu: { shown: !checking, names: s.headNames, chosen: s.head.name },
      // A check listens by itself, so its only button is Try again, when that can help.
      start: { words: checking ? "Try again" : "Start tuning", shown: checking ? canTryAgain(s.problem) : s.listening !== "yes", enabled: s.listening !== "starting" },
      again: { words: "Start over", shown: !checking && s.canStartOver }
    }
  };
}

// src/tuner/views/platform-view.ts
var SVG3 = "http://www.w3.org/2000/svg", set = (e, attributes) => {
  for (let [k, v] of Object.entries(attributes)) e.getAttribute(k) !== String(v) && e.setAttribute(k, String(v));
  return e;
}, html = (tag, attributes = {}, ...inside) => {
  let e = set(document.createElement(tag), attributes);
  return e.append(...inside), e;
}, svg2 = (tag, attributes = {}, ...inside) => {
  let e = set(document.createElementNS(SVG3, tag), attributes);
  return e.append(...inside), e;
}, px2 = (n5) => `${Math.round(n5 * 100) / 100}px`, n2 = (v) => Math.round(v * 100) / 100, put2 = (e, r) => {
  for (let [k, v] of [["left", r.x], ["top", r.y], ["width", r.width], ["height", r.height]]) e.style[k] = px2(v);
}, figures = (i) => ({ fontVariantNumeric: i.tabular ? "tabular-nums" : "", letterSpacing: i.spacing ? `${i.spacing}em` : "" }), zoomOf = (e, r) => r.width / parseFloat(getComputedStyle(e).width) || 1, NOWHERE2 = { x: 0, y: 0, width: 0, height: 0 }, PLAIN3 = { ink: "ink", size: 14, weight: 400, alpha: 1, caps: !1, tabular: !1, spacing: 0 }, SHORT = 42, LEAST2 = 0.4, SPARE = 30, SEAL = "position:absolute;z-index:-1;contain:strict;overflow:hidden;pointer-events:none";
function sealed() {
  let box2 = html("div", { class: "in" }), seal = html("div", { class: "art", "aria-hidden": "true" }, box2);
  return seal.inert = !0, seal.style.cssText = SEAL, box2.style.position = "absolute", { seal, box: box2 };
}
var PlatformView = class {
  look;
  controls;
  root;
  parts;
  page;
  /** The facts for a screen reader; and those the page shows itself, below the stage. */
  told;
  gauge = html("div", { class: "told", role: "group" });
  facts = html("div", { class: "facts", "aria-hidden": "true" });
  /** The string's words, and the facts a look puts with them. */
  beString = html("div", { class: "string" });
  shownFacts = /* @__PURE__ */ new Map();
  /** The pegs and the picture's words, in the picture's units; and the words of a gauge with its own box, in px. */
  over = svg2("svg", { class: "over", role: "none" });
  /** The pegs first, so the keyboard's marks are under the words. */
  onPegs = svg2("g");
  words = svg2("g");
  beside = svg2("svg", { class: "beside", "aria-hidden": "true" });
  picture;
  laid = "";
  drawn = /* @__PURE__ */ new Map();
  pegs = [];
  pegsOf = null;
  places = [];
  boxes = { picture: sealed(), gauge: sealed() };
  frame;
  framed = html("div", { class: "framed" });
  /** Nothing to see: as big as the page, to know where its edges are. */
  edges = html("div", { class: "extent", "aria-hidden": "true" });
  /** The look's art, null once it has failed; and what it was last drawn for. */
  art = null;
  artFor = "";
  panels = /* @__PURE__ */ new Map();
  arranged = null;
  /** The side the gauge was arranged for. The page is asked for sizes only when they or the side change
   * (measure), not for every note. */
  arrangedFor = null;
  /** The string whose peg the keyboard is on. */
  focused = null;
  last = null;
  constructor(place, actions, look2, layer = (p, box2) => new SealedArt(p, box2)) {
    this.look = look2;
    let c = this.controls = new Controls(actions), p = (slot) => html("p", { "data-slot": slot });
    this.page = { count: p("count"), string: p("string"), advice: set(p("advice"), { id: "advice" }), caption: set(p("caption"), { id: "caption", role: "status" }), strung: set(c.strung, { "data-slot": "strung" }) }, this.told = Object.fromEntries(FACT_SLOTS.map((slot) => [slot, html("p")])), this.gauge.append(...FACT_SLOTS.map((slot) => this.told[slot]));
    let picture2 = this.picture = html("div", { id: "picture", role: "group", "aria-label": "Tuning head" }, this.over);
    this.over.append(this.onPegs, this.words);
    let menu2 = html("div", { class: "menu" }, c.menu), stage = html("div", { class: "stage" }, this.boxes.picture.seal, this.boxes.gauge.seal, picture2, this.beside, this.gauge);
    this.beString.append(this.page.string);
    let header = html("div", { class: "header" }, this.page.count, menu2, this.beString), advice = html("div", { class: "advice" }, this.page.advice), buttons = html("div", { class: "buttons" }, c.start, c.again), footer2 = html("div", { class: "footer" }, this.page.caption, buttons, this.page.strung);
    this.parts = { header, menu: menu2, stage, footer: footer2, buttons }, this.root = html("div", { class: "tuner-screen" }, header, advice, stage, this.facts, footer2, this.edges), place.append(html("style", {}, platform_default));
    for (let [name2, value] of look2.frameStyle ?? []) place.style.setProperty(name2, value);
    look2.frame && place.append(this.framed), this.frame = look2.frame ? layer(this.framed, "position:absolute;inset:0;") : null, place.append(this.root);
    try {
      this.art = look2.art({ picture: this.boxes.picture.box, gauge: this.boxes.gauge.box });
    } catch (error) {
      this.lost(error);
    }
    look2.ownRing && this.art && this.root.setAttribute("class", "tuner-screen own-ring"), or(() => this.arrangement({ page: this.root, header, advice, stage, footer: footer2 }), void 0);
    for (let name2 of PANELS2) or(() => this.panel(name2, { menu: menu2, string: this.beString, advice, footer: footer2 }[name2]), void 0);
    stage.addEventListener("click", (e) => this.tapped(e, actions)), this.over.addEventListener("keydown", (e) => {
      let i = this.pegAt(e.target);
      i !== null && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), actions.chooseString(i));
    });
    let focus = (i) => {
      this.focused !== i && (this.focused = i, this.redraw());
    };
    picture2.addEventListener("focusin", (e) => focus(e.target.matches(":focus-visible") ? this.pegAt(e.target) : null)), picture2.addEventListener("focusout", () => focus(null));
    let sizes = new ResizeObserver(() => {
      this.last && this.root.isConnected && (this.measure(), this.redraw());
    });
    for (let e of [this.root, this.edges, header, advice, stage, this.facts, footer2, buttons, c.menu, c.start, c.again, ...PAGE_SLOTS.map((slot) => this.page[slot])]) sizes.observe(e);
  }
  show(s) {
    let screen = present(s);
    this.last = { s, screen };
    for (let [name2, value] of toneStyle(this.look.drawing, screen.tone)) this.root.style.setProperty(name2, value);
    this.controlled(screen), (s.head !== this.pegsOf || s.instrument.strings.length !== this.pegs.length) && this.makePegs(s), set(this.picture, { class: [...TONES, "live", "read"].filter((m) => screen.marks[m]).join(" ") }), this.pegs.forEach((peg4, i) => set(peg4, { class: ["peg", ...STRING_MARKS.filter((m) => screen.strings[i][m])].join(" "), "aria-label": screen.strings[i].name, "aria-pressed": String(screen.strings[i].chosen) })), this.pageWords(s, screen);
    let { words: w, controls: { menu: menu2, start: start2, again } } = screen, laid = JSON.stringify([w.count, w.string, w.advice, w.caption, w.strung, w.note, menu2.shown, menu2.chosen, start2.shown && start2.words, again.shown]);
    (this.arrangedFor !== this.side(screen) || laid !== this.laid) && (this.laid = laid, this.measure()), this.redraw();
  }
  controlled({ controls: { menu: menu2, start: start2, again } }) {
    let c = this.controls;
    [...c.menu.children].map((o) => o.textContent).join(`
`) !== menu2.names.join(`
`) && c.menu.replaceChildren(...menu2.names.map((n5) => new Option(n5))), c.menu.value !== menu2.chosen && (c.menu.value = menu2.chosen), c.menu.hidden = this.parts.menu.hidden = !menu2.shown, say(c.start, start2.words), c.start.hidden = !start2.shown, c.start.disabled = !start2.enabled, say(c.again, again.words), c.again.hidden = !again.shown, this.parts.buttons.hidden = !start2.shown && !again.shown;
  }
  makePegs(s) {
    this.pegsOf = s.head, this.focused = null, this.places = layout(s.instrument.strings.length, s.head);
    for (let key2 of [...this.drawn.keys()]) key2.startsWith("peg") && this.drawn.delete(key2);
    for (let peg4 of this.pegs) peg4.remove();
    this.pegs = this.places.map((p, i) => svg2(
      "g",
      { class: "peg", role: "button", tabindex: 0, "data-string": i },
      svg2("circle", { class: "tap", cx: p.pegX, cy: p.pegY, r: 21 }),
      svg2("circle", { class: "focus", cx: p.pegX, cy: p.pegY, r: 20 })
    )), this.onPegs.append(...this.pegs);
  }
  pegAt(target) {
    let i = target?.closest(".peg")?.getAttribute("data-string");
    return i == null ? null : Number(i);
  }
  /** The nearest string or peg to the finger, whatever is drawn there (B9). A press with no place of its
   * own (a screen reader's) is the peg's it was made on. */
  tapped(e, actions) {
    let { stage } = this.parts, a = this.arranged, r = stage.getBoundingClientRect(), zoom = zoomOf(stage, r), { crop } = this.look.drawing.picture, i = e.detail > 0 && a ? nearest(this.places, ((e.clientX - r.x) / zoom - a.picture.x) / a.u + crop.x, ((e.clientY - r.y) / zoom - a.picture.y) / a.u + crop.y) : this.pegAt(e.target);
    i !== null && actions.chooseString(i);
  }
  /** Words on the page itself, for everyone; where the look writes a number its own way, that is only seen. */
  pageWords(s, screen) {
    let names = namesFor(s, screen), { drawing: d } = this.look;
    for (let slot of PAGE_SLOTS) {
      let e = this.page[slot], words = screen.words[slot], seen = or(() => styled(words, d.page[slot].style), words);
      seen === words ? say(e, words) : (e.getAttribute("data-said") !== words || e.children.length !== 2) && e.replaceChildren(html("span", { "aria-hidden": "true" }, seen), html("span", { class: "told" }, words)), seen === words ? e.removeAttribute("data-said") : set(e, { "data-said": words }), this.write(e, d.page[slot], names, screen.marks);
    }
    screen.marks.problem && screen.words.caption.length > SHORT || screen.words.strung ? this.root.setAttribute("data-long", "") : this.root.removeAttribute("data-long"), screen.marks.finished && (this.page.caption.style.color = "var(--good)"), this.gauge.setAttribute("aria-label", screen.words.gaugeName);
    for (let slot of FACT_SLOTS) say(this.told[slot], screen.words[slot]);
  }
  /** How words on the page are written now. */
  write(e, w, names, marks) {
    let [ink2, paint] = or(() => {
      let i = written3(w, names, marks, this.look.sums);
      return [i, colour2(this.look.drawing, i.ink)];
    }, [PLAIN3, "var(--ink)"]), long = or(() => w.long && (e.textContent ?? "").length > finite3(w.long.over) ? finite3(w.long.size) : ink2.size, ink2.size), to = { color: paint, fontSize: px2(long), fontWeight: String(ink2.weight), opacity: String(ink2.alpha), textTransform: ink2.caps ? "uppercase" : "", ...figures(ink2) };
    for (let [k, v] of Object.entries(to)) e.style[k] !== v && (e.style[k] = v);
  }
  /** Where all stands, by the sizes of the screen's parts: the picture, the gauge, the panels and the frame. */
  measure() {
    let side2 = this.side(this.last.screen), { drawing: d } = this.look, { stage } = this.parts, { crop, spill = [0, 0, 0] } = d.picture, a = this.arranged = arrange({ width: stage.offsetWidth, height: stage.offsetHeight }, crop, d.gauge.space, d.gauge.side, side2);
    if (!a) return;
    a.u < LEAST2 && this.last.screen.marks.problem && this.root.getAttribute("data-long") !== null ? this.root.setAttribute("data-bare", "") : this.root.removeAttribute("data-bare"), this.arrangedFor = side2, put2(this.over, a.picture), set(this.over, { viewBox: `${crop.x} ${crop.y} ${crop.width} ${crop.height}` });
    let [up, sides, down] = spill, { u, picture: r } = a, whole2 = { x: r.x - sides * u, y: r.y - up * u, width: r.width + 2 * sides * u, height: r.height + (up + down) * u }, { gauge: gauge2 } = a, p = this.edges.getBoundingClientRect(), o = stage.getBoundingClientRect(), zoom = zoomOf(stage, o), [first, end] = p.width > 0 ? [(Math.ceil(p.x) - o.x) / zoom, (Math.floor(p.x + p.width) - o.x) / zoom] : [-1 / 0, 1 / 0], foot = p.height > 0 ? (Math.floor(Math.max(p.y + p.height, this.root.getBoundingClientRect().y + this.root.offsetHeight * zoom)) - o.y) / zoom : 1 / 0, seal = ({ seal: seal2, box: box2 }, r2, spare) => {
      let whole3 = (v, at, to) => (to(at + v * zoom) - at) / zoom, x = Math.max(first, whole3(r2.x - spare, o.x, Math.floor)), y = whole3(r2.y - spare, o.y, Math.floor), size2 = (v) => Math.max(0, Math.floor(v * 100) / 100);
      put2(seal2, { x, y, width: size2(Math.min(end, whole3(r2.x + r2.width + spare, o.x, Math.ceil)) - Math.ceil(x * 100) / 100), height: size2(Math.min(foot, whole3(r2.y + r2.height + spare, o.y, Math.ceil)) - Math.ceil(y * 100) / 100) }), put2(box2, { ...r2, x: r2.x - x, y: r2.y - y });
    };
    seal(this.boxes.picture, whole2, 0), seal(this.boxes.gauge, gauge2 ?? whole2, gauge2 ? SPARE : 0), this.beside.style.display = gauge2 ? "" : "none", gauge2 && (put2(this.beside, gauge2), set(this.beside, { viewBox: `0 0 ${gauge2.width} ${gauge2.height}` })), this.drawPanels(), this.surround();
  }
  /** The words in the drawing and the art, as arranged. */
  redraw() {
    let { last, arranged: a } = this;
    !last || !a || (this.drawnWords(last.s, last.screen, a), this.drawArt(last.s, last.screen, a));
  }
  drawnWords(s, screen, a) {
    let { drawing: d } = this.look, all = namesFor(s, screen), side2 = this.side(screen);
    this.pegs.forEach((peg4, i) => {
      let names2 = stringNames(s, all, i), { number, chosen, done, suspected } = screen.strings[i], marks = { ...screen.marks, chosen, done, suspected, focused: this.focused === i }, p = this.places[i];
      d.picture.number.forEach((place, n5) => {
        let key2 = `peg ${i} ${n5}`;
        or(() => this.word(key2, peg4, place, number, names2, marks), !1) || this.word(key2, peg4, { x: p.pegX, y: p.pegY + 5, room: 30, ink: "ink", size: 14 }, n5 ? "" : number, names2, marks);
      });
    });
    let names = sideNames({ ...all, ...a.gauge ? { W: a.gauge.width, H: a.gauge.height, u: a.u } : {} }, side2), box2 = a.gauge ? this.beside : this.words;
    for (let slot of [...FACT_SLOTS, ...GAUGE_SLOTS]) {
      let place = d.gauge.words[slot], fact = FACT_SLOTS.includes(slot);
      if (!place) {
        fact && this.onPage(slot, PLAIN3, all, screen);
        continue;
      }
      let here = !("at" in place) && or(() => this.word(slot, box2, place, screen.words[slot], names, screen.marks), !1);
      here || (this.drawn.get(slot)?.e.remove(), this.drawn.delete(slot)), fact && (here ? (this.shownFacts.get(slot)?.remove(), this.shownFacts.delete(slot)) : this.onPage(slot, place, all, screen));
    }
  }
  onPage(slot, w, names, screen) {
    let e = this.shownFacts.get(slot);
    e || (e = html("p", { "data-slot": slot, "aria-hidden": "true" }), this.shownFacts.set(slot, e), ("at" in w && w.at === "string" ? this.beString : this.facts).append(e)), say(e, styled(screen.words[slot], w.style)), this.write(e, w, names, screen.marks);
  }
  /** Writes a word at its place in the drawing. Throws where that can't be read, before anything is written. */
  word(key2, into, place, words, names, marks) {
    let { drawing: d, sums } = this.look, at = wordAt(place, names, marks, sums), fill = colour2(d, at.ink), seen = styled(words, place.style), lit = [place.glow ?? []].flat().find((g) => !g.when || holds2(g.when, names, marks, sums)), glow = lit ? [`calc(var(--${lit.steady ? "glow" : "shine"}) * ${finite3(lit.size)})`, colour2(d, lit.colour)] : null, { rise, fade, wait = 0 } = place.timing ?? d.timing, live = marks.live || marks.checkPeg, atOnce = marks.chosen && marks.done && marks.inTune, ease = live ? `${finite3(rise)}s` : `${finite3(fade)}s ease-out ${finite3(wait)}s`, found = this.drawn.get(key2);
    found || (found = { e: svg2("text", { "aria-hidden": "true", "data-slot": key2.startsWith("peg") ? "number" : key2 }), fitted: "" }, this.drawn.set(key2, found), into.append(found.e));
    let { e } = found, octave = at.octave && /^(.*?)(-?\d+)$/.exec(seen);
    octave ? e.textContent !== seen && e.replaceChildren(octave[1], svg2("tspan", { dy: at.octave.drop, "font-size": at.octave.size }, octave[2])) : say(e, seen), set(e, { x: at.x, y: at.y, "text-anchor": at.align, "font-size": at.size, "font-weight": at.weight });
    let to = { fill, opacity: String(at.alpha), textTransform: at.caps ? "uppercase" : "", display: at.shown ? "" : "none", ...figures(at), transition: atOnce ? "none" : `fill ${ease},opacity ${ease}` };
    for (let [k, v] of Object.entries(to)) e.style[k] !== v && (e.style[k] = v);
    glow ? (set(e, { class: "lit" }), e.style.setProperty("--beam", glow[0]), e.style.setProperty("--beamInk", glow[1])) : (e.removeAttribute("class"), e.style.removeProperty("--beam"), e.style.removeProperty("--beamInk"));
    let fit = JSON.stringify([seen, at.size, at.weight, at.caps, at.tabular, at.spacing, at.shown, at.room]);
    return found.fitted !== fit && at.shown && (found.fitted = fit, e.removeAttribute("textLength"), e.removeAttribute("lengthAdjust"), e.getComputedTextLength() > at.room && set(e, { textLength: at.room, lengthAdjust: "spacingAndGlyphs" })), !0;
  }
  /** The box behind one of the controls, over the art's plain backing. */
  panel(name2, on) {
    let { drawing: d } = this.look, p = d.panels?.[name2];
    if (!p) return;
    let gradient = d.gradients && Object.hasOwn(d.gradients, p.fill) ? d.gradients[p.fill] : null, id = `panel-${name2}`, fill = svg2("path", { class: "fill" }), edge2 = svg2("path", { class: "edge" }), e = svg2("svg", { class: "panel", "aria-hidden": "true" });
    gradient && e.append(svg2("defs", {}, svg2(
      "linearGradient",
      { id, x1: finite3(gradient.from[0]), y1: finite3(gradient.from[1]), x2: finite3(gradient.to[0]), y2: finite3(gradient.to[1]) },
      ...gradient.stops.map((s) => {
        let stop = svg2("stop", { offset: finite3(s.at) });
        return stop.style.setProperty("stop-color", colour2(d, s.colour)), stop.style.setProperty("stop-opacity", String(finite3(s.alpha ?? 1))), stop;
      })
    ))), fill.style.fill = gradient ? `url(#${id})` : colour2(d, p.fill), edge2.style.stroke = p.edge ? colour2(d, p.edge.colour) : "none", edge2.style.strokeWidth = String(finite3(p.edge?.width ?? 0)), p.glow && (e.setAttribute("class", "panel lit"), e.style.setProperty("--beam", `calc(var(--glow) * ${finite3(p.glow.size)})`), e.style.setProperty("--beamInk", colour2(d, p.glow.colour))), e.append(fill, edge2), on.prepend(e), this.panels.set(name2, { on, lines: [fill, edge2] });
  }
  drawPanels() {
    for (let [name2, { on, lines }] of this.panels) {
      let size2 = { width: on.offsetWidth, height: on.offsetHeight };
      size2.width > 0 && size2.height > 0 && or(() => {
        let { outline, edge: edge2 } = panelLines(size2, this.look.drawing.panels[name2]);
        set(lines[0], { d: outline }), set(lines[1], { d: edge2 });
      }, void 0);
    }
  }
  side(screen) {
    return this.look.drawing.gauge.side === "chosen" && screen.marks.left ? -1 : 1;
  }
  /** The holes in the art's seals, and the frame, which is drawn round the screen's parts. */
  surround() {
    let { page, parts, controls: c, frame } = this, on = (e) => {
      if (e.hidden) return NOWHERE2;
      let { x, y, width: width2, height: height2 } = e.getBoundingClientRect();
      return { x, y, width: width2, height: height2 };
    }, kept2 = [page.count, this.beString, page.advice, page.caption, page.strung, c.menu, c.start, c.again, this.facts].map(on).concat(this.look.cover?.() ?? []).filter((r) => r.width > 0 && r.height > 0);
    for (let { seal } of Object.values(this.boxes)) {
      let o = seal.getBoundingClientRect(), size2 = { width: parseFloat(seal.style.width) || 0, height: parseFloat(seal.style.height) || 0 }, zoom = o.width / size2.width || 1, holes = apart2(kept2.map((r) => {
        let x = Math.floor(r.x), y = Math.floor(r.y), right = Math.ceil(r.x + r.width), bottom = Math.ceil(r.y + r.height);
        return { x: (x - o.x) / zoom, y: (y - o.y) / zoom, width: (right - x) / zoom, height: (bottom - y) / zoom };
      }));
      seal.style.clipPath = `path(evenodd,"M0 0H${n2(size2.width)}V${n2(size2.height)}H0Z${holes.map((r) => `M${n2(r.x)} ${n2(r.y)}h${n2(r.width)}v${n2(r.height)}h${n2(-r.width)}Z`).join("")}")`;
    }
    if (!frame) return;
    let pane = this.edges.getBoundingClientRect();
    this.framed.style.height = px2(Math.max(pane.height, this.look.pageHeight?.() ?? 0));
    let { width, height } = pane.height > 0 ? pane : frame.box(), shape2 = height >= width ? "upright" : height < 600 ? "sideways" : "wide", at = (e) => {
      let r = on(e);
      return r.width > 0 && r.height > 0 ? frame.local(r) : NOWHERE2;
    }, around2 = { shape: shape2, header: at(parts.header), count: at(page.count), menu: at(c.menu), string: at(this.beString), advice: page.advice.textContent ? at(page.advice) : NOWHERE2, stage: at(parts.stage), footer: at(parts.footer), caption: at(page.caption), buttons: at(parts.buttons) };
    frame.draw(this.look.frame, around2, kept2.map((r) => frame.local(r)));
  }
  /** How the look has the page stand: a few ways to choose from, in platform.css. A way it doesn't know is the plain one. */
  arrangement(parts) {
    let d = this.look.drawing, a = d.arrange ?? {}, c = this.controls;
    for (let [name2, value, ways] of [["header", a.header, ["under", "sides", "bar"]], ["footer", a.footer, ["row"]], ["advice", a.advice, ["end"]]])
      value !== void 0 && ways.includes(value) && this.root.setAttribute(`data-${name2}`, value);
    a.menu !== void 0 && (this.parts.menu.style.width = a.menu === "fill" ? "100%" : px2(finite3(a.menu))), a.footerMost !== void 0 && (this.parts.footer.style.maxWidth = px2(finite3(a.footerMost))), a.widest !== void 0 && this.root.style.setProperty("--widest", px2(finite3(a.widest))), a.stageLeast !== void 0 && this.parts.stage.style.setProperty("--least", px2(finite3(a.stageLeast)));
    for (let name2 of MARGINS2) {
      let m = d.margins?.[name2];
      m && (parts[name2].style[name2 === "page" || name2 === "stage" ? "margin" : "padding"] = m.map((v) => px2(finite3(v))).join(" "));
    }
    for (let [name2, e] of [["menu", c.menu], ["start", c.start], ["again", c.again]]) {
      let b = d.buttons?.[name2];
      b && (e.style.color = colour2(d, b.ink), b.fill !== void 0 && (e.style.background = colour2(d, b.fill), e.style.borderColor = colour2(d, b.edge ?? b.fill)), typeof b.size == "object" ? e.style.fontSize = `clamp(${px2(finite3(b.size.least))}, calc(${finite3(b.size.percent)}vw + ${px2(finite3(b.size.plus ?? 0))}), ${px2(finite3(b.size.most))})` : b.size !== void 0 && (e.style.fontSize = px2(finite3(b.size))), b.weight !== void 0 && (e.style.fontWeight = String(finite3(b.weight))));
    }
  }
  /** Draws the art for another head or size; otherwise only tells it the state. */
  drawArt(s, screen, { gauge: gauge2, u }) {
    if (!this.art) return;
    let at = { head: s.head, hz: s.instrument.strings.map((x) => x.hz), box: gauge2 ? { W: gauge2.width, H: gauge2.height, u } : null }, key2 = JSON.stringify(at);
    try {
      key2 !== this.artFor && (this.artFor = key2, this.art.draw(at)), this.art.state(screen, this.focused);
    } catch (error) {
      this.lost(error);
    }
  }
  /** The art failed: none of it shows from now on, and the screen goes on without it (Q6). */
  lost(error) {
    this.art = null, this.root.setAttribute("class", "tuner-screen");
    for (let { seal } of Object.values(this.boxes)) seal.hidden = !0;
    this.look.report?.(error);
  }
};

// src/tuner/looks.ts
var viewNamed = (name2) => Object.hasOwn(VIEWS2, name2) ? name2 : "text";
function asked() {
  let query = typeof location > "u" ? null : new URLSearchParams(location.search), test = globalThis.tunerDrawn;
  return query?.has("debug") && query.has("drawn") ? query.get("drawn") : typeof test == "string" ? test : null;
}
function isDrawn(id) {
  if (!Object.hasOwn(TUNER_DRAWN, id)) return !1;
  let these = asked();
  return these === null ? TUNER_DRAWN[id] : these === "all" || these.split(",").includes(id);
}
var CHECKED3 = /* @__PURE__ */ new Map();
function drawnLook(id, page = {}) {
  let data = Object.hasOwn(TUNER_DRAWINGS, id) ? TUNER_DRAWINGS[id] : null;
  if (data === null) return null;
  let good = CHECKED3.get(data) ?? checkedDrawing(data);
  return CHECKED3.set(data, good), "problems" in good ? good : tunerLook(good, page);
}
function viewOf({ id, view }, page = {}) {
  let usual = VIEWS2[viewNamed(view)];
  return isDrawn(id) ? (place, actions) => {
    let look2 = drawnLook(id, page);
    if (!look2) return usual(place, actions);
    if ("problems" in look2) throw new Error(`${id}'s tuner drawing is refused:
${look2.problems.join(`
`)}`);
    return new PlatformView(place, actions, look2);
  } : usual;
}

// src/tuner/page-cover.ts
var pageCover2 = () => [...document.querySelectorAll("#gear, body > .quiet, .session header")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map(({ x, y, width, height }) => ({ x, y, width, height })), pageHeight = () => document.body.getBoundingClientRect().bottom - document.documentElement.getBoundingClientRect().top, onPage = { cover: pageCover2, pageHeight };

// src/session/due.ts
function due2(s) {
  if (s.checkAfter === "never") return !1;
  if (s.checkAfter === "every" || !s.head) return !0;
  let instrument = s.head.instrument.toLowerCase(), wait = s.checkAfter * 36e5, first = s.head.tunings?.[0], sameTuning = (c) => !s.tuning || (c.tuning ?? first) === s.tuning, quiets = (c) => c !== null && c.instrument.toLowerCase() === instrument && sameTuning(c) && c.at <= s.now && s.now - c.at < wait;
  return !quiets(s.checked) && !quiets(s.skipped);
}

// src/session/conditions.ts
var CONDITIONS = {
  linkHeld: (s) => s.links.length > 0,
  manyLinks: (s) => s.links.length > 1,
  noHead: (s) => s.head === null,
  // Broken and other-instrument are questions about one link; several are listed together.
  linkBroken: (s) => s.links.length === 1 && ("problems" in s.links[0] || "lookProblems" in s.links[0]),
  lookHeld: (s) => s.links.length === 1 && "look" in s.links[0],
  // Instruments are compared without case, as everywhere in the session.
  otherInstrument: (s) => {
    let [link, more] = s.links;
    return !more && !!link && "song" in link && s.head !== null && link.song.instrument.toLowerCase() !== s.head.instrument.toLowerCase();
  },
  checkDue: (s) => due2(s),
  laterStep: (s) => s.step > 0
};

// src/session/flow.ts
var ROUTES = {
  open: [{ if: "linkHeld", go: "linkArrived" }, { if: "noHead", go: "choose" }, { go: "home" }],
  toSong: [{ if: "checkDue", go: "checkFirst" }, { go: "song" }],
  linkArrived: [{ if: "noHead", go: "choose" }, { if: "manyLinks", go: "many" }, { if: "linkBroken", go: "linkProblem" }, { if: "otherInstrument", go: "warn" }, { go: "offer" }]
}, ANYWHERE = {
  link: { go: "linkArrived", do: ["holdLink"] }
}, FLOW = {
  choose: {
    chose: { go: "open", do: ["saveHead"] },
    step: { go: "choose", do: ["takeStep"] },
    back: [{ if: "laterStep", go: "choose", do: ["stepBack"] }, { if: "noHead", go: "choose" }, { go: "home" }]
  },
  home: {
    play: { go: "toSong", do: ["pickSong"] },
    tune: { go: "tuneOnly" },
    change: { go: "choose" },
    listen: { go: "home", do: ["startPreview"] },
    stopListening: { go: "home", do: ["stopPreview"] },
    about: { go: "home", do: ["tellAbout"] },
    back: { go: "choose", do: ["lastStep"] }
  },
  linkProblem: { ok: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  warn: { anyway: { go: "offer" }, notNow: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  offer: { accept: [{ if: "lookHeld", go: "home", do: ["useLinkedLook"] }, { go: "toSong", do: ["saveLinkedSong"] }], decline: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  many: { add: { go: "home", do: ["saveLinkedSongs"] }, cancel: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  checkFirst: { passed: { go: "song", do: ["recordCheck"] }, skip: { go: "song", do: ["recordSkip"] }, back: { go: "home" } },
  tuneOnly: { passed: { go: "home", do: ["recordCheck"] }, done: { go: "home" }, back: { go: "home" } },
  song: { left: { go: "home" }, back: { go: "home" } }
}, start = (walker) => follow2(ROUTES.open, walker);
function next(screen, event, walker) {
  let own2 = (table) => Object.hasOwn(table, event) ? table[event] : void 0, rules = own2(FLOW[screen]) ?? own2(ANYWHERE);
  return rules ? follow2(rules, walker) : null;
}
function follow2(rules, walker, depth2 = 0) {
  if (depth2 > 8) throw new Error("The flow goes round in a circle.");
  let rule = [rules].flat().find((r) => !r.if || walker.holds(r.if));
  if (!rule) throw new Error("No rule applies.");
  for (let effect of rule.do ?? []) walker.apply(effect);
  return Object.hasOwn(ROUTES, rule.go) ? follow2(ROUTES[rule.go], walker, depth2 + 1) : rule.go;
}

// src/session/songs-for.ts
function songsFor(all, head, lastSong) {
  if (!head) return { songs: [], carryOn: null };
  let instrument = head.instrument.toLowerCase(), songs = all.filter((s) => s.instrument.toLowerCase() === instrument);
  return { songs, carryOn: songs.find((s) => s.song === lastSong || s.id === lastSong) ?? songs[0] ?? null };
}

// src/session/controller.ts
var CHECKS = ["checkFirst", "tuneOnly"], Controller3 = class {
  parts;
  publish;
  screen;
  links = [];
  /** The song to play next. */
  picked = null;
  notSaved = !1;
  tuner = null;
  loading = null;
  /** Only news from a check that started on this screen counts. */
  checking = !1;
  hidden = !1;
  tunerFailed = !1;
  /** Counts entries to a check, so a tuner that loads late sets up only the latest. */
  entry = 0;
  /** A song opened while the page was hidden starts when it's shown. */
  startWhenShown = !1;
  /** The song being heard before it's chosen, and a count of the times one started or stopped, so
   * only the latest can say it ended. */
  previewing = null;
  heard = 0;
  /** What the panel open over Home is about. */
  about = null;
  /** The choice's steps (Q4): started again each time the choose screen is left. */
  walk = { at: 0, picked: [] };
  constructor(parts, publish) {
    this.parts = parts, this.publish = publish;
    let kept2 = parts.memory.head(), renamed = parts.heads.find((h) => kept2 !== null && h.formerly?.includes(kept2));
    renamed && !parts.heads.some((h) => h.name === kept2) && parts.memory.setHead(renamed.name), this.screen = start(this.walker(null)), this.enter(this.screen), this.share();
  }
  send(event) {
    let stopped = event.name !== "listen" && this.quiet(), to = next(this.screen, event.name, this.walker(event));
    if (to === null) {
      stopped && this.share();
      return;
    }
    let from = this.screen;
    this.screen = to, to !== from && (this.leave(from), this.enter(to)), this.share();
  }
  setCheckAfter(checkAfter) {
    this.quiet(), this.parts.memory.setCheckAfter(checkAfter), this.share();
  }
  /** The minutes a day the streak asks for: past days are counted again with it. */
  setStreakGoal(minutes) {
    this.quiet(), this.parts.memory.setStreakGoal(minutes), this.share();
  }
  /** "Offer Low G strings" (docs/low-g-plan.md). Turned off, a ukulele is High G: a Low G kept goes,
   * which makes a check due, and a check on screen checks again in High G. */
  setOfferLowG(on) {
    this.quiet();
    let was = this.tuning();
    if (this.parts.memory.setOfferLowG(on), !on) {
      let kept2 = this.parts.memory.tuning(), first = this.parts.heads.find((h) => kept2 !== null && h.tunings?.includes(kept2))?.tunings?.[0];
      first !== void 0 && first !== kept2 && this.parts.memory.setTuning(first);
    }
    let now3 = this.tuning();
    now3 !== was && now3 !== null && this.checking && CHECKS.includes(this.screen) && this.tuner?.chooseTuning(now3), this.share();
  }
  removeSong(id) {
    this.quiet(), this.notSaved = !this.parts.songs.remove(id), this.share();
  }
  retryTuner() {
    this.tunerFailed && CHECKS.includes(this.screen) && (this.tunerFailed = !1, this.enter(this.screen), this.share());
  }
  /** Only the part on screen listens. */
  pageHidden() {
    this.hidden = !0, this.onScreen()?.pageHidden(), this.quiet() && this.share();
  }
  pageShown() {
    this.hidden = !1, CHECKS.includes(this.screen) ? this.tuner?.start() : this.screen === "song" && this.startWhenShown ? (this.startWhenShown = !1, this.parts.game.start()) : this.onScreen()?.pageShown(), this.screen === "home" && (this.parts.practised.reread(), this.share());
  }
  heardFromGame(news) {
    this.screen === "song" && news.screen === "songs" && this.send({ name: "left", data: {} });
  }
  heardFromTuner(news) {
    this.checking && CHECKS.includes(this.screen) && news.progress.phase === "finished" && (this.checking = !1, this.send({ name: "passed", data: {} }));
  }
  walker(event) {
    return { holds: (c) => CONDITIONS[c](this.state()), apply: (e) => this.apply(e, event) };
  }
  apply(effect, event) {
    let data = event?.data ?? {}, { memory: memory2 } = this.parts, head = this.head();
    switch (effect) {
      case "saveHead":
        data.head && (memory2.setHead(data.head), data.tuning && memory2.offerLowG() && this.head()?.tunings?.includes(data.tuning) && memory2.setTuning(data.tuning), this.head() && this.tuner?.chooseHead(data.head, this.tuning()));
        break;
      case "holdLink":
        this.links = this.parts.read(data.text ?? "");
        break;
      case "dropLink":
        this.links = [];
        break;
      case "pickSong":
        this.picked = data.song ?? null;
        break;
      case "saveLinkedSong":
        if (this.links[0] && "song" in this.links[0]) {
          let { id, saved } = this.parts.songs.add(this.links[0].song);
          this.picked = id, this.notSaved = !saved;
        }
        this.links = [];
        break;
      case "saveLinkedSongs": {
        let looks = this.looksHeld(), songs = this.parts.songs.addMany(this.readable());
        this.notSaved = !songs || looks.length > 0 && !this.parts.looks.addMany(looks), this.links = [];
        break;
      }
      case "useLinkedLook":
        this.looksHeld()[0] && (this.notSaved = !this.parts.looks.use(this.looksHeld()[0])), this.links = [];
        break;
      case "recordCheck":
        head && memory2.setChecked(this.record(head));
        break;
      case "recordSkip":
        head && memory2.setSkipped(this.record(head));
        break;
      case "startPreview":
        data.song && this.hear(data.song);
        break;
      case "stopPreview":
        this.quiet();
        break;
      case "tellAbout":
        this.about = data.what ?? null;
        break;
      // Only a step the choice has now: a Forward to a G string step after Low G strings were turned off stays put.
      case "takeStep":
        isWalk(data.walk) && data.walk.at <= this.lastStepFor(data.walk.picked[0]) && (this.walk = { at: data.walk.at, picked: [...data.walk.picked] });
        break;
      case "stepBack":
        this.walk = { at: Math.max(0, this.walk.at - 1), picked: this.walk.picked };
        break;
      case "lastStep":
        if (head) {
          let tuning = this.lastStepFor(head.instrument) === 2 ? this.tuning() : null;
          this.walk = tuning === null ? { at: 1, picked: [head.instrument, head.name] } : { at: 2, picked: [head.instrument, head.name, tuning] };
        }
        break;
      default: {
        let unhandled = effect;
        throw new Error(`No effect ${String(unhandled)}`);
      }
    }
  }
  enter(screen) {
    if (screen === "song" && this.picked && (this.parts.memory.setLastSong(this.parts.songs.list().find((s) => s.id === this.picked)?.song ?? this.picked), this.parts.game.openSong(this.picked), this.hidden ? this.startWhenShown = !0 : this.parts.game.start()), CHECKS.includes(screen)) {
      this.checking = !1;
      let mine = ++this.entry;
      this.loading ??= this.parts.tuner(), this.loading.then((tuner) => {
        if (this.tuner = tuner, this.screen !== screen || mine !== this.entry) return;
        let head = this.head();
        head && tuner.chooseHead(head.name, this.tuning()), tuner.startCheck(), this.checking = !0, this.hidden || tuner.start();
      }, () => {
        this.loading = null, this.screen === screen && mine === this.entry && (this.tunerFailed = !0, this.share());
      });
    }
  }
  leave(screen) {
    this.about = null, screen === "choose" && (this.walk = { at: 0, picked: [] }), screen === "song" && (this.startWhenShown = !1, this.parts.game.leave(), this.parts.game.release()), CHECKS.includes(screen) && (this.checking = !1, this.tunerFailed = !1, this.entry++, this.tuner?.release());
  }
  /** Plays a song aloud, stopping any other first. */
  hear(song) {
    this.quiet();
    let mine = ++this.heard;
    this.previewing = song, this.parts.preview.play(song, () => {
      mine === this.heard && (this.heard++, this.previewing = null, this.share());
    });
  }
  /** Stops the song being heard, if there is one. True if one was stopped. */
  quiet() {
    return this.previewing === null ? !1 : (this.heard++, this.previewing = null, this.parts.preview.stop(), !0);
  }
  /** The choice's last step for an instrument (0 is the first): the G string, 2, only where Low G strings
   * are offered and the instrument has them; else its top, 1. */
  lastStepFor(instrument) {
    return this.parts.memory.offerLowG() && this.parts.heads.some((h) => h.instrument === instrument && (h.tunings?.length ?? 0) > 1) ? 2 : 1;
  }
  onScreen() {
    return this.screen === "song" ? this.parts.game : CHECKS.includes(this.screen) ? this.tuner : null;
  }
  head() {
    let name2 = this.parts.memory.head();
    return this.parts.heads.find((h) => h.name === name2) ?? null;
  }
  /** The tuning kept, if the head's instrument has it and other tunings are offered; else its first. Null
   * for one without tunings. */
  tuning() {
    let tunings = this.head()?.tunings, kept2 = this.parts.memory.tuning();
    return tunings?.length ? kept2 !== null && tunings.includes(kept2) && this.parts.memory.offerLowG() ? kept2 : tunings[0] : null;
  }
  /** A check or skip now, for this head's instrument, in its tuning where it has one. */
  record(head) {
    let tuning = this.tuning();
    return { at: this.parts.now(), instrument: head.instrument, ...tuning !== null && { tuning } };
  }
  state() {
    let { memory: memory2 } = this.parts;
    return { head: this.head(), tuning: this.tuning(), links: this.links, checked: memory2.checked(), skipped: memory2.skipped(), checkAfter: memory2.checkAfter(), now: this.parts.now(), step: this.walk.at };
  }
  /** The songs in the links held, leaving out those that can't be read. */
  readable() {
    return this.links.flatMap((l) => "song" in l ? [l.song] : []);
  }
  /** The looks in the links held. */
  looksHeld() {
    return this.links.flatMap((l) => "look" in l ? [l.look.id] : []);
  }
  /** What adding each link held would do, as the songs and looks on this device say. */
  adding(head) {
    let plan3 = this.parts.songs.plan(this.readable()), held = this.looksHeld(), looks = held.length ? this.parts.looks.plan(held) : [], n5 = 0, m = 0;
    return this.links.map((l) => {
      if ("lookProblems" in l) return { kind: "broken", what: "look", ...l.lookProblems[0] !== void 0 && { why: l.lookProblems[0] } };
      if ("look" in l) {
        let { title: title2, already: already2 } = looks[m++];
        return { kind: already2 ? "already" : "new", title: title2, other: null, ...title2 !== l.look.name ? { from: l.look.name } : {}, what: "look" };
      }
      if (!("song" in l)) return { kind: "broken" };
      let { title, already } = plan3[n5++], instrument = l.song.instrument;
      return { kind: already ? "already" : "new", title, other: head && instrument.toLowerCase() !== head.instrument.toLowerCase() ? instrument : null, ...title !== l.song.title ? { from: l.song.title } : {} };
    });
  }
  share() {
    let head = this.head(), { songs, carryOn } = songsFor(this.parts.songs.list(), head, this.parts.memory.lastSong());
    this.publish({ screen: this.screen, heads: this.parts.heads, head, tuning: this.tuning(), offerLowG: this.parts.memory.offerLowG(), songs, carryOn, link: this.links.length === 1 ? this.links[0] : null, adding: this.adding(head), checkAfter: this.parts.memory.checkAfter(), streak: this.parts.practised.streak(this.parts.memory.streakGoal() ?? this.parts.streakGoal), about: this.about, notSaved: this.notSaved, tunerFailed: this.tunerFailed, previewing: this.previewing, walk: this.walk });
  }
};
function isWalk(w) {
  let x = w;
  return typeof x == "object" && x !== null && Number.isInteger(x.at) && x.at >= 0 && x.at <= 2 && Array.isArray(x.picked) && x.picked.length >= x.at && x.picked.length <= 3 && x.picked.every((p) => typeof p == "string");
}

// src/session/trail.ts
var homeDepth = (first) => first === "choose" ? 1 : 0;
function depth(from, to, home, cause) {
  return from === null ? 0 : to === from.screen ? from.depth : to === "home" && from.screen === "choose" && from.depth === 0 && home > 0 ? (from.step ?? 0) + 1 : to === "home" ? home : to === "choose" && from.screen === "home" && cause === "pop" ? 0 : home + 1;
}
function move(from, to, cause) {
  return to < from ? { back: from - to } : to > from && cause !== "pop" ? { push: to } : { replace: to };
}

// src/session/address.ts
var Address = class {
  page;
  send;
  sheetParts;
  /** Tells this page's entries from those left by an earlier one, before a reload (Q8). */
  load;
  /** The screen shown, its depth without the choice's steps, and the step. */
  screen = null;
  base = 0;
  walk = { at: 0, picked: [] };
  /** Something is open over the screen: the settings, or the panel named in `about`. */
  sheet = !1;
  about = null;
  /** May the move to where the app is add an entry: not when it answers Back or Forward. */
  cause = "tap";
  /** Home's depth (trail.ts). */
  home = 0;
  /** The depth of the entry the browser is on. */
  at = 0;
  /** Moves asked of the browser whose popstate hasn't come yet. Until they come, nothing else moves. */
  coming = 0;
  /** What made the next screen: set while this sends to the session. */
  sending = null;
  /** The move coming is the rest of the browser's Back, from above where the app is. */
  relay = !1;
  ready;
  /** `ready` calls back once a link can be sent: a look's has to be read first (links.ts). */
  constructor(page, send, load, sheet, ready = (_, go) => go()) {
    this.page = page, this.send = send, this.load = load, this.sheetParts = sheet, this.ready = ready, page.addEventListener("popstate", () => this.popped()), page.addEventListener("hashchange", () => this.link()), page.addEventListener("pageshow", (e) => {
      e.persisted && this.restored();
    });
  }
  /** Every snapshot. */
  shown({ screen, walk, about = null }) {
    let cause = this.sending ?? "tap", told = about !== this.about;
    if (told && (this.about = about, this.sheet = about !== null), this.screen === null) {
      this.screen = screen, this.walk = walk, this.home = homeDepth(screen), this.base = 0, this.at = this.want(), this.write("replace", this.at);
      return;
    }
    if (screen === this.screen && walk.at === this.walk.at && walk.picked.join(`
`) === this.walk.picked.join(`
`)) {
      told && about && (this.cause = "tap", this.settle());
      return;
    }
    let from = { screen: this.screen, depth: this.base, step: this.walk.at };
    if (this.base = depth(from, screen, this.home, cause), screen === "home" && (this.home = this.base), this.screen = screen, this.walk = walk, this.cause = cause, cause === "link" && this.want() <= this.at) {
      this.write("replace", this.at);
      return;
    }
    this.settle();
  }
  /** The settings opened, by the gear or by Forward. */
  sheetOpened() {
    this.sheet || (this.sheet = !0, this.cause = "tap", this.settle());
  }
  /** The settings closed: by Done, Escape, or Android's back gesture (which closes a dialog with no
   * popstate). Their entry stays, above where the app is: Forward to it opens them again (Q7), and
   * Back from it goes on below the screen. Closed by Back, there is nothing left to do. */
  sheetClosed() {
    this.sheet = !1;
  }
  /** A song or a look (look= right after the #: shared/look-link.ts) in the address is offered once, then cleared so a reload doesn't offer it again. One
   * opened while the page is open came with an entry of its own: it becomes the page's, one above. */
  link() {
    let { hash, pathname, search } = this.page.location;
    !/[#&](v|notes)=/.test(hash) && !/^#look=[\w-]/.test(hash) || (this.screen !== null && !this.ours(this.page.history.state) && this.at++, this.write("replace", this.at, pathname + search), this.ready(hash, () => this.tell({ name: "link", data: { text: hash } }, "link")));
  }
  /** Where the app is: its screen, its step, and the settings over it. */
  want() {
    return this.base + this.walk.at + (this.sheet ? 1 : 0);
  }
  popped() {
    let state = this.page.history.state;
    if (this.sheet && !this.about && !this.sheetParts.isOpen() && (this.sheet = !1), this.coming > 0) {
      this.coming--;
      let mine = this.ours(state) && state.load === this.load;
      if (mine && (this.at = state.depth), this.relay && this.coming === 0) {
        if (this.relay = !1, !mine) {
          this.ours(state) && (this.at = 0, this.write("replace", 0));
          return;
        }
        this.back();
      } else this.settle();
      return;
    }
    if (!this.ours(state)) return;
    if (state.load !== this.load) {
      this.at = 0, this.write("replace", 0);
      return;
    }
    let from = this.at;
    if (this.at = state.depth, state.depth < from) {
      if (state.depth >= this.want()) {
        this.relay = !0, this.coming++;
        try {
          this.page.history.go(-(state.depth - this.want() + 1));
        } catch {
          this.coming = 0, this.relay = !1;
        }
        return;
      }
      this.back();
      return;
    }
    state.depth > from && this.forward(state), this.at !== this.want() && (this.cause = "pop", this.settle());
  }
  /** The browser's Back, landed below where the app is: closes the settings (Q3), or is the screen's Back. */
  back() {
    this.about ? this.tell({ name: "about", data: { what: null } }, "pop") : this.sheet ? (this.sheet = !1, this.sheetParts.close()) : this.tell({ name: "back", data: {} }, "pop"), this.at !== this.want() && (this.cause = "pop", this.settle());
  }
  /** Forward, followed only one entry on, and only where it is simple (Q7). */
  forward(to) {
    to.depth === this.want() + 1 && (to.sheet && !this.sheet && to.screen === this.screen ? to.about ? this.tell({ name: "about", data: { what: to.about } }, "pop") : this.sheetParts.open() : this.screen === "choose" && to.screen === "choose" && to.walk.at === this.walk.at + 1 ? this.tell({ name: "step", data: { walk: to.walk } }, "pop") : this.screen === "choose" && to.screen === "home" && this.walk.picked[1] !== void 0 && this.tell({ name: "chose", data: { head: this.walk.picked[1], tuning: this.walk.picked[2] ?? null } }, "pop"));
  }
  /** Shown again from the back-forward cache: the browser may be on another entry than the one this
   * page last knew, so it reads which, as after a reload (review 4). */
  restored() {
    let state = this.page.history.state;
    this.coming = 0, this.relay = !1, this.ours(state) && state.load === this.load ? this.at = state.depth : this.at = this.want(), this.cause = "pop", this.at <= this.want() && this.settle();
  }
  /** Brings the browser to where the app is, once nothing asked of it is still coming. */
  settle() {
    if (this.coming > 0) return;
    let m = move(this.at, this.want(), this.cause);
    if ("back" in m) {
      if (!this.ours(this.page.history.state)) {
        this.at = this.want(), this.write("replace", this.at);
        return;
      }
      this.coming++;
      try {
        this.page.history.go(-m.back);
      } catch {
        this.coming--;
      }
    } else "push" in m ? (this.at = m.push, this.write("push", m.push)) : (this.at = m.replace, this.write("replace", m.replace));
  }
  tell(event, cause) {
    this.sending = cause;
    try {
      this.send(event);
    } finally {
      this.sending = null;
    }
  }
  write(how, at, url) {
    let sheet = this.sheet && at === this.want(), entry = { app: "guitar", load: this.load, depth: at, screen: this.screen ?? "home", walk: this.walk, sheet, ...sheet && this.about && { about: this.about } };
    try {
      how === "push" ? this.page.history.pushState(entry, "", url) : this.page.history.replaceState(entry, "", url);
    } catch {
    }
  }
  ours(state) {
    return typeof state == "object" && state !== null && state.app === "guitar";
  }
};

// src/session/links.ts
var Links = class {
  readers;
  looks = /* @__PURE__ */ new Map();
  turn = 0;
  constructor(readers) {
    this.readers = readers;
  }
  /** Calls `go` when every look in the text has been read: at once if there is none. Only the newest text
   * waited for goes on: a later link takes the place of one still being read. What is on offer stays until then. */
  ready(text2, go) {
    let mine = ++this.turn, links2 = this.find(text2).flatMap((f) => "look" in f ? [f.look] : []);
    if (!links2.length) {
      go();
      return;
    }
    this.readers.looks(links2).catch((e) => (report(e), () => links2.map(() => ({ reasons: [REASONS.notALook] })))).then((take) => {
      if (mine !== this.turn) return;
      let read = take();
      this.looks = new Map(links2.map((link, i) => [link, read[i]])), go();
    });
  }
  /** Each link in the text, read. Text with none is read as one song link, so what's wrong can be shown. */
  read(text2) {
    let found = this.find(text2);
    return found.length ? found.map((f) => {
      if ("song" in f) return this.readers.song(f.song);
      let look2 = this.looks.get(f.look);
      return look2 && "look" in look2 ? look2 : { lookProblems: look2?.reasons ?? [REASONS.notALook] };
    }) : [this.readers.song(text2)];
  }
  /** The text's links: its look links, and the song links in the text between them. A look's link inside a
   * song's (its title, say) is the song's. */
  find(whole2) {
    let text2 = whole2.replace(/;(?=([^\s;]*))/g, (semi, word3) => lookIn(word3) ? " " : semi), songs = this.readers.split(text2), found = [], from = 0, songsTo = (to) => {
      for (let song of this.readers.split(text2.slice(from, to))) found.push({ song });
    };
    for (let word3 of text2.matchAll(/[^\s;]+/g)) {
      let look2 = lookIn(word3[0]);
      !look2 || songs.some((s) => s.includes(word3[0])) || (songsTo(word3.index), found.push({ look: look2 }), from = word3.index + word3[0].length);
    }
    return songsTo(text2.length), found;
  }
};

// src/session/heads.ts
function headsFrom(instruments3) {
  return instruments3.flatMap((i) => i.heads.map((h) => ({
    name: h.name,
    instrument: i.name,
    formerly: h.formerly,
    body: h.body,
    shape: h.shape,
    left: h.left,
    right: h.right,
    ...i.tunings?.length && { tunings: i.tunings.map((t) => t.name) }
  })));
}
var tuningFor = (all, head, tuning) => head && findTuned(all, head.instrument, tuning), tuningFact = (head, tuning, songInstrument) => head && tuning && head.instrument === songInstrument ? tuning : null;

// src/session/memory.ts
function memory(store) {
  let kept2 = /* @__PURE__ */ new Map(), read = (key2) => {
    if (kept2.has(key2)) return kept2.get(key2);
    try {
      return store.read(key2);
    } catch {
      return null;
    }
  }, write = (key2, value) => {
    kept2.set(key2, value);
    try {
      store.write(key2, value);
    } catch {
    }
  }, json = (key2) => {
    let t = read(key2);
    try {
      return t === null ? null : JSON.parse(t);
    } catch {
      return null;
    }
  }, checked2 = (key2) => {
    let c = json(key2);
    return c && typeof c == "object" && Number.isFinite(c.at) && typeof c.instrument == "string" ? { at: c.at, instrument: c.instrument, ...typeof c.tuning == "string" && { tuning: c.tuning } } : null;
  };
  return {
    head: () => read("head"),
    setHead: (name2) => write("head", name2),
    tuning: () => read("tuning"),
    setTuning: (name2) => write("tuning", name2),
    offerLowG: () => json("offerLowG") === !0,
    setOfferLowG: (on) => write("offerLowG", JSON.stringify(on)),
    checked: () => checked2("checked"),
    setChecked: (c) => write("checked", JSON.stringify(c)),
    skipped: () => checked2("skipped"),
    setSkipped: (c) => write("skipped", JSON.stringify(c)),
    checkAfter: () => {
      let c = json("checkAfter");
      return c === "every" || c === "never" || typeof c == "number" && Number.isFinite(c) && c > 0 ? c : 4;
    },
    setCheckAfter: (c) => write("checkAfter", JSON.stringify(c)),
    streakGoal: () => {
      let m = json("streakGoal");
      return typeof m == "number" && Number.isInteger(m) && m > 0 && m <= 1440 ? m : null;
    },
    setStreakGoal: (m) => write("streakGoal", JSON.stringify(m)),
    lastSong: () => read("lastSong"),
    setLastSong: (id) => write("lastSong", id)
  };
}

// src/session/records.ts
var SCORER = 1;
function playNews(r) {
  return {
    play: r.play,
    began: r.began,
    song: songKey(r.song),
    version: versionOf(r.song),
    tempo: r.song.tempo,
    notes: r.song.notes.length,
    speed: r.round.mode === "waits" ? 0 : r.round.speed,
    chosen: r.chosen,
    done: r.done,
    score: r.score,
    scorer: SCORER,
    seconds: r.seconds,
    ...r.counts
  };
}

// src/session/views/make.ts
function make2(tag, cls = "", ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children.filter((c) => c !== null && c !== !1)), e;
}
var top = (title, ...buttons) => make2("header", "", make2("h1", "", title), ...buttons);

// src/session/views/words.ts
var count = (n5, what) => `${n5} ${what}${n5 === 1 ? "" : "s"}`;
function linkProblemText(p) {
  let bar2 = "bar" in p ? p.bar === 0 ? "The pickup bar" : `Bar ${p.bar}` : "";
  switch (p.kind) {
    case "noNotes":
      return "The link has no notes.";
    // Matt, 2026-12-19.
    case "tooLong":
      return `This song is too long (over ${p.most} notes).`;
    case "version":
      return "The link isn't a version 1 song. It should start with v=1.";
    case "instrument":
      return `"${p.found}" isn't an instrument this game knows.`;
    case "setting":
      return `"${p.found}" doesn't work for ${p.name}.`;
    case "unreadable":
      return `${bar2}: "${p.found}" can't be read. A note looks like 6-5:1.`;
    case "noSuchString":
      return `${bar2}: ${p.found} uses a string this instrument doesn't have.`;
    case "noSuchFret":
      return `${bar2}: ${p.found} uses a fret above 24.`;
    case "stringTwice":
      return `${bar2}: ${p.found} uses a string that's already in the same chord.`;
    case "barLength":
      return `${bar2} has ${count(p.found, "beat")} instead of ${p.expected}.`;
  }
}
var otherInstrumentText = (song, playing) => `This song is for ${song.toLowerCase()}. You're playing ${playing.toLowerCase()}.`;
function offerText({ instrument, notes, tempo, length, beatsPerBar, pickup }) {
  return `${instrument}, ${count(Math.round((length - pickup) / beatsPerBar), "bar")}, ${count(notes.length, "note")}, ${tempo} beats a minute`;
}
function manyText(adding) {
  let fresh = adding.filter((a) => a.kind === "new"), looks = fresh.filter((a) => a.what === "look").length, songs = fresh.length - looks, them = [songs && count(songs, "song"), looks && count(looks, "look")].filter(Boolean).join(" and ");
  return them ? { question: `Add ${them}?`, add: `Add ${them}` } : { question: "Nothing new to add", add: null };
}
function addingRow(a, i) {
  let number = String(i + 1);
  if (a.kind === "broken" && a.what === "look") return { number, state: "Can't add", title: "Can't use this look", detail: a.why ?? "", tone: "broken" };
  if (a.kind === "broken") return { number, state: "Can't read", title: "Couldn't read this link", detail: "", tone: "broken" };
  let detail = [a.what === "look" && "Look", a.other && `For ${a.other.toLowerCase()}`, a.from !== void 0 && `Saved as ${a.title}`].filter(Boolean).join(" \xB7 ");
  return { number, state: a.kind === "new" ? "New" : "Already added", title: a.from ?? a.title, detail, tone: a.kind === "already" ? "already" : a.other ? "other" : "new" };
}
var listenName = (title, listening) => `${listening ? "Stop listening to" : "Listen to"} ${title}`, FRACTIONS = [[1, 4], [1, 2], [3, 4]];
function speedText(speed2) {
  if (Math.abs(speed2 - 1) < 5e-3) return "full speed";
  let f = FRACTIONS.find(([n5, d]) => Math.abs(speed2 - n5 / d) < 5e-3);
  return f ? `${f[0]}/${f[1]} speed` : `${Math.round(speed2 * 100)}% speed`;
}
var bestText = ({ score, speed: speed2 }) => `Best: ${Math.round(score)}% ${speed2 > 0 ? `at ${speedText(speed2)}` : "with the notes waiting"}`, fretText = ({ low, high }) => high === 0 ? "open strings" : low === high ? `fret ${low}` : `frets ${low}\u2013${high}`, capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function songLine({ best: best2, chords, frets }) {
  let shape2 = capital([chords > 0 && count(chords, "chord"), fretText(frets)].filter(Boolean).join(", "));
  return [best2 && bestText(best2), shape2].filter(Boolean).join(" \xB7 ");
}
var headTitle = (s) => s.head ? s.tuning && s.head.tunings && s.tuning !== s.head.tunings[0] ? `${s.head.name}, ${s.tuning}` : s.head.name : "", QUESTIONS = ["What are you playing?", "Which top looks like yours?", "Which G string?"], stringsText = (n5) => count(n5, "string"), pegsText = (head) => head.left.length && head.right.length ? "Pegs on both sides" : "Pegs on one side", G_STRINGS = {
  "High G": { sub: "thin, like most ukuleles", thick: !1 },
  "Low G": { sub: "thick", thick: !0 }
}, TAP = "Tap to choose", stepText = (n5, of) => `Step ${n5} of ${of}`, streakText = (days) => `${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"}`, todayText = ({ minutes, goal }) => `${minutes} of ${goal} minutes today`, goalText = ({ minutes }) => `Goal reached: ${minutes} minutes today`, streakHow = (goal) => `Play songs for ${goal} minutes in a day and your streak grows by 1.`;

// src/session/views/adding.ts
function addingScreen(s, button2) {
  let go = (name2) => ({ name: name2, data: {} }), { question, add: add2 } = manyText(s.adding);
  return [
    top(question),
    // Each row: a cap with its number and state, joined to a panel with the title and a detail.
    make2("ul", "adding", ...s.adding.map((a, i) => {
      let { number, state, title, detail, tone } = addingRow(a, i);
      return make2("li", tone, make2("div", "cap", make2("b", "", number), make2("span", "", state)), make2("div", "panel", make2("b", "", title), detail && make2("span", "", detail)));
    })),
    make2("div", "buttons", add2 && button2(add2, go("add"), "main"), button2(add2 ? "Cancel" : "Back to songs", go("cancel")))
  ];
}

// src/session/views/adding.css
var adding_default = `/* Several links pasted at once: the list scrolls between the question and the buttons, which stay on screen.
   Each row is a cap with its number and state, and a panel with the title and a detail, tinted by its
   state. The look's shapes.rows and shapes.buttons give the sizes below as variables and choose each
   kind (data-<kind>, set by wear(); docs/data-looks-plan.md A6): the plain rules draw the first kind of
   each, the rules that start [data-\u2026] the others. Only colour, corners and lines change: never a word. */
.session.many{height:calc(100dvh - 24px);display:flex;flex-direction:column;text-transform:var(--addlistLetters,var(--letters))}
.session .adding{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.session .adding li{flex:none;position:relative;isolation:isolate;display:grid;grid-template-columns:var(--capWidth) minmax(0,1fr);gap:var(--rowGap);padding:var(--rowPadding);overflow-wrap:anywhere;
    --tint:color-mix(in srgb,var(--state) var(--rowTint),var(--panel));--fill:none;background:var(--fill)}
.session .adding .cap{display:grid;place-content:center;justify-items:center;min-width:var(--capMinWidth);padding:var(--capPadding);border-radius:var(--capCorner);background:var(--state);color:var(--stateInk);text-align:center;line-height:1.1}
.session .adding .cap b{font-size:var(--numberSize)}.session .adding .cap span{font-size:13px;font-weight:600}
.session .adding .panel{display:grid;align-content:center;gap:2px;padding:var(--panelPadding);border-radius:var(--panelCorner);background:var(--tint)}
.session .adding .panel b{font-size:21px;line-height:1.2}.session .adding .panel span{font-size:17px;color:var(--soft)}
.session .adding .new{--state:var(--stateNew)}.session .adding .other{--state:var(--stateOther)}.session .adding .already{--state:var(--stateAlready)}.session .adding .broken{--state:var(--stateBroken)}
.session.many .buttons{flex:none}
.session.many .buttons .main{background:var(--addYes);border-color:var(--addYes);box-shadow:0 0 var(--glow) var(--addYes)}
.session.many .buttons button:not(.main){border-color:var(--addNo)}
/* The row: square, edged in the state's colour (an edge 0 wide is none), or cut at its corners, the edge
   drawn by the cut and its inside, which is the row's fill, drawn behind. The row's fill is the tint, or none. */
[data-row-fill=tint] .session .adding li{--fill:var(--tint)}
[data-row-corner=square] .session .adding li{border:var(--rowEdge) solid color-mix(in srgb,var(--state) var(--rowEdgeMix),var(--back))}
[data-row-corner=cut] .session .adding li{clip-path:polygon(var(--rowCut) 0,100% 0,100% calc(100% - var(--rowCut)),calc(100% - var(--rowCut)) 100%,0 100%,0 var(--rowCut));
    background:color-mix(in srgb,var(--state) var(--rowEdgeMix),var(--back))}
[data-row-corner=cut] .session .adding li::before{content:'';position:absolute;inset:var(--rowEdge);z-index:-1;
    clip-path:polygon(var(--rowCutIn) 0,100% 0,100% calc(100% - var(--rowCutIn)),calc(100% - var(--rowCutIn)) 100%,0 100%,0 var(--rowCutIn));background:var(--fill)}
/* Bracket corners in the state's colour, over the row's fill. */
[data-row-brackets=brackets] .session .adding li{
    background:linear-gradient(var(--state) 0 0) 0 0/var(--rowBracket) var(--rowBracketThick) no-repeat,linear-gradient(var(--state) 0 0) 0 0/var(--rowBracketThick) var(--rowBracket) no-repeat,
      linear-gradient(var(--state) 0 0) 100% 0/var(--rowBracket) var(--rowBracketThick) no-repeat,linear-gradient(var(--state) 0 0) 100% 0/var(--rowBracketThick) var(--rowBracket) no-repeat,
      linear-gradient(var(--state) 0 0) 0 100%/var(--rowBracket) var(--rowBracketThick) no-repeat,linear-gradient(var(--state) 0 0) 0 100%/var(--rowBracketThick) var(--rowBracket) no-repeat,
      linear-gradient(var(--state) 0 0) 100% 100%/var(--rowBracket) var(--rowBracketThick) no-repeat,linear-gradient(var(--state) 0 0) 100% 100%/var(--rowBracketThick) var(--rowBracket) no-repeat,var(--fill)}
/* The cap: filled in the state's colour with its ink, or unfilled and written in the state's colour; at
   the row's start, or its end. Its number may sit between brackets. */
[data-cap-fill=none] .session .adding .cap{background:none;color:var(--state)}
[data-cap-side=last] .session .adding li{grid-template-columns:minmax(0,1fr) var(--capWidth)}
[data-cap-side=last] .session .adding .cap{order:1}
[data-number-brackets=brackets] .session .adding .cap b{padding:0 var(--numberPad);
    background:linear-gradient(currentColor 0 0) 0 0/var(--numberBracketThick) 100% no-repeat,linear-gradient(currentColor 0 0) 0 0/var(--numberBracket) var(--numberBracketThick) no-repeat,
      linear-gradient(currentColor 0 0) 0 100%/var(--numberBracket) var(--numberBracketThick) no-repeat,linear-gradient(currentColor 0 0) 100% 0/var(--numberBracketThick) 100% no-repeat,
      linear-gradient(currentColor 0 0) 100% 0/var(--numberBracket) var(--numberBracketThick) no-repeat,linear-gradient(currentColor 0 0) 100% 100%/var(--numberBracket) var(--numberBracketThick) no-repeat}
[data-panel-fill=none] .session .adding .panel{background:none}
/* A link that can't be read: triangles in two corners, or a warning sign in the cap. */
[data-warning=triangles] .session .adding .broken::after{content:'';position:absolute;inset:5px;pointer-events:none;
    background:linear-gradient(135deg,var(--state) 50%,transparent 0) 0 0/12px 12px no-repeat,linear-gradient(-45deg,var(--state) 50%,transparent 0) 100% 100%/12px 12px no-repeat}
[data-warning=sign] .session .adding .broken .cap span::before{content:'';display:block;width:20px;height:18px;margin:2px auto 3px;background:currentColor;
    mask:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 18'><path fill-rule='evenodd' d='M10 0 20 18H0zM9 6h2v6H9zm0 8h2v2H9z'/></svg>") 50% 50%/contain no-repeat}
/* Add and Cancel: the page's buttons; big ones, Cancel filled or edged; bracket corners; or cut corners. */
[data-buttons=filled] .session.many .buttons button{min-height:var(--buttonHeight);padding:0 var(--buttonPadding)}
[data-cancel=filled] .session.many .buttons button:not(.main){background:var(--addNo);color:var(--noteInk)}
[data-buttons=brackets] .session.many .buttons{padding:0 var(--buttonsInset);gap:var(--buttonsGap)}
[data-buttons=brackets] .session.many .buttons button{position:relative;flex:1 1 auto;padding:0 var(--buttonPadding)}
[data-buttons=brackets] .session.many .buttons button::before{content:'';position:absolute;inset:var(--buttonMarkOut);pointer-events:none;--mark:var(--addNo);
    background:linear-gradient(var(--mark) 0 0) 0 0/var(--buttonMark) var(--buttonMarkThick) no-repeat,linear-gradient(var(--mark) 0 0) 0 0/var(--buttonMarkThick) var(--buttonMark) no-repeat,
      linear-gradient(var(--mark) 0 0) 100% 0/var(--buttonMark) var(--buttonMarkThick) no-repeat,linear-gradient(var(--mark) 0 0) 100% 0/var(--buttonMarkThick) var(--buttonMark) no-repeat,
      linear-gradient(var(--mark) 0 0) 0 100%/var(--buttonMark) var(--buttonMarkThick) no-repeat,linear-gradient(var(--mark) 0 0) 0 100%/var(--buttonMarkThick) var(--buttonMark) no-repeat,
      linear-gradient(var(--mark) 0 0) 100% 100%/var(--buttonMark) var(--buttonMarkThick) no-repeat,linear-gradient(var(--mark) 0 0) 100% 100%/var(--buttonMarkThick) var(--buttonMark) no-repeat}
[data-buttons=brackets] .session.many .buttons .main::before{--mark:var(--addYes)}
[data-buttons=cut] .session.many .buttons button{position:relative;isolation:isolate;flex:1 1 0;border:0;border-radius:0;box-shadow:none;background:none;
  --edge-colour:var(--addNo);--fill:color-mix(in srgb,var(--addNo) var(--buttonTint),var(--back));color:var(--addNo)}
/* The cut shape is drawn behind the button, not cut from it, so the focus ring is never clipped. */
[data-buttons=cut] .session.many .buttons button::before,[data-buttons=cut] .session.many .buttons button::after{content:'';position:absolute;z-index:-1;pointer-events:none}
[data-buttons=cut] .session.many .buttons button::before{inset:0;clip-path:polygon(var(--buttonCut) 0,100% 0,100% calc(100% - var(--buttonCut)),calc(100% - var(--buttonCut)) 100%,0 100%,0 var(--buttonCut));background:var(--edge-colour)}
[data-buttons=cut] .session.many .buttons button::after{inset:var(--buttonCutEdge);clip-path:polygon(var(--buttonCutIn) 0,100% 0,100% calc(100% - var(--buttonCutIn)),calc(100% - var(--buttonCutIn)) 100%,0 100%,0 var(--buttonCutIn));background:var(--fill)}
[data-buttons=cut] .session.many .buttons .main{--edge-colour:var(--addYes);--fill:color-mix(in srgb,var(--addYes) var(--buttonTint),var(--back));color:var(--addYes)}
`;

// src/session/views/bodies.ts
var n4 = (x) => +x.toFixed(1), BODIES = {
  acoustic: {
    nut: 6,
    end: 8.3,
    neckEnd: 104,
    scale: 153,
    frets: 20,
    dots: [3, 5, 7, 9, 12, 15, 17],
    spread: 7.6,
    half: 48.5,
    bottom: 201,
    joint: [83, 83],
    outline: "H-14C-28 83-36.5 88-36.5 100C-36.5 110-30 114-30 123C-30 137-48.5 145-48.5 168C-48.5 190-28 201 0 201C28 201 48.5 190 48.5 168C48.5 145 30 137 30 123C30 114 36.5 110 36.5 100C36.5 88 28 83 14 83",
    fine: '<circle cy="118" r="17"/><path d="M-9.5 153H9.5"/>',
    parts: '<circle cy="118" r="14"/><path d="M-19 149.5H19L21 157.5C12 157.5 8 162.5 0 162.5C-8 162.5-12 157.5-21 157.5Z"/><path class="pins" d="M-7.5 157h0M-4.5 157h0M-1.5 157h0M1.5 157h0M4.5 157h0M7.5 157h0"/>'
  },
  electric: {
    nut: 6.5,
    end: 9,
    neckEnd: 124,
    scale: 172,
    frets: 22,
    dots: [3, 5, 7, 9, 12, 15, 17, 19, 21],
    spread: 7.4,
    half: 46.5,
    bottom: 210,
    joint: [106, 118],
    outline: "C-12 109-17 109.5-21 106C-26 102-25 92-27.5 88.5C-30 85-35.5 85-38.5 89C-42 93.5-41 104-38.5 112C-36 121-31 127-32 137C-33 151-46 164-46.5 184C-47 203-31 210.5-3 210.5H3C31 210.5 47 203 46 184C45 166 35 156 33.5 144C32 134 40 126 40 116C40 108 38 102 34.5 102.5C30 103 29 111 25 116C21 121 13 122 9 118",
    fine: '<path d="M-9 113C-14 112-16.5 115-17 120C-18 134-23 144-22.5 156C-22 166-17 171-10 172H11C22 173 28 184 37 186C42 186 40 176 38 166C35 152 34 140 36 128C38 118 35 108 32 110C29 114 22 125 12 125H9.1"/>',
    parts: '<rect x="-10.5" y="128" width="21" height="5.5" rx="2.7"/><rect x="-10" y="155" width="20" height="10" rx="1.5"/><rect x="-10.5" y="170" width="21" height="10" rx="1"/><circle cx="17" cy="164" r="3"/><circle cx="27" cy="169" r="3"/><circle cx="35" cy="177" r="3"/>'
  },
  // A soprano, its body smaller than before against its neck, so it reads as a ukulele beside a guitar.
  ukulele: {
    nut: 6.6,
    end: 9.5,
    neckEnd: 82,
    scale: 139.8,
    shown: 0.9,
    frets: 15,
    dots: [5, 7, 10, 12],
    spread: 7,
    half: 37.8,
    bottom: 176.8,
    joint: [80, 80],
    outline: "H-11.4C-22 80-27.7 85.3-27.7 95.8C-27.7 104.6-22.9 108.2-22.9 116.1C-22.9 126.6-37.8 131.9-37.8 150.4C-37.8 168-22 176.8 0 176.8C22 176.8 37.8 168 37.8 150.4C37.8 131.9 22.9 126.6 22.9 116.1C22.9 108.2 27.7 104.6 27.7 95.8C27.7 85.3 22 80 11.4 80",
    fine: '<path d="M-9.2 139.8H9.2"/>',
    parts: '<circle cy="109.5" r="11"/><rect x="-15.4" y="137.2" width="30.8" height="8.4" rx="1"/>'
  }
}, PLAIN4 = { nut: 6.5, end: 9, neckEnd: 160, scale: 222, frets: 22, dots: [3, 5, 7, 9, 12, 15, 17, 19, 21], spread: 7.4, half: 12, bottom: 160, joint: [160, 160], outline: "", fine: "", parts: "" };
var BIG_PEGS = 2;
function sideBySide(pictures2) {
  let drawn2 = pictures2.map(({ body, head }) => {
    let svg3 = drawing(body, head, { pegs: BIG_PEGS }), [x, y, w, h] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(svg3).slice(1).map(Number);
    return { svg: svg3, x, y, w, h, shown: (BODIES[body] ?? PLAIN4).shown ?? 1 };
  }), aspect = Math.max(...drawn2.map((d) => d.w / d.h * d.shown));
  return drawn2.map(({ svg: svg3, x, y, w, h, shown: shown3 }) => {
    let fh = h / shown3, fw = fh * aspect;
    return svg3.replace(/viewBox="[^"]+"/, `viewBox="${n4(x + w / 2 - fw / 2)} ${n4(y + h / 2 - fh / 2)} ${n4(fw)} ${n4(fh)}"`);
  });
}
function wholeDots(dots, frame, { width, height, half }) {
  let [, y, w, h] = frame, scale = Math.min(width / w, height / h);
  if (!(scale > 0)) return dots;
  let end = y + h / 2 + (height / 2 - half - 1) / scale;
  return dots.replace(/M-?[\d.]+ (-?[\d.]+)h0/g, (dot2, at) => Number(at) > end ? "" : dot2);
}
function headOnNeck(nutWidth) {
  let s = nutWidth / 100;
  return { transform: `scale(${+s.toFixed(4)}) translate(${-180} ${-300})`, at: (x, y) => [n4((x - 180) * s), n4((y - 300) * s)] };
}
function drawing(body, head, { headOnly = !1, mark = null, pegs: big = 1 } = {}) {
  let b = BODIES[body] ?? PLAIN4, nut = b.nut, end = b.end, half = (y) => n4(nut + (end - nut) * y / b.neckEnd), count3 = head ? head.left.length + head.right.length : 0, parts = head && count3 > 1 ? headParts(count3, head) : null, on = headOnNeck(2 * nut), fretY = (k) => n4(b.scale * (1 - 2 ** (-k / 12))), frets = "", dots = "";
  for (let k = 1; k <= b.frets; k++) frets += `M${-half(fretY(k))} ${fretY(k)}H${half(fretY(k))}`;
  for (let k of b.dots) {
    let y = n4((fretY(k - 1) + fretY(k)) / 2), x = k % 12 ? [0] : [-half(y) / 2, half(y) / 2];
    dots += x.map((cx) => `M${n4(cx)} ${y}h0`).join("");
  }
  let strings2 = "", pegs = "", marked = "", top2 = -8, wide = headOnly ? nut : b.half;
  if (parts) {
    for (let v of parts.outline.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
      let [x, y] = on.at(+v[1], +v[2]);
      top2 = Math.min(top2, y), wide = Math.max(wide, Math.abs(x));
    }
    parts.places.forEach((p, i) => {
      let [sx, sy] = on.at(p.stringX, p.postY), [px3, py] = on.at(p.postX, p.postY), [kx, ky] = on.at(p.pegX, p.pegY), at = count3 > 1 ? i / (count3 - 1) * 2 - 1 : 0, line3 = `M${sx} ${sy}L${n4(at * nut * 0.84)} 0L${n4(at * b.spread)} ${n4(b.scale)}`;
      strings2 += line3, mark?.string === i && (marked = `<path class="mark ${mark.thick ? "thick" : "thin"}" d="${line3}"/>`);
      let turn = `translate(${kx} ${ky}) rotate(${p.pegAngle})`, button2 = big === 1 ? '<ellipse rx="1.5" ry="2.1"/>' : `<ellipse cx="${n4(-1.5 * (big - 1))}" rx="${n4(1.5 * big)}" ry="${n4(2.1 * big)}"/>`;
      pegs += `<g class="peg" data-string="${i}" data-side="${p.side}"><circle cx="${px3}" cy="${py}" r="1.1"/><g transform="${turn}">${button2}<path d="M1.5 0H2.9"/></g></g>`;
      let room = 2.5 + 3 * (big - 1);
      top2 = Math.min(top2, ky - room), wide = Math.max(wide, Math.abs(kx) + room);
    });
  }
  let [jl, jr] = b.joint, pad2 = 3, w = n4(wide + pad2), bottom = headOnly ? 4 * nut : b.bottom, outline = b.outline && `<path d="M${-half(jl)} ${jl}${b.outline}L${half(jr)} ${jr}"/>`;
  return `<svg class="drawing" viewBox="${-w} ${n4(top2 - pad2)} ${2 * w} ${n4(bottom - top2 + 2 * pad2)}" aria-hidden="true" focusable="false"><g fill="none" stroke-linejoin="round" stroke-linecap="round">` + (headOnly ? "" : `<g class="body ${b === PLAIN4 ? "plain" : body}">${outline}<g class="fine">${b.fine}</g>${b.parts}</g>`) + `<path class="frets" d="${frets}"/><path class="dots" d="${dots}"/><path class="neck" d="M${-n4(nut)} 0L${-n4(end)} ${b.neckEnd}H${n4(end)}L${n4(nut)} 0Z"/>` + (parts ? `<g class="head" data-shape="${head.shape}"><path transform="${on.transform}" d="${parts.outline}"/>${pegs}</g>` : `<path class="head" d="M${-n4(nut)} 0L${-n4(nut * 1.2)} ${n4(-nut * 4)}H${n4(nut * 1.2)}L${n4(nut)} 0"/>`) + `<path class="strings" d="${strings2}"/>${marked}</g></svg>`;
}

// src/session/views/choose.css
var choose_default2 = `/* The choose screen, in steps: the question with Back and the step at the top, then two cards the shape of
   playing cards, side by side or one above the other (.stacked). choose.ts measures the room and sets --w,
   each card's width; the words on a card grow with it, so an iPad's cards are as easy to read as a phone's. */
.session.choose{display:flex;flex-direction:column;height:calc(100dvh - 24px);max-width:1180px}
.session .step-top{flex-wrap:nowrap}
.session .step-top h1{flex:1 1 auto}
.session .step-top h1:focus{outline:none}
.session .step-back{flex:0 0 auto;min-height:44px;min-width:44px;padding:0 14px 0 10px;font-size:18px}
.session .step-count{flex:0 0 auto;font:600 16px var(--font);color:var(--soft);white-space:nowrap}
.session .step-dots i{display:inline-block;width:9px;height:9px;border-radius:50%;border:1.5px solid var(--soft);margin-left:5px;vertical-align:1px}
.session .step-dots i.on{background:var(--accent);border-color:var(--accent)}
/* Upright: Back and the step on the first line, the question under them. */
@media(max-width:520px){.session .step-top{flex-wrap:wrap}.session .step-top h1{order:3;flex:1 1 100%;font-size:28px}.session .step-count{margin-left:auto}}
.session .deck{flex:1 1 auto;min-height:0;padding:14px 0 4px;display:flex;align-items:center;justify-content:center;gap:var(--gap)}
.session .deck.stacked{flex-direction:column}
.session .card{position:relative;flex:0 0 auto;width:var(--w);height:calc(var(--w) * 88 / 63);min-height:0;display:grid;grid-template-rows:minmax(0,1fr) auto auto;justify-items:center;
  padding:8px 6px;border:2px solid var(--edge);border-radius:var(--round);background:var(--panel);color:var(--ink);line-height:1.15}
.session .card .label{font-size:max(22px,calc(var(--w) * .075))}
.session .card small{font-size:max(15px,calc(var(--w) * .05));font-weight:500;color:var(--soft);line-height:1.2;margin-top:1px}
/* What glows: the card picked, or chosen now. */
.session .card.on{border-color:var(--accent);box-shadow:0 0 var(--glow) var(--accent)}
.session .card .yours{position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:1px 9px;border:2px solid var(--accent);border-radius:999px;background:var(--panel);
  font-size:max(13px,calc(var(--w) * .045));line-height:1.2;color:var(--accent);white-space:nowrap}
/* The drawings (bodies.ts): main lines, then fine ones, a little heavier on a large screen. */
.session .card .drawing{width:100%;height:100%;min-height:0;stroke:var(--line);stroke-width:max(1.5px,.25vh)}
.session .drawing *{vector-effect:non-scaling-stroke}
.session .drawing .strings,.session .drawing .frets,.session .drawing .fine{stroke:var(--faint);stroke-width:max(.75px,.12vh)}
.session .drawing .peg{stroke-width:max(1.1px,.18vh)}
.session .drawing .dots,.session .drawing .pins{stroke:var(--faint);stroke-width:max(2px,.3vh)}
/* Step 3: the G string, thin or thick, in the accent colour. */
.session .drawing .mark{stroke:var(--accent);stroke-width:max(1.4px,.2vh)}
.session .drawing .mark.thick{stroke-width:max(5px,.7vh)}
.session .deck button:focus-visible{outline-offset:-6px}
/* On its side, the question stays on one line beside Back and the step, in every look's font. */
@media(orientation:landscape){.session .step-top h1{font-size:min(32px,3.3vw)}}
/* On side-on screens 390 px tall or less the cards need the room: the question isn't shown, but stays the screen's
   heading for a screen reader (Matt 2026-12-19). */
@media(max-height:390px) and (orientation:landscape){.session .step-top h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;margin:0}}
/* A blend round the plain cards (theme.json edges boxes); the one picked, or yours, keeps the edge that says so. */
[data-edges-boxes=blend]:is(:not([data-choose-cards]),[data-choose-cards=plain]) .session .card:not(.on){border-color:transparent;background:linear-gradient(var(--panel) 0 0) padding-box,var(--edgesBoxesLine) border-box}
/* And round Back, as round the other plain buttons. */
[data-edges-buttons=blend]:is(:not([data-choose-back]),[data-choose-back=plain]) .session .step-back{border-color:transparent;background:linear-gradient(var(--back) 0 0) padding-box,var(--edgesButtonsLine) border-box}
`;

// src/session/views/choose-solid.css
var choose_solid_default = `/* The choose screen as a look's choose.json asks (look-check/choose.ts); a look without one is drawn by
   choose.css alone. Three things, each on its own: room for a frame, two columns, and solid cards.
   choose.ts sets --w and --h, a card's size, .wide on cards with room at the sides of the drawing, and the height
   of the taller card's name, pill and small words (--name, --pill, --sub), for both to have. */
/* Room for a frame: a rail at the left, and two bars under the heading and at the foot (choose-art.ts). */
[data-choose-room=bordered] .session.choose{--rail:33px;--bars:33px;padding-left:var(--rail)}
@media(orientation:landscape){[data-choose-room=bordered] .session.choose{--bars:20px}}
@media(min-width:700px) and (min-height:600px){[data-choose-room=bordered] .session.choose{--rail:45px;--bars:42px}}
[data-choose-room=bordered] .session.choose .step-top{background:none;padding-bottom:0}
[data-choose-room=bordered] .session.choose .deck{margin:var(--bars) 0;padding:0}
/* The Settings control ends where the bars do: at the page's own margin, 4 px in from its place on other screens. */
[data-choose-room=bordered]:has(.session.choose:not([hidden])) #gear{right:max(16px,env(safe-area-inset-right))}
/* Always side by side, each card as big as its half. */
[data-choose-layout=columns] .session .card{height:var(--h)}
/* Back filled, as Home's buttons can be. */
[data-choose-back=filled] .session .step-back{background:var(--chooseBackFill);border-color:var(--chooseBackFill);color:var(--buttonInk)}
/* What only a solid card shows: its number, and the pill that says what a tap does. */
.session .card .number,.session .card .tap{display:none}
[data-choose-cards=solid] .session .card{--fill:var(--chooseCard);--c:var(--chooseCardInk,var(--buttonInk));--k:var(--choosePill,none);
  --seam:4px;--num:clamp(28px,calc(var(--w) * .1),50px);--end:0px;--cap:max(var(--name,0px),clamp(46px,calc(var(--w) * .16),58px));
  padding:0 0 clamp(5px,calc(var(--h,300px) * .02),14px);border:0;border-radius:0;color:var(--c);
  grid-template-columns:var(--num) minmax(0,1fr) var(--end);grid-template-rows:calc(var(--cap) + var(--seam)) minmax(0,1fr) auto auto;
  background:linear-gradient(var(--back) 0 0) 0 var(--cap)/100% var(--seam) no-repeat,linear-gradient(var(--back) 0 0) var(--num) 0/var(--seam) var(--cap) no-repeat,var(--fill)}
[data-choose-cards=solid] .session .card:nth-child(even){--fill:var(--chooseCard2,var(--chooseCard));--k:var(--choosePill2,var(--choosePill,none))}
[data-choose-cards=solid] .session .card .number{display:block;grid-area:1/1;align-self:center;padding-bottom:var(--seam);font-size:clamp(16px,calc(var(--w) * .065),24px)}
[data-choose-cards=solid] .session .card .label{grid-area:1/2;align-self:center;justify-self:start;text-align:left;padding:0 6px var(--seam) calc(var(--seam) + 8px);font-size:clamp(17px,calc(var(--w) * .08),30px);line-height:1.1}
[data-choose-cards=solid] .session .card .drawing{grid-area:2/1/3/-1;width:calc(100% - 12px);height:calc(100% - 16px);margin-top:8px;stroke:var(--c)}
[data-choose-cards=solid] .session .card small{grid-area:4/1/5/-1;margin-top:3px;min-height:var(--sub,0px);padding:0 6px;color:var(--c);font-size:clamp(15px,calc(var(--w) * .058),22px);line-height:1.15}
/* The pill: the same place and shape on both, a tick and "yours now" on the one that is. Never a control of its own. */
[data-choose-cards=solid] .session .card .tap,[data-choose-cards=solid] .session .card .yours{position:static;transform:none;grid-area:3/1/4/-1;justify-self:stretch;display:flex;align-items:center;justify-content:center;gap:5px;
  margin:0 5px;min-height:max(var(--pill,0px),clamp(32px,calc(var(--h,300px) * .09),54px));padding:2px 4px;border:2px solid var(--c);border-radius:999px;background:var(--k);color:var(--c);font-size:clamp(17px,calc(var(--w) * .07),26px);line-height:1.1}
[data-choose-cards=solid] .session .card .tap::before,[data-choose-cards=solid] .session .card .tap::after{content:'';flex:none;border:.24em solid transparent;border-left:.36em solid var(--c);border-right:0}
[data-choose-cards=solid] .session .card .tap::after{transform:scaleX(-1)}
[data-choose-cards=solid] .session .card .yours::before{content:'';flex:none;width:.4em;height:.75em;border:solid var(--c);border-width:0 3px 3px 0;margin-right:.3em;transform:translateY(-.1em) rotate(45deg)}
/* With room at the sides, the number's column runs down the card, and another stands at its right. */
[data-choose-cards=solid] .session .card.wide{--end:var(--num);--cap:max(var(--name,0px),clamp(30px,calc(var(--h,300px) * .1),58px));border-radius:var(--round);
  background:linear-gradient(var(--back) 0 0) 0 var(--cap)/100% var(--seam) no-repeat,linear-gradient(var(--back) 0 0) var(--num) 0/var(--seam) 100% no-repeat,linear-gradient(var(--back) 0 0) calc(100% - var(--num)) 0/var(--seam) 100% no-repeat,var(--fill)}
[data-choose-cards=solid] .session .card.wide .drawing,[data-choose-cards=solid] .session .card.wide small{grid-column:2/3}
[data-choose-cards=solid] .session .card.wide .tap,[data-choose-cards=solid] .session .card.wide .yours{grid-column:2/3;margin:0 10px 0 14px;gap:10px}
/* (Wider for their height, so the words are a smaller share of their width.) */
[data-choose-cards=solid] .session .card.wide .number{font-size:clamp(16px,calc(var(--w) * .05),24px)}
[data-choose-cards=solid] .session .card.wide .label{font-size:clamp(17px,calc(var(--w) * .06),30px)}
[data-choose-cards=solid] .session .card.wide small{font-size:clamp(15px,calc(var(--w) * .045),22px)}
[data-choose-cards=solid] .session .card.wide .tap,[data-choose-cards=solid] .session .card.wide .yours{font-size:clamp(17px,calc(var(--w) * .055),26px)}
/* Drawn in one colour: the fine lines are fainter, and the G string of step 3 is not. */
[data-choose-cards=solid] .session .card .drawing :is(.strings,.frets,.fine,.dots,.pins){stroke:var(--c);opacity:.65}
[data-choose-cards=solid] .session .card .drawing .mark{stroke:var(--c)}
/* Picked before going back, and not yours: a ring round it. The keyboard's ring is outside too, on the page. */
[data-choose-cards=solid] .session .card.on{box-shadow:none}
[data-choose-cards=solid] .session .card.on:not([data-yours]){outline:3px solid var(--accent);outline-offset:2px}
[data-choose-cards=solid] .session .deck .card:focus-visible{outline:3px solid var(--good);outline-offset:2px}
@media(max-width:360px){[data-choose-cards=solid] .session .card .tap,[data-choose-cards=solid] .session .card .yours{font-size:15px}[data-choose-cards=solid] .session .card .yours{gap:5px;padding:2px 6px}}
/* Where the pill's words need the room of its two arrows (choose.ts: a 375 px phone, or wide letters). */
[data-choose-cards=solid] .session .deck.tight .card .tap::before,[data-choose-cards=solid] .session .deck.tight .card .tap::after{display:none}
`;

// src/session/views/steps.ts
var instruments = (heads3) => [...new Set(heads3.map((h) => h.instrument))], hasTunings = (heads3, instrument) => heads3.some((h) => h.instrument === instrument && (h.tunings?.length ?? 0) > 1);
function steps(heads3, saved, offer, picked) {
  let [instrument, headName] = picked, head = heads3.find((h) => h.name === headName && h.instrument === instrument), mine = saved.head !== null && saved.head.instrument === instrument;
  return [
    { ids: instruments(heads3), yours: saved.head?.instrument },
    { ids: heads3.filter((h) => h.instrument === instrument).map((h) => h.name), yours: mine ? saved.head.name : void 0 },
    { ids: offer && head?.tunings ? head.tunings : [], yours: mine && offer ? saved.tuning ?? void 0 : void 0 }
  ];
}
function count2(heads3, offer, walk) {
  let has2 = walk.at === 0 ? instruments(heads3).some((i) => hasTunings(heads3, i)) : hasTunings(heads3, walk.picked[0]);
  return offer && has2 ? 3 : 2;
}
var where = (heads3, saved, offer, walk) => Math.min(walk.at, count2(heads3, offer, walk) - 1);
function stepOf(heads3, saved, offer, walk) {
  let at = where(heads3, saved, offer, walk), of = count2(heads3, offer, walk), { ids, yours } = steps(heads3, saved, offer, walk.picked)[at], on = walk.picked[at] !== void 0 && ids.includes(walk.picked[at]) ? walk.picked[at] : yours, named3 = (card) => card.yours ? { ...card, name: `${card.name}, yours now` } : card, cards = ids.map((id) => {
    let card = { id, on: id === on, yours: id === yours };
    if (at === 0) {
      let first = heads3.find((h) => h.instrument === id), sub = stringsText(first.left.length + first.right.length);
      return { ...card, text: id, sub, name: `${id}, ${sub}`, picture: { kind: "whole", head: first } };
    }
    if (at === 1) {
      let head2 = heads3.find((h) => h.name === id), text2 = pegsText(head2);
      return { ...card, text: text2, sub: "", name: `${text2} (${/\(([^()]+)\)\s*$/.exec(id)?.[1] ?? id})`, picture: { kind: "head", head: head2 } };
    }
    let head = heads3.find((h) => h.name === walk.picked[1]), words = G_STRINGS[id] ?? { sub: "", thick: !1 };
    return { ...card, text: id, sub: words.sub, name: words.sub ? `${id}, ${words.sub}` : id, picture: { kind: "head", head, g: words.thick ? "thick" : "thin" } };
  }).map(named3);
  return { number: at + 1, of, question: QUESTIONS[at], cards, leave: at === 0 && saved.head !== null };
}
function pick(heads3, saved, offer, walk, id) {
  let at = where(heads3, saved, offer, walk);
  if (!steps(heads3, saved, offer, walk.picked)[at].ids.includes(id)) return { walk };
  let picked = [...walk.picked.slice(0, at), id], next2 = { at: at + 1, picked };
  return at + 1 < count2(heads3, offer, next2) ? { walk: next2 } : { chose: { head: picked[1], tuning: picked[2] ?? null } };
}
var back = (walk) => walk.at > 0 ? { at: walk.at - 1, picked: walk.picked } : null, CARD = 63 / 88;
function fitCards({ width, height, gap }) {
  let side2 = Math.max(0, Math.min(height * CARD, (width - gap) / 2)), stack = Math.max(0, Math.min((height - gap) / 2 * CARD, width)), stacked = stack > side2 * 1.15;
  return { stacked, width: Math.max(0, Math.floor(stacked ? stack : side2)) };
}
var TALLEST = 3.1, WIDEST = 2;
function fitColumns({ width, height, gap }) {
  let w = Math.max(0, Math.floor(Math.min((width - gap) / 2, height * WIDEST))), h = Math.max(0, Math.floor(Math.min(height, w * TALLEST)));
  return { width: w, height: h, wide: w >= 240 && w > h * 0.8 };
}

// src/session/views/choose.ts
var styles = choose_default2 + choose_solid_default;
var GAP2 = 14, COLUMN_GAP = 10, ARROW = 0.36, OUTSIDE = 10, G_STRING = 0, stopLast = null;
function el2(tag, cls, ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children), e;
}
function pictures(cards) {
  return cards.every((c) => c.picture.kind === "whole") ? sideBySide(cards.map((c) => ({ body: c.picture.head.body ?? "", head: c.picture.head }))) : cards.map(({ picture: p }) => drawing(p.head.body ?? "", p.head, { headOnly: !0, mark: p.kind === "head" && p.g ? { string: G_STRING, thick: p.g === "thick" } : null }));
}
function chooser(s, walk, act, laidOut = () => {
}) {
  let saved = { head: s.head, tuning: s.tuning }, step = stepOf(s.heads, saved, s.offerLowG, walk), here = { ...walk, at: step.number - 1 }, heading = el2("h1", "", step.question);
  heading.tabIndex = -1;
  let backButton = el2("button", "step-back", "\u2039 Back");
  backButton.setAttribute("aria-label", "Back");
  let earlier = back(here);
  backButton.onclick = () => earlier ? act.go(earlier) : act.leave();
  let dots = el2("span", "step-dots");
  dots.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= step.of; i++) dots.append(el2("i", i <= step.number ? "on" : ""));
  let where2 = el2("span", "step-count", stepText(step.number, step.of), dots), header = el2("header", "step-top", ...earlier || step.leave ? [backButton] : [], heading, where2), row2 = el2("div", "deck"), drawn2 = pictures(step.cards), dotsOf = (svg3) => /<path class="dots" d="([^"]*)"/.exec(svg3)?.[1] ?? "";
  row2.append(...step.cards.map((c, i) => {
    let card = el2("button", c.on ? "card on" : "card");
    card.setAttribute("aria-label", c.name), c.on && card.setAttribute("aria-current", "true"), card.innerHTML = drawn2[i];
    let quiet = (cls, text2) => {
      let e = el2("span", cls, text2);
      return e.setAttribute("aria-hidden", "true"), e;
    };
    return card.append(quiet("number", String(i + 1).padStart(2, "0")), el2("span", "label", c.text)), c.sub && card.append(el2("small", "", c.sub)), c.yours && (card.dataset.yours = ""), card.append(c.yours ? quiet("yours", "yours now") : quiet("tap", TAP)), card.onclick = () => {
      let next2 = pick(s.heads, saved, s.offerLowG, here, c.id);
      "chose" in next2 ? act.chose(next2.chose) : act.go(next2.walk);
    }, card;
  }));
  let layOut = () => {
    if (!row2.isConnected) return;
    let style = getComputedStyle(row2), px3 = (...names) => names.reduce((sum2, n5) => sum2 + (parseFloat(style.getPropertyValue(n5)) || 0), 0), columns = style.getPropertyValue("--chooseLayout").trim() === "columns", gap = columns ? COLUMN_GAP : GAP2, room = { width: row2.clientWidth - px3("padding-left", "padding-right"), height: row2.clientHeight - px3("padding-top", "padding-bottom"), gap }, { stacked, width, height, wide } = columns ? { stacked: !1, ...fitColumns(room) } : { ...fitCards(room), height: null, wide: !1 };
    row2.classList.toggle("stacked", stacked), row2.style.setProperty("--gap", `${gap}px`), row2.style.setProperty("--w", `${width}px`), height === null ? row2.style.removeProperty("--h") : row2.style.setProperty("--h", `${height}px`);
    for (let card of row2.children) card.classList.toggle("wide", wide);
    let parts = [["--name", ".label"], ["--sub", "small"], ["--pill", ".tap, .yours"]];
    for (let [name2] of parts) row2.style.removeProperty(name2);
    let solid = style.getPropertyValue("--chooseCards").trim() === "solid";
    if (row2.classList.add("tight"), solid && row2.classList.toggle("tight", [...row2.querySelectorAll(".tap")].some((tap) => {
      let words = document.createRange();
      words.selectNodeContents(tap);
      let s2 = getComputedStyle(tap), arrow = parseFloat(s2.fontSize) * ARROW + parseFloat(s2.columnGap) + OUTSIDE;
      return words.getClientRects().length > 1 || words.getBoundingClientRect().width + 2 * arrow > tap.clientWidth;
    })), solid) for (let [name2, what] of parts) row2.style.setProperty(name2, `${Math.max(0, ...[...row2.querySelectorAll(what)].map((e) => e.offsetHeight))}px`);
    for (let [i, svg3] of row2.querySelectorAll(".drawing").entries()) {
      let dots2 = svg3.querySelector(".dots"), all = dotsOf(drawn2[i]), r = svg3.getBoundingClientRect(), f = svg3.viewBox.baseVal;
      dots2.setAttribute("d", solid ? wholeDots(all, [f.x, f.y, f.width, f.height], { width: r.width, height: r.height, half: parseFloat(getComputedStyle(dots2).strokeWidth) / 2 }) : all);
    }
    laidOut();
  };
  stopLast?.();
  let sizes = new ResizeObserver(() => {
    row2.isConnected ? requestAnimationFrame(layOut) : stop();
  }), stop = () => {
    sizes.disconnect(), stopLast === stop && (stopLast = null);
  };
  return stopLast = stop, sizes.observe(row2), { header, element: row2, layOut, settle: (newStep) => {
    layOut(), newStep && heading.focus({ preventScroll: !0 });
  } };
}

// src/session/views/footer.ts
var SPARKLE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 3c1.4 5.4 3.6 7.6 9 9-5.4 1.4-7.6 3.6-9 9-1.4-5.4-3.6-7.6-9-9 5.4-1.4 7.6-3.6 9-9ZM19.5 1c.6 2.2 1.3 2.9 3.5 3.5-2.2.6-2.9 1.3-3.5 3.5-.6-2.2-1.3-2.9-3.5-3.5 2.2-.6 2.9-1.3 3.5-3.5ZM20.5 16.5c.4 1.5.9 2 2.4 2.4-1.5.4-2 .9-2.4 2.4-.4-1.5-.9-2-2.4-2.4 1.5-.4 2-.9 2.4-2.4Z"/></svg>';
function footer(s, tell) {
  let slot = make2("span", "settings-slot");
  slot.dataset.slot = "settings";
  let opens = (b, what, name2) => (b.dataset.keep = `about ${what}`, b.setAttribute("aria-label", name2), b.setAttribute("aria-haspopup", "dialog"), b.onclick = () => tell(what), b), readout = (what, label, value, cls) => make2("button", `readout ${cls}`, make2("span", "readout-label", label), make2("span", "readout-value", value)), sparkle = make2("span", "sparkle");
  sparkle.innerHTML = SPARKLE;
  let rewards = make2("button", "rewards soon", make2("span", "", "Rewards"), sparkle);
  return make2(
    "footer",
    "home-foot",
    opens(readout("streak", "Streak", streakText(s.streak.days), "streak"), "streak", `Streak: ${streakText(s.streak.days)}`),
    opens(readout("points", "Points", "Soon", "soon"), "points", "Points: coming soon"),
    opens(rewards, "rewards", "Rewards: coming soon"),
    slot
  );
}
var AboutPanel = class {
  box = make2("dialog", "about");
  what = null;
  closed;
  constructor(place, closed) {
    this.closed = closed, this.box.setAttribute("aria-labelledby", "about-title"), this.box.addEventListener("cancel", (e) => {
      e.preventDefault(), this.dismiss();
    }), this.box.addEventListener("close", () => {
      this.box.open || this.dismiss();
    }), this.box.onclick = (e) => {
      e.target === this.box && this.dismiss();
    }, place.append(this.box);
  }
  /** Closed by the player, and told at once: the browser's own word comes late, and a tap meanwhile would be lost. */
  dismiss() {
    let was = this.what;
    this.what = null, this.box.open && this.box.close(), was && this.closed(was);
  }
  /** As the snapshot has it. True if it closed now. */
  show({ about, streak }) {
    let was = this.what;
    if (this.what = about, !about)
      return was && this.box.close(), was !== null;
    let fresh = this.fill(about, streak);
    if (!this.box.open) this.box.showModal();
    else if (!fresh) return !1;
    return this.box.querySelector("h2").focus(), !1;
  }
  /** True if it says something else now. */
  fill(what, streak) {
    let text2 = [what, ...what === "streak" ? Object.values(streak) : []].join(" ");
    if (this.box.dataset.says === text2) return !1;
    this.box.dataset.says = text2;
    let title = make2("h2", "", { streak: "Streak", points: "Points", rewards: "Rewards" }[what]), done = make2("button", "", "Done");
    return title.id = "about-title", title.tabIndex = -1, done.onclick = () => this.dismiss(), this.box.replaceChildren(make2("div", "about-body", title, ...what === "streak" ? [make2("p", "big", streakText(streak.days)), make2("p", "", streak.reached ? goalText(streak) : todayText(streak)), make2("p", "small", streakHow(streak.goal))] : [make2("p", "big", "Coming soon")], done)), !0;
  }
};

// src/session/views/footer.css
var footer_default = `/* Home's footer (footer.ts): one footer for every look, in the shapes each already has. Upright it stays at the
   foot of the window, two by two as the mock draws it (Matt 2026-12-20: Home footer), or four across where the
   screen is wide; on its side it ends the left column, so the songs lose no room; on a phone on its side it is one low row, without
   Settings. What a look may say of it
   (home.json): readouts, the read-outs' outline (left out, the link box's: linkBox); readoutLabel, their label
   over the value or in the outline's top; streak, the streak's colour (left out, the link box's edge, with
   the label and the value in soft and ink); footStrip, the look's strip as a bar over it; footFrame, its art;
   and buttons, as for all of Home. What isn't made yet is in --off, a grey no stronger than reading it needs (shared/off-colour.ts), on the plain back, never filled,
   its outline dimmer: so it never stands out over Settings, in any look. */
.session .home-foot{grid-row:4;position:sticky;bottom:0;isolation:isolate;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;
  /* Down over the page's own 12 px at the foot, so it stays put at the page's end too. Under it, the same
     strip the Settings control keeps under itself (--safeBottom: 12 px, or the screen's own strip). */
  padding:18px 0 var(--safeBottom,12px);margin-bottom:-12px;background:var(--texture,none),var(--back)}
.session .settings-slot{display:block;min-width:0;height:var(--settingsHeight,50px)}
/* The Settings control over its place: as wide as it, at the screen's foot. */
body:has(.session.home) #gear{left:var(--seatLeft,auto);width:var(--seatWidth,auto);top:auto;bottom:var(--safeBottom);padding:0 4px}
/* The read-outs. --k is the outline, --label and --value the words. */
.session .readout{--k:var(--homeStreak,var(--homeLinkEdge,var(--edge)));--label:var(--homeStreak,var(--soft));--value:var(--homeStreak,var(--ink));--fill:var(--panel);
  position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;min-height:50px;padding:0 4px;white-space:nowrap;
  border:2px solid var(--k);border-radius:min(var(--round),12px);background:var(--fill);color:var(--value)}
.session .readout.soon{--k:color-mix(in srgb,var(--off) 60%,var(--back));--label:var(--off);--value:var(--off);--fill:var(--back)}
.session .readout-label{font-size:14px;line-height:15px;color:var(--label)}
.session .readout-value{position:relative;font-size:22px;line-height:24px;font-weight:700}
/* The label in the outline's top, which stops either side of it. */
[data-home-readout-label=border] .session .readout{--fill:var(--back);padding-top:9px}
[data-home-readout-label=border] .session .readout-label{position:absolute;top:-4px;left:50%;translate:-50% 0;padding:0 9px;background:var(--back)}
/* The outline open at the top, for the label, and at the foot, as wide as the value. */
[data-home-readouts=open] .session .readout{--fill:var(--back)}
[data-home-readouts=open] .session .readout-value::after{content:'';position:absolute;left:-4px;right:-4px;bottom:-10px;height:10px;background:var(--back)}
/* Bracket corners, glowing at half the look's glow. */
:is([data-home-readouts=brackets],[data-home-link-box=brackets]:not([data-home-readouts])) .session .readout,:is([data-home-readouts=brackets],[data-home-link-box=brackets]:not([data-home-readouts])) .about{border-color:transparent;border-radius:0}
:is([data-home-readouts=brackets],[data-home-link-box=brackets]:not([data-home-readouts])) .session .readout::before,:is([data-home-readouts=brackets],[data-home-link-box=brackets]:not([data-home-readouts])) .about::before{content:'';position:absolute;inset:-2px;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 0 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/2px 12px no-repeat;filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--k))}
/* Cut corners: the edge drawn, the fill cut the same under it. */
:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .session .readout,:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .about{border-color:transparent;border-radius:0;background:none}
:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .session .readout::before,:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .about::before{content:'';position:absolute;inset:-2px;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 8px 0/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--k) 0 0) 8px 100%/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--k) 0 0) 0 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(var(--k) 0 0) 100% 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 0 0/8px 8px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 100% 0/8px 8px no-repeat,linear-gradient(to top right,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 0 100%/8px 8px no-repeat,linear-gradient(to top left,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 100% 100%/8px 8px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .5) color-mix(in srgb,var(--k) 50%,transparent))}
:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .session .readout::after,:is([data-home-readouts=cut],[data-home-link-box=cut]:not([data-home-readouts])) .about::after{content:'';position:absolute;inset:-2px;z-index:-2;pointer-events:none;
  clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);background:var(--fill)}
/* What isn't made yet doesn't glow. */
.session .home-foot .readout.soon::before{filter:none}
/* Rewards: Home's button kind, in grey; the type and height of Change, Tune and Settings. */
.session .home-foot .rewards{--c:var(--off);--k:color-mix(in srgb,var(--off) 60%,var(--back));display:flex;align-items:center;justify-content:center;gap:7px;min-width:0;min-height:50px;padding:0 4px;font:600 17px/1.15 var(--font);
  text-transform:inherit;white-space:nowrap;border-color:var(--k);background:var(--back);color:var(--c)}
.session .sparkle{flex:none;display:block;width:20px;height:20px}
.session .sparkle svg{display:block;width:100%;height:100%;fill:currentColor}
[data-home-buttons=brackets] .session .home-foot .rewards,[data-home-buttons=cut] .session .home-foot .rewards{position:relative;isolation:isolate;border:0;border-radius:0}
[data-home-buttons=brackets] .session .home-foot .rewards::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 0 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/2px 12px no-repeat}
[data-home-buttons=cut] .session .home-foot .rewards{background:none}
[data-home-buttons=cut] .session .home-foot .rewards::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 6px 0/calc(100% - 2 * 6px) 2px no-repeat,linear-gradient(var(--k) 0 0) 6px 100%/calc(100% - 2 * 6px) 2px no-repeat,linear-gradient(var(--k) 0 0) 0 6px/2px calc(100% - 2 * 6px) no-repeat,linear-gradient(var(--k) 0 0) 100% 6px/2px calc(100% - 2 * 6px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 0 0/6px 6px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 100% 0/6px 6px no-repeat,linear-gradient(to top right,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 0 100%/6px 6px no-repeat,linear-gradient(to top left,transparent 50%,var(--k) 50% calc(50% + 2px),transparent 0) 100% 100%/6px 6px no-repeat}
/* The look's strip as a bar over the footer; room at the left for the look's rail, as the rest of Home has. */
[data-home-foot-strip=strip] .session .home-foot::before{content:'';position:absolute;top:4px;left:0;right:0;height:6px;background:var(--homeStrip,var(--strip))}
@media(orientation:portrait),(max-width:599px),(min-height:501px){
  /* A little more room over the bar, so a song cut off above it doesn't touch it. */
  [data-home-foot-strip=strip] .session .home-foot{padding-top:22px}
  [data-home-foot-strip=strip] .session .home-foot::before{top:8px}
}
[data-home-room=indent] .session .home-foot{padding-left:35px}
[data-home-room=indent] .session .home-foot::before{left:35px}
@media(orientation:portrait) and (min-width:600px),(orientation:landscape) and (min-width:480px) and (max-width:599px){.session .home-foot{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(orientation:landscape) and (min-width:600px){
  .session.home>.home-foot{grid-column:1;background:none}
  /* Its art stops at the column's end (home-art.ts gives it the page's edge). */
  .session .home-foot>[inert]{right:0!important}
}
/* A phone on its side has no height for both rows: with them, the link box would scroll out of sight, and all but
   the songs stay in view there (Matt 2026-12-19). So the streak, the points and Rewards share one low row, and
   Settings is at the heading row's right end, as on every other screen (2026-12-21, for Matt to see). */
@media(orientation:landscape) and (min-width:600px) and (max-height:500px){
  .session .home-foot{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding-top:16px}
  .session .readout,.session .home-foot .rewards{min-height:44px;padding:0 2px}
  .session .readout-label{font-size:13px;line-height:14px}
  .session .readout-value{font-size:17px;line-height:21px}
  .session .sparkle{display:none}
  .session .settings-slot{position:fixed;top:12px;right:max(16px,env(safe-area-inset-right));width:var(--settingsWidth,48px)}
  body:has(.session.home) #gear{left:auto;right:max(16px,env(safe-area-inset-right));width:auto;top:12px;bottom:auto;padding:0 16px}
  .session.home>header{padding-right:calc(var(--settingsWidth,48px) + 12px)}
}
@media(orientation:landscape) and (min-width:600px) and (max-width:799px) and (max-height:500px){.session .readout-value{font-size:14px}.session .home-foot .rewards{font-size:15px}}
/* The panel a tap opens, in the read-outs' shape; Done as every main button. */
.about{--k:var(--homeLinkEdge,var(--edge));--fill:var(--panel);width:min(360px,calc(100vw - 32px));padding:0;overflow:visible;border:2px solid var(--k);border-radius:var(--round);background:var(--fill);color:var(--ink);
  font:18px/1.35 var(--font);text-transform:var(--homeLetters,var(--letters))}
.about::backdrop{background:color-mix(in srgb,var(--back) 75%,transparent)}
.about-body{display:grid;gap:10px;justify-items:center;padding:20px 20px 18px;text-align:center}
.about h2,.about p{margin:0}
.about h2{font-size:20px;line-height:1.2;color:var(--soft)}
.about h2:focus-visible{outline:none}
.about .big{font-size:34px;line-height:1.15;font-weight:700}
.about .small{font-size:16px;color:var(--soft)}
.about button{margin-top:6px;min-width:120px;min-height:50px;padding:0 26px;font:600 20px var(--font);text-transform:inherit;border:0;border-radius:var(--pressRound);background:var(--accent);color:var(--noteInk)}
.about button:focus-visible{outline:3px solid var(--good);outline-offset:2px}
/* A blend round the streak where it is a plain box, and round the panel a tap opens (theme.json edges boxes): over the whole
   box, and inside its edge its own fill. */
[data-edges-boxes=blend]:is([data-home-readouts=plain],:not([data-home-readouts]):is(:not([data-home-link-box]),[data-home-link-box=plain])) .session .readout.streak,[data-edges-boxes=blend]:is([data-home-readouts=plain],:not([data-home-readouts]):is(:not([data-home-link-box]),[data-home-link-box=plain])) .about{border-color:transparent;background:linear-gradient(var(--fill) 0 0) padding-box,var(--edgesBoxesLine) border-box}
`;

// src/session/views/home.ts
var homeRows = (songs, previewing = null) => songs.map((x) => ({ id: x.id, title: x.title, line: songLine(x), removable: !x.builtIn, listening: x.id === previewing })), carryOnLine = (x) => x.best ? bestText(x.best) : "", rowNumber = (i) => String(i + 1).padStart(2, "0"), HOLD = 600, DRIFT = 10;
function el3(tag, cls = "", ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children.filter((c) => c !== null && c !== !1 && c !== void 0 && c !== "")), e;
}
function headIcon(head) {
  let box2 = el3("span", "head-icon");
  return box2.innerHTML = drawing("", head, { headOnly: !0 }), box2;
}
var line2 = (text2) => text2 && el3("span", "progress", ...text2.split(" \xB7 ").flatMap((part2, i, all) => [i ? " " : "", el3("span", "", i < all.length - 1 ? `${part2} \xB7` : part2)])), PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5v17L21 12Z"/></svg>', SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 9h4l5.5-4.5v15L7 15H3Z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="5" width="14" height="14" rx="1.5"/></svg>';
function carryOnCard(x, play) {
  let sign = el3("span", "play-sign");
  sign.innerHTML = PLAY;
  let b = el3("button", "carry-on", sign, el3("span", "words", el3("span", "title", `Carry on with ${x.title}`), line2(carryOnLine(x))));
  return b.dataset.keep = "carry-on", b.onclick = () => play(x.id), b;
}
function songList(rows, actions) {
  return el3("ul", "songs", ...rows.map((r, i) => songRow(r, i, actions)));
}
function songPanel(list3) {
  let elbow2 = el3("span", "cap-elbow");
  elbow2.setAttribute("aria-hidden", "true");
  let cap = el3("div", "song-cap", elbow2, el3("span", "cap-tap", "Tap song to practice"), el3("span", "cap-preview", "Preview")), foot = el3("div", "song-foot", el3("span", "foot-elbow"), el3("span", "foot-strip"));
  return foot.setAttribute("aria-hidden", "true"), el3("div", "song-panel", cap, list3, foot);
}
function listenButton(r, { listen, stopListening }) {
  let b = el3("button", r.listening ? "listen stop" : "listen");
  return b.innerHTML = r.listening ? STOP : SPEAKER, b.setAttribute("aria-label", listenName(r.title, r.listening)), b.dataset.keep = `listen ${r.id}`, b.onclick = () => {
    r.listening ? stopListening() : listen(r.id);
  }, b;
}
function songRow(r, i, actions) {
  let { play, remove, ask } = actions, number = el3("span", "number", rowNumber(i));
  number.setAttribute("aria-hidden", "true");
  let li = el3("li"), open = el3("button", "song", number, el3("b", "", r.title), line2(r.line)), hear = listenButton(r, actions);
  open.dataset.keep = `song ${r.id}`;
  let held = !1;
  open.onclick = () => {
    held ? held = !1 : play(r.id);
  }, li.append(open);
  let offer = r.removable && el3("button", "offer-remove", "Remove"), asking2 = () => {
    offer && actions.asking !== r.id && ask(r.id);
  };
  if (offer && actions.asking === r.id) {
    li.classList.add("asking");
    let pressed = !1, counts = (e) => pressed || e.detail === 0, yes = el3("button", "remove", "Remove"), no = el3("button", "", "Cancel");
    yes.setAttribute("aria-label", `Remove ${r.title}`), yes.dataset.keep = `remove ${r.id}`, no.dataset.keep = `cancel ${r.id}`, yes.onclick = (e) => {
      counts(e) && remove(r.id);
    }, no.onclick = (e) => {
      counts(e) && ask(null);
    };
    let box2 = el3("div", "confirm", el3("span", "", `Remove ${r.title}?`), yes, no);
    return box2.addEventListener("pointerdown", () => {
      pressed = !0;
    }), box2.addEventListener("keydown", (e) => {
      e.key === "Escape" && ask(null);
    }), li.replaceChildren(box2), li;
  }
  offer && (offer.setAttribute("aria-label", `Remove ${r.title}`), offer.dataset.keep = `offer ${r.id}`, offer.onclick = asking2, li.append(offer)), li.append(hear);
  let timer, from = { x: 0, y: 0 }, stop = () => clearTimeout(timer);
  open.addEventListener("pointerdown", (e) => {
    held = !1, stop(), e.button === 0 && (from = { x: e.clientX, y: e.clientY }, timer = setTimeout(() => {
      held = !0, asking2();
    }, HOLD));
  }), open.addEventListener("pointermove", (e) => {
    Math.hypot(e.clientX - from.x, e.clientY - from.y) > DRIFT && stop();
  });
  for (let name2 of ["pointerup", "pointercancel", "pointerleave"]) open.addEventListener(name2, stop);
  return open.addEventListener("contextmenu", (e) => {
    e.preventDefault(), stop(), held = !0, asking2();
  }), li;
}
function addBox(add2) {
  let link = el3("textarea"), id = "add-link";
  link.id = id, link.dataset.keep = "add-link", link.rows = 1, link.required = !0, link.inputMode = "url", link.autocomplete = "off", link.spellcheck = !1, link.setAttribute("autocapitalize", "off");
  let label = el3("label", "", "Add a song or look from a link");
  label.htmlFor = id;
  let how = el3("a", "how", "How to add");
  how.href = "song-links.txt", how.target = "_blank", how.rel = "noopener";
  let form = el3("form", "add", label, link, el3("button", "", "Add"), how), grow = () => {
    link.style.height = "", link.scrollHeight > link.clientHeight && (link.style.height = `${link.scrollHeight + link.offsetHeight - link.clientHeight}px`);
  };
  return link.addEventListener("input", grow), link.addEventListener("keydown", (e) => {
    e.key === "Enter" && !e.shiftKey && !e.isComposing && (e.preventDefault(), form.requestSubmit());
  }), form.onsubmit = (e) => {
    e.preventDefault(), add2(link.value);
  }, form;
}
var whole = (name2) => name2.split(/(\([^)]*\))/).filter(Boolean).map((p) => p.startsWith("(") ? make2("span", "whole", p) : p);
function homeScreen(s, act) {
  let go = (name2) => ({ name: name2, data: {} }), play = (song) => act.send({ name: "play", data: { song } });
  return [
    make2(
      "header",
      "home-top",
      s.head && headIcon(s.head),
      make2("h1", "", ...whole(headTitle(s))),
      make2("div", "head-buttons", act.button("Change", go("change"), "quiet"), act.button("Tune", go("tune"), "tune"))
    ),
    s.notSaved && make2("p", "warning", "That change couldn't be saved on this device."),
    make2(
      "div",
      "home",
      make2(
        "div",
        "start",
        s.carryOn && carryOnCard(s.carryOn, play),
        addBox((text2) => act.send({ name: "link", data: { text: text2 } }))
      ),
      songPanel(songList(homeRows(s.songs, s.previewing), {
        play,
        remove: act.remove,
        asking: act.asking,
        ask: act.ask,
        listen: (song) => act.send({ name: "listen", data: { song } }),
        stopListening: () => act.send(go("stopListening"))
      }))
    ),
    footer(s, act.tell)
  ];
}

// src/session/views/home.css
var home_default5 = `/* Home, as in the mock-ups: the headstock at the top, with Change and Tune; Carry on, the link box and
   the songs; the footer (footer.css). Upright, one column, and the whole page scrolls, heading and all (H.all.11);
   only the footer stays, at the bottom of the window, opaque, so nothing shows under it. On its side,
   Carry on, the link box and under them the footer on the left, and the songs on the right down to the
   page's end; Carry on with the link box, and the songs, each scroll alone. */
.session.home{max-width:1180px;min-height:calc(100dvh - 24px);padding-bottom:0;display:grid;column-gap:12px;
  grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto 1fr auto;text-transform:var(--homeLetters,var(--letters))}
.session.home>*{grid-column:1/-1}
.session.home>header{grid-row:1}.session.home>.warning{grid-row:2}.session.home>.home{grid-row:3}
/* Change and Tune on the name's line when the name fits beside them, else wrapped under it together,
   Change at the left end and Tune at the right (D9). The name takes almost all of its line's free room
   (1000 to 1), so the pair stays together beside it; alone on a line, the pair has it all. The name is
   never wider than the room beside the head picture (34 px and a 16 px gap), so it wraps beside it. */
.session .home-top h1{flex:1000 1 auto;max-width:calc(100% - 50px)}
.session h1 .whole{white-space:nowrap}
.session .home-top .head-buttons{flex:1 0 auto;display:flex;justify-content:space-between;gap:12px}
.session .home-top button{min-height:50px}
.session .home-top .quiet{min-height:44px}
.session .head-icon{flex:none;display:block;width:34px;height:48px}
.session .head-icon svg{display:block;width:100%;height:100%;stroke:var(--line);stroke-width:1.5px}
.session .home{display:grid;gap:12px;align-content:start;grid-template-columns:minmax(0,1fr);margin-top:12px}
.session .start{display:flex;flex-direction:column;gap:12px}
.session .carry-on{display:flex;align-items:center;gap:16px;min-height:96px;padding:12px 18px;text-align:start;
  border-radius:var(--round);border:3px solid var(--accent);background:var(--panel);box-shadow:0 0 var(--glow) var(--accent)}
.session .play-sign{flex:none;display:grid;place-items:center;width:58px;height:58px;border-radius:50%;background:var(--accent)}
.session .play-sign svg{width:26px;height:26px;margin-left:4px;fill:var(--noteInk)}
.session .carry-on .words{display:grid;gap:2px;min-width:0}
.session .carry-on .title{font-size:24px;line-height:1.15;overflow-wrap:anywhere}
.session .progress{font-size:17px;font-weight:400;color:var(--soft)}
/* A line breaks only between its parts. */
/* Each part of a detail line kept whole on a line where it fits; a part wider than its column wraps inside itself. */
.session .progress span{display:inline-block;max-width:100%;white-space:normal}
.session .songs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
/* Held to remove, so a long press mustn't select the title or open the phone's own menu. */
.session .songs li{position:relative;display:flex;flex:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
/* The right end is kept for the listen button. */
.session .song{flex:1;min-width:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 0;min-height:64px;padding:10px 48px 10px 18px;text-align:start;
  border-radius:var(--round);border:2px solid var(--edge);background:var(--panel)}
.session .song b{font-size:22px;line-height:1.2;overflow-wrap:anywhere}
.session .song .progress{font-size:16px}
.session .song>:not(.number){grid-column:2}
/* Each row's number (rules.md X8): drawn, never spoken; shown only when the look asks (home.json number). */
.session .song .number{display:none;grid-row:1/span 2;align-self:center;margin-right:14px;font-size:17px;font-weight:600}
[data-home-number=plain] .session .song .number{display:block}
[data-home-number=brackets] .session .song .number{display:block}
[data-home-number=brackets] .session .song .number{padding:2px 7px;
  background:linear-gradient(currentColor 0 0) 0 0/2px 100% no-repeat,linear-gradient(currentColor 0 0) 0 0/6px 2px no-repeat,
    linear-gradient(currentColor 0 0) 0 100%/6px 2px no-repeat,linear-gradient(currentColor 0 0) 100% 0/2px 100% no-repeat,
    linear-gradient(currentColor 0 0) 100% 0/6px 2px no-repeat,linear-gradient(currentColor 0 0) 100% 100%/6px 2px no-repeat}
/* The speaker at a row's right end, the row's full height: hear the song first. A stop sign while it plays. */
.session .songs .listen{position:absolute;right:2px;top:2px;bottom:2px;width:46px;min-height:0;padding:0;display:grid;place-items:center;
  border:0;border-radius:var(--round);background:none;color:var(--accent)}
.session .listen svg{width:24px;height:24px;fill:currentColor}
/* Seen only while it has focus, at the row's right end. */
.session .offer-remove{position:absolute;right:8px;top:50%;translate:0 -50%;min-height:46px;padding:0 16px;font-size:18px;background:var(--panel)}
.session .offer-remove:not(:focus){clip-path:inset(50%);pointer-events:none}
.session .confirm{flex:1;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;min-height:64px;padding:6px 10px 8px 20px;
  border-radius:var(--round);border:2px solid var(--sharp);background:var(--panel)}
.session .confirm span{flex:1 1 100%;font-size:18px;line-height:1.2;overflow-wrap:anywhere}
.session .confirm button{min-height:46px;padding:0 16px;font-size:19px}
.session .confirm .remove{border-color:var(--sharp)}
.session .add{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;margin:0;padding:8px 16px 2px;
  border-radius:var(--round);border:2px solid var(--edge);background:var(--panel)}
.session .add label{grid-column:1/-1;color:var(--soft);font-size:17px}
.session .add textarea{display:block;width:100%;min-height:50px;max-height:136px;padding:11px 14px;resize:none;overflow-y:auto;
  font:19px/1.3 var(--font);border-radius:var(--round);border:2px solid var(--faint);background:var(--back);color:var(--ink)}
/* A small phone on its side has no height for a second line of it (Terminal's wide capitals). */
@media(orientation:landscape) and (min-width:600px) and (max-width:820px) and (max-height:390px){.session .add label{font-size:15px}}
.session .add button{min-height:50px;align-self:start}
.session .add .how{grid-column:1/-1;justify-self:start;display:inline-flex;align-items:center;min-height:44px;font-size:16px;color:var(--soft)}
@media(orientation:landscape) and (min-width:600px){
  /* Each side scrolls, not the whole. */
  .session.home{height:calc(100dvh - 24px);min-height:0;grid-template-columns:minmax(0,5fr) minmax(0,6fr);grid-template-rows:auto auto minmax(0,1fr) auto}
  /* Its parts are the page's own: the footer goes under the left one, beside the songs. */
  .session .home{display:contents}
  .session .start{grid-column:1;grid-row:3}
  .session .song-panel{grid-column:2;grid-row:3/span 2;margin-top:8px}
  /* Each side scrolls on its own if it must, with room for the glow and the focus ring. */
  .session .start,.session .songs{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:8px;margin:-8px}
  .session .start{margin:0 -8px}
  .session .carry-on{flex:none}
  .session .carry-on .title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
  .session .add{flex:none}
}
/* A phone on its side has the footer under them: Carry on and the link box lower, so all of them stay in sight
   (Matt 2026-12-19). */
@media(orientation:landscape) and (min-width:600px) and (max-height:500px){
  .session .start{gap:6px;padding-bottom:4px}
  .session .carry-on{min-height:72px;padding:4px 18px}
  .session .play-sign{width:50px;height:50px}
  .session .add{padding-top:0;padding-bottom:0;row-gap:0}
  .session .add label{padding-top:4px;font-size:15px;line-height:1.3}
}
/* A low one: closer still. */
@media(orientation:landscape) and (min-width:600px) and (max-height:380px){
  .session .start{gap:4px;padding-bottom:2px}
  .session .carry-on{min-height:64px;padding:0 18px}
  .session .add label{padding-top:1px;line-height:1.3}
  .session .add textarea,.session .add button{min-height:44px}
  .session .add textarea{padding-top:8px;padding-bottom:8px}
}
/* A narrow one, where a look's wide letters put Change and Tune on a second line: How to add beside the link
   box's label, which takes two lines there. */
@media(orientation:landscape) and (min-width:600px) and (max-width:799px) and (max-height:500px){
  .session .start{gap:4px;padding-bottom:2px}
  .session .carry-on{min-height:52px;padding:0 14px}
  .session .carry-on .title{font-size:20px;line-height:1.1}
  .session .play-sign{width:44px;height:44px}
  .session .add{padding-bottom:4px}
  .session.home .start .add label{grid-column:1;grid-row:1;padding-top:0;font-size:12px;line-height:1.15;letter-spacing:normal}
  .session.home .start .add .how{grid-column:2;grid-row:1;justify-self:end;white-space:nowrap;font-size:14px}
  [data-home-link-box=brackets] .session.home .start .add label,[data-home-link-box=brackets] .session.home .start .add .how{padding:0 5px}
}
/* On a big screen, Carry on is bigger too. */
@media(orientation:landscape) and (min-height:600px){
  /* The disc 55 to 60% of the card's height (H.all.7). */
  .session .carry-on{min-height:144px;padding:20px 26px;gap:24px}
  .session .play-sign{width:84px;height:84px}
  .session .play-sign svg{width:36px;height:36px}
  .session .carry-on .title{font-size:30px}
  .session .carry-on .progress{font-size:20px}
}
/* Each look's own shapes for Home's parts (rules.md H.c, H.t, H.n), chosen in looks/<look>/home.json:
   kinds as data-home-<kind> (set by wear(); left out, today's), colours as the roles --home<Part>. */
.session .home-top{background:var(--homeStrip,var(--strip)) 0 100%/100% 5px no-repeat}
.session .home-top h1{color:var(--title);text-shadow:0 0 var(--glow) var(--titleGlow);letter-spacing:var(--homeNameSpacing,normal)}
.session .carry-on{--edging:var(--homeCarryOnEdge,var(--accent));border-color:var(--edging);box-shadow:0 0 var(--glow) var(--edging)}
.session .carry-on .title{color:var(--homeCarryOnTitle,inherit)}
.session .add{border-color:var(--homeLinkEdge,var(--edge))}
.session .add label{color:var(--homeLinkLabel,var(--soft))}
.session .song b{color:var(--homeRowTitle,inherit)}
.session .song .progress{color:var(--homeRowDetail,var(--soft))}
.session .songs li{--row:var(--homeRow,var(--edge))}
/* The rows' colours in turn, starting again after the fifth (Console: rules.md X2). */
.session .songs li:nth-child(5n+2){--row:var(--homeRow2,var(--homeRow,var(--edge)))}
.session .songs li:nth-child(5n+3){--row:var(--homeRow3,var(--homeRow,var(--edge)))}
.session .songs li:nth-child(5n+4){--row:var(--homeRow4,var(--homeRow,var(--edge)))}
.session .songs li:nth-child(5n+5){--row:var(--homeRow5,var(--homeRow,var(--edge)))}
.session .home-top .quiet{--c:var(--homeChange,var(--faint))}
.session .home-top .tune{--c:var(--homeTune,var(--faint))}
.session .add button{--c:var(--homeAdd,var(--faint))}
/* Buttons: filled pills in their colour, with the buttons' ink. */
[data-home-buttons=filled] .session .home-top button,[data-home-buttons=filled] .session .add button{background:var(--c);border-color:var(--c);color:var(--buttonInk)}
/* Buttons: bracket corners in their colour, a faint tint of it inside. */
[data-home-buttons=brackets] .session .home-top button,[data-home-buttons=brackets] .session .add button{--k:var(--c);border:0;border-radius:0;color:var(--c);
  font-size:20px;font-weight:700;background:color-mix(in srgb,var(--c) 10%,transparent)}
/* Buttons: cut corners, the edge in their colour; drawn behind the button, so the focus ring is never clipped. */
[data-home-buttons=cut] .session .home-top button,[data-home-buttons=cut] .session .add button{position:relative;isolation:isolate;border:0;border-radius:0;background:none;color:var(--c)}
/* Rows: a cap at the left in the row's colour with the number at its foot; the panel tinted towards it;
   the right end a block of it holding the play sign (Console). */
[data-home-rows=capped] .session .song{border:0;overflow:hidden;padding:10px 72px 10px 0;background:color-mix(in srgb,var(--row) 16%,var(--back))}
[data-home-rows=capped] .session .song .number{display:flex;align-self:stretch;align-items:flex-end;justify-content:center;min-width:34px;margin:-10px 16px -10px 0;
  padding:0 6px 8px;background:var(--row);color:var(--buttonInk)}
[data-home-rows=capped] .session .song .progress{color:var(--row)}
[data-home-rows=capped] .session .songs .listen{right:0;top:0;bottom:0;width:62px;border-radius:0 var(--round) var(--round) 0;background:var(--row);color:var(--buttonInk)}
/* Rows: bracket corners in the row's colour on the panel (Terminal). */
[data-home-rows=brackets] .session .song{--k:var(--row);border:0;border-radius:0;background:var(--panel)}
/* Rows: cut corners edged in the row's colour on the panel; the right end an angled tab (Neon). */
[data-home-rows=cut] .session .song{position:relative;isolation:isolate;border:0;border-radius:0;background:none;padding-right:66px}
[data-home-rows=cut] .session .songs .listen{isolation:isolate;right:4px;top:4px;bottom:4px;width:58px;border-radius:0}
[data-home-rows=cut] .session .songs .listen::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  clip-path:polygon(16px 0,calc(100% - 5px) 0,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,0 100%);background:color-mix(in srgb,var(--row) 22%,var(--panel))}
/* Carry on: cut corners, an edge in its colour with the accent's brackets, glowing (Neon; drawn below). */
[data-home-carry-on=cut] .session .carry-on{position:relative;isolation:isolate;border:0;border-radius:0;background:none;box-shadow:none}
/* Carry on's play sign: a ring, not a disc (Neon). */
[data-home-play-sign=hollow] .session .play-sign{background:none;border:3px solid var(--edging)}
[data-home-play-sign=hollow] .session .play-sign svg{fill:var(--edging)}
/* The link box: bracket corners only; its label and How to add between drawn brackets (Terminal). */
[data-home-link-box=brackets] .session .add{--k:var(--homeLinkEdge);border:0;border-radius:0;background:var(--panel)}
[data-home-link-box=brackets] .session .add textarea{border-color:var(--edge);border-radius:2px}
[data-home-link-box=brackets] .session .add label,[data-home-link-box=brackets] .session .add .how{justify-self:start;padding:0 10px;
  background:linear-gradient(currentColor 0 0) 0 0/2px 100% no-repeat,linear-gradient(currentColor 0 0) 0 0/6px 2px no-repeat,
    linear-gradient(currentColor 0 0) 0 100%/6px 2px no-repeat,linear-gradient(currentColor 0 0) 100% 0/2px 100% no-repeat,
    linear-gradient(currentColor 0 0) 100% 0/6px 2px no-repeat,linear-gradient(currentColor 0 0) 100% 100%/6px 2px no-repeat}
/* The link box: cut corners edged in its colour; a small wide-spaced label; How to add with a drawn chevron (Neon). */
[data-home-link-box=cut] .session .add{position:relative;isolation:isolate;border:0;border-radius:0;background:none}
[data-home-link-box=cut] .session .add label{font-size:15px;letter-spacing:.12em}
[data-home-link-box=cut] .session .add .how::after{content:'';width:7px;height:7px;margin-left:8px;border:solid currentColor;border-width:2px 2px 0 0;rotate:45deg}
/* The name between drawn brackets (Terminal). */
[data-home-name=brackets] .session .home-top h1{padding:2px 16px;
  background:linear-gradient(currentColor 0 0) 0 0/3px 100% no-repeat,linear-gradient(currentColor 0 0) 0 0/9px 3px no-repeat,
    linear-gradient(currentColor 0 0) 0 100%/9px 3px no-repeat,linear-gradient(currentColor 0 0) 100% 0/3px 100% no-repeat,
    linear-gradient(currentColor 0 0) 100% 0/9px 3px no-repeat,linear-gradient(currentColor 0 0) 100% 100%/9px 3px no-repeat}
/* Room at the left for the look's rail (home.room, rules.md H.c.1): the heading, Carry on, the link box and
   the foot move right; the songs don't (their caps line up with the rail). The rail is drawn by the
   look's frame (home.frame), 8% of the width, at most 48 px; the room is that, less the page's edge it
   already has. */
[data-home-room=indent] .session.home>header,[data-home-room=indent] .session .start,[data-home-room=indent] .session .home-foot{padding-left:35px}
/* On its side the column keeps 8 px round its parts for the focus ring and glow (margin -8 px): the room is that much more. */
@media(orientation:landscape) and (min-width:600px){[data-home-room=indent] .session .start{padding-left:43px}}
/* The question about removing a song wears the look's row shape, edged in sharp (rules.md D11). */
.session .confirm{--row:var(--sharp)}
[data-home-rows=capped] .session .confirm{border:0;padding-left:52px;background:linear-gradient(var(--row) 0 0) 0 0/34px 100% no-repeat,color-mix(in srgb,var(--row) 16%,var(--back))}
[data-home-rows=brackets] .session .confirm{border:0;border-radius:0;
  background:linear-gradient(var(--row) 0 0) 0 0/14px 2px no-repeat,linear-gradient(var(--row) 0 0) 0 0/2px 14px no-repeat,
    linear-gradient(var(--row) 0 0) 100% 0/14px 2px no-repeat,linear-gradient(var(--row) 0 0) 100% 0/2px 14px no-repeat,
    linear-gradient(var(--row) 0 0) 0 100%/14px 2px no-repeat,linear-gradient(var(--row) 0 0) 0 100%/2px 14px no-repeat,
    linear-gradient(var(--row) 0 0) 100% 100%/14px 2px no-repeat,linear-gradient(var(--row) 0 0) 100% 100%/2px 14px no-repeat,var(--panel)}
[data-home-rows=cut] .session .confirm{position:relative;isolation:isolate;border:0;border-radius:0;background:none}
/* Console as the mock draws it (home-compare/console.md, Matt 2026-12-19). The rail (home.frame) is one
   column, x 16 to 38, of C brackets whose arms the cards' top and bottom outlines carry on: the cards have
   no left outline, and start 2 px after the arms. The strip is the heading bracket's bottom arm carried on,
   7 px thick. Sections 15 px apart upright (on its side there isn't the room). */
[data-home-room=indent] .session .carry-on,[data-home-room=indent] .session .add{border-width:3px 3px 3px 0;border-top-left-radius:0;border-bottom-left-radius:0}
[data-home-room=indent] .session .carry-on{box-shadow:none}
/* The link box's outline is 3 px, not 2: 2 px less padding keeps its height. */
@media(min-height:501px){[data-home-room=indent] .session .add{padding-top:6px}}
[data-home-room=indent] .session.home>header{padding-left:41px}
[data-home-room=indent] .session .home-top{background-position:36px 100%;background-size:calc(100% - 36px) 7px}
/* The head picture as amber line art, as in the mock. */
[data-home-room=indent] .session .head-icon svg *{fill:none;stroke:var(--accent)}
[data-home-room=indent] .session .add label{font-weight:700}
@media(orientation:portrait){[data-home-room=indent] .session .home{gap:15px;margin-top:15px}[data-home-room=indent] .session .start{gap:15px}}
/* Capped rows: the cap in the rail's column, 22 px, then 6 px of the background; the titles after the
   first row's in button3 (H.c.8); the right end an open ring in the row's colour holding a D-shaped play pill. */
[data-home-rows=capped] .session .song .number{box-sizing:border-box;width:28px;min-width:0;padding:0 0 8px;margin-right:16px;border-right:6px solid var(--back)}
[data-home-rows=capped] .session .songs li:not(:nth-child(5n+1)) .song b{color:var(--button3)}
[data-home-rows=capped] .session .songs .listen{isolation:isolate;width:55px;background:none;border:4px solid var(--row);border-left:0;border-radius:0 14px 14px 0}
[data-home-rows=capped] .session .songs .listen::before{content:'';position:absolute;left:0;top:50%;translate:0 -50%;z-index:-1;width:42px;height:55%;
  border-radius:0 999px 999px 0;background:var(--row)}
/* Terminal's bracket corners (H.t.4, as the mock draws them): 2 px, arms 12 px, in --k, glowing at half the
   look's glow, on a layer under the words. */
[data-home-buttons=brackets] .session .home-top button,[data-home-buttons=brackets] .session .add button{position:relative;isolation:isolate}
[data-home-buttons=brackets] .session .home-top button::before,[data-home-buttons=brackets] .session .add button::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 0 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/2px 12px no-repeat;filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--k))}
[data-home-rows=brackets] .session .song{position:relative;isolation:isolate}
[data-home-rows=brackets] .session .song::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 0 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/2px 12px no-repeat;filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--k))}
[data-home-link-box=brackets] .session .add{position:relative;isolation:isolate}
[data-home-link-box=brackets] .session .add::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--k) 0 0) 0 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 0/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 0 100%/2px 12px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/12px 2px no-repeat,linear-gradient(var(--k) 0 0) 100% 100%/2px 12px no-repeat;filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--k))}
/* Terminal's heading: one bracket pair round the head picture and the name, the closing one hugging the name. */
[data-home-name=brackets] .session .home-top .head-icon{box-sizing:border-box;width:46px;height:44px;padding-left:12px;color:var(--title);
  background:linear-gradient(currentColor 0 0) 0 0/3px 100% no-repeat,linear-gradient(currentColor 0 0) 0 0/9px 3px no-repeat,linear-gradient(currentColor 0 0) 0 100%/9px 3px no-repeat}
[data-home-name=brackets] .session .home-top .head-icon svg{stroke:var(--title)}
[data-home-name=brackets] .session .home-top h1{flex:0 1 auto;margin-right:auto;box-sizing:border-box;min-height:44px;max-width:calc(100% - 62px);padding:2px 12px 2px 0;
  background:linear-gradient(currentColor 0 0) 100% 0/3px 100% no-repeat,linear-gradient(currentColor 0 0) 100% 0/9px 3px no-repeat,linear-gradient(currentColor 0 0) 100% 100%/9px 3px no-repeat}
/* Neon's outlines as the mock draws them (neon.md 1, 2, 5): all four corners cut, the edge drawn (not clipped,
   so it can glow) on ::before, glowing in its own colour; the fill on ::after, cut the same. Carry on has one
   edge in its colour and the accent's brackets at its top left and bottom right (H.n.3 read against the mock). */
[data-home-buttons=cut] .session .home-top button::before,[data-home-buttons=cut] .session .add button::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--c) 0 0) 6px 0/calc(100% - 2 * 6px) 2px no-repeat,linear-gradient(var(--c) 0 0) 6px 100%/calc(100% - 2 * 6px) 2px no-repeat,linear-gradient(var(--c) 0 0) 0 6px/2px calc(100% - 2 * 6px) no-repeat,linear-gradient(var(--c) 0 0) 100% 6px/2px calc(100% - 2 * 6px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--c) 50% calc(50% + 2px),transparent 0) 0 0/6px 6px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--c) 50% calc(50% + 2px),transparent 0) 100% 0/6px 6px no-repeat,linear-gradient(to top right,transparent 50%,var(--c) 50% calc(50% + 2px),transparent 0) 0 100%/6px 6px no-repeat,linear-gradient(to top left,transparent 50%,var(--c) 50% calc(50% + 2px),transparent 0) 100% 100%/6px 6px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .5) color-mix(in srgb,var(--c) 50%,transparent))}
[data-home-buttons=cut] .session .home-top button::after,[data-home-buttons=cut] .session .add button::after{content:'';position:absolute;inset:0;z-index:-2;pointer-events:none;
  clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px);background:color-mix(in srgb,var(--c) 14%,var(--back))}
[data-home-rows=cut] .session .song::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--row) 0 0) 8px 0/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--row) 0 0) 8px 100%/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--row) 0 0) 0 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(var(--row) 0 0) 100% 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 0 0/8px 8px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 100% 0/8px 8px no-repeat,linear-gradient(to top right,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 0 100%/8px 8px no-repeat,linear-gradient(to top left,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 100% 100%/8px 8px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .5) color-mix(in srgb,var(--row) 50%,transparent))}
[data-home-rows=cut] .session .song::after{content:'';position:absolute;inset:0;z-index:-2;pointer-events:none;
  clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);background:var(--panel)}
[data-home-rows=cut] .session .confirm::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--row) 0 0) 8px 0/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--row) 0 0) 8px 100%/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--row) 0 0) 0 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(var(--row) 0 0) 100% 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 0 0/8px 8px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 100% 0/8px 8px no-repeat,linear-gradient(to top right,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 0 100%/8px 8px no-repeat,linear-gradient(to top left,transparent 50%,var(--row) 50% calc(50% + 2px),transparent 0) 100% 100%/8px 8px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .5) color-mix(in srgb,var(--row) 50%,transparent))}
[data-home-rows=cut] .session .confirm::after{content:'';position:absolute;inset:0;z-index:-2;pointer-events:none;
  clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);background:var(--panel)}
[data-home-carry-on=cut] .session .carry-on::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--accent) 0 0) 8px 0/16px 3px no-repeat,linear-gradient(var(--accent) 0 0) 0 8px/3px 16px no-repeat,linear-gradient(var(--accent) 0 0) right 8px bottom 0/16px 3px no-repeat,linear-gradient(var(--accent) 0 0) right 0 bottom 8px/3px 16px no-repeat,
    linear-gradient(var(--edging) 0 0) 8px 0/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--edging) 0 0) 8px 100%/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--edging) 0 0) 0 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(var(--edging) 0 0) 100% 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--edging) 50% calc(50% + 2px),transparent 0) 0 0/8px 8px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--edging) 50% calc(50% + 2px),transparent 0) 100% 0/8px 8px no-repeat,linear-gradient(to top right,transparent 50%,var(--edging) 50% calc(50% + 2px),transparent 0) 0 100%/8px 8px no-repeat,linear-gradient(to top left,transparent 50%,var(--edging) 50% calc(50% + 2px),transparent 0) 100% 100%/8px 8px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .75) color-mix(in srgb,var(--edging) 50%,transparent))}
[data-home-carry-on=cut] .session .carry-on::after{content:'';position:absolute;inset:0;z-index:-2;pointer-events:none;
  clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);background:var(--panel)}
[data-home-link-box=cut] .session .add::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(var(--homeLinkEdge) 0 0) 8px 0/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--homeLinkEdge) 0 0) 8px 100%/calc(100% - 2 * 8px) 2px no-repeat,linear-gradient(var(--homeLinkEdge) 0 0) 0 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(var(--homeLinkEdge) 0 0) 100% 8px/2px calc(100% - 2 * 8px) no-repeat,linear-gradient(to bottom right,transparent 50%,var(--homeLinkEdge) 50% calc(50% + 2px),transparent 0) 0 0/8px 8px no-repeat,linear-gradient(to bottom left,transparent 50%,var(--homeLinkEdge) 50% calc(50% + 2px),transparent 0) 100% 0/8px 8px no-repeat,linear-gradient(to top right,transparent 50%,var(--homeLinkEdge) 50% calc(50% + 2px),transparent 0) 0 100%/8px 8px no-repeat,linear-gradient(to top left,transparent 50%,var(--homeLinkEdge) 50% calc(50% + 2px),transparent 0) 100% 100%/8px 8px no-repeat;
  filter:drop-shadow(0 0 calc(var(--glow) * .5) color-mix(in srgb,var(--homeLinkEdge) 50%,transparent))}
[data-home-link-box=cut] .session .add::after{content:'';position:absolute;inset:0;z-index:-2;pointer-events:none;
  clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);background:var(--panel)}
[data-home-rows=cut] .session .songs .listen svg{filter:drop-shadow(0 0 calc(var(--glow) * .5) currentColor)}
[data-home-play-sign=hollow] .session .play-sign{filter:drop-shadow(0 0 calc(var(--glow) * .5) var(--edging))}
/* The heading row's buttons and the Settings control are one set: the same type, letter case and height in
   every look (Matt 2026-12-19). */
.session.home .home-top button.quiet,.session.home .home-top button.tune,body:has(.session.home) #gear{font:600 17px/1.15 var(--font);
  text-transform:var(--homeLetters,var(--letters));letter-spacing:normal;min-height:50px}
/* A short screen on its side: Carry on's title takes two lines at most, "\u2026" on the second (Matt 2026-12-19);
   the name at the look's nameShort, so the name, Change and Tune keep one row beside Settings. */
@media(orientation:landscape) and (min-width:600px) and (max-height:390px){
  .session .carry-on .title{-webkit-line-clamp:2}
  .session .home-top h1{font-size:var(--homeNameShort,32px)}
}
/* The songs' bracket (Matt 2026-12-20: Home song-list bracket; mock console-home-ukulele-upright-tap-bracket),
   drawn where the rows are capped (Console), in separate pieces as the mock draws them: over the list a
   top-left elbow (31 px wide, its leg the tabs' 22 px, running 4 px under the bar, its inner corner round),
   4 px, the caption bar, 6 px, "Preview" over the preview column (as wide as it, 55 px, after 2 px more of gap); 4 px under the leg,
   the first row's tab. Under the list, 4 px below the last tab, a closing elbow (its foot 7 px, its inner
   corner round), 3 px, then a bar. Clear of the cards above (33 px upright, 24 px under the heading on its
   side) and of the Settings row below (26 px). */
.session .song-panel{display:flex;flex-direction:column;gap:8px;min-height:0}
.session .song-cap,.session .song-foot{display:none}
[data-home-rows=capped] .session .song-panel{margin:18px 0 26px}
[data-home-rows=capped] .session .song-cap{display:grid;grid-template-columns:31px minmax(0,1fr) 57px;column-gap:4px;align-items:stretch}
[data-home-rows=capped] .session .cap-elbow{margin-bottom:-4px;border-top-left-radius:14px;
  background:linear-gradient(var(--button1) 0 0) 0 0/100% calc(100% - 4px) no-repeat,linear-gradient(var(--button1) 0 0) 0 100%/22px 4px no-repeat,
    radial-gradient(circle at 100% 100%,transparent 3.5px,var(--button1) 4px) 22px 100%/4px 4px no-repeat}
[data-home-rows=capped] .session .cap-tap{min-width:0;padding:4px 8px 3px 9px;font-size:16px;font-weight:700;line-height:1.2;color:var(--buttonInk);background:var(--button1)}
[data-home-rows=capped] .session .cap-preview{margin-left:2px;display:flex;align-items:center;justify-content:center;padding:0 3px 0 1px;font-size:14px;font-weight:700;
  line-height:1;letter-spacing:0;color:var(--buttonInk);background:var(--button2);border-radius:0 999px 999px 0;white-space:nowrap;overflow:hidden}
[data-home-rows=capped] .session .song-foot{display:flex;align-items:flex-end;gap:3px;flex:none;height:16px;margin-top:-4px}
[data-home-rows=capped] .session .foot-elbow{flex:none;width:31px;height:100%;border-bottom-left-radius:14px;
  background:linear-gradient(var(--button3) 0 0) 0 0/22px 100% no-repeat,linear-gradient(var(--button3) 0 0) 0 100%/100% 7px no-repeat,
    radial-gradient(circle at 100% 0,transparent 5.5px,var(--button3) 6px) 22px 3px/6px 6px no-repeat}
[data-home-rows=capped] .session .foot-strip{flex:1;height:7px;background:var(--homeStrip,var(--strip))}
@media(orientation:landscape) and (min-width:600px){
  /* The rows scroll inside the bracket and are cut off at its own edges, never under the elbows. */
  [data-home-rows=capped] .session .songs{padding:0 8px;margin:0 -8px}
  [data-home-rows=capped] .session .song-panel{margin:24px 0 0}
}
@media(orientation:landscape) and (max-height:500px){
  [data-home-rows=capped] .session .cap-tap{padding:1px 8px 1px 9px;line-height:1.1}
}
/* A blend round the plain buttons, and round Carry on and the link box where they are plain (theme.json edges): over the
   whole box, and inside its edge what it is on or its panel. */
[data-edges-buttons=blend]:is(:not([data-home-buttons]),[data-home-buttons=plain]) .session .home-top button{border-color:transparent;background:linear-gradient(var(--back) 0 0) padding-box,var(--edgesButtonsLine) border-box}
[data-edges-buttons=blend]:is(:not([data-home-buttons]),[data-home-buttons=plain]) .session .add button{border-color:transparent;background:linear-gradient(var(--panel) 0 0) padding-box,var(--edgesButtonsLine) border-box}
[data-edges-boxes=blend]:is(:not([data-home-carry-on]),[data-home-carry-on=plain]) .session .carry-on{border-color:transparent;background:linear-gradient(var(--panel) 0 0) padding-box,var(--edgesBoxesLine) border-box}
[data-edges-boxes=blend]:is(:not([data-home-link-box]),[data-home-link-box=plain]) .session .add{border-color:transparent;background:linear-gradient(var(--panel) 0 0) padding-box,var(--edgesBoxesLine) border-box}
`;

// src/session/views/session.css
var session_default = `/* Colours, type and glow come from shared/themes.ts, so nothing here belongs to one look. Read from a
   few feet away: big text, big buttons. Room is kept for the Settings control (shared/settings-control.css),
   whose size the page keeps as --settingsWidth and --settingsHeight: upright, a foot row at the bottom it
   sits at the right of, which nothing scrolls into; on its side, the heading row's right end (X4, D15).
   Home keeps its own (home.css). */
.session{width:100%;max-width:900px;margin:auto;text-transform:var(--letters);padding-bottom:calc(var(--settingsHeight,44px) + 8px + env(safe-area-inset-bottom,0px))}
@media(orientation:landscape){.session{padding-bottom:0}
  .session:not(.home)>header{padding-right:calc(var(--settingsWidth,120px) + 12px);min-height:calc(var(--settingsHeight,44px) + 4px)}}
/* Words and buttons only: the heading stays, the rest scrolls in what is left of the screen. */
.session.words-only{height:calc(100dvh - 24px);display:flex;flex-direction:column}
.session.words-only>.body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain}
/* The tuning check: the page sizes it (practice.html), its foot row included. */
.session.check{padding-bottom:0}
.session header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;padding-bottom:10px;background:var(--strip) 0 100%/100% 5px no-repeat}
.session h1{font-size:32px;line-height:1.15;margin:0;overflow-wrap:anywhere;flex:1 1 12em}
.session p{margin:.5em 0;font-size:20px}
.session p.big{font-size:26px;line-height:1.3}
.session button{font:600 21px var(--font);text-transform:inherit;min-height:58px;padding:0 26px;border-radius:var(--pressRound);border:2px solid var(--faint);background:none;color:var(--ink)}
.session button.main{background:var(--accent);border-color:var(--accent);color:var(--noteInk);box-shadow:0 0 var(--glow) var(--accent)}
.session button:focus-visible,.session textarea:focus-visible,.session a:focus-visible{outline:3px solid var(--good);outline-offset:2px}
.session .buttons{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0;align-items:stretch}
.session .quiet{font-size:18px;padding:0 18px}
.session .problems{list-style:none;padding:0;margin:12px 0;display:grid;gap:8px}
.session .problems li{background:var(--panel);padding:12px 16px;border-radius:8px;overflow-wrap:anywhere;font-size:18px}
.session .warning{color:var(--note)}
/* A blend round the plain buttons of every question (theme.json edges); the add list's have edges of their own (adding.css). */
[data-edges-buttons=blend] .session:not(.many) .buttons button:not(.main){border-color:transparent;background:linear-gradient(var(--back) 0 0) padding-box,var(--edgesButtonsLine) border-box}
`;

// src/session/views/plain-view.ts
var PlainView = class {
  screen;
  actions;
  /** Only redrawn when what's shown changes, so typing in the link box isn't lost. */
  drawn = "";
  /** Run once what was drawn is on the page: the choose screen lays out its cards. */
  settle = null;
  /** The step drawn last, so the focus moves to the question only when the step changes. */
  stepShown = "";
  /** The song a removal is being asked about: kept here, so the question stays open whatever is redrawn. */
  asking = null;
  last = null;
  constructor(place, actions) {
    this.actions = actions, this.screen = make2("section", "session"), place.append(make2("style", "", session_default + home_default5 + footer_default + adding_default + styles), this.screen), this.about = new AboutPanel(place, (what) => {
      this.actions.send({ name: "about", data: { what: null } }), this.focusOn(what);
    }), this.art = new HomeArt(place, this.screen, () => seatControl(this.screen.querySelector("[data-slot=settings]"))), this.chooseArt = new ChooseArt(place, this.screen, () => this.layOut?.());
  }
  /** Home's frame art (home-art.ts), drawn after each paint. */
  art;
  /** The choose screen's (choose-art.ts), drawn whenever its cards are laid out. */
  chooseArt;
  /** Lays the choose screen's cards out again, while it shows. */
  layOut = null;
  /** What a tap on Home's footer opens (footer.ts). */
  about;
  /** The part of the footer a panel was about gets the keyboard back. */
  focusOn(what) {
    this.screen.querySelector(`[data-keep="about ${what}"]`)?.focus({ preventScroll: !0 });
  }
  show(s) {
    let key2 = JSON.stringify(s);
    if (key2 === this.drawn) return;
    this.drawn = key2;
    let told = this.last?.about;
    this.last = s, (s.screen !== "home" || !s.songs.some((x) => x.id === this.asking)) && (this.asking = null), s.screen !== "choose" && (this.stepShown = ""), this.paint(s), this.about.show(s) && this.focusOn(told);
  }
  /** Opens the question about removing a song, stopping any song being heard, or closes it; then
   * the focus goes to Cancel, or back to the song. */
  ask(id) {
    let was = this.asking;
    this.asking = id, id && this.actions.send({ name: "stopListening", data: {} }), this.last && this.paint(this.last);
    let keep = id ? `cancel ${id}` : `song ${was}`;
    this.screen.querySelector(`[data-keep="${CSS.escape(keep)}"]`)?.focus({ preventScroll: !0 });
  }
  paint(s) {
    this.settle = null, this.layOut = null;
    let keep = (document.activeElement instanceof HTMLElement && this.screen.contains(document.activeElement) ? document.activeElement : null)?.dataset.keep, typed = this.screen.querySelector('[data-keep="add-link"]');
    this.screen.replaceChildren(...this.draw(s).filter((c) => c !== null && c !== !1));
    let box2 = this.screen.querySelector('[data-keep="add-link"]');
    typed?.value && box2 && (box2.value = typed.value, box2.dispatchEvent(new Event("input")), box2.setSelectionRange(typed.selectionStart, typed.selectionEnd)), keep && this.screen.querySelector(`[data-keep="${CSS.escape(keep)}"]`)?.focus({ preventScroll: !0 }), this.screen.hidden = s.screen === "song", this.screen.classList.toggle("choose", s.screen === "choose"), this.screen.classList.toggle("home", s.screen === "home"), this.screen.classList.toggle("many", s.screen === "many"), this.screen.classList.toggle("words-only", ["linkProblem", "warn", "offer"].includes(s.screen)), this.screen.classList.toggle("check", s.screen === "checkFirst" || s.screen === "tuneOnly"), this.settle?.(), this.art.draw(), this.layOut || this.chooseArt.draw();
  }
  button(text2, event, cls = "", ...more) {
    let b = make2("button", cls, text2, ...more);
    return b.onclick = () => this.actions.send(event), b;
  }
  draw(s) {
    let go = (name2) => ({ name: name2, data: {} }), song = s.link && "song" in s.link ? s.link.song : null;
    switch (s.screen) {
      case "choose": {
        let steps2 = chooser(s, s.walk, {
          go: (walk) => this.actions.send({ name: "step", data: { walk } }),
          chose: (data) => this.actions.send({ name: "chose", data }),
          leave: () => this.actions.send(go("back"))
        }, () => this.chooseArt.draw()), shown3 = steps2.header.querySelector("h1").textContent + JSON.stringify(s.walk), fresh = shown3 !== this.stepShown;
        return this.stepShown = shown3, this.settle = () => steps2.settle(fresh), this.layOut = steps2.layOut, [steps2.header, steps2.element];
      }
      case "home":
        return homeScreen(s, {
          button: (text2, event, cls) => this.button(text2, event, cls),
          send: (event) => this.actions.send(event),
          remove: (id) => {
            this.asking = null, this.actions.removeSong(id);
          },
          asking: this.asking,
          ask: (id) => this.ask(id),
          tell: (what) => this.actions.send({ name: "about", data: { what } })
        });
      case "linkProblem":
        return s.link && "lookProblems" in s.link ? [top("This look can't be used"), make2(
          "div",
          "body",
          make2("ul", "problems", ...s.link.lookProblems.slice(0, 3).map((p) => make2("li", "", p))),
          make2("div", "buttons", this.button("Back to songs", go("ok")))
        )] : [top("This song link doesn't work yet"), make2(
          "div",
          "body",
          make2("p", "", "If an AI wrote the link, paste these notes back to it."),
          make2("ul", "problems", ...(s.link && "problems" in s.link ? s.link.problems : []).slice(0, 12).map((p) => make2("li", "", linkProblemText(p)))),
          make2("div", "buttons", this.button("Back to songs", go("ok")))
        )];
      case "warn":
        return [top(song?.title ?? ""), make2(
          "div",
          "body",
          make2("p", "big", otherInstrumentText(song?.instrument ?? "", s.head?.instrument ?? "")),
          make2("div", "buttons", this.button("Play it anyway", go("anyway"), "main"), this.button("Not now", go("notNow")))
        )];
      // The title it will be kept as, numbered if another song has it. A look is offered in the settings
      // themselves, which it dresses (main.ts showPreview): nothing here.
      case "offer":
        return song ? [
          top(s.adding[0]?.kind === "new" || s.adding[0]?.kind === "already" ? s.adding[0].title : song.title),
          make2(
            "div",
            "body",
            make2("p", "big", offerText(song)),
            make2("div", "buttons", this.button("Save and play", go("accept"), "main"), this.button("Not now", go("decline")))
          )
        ] : [];
      // Several links pasted at once: adding.ts.
      case "many":
        return addingScreen(s, (text2, event, cls) => this.button(text2, event, cls));
      // Only the frame: the page puts the tuner under it.
      case "checkFirst":
        return [top("Play each open string", this.button("Skip", go("skip"))), ...this.tunerFailed(s)];
      case "tuneOnly":
        return [top("Play each open string", this.button("Done", go("done"))), ...this.tunerFailed(s)];
      case "song":
        return [];
    }
  }
  tunerFailed(s) {
    if (!s.tunerFailed) return [];
    let again = make2("button", "", "Try again");
    return again.onclick = () => this.actions.retryTuner(), [make2("p", "big", "The tuner didn't load. Check the internet connection, then tap Try again."), make2("div", "buttons", again)];
  }
};

// src/session/views/index.ts
var VIEWS3 = {
  plain: (place, actions) => new PlainView(place, actions)
};

// src/session/use-look.ts
var lookWearer = (page) => (chosen) => {
  let look2 = chosen;
  try {
    page.wear(look2.theme);
  } catch (e) {
    page.report?.(e), look2 = lookOr(null), page.wear(look2.theme);
  }
  return page.dressHome(look2.home), page.dressChoose?.(look2.choose), page.dressSettings(look2.settingsFrame), page.themeColour(look2.theme.back), page.dressGame(lookData(look2.id)), page.tunerView(look2.tuner.view, look2), look2;
};
function shelfLooks(shelf2, page) {
  let refresh = () => {
    page.show(), shelf2.list().some((l) => !l.look && !l.reasons.length) && shelf2.readRest().then(page.show);
  };
  return {
    refresh,
    plan: (ids) => shelf2.plan(ids),
    addMany: (ids) => {
      let saved = shelf2.addMany(ids);
      return refresh(), saved;
    },
    use: (id) => {
      let saved = shelf2.addMany([id]);
      return shelf2.look(id) && page.choose(id), refresh(), saved;
    }
  };
}

// src/session/main.ts
var $2 = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has("debug"), instruments2 = [guitar_default, ukulele_default], awake = new StayAwake(navigator.wakeLock), timed = debug && new URLSearchParams(location.search).get("debug") === "", gaps = timed ? new SoundGaps(now) : void 0, mic = new OneMicrophone(gaps ? (sound, interrupted) => openMicrophone(sound, interrupted, gaps) : openMicrophone), tunedInstruments = allTuned(instruments2), heads2 = headsFrom(instruments2), local = { read: (key2) => localStorage.getItem(key2), write: (key2, value) => localStorage.setItem(key2, value) }, app = $2("app"), places = { session: document.createElement("div"), check: document.createElement("div"), game: document.createElement("div") };
places.check.id = "check";
app.append(places.session, places.check, places.game);
var kept = (() => {
  try {
    return localStorage.getItem("look") ?? "";
  } catch {
    return "";
  }
})(), shelf = new LookShelf({ read: () => local.read("looks"), write: (t) => local.write("looks", t) });
shelf.list().some((l) => l.id === kept) && await shelf.ready(kept);
var look = lookOr(kept || DEFAULT_LOOK), screenMenu = $2("view"), tunerStage = null, tunerView = (worn = look) => screenMenu.value === BROKEN ? brokenView : viewOf({ id: worn.id, view: worn.tuner.view }, { ...onPage, report }), settingsArt = new SettingsArt($2("settings").querySelector("form")), dressGame = null, useLook = lookWearer({
  wear,
  dressHome,
  dressChoose,
  dressSettings: (frame) => settingsArt.dress(frame),
  dressGame: (dress4) => dressGame?.(dress4),
  themeColour: (colour3) => document.querySelector("meta[name=theme-color]").setAttribute("content", colour3),
  tunerView: (_, worn) => {
    places.check.hidden || tunerStage?.use(tunerView(worn));
  },
  report
});
look = useLook(look);
keepBack(local.write, look.theme);
var choose = (id) => {
  look = useLook(lookOr(id));
  try {
    local.write("look", look.id);
  } catch {
  }
  keepBack(local.write, look.theme);
};
mountControl($2("gear"));
var settings = addSettings($2("gear"), $2("settings"), shelf.menu(), look.id, choose), asking = null, removalNotSaved = !1, showLooks = () => {
  settings.looks(shelf.menu(), look.id);
  let place = $2("addedLooks"), was = place.querySelector("details")?.open, list3 = addedLooks(shelf.list(), { asking, notSaved: removalNotSaved, ask: askRemoval, remove: removeLook });
  was && list3 instanceof HTMLDetailsElement && (list3.open = !0), place.replaceChildren(...list3 ? [list3] : []);
};
function askRemoval(id) {
  let was = asking;
  asking = id, showLooks(), $2("addedLooks").querySelector(`[data-keep="${CSS.escape(id ? `cancel ${id}` : `offer ${was}`)}"]`)?.focus();
}
function removeLook(id) {
  asking = null, look.id === id && choose(DEFAULT_LOOK), removalNotSaved = !shelf.remove(id), keptLooks.refresh(), ($2("addedLooks").querySelector("summary") ?? $2("look")).focus();
}
var keptLooks = shelfLooks(shelf, { choose, show: showLooks });
showLooks();
screenMenu.addEventListener("change", () => {
  places.check.hidden || tunerStage?.use(tunerView());
});
var records = new Records({ read: () => localStorage.getItem("practice"), write: (t) => localStorage.setItem("practice", t) }, { wall: () => Date.now(), game: now }, { scorer: SCORER });
records.tidy();
var library = new Library({ read: () => localStorage.getItem("songs"), write: (t) => localStorage.setItem("songs", t) }, instruments2, debug ? [...BUILT_IN, ...WITH_CHORDS] : BUILT_IN, (song) => records.best(song)), session = null, factsSong = null, tuningNow = null, headNow = null, factsStale = !0, tellFacts = (song) => {
  if (song !== factsSong && (factsSong = song, factsStale = !0), !factsStale || !song) return;
  factsStale = !1;
  let facts = { tuning: tuningFact(headNow, tuningNow, song.instrument), best: records.best(songKey(song)) };
  queueMicrotask(() => game.setFacts(facts));
}, { controller: game, dress: dress3 } = startGame(places.game, { library, openMicrophone: mic.open, awake, debug, ...gaps && { gaps }, players: {}, news: guard((s) => {
  tellFacts(s.song), session?.heardFromGame(s);
}), record: { round: guard((r) => {
  records.round(playNews(r)), factsStale = !0;
}) } });
dressGame = dress3;
useLook(look);
var voices = new Map([guitar_default, ukulele_default].map((i) => [i.name, voiceFrom(i.voice)])), preview = new SongPreview({ song: (id) => library.get(id), voice: (name2) => voices.get(name2) ?? voiceFrom(null), sound: new Speaker() });
async function loadTuner() {
  let answer = await fetch("tuner_wasm.wasm");
  if (!answer.ok) throw new Error(`tuner_wasm.wasm: ${answer.status}`);
  let core = await Core.load(await answer.arrayBuffer()), latest = null, tuner = new Controller2({
    core,
    instruments: instruments2,
    headName: null,
    remember() {
    },
    lowGOffered: () => memory(local).offerLowG(),
    now: () => performance.now(),
    stayAwake: (heard) => awake.update(heard, performance.now()),
    openMicrophone: mic.open
  }, guard((s) => {
    latest = s, tunerStage?.show(s), session?.heardFromTuner(s);
  }));
  return tunerStage = new Stage(places.check, tuner, { report, fallback: VIEWS2.text }), places.check.hidden || tunerStage.use(tunerView()), latest && tunerStage.show(latest), tuner;
}
var checkMenu = $2("checkAfter"), offerLowG = $2("offerLowG");
offerLowG.onchange = () => session.setOfferLowG(offerLowG.checked);
var CHECK_AFTER = [["Every song", "every"], ["1 hour", 1], ["4 hours", 4], ["1 day", 24], ["Never", "never"]];
checkMenu.append(...CHECK_AFTER.map(([words, value]) => new Option(words, String(value))));
checkMenu.onchange = () => {
  let v = checkMenu.value;
  session.setCheckAfter(v === "every" || v === "never" ? v : Number(v));
};
var goalMenu = $2("streakGoal");
goalMenu.append(...GOALS.map((m) => new Option(`${m} minutes`, String(m))));
goalMenu.onchange = () => session.setStreakGoal(Number(goalMenu.value));
var links = new Links({ split: splitLinks, song: (text2) => readLink(text2, instruments2), looks: (found) => shelf.open(found) }), sessionStage = new Stage(places.session, {
  send: (e) => {
    e.name === "link" ? links.ready(e.data.text, () => session?.send(e)) : session?.send(e);
  },
  setCheckAfter: (c) => session?.setCheckAfter(c),
  removeSong: (id) => session?.removeSong(id),
  retryTuner: () => session?.retryTuner()
}, { report });
sessionStage.use(VIEWS3.plain);
var settingsSheet = $2("settings"), address = new Address(
  { history, location, addEventListener: (type, listener) => addEventListener(type, listener) },
  (e) => session?.send(e),
  `${performance.timeOrigin}-${Math.random()}`,
  { open: () => $2("gear").click(), close: () => settingsSheet.close(), isOpen: () => settingsSheet.open },
  (text2, go) => links.ready(text2, go)
);
$2("gear").addEventListener("click", () => address.sheetOpened());
var previewed = null, showPreview = ({ screen, link, adding }) => {
  let offered = screen === "offer" && link && "look" in link ? link.look : null, first = adding[0];
  if ((offered?.id ?? null) !== previewed) {
    if (previewed = offered?.id ?? null, settingsSheet.open && address.sheetClosed(), useLook(offered && shelf.look(offered.id) || look), !offered) {
      settings.preview(null);
      return;
    }
    settings.preview({ name: first && "title" in first ? first.title : offered.name, already: first?.kind === "already" }, {
      use: () => session.send({ name: "accept", data: {} }),
      notNow: () => session.send({ name: "decline", data: {} })
    });
  }
};
settingsSheet.addEventListener("close", () => {
  settingsSheet.open || (address.sheetClosed(), asking !== null && (asking = null, showLooks()), previewed !== null && session.send({ name: "decline", data: {} }));
});
session = new Controller3({
  heads: heads2,
  memory: memory(local),
  songs: library,
  game,
  tuner: loadTuner,
  preview,
  now: () => Date.now(),
  read: (text2) => links.read(text2),
  looks: keptLooks,
  practised: records,
  streakGoal: DEFAULT_GOAL
}, guard((s) => {
  showPreview(s), (s.tuning !== tuningNow || s.head !== headNow) && (tuningNow = s.tuning, headNow = s.head, factsStale = !0);
  let tuned2 = tuningFor(tunedInstruments, s.head, s.tuning);
  tuned2 && library.setTuning(tuned2), sessionStage.show(s), address.shown(s);
  let checking = s.screen === "checkFirst" || s.screen === "tuneOnly";
  checking && places.check.hidden && tunerStage?.use(tunerView()), checking || (tunerStage?.clear(), places.check.replaceChildren()), places.check.hidden = !checking, places.game.hidden = s.screen !== "song", offerLowG.checked = s.offerLowG, checkMenu.value = String(s.checkAfter), goalMenu.value = String(s.streak.goal);
}));
keptLooks.refresh();
address.link();
$2("gear").addEventListener("click", () => session.send({ name: "stopListening", data: {} }));
document.addEventListener("visibilitychange", () => {
  document.hidden ? (session.pageHidden(), mic.pageHidden()) : (mic.pageShown(), session.pageShown());
});
