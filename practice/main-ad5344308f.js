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
  heads: [
    { name: "Acoustic Guitar (3+3)", shape: "open", left: [0, 1, 2], right: [5, 4, 3] },
    { name: "Electric Guitar (6-in-line)", shape: "inline", left: [0, 1, 2, 3, 4, 5], right: [] }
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
  heads: [
    { name: "Ukulele (2+2)", shape: "crown", left: [0, 1], right: [3, 2] },
    { name: "Ukulele (4-in-line)", shape: "inline", left: [0, 1, 2, 3], right: [] }
  ]
};

// src/shared/settings.ts
function addSettings(gear, sheet, looks, current, use2) {
  const list = sheet.querySelector("fieldset");
  for (const look2 of looks) {
    const label = document.createElement("label"), choice = document.createElement("input");
    choice.type = "radio";
    choice.name = "look";
    choice.value = look2;
    choice.checked = look2 === current;
    choice.onchange = () => use2(look2);
    label.append(choice, look2[0].toUpperCase() + look2.slice(1));
    list.append(label);
  }
  gear.onclick = () => {
    sheet.showModal();
    list.querySelector("input:checked")?.focus();
  };
  sheet.onclick = (e) => {
    if (e.target === sheet) sheet.close();
  };
}

// src/shared/stage.ts
var Stage = class {
  view = null;
  last = null;
  place;
  actions;
  constructor(place, actions) {
    this.place = place;
    this.actions = actions;
  }
  use(make2) {
    this.place.replaceChildren();
    this.view = make2(this.place, this.actions);
    if (this.last !== null) this.view.show(this.last);
  }
  show(snapshot) {
    this.last = snapshot;
    this.view?.show(snapshot);
  }
};

// src/shared/stay-awake.ts
var KEEP_MS = 5 * 6e4;
var RETRY_MS = 5e3;
var StayAwake = class {
  screen;
  lock = null;
  asking = false;
  until = -Infinity;
  askAgainAt = -Infinity;
  constructor(screen) {
    this.screen = screen;
  }
  /** Call often. Browsers drop the lock when the page is hidden, so this also gets it back. */
  update(heard, now2) {
    if (heard) this.until = now2 + KEEP_MS;
    if (now2 >= this.until) {
      const old = this.lock;
      this.lock = null;
      old?.release().catch(() => {
      });
    } else if (!this.lock && !this.asking && now2 >= this.askAgainAt) void this.ask(now2);
  }
  async ask(now2) {
    if (!this.screen) return;
    this.asking = true;
    try {
      const lock = await this.screen.request("screen");
      lock.addEventListener("release", () => {
        if (this.lock === lock) this.lock = null;
      });
      this.lock = lock;
    } catch {
      this.askAgainAt = now2 + RETRY_MS;
    }
    this.asking = false;
  }
};

// src/shared/themes.ts
var system = "system-ui,sans-serif";
var typewriter = 'ui-monospace,"SF Mono","Roboto Mono","Cascadia Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace';
var THEMES = {
  headstock: {
    back: "#0f141c",
    panel: "#1d2833",
    texture: "none",
    film: "none",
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
    trim: "#7d8894",
    trim2: "#aab5bf",
    trim3: "#f5a94a",
    strip: "none",
    font: system,
    smallFont: system,
    letters: "none",
    glow: "6px",
    round: "14px",
    pressRound: "999px"
  },
  console: {
    back: "#000000",
    panel: "#33200f",
    texture: "none",
    film: "none",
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
    trim: "#b083b8",
    trim2: "#ff8f66",
    trim3: "#ff6600",
    strip: "linear-gradient(90deg,var(--trim) 0 22%,#0000 22% 23%,var(--ask) 23% 55%,#0000 55% 56%,var(--trim2) 56% 80%,#0000 80% 81%,var(--note) 81%)",
    font: '"Roboto Condensed","sans-serif-condensed","Avenir Next Condensed","Arial Narrow",sans-serif',
    smallFont: system,
    letters: "uppercase",
    glow: "6px",
    round: "14px",
    pressRound: "999px"
  },
  terminal: {
    back: "#150f07",
    panel: "#2a1b08",
    texture: "radial-gradient(75% 75%,#1a1208,#0d0904)",
    film: "repeating-linear-gradient(#0000 0 2px,#0004 2px 3px)",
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
    trim: "#c4832f",
    trim2: "#ffbe66",
    trim3: "#ffa51f",
    strip: "none",
    font: typewriter,
    smallFont: typewriter,
    letters: "none",
    glow: "8px",
    round: "7px",
    pressRound: "2px"
  },
  neon: {
    back: "#02060e",
    panel: "#0a2231",
    film: "none",
    shadow: "#000000",
    texture: "linear-gradient(#3d8fc42b 1px,#0000 1px) 50% 12px/29px 29px,linear-gradient(90deg,#3d8fc42b 1px,#0000 1px) 50% 0/29px 29px,radial-gradient(ellipse 90% 70%,#0a1c2e,#02060e)",
    ink: "#e8f8ff",
    soft: "#8cc9e2",
    quiet: "#7d8894",
    bright: "#ffffff",
    core: "#ffd1a1",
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
    trim: "#5b93ab",
    trim2: "#8cc9e2",
    trim3: "#45d5f7",
    strip: "none",
    font: system,
    smallFont: system,
    letters: "none",
    glow: "6px",
    round: "14px",
    pressRound: "8px"
  }
};

// src/shared/wear.ts
function wear(name2, on = document.documentElement) {
  for (const [what, value] of Object.entries(THEMES[name2])) on.style.setProperty(`--${what}`, value);
}

// src/shared/listening.ts
var Listening = class {
  mic = null;
  wanted = false;
  attempt = 0;
  open;
  report;
  constructor(open, report) {
    this.open = open;
    this.report = report;
  }
  async start() {
    this.wanted = true;
    this.close();
    const attempt = this.attempt;
    let stopped = false;
    const tell = () => this.report(stopped ? "interrupted" : "on", this.mic);
    this.report("starting", null);
    try {
      const mic = await this.open((now2) => {
        stopped = now2;
        if (attempt === this.attempt && this.mic) tell();
      });
      if (attempt !== this.attempt) return mic.close();
      this.mic = mic;
      tell();
    } catch (e) {
      if (attempt !== this.attempt) return;
      this.wanted = false;
      this.report("failed", null, e);
    }
  }
  hide() {
    this.close();
  }
  async see() {
    if (this.wanted && !this.mic) await this.start();
  }
  close() {
    this.attempt++;
    this.mic?.close();
    this.mic = null;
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
    this.rate = song.tempo / 60 * (round2.mode === "waits" ? 1 : round2.speed);
    this.from = -song.beatsPerBar;
    this.since = now2;
    this.holdAt = Infinity;
  }
  position(now2) {
    return Math.min(this.from + (now2 - this.since) * this.rate, this.holdAt);
  }
  /** Stop at this place until told otherwise. */
  holdFor(position, now2) {
    this.from = this.position(now2);
    this.since = now2;
    this.holdAt = position;
  }
  /** Go straight to a place, for a player who is ahead of the notes. */
  jumpTo(position, now2) {
    this.from = position;
    this.since = now2;
  }
  seconds(beats) {
    return beats / this.rate;
  }
};

