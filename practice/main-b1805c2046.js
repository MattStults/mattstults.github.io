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
  let d = new Date(ms), two = (n2) => String(n2).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
var asPlay = (d) => d.best ? [{ done: !0, scorer: d.scorer, ...d.best }] : [];
function bestOf(plays, days, song, scorer) {
  return best([...plays.filter((p) => p.song === song), ...days.filter((d) => d.song === song).flatMap(asPlay)], scorer);
}
var key = (d) => `${d.day}|${d.song}|${d.version}|${d.scorer}`, order = (a, b) => a.day.localeCompare(b.day) || a.song.localeCompare(b.song) || a.version.localeCompare(b.version) || a.scorer - b.scorer;
function daysOf(plays) {
  return merged([], plays.map((p) => {
    let finished = p.done && p.score !== null, score = p.score ?? 0;
    return {
      day: localDay(p.at),
      song: p.song,
      version: p.version,
      scorer: p.scorer,
      plays: 1,
      finished: finished ? 1 : 0,
      seconds: p.seconds,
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
      waits: [was.waits[0] + d.waits[0], was.waits[1] + d.waits[1]],
      timed: [was.timed[0] + d.timed[0], was.timed[1] + d.timed[1]],
      best: best([...asPlay(was), ...asPlay(d)], was.scorer)
    } : { ...d, waits: [...d.waits], timed: [...d.timed] });
  }
  return [...lines.values()].sort(order);
}
function fold(plays, days, now2, after = FOLD_AFTER_DAYS) {
  return foldBefore(plays, days, localDay(now2 - after * DAY));
}
function foldBefore(plays, days, day) {
  let old = plays.filter((p) => localDay(p.at) < day);
  return old.length ? { plays: plays.filter((p) => localDay(p.at) >= day), days: merged(old, days) } : { plays, days };
}

// src/history/keep.ts
var VERSION = 1, ROOM = 512 * 1024, int = (n2) => Number.isInteger(n2) && n2 >= 0, num = (n2) => typeof n2 == "number" && Number.isFinite(n2), str = (s) => typeof s == "string", tenth = (n2) => Math.round(n2 * 10) / 10, scoreOk = (s) => s === null || num(s) && s >= 0 && s <= 100;
function valid(p) {
  return str(p.id) && num(p.at) && str(p.song) && str(p.version) && num(p.tempo) && p.tempo > 0 && int(p.notes) && num(p.speed) && p.speed >= 0 && typeof p.chosen == "boolean" && typeof p.done == "boolean" && scoreOk(p.score) && p.done === (p.score !== null) && int(p.scorer) && num(p.seconds) && p.seconds >= 0 && [p.right, p.missed, p.unclear, p.wrong, p.skipped].every(int);
}
var playRow = (p) => [p.id, p.at, p.song, p.version, p.tempo, p.notes, p.speed, +p.chosen, +p.done, p.score, p.scorer, tenth(p.seconds), p.right, p.missed, p.unclear, p.wrong, p.skipped];
function readPlay(row) {
  if (!Array.isArray(row) || row.length !== 17) return null;
  let [id, at, song, version, tempo, notes, speed2, chosen, done, score, scorer, seconds, right, missed, unclear, wrong, skipped] = row;
  if (![chosen, done].every((b) => b === 0 || b === 1)) return null;
  let p = { id, at, song, version, tempo, notes, speed: speed2, chosen: chosen === 1, done: done === 1, score, scorer, seconds, right, missed, unclear, wrong, skipped };
  return valid(p) ? p : null;
}
var dayRow = (d) => [d.day, d.song, d.version, d.scorer, d.plays, d.finished, tenth(d.seconds), ...d.waits, ...d.timed, d.best?.score ?? null, d.best?.speed ?? null], text = (k) => JSON.stringify({ v: VERSION, plays: k.plays.map(playRow), days: k.days.map(dayRow) });
function readDay(row) {
  if (!Array.isArray(row) || row.length !== 13) return null;
  let [day, song, version, scorer, plays, finished, seconds, ws, wc, ts, tc, score, speed2] = row;
  return str(day) && /^\d{4}-\d\d-\d\d$/.test(day) && str(song) && str(version) && [scorer, plays, finished, wc, tc].every(int) && [seconds, ws, ts].every(num) && (score === null ? speed2 === null : scoreOk(score) && num(speed2)) ? { day, song, version, scorer, plays, finished, seconds, waits: [ws, wc], timed: [ts, tc], best: score === null || speed2 === null ? null : { score, speed: speed2 } } : null;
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
  bests = /* @__PURE__ */ new Map();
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
  /** Keeps a play, replacing what was kept of it before. False if it wasn't stored. */
  round(news) {
    let stamp = this.stamps.get(news.play);
    if (!stamp) {
      let at = Math.round(this.clocks.wall() - (this.clocks.game() - news.began) * 1e3);
      stamp = { id: `${at}-${news.play}`, at };
    }
    let { song, version, tempo, notes, speed: speed2, chosen, done, score, scorer, seconds, right, missed, unclear, wrong, skipped } = news, play = { ...stamp, song, version, tempo, notes, speed: speed2, chosen, done, score, scorer, seconds, right, missed, unclear, wrong, skipped };
    return valid(play) ? (this.stamps.set(news.play, stamp), this.change((k) => ({ plays: [...k.plays.filter((p) => p.id !== play.id), play], days: k.days }))) : !1;
  }
  /** Folds plays older than six months into days. Run at start-up. True if anything was folded and stored. */
  tidy() {
    let now2 = this.clocks.wall();
    return this.change((k) => {
      let f = fold(k.plays, k.days, now2);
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
      return next3 && this.use(next3), !1;
    }
    this.readable = !0;
    let made = make3(stored);
    if (!made)
      return this.use(stored), !1;
    let next2 = this.fit(made);
    this.use(next2);
    try {
      return this.store.write(text(next2)), !0;
    } catch {
      return !1;
    }
  }
  /** Folds the oldest whole days, oldest first, until the records fit in ROOM. Never today. */
  fit(kept2) {
    let size2 = text(kept2).length;
    if (size2 <= ROOM) return kept2;
    let today = localDay(this.clocks.wall()), byDay = /* @__PURE__ */ new Map();
    for (let p of kept2.plays) {
      let day = localDay(p.at);
      day < today && byDay.set(day, byDay.get(day) ?? []).get(day).push(p);
    }
    let cost = (rows) => rows.reduce((n2, r) => n2 + JSON.stringify(r).length + 1, 0), upTo = null;
    for (let [day, plays] of [...byDay].sort(([a], [b]) => a.localeCompare(b)))
      if (size2 += cost(daysOf(plays).map(dayRow)) - cost(plays.map(playRow)), upTo = day, size2 <= ROOM) break;
    return upTo === null ? kept2 : foldBefore(kept2.plays, kept2.days, `${upTo}~`);
  }
  use(kept2) {
    this.kept = kept2, this.bests.clear();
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
      let { v, plays, days } = data;
      return v !== VERSION || !Array.isArray(plays) || !Array.isArray(days) ? "unreadable" : { plays: plays.map(readPlay).filter((p) => p !== null), days: days.map(readDay).filter((d) => d !== null) };
    } catch {
      return "unreadable";
    }
  }
};

// src/practice/song-facts.ts
function songFacts(song) {
  let starts = /* @__PURE__ */ new Map();
  for (let n2 of song.notes) starts.set(n2.start, (starts.get(n2.start) ?? /* @__PURE__ */ new Set()).add(`${n2.string}-${n2.fret}`));
  let chords = new Set([...starts.values()].filter((g) => g.size > 1).map((g) => [...g].sort().join("+"))), frets = song.notes.length ? song.notes.map((n2) => n2.fret) : [0];
  return { chords: chords.size, frets: { low: Math.min(...frets), high: Math.max(...frets) } };
}

// src/practice/song-identity.ts
function songKey(song) {
  let title = song.title.normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\s+/gu, " ").trim().toLowerCase();
  return `${song.instrument.toLowerCase()}:${title}`;
}
var tidy = (n2) => Math.round(n2 * 1e3) / 1e3;
function versionOf(song) {
  let notes = [...song.notes].sort((a, b) => a.start - b.start || b.string - a.string).map((n2) => [tidy(n2.start), tidy(n2.length), n2.string, n2.fret]), form = JSON.stringify([tidy(song.tempo), tidy(song.beatsPerBar), tidy(song.pickup), notes]), hash = 2166136261;
  for (let i = 0; i < form.length; i++) hash = Math.imul(hash ^ form.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

// src/practice/song-links.ts
var pitchOf = (hz4) => Math.round((69 + 12 * Math.log2(hz4 / 440)) * 100) / 100, tidy2 = (n2) => Math.round(n2 * 1e3) / 1e3;
function decode(text2) {
  try {
    return decodeURIComponent(text2);
  } catch {
    return text2;
  }
}
function readSong(text2, instruments3, longest = 2e4) {
  let problems = [], settings = /* @__PURE__ */ new Map();
  for (let part of text2.replace(/^#/, "").slice(0, longest).split("&")) {
    let at = part.indexOf("="), name3 = part.slice(0, at), value = part.slice(at + 1);
    at > 0 && settings.set(name3, decode(name3 === "title" ? value.replace(/\+/g, " ") : value));
  }
  if (settings.get("v") !== "1") return { problems: [{ kind: "version" }] };
  let number = (name3, usual, low, high) => {
    let found = settings.get(name3);
    if (found === void 0) return usual;
    let n2 = Number(found);
    return found !== "" && n2 >= low && n2 <= high ? n2 : (problems.push({ kind: "setting", name: name3, found }), usual);
  }, name2 = settings.get("for") ?? "guitar", instrument = instruments3.find((i) => i.name.toLowerCase() === name2.toLowerCase());
  if (!instrument) return { problems: [{ kind: "instrument", found: name2 }] };
  let tempo = number("tempo", 80, 20, 300), beatsPerBar = number("beats", 4, 1, 16), pickup = number("pickup", 0, 0, beatsPerBar), count3 = instrument.strings.length, notes = [], bar2 = pickup ? 0 : 1, barStart = 0, bars = (settings.get("notes") ?? "").trim().replace(/\s*([,/:])\s*/g, "$1").replace(/ +/g, "+").split("/");
  bars.at(-1) === "" && bars.pop();
  for (let line2 of bars) {
    let full = bar2 === 0 ? pickup : beatsPerBar, at = 0, readable = !0;
    for (let group of line2.split(",")) {
      let parts = group.split("+").map((p) => /^(?:(\d+)-(\d+)|r)(?::(\d*\.?\d+))?$/.exec(p)), lengths = parts.map((p) => p?.[3] === void 0 ? NaN : Number(p[3]));
      for (let i = lengths.length - 2; i >= 0; i--) Number.isNaN(lengths[i]) && (lengths[i] = lengths[i + 1]);
      if (parts.some((p) => !p) || lengths.some((l) => !(l > 0))) {
        problems.push({ kind: "unreadable", bar: bar2, found: group }), readable = !1;
        continue;
      }
      let used = /* @__PURE__ */ new Set();
      parts.forEach((p, i) => {
        if (p[1] === void 0) return;
        let string = Number(p[1]), fret = Number(p[2]), found = `${string}-${fret}`;
        string < 1 || string > count3 ? problems.push({ kind: "noSuchString", bar: bar2, found }) : fret > 24 ? problems.push({ kind: "noSuchFret", bar: bar2, found }) : used.has(string) ? problems.push({ kind: "stringTwice", bar: bar2, found }) : notes.push({ start: tidy2(barStart + at), length: tidy2(lengths[i]), string, fret, pitch: pitchOf(instrument.strings[count3 - string].hz) + fret }), used.add(string);
      }), at += Math.min(...lengths);
    }
    readable && Math.abs(at - full) > 0.05 && problems.push({ kind: "barLength", bar: bar2, expected: full, found: tidy2(at) }), barStart += full, bar2++;
  }
  return !notes.length && !problems.length && problems.push({ kind: "noNotes" }), notes.length > 999 && problems.push({ kind: "tooLong", most: 999 }), problems.length ? { problems } : (notes.sort((a, b) => a.start - b.start || b.string - a.string), { song: { title: [...(settings.get("title") ?? "").replace(/\p{Surrogate}/gu, "").trim()].slice(0, 80).join("") || "Untitled", instrument: instrument.name, strings: count3, tempo, beatsPerBar, pickup, notes, length: barStart } });
}
function readLink(text2, instruments3) {
  return readSong(text2.trim().replace(/^[^#]*#/, ""), instruments3);
}
function readLinks(text2, instruments3) {
  let links = splitLinks(text2);
  return (links.length ? links : [text2]).map((link) => readLink(link, instruments3));
}
function splitLinks(text2) {
  let links = [], joining = !1, title = null, endsInTitle = () => /(?:^|[#&])title=[^&]*$/.test(links.at(-1));
  for (let word of text2.split(/\s+/).flatMap((w) => w.split(/;(?=(?:[^\s;]*#)?v=)/))) {
    let bare = unwrap(word);
    startsLink(bare) ? (links.push(bare), joining = !0, title = endsInTitle() ? [] : null) : joining && isNotes(bare) ? links[links.length - 1] += ` ${bare}` : title && /&\w+=/.test(bare) ? (links[links.length - 1] += ` ${[...title, bare].join(" ")}`, joining = !0, title = endsInTitle() ? [] : null) : (joining = !1, title && (title.push(word), title.join(" ").length > 80 && (title = null)));
  }
  return links;
}
var startsLink = (word) => /(?:^|&)v=/.test(word.slice(word.indexOf("#") + 1)), isNotes = (word) => /^[\d:.,/+r-]+$/.test(word) && /\d-\d|(?:^|[,+/])r(?:[:,+/]|$)/.test(word);
function unwrap(word) {
  let markdown = word.lastIndexOf("]("), whole2 = markdown < 0 ? word : word.slice(markdown + 2), lead = /^[<>()[\]"']*/.exec(whole2)[0], quotes = lead.includes("'") ? `<>"'` : '<>"', w = whole2.slice(lead.length).replace(/([>)\]"'])[,.;:!?]+$/, "$1").replace(new RegExp(`[${quotes}]+$`), ""), count3 = (c) => w.split(c).length - 1, round2 = count3(")") - count3("("), square = count3("]") - count3("[");
  for (; ; ) {
    if (w.endsWith(")") && round2 > 0) round2--;
    else if (w.endsWith("]") && square > 0) square--;
    else if (!new RegExp(`[${quotes}]$`).test(w) && !(/[,.;:!?]$/.test(w) && !/(?:^|[#&])title=[^&]*$/.test(w))) return w;
    w = w.slice(0, -1);
  }
}
function writeSong(song) {
  let text2 = (n2) => String(tidy2(n2)), bars = [], ends = song.pickup ? [song.pickup] : [];
  for (; (ends.at(-1) ?? 0) < song.length - 0.05; ) ends.push((ends.at(-1) ?? 0) + song.beatsPerBar);
  let starts = [...new Set(song.notes.map((n2) => n2.start))], from = 0;
  for (let end of ends) {
    let groups = [], here = starts.filter((s) => s >= from && s < end - 1e-6);
    (!here.length || here[0] - from > 1e-6) && groups.push(`r:${text2((here[0] ?? end) - from)}`), here.forEach((s, i) => {
      let gap = (here[i + 1] ?? end) - s, notes = song.notes.filter((n2) => n2.start === s), shortest = Math.min(...notes.map((n2) => n2.length)), parts = notes.map((n2, k) => `${n2.string}-${n2.fret}${notes[k + 1]?.length === n2.length ? "" : `:${text2(n2.length)}`}`);
      shortest > gap + 1e-6 && parts.push(`r:${text2(gap)}`), groups.push(parts.join("+")), shortest < gap - 0.05 && groups.push(`r:${text2(gap - shortest)}`);
    }), bars.push(groups.join(",")), from = end;
  }
  let settings = ["v=1", `title=${encodeURIComponent(song.title)}`, `for=${song.instrument.toLowerCase()}`, `tempo=${text2(song.tempo)}`, `beats=${text2(song.beatsPerBar)}`];
  return song.pickup && settings.push(`pickup=${text2(song.pickup)}`), [...settings, `notes=${bars.join("/")}`].join("&");
}

// src/practice/library.ts
var unnumbered = (title) => title.replace(/^(.*\S)\s+\(\d+\)$/su, "$1"), Library = class {
  store;
  instruments;
  builtIn;
  saved;
  /** Reading is only done once for each song in each tuning, as the list is asked for on every frame. */
  known = /* @__PURE__ */ new Map();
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
  list() {
    let rows = /* @__PURE__ */ new Map(), all = [...this.saved.filter((id) => !this.builtIn.includes(id)).map((id) => [id, !1]), ...this.builtIn.map((id) => [id, !0])];
    for (let [id, builtIn] of all) {
      let s = this.get(id);
      if (!s) continue;
      let song = songKey(s), version = versionOf(s), row = rows.get(song);
      row ? (row.seen.add(version), row.versions = row.seen.size) : rows.set(song, { id, title: s.title, instrument: s.instrument, builtIn, song, version, versions: 1, ...songFacts(s), best: this.best(song), seen: /* @__PURE__ */ new Set([version]) });
    }
    return [...rows.values()].map(({ seen: _, ...row }) => row);
  }
  get(id) {
    let key2 = `${this.tuning}
${id}`;
    return this.known.has(key2) || this.known.set(key2, readSong(id, this.instruments, 1 / 0).song ?? null), this.known.get(key2);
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
      for (let n2 = 2; taken.has(songKey({ ...song, title })); n2++) title = `${[...base].slice(0, 80 - ` (${n2})`.length).join("").trimEnd()} (${n2})`;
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
      let list = JSON.parse(this.store.read() ?? "[]");
      return Array.isArray(list) ? list.filter((s) => typeof s == "string") : null;
    } catch {
      return null;
    }
  }
};

// src/practice/preview-plan.ts
function plan(song, lead = 0.1) {
  let beat = 60 / song.tempo, time = (beats2) => lead + beats2 * beat;
  return { plucks: song.notes.map((n2, i) => {
    let again = song.notes.slice(i + 1).find((m) => m.string === n2.string && m.start > n2.start);
    return { at: time(n2.start), hz: 440 * 2 ** ((n2.pitch - 69) / 12), string: n2.string, until: time(Math.min(n2.start + n2.length, again?.start ?? 1 / 0)) };
  }), end: time(song.length) };
}
function levels(plucks, decay) {
  return plucks.map((p) => 1 / Math.max(1, plucks.reduce((load, q) => q.at > p.at || q.until <= p.at ? load : load + (q.at === p.at ? 1 : 1e3 ** (-(p.at - q.at) / decay)), 0)));
}

// src/shared/pluck.ts
function pluckSamples(hz4, rate, voice) {
  let w = 2 * Math.PI * hz4 / rate, s = voice.highFade / 2, re = 1 - s + s * Math.cos(w), im = s * Math.sin(w), lossDelay = Math.atan2(im, re) / w, lossGain = Math.hypot(re, im), period = rate / hz4, n2 = Math.max(2, Math.floor(period - lossDelay - 0.1)), c = allpassFor(period - n2 - lossDelay, w), rho = Math.min(0.99999, 10 ** (-3 / (hz4 * voice.decay)) / lossGain), random = seeded(1), noise = new Float64Array(n2), soft = 1 - Math.exp(-w * (1 + 40 * voice.bright ** 2)), once = 0, twice = 0;
  for (let i = 0; i < n2; i++)
    once += soft * (random() - once), twice += soft * (once - twice), noise[i] = twice;
  let at = Math.max(1, Math.round(voice.pick * n2)), line2 = new Float64Array(n2), mean = 0;
  for (let i = 0; i < n2; i++)
    line2[i] = noise[i] - (i >= at ? noise[i - at] : 0), mean += line2[i] / n2;
  for (let i = 0; i < n2; i++) line2[i] -= mean;
  let out = new Float64Array(Math.ceil(voice.decay * rate)), p = 0, last = 0, apIn = 0, apOut = 0;
  for (let i = 0; i < out.length; i++) {
    let here = line2[p], lost = rho * ((1 - s) * here + s * last);
    last = here;
    let y = c * lost + apIn - c * apOut;
    apIn = lost, apOut = y, line2[p] = y, out[i] = here, p = p + 1 === n2 ? 0 : p + 1;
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
function resonate(d, rate, hz4, db) {
  if (db <= 0 || hz4 >= rate / 2) return;
  let a = 10 ** (db / 40), w = 2 * Math.PI * hz4 / rate, alpha = Math.sin(w) / 6, cos = Math.cos(w), a0 = 1 + alpha / a, b0 = (1 + alpha * a) / a0, b1 = -2 * cos / a0, b2 = (1 - alpha * a) / a0, a1 = -2 * cos / a0, a2 = (1 - alpha / a) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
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
  note(voice, hz4, rate) {
    let key2 = `${JSON.stringify(voice)} ${hz4} ${rate}`, samples = this.made.get(key2);
    return samples || (samples = pluckSamples(hz4, rate, voice), this.made.set(key2, samples)), samples;
  }
};

// looks/console/theme.json
var theme_default = {
  name: "Console",
  menuOrder: 1,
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

// looks/headstock/theme.json
var theme_default2 = {
  name: "Headstock",
  menuOrder: 0,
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
      bandEarly: "#8870e0",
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

// looks/neon/theme.json
var theme_default3 = {
  name: "Neon",
  menuOrder: 3,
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
      raisedTab: "settings.x - 12"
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

// looks/terminal/theme.json
var theme_default4 = {
  name: "Terminal",
  menuOrder: 2,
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
      b: "min(floor(W * .86), settings.x - 8)"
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

// src/shared/look-files.ts
function assemble(files) {
  let { name: name2, menuOrder, theme } = files.theme;
  return { name: name2, menuOrder, theme, shapes: { ...files.addlist, ...files.controls }, game: files.game, home: files.home, settings: files.settings };
}
var LOOK_FILES = {
  headstock: assemble({ theme: theme_default2, game: game_default2, addlist: addlist_default2, home: home_default2, settings: settings_default2, controls: controls_default2 }),
  console: assemble({ theme: theme_default, game: game_default, addlist: addlist_default, home: home_default, settings: settings_default, controls: controls_default }),
  terminal: assemble({ theme: theme_default4, game: game_default4, addlist: addlist_default4, home: home_default4, settings: settings_default4, controls: controls_default4 }),
  neon: assemble({ theme: theme_default3, game: game_default3, addlist: addlist_default3, home: home_default3, settings: settings_default3, controls: controls_default3 })
};

// src/shared/look-expr.ts
var FUNCTIONS = { min: [1, 8], max: [1, 8], clamp: [3, 3], floor: [1, 1], ceil: [1, 1] }, FUNCTION_NAMES = Object.keys(FUNCTIONS), ExprError = class extends Error {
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
  let list = tokens(text2), i = 0, peek = () => list[i], sym = (s) => {
    let t = list[i];
    return t?.kind === "sym" && t.sym === s ? (i++, !0) : !1;
  }, deeper = (depth2) => {
    if (depth2 + 1 > 8) throw new ExprError("deeper than 8 levels");
    return depth2 + 1;
  }, sum = (depth2) => {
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
      let inside = sum(deeper(depth2));
      if (!sym(")")) throw new ExprError("a bracket is not closed");
      return inside;
    }
    if (i++, t.kind === "number") return { kind: "number", value: t.value };
    if (t.kind === "sym") throw new ExprError(`"${t.sym}" where a number belongs`);
    if (Object.hasOwn(FUNCTIONS, t.name) && sym("(")) {
      let args = [], next2 = deeper(depth2);
      do
        args.push(sum(next2));
      while (sym(","));
      if (!sym(")")) throw new ExprError(`${t.name}( is not closed`);
      let [least, most] = FUNCTIONS[t.name];
      if (args.length < least || args.length > most) throw new ExprError(`${t.name} takes ${least === most ? least : `${least} to ${most}`} numbers`);
      return { kind: "call", fn: t.name, args };
    }
    return { kind: "name", name: t.name };
  }, left = sum(0), result = left;
  if (comparison2) {
    let op = [">=", "<=", ">", "<"].find((o) => sym(o));
    if (!op) throw new ExprError("is not a comparison (>=, <=, >, <)");
    result = { op, left, right: sum(0) };
  }
  if (i < list.length) throw new ExprError(`more after the end: "${String(list[i].sym ?? list[i].name ?? list[i].value)}"`);
  return result;
}
var parseExpr = (text2) => parse(text2, !1), parseComparison = (text2) => parse(text2, !0);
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

// src/shared/art-data.ts
var SVG = "http://www.w3.org/2000/svg", at1 = (v) => Math.round(v * 10) / 10, rect = (cls, x, y, w, h, round2 = 0, always = !1) => always || w > 0 && h > 0 ? `<rect class="${cls}" x="${at1(x)}" y="${at1(y)}" width="${at1(w)}" height="${at1(h)}" rx="${at1(round2)}"/>` : "";
function elbow(cls, x, top2, bottom, a, b, end, down, outer, inner) {
  let d = down ? `M${x} ${top2}H${x + a}V${bottom - b - inner}A${inner} ${inner} 0 0 0 ${x + a + inner} ${bottom - b}H${end}V${bottom}H${x + outer}A${outer} ${outer} 0 0 1 ${x} ${bottom - outer}Z` : `M${x} ${bottom}V${top2 + outer}A${outer} ${outer} 0 0 1 ${x + outer} ${top2}H${end}V${top2 + b}H${x + a + inner}A${inner} ${inner} 0 0 0 ${x + a} ${top2 + b + inner}V${bottom}Z`;
  return bottom - top2 > b + inner && end - x > a + inner ? `<path class="${cls}" d="${d.replace(/\d+\.\d+/g, (v) => String(at1(Number(v))))}"/>` : "";
}
function bar(x, end, y, h, gap, gapFirst, roundEnd, blocks) {
  let room = end - x - gap * blocks.length, total = blocks.reduce((s, [share]) => s + share, 0), from = gapFirst ? x + gap : x;
  return blocks.map(([share, cls], i) => {
    let w = room * share / total, drawn3 = i === blocks.length - 1 && roundEnd ? rect(cls, from, y, w, h, h / 2) + rect(cls, from, y, w - h / 2, h) : rect(cls, from, y, w, h);
    return from += w + gap, drawn3;
  }).join("");
}
var path = (cls, d) => `<path class="${cls}" d="${d.replace(/-?\d+\.\d+/g, (v) => String(at1(Number(v))))}"/>`, dot = (cls, x, y, r) => `<circle class="${cls}" cx="${at1(x)}" cy="${at1(y)}" r="${r}"/>`;
function grid(cls, W, H, every, alignX, alignY) {
  let d = [];
  for (let x = alignX % every; x < W; x += every) d.push(`M${at1(x)} 0V${H}`);
  for (let y = alignY % every; y < H; y += every) d.push(`M0 ${at1(y)}H${W}`);
  return `<path class="${cls}" d="${d.join("")}"/>`;
}
function ticks(cls, from, to, y, every, short, long, longEvery, until, cross) {
  let d = [`M${at1(from)} ${at1(y)}H${at1(to)}`];
  for (let x = from + every, i = 1; x < until; x += every, i++) {
    let [up, down] = i % longEvery ? short : long;
    d.push(`M${at1(x)} ${at1(y - up)}V${at1(y + down)}`);
  }
  if (cross !== null) for (let x of [from, (from + to) / 2, to]) d.push(`M${at1(x - cross)} ${at1(y)}H${at1(x + cross)}M${at1(x)} ${at1(y - cross)}V${at1(y + cross)}`);
  return `<path class="${cls}" d="${d.join("")}"/>`;
}
var cssNumber = (n2) => String(n2).replace(/^(-?)0\./, "$1."), colour = (role3) => role3 === "none" ? "none" : `var(--${role3})`;
function paintRule(p) {
  let out = [];
  for (let [k, v] of Object.entries(p))
    k === "fill" ? out.push(`fill:${colour(v)}`) : k === "stroke" ? out.push(`stroke:${colour(v)}`) : k === "width" ? out.push(`stroke-width:${cssNumber(v)}`) : k === "alpha" ? out.push(`opacity:${cssNumber(v)}`) : k === "caps" ? out.push(`stroke-linecap:${v}`) : k === "dash" && out.push(`stroke-dasharray:${v.map(cssNumber).join(" ")}`);
  return out.join(";");
}
function frameCss(frame) {
  let css = "svg{position:absolute;inset:0;display:block}";
  if (frame.defaults) {
    let { elements, ...rest } = frame.defaults;
    css += `${elements.join(",")}{${paintRule({ ...rest })}}`;
  }
  for (let layer of frame.layers) layer.glow && (css += `svg.${layer.class}{filter:drop-shadow(0 0 var(--glow) var(--${layer.glow}))}`);
  for (let [name2, p] of Object.entries(frame.paints)) css += `.${name2}{${paintRule(p)}}`;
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
  let [part, which] = name2.split("."), r = at[part];
  return which === "right" ? r.x + r.width : which === "bottom" ? r.y + r.height : which === "middle" ? r.y + r.height / 2 : r[which];
}
function drawFrame(frame, box2, at) {
  let screen = at.shape === "upright" ? "upright" : "other", values = /* @__PURE__ */ new Map(), look2 = (n2) => values.has(n2) ? values.get(n2) : anchorValue(box2, at, n2);
  for (let [name2, v] of Object.entries(frame.values)) values.set(name2, evaluate(expr(typeof v == "object" ? v[screen] : v), look2));
  let num2 = (v, otherwise = 0) => v === void 0 ? otherwise : evaluate(expr(v), look2), draw = (s) => {
    if (s.when && !s.when.every((w) => holds(comparison(w), look2))) return "";
    if (s.rect !== void 0) return rect(s.rect, num2(s.x), num2(s.y), num2(s.width), num2(s.height), num2(s.round), s.always === !0);
    if (s.bar !== void 0) return bar(num2(s.from), num2(s.to), num2(s.y), num2(s.thick), num2(s.gap), s.gapFirst === !0, s.roundEnd === !0, s.bar);
    if (s.elbow !== void 0) {
      let x = num2(s.x), top2 = num2(s.top), bottom = num2(s.bottom), a = num2(s.arm), b = num2(s.thick), end = num2(s.end), outer = s.outer === void 0 ? Math.min(a * 1.6, a * 0.5 + b * 2, (bottom - top2) / 2, (end - x) / 2) : num2(s.outer), inner = s.inner === void 0 ? Math.min(b, a) * 0.9 : num2(s.inner);
      return elbow(s.elbow, x, top2, bottom, a, b, end, s.turn === "down", outer, inner);
    }
    if (s.path !== void 0) return path(s.path, s.d.map(([letter, ...ns]) => letter + ns.map((n2) => num2(n2)).join(" ")).join(""));
    if (s.dot !== void 0) return dot(s.dot, num2(s.x), num2(s.y), num2(s.r));
    if (s.grid !== void 0) return grid(s.grid, box2.width, box2.height, s.every, num2(s.alignX), num2(s.alignY));
    if (s.ticks !== void 0) return ticks(s.ticks, num2(s.from), num2(s.to), num2(s.y), s.every, s.short, s.long, s.longEvery, s.until === void 0 ? num2(s.to) : num2(s.until), s.cross === void 0 ? null : num2(s.cross));
    throw new Error(`not a shape: ${JSON.stringify(s)}`);
  };
  return { svg: frame.layers.map((layer) => {
    let inside = [...layer.shapes.all ?? [], ...layer.shapes[screen] ?? []].map(draw).join("");
    return `<svg xmlns="${SVG}"${layer.class ? ` class="${layer.class}"` : ""} viewBox="0 0 ${box2.width} ${box2.height}" width="${box2.width}" height="${box2.height}">${inside}</svg>`;
  }).join(""), css: frameCss(frame) };
}

// src/shared/frames/plain.ts
var plain = () => ({ svg: "", css: "" });

// src/shared/frames/index.ts
var drawn = (look2) => {
  let frame = look2.game.frame;
  return (box2, at) => drawFrame(frame, box2, at);
}, FRAMES = { plain, console: drawn(LOOK_FILES.console), neon: drawn(LOOK_FILES.neon), tube: drawn(LOOK_FILES.terminal) }, homePart = (frame) => frame ? (box2, at) => drawFrame(frame, box2, at) : null, HOME_DRESS = Object.fromEntries(Object.entries(LOOK_FILES).map(([name2, look2]) => {
  let home = look2.home;
  return [name2, { page: homePart(home.frame), foot: homePart(home.footFrame) }];
}));

// src/shared/looks.json
var looks_default = {
  headstock: { frame: "plain", room: "none", tab: "box" },
  console: { frame: "console", room: "boxed", tab: "block" },
  terminal: { frame: "tube", room: "thin", tab: "bracket" },
  neon: { frame: "neon", room: "thin", tab: "pill" }
};

// src/shared/look-data.ts
var FIELDS = {
  /** The art around the game: none, or a look's frame part (frames/index.ts). */
  frame: ["plain", "console", "neon", "tube"],
  /** How much room the screen keeps around its parts for the frame: none; thin; or boxed, room for a
   * border round the header and another round the board, two bars where they meet (Console, Q3). */
  room: ["none", "thin", "boxed"],
  /** The string names' tabs: small boxes; tall blocks filling each string's row; tall pills, round at
   * the right; or tall blocks between brackets (Matt's mocks: Console, Neon, Terminal). */
  tab: ["box", "block", "pill", "bracket"]
}, PLAIN = { frame: "plain", room: "none", tab: "box" };
function checkLook(value) {
  if (typeof value != "object" || value === null || Array.isArray(value)) return ["not a set of fields"];
  let problems = [];
  for (let key2 of Object.keys(value)) Object.hasOwn(FIELDS, key2) || problems.push(`unknown key ${key2}`);
  for (let [key2, values] of Object.entries(FIELDS)) {
    if (!Object.hasOwn(value, key2)) {
      problems.push(`no ${key2}`);
      continue;
    }
    let v = value[key2];
    (typeof v != "string" || !values.includes(v)) && problems.push(`${key2} is not one of ${values.join(", ")}`);
  }
  return problems;
}
var LOOK_DATA = looks_default;
function lookData(name2) {
  let data = Object.hasOwn(LOOK_DATA, name2) ? LOOK_DATA[name2] : void 0;
  return data !== void 0 && checkLook(data).length === 0 ? data : PLAIN;
}
var dressFor = (look2) => ({ art: FRAMES[look2.frame], room: look2.room, tab: look2.tab });

// src/shared/broken-view.ts
var BROKEN = "Broken (for testing)";
function brokenView(place) {
  let shown2 = !1;
  return {
    show() {
      if (shown2) throw new Error("The broken look fails to draw, for testing");
      shown2 = !0, place.append("Half drawn by the broken look");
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
  draw(make3, kind2) {
    this.clear();
    try {
      let view = make3(this.place, this.actions);
      this.view = view, this.kind = kind2, this.last !== null && view.show(this.last);
    } catch (error) {
      this.failed(error, kind2);
    }
  }
  /** A view failed: it goes, emptying the place it may have half drawn; then the fallback, unless that was what failed. */
  failed(error, kind2) {
    this.clear(), this.options.report(error), kind2 === "asked" && this.options.fallback && this.draw(this.options.fallback, "fallback");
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
      let mic2 = await this.open((now2) => {
        stopped = now2, attempt === this.attempt && this.mic && tell();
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
  constructor(song, round2, now2) {
    this.rate = song.tempo / 60 * (round2.mode === "waits" ? 1 : round2.speed), this.from = -song.beatsPerBar, this.since = now2, this.holdAt = 1 / 0;
  }
  position(now2) {
    return Math.min(this.from + (now2 - this.since) * this.rate, this.holdAt);
  }
  /** Stop at this place until told otherwise. */
  holdFor(position, now2) {
    this.from = this.position(now2), this.since = now2, this.holdAt = position;
  }
  /** Go straight to a place, for a player who is ahead of the notes. */
  jumpTo(position, now2) {
    this.from = position, this.since = now2;
  }
  seconds(beats2) {
    return beats2 / this.rate;
  }
};

// src/practice/leeway.ts
var FLOOR = { full: 0.08, close: 0.15, reach: 0.3 }, SHARE = { full: 0.12, close: 0.25, reach: 0.45 }, CAP = { full: 0.2, close: 0.4, reach: 0.6 }, side = (seconds) => ({
  full: Math.min(CAP.full, Math.max(FLOOR.full, seconds * SHARE.full)),
  close: Math.min(CAP.close, Math.max(FLOOR.close, seconds * SHARE.close)),
  reach: Math.min(CAP.reach, Math.max(FLOOR.reach, seconds * SHARE.reach))
});
function leeway(song, secondsPerBeat) {
  let starts = [...new Set(song.notes.map((n2) => n2.start))].sort((a, b) => a - b), longest = /* @__PURE__ */ new Map();
  for (let n2 of song.notes) longest.set(n2.start, Math.max(longest.get(n2.start) ?? 0, n2.length));
  let at = new Map(starts.map((start2, k) => {
    let own2 = longest.get(start2), before = k > 0 ? start2 - starts[k - 1] : own2, after = k < starts.length - 1 ? starts[k + 1] - start2 : own2;
    return [start2, { early: side(before * secondsPerBeat), late: side(after * secondsPerBeat) }];
  }));
  return song.notes.map((n2) => at.get(n2.start));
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
    return next2 === null ? [] : this.song.notes.filter((n2, i) => n2.start === next2 && (this.chords || this.open.has(i)));
  }
  /** The notes just before the next ones, which a late strum may still be: the last notes once nothing is due. Empty at the start. */
  get before() {
    let next2 = this.next() ?? 1 / 0, starts = this.song.notes.map((n2) => n2.start).filter((s) => s < next2);
    return starts.length ? this.song.notes.filter((n2) => n2.start === Math.max(...starts)) : [];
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
    let notes = this.song.notes, at = (start2) => [...notes.keys()].filter((i) => notes[i].start === start2), inReach = [...new Set([...notes.keys()].filter((i) => this.inReach(i, late(i))).map((i) => notes[i].start))].sort((a, b) => Math.abs(late(at(a)[0])) - Math.abs(late(at(b)[0])) || a - b), fits = (start2) => heard.pitches.every((p) => at(start2).some((i) => Math.abs(p - notes[i].pitch) * 100 <= 60)), chord = [...inReach, ...this.before.slice(0, 1).map((n2) => n2.start)].find(fits);
    if (chord === void 0) {
      let nearest = near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0] ?? null;
      return heard.pitches.map((pitch) => ({ kind: "wrong", near: nearest, pitch }));
    }
    return this.pair(heard, at(chord).filter((i) => this.open.has(i)), late, at(chord));
  }
  /** A strum the listener refused, in time with the music: the nearest chord in reach is unsure, so it is never called missed.
   * Returns that chord's notes still to be played, or none if no chord was in reach. */
  refused(position, secondsPerBeat) {
    let late = (i) => (position - this.song.notes[i].start) * secondsPerBeat, nearest = [...this.open].filter((i) => this.inReach(i, late(i))).sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0];
    if (nearest === void 0) return [];
    let chord = [...this.open].filter((i) => this.song.notes[i].start === this.song.notes[nearest].start);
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
    return this.song.notes.some((n2, j) => j !== i && n2.start === start2) || void 0;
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
  let row = TABLE.find((r) => r.instrument === instrument && r.level === level) ?? TABLE.find((r) => r.instrument === "Guitar" && r.level === level);
  return { maxMissing: row.maxMissing, maxUnexplainedShare: row.maxUnexplainedShare, redAfter: row.redAfter };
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
var WHY = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "microphoneMissing", ListenerError: "listenerMissing" }, RESULT_SECONDS = 4, KEPT_SECONDS = 3, TRIES = 3, THINKING = 0.15, THINKING_CHORDS = 0.35, SOUND_LAG = 2, NOT_PLAYED = 1, Controller = class {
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
    let now2 = this.clock();
    if (this.screen === "roundOver" && this.rest !== "tap" && now2 - this.resultAt >= this.rest && this.result)
      this.result.next !== "finished" && (this.round = this.result.next, this.beginRound(this.rest === 0));
    else if (this.screen === "playing" && this.conductor && this.matcher) {
      if (this.result && (this.round.mode === "keepsTime" ? this.conductor.position(now2) >= this.startsAt : now2 - this.roundAt >= KEPT_SECONDS) && (this.result = null), this.round.mode === "keepsTime") {
        let chords = this.hearsChords, passed = this.matcher.passed(this.conductor.position(this.judgedUntil(now2) - this.parts.delay.seconds - (chords ? THINKING_CHORDS : THINKING)), this.conductor.seconds(1));
        this.take(passed), chords && passed.length && this.hint();
      }
      (this.round.mode === "waits" ? this.matcher.next() === null : this.conductor.position(now2) >= this.song.length && this.matcher.next() === null) && this.endRound(now2);
    } else return;
    this.send();
  }
  /** How far notes may be judged: up to now, but no further than the sound has been heard, unless it stopped coming (SOUND_LAG). */
  judgedUntil(now2) {
    let heard = this.parts.ears.heardUntil?.() ?? null;
    return heard === null ? now2 : Math.min(now2, Math.max(heard - this.pausedFor, now2 - SOUND_LAG));
  }
  hear(heard) {
    let played = heard.at - this.parts.delay.seconds;
    if (this.pausedAt !== null && played > this.pausedAt || this.screen !== "playing" || !this.conductor || !this.matcher || !this.song) return;
    this.parts.stayAwake(!0);
    let at = played - this.pausedFor, position = this.conductor.position(at);
    if (!(at < this.roundAt)) {
      if (this.round.mode === "keepsTime")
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
    let start2 = this.song.notes[notes[0]].start, chord = this.song.notes.filter((n2) => n2.start === start2).map((n2) => n2.pitch);
    this.run.refused(chord) >= this.rules.redAfter && this.take(this.matcher.close(notes));
  }
  play(song) {
    this.leaveSong(), this.song = song, this.screen = "playing", this.songHasChords = song.notes.some((n2, i) => n2.start === song.notes[i + 1]?.start);
    let first = this.upcoming();
    this.round = first === "finished" ? { mode: "waits" } : first, this.marks = song.notes.map(() => null), !this.parts.ears.chords && this.songHasChords ? this.problem = "cannotHearChords" : this.listening === "yes" && this.beginRound(), this.send();
  }
  /** Keeping the score shows it during the count. */
  beginRound(keepScore = !1) {
    let song = this.song, now2 = this.clock();
    this.screen = "playing", this.heard = null, keepScore || (this.result = null), this.tries = this.startsAt = 0, this.facts = [], this.marks = song.notes.map(() => null), this.conductor = new Conductor(song, this.round, now2), this.roundAt = now2, this.leeway = leeway(song, this.conductor.seconds(1)), this.matcher = new Matcher(song, { chords: this.hearsChords, leeway: this.leeway }), this.run = new StrumRun(), this.plays++, this.began = this.parts.now(), this.skipped = 0, this.round.mode === "waits" && this.conductor.holdFor(this.matcher.next(), now2), this.hint();
  }
  endRound(now2) {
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
    this.result = { score: result.score, of: this.round, next: next2 }, this.resultAt = now2, this.screen = next2 === "finished" ? "finished" : "roundOver", this.parts.ears.expect([]), this.tell(!0, result.score, now2);
  }
  /** Tells the recorder about the round under way, finished or not. Nothing is under way between rounds. */
  tell(done, score = null, now2 = this.clock()) {
    if (!this.parts.record || !this.song || !this.conductor || !done && this.screen !== "playing" || !done && !this.facts.length && now2 - this.roundAt < NOT_PLAYED) return;
    let count3 = (kind2) => this.facts.filter((f) => f.kind === kind2).length;
    try {
      this.parts.record.round({
        play: this.plays,
        began: this.began,
        song: this.song,
        round: this.round,
        chosen: this.chosenSpeed !== null,
        done,
        score,
        seconds: now2 - this.roundAt,
        counts: { right: count3("played"), missed: count3("missed"), unclear: count3("cannotTell") - this.skipped, wrong: count3("wrong") + this.wrongChords, skipped: this.skipped }
      });
    } catch {
    }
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
    let due3 = this.matcher.due.map((n2) => n2.pitch);
    if (!this.hearsChords) return this.parts.ears.expect(due3);
    this.run.chord(due3);
    let before = this.round.mode === "waits" ? [] : this.matcher.before.map((n2) => n2.pitch);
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
  allowed(n2) {
    return Math.min(0.25, Math.max(0, n2 || 0));
  }
};

// src/shared/microphone.ts
async function openMicrophone(onSound, onInterrupted) {
  if (!navigator.mediaDevices) throw new DOMException("", "NotSupportedError");
  let stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: !1, noiseSuppression: !1, autoGainControl: !1, channelCount: 1 }
  }), track = stream.getAudioTracks()[0], context = new AudioContext(), check = () => onInterrupted(track.muted || track.readyState === "ended" || context.state !== "running"), close = () => {
    context.onstatechange = null, track.stop(), context.close();
  };
  try {
    await context.audioWorklet.addModule("capture-worklet.js");
    let capture = new AudioWorkletNode(context, "capture", { numberOfOutputs: 0 });
    capture.port.onmessage = (e) => onSound(e.data), context.createMediaStreamSource(stream).connect(capture), await context.resume();
  } catch (e) {
    throw close(), e;
  }
  return track.onmute = track.onunmute = track.onended = context.onstatechange = check, check(), { rate: context.sampleRate, settings: track.getSettings(), label: track.label, close };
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
  /** What is due. With `chords`, a strum is checked against the due chord and the one before; without, only single notes are heard. */
  expect(pitches, chords) {
    let numbers = chords ? [chords.rules.maxMissing, chords.rules.maxUnexplainedShare, pitches.length, ...pitches, chords.before.length, ...chords.before] : [0, 0, 0, 0];
    if (numbers.length > this.wasm.expect_numbers()) {
      this.expect([]);
      return;
    }
    new Float64Array(this.wasm.memory.buffer, this.wasm.expect_ptr(), numbers.length).set(numbers), this.wasm.expect(numbers.length);
  }
  /** Times are in seconds of sound since the start. */
  push(sound) {
    let heard = [], most = this.wasm.input_samples();
    for (let from = 0; from < sound.length; from += most) {
      let part = sound.subarray(from, from + most), at = this.wasm.input_ptr();
      new Float32Array(this.wasm.memory.buffer, at, part.length).set(part);
      let length = this.wasm.push(part.length), out = this.wasm.output_ptr(), numbers = [...new Float64Array(this.wasm.memory.buffer, out, length)];
      for (; numbers.length; ) {
        let [time, count3] = numbers.splice(0, 2);
        heard.push(count3 < 0 ? { at: time, pitches: [], refused: !0 } : { at: time, pitches: numbers.splice(0, count3) });
      }
    }
    return heard;
  }
}, SoundClock = class {
  zero = 1 / 0;
  latest = 0;
  /** `soundSeconds` of sound had arrived by `now`. */
  arrived(soundSeconds, now2) {
    let zero2 = now2 - soundSeconds;
    this.zero = Math.min(zero2, this.zero + Math.max(0, now2 - this.latest) * 5e-4), this.latest = now2;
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
  /** When the sound taken so far was recorded, on the game's clock. Null until this opening takes some. */
  until = null;
  /** `open` defaults to the page's own microphone; a page with other listeners passes a shared one. */
  constructor(listener, now2, open = openMicrophone, { chords = !1 } = {}) {
    this.listener = listener, this.now = now2, this.openMicrophone = open, this.chords = chords;
  }
  async open(hear, interrupted) {
    let listener = await this.listener();
    this.until = null;
    let samples = 0, rate = 0, clock = new SoundClock(), cut = !1, onInterrupted = (now2) => {
      now2 ? cut = !0 : cut && (cut = !1, clock = new SoundClock()), interrupted(now2);
    }, take = (sound) => {
      samples += sound.length, clock.arrived(samples / rate, this.now());
      for (let h of listener.push(sound)) hear({ ...h, at: clock.at(h.at) });
      this.until = clock.at(samples / rate);
    }, early = [], microphone = await this.openMicrophone((sound) => {
      rate ? take(sound) : early.push(sound);
    }, onInterrupted);
    return listener.start(microphone.rate), rate = microphone.rate, this.chords && (this.listening = listener, listener.expect(...this.latest)), early.forEach(take), microphone;
  }
  heardUntil() {
    return this.until;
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
function frameWords(r) {
  let n2 = (v) => v === void 0 ? "\u2013" : String(Math.round(v));
  return [`Frame ${n2(r?.typical)} ms, worst ${n2(r?.worst)}`, `Over 50: ${n2(r?.over)}, longest ${n2(r?.longest)}`];
}

// src/practice/frame-readout.ts
var EVERY = 500, CSS2 = `#frame-times{position:fixed;z-index:1;pointer-events:none;contain:content;white-space:nowrap;background:var(--back);color:var(--ink);border-radius:4px;
font-family:var(--smallFont);font-weight:600;font-variant-numeric:tabular-nums;line-height:1.35;padding:0 .4em}#frame-times.row{display:flex;gap:.8em}`;
function frameReadout(place, times) {
  let style = document.createElement("style"), box2 = document.createElement("div"), lines = [document.createElement("div"), document.createElement("div")];
  style.textContent = CSS2, box2.id = "frame-times", box2.hidden = !0, box2.setAttribute("aria-hidden", "true"), box2.append(...lines), document.head.append(style), document.body.append(box2);
  let put2 = () => {
    let seen = (css) => {
      let e = place.querySelector(css), r = e?.getBoundingClientRect();
      return r && r.width && r.height ? r : null;
    }, facts = seen(".play .facts"), at = facts ?? seen(".play .ribbon") ?? seen(".play .speed"), board = seen(".play .board");
    if (!at || !board) {
      box2.hidden = !0;
      return;
    }
    let zoom = Number(place.style.getPropertyValue("--z")) || 1, upright = innerHeight >= innerWidth, row = !!facts && !upright;
    box2.hidden = !1, box2.className = row ? "row" : "", box2.style.fontSize = `${(facts ? 14 : 11) * zoom}px`, box2.style.top = `${at.top}px`, upright ? (box2.style.left = "auto", box2.style.right = `${document.documentElement.clientWidth - board.right}px`) : (box2.style.left = `${at.left}px`, box2.style.right = "auto");
  }, written = -1 / 0;
  return (at, open) => {
    if (times.frame(at), !open) {
      box2.hidden = !0, written = -1 / 0;
      return;
    }
    at - written < EVERY || (written = at, frameWords(times.read()).forEach((words, i) => {
      lines[i].textContent = words;
    }), put2());
  };
}

// src/practice/pacer.ts
var round = (n2) => Math.round(n2 * 100) / 100, stepPacer = {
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
  constructor(now2, sound, random = () => Math.random(), players = PLAYERS) {
    this.now = now2, this.sound = sound, this.random = random, this.players = players;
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
    let now2 = this.now(), p = this.players[this.player] ?? PLAYERS["Plays well"], key2 = `${s.song.title} ${s.roundNumber}`, again = s.position < this.position;
    if (this.position = s.position, (`${s.round.mode} ${key2}` !== this.counting || again) && (this.counting = `${s.round.mode} ${key2}`, this.strums = 0), s.round.mode === "waits") {
      this.due.length && now2 >= this.ready && s.position >= (s.song.notes[s.marks.findIndex((m) => !m)]?.start ?? 0) - 0.05 && (this.ready = now2 + (this.pluck(now2, [...this.due], !1) ? 1.5 : 0.45));
      return;
    }
    let beat = 60 / s.song.tempo / s.round.speed;
    if (key2 !== this.round || again) {
      this.round = key2;
      let wobble = /* @__PURE__ */ new Map();
      this.plans = s.song.notes.flatMap((n2) => {
        wobble.has(n2.start) || wobble.set(n2.start, this.random() < p.misses ? null : (this.random() + this.random() - 1) * p.off * 1.6);
        let off = wobble.get(n2.start);
        if (off === null) return [];
        let wrong = this.random() < p.wrong;
        return [{ at: n2.start + off / beat, pitch: n2.pitch + (wrong ? 1 : 0), wrong }];
      }).sort((a, b) => a.at - b.at), p.upStrums && this.plans.push(...this.upStrums(s.song.notes, wobble, beat)), this.plans.sort((a, b) => a.at - b.at);
    }
    for (; this.plans.length && this.plans[0].at <= s.position; ) {
      let { at } = this.plans[0], together = [], wrong = !1, up = !1;
      for (; this.plans.length && this.plans[0].at === at; ) {
        let plan3 = this.plans.shift();
        together.push(plan3.pitch), wrong ||= plan3.wrong, up ||= !!plan3.up;
      }
      this.pluck(now2 - (s.position - at) * beat, up ? together.reverse() : together, wrong, up);
    }
  }
  /** Each chord played, strummed again from the thinnest string, halfway to the next notes (or through its own length, at the end). */
  upStrums(notes, wobble, beat) {
    return [...wobble].flatMap(([start2, off]) => {
      let chord = notes.filter((n2) => n2.start === start2);
      if (off === null || chord.length < 2) return [];
      let next2 = notes.find((n2) => n2.start > start2)?.start ?? start2 + Math.max(...chord.map((n2) => n2.length));
      return chord.map((n2) => ({ at: (start2 + next2) / 2 + off / beat, pitch: n2.pitch, wrong: !1, up: !0 }));
    });
  }
  /** True if the listener would have refused it. */
  pluck(at, pitches, wrong, up = !1) {
    if (pitches.length < 2) {
      for (let pitch of pitches) this.sound(pitch);
      return this.hear({ at, pitches }), !1;
    }
    let style = this.players[this.player], how = !wrong && !up && style?.strum ? style.strum(this.strums++, pitches, this.rules) : null, refused = wrong || !!how?.refused, after = 0;
    return (how?.sounds ?? pitches).forEach((pitch, i) => {
      i && (after += STRUM_GAP.least + this.random() * (STRUM_GAP.most - STRUM_GAP.least)), this.sound(pitch, after);
    }), this.hear(refused ? { at, pitches: [], refused: !0 } : { at, pitches }), refused;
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
    let earned = marks.reduce((sum, m) => sum + m.good, 0), wrong = facts.filter((f) => f.kind === "wrong").length;
    return Math.round(100 * Math.max(0, earned - wrong * 0.25) / marks.length);
  }
};

// src/practice/show-timing.ts
var showTimingFrom = (saved) => saved !== "off";

// src/shared/sealed-art.ts
var SealedArt = class {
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
  draw(part, at, covered) {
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
    if (key2 === this.drawn && this.part === part) return;
    this.drawn = key2, this.part = part, this.backing.style.clipPath = whole2 ? `path('${whole2}')` : "inset(50%)";
    let art = { svg: "", css: "" };
    try {
      art = part(box2, at);
    } catch {
    }
    this.fill(art.svg, art.css);
  }
  part = null;
  /** No art, and no backing. */
  clear() {
    this.drawn = "", this.part = null, this.backing.style.clipPath = "inset(50%)", this.fill("", "");
  }
  /** Parsed where nothing runs, and stripped of scripts and handlers, then drawn. */
  fill(svg2, css) {
    let parsed2 = document.createElement("template");
    parsed2.innerHTML = svg2;
    for (let e of parsed2.content.querySelectorAll("*")) {
      if (e.localName === "script") {
        e.remove();
        continue;
      }
      for (let a of [...e.attributes]) /^on/i.test(a.name) && e.removeAttribute(a.name);
    }
    let style = document.createElement("style");
    style.textContent = css, this.drawing.replaceChildren(style, parsed2.content);
  }
};

// src/practice/views/timing-bands.ts
function band(line2, perSecond, early, late) {
  return { x: line2 - late * perSecond, width: (early + late) * perSecond };
}
function bands(window2, line2, perSecond) {
  let { early, late } = window2;
  return {
    right: band(line2, perSecond, early.full, late.full),
    early: { x: line2 + early.full * perSecond, width: (early.close - early.full) * perSecond },
    late: { x: line2 - late.close * perSecond, width: (late.close - late.full) * perSecond }
  };
}
function rowBandLabels(r, widths, row, room = 10, least = 4) {
  let seen = (g) => ({ left: Math.max(g.x, row.left), right: Math.min(g.x + g.width, row.right) }), shows = (k) => r[k].width > 0 && seen(r[k]).right > seen(r[k]).left, middle = (k) => (seen(r[k]).left + seen(r[k]).right) / 2, kinds = ["late", "right", "early"].filter((k) => k === "right" || shows(k)), lay = (space) => {
    let half = (i) => widths[kinds[i]] / 2, at2 = kinds.map((k) => k === "right" ? r.right.x + r.right.width / 2 : middle(k)), c = kinds.indexOf("right");
    for (let i = c - 1; i >= 0; i--) at2[i] = Math.min(at2[i], at2[i + 1] - half(i + 1) - space - half(i));
    for (let i = c + 1; i < at2.length; i++) at2[i] = Math.max(at2[i], at2[i - 1] + half(i - 1) + space + half(i));
    let shift = Math.max(0, row.left - (at2[0] - half(0))) - Math.max(0, at2.at(-1) + half(at2.length - 1) - row.right);
    for (let i = 0; i < at2.length; i++) at2[i] += shift;
    return at2[0] - half(0) >= row.left - 1e-9 && at2.at(-1) + half(at2.length - 1) <= row.right + 1e-9 ? at2 : null;
  }, at = lay(room) ?? lay(least), out = { right: null, early: null, late: null };
  return at ? kinds.forEach((k, i) => {
    out[k] = at[i];
  }) : out.right = Math.min(row.right - widths.right / 2, Math.max(row.left + widths.right / 2, r.right.x + r.right.width / 2)), out;
}

// src/practice/views/spacing.ts
function spacing(lengths, width, gap, line2, speed2) {
  let sorted = [...lengths].sort((a, b) => a - b), shortest = sorted[0], typical = sorted[sorted.length >> 1], longest = sorted.at(-1), usual = Math.max(60, width / (width < 520 ? 5.5 : 8.5)), full = Math.max(usual, Math.min(usual * 6, (gap * 1.05 + 8) / shortest)), enough = Math.max(gap * 3 / typical, (width - line2 - gap) / longest), beat = Math.max(full, Math.min(full / speed2, enough));
  return { beat, spread: beat / full };
}
var WORD_ROW = 16;
function lanes(room, strings, cap = 1 / 0) {
  let row = WORD_ROW, gap = Math.max(26, Math.min(cap, (room - row) / (strings + 0.17)));
  return { gap, top: row + gap * 0.5, row, extra: Math.max(0, room - row - gap * (strings + 0.17)) };
}
function shapeFor(w, h) {
  return h >= w ? "upright" : h < 560 ? "sideways" : "wide";
}

// src/practice/views/chord-marks.ts
function wordsShownOn(notes) {
  return notes.map((n2, i) => !notes.some((m, j) => j !== i && m.start === n2.start && (m.string < n2.string || m.string === n2.string && j < i)));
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
function nextRound(now2, next2) {
  return next2 === "finished" ? "You played it at full speed!" : next2.mode === "waits" ? "Next round: the notes wait for you" : now2.mode === "waits" ? `Next round: in time, at ${speed(next2)}` : next2.speed > now2.speed ? `Faster next round: ${speed(next2)}` : next2.speed < now2.speed ? `Slower next round: ${speed(next2)}` : "Next round: same speed";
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
function follow(log, marks, shown2) {
  let kept2 = log.filter((v) => marks[v.note]), had = new Set(kept2.map((v) => v.note));
  return marks.forEach((m, i) => {
    m && shown2[i] && !had.has(i) && kept2.push({ note: i, why: m.why });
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
  let n2 = song.notes[i];
  if (song.notes.some((m, j) => j !== i && m.start === n2.start)) return "Chord";
  let names = NAMES[song.strings] ?? "", name2 = names[song.strings - n2.string] ?? "";
  return `${[...names].filter((c) => c === name2).length > 1 ? n2.string === 1 ? E_STRINGS.high : E_STRINGS.low : name2} string`;
}
var newFlash = () => ({ frame: NaN, atStart: -1, last: -1 });
function flash(f, frame, right) {
  return frame !== f.frame && (f.frame = frame, f.atStart = f.last), f.last = right, f.atStart >= 0 && right > f.atStart;
}

// src/practice/views/game-words.ts
function due(s) {
  let song = s.song, next2 = s.marks.findIndex((m) => !m);
  return next2 < 0 || s.screen !== "playing" ? [] : song.notes.filter((n2, i) => n2.start === song.notes[next2].start && !s.marks[i]);
}
function gameWords(s) {
  let song = s.song, counting = !!s.result && s.screen === "playing" && s.round.mode === "keepsTime" && !s.problem && !s.paused, chip = counting ? `${s.result.score}% \xB7 ${nextRound(s.result.of, s.result.next)}` : `Round ${Math.max(1, s.roundNumber)} \xB7 ${speed(s.round)}`, message = s.problem ? [problemText(s.problem, s.listening === "starting")] : s.paused ? [pausedText(s.listening === "starting")] : s.result && !counting ? [`${s.result.score}%`, nextRound(s.result.of, s.result.next)] : [], best2 = s.best && `Best ${s.best.score}% at ${s.best.speed === 1 ? "full speed" : `${Math.round(s.best.speed * 100)}% speed`}`, facts = [s.tuning ? `${song.instrument} \xB7 ${s.tuning}` : song.instrument, best2].filter((f) => !!f), { right, of } = scoreOf(s.marks), heard = s.screen === "playing" && !s.paused && !s.problem ? heardText(s.heard, due(s).map((n2) => n2.pitch), s.refusedChord) : "", count3 = s.round.mode === "keepsTime" && s.position < s.startsAt && s.screen === "playing" && !s.problem ? String(Math.ceil(s.startsAt - s.position)) : "";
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
.screen .bracket{stroke:var(--tabInk)}.screen .string{stroke:var(--faint)}.screen .bar{stroke:var(--faint);stroke-width:2;opacity:.55}.screen .line{stroke:var(--play);stroke-width:5;stroke-linecap:round;filter:url(#playGlow)}.screen .name{fill:var(--tabInk)}
.screen .tab.s1{fill:var(--string1)}.screen .tab.s2{fill:var(--string2)}.screen .tab.s3{fill:var(--string3)}.screen .tab.s4{fill:var(--string4)}.screen .tab.s5{fill:var(--string5)}.screen .tab.s6{fill:var(--string6)}
.screen .note rect{fill:var(--note)}.screen .fret{font-weight:700;fill:var(--noteInk)}
/* A note's body has its own glow (its filter attribute: tab-view.ts), on only while it is right. */
.screen .note.right rect{fill:var(--good)}.screen .note:not(.right) rect{filter:none}.screen .note.early rect,.screen .note.late rect{fill:var(--ink)}
.screen .note.missed rect,.screen .note.notJudged rect{fill:var(--panel);stroke:var(--soft);stroke-dasharray:4 4}.screen .note.missed .fret,.screen .note.notJudged .fret{fill:var(--soft)}
.screen .note.wrongChord rect{fill:var(--sharp)}
/* Show timing: the due note's leeway, Right stronger than Early and Late, each in its own colour and
   with its word. Each band is a unit-wide rectangle placed and stretched by tab-view.ts, so it slides from
   one note's window to the next; its edges keep their width. */
.screen .timing rect,.screen .timing text{transform-box:view-box;transform-origin:0 0;transition:transform .15s}.screen .timing rect{stroke-width:2;vector-effect:non-scaling-stroke;fill-opacity:.18}.screen .timing text{font-weight:600}
.screen .timing .right{fill:var(--bandRight);stroke:var(--bandRight)}.screen .timing rect.right{fill-opacity:.25}.screen .timing .early{fill:var(--bandEarly);stroke:var(--bandEarly)}.screen .timing .late{fill:var(--bandLate);stroke:var(--bandLate)}
.screen .timing.still rect,.screen .timing.still text{transition:none}@media(prefers-reduced-motion:reduce){.screen .timing rect,.screen .timing text{transition:none}}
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
.screen .said{display:inline-block;box-sizing:border-box;min-width:6.6em;min-height:1.6em;padding:2px 16px;border-radius:999px;border:2px solid transparent;font-size:22px;line-height:1.3;font-weight:700;text-align:center;white-space:nowrap;color:var(--noteInk);background:var(--panel)}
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
/* The page's control: bottom right upright, top right on its side (X4); hidden while a song shows, where
   the game's own is the last of its buttons (G.all.6). */
:root{--safeBottom:max(12px,env(safe-area-inset-bottom,0px))}
#gear{position:fixed;z-index:2;right:max(12px,env(safe-area-inset-right));bottom:var(--safeBottom)}
@media(orientation:landscape){#gear{top:12px;bottom:auto}}
body:has(.screen .play .board) #gear{display:none}
`;

// src/shared/settings-control.ts
function gearIcon() {
  let NS = "http://www.w3.org/2000/svg", make3 = (tag, set) => {
    let e = document.createElementNS(NS, tag);
    for (let [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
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

// src/practice/views/tab-view.ts
var WAITING = 0.5, NAMES2 = { 6: "EADGBE", 4: "GCEA" }, TAB = 30, WORDS = 11, LINE_LEAST = 94, VOICE_EVERY = 1, svg = (tag, set = {}) => {
  let e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (let k in set) e.setAttribute(k, String(set[k]));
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
  /** Draws the art again when any part of the screen changes size. */
  framing = new ResizeObserver(() => this.frame());
  /** The state whose buttons the verdicts were last fitted beside: on its side the verdicts' room is
   * what the buttons leave ("Pause" and "Carry on" differ). Refitted in show(), when the game's state
   * changes them, not from an observer: fitting moves the header, which an observer would see in the
   * same frame (a loop the browser reports). */
  fittedFor = "";
  constructor(place, actions, dress3 = { art: () => ({ svg: "", css: "" }), room: "none" }) {
    this.place = place, this.actions = actions, this.dress = dress3;
    let style = box("style");
    this.say(style, tab_default + controlCss), add(place, style), this.art = new SealedArt(place), add(place, box("div", "screen"), this.glowSize), this.glowChanged.observe(this.glowSize), this.screen.dataset.room = dress3.room, this.resized = new ResizeObserver(() => {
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
    let { message, lanes: lanes2, ghost, number } = this.parts, now2 = /* @__PURE__ */ new Set();
    if (!message.hidden) {
      let m = message.getBoundingClientRect(), under = (e) => {
        let r = e.getBoundingClientRect();
        return r.width > 0 && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top;
      };
      for (let e of lanes2.querySelectorAll(".note .fret, .timing text")) under(e) && now2.add(e);
      [...ghost.children].forEach((box2, i) => {
        let trio = [box2, number.children[2 * i], number.children[2 * i + 1]].filter(Boolean);
        if (trio.some(under)) for (let e of trio) now2.add(e);
      });
    }
    for (let e of this.underMessage) now2.has(e) || e.style.removeProperty("opacity");
    for (let e of now2) e.style.opacity = "0";
    this.underMessage = now2;
  }
  build(song) {
    let board = box("div", "board"), lanes2 = svg("svg", { role: "img", "aria-label": "Notes moving along the strings" }), moving = svg("g"), ghost = svg("g", { class: "ghost" }), number = svg("g", { class: "ghost-number" }), timing = svg("g", { class: "timing" }), blocks = song.notes.map((n2, i) => {
      let g = svg("g", { class: "note" }), fret = svg("text", { class: "fret", "text-anchor": "middle" });
      return this.say(fret, String(n2.fret)), add(g, svg("rect", { rx: 7, filter: `url(#goodGlow${i})` }), fret, svg("rect", { class: "cue top" }), svg("rect", { class: "cue bottom" }), svg("path", { class: "notch" })), g;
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
    let rect2 = (e) => this.art.local(e.getBoundingClientRect()), union = (a, b) => {
      if (!b.width && !b.height) return a;
      if (!a.width && !a.height) return b;
      let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
    }, { width, height } = this.art.box(), { title, board, controls, lanes: lanes2 } = this.parts, shape = shapeFor(width, height);
    if (this.dress.room !== "none") {
      let k = this.art.scale(), moved = this.snap, edge = lanes2.getBoundingClientRect().x - moved * k + (TAB - 4) * k, snap = Math.abs(edge - Math.round(edge)) < 1e-3 ? 0 : (Math.ceil(edge) - edge) / k;
      snap !== moved && (this.snap = snap, lanes2.style.transform = snap ? `translateX(${snap}px)` : "");
    }
    let at = {
      shape,
      // The header and the facts line under it, as one: the frame goes round them all. (An iPad on its
      // side lays the scoreboard's parts out in the play's own grid, the facts under the score: tab.css.)
      // (Not the spoken words: their one-pixel box, clipped away, sits at the scoreboard's corner.)
      header: [title.closest("header") ?? title, title, this.parts.speed, this.parts.scoreboard, ...[...this.parts.scoreboard.children].filter((e) => e !== this.parts.voice), this.parts.facts].map(rect2).reduce(union),
      board: rect2(board),
      footer: rect2(controls),
      lanes: rect2(lanes2),
      tabs: TAB
    }, open = () => {
      let l = rect2(lanes2), tabs = [...lanes2.querySelectorAll(".tab")].map(rect2), column = TAB - 4, top2 = Math.min(...tabs.map((t) => t.y)), bottom = Math.max(...tabs.map((t) => t.y + t.height)), shown2 = [...board.querySelectorAll(".help > *, .message")].filter((e) => e.checkVisibility()).map(rect2), count3 = this.parts.count;
      if (count3.firstChild && board.contains(count3)) {
        let c = rect2(count3);
        shown2.push({ x: c.x - 1, y: c.y - 1, width: c.width + 2, height: c.height + 2 });
      }
      return [{ x: l.x + column, y: l.y, width: l.width - column, height: l.height }, { x: l.x, y: top2, width: column, height: bottom - top2 }, ...shown2];
    }, covered = [...play.children].flatMap((e) => e === board && this.dress.room !== "none" ? open() : [rect2(e)]);
    this.art.draw(this.dress.art, at, [...covered, ...(this.dress.cover?.() ?? []).map((r) => this.art.local(r))]);
  }
  /** A string's tab, in the look's shape (look data, tab): a small box; or, as in Matt's mocks, tall
   * (as tall as a note) in the frame's left column: a block, a pill round at the right, or a block
   * between brackets in the tab's writing colour. */
  tab(string, gap) {
    let shape = this.dress.tab ?? "box", w = TAB - 4, h = gap * 0.8, top2 = this.y(string) - h / 2, cls = `tab s${string}`;
    if (shape === "box") return [svg("rect", { class: cls, x: 0, y: top2, width: w, height: h, rx: 4 })];
    if (shape === "pill") {
      let r = Math.min(w, h / 2);
      return [svg("path", { class: cls, d: h / 2 <= w ? `M0 ${top2}H${w - r}A${r} ${r} 0 0 1 ${w - r} ${top2 + h}H0Z` : `M0 ${top2}H${w - r}A${r} ${r} 0 0 1 ${w} ${top2 + r}V${top2 + h - r}A${r} ${r} 0 0 1 ${w - r} ${top2 + h}H0Z` })];
    }
    let block = svg("rect", { class: cls, x: 0, y: top2, width: w, height: h, rx: 3 });
    if (shape === "block") return [block];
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
    return spacing(this.song.notes.map((n2) => n2.length), this.width, this.gap, this.line, this.speed);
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
    this.width = width, this.height = room, this.zoom = zoom, this.glowing(), { gap: this.gap, top: this.top } = lanes(room, song.strings, 160 / zoom), this.note = Math.min(this.gap * 0.7, 96 / zoom);
    let gap = this.gap, nb = this.nb, { beat, spread } = this.spacing(), big = this.fb * 0.52;
    this.beat = beat;
    let low = this.y(song.strings), height = low + gap * 0.67, top2 = this.y(1), names = NAMES2[song.strings] ?? "", letter = Math.min(22, Math.max(16, gap * 0.8 * 0.31));
    lanes2.setAttribute("viewBox", `0 0 ${width} ${height}`), lanes2.setAttribute("height", String(height));
    let still = Array.from({ length: song.strings }, (_, i) => [
      svg("path", { class: "string", d: `M${TAB} ${this.y(i + 1)}H${width}`, "stroke-width": 1.1 + i * 0.4 }),
      // Each string's name on its own tab, coloured by string (string 1 the thinnest).
      ...this.tab(i + 1, gap),
      this.named(svg("text", { class: "name", x: (TAB - 4) / 2, y: this.y(i + 1) + letter * 0.37, "font-size": letter, "text-anchor": "middle" }), names[song.strings - 1 - i] ?? "")
    ]).flat(), clip = svg("clipPath", { id: "lanes" });
    add(clip, svg("rect", { x: TAB, y: 0, width, height }));
    let clipped = svg("g", { "clip-path": "url(#lanes)" });
    add(clipped, moving), moving.querySelectorAll(".bar").forEach((b) => b.remove());
    for (let b = song.pickup; b <= song.length; b += song.beatsPerBar) addFirst(moving, svg("path", { class: "bar", d: `M${b * beat - 4 * spread - 5} ${top2}V${low}` }));
    blocks.forEach((g, i) => {
      let n2 = song.notes[i], x = n2.start * beat, [rect2, fret, top3, bottom, notch] = g.children, y = this.y(n2.string), wide = Math.max(20, n2.length * beat - 8 * spread), set = (e, to) => {
        for (let k in to) e.setAttribute(k, String(to[k]));
      };
      set(rect2, { x, y: y - nb * 0.4, width: wide, height: nb * 0.8 }), set(fret, { x: x + Math.min(wide / 2, nb * 0.42), y: y + big * 0.35, "font-size": big });
      let bar2 = nb * 0.1, inset = nb * 0.05, edge = y - nb * 0.4, deep = nb * 0.16, end = x + wide - Math.min(nb * 0.18, wide * 0.25);
      set(top3, { x, y: edge + inset, width: wide, height: bar2 }), set(bottom, { x, y: y + nb * 0.4 - inset - bar2, width: wide, height: bar2 }), notch.setAttribute("d", `M${end - 2 * deep} ${edge}L${end} ${edge}L${end - deep} ${edge + deep}Z`);
    }), this.band = { top: top2 - gap * 0.5, height: low - top2 + gap };
    let timed = svg("g", { "clip-path": "url(#lanes)" });
    add(timed, this.parts.timing);
    let glowFilter = (id, kind2, region) => {
      let f = svg("filter", { id, filterUnits: "userSpaceOnUse", ...region });
      return add(f, svg("feDropShadow", { class: kind2, dx: 0, dy: 0, stdDeviation: this.glow / 2 })), f;
    }, defs = svg("defs");
    add(defs, glowFilter("playGlow", "playGlow", { x: -100, y: -100, width: Math.max(width, song.length * beat) + 200, height: height + 200 }), ...blocks.map((_, i) => glowFilter(`goodGlow${i}`, "goodGlow", {}))), put(lanes2, defs, clip, ...still, timed, ghost, clipped, svg("path", { class: "line", d: `M${this.line} ${top2 - gap * 0.5}V${low + gap * 0.5}` }), this.parts.number), this.numberWide.clear(), song.notes.forEach((n2, i) => {
      this.numberWide.has(n2.fret) || this.numberWide.set(n2.fret, blocks[i].children[1].getComputedTextLength());
    }), this.glowRegions(), this.parts.count.dataset.key = "", this.fitVerdicts(), this.frame();
  }
  /** The count before a round, big enough to read from a few feet and clear of the bands, their words and
   * the notes: left of the bands where there is room for it, else over the strings, else under them. */
  placeCount(shown2) {
    let { count: count3, timing, lanes: lanes2, board, scoreboard } = this.parts, upright = innerHeight >= innerWidth, home = upright ? scoreboard : board;
    if (count3.parentElement !== home && (add(home, count3), count3.removeAttribute("style"), count3.dataset.key = ""), shown2 && upright ? scoreboard.dataset.counting = "" : delete scoreboard.dataset.counting, !shown2) return;
    if (upright) {
      let key3 = `upright ${scoreboard.clientHeight} ${shown2.length}`;
      if (count3.dataset.key === key3) return;
      count3.dataset.key = key3;
      let font2 = Math.max(44, Math.min(96, Math.floor(scoreboard.clientHeight / 1.4)));
      Object.assign(count3.style, { fontSize: `${font2}px`, lineHeight: "1" });
      return;
    }
    let xs = [...timing.querySelectorAll("rect")].map((r) => Number(r.getAttribute("data-x"))), left = Math.min(this.line - this.gap * 0.45, ...xs), beside = left - TAB - 8, k = this.art.scale(), top2 = (lanes2.getBoundingClientRect().top - board.getBoundingClientRect().top) / k, room = board.clientHeight, FRAME = 21, foot = top2 + lanes2.getBoundingClientRect().height / k, above = top2 + this.band.top - (WORDS + 1) - 8 - FRAME, below = room - foot - FRAME + 1, key2 = `${beside} ${above} ${below} ${room} ${shown2.length}`;
    if (count3.dataset.key === key2) return;
    count3.dataset.key = key2;
    let READ = 44, x, y, w, h;
    beside >= READ || beside >= above && beside >= below ? [x, y, w, h] = [TAB + 4, 0, beside, room] : (h = Math.max(above, below), y = above >= below ? 0 : room - below - 2, w = Math.min(2 * h, this.width - TAB), x = Math.max(TAB, this.line - w / 2));
    let put2 = (font2) => {
      this.parts.measure.style.fontSize = `${font2}px`;
      let r = this.parts.measure.getBoundingClientRect(), type = { width: r.width / k, height: r.height / k }, line2 = Math.ceil(type.height - 0.01), wide = Math.ceil(type.width * shown2.length + font2 * 0.1);
      return Object.assign(count3.style, { left: `${x + (w - wide) / 2}px`, width: `${wide}px`, top: `${y + (h - line2) / 2}px`, height: `${line2}px`, fontSize: `${font2}px`, lineHeight: `${line2}px` }), Math.max(line2 / h, wide / w);
    }, font = Math.round(Math.min(w * 0.9, h / 1.15, 160)), over = put2(font);
    over > 1 && put2(Math.floor(font / over));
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
    let line2 = this.parts.facts, spans = [...line2.children], hidden = spans.map(() => !1), show2 = () => {
      let before = null;
      spans.forEach((f, i) => {
        delete f.dataset.row, f.hidden = hidden[i], this.say(f, before && !hidden[i] ? `\xB7 ${this.facts[i] ?? ""}` : this.facts[i] ?? ""), !hidden[i] && (before && f.offsetTop > before.offsetTop && (f.dataset.row = "", this.say(f, this.facts[i] ?? "")), before = f);
      });
    }, back2 = this.standIn(this.parts.pill, MARK.wrongChord, "said wrongChord");
    delete line2.dataset.small, show2();
    let over = () => line2.scrollHeight > line2.clientHeight + 0.5 || line2.scrollWidth > line2.clientWidth + 0.5;
    over() && (line2.dataset.small = "", show2());
    for (let i of [1, 0]) spans[i] && over() && (hidden[i] = !0, show2());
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
  glowing() {
    let glow = parseFloat(getComputedStyle(this.place).getPropertyValue("--glow")) || 0;
    glow !== this.glow && (this.glow = glow, this.song && (this.parts.lanes.querySelectorAll("feDropShadow").forEach((f) => f.setAttribute("stdDeviation", String(glow / 2))), this.glowRegions()));
  }
  /** Each note's glow reaches as far round its body as its blur does (3 standard deviations, where Chrome and
   * WebKit both end it, and a little for rounding), whatever the note's length. */
  glowRegions() {
    let reach = Math.ceil(this.glow * 1.5) + 2;
    this.parts.lanes.querySelectorAll("filter:not(#playGlow)").forEach((f, i) => {
      let body = this.parts.blocks[i].children[0], at = (k) => Number(body.getAttribute(k));
      for (let [k, v] of [["x", at("x") - reach], ["y", at("y") - reach], ["width", at("width") + 2 * reach], ["height", at("height") + 2 * reach]]) f.setAttribute(k, String(v));
    });
  }
  move(s, words = gameWords(s)) {
    let { moving, ghost, number, count: count3, heard, skip } = this.parts, shift = this.line - s.position * this.beat;
    moving.setAttribute("transform", `translate(${shift} 0)`);
    let next2 = s.marks.findIndex((m) => !m), dueNow = due(s), key2 = dueNow.map((n2) => `${n2.string}-${n2.fret}`).join() + this.width + this.gap + " " + this.note;
    if (ghost.dataset.key !== key2) {
      ghost.dataset.key = key2;
      let g = this.nb, middle = this.line + g * 0.42;
      put(ghost, ...dueNow.map((n2) => svg("rect", { x: this.line, y: this.y(n2.string) - g * 0.42, width: g * 0.84, height: g * 0.84, rx: 8 }))), put(number, ...dueNow.flatMap((n2) => {
        let f = this.fb, wide = f * (0.14 + 0.3 * String(n2.fret).length);
        return [
          svg("rect", { x: middle - wide / 2, y: this.y(n2.string) - f * 0.3, width: wide, height: f * 0.6, rx: 4 }),
          this.named(svg("text", { x: middle, y: this.y(n2.string) + f * 0.18, "font-size": f * 0.52, "text-anchor": "middle" }), String(n2.fret))
        ];
      }));
    }
    this.uncover(dueNow, shift), this.timing(s, next2), this.say(heard, words.heard);
    let noSkip = !s.canSkip || s.paused || !!s.problem;
    skip.hidden !== noSkip && (skip.hidden = noSkip), this.say(this.parts.count, words.count), this.placeCount(words.count);
    let shown2 = JSON.stringify([words.heard, skip.hidden, words.count, count3.dataset.key]);
    shown2 !== this.shown && (this.shown = shown2, this.frame());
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
    let song = this.song, g = this.nb, middle = this.line + g * 0.42, now2 = /* @__PURE__ */ new Set(), edged = /* @__PURE__ */ new Set(), patches = dueNow.map((n2) => ({ string: n2.string, half: this.fb * (0.14 + 0.3 * String(n2.fret).length) / 2 }));
    for (let [i, n2] of song.notes.entries()) {
      let fret = this.parts.blocks[i].children[1], x = Number(fret.getAttribute("x")) + shift, atEdge = Math.abs(x - this.width) < g || Math.abs(x - TAB) < g;
      if (Math.abs(x - middle) > g * 2 && !atEdge) continue;
      let half = (atEdge ? this.numberWide.get(n2.fret) : Number(fret.getAttribute("font-size")) * 0.62 * String(n2.fret).length) / 2, spare = Math.max(6, Number(fret.getAttribute("font-size")) * 0.25);
      if (x - half < this.width && x + half + spare > this.width || x - half < TAB + spare && x + half > TAB) {
        edged.add(i);
        continue;
      }
      patches.some((p) => p.string === n2.string && Math.abs(x - middle) < p.half + half + g * 0.25) && now2.add(i);
    }
    for (let i of this.covered) now2.has(i) || this.parts.blocks[i].children[1].removeAttribute("visibility");
    for (let i of now2) this.parts.blocks[i].children[1].setAttribute("visibility", "hidden");
    this.covered = now2;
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
    let scoreBack = this.standIn(score, scoreText(999, 999), "score"), pillBack = this.standIn(pill, MARK.wrongChord, "said wrongChord"), tally = scoreboard.querySelector(".tally"), ribbon2 = this.parts.ribbon, inside = (e) => e.scrollWidth <= e.clientWidth + 0.5, fits = () => inside(scoreboard) && inside(tally) && inside(ribbon2), tryIt = ([k, wrap, small]) => (wrap ? scoreboard.dataset.wrap = "" : delete scoreboard.dataset.wrap, small ? scoreboard.dataset.small = String(small) : delete scoreboard.dataset.small, slots.forEach((e, i) => {
      e.hidden = i < slots.length - k;
    }), fits()), choices = innerHeight >= innerWidth ? [[5, !1, 0], [5, !0, 0], [5, !0, 1], [5, !0, 2], [5, !0, 3], [4, !0, 3], [3, !0, 3]] : [[5, !1, 0], [4, !1, 0], [3, !1, 0], [5, !0, 0], [4, !0, 0], [3, !0, 0]], choice = choices.find(tryIt) ?? choices.at(-1);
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
    let latest = this.log.at(-1), shown2 = ribbon(this.log, this.k), key2 = `${this.k} ${shown2.map((v) => v ? `${v.note}${v.why}` : "-").join()}`;
    key2 !== this.drawn && (this.drawn = key2, pill.className = `said ${latest?.why ?? "blank"}`, this.say(pill, latest ? MARK[latest.why] : ""), this.say(string, latest ? stringLabel(song, latest.note) : ""), this.say(last, lastText(this.k)), slots.forEach((e, i) => {
      let v = shown2[i - (slots.length - this.k)];
      e.hidden = i < slots.length - this.k, e.className = `slot ${v ? v.why : "empty"}${v && v === latest ? " newest" : ""}`;
    }), strip2.setAttribute("aria-label", `${lastText(this.k)} ${shown2.filter((v) => v).map((v) => MARK[v.why]).join(", ") || "none yet"}`));
  }
  /** The screen reader's line: the latest verdict, changed at most once every VOICE_EVERY seconds (checked
   * each frame). A verdict coming sooner waits, and then only the latest is said: none are queued. */
  voice() {
    let v = this.voiced, latest = this.log.at(-1), now2 = performance.now() / 1e3;
    if (v.text = latest ? `${MARK[latest.why]}, ${stringLabel(this.song, latest.note)}` : "", !v.text) {
      v.said = "", this.say(this.parts.voice, "");
      return;
    }
    v.text !== v.said && now2 - v.at >= VOICE_EVERY && (v.said = v.text, v.at = now2, this.say(this.parts.voice, v.text));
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
    let KINDS3 = ["late", "right", "early"], fresh = !timing.firstChild;
    timing.classList.toggle("still", fresh), fresh && add(timing, ...KINDS3.map((k) => svg("rect", { class: k, x: 0, width: 1 })), ...KINDS3.map((k) => this.named(svg("text", { class: k, x: 0, "text-anchor": "middle" }), MARK[k])));
    let regions = bands(w, this.line, perSecond), words = /* @__PURE__ */ new Map();
    timing.querySelectorAll("text").forEach((t) => {
      t.setAttribute("font-size", String(WORDS)), t.setAttribute("y", String(this.band.top - 4)), words.set(t.getAttribute("class"), t);
    });
    let wide = (k) => words.get(k).getComputedTextLength() || WORDS * 0.62 * MARK[k].length, at = rowBandLabels(regions, { right: wide("right"), early: wide("early"), late: wide("late") }, { left: TAB, right: this.width });
    for (let k of KINDS3) {
      let r = timing.querySelector(`rect.${k}`), { x, width } = regions[k], word = words.get(k), place = at[k];
      for (let [a, v] of [["y", this.band.top], ["height", this.band.height], ["data-x", x], ["data-width", width]]) r.setAttribute(a, String(v));
      r.setAttribute("width", String(Math.max(0, width))), r.style.strokeDasharray = `0 ${Math.max(0, width)} ${this.band.height} ${Math.max(0, width)} ${this.band.height}`, r.style.transform = `translate(${x}px,0)`, place === null ? word.setAttribute("display", "none") : word.removeAttribute("display"), place !== null && (word.style.transform = `translate(${place}px,0px)`);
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
    nodes.forEach((n2, i) => {
      controls.children[i] !== n2 && controls.insertBefore(n2, controls.children[i] ?? null);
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
    let next2 = s.marks.findIndex((m) => !m), start2 = s.song.notes[next2]?.start, due3 = s.song.notes.filter((n2, i) => n2.start === start2 && !s.marks[i]), last = s.marks.filter((m) => m).at(-1);
    return [
      `Round ${Math.max(1, s.roundNumber)}, ${speed(s.round)}`,
      s.problem ? problemText(s.problem, s.listening === "starting") : s.paused ? pausedText(s.listening === "starting") : s.result ? `${s.result.score}%. ${nextRound(s.result.of, s.result.next)}` : due3.length ? `Play ${due3.map((n2) => `string ${n2.string}, ${n2.fret ? `fret ${n2.fret}` : "open"}`).join(" with ")}` : "",
      s.result || s.paused ? "" : heardText(s.heard, due3.map((n2) => n2.pitch), s.refusedChord),
      last && !s.result ? `Last note: ${MARK[last.why]}` : ""
    ].filter(Boolean);
  }
};

// src/practice/views/index.ts
var VIEWS = {
  "Scrolling tab": (place, actions, dress3) => new TabView(place, actions, dress3),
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
  let out = audio.createGain(), t = audio.currentTime + after, hz4 = 440 * 2 ** ((pitch - 69) / 12);
  out.gain.setValueAtTime(0.16, t), out.gain.exponentialRampToValueAtTime(1e-3, t + 1.3), out.connect(audio.destination);
  for (let [k, level] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.15]]) {
    let o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz4 * k, g.gain.value = level, o.connect(g).connect(out), o.start(t), o.stop(t + 1.3);
  }
}
function startGame(place, { library: library2, openMicrophone: openMicrophone2, awake: awake2, debug: debug2, news, record, players = {} }) {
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
    heardUntil: () => playing.heardUntil?.() ?? null
  }, delay = new Delay({ read: () => localStorage.getItem("delay"), write: (t) => localStorage.setItem("delay", t) }), scorer = {
    mark: (fact, round2) => simpleScorer.mark(fact, round2),
    score(facts, song, round2) {
      $("timing").dataset.facts = JSON.stringify(facts);
      let late = facts.flatMap((f) => f.kind === "played" ? [Math.abs(f.lateBy * 1e3)] : []).sort((a, b) => a - b);
      return round2.mode === "keepsTime" && ($("timing").textContent = `Last round: ${late.length} of ${song.notes.length} notes heard${late.length ? `, half of them within ${Math.round(late[late.length >> 1])} ms` : ""}. Allowing for a delay of ${Math.round(delay.seconds * 1e3)} ms.`), simpleScorer.score(facts, song, round2);
    }
  }, times = new FrameTimes(), latest, stage = null, controller = new Controller({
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
    (s.song !== latest?.song || latest.screen === "finished" && s.screen !== "finished") && times.songBegan(), latest = s, stage?.show(s), news(s);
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
  let fill = (id, names, choose) => {
    let menu3 = $(id);
    menu3.replaceChildren(...names.map((n2) => new Option(n2))), menu3.onchange = () => choose(menu3.value);
  }, chosen = Object.values(VIEWS)[0], dress3 = { ...dressFor(PLAIN), cover: pageCover }, draw = () => stage.use(chosen ? (place2, actions2) => chosen(place2, actions2, dress3) : brokenView);
  fill("view", [...Object.keys(VIEWS), ...debug2 ? [BROKEN] : []], (name2) => {
    chosen = name2 === BROKEN ? null : VIEWS[name2], draw();
  }), fill("player", [YOU, ...Object.keys(pretenders)], (name2) => {
    let before = playing;
    name2 === YOU ? playing = you : (playing = player, player.player = name2), playing !== before && (controller.leave(), controller.pageHidden(), controller.pageShown());
  }), stage.show(latest), draw();
  let timed = debug2 && new URLSearchParams(location.search).get("debug") === "" ? frameReadout(place, times) : null;
  document.addEventListener("visibilitychange", () => {
    document.hidden && times.pageHidden();
  });
  let frame = (at) => {
    requestAnimationFrame(frame), timed?.(at, !!latest.song), controller.tick(), player.play(latest);
  };
  return frame(performance.now()), { controller, dress(look2) {
    dress3 = { ...dressFor(look2), cover: pageCover }, draw();
  } };
}

// src/session/views/home-art.ts
var NONE = { page: null, foot: null }, dress = NONE, drawn2 = /* @__PURE__ */ new Set();
function dressHome(d) {
  dress = d ?? NONE;
  for (let a of drawn2) a.draw();
}
var PAGE = "position:absolute;inset:-12px calc(-1 * max(16px, env(safe-area-inset-right))) -12px calc(-1 * max(16px, env(safe-area-inset-left)));", FOOT = "position:absolute;top:0;bottom:0;left:calc(-1 * max(16px, env(safe-area-inset-left)));right:calc(-1 * max(16px, env(safe-area-inset-right)));", COVERED = ".home-top h1, .head-icon, .home-top button, .warning, .carry-on, .add, .songs li, [data-slot=settings], #gear", zero = { x: 0, y: 0, width: 0, height: 0 }, toJSON = (r) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
function within(r, origin, clip) {
  let top2 = r.top, bottom = r.bottom;
  return clip && (top2 = Math.max(top2, clip.top), bottom = Math.min(bottom, clip.bottom)), r.width <= 0 || bottom - top2 <= 0 ? zero : { x: r.left - origin.left, y: top2 - origin.top, width: r.width, height: bottom - top2 };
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
  /** `place` holds the screen (`screen`), and the page's layer after it. */
  constructor(place, screen) {
    this.place = place, this.screen = screen, place.style.position = "relative", this.page = new SealedArt(place, PAGE), this.host = place.lastElementChild.previousElementSibling, this.watching = new ResizeObserver(() => this.soon()), this.watching.observe(screen), addEventListener("resize", () => this.soon()), drawn2.add(this);
  }
  soon() {
    this.queued || (this.queued = requestAnimationFrame(() => {
      this.queued = 0, this.draw();
    }));
  }
  /** After Home is drawn (or anything on it moves): the page's art and the foot's. Elsewhere, none. */
  draw() {
    let home = this.screen.classList.contains("home") && !this.screen.hidden;
    home && hugName(this.screen);
    let column = home ? this.screen.querySelector(".start") : null;
    column !== this.column && (this.column?.removeEventListener("scroll", this.onScroll), column?.addEventListener("scroll", this.onScroll, { passive: !0 }), this.column = column), !home || !dress.page ? (this.page.clear(), delete this.place.dataset.homeArt) : this.drawPage(dress.page);
    let foot = home ? this.screen.querySelector(".home-foot") : null, shown2 = foot && getComputedStyle(foot).display !== "contents" ? foot : null;
    shown2 !== this.footPlace && (this.foot = shown2 ? new SealedArt(shown2, FOOT) : null, this.footPlace = shown2), shown2 && this.foot && dress.foot ? this.drawFoot(shown2, this.foot, dress.foot) : (this.foot?.clear(), shown2 && delete shown2.dataset.homeArt);
  }
  onScroll = () => this.soon();
  drawPage(part) {
    let origin = this.host.getBoundingClientRect(), s = this.screen, column = this.column && getComputedStyle(this.column).overflowY !== "visible" ? this.column.getBoundingClientRect() : null, rect2 = (sel, clip = null) => {
      let e = s.querySelector(sel);
      return e ? within(e.getBoundingClientRect(), origin, clip) : zero;
    }, at = {
      shape: innerHeight >= innerWidth ? "upright" : innerHeight < 600 ? "sideways" : "wide",
      heading: rect2(".home-top"),
      carryOn: rect2(".carry-on", column),
      link: rect2(".add", column),
      songs: rect2(".songs"),
      foot: (() => {
        let f = s.querySelector(".home-foot");
        return f && getComputedStyle(f).display !== "contents" ? rect2(".home-foot") : zero;
      })()
    }, covered = [...s.querySelectorAll(COVERED), ...document.querySelectorAll("#gear")].map((e) => within(e.getBoundingClientRect(), origin, null)).filter((r) => r.width > 0), box2 = this.page.box();
    this.place.dataset.homeArt = JSON.stringify({ box: box2, at }), this.page.draw(part, at, covered);
  }
  drawFoot(foot, art, part) {
    let origin = foot.lastElementChild.previousElementSibling.getBoundingClientRect(), slot = foot.querySelector("[data-slot=settings]"), gear = document.getElementById("gear"), at = { shape: innerHeight >= innerWidth ? "upright" : innerHeight < 600 ? "sideways" : "wide", settings: slot ? within(slot.getBoundingClientRect(), origin, null) : zero }, covered = [slot, gear].filter((e) => !!e).map((e) => within(e.getBoundingClientRect(), origin, null)).filter((r) => r.width > 0), box2 = art.box();
    foot.dataset.homeArt = JSON.stringify({ box: box2, at: { ...at, settings: toJSON(at.settings) } }), art.draw(part, at, covered);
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

// src/shared/settings-art.ts
var PARTS = { heading: "h2", menus: ".menus", switches: ".switches", end: ".end" }, SettingsArt = class {
  art;
  frame = null;
  queued = 0;
  form;
  constructor(form) {
    this.form = form, this.art = new SealedArt(form, "position:absolute;inset:0;"), new ResizeObserver(() => this.soon()).observe(form), addEventListener("resize", () => this.soon());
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
    for (let n2 = walk.nextNode(); n2; n2 = walk.nextNode()) {
      if (!n2.textContent?.trim()) continue;
      let range = document.createRange();
      range.selectNodeContents(n2);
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
    let now2 = () => this.current ?? device;
    return {
      get rate() {
        return now2().rate;
      },
      get settings() {
        return now2().settings;
      },
      get label() {
        return now2().label;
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
      (now2) => {
        if (mine()) {
          this.stopped = now2;
          for (let h of [...this.holders]) h.interrupted(now2);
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

// src/shared/settings.css
var settings_default5 = `/* Settings as a full view (docs/settings-view-plan.md): the whole screen, colours by the look's roles.
   One column, at most 720 px and centred; a phone on its side two columns (three with the testing rows),
   Done always on screen. Every target at least 44 px; a switch's whole row is its target. */
#settings.full{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;overflow:auto;background:var(--texture,none),var(--back);color:var(--ink);font:16px/21px var(--font)}
#settings.full::backdrop{background:var(--back)}
#settings.full::after{content:'';position:fixed;inset:0;pointer-events:none;background:var(--film)}
#settings.full form{width:min(100%,720px);min-height:100%;margin:0 auto;display:flex;flex-direction:column;gap:12px;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
#settings.full h2{margin:0 0 4px;font-size:30px;line-height:36px;color:var(--title)}
#settings.full :focus-visible{outline:3px solid var(--focus);outline-offset:2px}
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
:root[data-settings-rows=capped] #settings.full form{position:relative}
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
/* Upright, room for the rail's foot beside Licenses and the note. */
@media (min-height:501px){:root[data-settings-rows=capped] #settings.full .end,:root[data-settings-rows=capped] #settings.full .privacy{padding-left:34px}}
/* Not much over a phone's height (an iPad on its side, 820): tighter, so everything, the testing rows too,
   fits without scrolling; every target still at least 44 px. */
@media (min-height:501px) and (max-height:900px){
  :root[data-settings-rows=capped] #settings.full form{gap:8px}
  :root[data-settings-rows=capped] #settings.full h2{padding-bottom:14px;font-size:34px;line-height:40px}
  :root[data-settings-rows=capped] #settings.full .menus,:root[data-settings-rows=capped] #settings.full .switches,:root[data-settings-rows=capped] #settings.full #testing>div{gap:8px}
  :root[data-settings-rows=capped] #settings.full .switch,:root[data-settings-rows=capped] #settings.full .end a,:root[data-settings-rows=capped] #settings.full .end button{min-height:44px}
  :root[data-settings-rows=capped] #settings.full .end{margin-top:4px}
}
`;

// src/shared/settings.ts
function addSettings(gear, sheet, looks, current, use2) {
  if (sheet.classList.contains("full") && !document.getElementById("settings-style")) {
    let style = document.createElement("style");
    style.id = "settings-style", style.textContent = settings_default5, document.head.append(style);
  }
  let menu2 = sheet.querySelector("#look");
  menu2.replaceChildren(...looks.map((look2) => new Option(look2[0].toUpperCase() + look2.slice(1), look2))), menu2.value = current, menu2.onchange = () => use2(menu2.value);
  let opener = null;
  gear.onclick = () => {
    let was = document.activeElement;
    opener = was instanceof HTMLElement && was !== document.body ? was : gear, sheet.showModal(), menu2.focus();
  }, sheet.addEventListener("close", () => {
    let now2 = document.activeElement;
    (!now2 || now2 === document.body || sheet.contains(now2)) && opener?.checkVisibility() && opener.focus();
  }), sheet.classList.contains("full") || (sheet.onclick = (e) => {
    e.target === sheet && sheet.close();
  });
}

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
  update(heard, now2) {
    if (heard && (this.until = now2 + 3e5), now2 >= this.until) {
      let old = this.lock;
      this.lock = null, old?.release().catch(() => {
      });
    } else !this.lock && !this.asking && now2 >= this.askAgainAt && this.ask(now2);
  }
  async ask(now2) {
    if (this.screen) {
      this.asking = !0;
      try {
        let lock = await this.screen.request("screen");
        lock.addEventListener("release", () => {
          this.lock === lock && (this.lock = null);
        }), this.lock = lock;
      } catch {
        this.askAgainAt = now2 + 5e3;
      }
      this.asking = !1;
    }
  }
};

// src/shared/default-look.ts
var DEFAULT_LOOK = "console";

// src/shared/look-fields/addlist.ts
var FIELDS2 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--addlistLetters, var(--letters)).
  letters: { write: (v) => String(v) }
};

// src/shared/look-fields/control.ts
var role = (v) => `var(--${String(v)})`, FIELDS3 = {
  kind: { kind: !0, write: (v) => String(v) },
  fill: { write: role },
  edge: { write: role },
  ink: { write: role },
  gear: { write: role }
};

// src/shared/look-check/common.ts
var LIMITS = { bytes: 32 * 1024, values: 60, shapes: 100, glows: 2, glowingShapes: 12, barBlocks: 12, grids: 2, glowingDot: 12, gridEvery: 8, ticksEvery: 4, commands: 40, lines: 1e3 };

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
  room: ["none", "indent"]
}, HOME_COLOURS = ["change", "tune", "add", "row", "row2", "row3", "row4", "row5", "rowTitle", "rowDetail", "carryOnEdge", "carryOnTitle", "linkEdge", "linkLabel"];

// src/shared/look-fields/home.ts
function homeStrip(strip2) {
  if (strip2.ends === "round") return roundStrip(strip2.blocks);
  let at = 0;
  return `linear-gradient(90deg,${strip2.blocks.map(([share, role3], i, all) => {
    let from = at, colour2 = role3 === "none" ? "transparent" : `var(--${role3})`;
    return at += share, i === 0 ? `${colour2} 0 ${at}%` : i === all.length - 1 ? `${colour2} ${from}%` : `${colour2} ${from}% ${at}%`;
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
var kind = { kind: !0, write: (v) => String(v) }, role2 = { write: (v) => `var(--${String(v)})` }, FIELDS4 = {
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
var FIELDS5 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--settingsLetters, var(--letters)).
  letters: { write: (v) => String(v) },
  // Whether a switch shows its On and Off words (X7): data-settings-on-off.
  onOff: { kind: !0, write: (v) => String(v) },
  // The menu rows' shape (S.c.3): data-settings-rows.
  rows: { kind: !0, write: (v) => String(v) }
};

// src/shared/themes.ts
var KINDS2 = ["rowCorner", "rowFill", "rowBrackets", "capSide", "capFill", "numberBrackets", "panelFill", "warning", "buttons", "cancel"], system = "system-ui,sans-serif", typewriter = 'Menlo,"Roboto Mono","Cascadia Mono",Consolas,"DejaVu Sans Mono",ui-monospace,monospace', FONT_STACKS = {
  system,
  typewriter,
  condensed: '"Roboto Condensed","sans-serif-condensed","Avenir Next Condensed","Arial Narrow",sans-serif'
}, see = (c, role3, alpha) => c[role3] + Math.round(alpha * 255).toString(16).padStart(2, "0"), offset = (v) => typeof v == "number" ? v ? `${v}px` : "0" : v;
function texture(t) {
  return t.texture === "none" ? "none" : t.texture.map((layer) => {
    if ("grid" in layer) {
      let { every, offsetX, offsetY, colour: colour2, alpha } = layer.grid, line2 = see(t.colours, colour2, alpha), size2 = `${every}px ${every}px`;
      return `linear-gradient(${line2} 1px,#0000 1px) ${offset(offsetX)} ${offset(offsetY)}/${size2},linear-gradient(90deg,${line2} 1px,#0000 1px) ${offset(offsetX)} 0/${size2}`;
    }
    let [w, h] = layer.glow.size ?? [75, 75];
    return `radial-gradient(${w}% ${h}%,${t.colours[layer.glow.from]},${t.colours[layer.glow.to]})`;
  }).join(",");
}
function film(t) {
  if (t.film === "none") return "none";
  let { every, thick, colour: colour2, alpha } = t.film.lines;
  return `repeating-linear-gradient(#0000 0 ${every - thick}px,${see(t.colours, colour2, alpha)} ${every - thick}px ${every}px)`;
}
function strip(t) {
  if (t.strip === "none") return "none";
  let at = 0;
  return `linear-gradient(90deg,${t.strip.blocks.map(([share, role3], i, all) => {
    let from = at, colour2 = role3 === "none" ? "#0000" : `var(--${role3})`;
    return at += share, i === 0 ? `${colour2} 0 ${at}%` : i === all.length - 1 ? `${colour2} ${from}%` : `${colour2} ${from}% ${at}%`;
  }).join(",")})`;
}
var px = (v) => `${v}px`, corner = (v) => v === "pill" ? "999px" : px(v), size = (v) => v ? px(v) : "0", pad = (p) => typeof p == "number" ? size(p) : p.map(size).join(" "), innerCut = (outer, edge) => outer - Math.round(edge * (2 - Math.SQRT2));
function rowsOf(t, rows, buttons) {
  let { row, cap, panel } = rows, cut = row.corner === "square" ? 0 : row.corner.cut, edge = row.edge === "none" ? 0 : row.edge.width, outer = (c, first) => {
    if (c === 0) return "0";
    let r = corner(t[c]);
    return first ? `${r} 0 0 ${r}` : `0 ${r} ${r} 0`;
  }, rowBrackets = row.brackets === "none" ? { size: 0, thick: 0 } : row.brackets, number = cap.number.brackets === "none" ? { size: 0, thick: 0, pad: 0 } : cap.number.brackets, b = buttons, of = (k) => k in b ? b[k] : 0;
  return {
    rowCorner: row.corner === "square" ? "square" : "cut",
    rowCut: size(cut),
    rowCutIn: size(cut && innerCut(cut, edge)),
    rowGap: size(row.gap),
    rowPadding: pad(row.padding),
    rowFill: row.fill,
    rowEdge: size(edge),
    rowEdgeMix: `${row.edge === "none" ? 0 : row.edge.mix}%`,
    rowBrackets: row.brackets === "none" ? "none" : "brackets",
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
var SECTION_FIELDS = { home: FIELDS4, settings: FIELDS5, addlist: FIELDS2, control: FIELDS3 };
function sectionValues(look2, tables = SECTION_FIELDS) {
  let out = {};
  for (let [section, table] of Object.entries(tables)) for (let [field, { write }] of Object.entries(table ?? {})) {
    let fields = look2[section];
    fields && Object.hasOwn(fields, field) && (out[section + field[0].toUpperCase() + field.slice(1)] = write(fields[field]));
  }
  return out;
}
var sectionNames = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.keys(table ?? {}).map((field) => section + field[0].toUpperCase() + field.slice(1))), sectionKinds = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.entries(table ?? {}).filter(([, f]) => f.kind).map(([field]) => section + field[0].toUpperCase() + field.slice(1)));
function themeOf(look2) {
  let t = look2.theme, c = t.colours, colour2 = (k) => c[k] === "none" ? "#0000" : c[k];
  return {
    ...Object.fromEntries(COLOUR_KEYS.map((k) => [k, colour2(k)])),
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
      home: look2.home,
      settings: look2.settings,
      addlist: look2.shapes,
      control: look2.shapes.settings
    })
  };
}
var COLOUR_KEYS = [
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
], THEMES = {
  headstock: themeOf(LOOK_FILES.headstock),
  console: themeOf(LOOK_FILES.console),
  terminal: themeOf(LOOK_FILES.terminal),
  neon: themeOf(LOOK_FILES.neon)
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
function wear(name2, on = document.documentElement, kinds = sectionKinds(), theme = THEMES[name2]) {
  for (let [what, value] of Object.entries(theme)) on.style.setProperty(`--${what}`, value);
  for (let what of sectionNames()) Object.hasOwn(theme, what) || on.style.removeProperty(`--${what}`);
  for (let kind2 of KINDS2) on.dataset[kind2] = THEMES[name2][kind2];
  for (let kind2 of kinds) theme[kind2] === void 0 ? delete on.dataset[kind2] : on.dataset[kind2] = theme[kind2];
}

// src/tuner/octave.ts
var centsBetween = (hz4, reference) => 1200 * Math.log2(hz4 / reference);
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
    let now2 = this.parts.now(), { heard, news, progress } = this;
    this.publish({
      ...this.choice,
      headNames: [...new Set(this.choices.map((c) => c.head.name))],
      progress,
      tunings: this.tunings().flatMap((i) => i.tuning ? [i.tuning.name] : []),
      heard: heard && { reading: heard.reading, msAgo: now2 - heard.at },
      news: news && { kind: news.kind, string: news.string, msAgo: now2 - news.at },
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

// src/tuner/looks.ts
var LOOKS = {
  headstock: { theme: "headstock", view: "headstock" },
  console: { theme: "console", view: "console" },
  terminal: { theme: "terminal", view: "terminal" },
  neon: { theme: "neon", view: "neon" },
  text: { theme: "headstock", view: "text" }
};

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
var NAMES3 = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
function noteName(hz4) {
  let n2 = Math.round(69 + 12 * Math.log2(hz4 / 440));
  return [NAMES3[n2 % 12], Math.floor(n2 / 12) - 1];
}
var heardHz = (target, cents) => target * 2 ** (cents / 1200), stringNumber = (instrument, i) => instrument.strings.length - i;

// src/tuner/views/words.ts
var NEWS_MS = 2500;
function instructions(s, shown2, sounding) {
  let { instrument, progress, problem, news } = s, name2 = (i, start2 = !1) => {
    let n2 = instrument.strings[i].name;
    return start2 ? n2[0].toUpperCase() + n2.slice(1) : n2;
  }, p = shown2.last, wanted = name2(progress.requested), pluck2 = `Pluck string ${stringNumber(instrument, progress.requested)}, ${wanted}`, advice = p?.suspected != null ? `If it is the ${wanted} string, ${p.turn} it slowly` : p?.turn ? `${p.turn === "tighten" ? "Tighten" : "Loosen"} the peg` : "";
  return {
    advice: progress.phase === "checking" ? "" : advice,
    caption: problem ? problemText2(problem, pluck2, s.mode === "check") : progress.phase === "checking" ? "Final check: play each string once" : shown2.checkPeg ? `The pitch isn't changing. Are you turning the ${wanted} peg?` : p?.suspected != null ? `Is that the ${wanted} string? It sounds like ${name2(p.suspected)}.` : shown2.live ? sounding : progress.phase === "finished" ? "All in tune. Ready to play!" : news && news.msAgo < NEWS_MS ? news.kind === "slipped" ? `${name2(news.string, !0)} is a little off. Pluck it again.` : `${name2(news.string, !0)} is in tune. Next: ${wanted}` : pluck2
  };
}
var centsText = (cents) => `${cents > 0 ? "+" : "\u2212"}${Math.abs(cents).toFixed(0)}\xA2`, readingText = (p) => p.look === "inTune" ? "IN TUNE \u2713" : `${p.look === "flat" ? "FLAT" : "SHARP"} \u2022 ${centsText(p.cents).replace("\xA2", " cents")}`, agoText = (seconds) => seconds < 1 ? "just now" : seconds < 60 ? `${seconds}s ago` : "a while ago";
function say(e, text2) {
  e.textContent !== text2 && (e.textContent = text2);
}
var strungText = (tuning, set, offered) => offered ? `Heard a ${tuning} string, but the G string setting says ${set}.` : `Heard a ${tuning} string. If yours is ${tuning}, turn on Offer Low G strings in the game's settings.`;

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
    this.names !== s.headNames.join() && (this.names = s.headNames.join(), this.menu.replaceChildren(...s.headNames.map((n2) => new Option(n2)))), this.menu.value !== s.head.name && (this.menu.value = s.head.name);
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

// src/shared/instrument-drawing.ts
var OUTLINES = {
  open: "M130 300C129 282 122 271 112 262Q109 259 109 255L99 59Q99 52 106 52C142 49 152 33 180 33C208 33 218 49 254 52Q261 52 261 59L251 255Q251 259 248 262C238 271 231 282 230 300",
  crown: "M130 300C130 268 106 262 105 240L98 62Q98 54 108 54C140 54 160 46 172 37Q180 32 188 37C200 46 220 54 252 54Q262 54 262 62L255 240C254 262 230 268 230 300",
  inline: "M130 300C130 278 104 278 112 256L187 47C198 8 258 6 264 50C267 80 238 84 236 108C234 146 258 190 257 226C256 250 230 256 230 300"
}, NECK_EDGES = "M130 300L124 560M230 300L236 560", NECK = "M130 300L124 560H236L230 300Z", halfNeck = (y) => 50 + 6 * (y - 300) / 260, FRETS = [352, 402, 449, 494, 536], DOT = { x: 180, y: 515 }, fretLine = (y, dy = 0) => {
  let w = halfNeck(y);
  return `M${180 - w} ${y + dy}H${180 + w}`;
}, FRET_LINES = FRETS.map((y) => fretLine(y)).join(""), nutBox = (thick, spare = 2) => `x="${180 - 100 / 2 - spare}" y="${300 - thick / 2}" width="${100 + 2 * spare}" height="${thick}"`;
function layout(strings, head) {
  let n2 = strings;
  return Array.from({ length: n2 }, (_, i) => {
    let nutX = 138 + 84 * i / (n2 - 1), endX = 133 + 94 * i / (n2 - 1);
    if (head.shape === "inline") {
      let postX2 = 143 + 69 * i / (n2 - 1), postY2 = 238 - 192 * i / (n2 - 1);
      return { postX: postX2, postY: postY2, postRadius: 8, stringX: postX2, pegX: postX2 - 49, pegY: postY2 - 17.6, pegAngle: 19.8, nutX, endX, side: "left" };
    }
    let left = head.left.includes(i), side2 = left ? head.left : head.right, up = side2.indexOf(i), open = head.shape === "open", postX = open ? 134 - up : 126 + 4 * up, pegX = open ? 82 - 2.7 * up : 74, postY = open ? 232 - 63 * up : 205 - 95 * up, mirror = (x) => left ? x : 360 - x;
    return { postX: mirror(postX), postY, postRadius: 11, stringX: mirror(postX + (open ? 6 : 0)), pegX: mirror(pegX), pegY: postY, pegAngle: left ? 0 : 180, nutX, endX, side: left ? "left" : "right" };
  });
}
var stringLine = (p) => `M${p.stringX} ${p.postY}L${p.nutX} 300L${p.endX} 560`, headParts = (strings, head) => ({ outline: OUTLINES[head.shape], places: layout(strings, head) });

// src/tuner/views/shown.ts
var GAP_MS = 250;
function shown(heard) {
  return heard ? heard.reading.kind === "notMoving" ? { last: null, live: !1, checkPeg: !0, secondsAgo: 0 } : { last: picture(heard.reading), live: heard.msAgo < GAP_MS, checkPeg: !1, secondsAgo: Math.floor(heard.msAgo / 1e3) } : { last: null, live: !1, checkPeg: !1, secondsAgo: 0 };
}

// src/tuner/views/console-view.ts
var END_CENTS = 50, LIGHTS = 20, CROP = { x: 36, y: 8, width: 288, height: 532 }, twoDigits = (n2) => String(n2).padStart(2, "0"), hz = (n2) => `${n2.toFixed(1)} Hz`, ConsoleView = class {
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
    let { instrument, progress } = s, now2 = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now2.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    let look2 = `${now2.checkPeg ? "checkPeg" : now2.last?.look ?? "listening"} ${now2.live ? "live" : ""}`;
    this.svg.setAttribute("class", look2), this.gauge.className = `gauge here ${now2.last ? "read" : ""} ${look2}`;
    let number = stringNumber(instrument, string), { advice, caption } = instructions(s, now2, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${instrument.name} // ${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`), say(this.find(".which"), `String ${twoDigits(number)}`), say(this.find(".note"), `Note ${noteName(target.hz).join("")}`), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now2.live), this.find("#advice").classList.toggle("long", advice.length > 20), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 60), say(this.find(".target"), `Target ${hz(target.hz)}`), this.meter(now2, s.listening, target.hz);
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
    return [4, 7, 10, 7, 4].map((half, n2) => {
      let along = length * t + (n2 - 2) * 4, x = x1 + dx * along, y = y1 + dy * along;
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
    let svg2 = this.svg = place.querySelector("svg"), root = place.querySelector(".headstock");
    this.caption = place.querySelector("#caption"), this.advice = place.querySelector("#advice"), root.prepend(this.controls.menu), root.append(this.controls.strung, this.controls.again, this.controls.start), chooseByTouch(svg2, actions);
  }
  show(s) {
    this.controls.show(s), s.head !== this.head && this.draw(s.instrument, s.head), s.progress.requested !== this.requested && this.choose(s.progress.requested), this.mark("done", (i) => s.progress.done[i] ?? !1);
    let now2 = shown(s.heard), p = now2.last, look2 = now2.checkPeg ? "checkPeg" : now2.live ? p.look : "listening";
    this.svg.setAttribute("class", `${look2} ${now2.live ? "live" : ""}`), this.mark("suspected", (i) => i === p?.suspected), this.gauges(now2), this.words(now2, s);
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
  words(shown2, s) {
    let hz4 = shown2.live ? `${heardHz(this.instrument.strings[this.requested].hz, shown2.last.cents).toFixed(1)} Hz` : "", { advice, caption } = instructions(s, shown2, hz4);
    say(this.advice, advice), this.advice.classList.toggle("faded", !shown2.live), say(this.caption, caption);
  }
  gauges({ last: p, secondsAgo }) {
    let side2 = this.places[this.requested].side;
    for (let s of ["left", "right"]) {
      let g = this.svg.querySelector(`.gauge.${s}`), here = s === side2;
      if (g.classList.toggle("here", here), g.classList.toggle("read", here && p !== null), !here || !p) continue;
      let angle = p.needle * GAUGE.spread * (s === "left" ? 1 : -1);
      g.querySelectorAll(".needle").forEach((n2) => {
        n2.style.transform = `rotate(${angle}deg)`;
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
    }).join(""), needle2 = `<g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 4}L${x + d * 58} ${y - 1}V${y + 1}L${x} ${y + 4}Z"/><circle cx="${x}" cy="${y}" r="5.5"/></g>`, wave = (n2, way) => `M${middle + way * (18 + n2 * 5)} ${316 - n2 * 2}q${way * (4 + n2)} ${5 + n2 * 2} 0 ${10 + n2 * 4}`;
    return `<g class="gauge ${side2}">
      <g class="old"><path d="${arc(r + 3)}${arc(r - 3)}"/><path d="${ticks2}"/>${needle2}
        <text class="reading" x="${middle}" y="346" text-anchor="middle"></text>
        <g class="tag"><rect x="${middle - 37}" y="352" width="74" height="15" rx="4"/><text x="${middle}" y="363" text-anchor="middle">LAST HEARD</text></g></g>
      <g class="now"><path class="arc" d="${arc(r)}"/><path d="${ticks2}"/>${needle2}
        <path class="waves" d="${[0, 1, 2].map((n2) => wave(n2, 1) + wave(n2, -1)).join("")}"/>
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
var CROP2 = { x: -14, y: 8, width: 388, height: 534 }, GAUGE2 = { pivot: 66, y: 425, outer: 80, inner: 72, spread: 60 }, MIDDLE_CENTS = 3, TICKS = [5, 10, 25, 50, 75, 100], LONG_TICKS = [25, 100], hz2 = (n2) => `${n2.toFixed(1)} Hz`, NeonView = class {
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
    let { instrument, progress } = s, now2 = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now2.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string))), this.svg.querySelector(".strings").append(this.svg.querySelector(`.string[data-string="${string}"]`));
    let look2 = now2.checkPeg ? "checkPeg" : now2.last?.look ?? "listening";
    this.svg.setAttribute("class", `${look2} ${now2.live ? "live" : ""}`), this.root.classList.toggle("problem", s.problem !== null), this.root.classList.toggle("finished", progress.phase === "finished" && !s.problem);
    let { advice, caption } = instructions(s, now2, `String ${stringNumber(instrument, string)}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now2.live), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 42), this.gauges(now2, s, target.hz, layout(instrument.strings.length, s.head)[string].side);
  }
  gauges({ last: p, live, checkPeg, secondsAgo }, { listening, problem }, target, side2) {
    let cents = p?.cents ?? 0, full = p ? readingText(p) : "", words = full.length > 16 ? full.replace(" cents", "\xA2") : full, reading = checkPeg ? "CHECK THE PEG" : words || { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening];
    for (let s of ["left", "right"]) {
      let g = this.svg.querySelector(`.gauge.${s}`), text2 = (css, words2) => say(g.querySelector(css), words2);
      g.setAttribute("class", `gauge ${s} ${s === side2 ? "here" : ""} ${p ? "read" : ""} ${cents > 100 ? "above" : cents < -100 ? "below" : ""}`), text2(".wanted", noteName(target).join("")), text2(".reading", reading), text2(".age", p && !live ? `Heard ${agoText(secondsAgo)}` : ""), text2(".cents", p ? centsText(cents) : ""), text2(".sounding", p ? noteName(heardHz(target, cents)).join("") : ""), text2(".heard", p && !problem ? `Heard ${hz2(heardHz(target, cents))}` : ""), text2(".target", problem ? "" : `Target ${hz2(target)}`), g.querySelector(".needle").style.transform = `rotate(${(p?.needle ?? 0) * GAUGE2.spread * (s === "left" ? 1 : -1)}deg)`, g.querySelector(".note").setAttribute("transform", `translate(0 ${cents > 5 ? 38 : -27})`);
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
}, thickness = (hz4) => Math.max(1.3, Math.min(2.6, 2.6 - 0.65 * Math.log2(hz4 / 82))).toFixed(2), hexagon = (x, y, r) => `M${[0, 60, 120, 180, 240, 300].map((a) => `${(x + r * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(y + r * Math.sin(a * Math.PI / 180)).toFixed(1)}`).join("L")}Z`;
function plan2(places2) {
  let rows = [...new Set(places2.map((p) => p.postY))], top2 = Math.min(...rows), edge = Math.min(...places2.map((p) => p.postX)), y = top2 - 36;
  return `<path class="plan" d="M${180} ${y - 22}V${292}${rows.map((r) => `M${edge + 22} ${r}H${338 - edge}`).join("")}
    M${edge} ${y - 6}V${top2 - 20}M${360 - edge} ${y - 6}V${top2 - 20}M${edge + 3} ${y}H${357 - edge}m-5 -3l5 3l-5 3M${edge + 8} ${y - 3}l-5 3l5 3"/>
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
    return spikes ? [3, 6, 10, 14, 9, 13, 7, 4].map((half, n2) => `M${at((n2 - 3.5) * 2.8, half)}L${at((n2 - 3.5) * 2.8, -half)}`).join("") : [1, -1].map((way) => `M${Array.from({ length: 37 }, (_, n2) => {
      let u = (n2 - 18) / 18;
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
  }, arc = (from, to, r, start2 = "M") => `${start2}${at(from, r)}A${r} ${r} 0 0 ${d > 0 == from > to ? 1 : 0} ${at(to, r)}`, band2 = (from, to) => `${arc(from, to, outer)}${arc(to, from, inner, "L")}Z`, ticks2 = (some, length) => some.flatMap((c) => [c, -c]).map((c) => `M${at(needle(c), inner - 3)}L${at(needle(c), inner - 3 - length)}`).join(""), middle = needle(MIDDLE_CENTS), noteX = x + d * 20, wave = (n2, way) => `M${noteX + way * (17 + n2 * 4)} ${y - 5 - 4 - n2 * 2}q${way * (3 + n2)} ${4 + n2 * 2} 0 ${8 + n2 * 4}`, box2 = (middle2, top2, w, h) => `M${middle2 - w / 2 + 7} ${top2}H${middle2 + w / 2 - 7}l7 7V${top2 + h - 7}l-7 7H${middle2 - w / 2 + 7}l-7 -7V${top2 + 7}Z`, beyond = (v, css) => `<path class="${css}" d="M${at(v * 1.09, inner - 1)}L${at(v * 1.17, (inner + outer) / 2)}L${at(v * 1.09, outer + 1)}M${at(v * 1.17, inner - 1)}L${at(v * 1.25, (inner + outer) / 2)}L${at(v * 1.17, outer + 1)}"/>`, end = d > 0 ? "start" : "end";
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
    <g class="note"><text class="sounding" x="${noteX}" y="${y}"></text><path class="waves" d="${[0, 1].map((n2) => wave(n2, 1) + wave(n2, -1)).join("")}"/></g>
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
var CROP3 = { x: 20, y: 0, width: 320, height: 548 }, DIAL = { x: 12, y: 75, radius: 80, spread: 55 }, END_CENTS2 = 100, SPANS = { open: [99, 261, 14], crown: [98, 262, 14], inline: [106, 265, 4] }, TUBE = "M6 1.6Q50 -.8 94 1.6Q98 1.9 98.4 5Q101 50 98.4 95Q98 98.1 94 98.4Q50 100.8 6 98.4Q2 98.1 1.6 95Q-1 50 1.6 5Q2 1.9 6 1.6Z", hz3 = (n2) => `${n2.toFixed(1)} Hz`, TerminalView = class {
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
    let { instrument, progress } = s, now2 = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s), s.head !== this.head && this.draw(instrument, s.head), this.mark("chosen", (i) => i === string), this.mark("done", (i) => progress.done[i] ?? !1), this.mark("suspected", (i) => i === now2.last?.suspected), this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    let side2 = layout(instrument.strings.length, s.head)[string].side, look2 = `${now2.checkPeg ? "checkPeg" : now2.last?.look ?? "listening"} ${now2.live ? "live" : ""} gauge-${side2}`;
    this.svg.setAttribute("class", look2), this.gauge.className = `gauge here ${now2.last ? "read" : ""} ${look2}`;
    let number = stringNumber(instrument, string), { advice, caption } = instructions(s, now2, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length}`), say(this.find(".which"), `${number} of ${instrument.strings.length}`), say(this.find(".note"), noteName(target.hz).join("")), say(this.find("#advice"), advice), this.find("#advice").classList.toggle("faded", !now2.live), this.find("#advice").classList.toggle("long", advice.length > 20), say(this.find("#caption"), caption), this.find("#caption").classList.toggle("long", caption.length > 60), this.reading(now2, s.listening, target.hz);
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
    let places2 = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], inline = head.shape === "inline", each = (make3) => places2.map(make3).join(""), strings = (css) => each((p, i) => `<path data-string="${i}" class="${css}" d="${stringLine(p)}"/>`);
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
      ${strings("string")}${strings("core")}${strings("touch")}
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
    let { last: p, live, checkPeg } = shown(heard);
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
  linkBroken: (s) => s.links.length === 1 && "problems" in s.links[0],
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
    back: { go: "choose", do: ["lastStep"] }
  },
  linkProblem: { ok: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  warn: { anyway: { go: "offer" }, notNow: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
  offer: { accept: { go: "toSong", do: ["saveLinkedSong"] }, decline: { go: "home", do: ["dropLink"] }, back: { go: "home", do: ["dropLink"] } },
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
  /** "Offer Low G strings" (docs/low-g-plan.md). Turned off, a ukulele is High G: a Low G kept goes,
   * which makes a check due, and a check on screen checks again in High G. */
  setOfferLowG(on) {
    this.quiet();
    let was = this.tuning();
    if (this.parts.memory.setOfferLowG(on), !on) {
      let kept2 = this.parts.memory.tuning(), first = this.parts.heads.find((h) => kept2 !== null && h.tunings?.includes(kept2))?.tunings?.[0];
      first !== void 0 && first !== kept2 && this.parts.memory.setTuning(first);
    }
    let now2 = this.tuning();
    now2 !== was && now2 !== null && this.checking && CHECKS.includes(this.screen) && this.tuner?.chooseTuning(now2), this.share();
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
    this.hidden = !1, CHECKS.includes(this.screen) ? this.tuner?.start() : this.screen === "song" && this.startWhenShown ? (this.startWhenShown = !1, this.parts.game.start()) : this.onScreen()?.pageShown();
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
      case "saveLinkedSongs":
        this.notSaved = !this.parts.songs.addMany(this.readable()), this.links = [];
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
    screen === "choose" && (this.walk = { at: 0, picked: [] }), screen === "song" && (this.startWhenShown = !1, this.parts.game.leave(), this.parts.game.release()), CHECKS.includes(screen) && (this.checking = !1, this.tunerFailed = !1, this.entry++, this.tuner?.release());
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
  /** What adding each link held would do, as the songs on this device say. */
  adding(head) {
    let plan3 = this.parts.songs.plan(this.readable()), n2 = 0;
    return this.links.map((l) => {
      if (!("song" in l)) return { kind: "broken" };
      let { title, already } = plan3[n2++], instrument = l.song.instrument;
      return { kind: already ? "already" : "new", title, other: head && instrument.toLowerCase() !== head.instrument.toLowerCase() ? instrument : null, ...title !== l.song.title ? { from: l.song.title } : {} };
    });
  }
  share() {
    let head = this.head(), { songs, carryOn } = songsFor(this.parts.songs.list(), head, this.parts.memory.lastSong());
    this.publish({ screen: this.screen, heads: this.parts.heads, head, tuning: this.tuning(), offerLowG: this.parts.memory.offerLowG(), songs, carryOn, link: this.links.length === 1 ? this.links[0] : null, adding: this.adding(head), checkAfter: this.parts.memory.checkAfter(), notSaved: this.notSaved, tunerFailed: this.tunerFailed, previewing: this.previewing, walk: this.walk });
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
  sheet = !1;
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
  constructor(page, send, load, sheet) {
    this.page = page, this.send = send, this.load = load, this.sheetParts = sheet, page.addEventListener("popstate", () => this.popped()), page.addEventListener("hashchange", () => this.link()), page.addEventListener("pageshow", (e) => {
      e.persisted && this.restored();
    });
  }
  /** Every snapshot. */
  shown({ screen, walk }) {
    let cause = this.sending ?? "tap";
    if (this.screen === null) {
      this.screen = screen, this.walk = walk, this.home = homeDepth(screen), this.base = 0, this.at = this.want(), this.write("replace", this.at);
      return;
    }
    if (screen === this.screen && walk.at === this.walk.at && walk.picked.join(`
`) === this.walk.picked.join(`
`)) return;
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
  /** A song in the address is offered once, then cleared so a reload doesn't offer it again. One
   * opened while the page is open came with an entry of its own: it becomes the page's, one above. */
  link() {
    let { hash, pathname, search } = this.page.location;
    /[#&](v|notes)=/.test(hash) && (this.screen !== null && !this.ours(this.page.history.state) && this.at++, this.write("replace", this.at, pathname + search), this.tell({ name: "link", data: { text: hash } }, "link"));
  }
  /** Where the app is: its screen, its step, and the settings over it. */
  want() {
    return this.base + this.walk.at + (this.sheet ? 1 : 0);
  }
  popped() {
    let state = this.page.history.state;
    if (this.sheet && !this.sheetParts.isOpen() && (this.sheet = !1), this.coming > 0) {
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
    this.sheet ? (this.sheet = !1, this.sheetParts.close()) : this.tell({ name: "back", data: {} }, "pop"), this.at !== this.want() && (this.cause = "pop", this.settle());
  }
  /** Forward, followed only one entry on, and only where it is simple (Q7). */
  forward(to) {
    to.depth === this.want() + 1 && (to.sheet && !this.sheet && to.screen === this.screen ? this.sheetParts.open() : this.screen === "choose" && to.screen === "choose" && to.walk.at === this.walk.at + 1 ? this.tell({ name: "step", data: { walk: to.walk } }, "pop") : this.screen === "choose" && to.screen === "home" && this.walk.picked[1] !== void 0 && this.tell({ name: "chose", data: { head: this.walk.picked[1], tuning: this.walk.picked[2] ?? null } }, "pop"));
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
    let sheet = this.sheet && at === this.want(), entry = { app: "guitar", load: this.load, depth: at, screen: this.screen ?? "home", walk: this.walk, sheet };
    try {
      how === "push" ? this.page.history.pushState(entry, "", url) : this.page.history.replaceState(entry, "", url);
    } catch {
    }
  }
  ours(state) {
    return typeof state == "object" && state !== null && state.app === "guitar";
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
  }, checked = (key2) => {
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
    checked: () => checked("checked"),
    setChecked: (c) => write("checked", JSON.stringify(c)),
    skipped: () => checked("skipped"),
    setSkipped: (c) => write("skipped", JSON.stringify(c)),
    checkAfter: () => {
      let c = json("checkAfter");
      return c === "every" || c === "never" || typeof c == "number" && Number.isFinite(c) && c > 0 ? c : 4;
    },
    setCheckAfter: (c) => write("checkAfter", JSON.stringify(c)),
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
var count = (n2, what) => `${n2} ${what}${n2 === 1 ? "" : "s"}`;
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
  let n2 = adding.filter((a) => a.kind === "new").length, songs = count(n2, "song");
  return n2 ? { question: `Add ${songs}?`, add: `Add ${songs}` } : { question: "Nothing new to add", add: null };
}
function addingRow(a, i) {
  let number = String(i + 1);
  if (a.kind === "broken") return { number, state: "Can't read", title: "Couldn't read this link", detail: "", tone: "broken" };
  let detail = [a.other && `For ${a.other.toLowerCase()}`, a.from !== void 0 && `Saved as ${a.title}`].filter(Boolean).join(" \xB7 ");
  return { number, state: a.kind === "new" ? "New" : "Already added", title: a.from ?? a.title, detail, tone: a.kind === "already" ? "already" : a.other ? "other" : "new" };
}
var listenName = (title, listening) => `${listening ? "Stop listening to" : "Listen to"} ${title}`, FRACTIONS = [[1, 4], [1, 2], [3, 4]];
function speedText(speed2) {
  if (Math.abs(speed2 - 1) < 5e-3) return "full speed";
  let f = FRACTIONS.find(([n2, d]) => Math.abs(speed2 - n2 / d) < 5e-3);
  return f ? `${f[0]}/${f[1]} speed` : `${Math.round(speed2 * 100)}% speed`;
}
var bestText = ({ score, speed: speed2 }) => `Best: ${Math.round(score)}% ${speed2 > 0 ? `at ${speedText(speed2)}` : "with the notes waiting"}`, fretText = ({ low, high }) => high === 0 ? "open strings" : low === high ? `fret ${low}` : `frets ${low}\u2013${high}`, capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function songLine({ best: best2, chords, frets }) {
  let shape = capital([chords > 0 && count(chords, "chord"), fretText(frets)].filter(Boolean).join(", "));
  return [best2 && bestText(best2), shape].filter(Boolean).join(" \xB7 ");
}
var headTitle = (s) => s.head ? s.tuning && s.head.tunings && s.tuning !== s.head.tunings[0] ? `${s.head.name}, ${s.tuning}` : s.head.name : "", QUESTIONS = ["What are you playing?", "Which top looks like yours?", "Which G string?"], stringsText = (n2) => count(n2, "string"), pegsText = (head) => head.left.length && head.right.length ? "Pegs on both sides" : "Pegs on one side", G_STRINGS = {
  "High G": { sub: "thin, like most ukuleles", thick: !1 },
  "Low G": { sub: "thick", thick: !0 }
}, stepText = (n2, of) => `Step ${n2} of ${of}`;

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
var n = (x) => +x.toFixed(1), BODIES = {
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
}, PLAIN3 = { nut: 6.5, end: 9, neckEnd: 160, scale: 222, frets: 22, dots: [3, 5, 7, 9, 12, 15, 17, 19, 21], spread: 7.4, half: 12, bottom: 160, joint: [160, 160], outline: "", fine: "", parts: "" };
var BIG_PEGS = 2;
function sideBySide(pictures2) {
  let drawn3 = pictures2.map(({ body, head }) => {
    let svg2 = drawing(body, head, { pegs: BIG_PEGS }), [x, y, w, h] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(svg2).slice(1).map(Number);
    return { svg: svg2, x, y, w, h, shown: (BODIES[body] ?? PLAIN3).shown ?? 1 };
  }), aspect = Math.max(...drawn3.map((d) => d.w / d.h * d.shown));
  return drawn3.map(({ svg: svg2, x, y, w, h, shown: shown2 }) => {
    let fh = h / shown2, fw = fh * aspect;
    return svg2.replace(/viewBox="[^"]+"/, `viewBox="${n(x + w / 2 - fw / 2)} ${n(y + h / 2 - fh / 2)} ${n(fw)} ${n(fh)}"`);
  });
}
function headOnNeck(nutWidth) {
  let s = nutWidth / 100;
  return { transform: `scale(${+s.toFixed(4)}) translate(${-180} ${-300})`, at: (x, y) => [n((x - 180) * s), n((y - 300) * s)] };
}
function drawing(body, head, { headOnly = !1, mark = null, pegs: big = 1 } = {}) {
  let b = BODIES[body] ?? PLAIN3, nut = b.nut, end = b.end, half = (y) => n(nut + (end - nut) * y / b.neckEnd), count3 = head ? head.left.length + head.right.length : 0, parts = head && count3 > 1 ? headParts(count3, head) : null, on = headOnNeck(2 * nut), fretY = (k) => n(b.scale * (1 - 2 ** (-k / 12))), frets = "", dots = "";
  for (let k = 1; k <= b.frets; k++) frets += `M${-half(fretY(k))} ${fretY(k)}H${half(fretY(k))}`;
  for (let k of b.dots) {
    let y = n((fretY(k - 1) + fretY(k)) / 2), x = k % 12 ? [0] : [-half(y) / 2, half(y) / 2];
    dots += x.map((cx) => `M${n(cx)} ${y}h0`).join("");
  }
  let strings = "", pegs = "", marked = "", top2 = -8, wide = headOnly ? nut : b.half;
  if (parts) {
    for (let v of parts.outline.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
      let [x, y] = on.at(+v[1], +v[2]);
      top2 = Math.min(top2, y), wide = Math.max(wide, Math.abs(x));
    }
    parts.places.forEach((p, i) => {
      let [sx, sy] = on.at(p.stringX, p.postY), [px2, py] = on.at(p.postX, p.postY), [kx, ky] = on.at(p.pegX, p.pegY), at = count3 > 1 ? i / (count3 - 1) * 2 - 1 : 0, line2 = `M${sx} ${sy}L${n(at * nut * 0.84)} 0L${n(at * b.spread)} ${n(b.scale)}`;
      strings += line2, mark?.string === i && (marked = `<path class="mark ${mark.thick ? "thick" : "thin"}" d="${line2}"/>`);
      let turn = `translate(${kx} ${ky}) rotate(${p.pegAngle})`, button2 = big === 1 ? '<ellipse rx="1.5" ry="2.1"/>' : `<ellipse cx="${n(-1.5 * (big - 1))}" rx="${n(1.5 * big)}" ry="${n(2.1 * big)}"/>`;
      pegs += `<g class="peg" data-string="${i}" data-side="${p.side}"><circle cx="${px2}" cy="${py}" r="1.1"/><g transform="${turn}">${button2}<path d="M1.5 0H2.9"/></g></g>`;
      let room = 2.5 + 3 * (big - 1);
      top2 = Math.min(top2, ky - room), wide = Math.max(wide, Math.abs(kx) + room);
    });
  }
  let [jl, jr] = b.joint, pad2 = 3, w = n(wide + pad2), bottom = headOnly ? 4 * nut : b.bottom, outline = b.outline && `<path d="M${-half(jl)} ${jl}${b.outline}L${half(jr)} ${jr}"/>`;
  return `<svg class="drawing" viewBox="${-w} ${n(top2 - pad2)} ${2 * w} ${n(bottom - top2 + 2 * pad2)}" aria-hidden="true" focusable="false"><g fill="none" stroke-linejoin="round" stroke-linecap="round">` + (headOnly ? "" : `<g class="body ${b === PLAIN3 ? "plain" : body}">${outline}<g class="fine">${b.fine}</g>${b.parts}</g>`) + `<path class="frets" d="${frets}"/><path class="dots" d="${dots}"/><path class="neck" d="M${-n(nut)} 0L${-n(end)} ${b.neckEnd}H${n(end)}L${n(nut)} 0Z"/>` + (parts ? `<g class="head" data-shape="${head.shape}"><path transform="${on.transform}" d="${parts.outline}"/>${pegs}</g>` : `<path class="head" d="M${-n(nut)} 0L${-n(nut * 1.2)} ${n(-nut * 4)}H${n(nut * 1.2)}L${n(nut)} 0"/>`) + `<path class="strings" d="${strings}"/>${marked}</g></svg>`;
}

// src/session/views/choose.css
var choose_default = `/* The choose screen, in steps: the question with Back and the step at the top, then two cards the shape of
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
`;

// src/session/views/steps.ts
var instruments = (heads2) => [...new Set(heads2.map((h) => h.instrument))], hasTunings = (heads2, instrument) => heads2.some((h) => h.instrument === instrument && (h.tunings?.length ?? 0) > 1);
function steps(heads2, saved, offer, picked) {
  let [instrument, headName] = picked, head = heads2.find((h) => h.name === headName && h.instrument === instrument), mine = saved.head !== null && saved.head.instrument === instrument;
  return [
    { ids: instruments(heads2), yours: saved.head?.instrument },
    { ids: heads2.filter((h) => h.instrument === instrument).map((h) => h.name), yours: mine ? saved.head.name : void 0 },
    { ids: offer && head?.tunings ? head.tunings : [], yours: mine && offer ? saved.tuning ?? void 0 : void 0 }
  ];
}
function count2(heads2, offer, walk) {
  let has = walk.at === 0 ? instruments(heads2).some((i) => hasTunings(heads2, i)) : hasTunings(heads2, walk.picked[0]);
  return offer && has ? 3 : 2;
}
var where = (heads2, saved, offer, walk) => Math.min(walk.at, count2(heads2, offer, walk) - 1);
function stepOf(heads2, saved, offer, walk) {
  let at = where(heads2, saved, offer, walk), of = count2(heads2, offer, walk), { ids, yours } = steps(heads2, saved, offer, walk.picked)[at], on = walk.picked[at] !== void 0 && ids.includes(walk.picked[at]) ? walk.picked[at] : yours, named = (card) => card.yours ? { ...card, name: `${card.name}, yours now` } : card, cards = ids.map((id) => {
    let card = { id, on: id === on, yours: id === yours };
    if (at === 0) {
      let first = heads2.find((h) => h.instrument === id), sub = stringsText(first.left.length + first.right.length);
      return { ...card, text: id, sub, name: `${id}, ${sub}`, picture: { kind: "whole", head: first } };
    }
    if (at === 1) {
      let head2 = heads2.find((h) => h.name === id), text2 = pegsText(head2);
      return { ...card, text: text2, sub: "", name: `${text2} (${/\(([^()]+)\)\s*$/.exec(id)?.[1] ?? id})`, picture: { kind: "head", head: head2 } };
    }
    let head = heads2.find((h) => h.name === walk.picked[1]), words = G_STRINGS[id] ?? { sub: "", thick: !1 };
    return { ...card, text: id, sub: words.sub, name: words.sub ? `${id}, ${words.sub}` : id, picture: { kind: "head", head, g: words.thick ? "thick" : "thin" } };
  }).map(named);
  return { number: at + 1, of, question: QUESTIONS[at], cards, leave: at === 0 && saved.head !== null };
}
function pick(heads2, saved, offer, walk, id) {
  let at = where(heads2, saved, offer, walk);
  if (!steps(heads2, saved, offer, walk.picked)[at].ids.includes(id)) return { walk };
  let picked = [...walk.picked.slice(0, at), id], next2 = { at: at + 1, picked };
  return at + 1 < count2(heads2, offer, next2) ? { walk: next2 } : { chose: { head: picked[1], tuning: picked[2] ?? null } };
}
var back = (walk) => walk.at > 0 ? { at: walk.at - 1, picked: walk.picked } : null, CARD = 63 / 88;
function fitCards({ width, height, gap }) {
  let side2 = Math.max(0, Math.min(height * CARD, (width - gap) / 2)), stack = Math.max(0, Math.min((height - gap) / 2 * CARD, width)), stacked = stack > side2 * 1.15;
  return { stacked, width: Math.max(0, Math.floor(stacked ? stack : side2)) };
}

// src/session/views/choose.ts
var GAP = 14, G_STRING = 0, stopLast = null;
function el(tag, cls, ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children), e;
}
function pictures(cards) {
  return cards.every((c) => c.picture.kind === "whole") ? sideBySide(cards.map((c) => ({ body: c.picture.head.body ?? "", head: c.picture.head }))) : cards.map(({ picture: p }) => drawing(p.head.body ?? "", p.head, { headOnly: !0, mark: p.kind === "head" && p.g ? { string: G_STRING, thick: p.g === "thick" } : null }));
}
function chooser(s, walk, act) {
  let saved = { head: s.head, tuning: s.tuning }, step = stepOf(s.heads, saved, s.offerLowG, walk), here = { ...walk, at: step.number - 1 }, heading = el("h1", "", step.question);
  heading.tabIndex = -1;
  let backButton = el("button", "step-back", "\u2039 Back");
  backButton.setAttribute("aria-label", "Back");
  let earlier = back(here);
  backButton.onclick = () => earlier ? act.go(earlier) : act.leave();
  let dots = el("span", "step-dots");
  dots.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= step.of; i++) dots.append(el("i", i <= step.number ? "on" : ""));
  let where2 = el("span", "step-count", stepText(step.number, step.of), dots), header = el("header", "step-top", ...earlier || step.leave ? [backButton] : [], heading, where2), row = el("div", "deck");
  row.style.setProperty("--gap", `${GAP}px`);
  let drawn3 = pictures(step.cards);
  row.append(...step.cards.map((c, i) => {
    let card = el("button", c.on ? "card on" : "card");
    if (card.setAttribute("aria-label", c.name), c.on && card.setAttribute("aria-current", "true"), card.innerHTML = drawn3[i], card.append(el("span", "label", c.text)), c.sub && card.append(el("small", "", c.sub)), c.yours) {
      let pill = el("span", "yours", "yours now");
      pill.setAttribute("aria-hidden", "true"), card.append(pill);
    }
    return card.onclick = () => {
      let next2 = pick(s.heads, saved, s.offerLowG, here, c.id);
      "chose" in next2 ? act.chose(next2.chose) : act.go(next2.walk);
    }, card;
  }));
  let layOut = () => {
    if (!row.isConnected) return;
    let style = getComputedStyle(row), px2 = (...names) => names.reduce((sum, n2) => sum + (parseFloat(style.getPropertyValue(n2)) || 0), 0), { stacked, width } = fitCards({ width: row.clientWidth - px2("padding-left", "padding-right"), height: row.clientHeight - px2("padding-top", "padding-bottom"), gap: GAP });
    row.classList.toggle("stacked", stacked), row.style.setProperty("--w", `${width}px`);
  };
  stopLast?.();
  let sizes = new ResizeObserver(() => {
    row.isConnected ? requestAnimationFrame(layOut) : stop();
  }), stop = () => {
    sizes.disconnect(), stopLast === stop && (stopLast = null);
  };
  return stopLast = stop, sizes.observe(row), { header, element: row, settle: (newStep) => {
    layOut(), newStep && heading.focus({ preventScroll: !0 });
  } };
}

// src/session/views/home.ts
var homeRows = (songs, previewing = null) => songs.map((x) => ({ id: x.id, title: x.title, line: songLine(x), removable: !x.builtIn, listening: x.id === previewing })), carryOnLine = (x) => x.best ? bestText(x.best) : "", rowNumber = (i) => String(i + 1).padStart(2, "0"), HOLD = 600, DRIFT = 10;
function el2(tag, cls = "", ...children) {
  let e = document.createElement(tag);
  return cls && (e.className = cls), e.append(...children.filter((c) => c !== null && c !== !1 && c !== void 0 && c !== "")), e;
}
function headIcon(head) {
  let box2 = el2("span", "head-icon");
  return box2.innerHTML = drawing("", head, { headOnly: !0 }), box2;
}
var line = (text2) => text2 && el2("span", "progress", ...text2.split(" \xB7 ").flatMap((part, i, all) => [i ? " " : "", el2("span", "", i < all.length - 1 ? `${part} \xB7` : part)])), PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5v17L21 12Z"/></svg>', SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 9h4l5.5-4.5v15L7 15H3Z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="5" width="14" height="14" rx="1.5"/></svg>';
function carryOnCard(x, play) {
  let sign = el2("span", "play-sign");
  sign.innerHTML = PLAY;
  let b = el2("button", "carry-on", sign, el2("span", "words", el2("span", "title", `Carry on with ${x.title}`), line(carryOnLine(x))));
  return b.dataset.keep = "carry-on", b.onclick = () => play(x.id), b;
}
function songList(rows, actions) {
  return el2("ul", "songs", ...rows.map((r, i) => songRow(r, i, actions)));
}
function songPanel(list) {
  let elbow2 = el2("span", "cap-elbow");
  elbow2.setAttribute("aria-hidden", "true");
  let cap = el2("div", "song-cap", elbow2, el2("span", "cap-tap", "Tap song to practice"), el2("span", "cap-preview", "Preview")), foot = el2("div", "song-foot", el2("span", "foot-elbow"), el2("span", "foot-strip"));
  return foot.setAttribute("aria-hidden", "true"), el2("div", "song-panel", cap, list, foot);
}
function listenButton(r, { listen, stopListening }) {
  let b = el2("button", r.listening ? "listen stop" : "listen");
  return b.innerHTML = r.listening ? STOP : SPEAKER, b.setAttribute("aria-label", listenName(r.title, r.listening)), b.dataset.keep = `listen ${r.id}`, b.onclick = () => {
    r.listening ? stopListening() : listen(r.id);
  }, b;
}
function songRow(r, i, actions) {
  let { play, remove, ask } = actions, number = el2("span", "number", rowNumber(i));
  number.setAttribute("aria-hidden", "true");
  let li = el2("li"), open = el2("button", "song", number, el2("b", "", r.title), line(r.line)), hear = listenButton(r, actions);
  open.dataset.keep = `song ${r.id}`;
  let held = !1;
  open.onclick = () => {
    held ? held = !1 : play(r.id);
  }, li.append(open);
  let offer = r.removable && el2("button", "offer-remove", "Remove"), asking = () => {
    offer && actions.asking !== r.id && ask(r.id);
  };
  if (offer && actions.asking === r.id) {
    li.classList.add("asking");
    let pressed = !1, counts = (e) => pressed || e.detail === 0, yes = el2("button", "remove", "Remove"), no = el2("button", "", "Cancel");
    yes.setAttribute("aria-label", `Remove ${r.title}`), yes.dataset.keep = `remove ${r.id}`, no.dataset.keep = `cancel ${r.id}`, yes.onclick = (e) => {
      counts(e) && remove(r.id);
    }, no.onclick = (e) => {
      counts(e) && ask(null);
    };
    let box2 = el2("div", "confirm", el2("span", "", `Remove ${r.title}?`), yes, no);
    return box2.addEventListener("pointerdown", () => {
      pressed = !0;
    }), box2.addEventListener("keydown", (e) => {
      e.key === "Escape" && ask(null);
    }), li.replaceChildren(box2), li;
  }
  offer && (offer.setAttribute("aria-label", `Remove ${r.title}`), offer.dataset.keep = `offer ${r.id}`, offer.onclick = asking, li.append(offer)), li.append(hear);
  let timer, from = { x: 0, y: 0 }, stop = () => clearTimeout(timer);
  open.addEventListener("pointerdown", (e) => {
    held = !1, stop(), e.button === 0 && (from = { x: e.clientX, y: e.clientY }, timer = setTimeout(() => {
      held = !0, asking();
    }, HOLD));
  }), open.addEventListener("pointermove", (e) => {
    Math.hypot(e.clientX - from.x, e.clientY - from.y) > DRIFT && stop();
  });
  for (let name2 of ["pointerup", "pointercancel", "pointerleave"]) open.addEventListener(name2, stop);
  return open.addEventListener("contextmenu", (e) => {
    e.preventDefault(), stop(), held = !0, asking();
  }), li;
}
function addBox(add2) {
  let link = el2("textarea"), id = "add-link";
  link.id = id, link.dataset.keep = "add-link", link.rows = 1, link.required = !0, link.inputMode = "url", link.autocomplete = "off", link.spellcheck = !1, link.setAttribute("autocapitalize", "off");
  let label = el2("label", "", "Add a song from a link");
  label.htmlFor = id;
  let how = el2("a", "how", "How to add");
  how.href = "song-links.txt", how.target = "_blank", how.rel = "noopener";
  let form = el2("form", "add", label, link, el2("button", "", "Add"), how), grow = () => {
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
  let go = (name2) => ({ name: name2, data: {} }), play = (song) => act.send({ name: "play", data: { song } }), slot = make2("span", "settings-slot");
  return slot.dataset.slot = "settings", [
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
    make2("footer", "home-foot", slot)
  ];
}

// src/session/views/home.css
var home_default5 = `/* Home, as in the mock-ups: the headstock at the top, with Change and Tune; Carry on, the link box and
   the songs; a foot row. Upright, one column, and the whole page scrolls, heading and all (H.all.11);
   only the foot row stays, at the bottom of the window, opaque, so nothing shows under it. Its right end keeps room ([data-slot=settings]) for the Settings
   control, drawn over it by the page (48 px square: today's gear, until the control sets its size). On its side,
   Carry on and the link box on the left and the songs on the right, each scrolling alone; the foot row
   is folded away and the same place moves to the heading row's right end (rules.md X4, D8). */
.session.home{max-width:1180px;min-height:calc(100dvh - 24px);padding-bottom:0;display:grid;column-gap:12px;
  grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto 1fr auto;text-transform:var(--homeLetters,var(--letters))}
.session.home>*{grid-column:1/-1}
.session.home>header{grid-row:1}.session.home>.warning{grid-row:2}.session.home>.home{grid-row:3}
.session .home-foot{grid-row:4;display:flex;justify-content:flex-end;align-items:center;position:sticky;bottom:0;
  /* Down over the page's own 12 px at the foot, so it stays put at the page's end too. Under the Settings
     place, the same strip the control keeps under itself (--safeBottom: 12 px, or the screen's own strip). */
  padding:8px 0 var(--safeBottom,12px);margin-bottom:-12px;background:var(--texture,none),var(--back);isolation:isolate}
.session .settings-slot{display:block;flex:none;width:var(--settingsWidth,48px);height:var(--settingsHeight,48px)}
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
.session .add button{min-height:50px;align-self:start}
.session .add .how{grid-column:1/-1;justify-self:start;display:inline-flex;align-items:center;min-height:44px;font-size:16px;color:var(--soft)}
@media(orientation:landscape) and (min-width:600px){
  /* Each side scrolls, not the whole. */
  .session .home{margin:8px 0 0;padding:0;overflow:visible;align-content:stretch;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,5fr) minmax(0,6fr)}
  /* Each side scrolls on its own if it must, with room for the glow and the focus ring. */
  .session .start,.session .songs{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:8px;margin:-8px}
  .session .carry-on{flex:none}
  .session .carry-on .title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
  .session .add{flex:none}
}
/* On its side: no foot row; the Settings place is the heading row's right end, and the songs run to the
   page's edge under it. */
@media(orientation:landscape){
  .session.home{height:calc(100dvh - 24px);min-height:0;padding-right:0;grid-template-rows:auto auto minmax(0,1fr)}
  .session .home{min-height:0}
  .session .home-foot{display:contents}
  .session .settings-slot{grid-column:2;grid-row:1;align-self:start}
  .session.home>header{padding-right:calc(var(--settingsWidth,48px) + 12px)}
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
[data-home-room=indent] .session .add{padding-top:6px}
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
  [data-home-rows=capped] .session .song-panel{margin:16px 0 0}
}
@media(orientation:landscape) and (max-height:500px){
  [data-home-rows=capped] .session .cap-tap{padding:1px 8px 1px 9px;line-height:1.1}
}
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
    this.actions = actions, this.screen = make2("section", "session"), place.append(make2("style", "", session_default + home_default5 + adding_default + choose_default), this.screen), this.art = new HomeArt(place, this.screen);
  }
  /** Home's frame art (home-art.ts), drawn after each paint. */
  art;
  show(s) {
    let key2 = JSON.stringify(s);
    key2 !== this.drawn && (this.drawn = key2, this.last = s, (s.screen !== "home" || !s.songs.some((x) => x.id === this.asking)) && (this.asking = null), s.screen !== "choose" && (this.stepShown = ""), this.paint(s));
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
    this.settle = null;
    let keep = (document.activeElement instanceof HTMLElement && this.screen.contains(document.activeElement) ? document.activeElement : null)?.dataset.keep, typed = this.screen.querySelector('[data-keep="add-link"]');
    this.screen.replaceChildren(...this.draw(s).filter((c) => c !== null && c !== !1));
    let box2 = this.screen.querySelector('[data-keep="add-link"]');
    typed?.value && box2 && (box2.value = typed.value, box2.dispatchEvent(new Event("input")), box2.setSelectionRange(typed.selectionStart, typed.selectionEnd)), keep && this.screen.querySelector(`[data-keep="${CSS.escape(keep)}"]`)?.focus({ preventScroll: !0 }), this.screen.hidden = s.screen === "song", this.screen.classList.toggle("choose", s.screen === "choose"), this.screen.classList.toggle("home", s.screen === "home"), this.screen.classList.toggle("many", s.screen === "many"), this.screen.classList.toggle("words-only", ["linkProblem", "warn", "offer"].includes(s.screen)), this.screen.classList.toggle("check", s.screen === "checkFirst" || s.screen === "tuneOnly"), this.settle?.(), this.art.draw();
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
        }), shown2 = steps2.header.querySelector("h1").textContent + JSON.stringify(s.walk), fresh = shown2 !== this.stepShown;
        return this.stepShown = shown2, this.settle = () => steps2.settle(fresh), [steps2.header, steps2.element];
      }
      case "home":
        return homeScreen(s, {
          button: (text2, event, cls) => this.button(text2, event, cls),
          send: (event) => this.actions.send(event),
          remove: (id) => {
            this.asking = null, this.actions.removeSong(id);
          },
          asking: this.asking,
          ask: (id) => this.ask(id)
        });
      case "linkProblem":
        return [top("This song link doesn't work yet"), make2(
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
      // The title it will be kept as, numbered if another song has it.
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

// src/session/main.ts
var $2 = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has("debug"), instruments2 = [guitar_default, ukulele_default], awake = new StayAwake(navigator.wakeLock), mic = new OneMicrophone(), tunedInstruments = allTuned(instruments2), heads = headsFrom(instruments2), local = { read: (key2) => localStorage.getItem(key2), write: (key2, value) => localStorage.setItem(key2, value) }, app = $2("app"), places = { session: document.createElement("div"), check: document.createElement("div"), game: document.createElement("div") };
places.check.id = "check";
app.append(places.session, places.check, places.game);
var kept = (() => {
  try {
    return localStorage.getItem("look") ?? "";
  } catch {
    return "";
  }
})(), look = Object.hasOwn(THEMES, kept) ? kept : DEFAULT_LOOK, screenMenu = $2("view"), tunerView = () => screenMenu.value === BROKEN ? brokenView : VIEWS2[LOOKS[look]?.view ?? "headstock"], settingsArt = new SettingsArt($2("settings").querySelector("form")), use = (name2) => {
  wear(name2), dressHome(HOME_DRESS[name2]), settingsArt.dress(LOOK_FILES[name2].settings.frame), document.querySelector("meta[name=theme-color]").setAttribute("content", THEMES[name2].back);
};
use(look);
mountControl($2("gear"));
addSettings($2("gear"), $2("settings"), Object.keys(THEMES), look, (name2) => {
  look = name2, use(look), dress2(lookData(look)), places.check.hidden || tunerStage?.use(tunerView());
  try {
    localStorage.setItem("look", name2);
  } catch {
  }
});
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
}, { controller: game, dress: dress2 } = startGame(places.game, { library, openMicrophone: mic.open, awake, debug, players: {}, news: guard((s) => {
  tellFacts(s.song), session?.heardFromGame(s);
}), record: { round: guard((r) => {
  records.round(playNews(r)), factsStale = !0;
}) } });
dress2(lookData(look));
var voices = new Map([guitar_default, ukulele_default].map((i) => [i.name, voiceFrom(i.voice)])), preview = new SongPreview({ song: (id) => library.get(id), voice: (name2) => voices.get(name2) ?? voiceFrom(null), sound: new Speaker() }), tunerStage = null;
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
var sessionStage = new Stage(places.session, {
  send: (e) => session?.send(e),
  setCheckAfter: (c) => session?.setCheckAfter(c),
  removeSong: (id) => session?.removeSong(id),
  retryTuner: () => session?.retryTuner()
}, { report });
sessionStage.use(VIEWS3.plain);
var settingsSheet = $2("settings"), address = new Address(
  { history, location, addEventListener: (type, listener) => addEventListener(type, listener) },
  (e) => session?.send(e),
  `${performance.timeOrigin}-${Math.random()}`,
  { open: () => $2("gear").click(), close: () => settingsSheet.close(), isOpen: () => settingsSheet.open }
);
$2("gear").addEventListener("click", () => address.sheetOpened());
settingsSheet.addEventListener("close", () => address.sheetClosed());
session = new Controller3({
  heads,
  memory: memory(local),
  songs: library,
  game,
  tuner: loadTuner,
  preview,
  now: () => Date.now(),
  read: (text2) => readLinks(text2, instruments2)
}, guard((s) => {
  (s.tuning !== tuningNow || s.head !== headNow) && (tuningNow = s.tuning, headNow = s.head, factsStale = !0);
  let tuned2 = tuningFor(tunedInstruments, s.head, s.tuning);
  tuned2 && library.setTuning(tuned2), sessionStage.show(s), address.shown(s);
  let checking = s.screen === "checkFirst" || s.screen === "tuneOnly";
  checking && places.check.hidden && tunerStage?.use(tunerView()), checking || (tunerStage?.clear(), places.check.replaceChildren()), places.check.hidden = !checking, places.game.hidden = s.screen !== "song", offerLowG.checked = s.offerLowG, checkMenu.value = String(s.checkAfter);
}));
address.link();
$2("gear").addEventListener("click", () => session.send({ name: "stopListening", data: {} }));
document.addEventListener("visibilitychange", () => {
  document.hidden ? (session.pageHidden(), mic.pageHidden()) : (mic.pageShown(), session.pageShown());
});