// src/practice/matcher.ts
var REACH = 0.3;
var CENTS = 60;
var Matcher = class {
  song;
  open;
  /** Notes due when something was played that the listener couldn't name. */
  unsure = /* @__PURE__ */ new Set();
  constructor(song) {
    this.song = song;
    this.open = new Set(song.notes.keys());
  }
  /** Pitches of the next notes, which the listener may use as a hint. */
  get due() {
    const next = this.next();
    return next === null ? [] : this.song.notes.filter((n, i) => n.start === next && this.open.has(i));
  }
  /** Where the next unplayed notes start, or null at the end. */
  next() {
    for (const i of this.open) return this.song.notes[i].start;
    return null;
  }
  /** In time with the music. `position` is where the song was when the sound began. */
  inTime(heard, position, secondsPerBeat) {
    const late = (i) => (position - this.song.notes[i].start) * secondsPerBeat;
    const near = [...this.open].filter((i) => Math.abs(late(i)) <= REACH);
    if (!heard.pitches.length && near.length) this.unsure.add(near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b)))[0]);
    return this.pair(heard, near, late);
  }
  /** Notes whose time has passed. */
  passed(position, secondsPerBeat) {
    const gone = [...this.open].filter((i) => (position - this.song.notes[i].start) * secondsPerBeat > REACH);
    return gone.map((note) => {
      this.open.delete(note);
      return { kind: this.unsure.has(note) ? "cannotTell" : "missed", note };
    });
  }
  /** Waiting for the player: only the next notes count, whenever they come. */
  waiting(heard) {
    const next = this.next();
    return this.pair(heard, [...this.open].filter((i) => this.song.notes[i].start === next), () => 0);
  }
  /** Leaves out the notes that are due. */
  skip() {
    const next = this.next(), due = [...this.open].filter((i) => this.song.notes[i].start === next);
    return due.map((note) => {
      this.open.delete(note);
      return { kind: "cannotTell", note };
    });
  }
  pair(heard, near, late) {
    const byTime = near.sort((a, b) => Math.abs(late(a)) - Math.abs(late(b))), facts = [];
    for (const pitch of heard.pitches) {
      const off = (i) => (pitch - this.song.notes[i].pitch) * 100;
      const note = byTime.find((i) => this.open.has(i) && Math.abs(off(i)) <= CENTS);
      if (note === void 0) facts.push({ kind: "wrong", near: byTime[0] ?? null, pitch });
      else {
        this.open.delete(note);
        facts.push({ kind: "played", note, centsOff: Math.round(off(note)), lateBy: late(note) });
      }
    }
    return facts;
  }
};

// src/practice/song-links.ts
var VERSION = "1";
var LAST_FRET = 24;
var LONGEST = 2e4;
var CLOSE = 0.05;
var pitchOf = (hz) => Math.round((69 + 12 * Math.log2(hz / 440)) * 100) / 100;
var tidy = (n) => Math.round(n * 1e3) / 1e3;
function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
function readSong(text, instruments2, longest = LONGEST) {
  const problems = [], settings = /* @__PURE__ */ new Map();
  for (const part of text.replace(/^#/, "").slice(0, longest).split("&")) {
    const at = part.indexOf("=");
    const name3 = part.slice(0, at), value = part.slice(at + 1);
    if (at > 0) settings.set(name3, decode(name3 === "title" ? value.replace(/\+/g, " ") : value));
  }
  if (settings.get("v") !== VERSION) return { problems: [{ kind: "version" }] };
  const number = (name3, usual, low, high) => {
    const found = settings.get(name3);
    if (found === void 0) return usual;
    const n = Number(found);
    if (found !== "" && n >= low && n <= high) return n;
    problems.push({ kind: "setting", name: name3, found });
    return usual;
  };
  const name2 = settings.get("for") ?? "guitar", instrument = instruments2.find((i) => i.name.toLowerCase() === name2.toLowerCase());
  if (!instrument) return { problems: [{ kind: "instrument", found: name2 }] };
  const tempo = number("tempo", 80, 20, 300), beatsPerBar = number("beats", 4, 1, 16), pickup = number("pickup", 0, 0, beatsPerBar);
  const count2 = instrument.strings.length, notes = [];
  let bar = pickup ? 0 : 1, barStart = 0;
  const bars = (settings.get("notes") ?? "").trim().replace(/\s*([,/:])\s*/g, "$1").replace(/ +/g, "+").split("/");
  if (bars.at(-1) === "") bars.pop();
  for (const line of bars) {
    const full = bar === 0 ? pickup : beatsPerBar;
    let at = 0, readable = true;
    for (const group of line.split(",")) {
      const parts = group.split("+").map((p) => /^(?:(\d+)-(\d+)|r)(?::(\d*\.?\d+))?$/.exec(p));
      const lengths = parts.map((p) => p?.[3] === void 0 ? NaN : Number(p[3]));
      for (let i = lengths.length - 2; i >= 0; i--) if (Number.isNaN(lengths[i])) lengths[i] = lengths[i + 1];
      if (parts.some((p) => !p) || lengths.some((l) => !(l > 0))) {
        problems.push({ kind: "unreadable", bar, found: group });
        readable = false;
        continue;
      }
      const used = /* @__PURE__ */ new Set();
      parts.forEach((p, i) => {
        if (p[1] === void 0) return;
        const string = Number(p[1]), fret = Number(p[2]), found = `${string}-${fret}`;
        if (string < 1 || string > count2) problems.push({ kind: "noSuchString", bar, found });
        else if (fret > LAST_FRET) problems.push({ kind: "noSuchFret", bar, found });
        else if (used.has(string)) problems.push({ kind: "stringTwice", bar, found });
        else notes.push({ start: tidy(barStart + at), length: lengths[i], string, fret, pitch: pitchOf(instrument.strings[count2 - string].hz) + fret });
        used.add(string);
      });
      at += Math.min(...lengths);
    }
    if (readable && Math.abs(at - full) > CLOSE) problems.push({ kind: "barLength", bar, expected: full, found: tidy(at) });
    barStart += full;
    bar++;
  }
  if (!notes.length && !problems.length) problems.push({ kind: "noNotes" });
  if (problems.length) return { problems };
  notes.sort((a, b) => a.start - b.start || b.string - a.string);
  const title = [...(settings.get("title") ?? "").replace(/\p{Surrogate}/gu, "").trim()].slice(0, 80).join("") || "Untitled";
  return { song: { title, instrument: instrument.name, strings: count2, tempo, beatsPerBar, pickup, notes, length: barStart } };
}
function writeSong(song) {
  const text = (n) => String(tidy(n)), bars = [];
  const ends = song.pickup ? [song.pickup] : [];
  while ((ends.at(-1) ?? 0) < song.length - CLOSE) ends.push((ends.at(-1) ?? 0) + song.beatsPerBar);
  const starts = [...new Set(song.notes.map((n) => n.start))];
  let from = 0;
  for (const end of ends) {
    const groups = [], here = starts.filter((s) => s >= from && s < end - 1e-6);
    if (!here.length || here[0] - from > 1e-6) groups.push(`r:${text((here[0] ?? end) - from)}`);
    here.forEach((s, i) => {
      const gap = (here[i + 1] ?? end) - s, notes = song.notes.filter((n) => n.start === s), shortest = Math.min(...notes.map((n) => n.length));
      const parts = notes.map((n, k) => `${n.string}-${n.fret}${notes[k + 1]?.length === n.length ? "" : `:${text(n.length)}`}`);
      if (shortest > gap + 1e-6) parts.push(`r:${text(gap)}`);
      groups.push(parts.join("+"));
      if (shortest < gap - CLOSE) groups.push(`r:${text(gap - shortest)}`);
    });
    bars.push(groups.join(","));
    from = end;
  }
  const settings = [`v=${VERSION}`, `title=${encodeURIComponent(song.title)}`, `for=${song.instrument.toLowerCase()}`, `tempo=${text(song.tempo)}`, `beats=${text(song.beatsPerBar)}`];
  if (song.pickup) settings.push(`pickup=${text(song.pickup)}`);
  return [...settings, `notes=${bars.join("/")}`].join("&");
}

// src/practice/controller.ts
var WHY = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "microphoneMissing", ListenerError: "listenerMissing" };
var RESULT_SECONDS = 4;
var KEPT_SECONDS = 3;
var TRIES = 3;
var THINKING = 0.15;
var Controller = class {
  parts;
  publish;
  microphone;
  listening = "no";
  problem = "notStarted";
  screen = "songs";
  offer = null;
  notSaved = false;
  song = null;
  history = [];
  round = { mode: "waits" };
  chosenSpeed = null;
  conductor = null;
  matcher = null;
  facts = [];
  marks = [];
  heard = null;
  tries = 0;
  startsAt = 0;
  /** The player asked to play, and is waiting for the microphone. */
  wants = false;
  result = null;
  resultAt = 0;
  /** When this round began, on the game's clock. Nothing heard before then belongs to it. */
  roundAt = 0;
  rest = RESULT_SECONDS;
  /** The game's own clock stops while paused. */
  pausedAt = null;
  pausedFor = 0;
  constructor(parts, publish) {
    this.parts = parts;
    this.publish = publish;
    this.microphone = new Listening((interrupted) => parts.ears.open((h) => this.hear(h), interrupted), (status, _mic, error) => {
      this.listening = status === "on" ? "yes" : status === "starting" ? "starting" : "no";
      if (this.problem === "cannotHearChords") {
      } else if (status === "on") {
        this.problem = null;
        parts.stayAwake(true);
        if (this.wants) this.carryOn();
        this.wants = false;
        if (this.song && this.screen === "playing" && !this.conductor) this.beginRound();
      } else if (status !== "starting") {
        this.problem = status === "interrupted" ? "microphoneStopped" : WHY[error.name] ?? "microphoneFailed";
        this.wants = false;
        this.stop();
      }
      this.send();
    });
    this.send();
  }
  /** Nothing is saved until the player accepts. */
  openLink(text) {
    const { song, problems } = readSong(text.trim().replace(/^[^#]*#/, ""), this.parts.instruments);
    this.leaveSong();
    this.notSaved = false;
    this.offer = song ? { song } : { problems };
    this.screen = "offer";
    this.send();
  }
  acceptOffer() {
    if (!this.offer || !("song" in this.offer)) return;
    const { id, saved } = this.parts.library.add(this.offer.song);
    const song = this.offer.song;
    this.notSaved = !saved;
    this.play(saved ? this.parts.library.get(id) ?? song : song);
  }
  declineOffer() {
    this.leave();
  }
  openSong(id) {
    this.notSaved = false;
    const song = this.parts.library.get(id);
    if (song) this.play(song);
  }
  playAgain() {
    if (this.song) this.play(this.song);
  }
  removeSong(id) {
    this.notSaved = !this.parts.library.remove(id);
    this.send();
  }
  leave() {
    this.leaveSong();
    this.screen = "songs";
    this.send();
  }
  /** Asks for the microphone if needed, and carries on if paused. */
  start() {
    if (this.problem === "cannotHearChords") return;
    if (this.listening === "yes") {
      this.carryOn();
      return this.send();
    }
    this.wants = true;
    if (this.listening === "no") void this.microphone.start();
  }
  setSpeed(speed2) {
    this.chosenSpeed = speed2;
    if (speed2 && this.screen === "roundOver" && this.result) {
      this.result = { ...this.result, next: speed2 };
    } else if (speed2) {
      this.round = speed2;
      if (this.conductor) this.beginRound();
    } else if (this.screen === "roundOver" && this.result) {
      this.result = { ...this.result, next: this.upcoming() };
      if (this.result.next === "finished") this.screen = "finished";
    }
    this.send();
  }
  setRest(rest2) {
    this.rest = rest2;
    this.send();
  }
  nextRound() {
    if (this.screen !== "roundOver" || !this.result || this.result.next === "finished" || this.pausedAt !== null) return;
    this.round = this.result.next;
    this.beginRound();
    this.send();
  }
  pause() {
    this.stop();
    this.send();
  }
  resume() {
    this.start();
  }
  skip() {
    if (!this.canSkip || !this.matcher || !this.conductor || !this.song) return;
    this.take(this.matcher.skip());
    this.conductor.holdFor(this.matcher.next() ?? this.song.length, this.clock());
    this.tries = 0;
    this.heard = null;
    this.hint();
    this.send();
  }
  pageHidden() {
    this.wants = false;
    this.stop();
    this.microphone.hide();
    this.send();
  }
  /** Stays paused, so the player isn't caught out. */
  pageShown() {
    void this.microphone.see();
  }
  /** Call for every frame drawn. */
  tick() {
    this.parts.stayAwake(false);
    if (this.pausedAt !== null || !this.song) return;
    const now2 = this.clock();
    if (this.screen === "roundOver" && this.rest !== "tap" && now2 - this.resultAt >= this.rest && this.result) {
      if (this.result.next !== "finished") {
        this.round = this.result.next;
        this.beginRound(this.rest === 0);
      }
    } else if (this.screen === "playing" && this.conductor && this.matcher) {
      if (this.result && (this.round.mode === "keepsTime" ? this.conductor.position(now2) >= this.startsAt : now2 - this.roundAt >= KEPT_SECONDS)) this.result = null;
      if (this.round.mode === "keepsTime") this.take(this.matcher.passed(this.conductor.position(now2 - this.parts.delay.seconds - THINKING), this.conductor.seconds(1)));
      const end = this.round.mode === "waits" ? this.matcher.next() === null : this.conductor.position(now2) >= this.song.length && this.matcher.next() === null;
      if (end) this.endRound(now2);
    } else return;
    this.send();
  }
  hear(heard) {
    const played = heard.at - this.parts.delay.seconds;
    if (this.pausedAt !== null && played > this.pausedAt || this.screen !== "playing" || !this.conductor || !this.matcher || !this.song) return;
    this.parts.stayAwake(true);
    const at = played - this.pausedFor, position = this.conductor.position(at);
    if (at < this.roundAt) return;
    if (this.round.mode === "keepsTime") {
      const facts = this.matcher.inTime(heard, position, this.conductor.seconds(1));
      this.take(position < this.startsAt ? facts.filter((f) => f.kind !== "wrong") : facts);
    } else {
      const due = this.matcher.next();
      const facts = this.matcher.waiting(heard);
      this.take(facts);
      const right = facts.some((f) => f.kind !== "wrong");
      this.heard = right ? null : heard.pitches;
      this.tries = right ? 0 : this.tries + 1;
      const next = this.matcher.next();
      if (next !== due) {
        if (due !== null && position < due) this.conductor.jumpTo(due, at);
        this.conductor.holdFor(next ?? this.song.length, this.clock());
      }
    }
    this.hint();
    this.send();
  }
  play(song) {
    this.leaveSong();
    this.song = song;
    this.screen = "playing";
    const first = this.upcoming();
    this.round = first === "finished" ? { mode: "waits" } : first;
    this.marks = song.notes.map(() => null);
    if (!this.parts.ears.chords && song.notes.some((n, i) => n.start === song.notes[i + 1]?.start)) this.problem = "cannotHearChords";
    else if (this.listening === "yes") this.beginRound();
    this.send();
  }
  /** Keeping the score shows it during the count. */
  beginRound(keepScore = false) {
    const song = this.song, now2 = this.clock();
    this.screen = "playing";
    this.heard = null;
    if (!keepScore) this.result = null;
    this.tries = this.startsAt = 0;
    this.facts = [];
    this.marks = song.notes.map(() => null);
    this.matcher = new Matcher(song);
    this.conductor = new Conductor(song, this.round, now2);
    this.roundAt = now2;
    if (this.round.mode === "waits") this.conductor.holdFor(this.matcher.next(), now2);
    this.hint();
  }
  endRound(now2) {
    if (this.round.mode === "keepsTime") {
      const delay2 = this.parts.delay.learn(this.facts.flatMap((f) => f.kind === "played" ? [f.lateBy] : []));
      const facts = this.facts.map((f) => f.kind === "played" ? { ...f, lateBy: f.lateBy - delay2 } : f);
      this.facts = [];
      this.take(facts);
    }
    const result = { round: this.round, facts: this.facts, score: this.parts.scorer.score(this.facts, this.song, this.round) };
    this.history.push(result);
    const next = this.upcoming();
    this.result = { score: result.score, of: this.round, next };
    this.resultAt = now2;
    this.screen = next === "finished" ? "finished" : "roundOver";
    this.parts.ears.expect([]);
  }
  upcoming() {
    return this.chosenSpeed ?? this.parts.pacer.next(this.history);
  }
  take(facts) {
    if (!facts.length) return;
    if (this.round.mode === "waits") this.result = null;
    this.facts.push(...facts);
    for (const f of facts) {
      const mark = this.parts.scorer.mark(f, this.round);
      if (mark) this.marks[mark.note] = mark;
    }
  }
  hint() {
    this.parts.ears.expect(this.matcher.due.map((n) => n.pitch));
  }
  leaveSong() {
    this.song = this.conductor = this.matcher = this.result = this.offer = this.heard = null;
    if (this.problem === "cannotHearChords") this.problem = this.listening === "yes" ? null : "notStarted";
    this.history = [];
    this.facts = [];
    this.marks = [];
    this.wants = false;
    this.round = { mode: "waits" };
    this.go();
    this.parts.ears.expect([]);
  }
  get canSkip() {
    return this.screen === "playing" && this.round.mode === "waits" && this.tries >= TRIES;
  }
  /** After a pause in a timed round, count in again before the place where it stopped. */
  carryOn() {
    if (this.pausedAt === null) return;
    this.go();
    if (!this.conductor || !this.song || this.screen !== "playing" || this.round.mode !== "keepsTime") return;
    this.startsAt = Math.max(this.startsAt, this.conductor.position(this.clock()));
    this.conductor.jumpTo(this.startsAt - this.song.beatsPerBar, this.clock());
  }
  clock() {
    return (this.pausedAt ?? this.parts.now()) - this.pausedFor;
  }
  stop() {
    if (this.song) this.pausedAt ??= this.parts.now();
  }
  go() {
    if (this.pausedAt !== null) {
      this.pausedFor += this.parts.now() - this.pausedAt;
      this.pausedAt = null;
    }
  }
  send() {
    this.publish({
      screen: this.screen,
      songs: this.parts.library.list(),
      offer: this.offer,
      notSaved: this.notSaved,
      song: this.song,
      roundNumber: this.history.length + (this.screen === "playing" ? 1 : 0),
      round: this.round,
      chosenSpeed: this.chosenSpeed,
      position: this.conductor ? this.conductor.position(this.clock()) : -(this.song?.beatsPerBar ?? 0),
      startsAt: this.startsAt,
      marks: [...this.marks],
      heard: this.heard,
      canSkip: this.canSkip,
      result: this.result,
      rest: this.rest,
      paused: this.pausedAt !== null,
      listening: this.listening,
      problem: this.problem
    });
  }
};

// src/practice/delay.ts
var FEWEST = 4;
var MOST = 0.25;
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
    if (late.length < FEWEST) return 0;
    const sorted = [...late].sort((a, b) => a - b), middle = (sorted[sorted.length - 1 >> 1] + sorted[sorted.length >> 1]) / 2;
    const before = this.seconds;
    this.seconds = this.allowed(before + middle);
    try {
      this.store.write(String(this.seconds));
    } catch {
    }
    return this.seconds - before;
  }
  allowed(n) {
    return Math.min(MOST, Math.max(0, n || 0));
  }
};

// src/shared/microphone.ts
async function openMicrophone(onSound, onInterrupted) {
  if (!navigator.mediaDevices) throw new DOMException("", "NotSupportedError");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
  });
  const track = stream.getAudioTracks()[0], context = new AudioContext();
  const check = () => onInterrupted(track.muted || track.readyState === "ended" || context.state !== "running");
  const close = () => {
    context.onstatechange = null;
    track.stop();
    void context.close();
  };
  try {
    await context.audioWorklet.addModule("capture-worklet.js");
    const capture = new AudioWorkletNode(context, "capture", { numberOfOutputs: 0 });
    capture.port.onmessage = (e) => onSound(e.data);
    context.createMediaStreamSource(stream).connect(capture);
    await context.resume();
  } catch (e) {
    close();
    throw e;
  }
  track.onmute = track.onunmute = track.onended = context.onstatechange = check;
  check();
  return { rate: context.sampleRate, settings: track.getSettings(), label: track.label, close };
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
  start(rate) {
    this.wasm.start(rate);
  }
  /** Times are in seconds of sound since the start. */
  push(sound) {
    const heard = [], most = this.wasm.input_samples();
    for (let from = 0; from < sound.length; from += most) {
      const part = sound.subarray(from, from + most);
      const at = this.wasm.input_ptr();
      new Float32Array(this.wasm.memory.buffer, at, part.length).set(part);
      const length = this.wasm.push(part.length), out = this.wasm.output_ptr();
      const numbers = [...new Float64Array(this.wasm.memory.buffer, out, length)];
      while (numbers.length) {
        const [time, count2] = numbers.splice(0, 2);
        heard.push({ at: time, pitches: numbers.splice(0, count2) });
      }
    }
    return heard;
  }
};
var SoundClock = class {
  zero = Infinity;
  latest = 0;
  /** `soundSeconds` of sound had arrived by `now`. */
  arrived(soundSeconds, now2) {
    const zero = now2 - soundSeconds;
    this.zero = Math.min(zero, this.zero + Math.max(0, now2 - this.latest) * 5e-4);
    this.latest = now2;
  }
  at(soundSeconds) {
    return this.zero + soundSeconds;
  }
};
var MicrophoneEars = class {
  chords = false;
  listener;
  now;
  constructor(listener, now2) {
    this.listener = listener;
    this.now = now2;
  }
  async open(hear, interrupted) {
    const listener = await this.listener(), clock = new SoundClock();
    let samples = 0, rate = 0;
    const take = (sound) => {
      samples += sound.length;
      clock.arrived(samples / rate, this.now());
      for (const h of listener.push(sound)) hear({ at: clock.at(h.at), pitches: h.pitches });
    };
    const early = [];
    const microphone = await openMicrophone((sound) => {
      if (rate) take(sound);
      else early.push(sound);
    }, interrupted);
    listener.start(microphone.rate);
    rate = microphone.rate;
    early.forEach(take);
    return microphone;
  }
  /** Not needed to hear single notes. */
  expect() {
  }
};

// src/practice/library.ts
var Library = class {
  store;
  instruments;
  builtIn;
  saved;
  /** Reading is only done once for each song, as the list is asked for on every frame. */
  known = /* @__PURE__ */ new Map();
  constructor(store, instruments2, builtIn) {
    this.store = store;
    this.instruments = instruments2;
    this.builtIn = builtIn;
    this.saved = this.load();
  }
  list() {
    const entry = (id, builtIn) => {
      const s = this.get(id);
      return s ? [{ id, title: s.title, instrument: s.instrument, builtIn }] : [];
    };
    return [...this.saved.filter((id) => !this.builtIn.includes(id)).flatMap((id) => entry(id, false)), ...this.builtIn.flatMap((id) => entry(id, true))];
  }
  get(id) {
    if (!this.known.has(id)) this.known.set(id, readSong(id, this.instruments, Infinity).song ?? null);
    return this.known.get(id);
  }
  /** Newest first, without copies. False if it couldn't be saved for next time. */
  add(song) {
    const id = writeSong(song);
    if (this.builtIn.includes(id)) return { id, saved: true };
    return { id, saved: this.change(() => [id, ...this.saved.filter((s) => s !== id)]) };
  }
  remove(id) {
    return this.change(() => this.saved.filter((s) => s !== id));
  }
  /** Reads again first, in case another tab saved something. */
  change(make2) {
    const stored = this.load();
    if (stored.length) this.saved = stored;
    this.saved = make2();
    try {
      this.store.write(JSON.stringify(this.saved));
      return true;
    } catch {
      return false;
    }
  }
  load() {
    try {
      const list = JSON.parse(this.store.read() ?? "[]");
      return Array.isArray(list) ? list.filter((s) => typeof s === "string") : [];
    } catch {
      return [];
    }
  }
};

// src/practice/pacer.ts
var FASTER_FROM = 85;
var SLOWER_BELOW = 60;
var SLOWEST = 0.5;
var STEP = 0.1;
var round = (n) => Math.round(n * 100) / 100;
var stepPacer = {
  next(history2) {
    const last = history2.at(-1);
    if (!last) return { mode: "waits" };
    if (last.round.mode === "waits") return { mode: "keepsTime", speed: SLOWEST };
    const { speed: speed2 } = last.round;
    if (last.score >= FASTER_FROM) return speed2 >= 1 ? "finished" : { mode: "keepsTime", speed: Math.min(1, round(speed2 + STEP)) };
    if (last.score >= SLOWER_BELOW) return last.round;
    return speed2 <= SLOWEST ? { mode: "waits" } : { mode: "keepsTime", speed: Math.max(SLOWEST, round(speed2 - STEP)) };
  }
};

// src/practice/pretend.ts
var PLAYERS = { "Plays well": { off: 0.03, misses: 0, wrong: 0 }, "Plays unevenly": { off: 0.13, misses: 0.08, wrong: 0.05 }, "Struggles": { off: 0.22, misses: 0.45, wrong: 0.2 } };
var Pretend = class {
  chords = true;
  player = "Plays well";
  hear = null;
  due = [];
  plans = [];
  round = "";
  ready = 0;
  now;
  sound;
  constructor(now2, sound) {
    this.now = now2;
    this.sound = sound;
  }
  async open(hear) {
    this.hear = hear;
    return { close: () => {
      this.hear = null;
    } };
  }
  expect(pitches) {
    if (pitches.join() !== this.due.join()) this.ready = this.now() + 0.45;
    this.due = pitches;
  }
  /** Call after each snapshot has been sent out, never while one is. */
  play(s) {
    if (!this.hear || s.screen !== "playing" || s.paused || !s.song) {
      if (s.screen !== "playing") this.round = "";
      return;
    }
    const now2 = this.now(), p = PLAYERS[this.player];
    if (s.round.mode === "waits") {
      if (this.due.length && now2 >= this.ready && s.position >= (s.song.notes[s.marks.findIndex((m) => !m)]?.start ?? 0) - 0.05) {
        this.ready = now2 + 0.45;
        this.pluck(now2, [...this.due]);
      }
      return;
    }
    const beat = 60 / s.song.tempo / s.round.speed, key = `${s.song.title} ${s.roundNumber}`;
    if (key !== this.round) {
      this.round = key;
      const wobble = /* @__PURE__ */ new Map();
      this.plans = s.song.notes.flatMap((n) => {
        if (!wobble.has(n.start)) wobble.set(n.start, Math.random() < p.misses ? null : (Math.random() + Math.random() - 1) * p.off * 1.6);
        const off = wobble.get(n.start);
        return off === null ? [] : [{ at: n.start + off / beat, pitch: n.pitch + (Math.random() < p.wrong ? 1 : 0) }];
      }).sort((a, b) => a.at - b.at);
    }
    while (this.plans.length && this.plans[0].at <= s.position) {
      const { at } = this.plans[0], together = [];
      while (this.plans.length && this.plans[0].at === at) together.push(this.plans.shift().pitch);
      this.pluck(now2 - (s.position - at) * beat, together);
    }
  }
  pluck(at, pitches) {
    pitches.forEach(this.sound);
    this.hear({ at, pitches });
  }
};

// src/practice/scorer.ts
var ON_TIME = 0.08;
var CLOSE2 = 0.15;
var WRONG_NOTE_COST = 0.25;
var simpleScorer = {
  mark(fact, round2) {
    if (fact.kind === "wrong") return null;
    if (fact.kind === "cannotTell") return { note: fact.note, good: null, why: "notJudged" };
    if (fact.kind === "missed") return { note: fact.note, good: 0, why: "missed" };
    const off = Math.abs(fact.lateBy);
    if (round2.mode === "waits" || off <= ON_TIME) return { note: fact.note, good: 1, why: "right" };
    return { note: fact.note, good: off <= CLOSE2 ? 0.7 : 0.4, why: fact.lateBy < 0 ? "early" : "late" };
  },
  score(facts, _song, round2) {
    const marks = facts.map((f) => simpleScorer.mark(f, round2)).filter((m) => m !== null && m.good !== null);
    if (!marks.length) return 0;
    const earned = marks.reduce((sum, m) => sum + m.good, 0), wrong = facts.filter((f) => f.kind === "wrong").length;
    return Math.round(100 * Math.max(0, earned - wrong * WRONG_NOTE_COST) / marks.length);
  }
};

// src/practice/songs.ts
var BUILT_IN = [
  "v=1&title=Jingle%20Bells%20chorus&for=guitar&tempo=110&beats=4&notes=2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=Jingle%20Bells&for=guitar&tempo=110&beats=4&notes=4-0:1,2-0:1,3-2:1,3-0:1/4-0:3,4-0:0.5,4-0:0.5/4-0:1,2-0:1,3-2:1,3-0:1/4-2:4/4-2:1,2-1:1,2-0:1,3-2:1/4-4:4/2-3:1,2-3:1,2-1:1,3-2:1/2-0:4/4-0:1,2-0:1,3-2:1,3-0:1/4-0:4/4-0:1,2-0:1,3-2:1,3-0:1/4-2:3,4-2:1/4-2:1,2-1:1,2-0:1,3-2:1/2-3:1,2-3:1,2-3:1,2-3:1/1-0:1,2-3:1,2-1:1,3-2:1/3-0:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=A%20minor%20pentatonic&for=guitar&tempo=80&beats=4&notes=6-5:1,6-8:1,5-5:1,5-7:1/4-5:1,4-7:1,3-5:1,3-7:1/2-5:1,2-8:1,1-5:1,1-8:1",
  // The same as the link sent for the ukulele, so a copy saved from it is the same song.
  "v=1&title=Jingle%20Bells%20ukulele&for=ukulele&tempo=90&beats=4&notes=2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-0:1,3-2:1,3-2:1,2-0:1/3-2:2,2-3:2/2-0:1,2-0:1,2-0:2/2-0:1,2-0:1,2-0:2/2-0:1,2-3:1,3-0:1.5,3-2:0.5/2-0:4/2-1:1,2-1:1,2-1:1.5,2-1:0.5/2-1:1,2-0:1,2-0:1,2-0:0.5,2-0:0.5/2-3:1,2-3:1,2-1:1,3-2:1/3-0:4",
  "v=1&title=First%20ukulele%20notes&for=ukulele&tempo=70&beats=4&notes=3-0:1,3-2:1,2-0:1,2-1:1/2-3:2,1-0:2"
];
var WITH_CHORDS = [
  "v=1&title=Chords%20and%20bass&for=guitar&tempo=70&beats=4&notes=6-0+5-2+4-2:2,5-0+4-2+3-2:2/6-0:4+1-0:1,1-3:1,2-0:1,1-0:1"
];

// src/practice/views/words.ts
var MARK = { right: "Right", early: "Early", late: "Late", missed: "Missed", notJudged: "Not scored" };
var speed = (r) => r.mode === "waits" ? "Waits for you" : r.speed === 1 ? "Full speed" : `${Math.round(r.speed * 100)}% speed`;
var NOTES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
var name = (pitch) => NOTES[pitch % 12];
function heardText(pitches, due) {
  if (!pitches) return "";
  const heard = pitches.map(Math.round);
  if (!heard.length) return "Not sure which note that was";
  const same = heard.length === 1 && due.find((d) => d % 12 === heard[0] % 12);
  return `Heard ${heard.map(name).join(" and ")}${same ? heard[0] < same ? ", but lower" : heard[0] > same ? ", but higher" : "" : ""}`;
}
function nextRound(now2, next) {
  if (next === "finished") return "You played it at full speed!";
  if (next.mode === "waits") return "Next round: the notes wait for you";
  if (now2.mode === "waits") return `Next round: in time, at ${speed(next)}`;
  return next.speed > now2.speed ? `Faster next round: ${speed(next)}` : next.speed < now2.speed ? `Slower next round: ${speed(next)}` : "Next round: same speed";
}
var STARTING = "Getting the microphone ready\u2026";
var pausedText = (starting) => starting ? STARTING : "Paused";
function problemText(p, starting = false) {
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
var count = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;
function songProblemText(p) {
  const bar = "bar" in p ? p.bar === 0 ? "The pickup bar" : `Bar ${p.bar}` : "";
  switch (p.kind) {
    case "noNotes":
      return "The link has no notes.";
    case "version":
      return "The link isn't a version 1 song. It should start with v=1.";
    case "instrument":
      return `"${p.found}" isn't an instrument this game knows.`;
    case "setting":
      return `"${p.found}" doesn't work for ${p.name}.`;
    case "unreadable":
      return `${bar}: "${p.found}" can't be read. A note looks like 6-5:1.`;
    case "noSuchString":
      return `${bar}: ${p.found} uses a string this instrument doesn't have.`;
    case "noSuchFret":
      return `${bar}: ${p.found} uses a fret above 24.`;
    case "stringTwice":
      return `${bar}: ${p.found} uses a string that's already in the same chord.`;
    case "barLength":
      return `${bar} has ${count(p.found, "beat")} instead of ${p.expected}.`;
  }
}

// src/practice/views/menus.ts
function make(tag, css = "", ...children) {
  const e = document.createElement(tag);
  if (css) e.className = css;
  e.append(...children.filter((c) => c !== null && c !== false));
  return e;
}
function button(text, act, css = "") {
  const b = make("button", css, text);
  b.onclick = act;
  return b;
}
function addSong(actions) {
  const link = make("input"), form = make("form", "", make("label", "", "Add a song from a link", link), make("button", "", "Add"));
  link.inputMode = "url";
  link.autocomplete = "off";
  link.required = true;
  form.onsubmit = (e) => {
    e.preventDefault();
    actions.openLink(link.value);
  };
  return form;
}
function menu(s, actions) {
  if (s.screen === "songs") return make(
    "section",
    "menu",
    make("h1", "", "Choose a song"),
    s.notSaved && make("p", "warning", "That change couldn't be saved on this device."),
    make("ul", "", ...s.songs.map((x) => {
      const open = button("", () => actions.openSong(x.id), "song"), remove = button("Remove", () => actions.removeSong(x.id), "quiet-button");
      open.append(make("b", "", x.title), make("span", "", x.instrument));
      remove.setAttribute("aria-label", `Remove ${x.title}`);
      return make("li", "", open, !x.builtIn && remove);
    })),
    addSong(actions)
  );
  if (s.screen === "offer" && s.offer) {
    if ("problems" in s.offer) return make(
      "section",
      "menu",
      make("h1", "", "This song link doesn't work yet"),
      make("p", "", "If an AI wrote the link, paste these notes back to it."),
      make("ul", "problems", ...s.offer.problems.slice(0, 12).map((p) => make("li", "", songProblemText(p)))),
      button("Back to songs", () => actions.declineOffer())
    );
    const { title, instrument, notes, tempo, length, beatsPerBar, pickup } = s.offer.song;
    return make(
      "section",
      "menu",
      make("h1", "", title),
      make("p", "", `${instrument}, ${count(Math.round((length - pickup) / beatsPerBar), "bar")}, ${count(notes.length, "note")}, ${tempo} beats a minute`),
      make("div", "buttons", button("Save and play", () => actions.acceptOffer(), "main"), button("Not now", () => actions.declineOffer()))
    );
  }
  return null;
}

// src/practice/views/tab.css
var tab_default = "/* Colours, type and glow come from shared/themes.ts, so nothing here belongs to one look. */\n.screen{width:100%;margin:auto;text-transform:var(--letters)}\n.screen h1{font-size:24px;line-height:1.15;margin:0;overflow-wrap:anywhere}.screen p{margin:.4em 0}\n.screen button{font:600 17px var(--font);text-transform:inherit;min-height:48px;padding:0 22px;border-radius:var(--pressRound);border:2px solid var(--faint);background:none;color:var(--ink)}\n.screen button.main{background:var(--accent);border-color:var(--accent);color:var(--noteInk);box-shadow:0 0 var(--glow) var(--accent)}\n.screen button:focus-visible,.screen input:focus-visible{outline:3px solid var(--good);outline-offset:2px}.screen button:disabled{opacity:.5}\n.buttons{display:flex;flex-wrap:wrap;gap:10px}\n.menu{max-width:900px;margin:auto;padding-bottom:56px}@media(orientation:landscape){.menu{padding:0 52px 0 0}}.menu h1,.play header{padding-bottom:8px;background:var(--strip) 0 100%/100% 5px no-repeat}\n.menu ul{list-style:none;padding:0;margin:16px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:10px}.menu li{display:flex;gap:8px;align-items:stretch}\n.menu .song{flex:1;text-align:start;display:grid;gap:1px;padding:10px 18px;border-radius:var(--round);background:var(--panel);border-color:var(--panel)}.menu .song b{font-size:19px;overflow-wrap:anywhere}.menu .song span{font-weight:400;color:var(--soft)}\n.menu .quiet-button{font-size:15px;padding:0 14px}.problems li{background:var(--panel);padding:12px 16px;border-radius:8px;overflow-wrap:anywhere}.warning{color:var(--note)}\n.menu form{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:end}.menu form label{flex:1 1 220px;color:var(--soft);font-size:15px}\n.menu input{display:block;width:100%;margin-top:4px;font:16px var(--font);min-height:48px;padding:0 14px;border-radius:var(--round);border:2px solid var(--faint);background:var(--back);color:var(--ink)}\n/* Fills the screen, so the notes are as big as they can be. */\n.play{display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);gap:10px;height:calc(100dvh - 24px)}\n.play header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 20px}.speed{color:var(--note);font-weight:600}\n.play .buttons{padding-right:52px}\n@media(orientation:landscape){.play:has(.board){grid-template:auto minmax(0,1fr)/minmax(0,1fr) auto;gap:8px 16px}.play:has(.board) .board{grid-area:2/1/3/3}.play:has(.board) .buttons{grid-area:1/2}.play:has(.board) header{align-items:center;flex-wrap:nowrap}.play:has(.board) h1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.speed{white-space:nowrap}}\n.board{position:relative;display:grid;align-content:center;overflow:hidden}.board svg{display:block;width:100%;font-family:var(--font)}\n.string{stroke:var(--faint)}.bar{stroke:var(--faint);stroke-width:2;opacity:.55}.line{stroke:var(--play);stroke-width:5;stroke-linecap:round;filter:drop-shadow(0 0 var(--glow) var(--play))}.name{fill:var(--soft)}\n.note rect{fill:var(--note)}.fret{font-weight:700;fill:var(--noteInk)}.mark{font-weight:650;fill:var(--ink);stroke:var(--back);stroke-width:5;stroke-linejoin:round;paint-order:stroke}\n.note.right rect{fill:var(--good);filter:drop-shadow(0 0 var(--glow) var(--good))}.note.right .mark{fill:var(--good)}/* Green says it, and the word would run into the next note. */.note.right[data-narrow] .mark{display:none}.note.early rect,.note.late rect{fill:var(--ink)}\n.note.missed rect,.note.notJudged rect{fill:var(--panel);stroke:var(--soft);stroke-dasharray:4 4}.note.missed .fret,.note.notJudged .fret{fill:var(--soft)}\n.ghost rect{fill:var(--back);stroke:var(--ink);stroke-width:2.5;stroke-dasharray:6 4}.ghost text{font-weight:700;fill:var(--ink)}\n.help{position:absolute;right:0;bottom:0;display:flex;gap:10px;align-items:center}.help button{background:var(--back)}.help button[hidden]{display:none}.heard{margin:0!important;padding:4px 14px;border-radius:var(--round);background:var(--panel);color:var(--ink);font-size:19px;font-weight:600}.heard:empty{display:none}\n.count{position:absolute;inset:0;display:grid;place-items:center;font-size:min(34vh,130px);font-weight:750;pointer-events:none;text-shadow:0 0 calc(var(--glow) * 3) var(--back),0 0 var(--glow) var(--back)}\n.message{position:absolute;inset:0;margin:auto;width:min(88%,440px);height:fit-content;padding:14px 22px;border-radius:calc(var(--round) + 4px);background:var(--ink);color:var(--back);text-align:center;font-size:20px;font-weight:600}.message[hidden]{display:none}.message strong{display:block;font-size:52px;line-height:1}\n";

// src/practice/views/tab-view.ts
var WAITING = 0.5;
var NAMES = { 6: "EADGBE", 4: "GCEA" };
var svg = (tag, set = {}, text = "") => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in set) e.setAttribute(k, String(set[k]));
  e.textContent = text;
  return e;
};
var TabView = class {
  place;
  actions;
  menuFor = "";
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  song = null;
  last = null;
  parts;
  width = 0;
  height = 0;
  /** Between strings. Everything else is sized from it, so the notes fill whatever screen there is. */
  gap = 38;
  said = "";
  /** The speed the spacing is for. */
  speed = 1;
  beat = 60;
  constructor(place, actions) {
    this.place = place;
    this.actions = actions;
    const style = make("style", "", tab_default);
    place.append(style, make("div", "screen"));
    new ResizeObserver(() => {
      if (this.song && this.last) {
        this.layOut();
        this.move(this.last);
      }
    }).observe(place.lastElementChild);
  }
  get screen() {
    return this.place.querySelector(".screen");
  }
  show(s) {
    this.last = s;
    const key = s.screen === "songs" || s.screen === "offer" ? JSON.stringify([s.screen, s.songs, s.offer, s.notSaved]) : "";
    if (key) {
      if (key !== this.menuFor) this.screen.replaceChildren(menu(s, this.actions));
      this.menuFor = key;
      this.song = null;
      return;
    }
    this.menuFor = "";
    if (!s.song) return;
    const pace = s.round.mode === "waits" ? WAITING : Math.min(1, s.round.speed), moved = pace !== this.speed;
    this.speed = pace;
    if (s.song !== this.song) {
      this.song = s.song;
      this.build(s.song);
    } else if (moved) {
      this.width = 0;
      this.layOut();
    }
    s.marks.forEach((m, i) => {
      const b = this.parts.blocks[i], look2 = `note ${m ? m.why : ""}`, label = b.lastElementChild;
      if (b.getAttribute("class") !== look2) {
        b.setAttribute("class", look2);
        label.textContent = m ? MARK[m.why] : "";
      }
    });
    this.move(s);
    this.words(s);
  }
  build(song) {
    const board = make("div", "board"), lanes = svg("svg", { role: "img", "aria-label": "Notes moving along the strings" });
    const moving = svg("g"), ghost = svg("g", { class: "ghost" });
    const blocks = song.notes.map((n) => {
      const g = svg("g", { class: "note" });
      g.append(svg("rect", { rx: 7 }), svg("text", { class: "fret", "text-anchor": "middle" }, String(n.fret)), svg("text", { class: "mark" }));
      return g;
    });
    moving.append(...blocks);
    const title = make("h1", "", song.title), tempo = make("p", "speed"), heard = make("p", "heard"), skip = button("Skip this note", () => this.actions.skip()), count2 = make("div", "count"), message = make("div", "message"), controls = make("div", "buttons");
    message.setAttribute("role", "status");
    heard.setAttribute("role", "status");
    board.append(lanes, make("div", "help", heard, skip), count2, message);
    this.parts = { lanes, moving, ghost, blocks, title, speed: tempo, heard, skip, board, count: count2, message, controls };
    this.screen.replaceChildren(make("section", "play", make("header", "", title, tempo), board, controls));
    this.said = "";
    this.width = this.height = 0;
    this.layOut();
  }
  y(string) {
    return this.gap * (string - 0.1);
  }
  /** How long a beat is, and how many times that is the length at full speed. */
  spacing() {
    const lengths = this.song.notes.map((n) => n.length).sort((a, b) => a - b), shortest = lengths[0], typical = lengths[lengths.length >> 1], longest = lengths.at(-1);
    const usual = Math.max(60, this.width / (this.width < 520 ? 5.5 : 8.5)), full = Math.max(usual, Math.min(usual * 6, (this.gap * 1.05 + 8) / shortest));
    const enough = Math.max(this.gap * 3 / typical, (this.width - this.line - this.gap) / longest);
    const beat = Math.max(full, Math.min(full / this.speed, enough));
    return { beat, spread: beat / full };
  }
  get line() {
    return Math.max(76, this.width * 0.16);
  }
  /** Everything that depends on the size of the screen. */
  layOut() {
    const song = this.song, { lanes, moving, ghost, blocks, board } = this.parts, width = board.clientWidth, room = board.clientHeight;
    if (width === this.width && room === this.height) return;
    this.width = width;
    this.height = room;
    const gap = this.gap = Math.max(26, Math.min(66, room / (song.strings + 0.5))), { beat, spread } = this.spacing(), big = gap * 0.52, small = Math.max(12, Math.min(18, gap * 0.36));
    this.beat = beat;
    const low = this.y(song.strings), height = low + gap * 0.55, top = this.y(1), names = NAMES[song.strings] ?? "";
    lanes.setAttribute("viewBox", `0 0 ${width} ${height}`);
    lanes.setAttribute("height", String(height));
    const still = Array.from({ length: song.strings }, (_, i) => [
      svg("path", { class: "string", d: `M24 ${this.y(i + 1)}H${width}`, "stroke-width": 1.1 + i * 0.4 }),
      svg("text", { class: "name", x: 2, y: this.y(i + 1) + 6, "font-size": 16 }, names[song.strings - 1 - i] ?? "")
    ]).flat();
    const clip = svg("clipPath", { id: "lanes" });
    clip.append(svg("rect", { x: 24, y: 0, width, height }));
    const window = svg("g", { "clip-path": "url(#lanes)" });
    window.append(moving);
    moving.querySelectorAll(".bar").forEach((b) => b.remove());
    for (let b = song.pickup; b <= song.length; b += song.beatsPerBar) moving.prepend(svg("path", { class: "bar", d: `M${b * beat - 4 * spread - 5} ${top}V${low}` }));
    blocks.forEach((g, i) => {
      const n = song.notes[i], x = n.start * beat, [rect, fret, mark] = g.children;
      const y = this.y(n.string), wide = Math.max(20, n.length * beat - 8 * spread);
      const set = (e, to) => {
        for (const k in to) e.setAttribute(k, String(to[k]));
      };
      g.toggleAttribute("data-narrow", wide < 60);
      set(rect, { x, y: y - gap * 0.4, width: wide, height: gap * 0.8 });
      set(fret, { x: x + Math.min(wide / 2, gap * 0.42), y: y + big * 0.35, "font-size": big });
      set(mark, { x: x + 2, y: y - gap * 0.46, "font-size": small });
    });
    lanes.replaceChildren(clip, ...still, window, svg("path", { class: "line", d: `M${this.line} ${top - gap * 0.5}V${low + gap * 0.45}` }), ghost);
  }
  move(s) {
    const { moving, ghost, count: count2, heard, skip } = this.parts, song = this.song;
    moving.setAttribute("transform", `translate(${this.line - s.position * this.beat} 0)`);
    const next = s.marks.findIndex((m) => !m), due = next < 0 || s.screen !== "playing" ? [] : song.notes.filter((n, i) => n.start === song.notes[next].start && !s.marks[i]);
    const key = due.map((n) => `${n.string}-${n.fret}`).join() + this.width + this.gap;
    if (ghost.dataset["key"] !== key) {
      ghost.dataset["key"] = key;
      ghost.replaceChildren(...due.flatMap((n) => [svg("rect", { x: this.line, y: this.y(n.string) - this.gap * 0.42, width: this.gap * 0.84, height: this.gap * 0.84, rx: 8 }), svg("text", { x: this.line + this.gap * 0.42, y: this.y(n.string) + this.gap * 0.18, "font-size": this.gap * 0.52, "text-anchor": "middle" }, String(n.fret))]));
    }
    const said = s.screen === "playing" && !s.paused && !s.problem ? heardText(s.heard, due.map((n) => n.pitch)) : "";
    if (heard.textContent !== said) heard.textContent = said;
    skip.hidden = !s.canSkip || s.paused || !!s.problem;
    const left = s.round.mode === "keepsTime" && s.position < s.startsAt && s.screen === "playing" && !s.problem ? String(Math.ceil(s.startsAt - s.position)) : "";
    const into = this.parts.message.querySelector(".count-in") ?? count2, shown = into === count2 ? left : left || "\xA0";
    if (into.textContent !== shown) into.textContent = shown;
    if (into !== count2 && count2.textContent) count2.textContent = "";
  }
  words(s) {
    const { title, speed: tempo, message, controls } = this.parts;
    const state = JSON.stringify([s.screen, s.round, s.roundNumber, s.result, s.rest, s.paused, s.problem, s.listening, s.notSaved]);
    if (state === this.said) return;
    this.said = state;
    title.textContent = s.song.title;
    tempo.textContent = `Round ${Math.max(1, s.roundNumber)} \xB7 ${speed(s.round)}`;
    const lines = s.problem ? [problemText(s.problem, s.listening === "starting")] : s.paused ? [pausedText(s.listening === "starting")] : s.result ? [`${s.result.score}%`, nextRound(s.result.of, s.result.next)] : [];
    message.className = `message ${s.result && !s.problem && !s.paused ? "result" : ""}`;
    message.hidden = !lines.length;
    message.replaceChildren(...lines.map((l, i) => make(i || lines.length === 1 ? "p" : "strong", "", l)));
    if (s.result && s.screen === "playing" && s.round.mode === "keepsTime" && !s.problem && !s.paused) message.append(make("strong", "count-in"));
    const start = button("Start", () => this.actions.start(), "main");
    start.disabled = s.listening === "starting";
    controls.replaceChildren(...[
      s.screen === "finished" ? button("Play again", () => this.actions.playAgain(), "main") : s.problem === "cannotHearChords" ? null : s.problem ? start : s.paused ? button("Carry on", () => this.actions.resume(), "main") : s.screen === "roundOver" && s.rest === "tap" ? button("Next round", () => this.actions.nextRound(), "main") : button("Pause", () => this.actions.pause()),
      button("Songs", () => this.actions.leave())
    ].filter((b) => b !== null));
  }
};

// src/practice/views/words-view.ts
var WordsView = class {
  screen = make("div", "screen");
  actions;
  key = "";
  constructor(place, actions) {
    this.actions = actions;
    place.append(make("style", "", tab_default), this.screen);
  }
  show(s) {
    const lines = this.lines(s), key = JSON.stringify([s.screen, s.songs, s.offer, s.notSaved, lines, s.canSkip, s.rest, s.paused, s.problem, s.listening]);
    if (key === this.key) return;
    this.key = key;
    const choose = menu(s, this.actions);
    if (choose) return this.screen.replaceChildren(choose);
    const start = button("Start", () => this.actions.start(), "main");
    start.disabled = s.listening === "starting";
    this.screen.replaceChildren(make("section", "play", make("h1", "", s.song.title), ...lines.map((l) => make("p", "", l)), make(
      "div",
      "buttons",
      s.screen === "finished" ? button("Play again", () => this.actions.playAgain(), "main") : s.problem === "cannotHearChords" ? null : s.problem ? start : s.paused ? button("Carry on", () => this.actions.resume(), "main") : s.screen === "roundOver" && s.rest === "tap" ? button("Next round", () => this.actions.nextRound(), "main") : button("Pause", () => this.actions.pause()),
      s.canSkip && !s.paused && !s.problem && button("Skip this note", () => this.actions.skip()),
      button("Songs", () => this.actions.leave())
    )));
  }
  lines(s) {
    if (!s.song) return [];
    const next = s.marks.findIndex((m) => !m), start = s.song.notes[next]?.start, due = s.song.notes.filter((n, i) => n.start === start && !s.marks[i]);
    const last = s.marks.filter((m) => m).at(-1);
    return [
      `Round ${Math.max(1, s.roundNumber)}, ${speed(s.round)}`,
      s.problem ? problemText(s.problem, s.listening === "starting") : s.paused ? pausedText(s.listening === "starting") : s.result ? `${s.result.score}%. ${nextRound(s.result.of, s.result.next)}` : due.length ? `Play ${due.map((n) => `string ${n.string}, ${n.fret ? `fret ${n.fret}` : "open"}`).join(" with ")}` : "",
      s.result || s.paused ? "" : heardText(s.heard, due.map((n) => n.pitch)),
      last && !s.result ? `Last note: ${MARK[last.why]}` : ""
    ].filter(Boolean);
  }
};

// src/practice/views/index.ts
var VIEWS = {
  "Scrolling tab": (place, actions) => new TabView(place, actions),
  "Words only": (place, actions) => new WordsView(place, actions)
};

// src/practice/main.ts
var $ = (id) => document.getElementById(id);
var debug = new URLSearchParams(location.search).has("debug");
var now = () => performance.now() / 1e3;
var instruments = [guitar_default, ukulele_default];
var awake = new StayAwake(navigator.wakeLock);
var audio = null;
function pluck(pitch) {
  if (!$("sound").checked) return;
  audio ??= new AudioContext();
  void audio.resume();
  const out = audio.createGain(), t = audio.currentTime, hz = 440 * 2 ** ((pitch - 69) / 12);
  out.gain.setValueAtTime(0.16, t);
  out.gain.exponentialRampToValueAtTime(1e-3, t + 1.3);
  out.connect(audio.destination);
  for (const [k, level] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.15]]) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz * k;
    g.gain.value = level;
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.3);
  }
}
var player = new Pretend(now, pluck);
var YOU = "You, with the microphone";
var loading = null;
var you = new MicrophoneEars(() => loading ??= fetch("listener_wasm.wasm").then(async (a) => {
  if (!a.ok) throw new Error(`The listener didn't load: ${a.status}`);
  return Listener.load(await a.arrayBuffer());
}).catch((e) => {
  loading = null;
  throw Object.assign(new Error(String(e)), { name: "ListenerError" });
}), now);
var playing = you;
var ears = {
  get chords() {
    return playing.chords;
  },
  open: (hear, interrupted) => playing.open(hear, interrupted),
  expect: (pitches) => playing.expect(pitches)
};
var delay = new Delay({ read: () => localStorage.getItem("delay"), write: (t) => localStorage.setItem("delay", t) });
var scorer = {
  mark: (fact, round2) => simpleScorer.mark(fact, round2),
  score(facts, song, round2) {
    const late = facts.flatMap((f) => f.kind === "played" ? [Math.abs(f.lateBy * 1e3)] : []).sort((a, b) => a - b);
    if (round2.mode === "keepsTime") $("timing").textContent = `Last round: ${late.length} of ${song.notes.length} notes heard${late.length ? `, half of them within ${Math.round(late[late.length >> 1])} ms` : ""}. Allowing for a delay of ${Math.round(delay.seconds * 1e3)} ms.`;
    return simpleScorer.score(facts, song, round2);
  }
};
var latest;
var stage = null;
var controller = new Controller({
  ears,
  instruments,
  scorer,
  pacer: stepPacer,
  now,
  // Pretend players have no delay to learn.
  delay: { get seconds() {
    return playing === you ? delay.seconds : 0;
  }, learn: (late) => playing === you ? delay.learn(late) : 0 },
  library: new Library({ read: () => localStorage.getItem("songs"), write: (t) => localStorage.setItem("songs", t) }, instruments, debug ? [...BUILT_IN, ...WITH_CHORDS] : BUILT_IN),
  stayAwake: (heard) => awake.update(heard, performance.now())
}, (s) => {
  latest = s;
  stage?.show(s);
});
stage = new Stage($("app"), controller);
var SPEEDS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5];
var menu2 = $("speed");
menu2.append(new Option("Automatic", ""), new Option("Waits for you", "waits"), ...SPEEDS.map((s) => new Option(`${Math.round(s * 100)}%`, String(s))));
menu2.onchange = () => controller.setSpeed(!menu2.value ? null : menu2.value === "waits" ? { mode: "waits" } : { mode: "keepsTime", speed: Number(menu2.value) });
var RESTS = [["Keep going", "0"], ["Short break", "4"], ["Long break", "10"], ["Wait for me", "tap"]];
var rest = $("rest");
rest.append(...RESTS.map(([words, value]) => new Option(words, value)));
rest.value = (() => {
  try {
    return localStorage.getItem("rest") ?? "4";
  } catch {
    return "4";
  }
})();
if (!rest.value) rest.value = "4";
var useRest = () => controller.setRest(rest.value === "tap" ? "tap" : Number(rest.value));
rest.onchange = () => {
  useRest();
  try {
    localStorage.setItem("rest", rest.value);
  } catch {
  }
};
useRest();
var pausedHere = false;
$("gear").addEventListener("click", () => {
  pausedHere = !!latest.song && !latest.paused && !latest.problem;
  if (pausedHere) controller.pause();
});
$("settings").addEventListener("close", () => {
  if (pausedHere) controller.resume();
  pausedHere = false;
});
$("testing").hidden = !debug;
var fill = (id, names, choose) => {
  const menu3 = $(id);
  menu3.replaceChildren(...names.map((n) => new Option(n)));
  menu3.onchange = () => choose(menu3.value);
};
fill("view", Object.keys(VIEWS), (name2) => stage.use(VIEWS[name2]));
fill("player", [YOU, ...Object.keys(PLAYERS)], (name2) => {
  const before = playing;
  if (name2 === YOU) playing = you;
  else {
    playing = player;
    player.player = name2;
  }
  if (playing !== before) {
    controller.leave();
    controller.pageHidden();
    controller.pageShown();
  }
});
function readAddress() {
  if (!/[#&](v|notes)=/.test(location.hash)) return;
  controller.openLink(location.hash);
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch {
  }
}
var kept = (() => {
  try {
    return localStorage.getItem("look") ?? "";
  } catch {
    return "";
  }
})();
var look = Object.hasOwn(THEMES, kept) ? kept : "headstock";
var use = (name2) => {
  wear(name2);
  document.querySelector("meta[name=theme-color]").setAttribute("content", THEMES[name2].back);
};
use(look);
addSettings($("gear"), $("settings"), Object.keys(THEMES), look, (name2) => {
  use(name2);
  try {
    localStorage.setItem("look", name2);
  } catch {
  }
});
stage.show(latest);
stage.use(Object.values(VIEWS)[0]);
readAddress();
addEventListener("hashchange", readAddress);
document.addEventListener("visibilitychange", () => document.hidden ? controller.pageHidden() : controller.pageShown());
(function frame() {
  controller.tick();
  player.play(latest);
  requestAnimationFrame(frame);
})();
