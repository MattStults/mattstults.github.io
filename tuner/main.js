// src/core.ts
var Core = class _Core {
  wasm;
  constructor(wasm) {
    this.wasm = wasm;
  }
  static async load(bytes) {
    const module = await WebAssembly.compile(bytes);
    const instance = await WebAssembly.instantiate(module, {});
    return new _Core(instance.exports);
  }
  start(instrument2, rate) {
    const json = new TextEncoder().encode(JSON.stringify(instrument2));
    const at = this.wasm.input_ptr();
    new Uint8Array(this.wasm.memory.buffer, at, json.length).set(json);
    if (!this.wasm.start(json.length, rate)) throw new Error("The instrument file could not be read");
  }
  request(string) {
    this.wasm.request(string);
  }
  startOver() {
    this.wasm.start_over();
  }
  push(sound) {
    const at = this.wasm.input_ptr();
    new Float32Array(this.wasm.memory.buffer, at, sound.length).set(sound);
    const length = this.wasm.push(sound.length);
    if (!length) return null;
    const from = this.wasm.output_ptr();
    const bytes = new Uint8Array(this.wasm.memory.buffer, from, length);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
};

// src/diagnostics.ts
var KEEP_SECONDS = 30;
var Diagnostics = class {
  states = [];
  blocks = [];
  samples = 0;
  rate = 48e3;
  about = {};
  sound(block) {
    this.blocks.push(block);
    this.samples += block.length;
    while (this.samples > KEEP_SECONDS * this.rate) this.samples -= this.blocks.shift().length;
  }
  state(requested, state) {
    this.states.push({ at: performance.now(), requested, state });
    if (this.states.length > 5e3) this.states.shift();
  }
  /** A WAV file of the kept sound, as 32-bit floats so nothing is lost. */
  wav() {
    const size = this.samples * 4, header = new DataView(new ArrayBuffer(44));
    const text = (at, s) => [...s].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF");
    header.setUint32(4, 36 + size, true);
    text(8, "WAVEfmt ");
    header.setUint32(16, 16, true);
    header.setUint16(20, 3, true);
    header.setUint16(22, 1, true);
    header.setUint32(24, this.rate, true);
    header.setUint32(28, this.rate * 4, true);
    header.setUint16(32, 4, true);
    header.setUint16(34, 32, true);
    text(36, "data");
    header.setUint32(40, size, true);
    return new Blob([header, ...this.blocks], { type: "audio/wav" });
  }
};

// src/headstock-picture.ts
function needle(cents) {
  return Math.sign(cents) * Math.sqrt(Math.min(Math.abs(cents), 100) / 100);
}
function picture(state) {
  const nothing = { look: "listening", needle: null, cents: null, turn: null, suspected: null };
  switch (state.kind) {
    case "notSure":
      return nothing;
    // No needle or cents: any of them would hint at a direction.
    case "notMoving":
      return { ...nothing, look: "checkPeg" };
    case "inTune":
      return { ...nothing, look: "inTune", needle: needle(state.cents), cents: state.cents };
    case "offPitch": {
      const flat = state.direction === "tighten";
      return {
        look: flat ? "flat" : "sharp",
        needle: needle(state.cents),
        cents: state.cents,
        turn: state.direction,
        suspected: state.soundsLike
      };
    }
  }
}
var NAMES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
function noteName(hz) {
  const n = Math.round(69 + 12 * Math.log2(hz / 440));
  return [NAMES[n % 12], Math.floor(n / 12) - 1];
}
var heardHz = (target, cents) => target * 2 ** (cents / 1200);
var stringNumber = (instrument2, i) => instrument2.strings.length - i;
var NUT_Y = 300;
var END_Y = 560;
function layout(instrument2, head) {
  const n = instrument2.strings.length;
  return instrument2.strings.map((_, i) => {
    const nutX = 138 + 84 * i / (n - 1), endX = 133 + 94 * i / (n - 1);
    if (head.shape === "inline") {
      const postX2 = 143 + 69 * i / (n - 1), postY2 = 238 - 192 * i / (n - 1);
      return { postX: postX2, postY: postY2, postRadius: 8, pegX: postX2 - 49, pegY: postY2 - 17.6, pegAngle: 19.8, nutX, endX, side: "left" };
    }
    const left = head.left.includes(i), side = left ? head.left : head.right, up = side.indexOf(i);
    const postX = 126 + 4 * up, postY = side.length === 2 ? 205 - 95 * up : 222 - 70 * up;
    const mirror = (x) => left ? x : 360 - x;
    return { postX: mirror(postX), postY, postRadius: 11, pegX: mirror(74), pegY: postY, pegAngle: left ? 0 : 180, nutX, endX, side: left ? "left" : "right" };
  });
}

// src/memory.ts
var GAP_MS = 250;
var Memory = class {
  last = null;
  at = 0;
  checkPeg = false;
  clear() {
    this.last = null;
    this.checkPeg = false;
  }
  update(state, now) {
    if (state.kind === "notMoving") {
      this.last = null;
      this.checkPeg = true;
    } else if (state.kind !== "notSure") {
      this.last = picture(state);
      this.at = now;
      this.checkPeg = false;
    }
    return {
      last: this.last,
      live: this.last !== null && now - this.at < GAP_MS,
      checkPeg: this.checkPeg,
      secondsAgo: this.last ? Math.floor((now - this.at) / 1e3) : 0
    };
  }
};

// src/problem-text.ts
function problemText(problem, pluck) {
  switch (problem) {
    case "notStarted":
      return `Tap Start tuning. ${pluck}.`;
    case "microphoneBlocked":
      return "The microphone is blocked. Allow it for this site, then try again. On Android, also check that your browser has the microphone permission in Settings.";
    case "microphoneStopped":
      return "The microphone stopped. Another app may be using it. Tap Start tuning to try again.";
    case "noMicrophone":
      return "This browser can't use the microphone. Try opening this page in Chrome.";
    case "microphoneFailed":
      return "The microphone didn't start. Close other apps that use it, then try again.";
  }
}

// src/headstock-view.ts
var OUTLINES = {
  open: "M130 300C130 274 106 268 105 248L97 62Q97 48 112 46Q150 42 180 34Q210 42 248 46Q263 48 263 62L255 248C254 268 230 274 230 300",
  crown: "M130 300C130 268 106 262 105 240L98 62Q98 54 108 54C140 54 160 46 172 37Q180 32 188 37C200 46 220 54 252 54Q262 54 262 62L255 240C254 262 230 268 230 300",
  inline: "M130 300C130 278 104 278 112 256L187 47C198 8 258 6 264 50C267 80 238 84 236 108C234 146 258 190 257 226C256 250 230 256 230 300"
};
var FRETS = [352, 402, 449, 494, 536];
var GAUGE = { pivot: 74, y: 452, radius: 80, spread: 60 };
var MESSAGE_MS = 2500;
var HeadstockView = class {
  svg;
  caption;
  advice;
  memory = new Memory();
  instrument;
  requested = -1;
  phase = "tuning";
  places = [];
  trouble = null;
  message = { text: "", until: 0 };
  constructor(svg, caption2, advice, onChoose) {
    this.svg = svg;
    this.caption = caption2;
    this.advice = advice;
    svg.setAttribute("viewBox", `0 0 360 ${END_Y}`);
    const pick = (e) => {
      const s = e.target.closest("[data-string]")?.dataset["string"];
      if (s !== void 0) onChoose(Number(s));
    };
    svg.addEventListener("click", pick);
    svg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick(e);
      }
    });
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  begin(instrument2, head) {
    this.instrument = instrument2;
    this.requested = -1;
    this.phase = "tuning";
    this.message.until = 0;
    const places = this.places = layout(instrument2, head);
    this.svg.innerHTML = `
      <path class="outline" d="${OUTLINES[head.shape]}"/>
      <path class="outline" d="M130 ${NUT_Y}L124 ${END_Y}M230 ${NUT_Y}L236 ${END_Y}"/>
      <path class="fret" d="${FRETS.map((y) => {
      const w = 50 + 6 * (y - NUT_Y) / (END_Y - NUT_Y);
      return `M${180 - w} ${y}H${180 + w}`;
    }).join("")}"/>
      <circle class="dot" cx="180" cy="515" r="5"/>
      <rect class="nut" x="128" y="${NUT_Y - 6}" width="104" height="12" rx="3"/>
      <g class="strings">${places.map((p, i) => `<path data-string="${i}" class="string" d="M${p.postX} ${p.postY}L${p.nutX} ${NUT_Y}L${p.endX} ${END_Y}"/>`).join("")}</g>
      ${places.map((p, i) => this.peg(p, i)).join("")}${this.gauge("left")}${this.gauge("right")}`;
  }
  show(state, progress2) {
    const now = performance.now();
    if (progress2.requested !== this.requested) this.change(progress2, now);
    this.mark("done", (i) => progress2.done[i] ?? false);
    this.phase = progress2.phase;
    const shown = this.memory.update(state, now), p = shown.last;
    const look = shown.checkPeg ? "checkPeg" : shown.live ? p.look : "listening";
    this.svg.setAttribute("class", `${look} ${shown.live ? "live" : ""}`);
    this.mark("suspected", (i) => i === p?.suspected);
    this.gauges(shown);
    this.words(shown, progress2, now);
  }
  problem(problem) {
    this.trouble = problem;
    if (problem && this.requested >= 0) this.say(this.caption, problemText(problem, this.pluck()));
  }
  pluck() {
    return `Pluck string ${stringNumber(this.instrument, this.requested)}, ${this.name(this.requested)}`;
  }
  change(progress2, now) {
    const old = this.requested;
    const text = this.phase === "checking" && progress2.phase === "tuning" ? `${this.name(progress2.requested, true)} is a little off. Pluck it again.` : this.phase === "tuning" && progress2.phase === "tuning" && progress2.done[old] ? `${this.name(old, true)} is in tune. Next: ${this.name(progress2.requested)}` : "";
    this.message = { text, until: text ? now + MESSAGE_MS : 0 };
    this.requested = progress2.requested;
    this.memory.clear();
    this.mark("chosen", (i) => i === this.requested);
    this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === this.requested)));
    this.svg.querySelector(".strings").append(this.svg.querySelector(`.string[data-string="${this.requested}"]`));
    const [letter, octave] = noteName(this.instrument.strings[this.requested].hz);
    this.svg.querySelectorAll(".note").forEach((e) => {
      e.innerHTML = `${letter}<tspan class="octave" dy="3">${octave}</tspan>`;
    });
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset["string"]))));
  }
  name(i, start2 = false) {
    const n = this.instrument.strings[i].name;
    return start2 ? n[0].toUpperCase() + n.slice(1) : n;
  }
  words(shown, progress2, now) {
    const p = shown.last, name = this.name(this.requested);
    const again = p?.suspected != null ? `If it is the ${name} string, ${p.turn} it slowly` : p?.turn ? `${p.turn === "tighten" ? "Tighten" : "Loosen"} the peg` : "";
    this.say(this.advice, progress2.phase === "checking" ? "" : again);
    this.advice.classList.toggle("faded", !shown.live);
    this.say(this.caption, this.trouble ? problemText(this.trouble, this.pluck()) : progress2.phase === "checking" ? "Final check: play each string once" : shown.checkPeg ? `The pitch isn't changing. Are you turning the ${name} peg?` : p?.suspected != null ? `Is that the ${name} string? It sounds like ${this.name(p.suspected)}.` : shown.live ? `${heardHz(this.instrument.strings[this.requested].hz, p.cents).toFixed(1)} Hz` : progress2.phase === "finished" ? "All in tune. Ready to play!" : now < this.message.until ? this.message.text : this.pluck());
  }
  say(e, text) {
    if (e.textContent !== text) e.textContent = text;
  }
  gauges({ last: p, live, secondsAgo }) {
    const side = this.places[this.requested].side;
    for (const s of ["left", "right"]) {
      const g = this.svg.querySelector(`.gauge.${s}`), here = s === side;
      g.classList.toggle("here", here);
      g.classList.toggle("read", here && p !== null);
      if (!here || !p) continue;
      const angle = p.needle * GAUGE.spread * (s === "left" ? 1 : -1);
      g.querySelectorAll(".needle").forEach((n) => {
        n.style.transform = `rotate(${angle}deg)`;
      });
      const cents = `${p.cents > 0 ? "+" : "\u2212"}${Math.abs(p.cents).toFixed(0)}\xA2`;
      const liveText = g.querySelector(".now .reading"), oldText = g.querySelector(".old .reading");
      const ago = secondsAgo < 1 ? "just now" : secondsAgo < 60 ? `${secondsAgo}s ago` : "a while ago";
      const words = p.look === "inTune" ? "IN TUNE \u2713" : `${p.look === "flat" ? "FLAT" : "SHARP"} \u2022 ${cents.replace("\xA2", " cents")}`;
      if (live && liveText.textContent !== words) liveText.textContent = words;
      const old = `[${p.look === "inTune" ? "in tune" : cents}] ${ago}`;
      if (oldText.textContent !== old) oldText.textContent = old;
    }
  }
  gauge(side) {
    const d = side === "left" ? -1 : 1, { y, radius: r, spread } = GAUGE, x = 180 + d * GAUGE.pivot, middle = 180 + d * 118;
    const at = (v, radius) => {
      const a = v * spread * Math.PI / 180;
      return `${(x + d * radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
    };
    const arc = (radius) => `M${at(1, radius)}A${radius} ${radius} 0 0 ${d < 0 ? 0 : 1} ${at(-1, radius)}`;
    const ticks = Array.from({ length: 13 }, (_, i) => {
      const v = (i - 6) / 6;
      return `M${at(v, r)}L${at(v, r - (i % 3 ? 7 : 15))}`;
    }).join("");
    const needle2 = `<g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 4}L${x + d * 58} ${y - 1}V${y + 1}L${x} ${y + 4}Z"/><circle cx="${x}" cy="${y}" r="5.5"/></g>`;
    const wave = (n, way) => `M${middle + way * (18 + n * 5)} ${321 - 5 - n * 2}q${way * (4 + n)} ${5 + n * 2} 0 ${10 + n * 4}`;
    return `<g class="gauge ${side}">
      <g class="old"><path d="${arc(r + 3)}${arc(r - 3)}"/><path d="${ticks}"/>${needle2}
        <text class="reading" x="${middle}" y="346" text-anchor="middle"></text>
        <g class="tag"><rect x="${middle - 37}" y="352" width="74" height="15" rx="4"/><text x="${middle}" y="363" text-anchor="middle">LAST HEARD</text></g></g>
      <g class="now"><path class="arc" d="${arc(r)}"/><path d="${ticks}"/>${needle2}
        <path class="waves" d="${[0, 1, 2].map((n) => wave(n, 1) + wave(n, -1)).join("")}"/>
        <text class="note" x="${middle}" y="327" text-anchor="middle"></text>
        <path class="pill" d="M${middle - 50} 336h100a11 11 0 0 1 0 22h-44l-6 7l-6 -7h-44a11 11 0 0 1 0 -22Z"/>
        <text class="reading" x="${middle}" y="352" text-anchor="middle"></text></g></g>`;
  }
  peg(p, i) {
    const x = p.pegX + (p.side === "right" ? 2 : -2);
    return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${stringNumber(this.instrument, i)}, ${this.instrument.strings[i].name}">
      <circle class="tap" cx="${p.pegX}" cy="${p.pegY}" r="21"/><circle class="ring" cx="${p.pegX}" cy="${p.pegY}" r="20"/>
      <g transform="translate(${p.pegX} ${p.pegY}) rotate(${p.pegAngle})"><path class="knob" d="M-9 -12Q-13 0 -9 12Q-2 15 5 11L9 5V-5L5 -11Q-2 -15 -9 -12ZM9 -4H14V4H9M14 -3H23M14 3H23"/></g>
      <circle class="post" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius}"/><circle class="post inner" cx="${p.postX}" cy="${p.postY}" r="${p.postRadius * 0.55}"/>
      <path class="tick" d="M${p.postX - 3.4} ${p.postY + 0.2}l2.4 2.6l4.4 -5.2"/>
      <text class="number" x="${x}" y="${p.pegY + 5}" text-anchor="middle">${stringNumber(this.instrument, i)}</text></g>`;
  }
};

// src/listening.ts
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
      const mic = await this.open((now) => {
        stopped = now;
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

// src/microphone.ts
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

// src/practice.ts
var Practice = class {
  at = Infinity;
  hz = 0;
  rate;
  constructor(rate, push) {
    this.rate = rate;
    let done = performance.now();
    setInterval(() => {
      const now = performance.now();
      if (now - done > 500) done = now - 50;
      for (; done < now; done += 128e3 / rate) push(this.block());
    }, 25);
  }
  pluck(hz) {
    this.hz = hz;
    this.at = 0;
  }
  block() {
    return Float32Array.from({ length: 128 }, () => {
      const t = this.at++ / this.rate;
      if (!(t < 4)) return 0;
      return [1, 2, 3, 4].reduce((v, k) => v + 0.1 / k * Math.exp(-(0.5 + k / 3) * t) * Math.sin(2 * Math.PI * k * this.hz * t), 0);
    });
  }
};

// src/stay-awake.ts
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
  update(heard, now) {
    if (heard) this.until = now + KEEP_MS;
    if (now >= this.until) {
      const old = this.lock;
      this.lock = null;
      old?.release().catch(() => {
      });
    } else if (!this.lock && !this.asking && now >= this.askAgainAt) void this.ask(now);
  }
  async ask(now) {
    if (!this.screen) return;
    this.asking = true;
    try {
      const lock = await this.screen.request("screen");
      lock.addEventListener("release", () => {
        if (this.lock === lock) this.lock = null;
      });
      this.lock = lock;
    } catch {
      this.askAgainAt = now + RETRY_MS;
    }
    this.asking = false;
  }
};

// src/text-view.ts
var TextView = class {
  instrument = null;
  requested = 0;
  progress = { requested: 0, done: [], phase: "tuning" };
  trouble = null;
  out;
  constructor(out) {
    this.out = out;
  }
  begin(instrument2) {
    this.instrument = instrument2;
  }
  show(state, progress2) {
    this.progress = progress2;
    this.requested = progress2.requested;
    const wanted = this.name(this.requested);
    if (this.trouble) return this.write(problemText(this.trouble, `Pluck the ${wanted} string`), "");
    switch (state.kind) {
      case "notSure":
        return progress2.phase === "finished" ? this.write("All strings are in tune", "") : progress2.phase === "checking" ? this.write("Final check", "Play each string once") : this.write("Listening\u2026", `Pluck the ${wanted} string`);
      case "inTune":
        return this.write("In tune", "");
      case "notMoving":
        return this.write("Check the peg", `The pitch isn't changing. Are you turning the ${wanted} peg?`);
      case "offPitch": {
        const turn = state.direction === "tighten" ? "Too low: tighten" : "Too high: loosen";
        if (state.soundsLike === null) return this.write(turn, `${Math.abs(state.cents).toFixed(0)} cents off`);
        return this.write(
          `Is that the ${wanted} string?`,
          `It sounds like ${this.name(state.soundsLike)}. If it is the ${wanted} string: ${turn.toLowerCase()}, slowly.`
        );
      }
    }
  }
  problem(problem) {
    this.trouble = problem;
    if (this.instrument) this.show({ kind: "notSure" }, this.progress);
  }
  name(i) {
    return this.instrument?.strings[i]?.name ?? "?";
  }
  write(main, hint) {
    this.out.textContent = hint ? `${main}. ${hint}` : main;
  }
};

// src/main.ts
var $ = (id) => document.getElementById(id);
var options = new URLSearchParams(location.search);
var caption = $("caption");
var drawing = document.querySelector("#picture");
var view = options.has("text") ? new TextView(caption) : new HeadstockView(drawing, caption, $("advice"), (s) => request(s));
var diagnostics = new Diagnostics();
var awake = new StayAwake(navigator.wakeLock);
async function get(file) {
  const answer = await fetch(file);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return answer;
}
function notLoaded(e) {
  caption.textContent = "The tuner didn't load. Check your connection, then reload the page.";
  $("start").hidden = true;
  throw e;
}
var core = await get("tuner_wasm.wasm").then(async (a) => Core.load(await a.arrayBuffer())).catch(notLoaded);
var instrument;
var progress = { requested: 0, done: [], phase: "tuning" };
var listening = false;
var coreRate = 0;
function update(state, now) {
  progress = now;
  view.show(state, progress);
  $("again").hidden = progress.phase === "tuning" && !progress.done.includes(true);
}
function request(string) {
  if (coreRate) core.request(string);
  update({ kind: "notSure" }, { ...progress, requested: string });
}
var FILES = ["guitar.json", "ukulele.json"];
var choices = (await Promise.all(FILES.map(async (f) => await (await get(f)).json())).catch(notLoaded)).flatMap((i) => i.heads.map((h) => ({ instrument: i, head: h })));
var menu = $("instrument");
menu.replaceChildren(...choices.map((c) => new Option(c.head.name)));
function remember(head) {
  try {
    localStorage.setItem("head", head);
  } catch {
  }
}
function remembered() {
  try {
    return localStorage.getItem("head");
  } catch {
    return null;
  }
}
function load(name) {
  const choice = choices.find((c) => c.head.name === name) ?? choices[0];
  if (choice.instrument !== instrument) {
    instrument = choice.instrument;
    progress = { requested: 0, done: [], phase: "tuning" };
    if (coreRate) startCore(coreRate);
  }
  menu.value = choice.head.name;
  view.begin(instrument, choice.head);
  update({ kind: "notSure" }, progress);
}
function hear(sound) {
  if (!listening) return;
  diagnostics.sound(sound);
  const result = core.push(sound);
  if (!result) return;
  const { state } = result;
  const passed = result.progress.done.some((d, i) => d && !progress.done[i]);
  awake.update(state.kind !== "notSure" || passed, performance.now());
  diagnostics.state(result.progress.requested, state);
  update(state, result.progress);
  $("raw").textContent = JSON.stringify(state);
}
function startCore(rate) {
  coreRate = diagnostics.rate = rate;
  core.start(instrument, rate);
  core.request(progress.requested);
}
var start = $("start");
var WHY = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "noMicrophone" };
var microphone = new Listening(
  (interrupted) => openMicrophone(hear, interrupted),
  (status, mic, error) => {
    listening = status === "on";
    start.disabled = status === "starting";
    start.hidden = listening;
    if (status === "starting") return;
    if (error) console.error(error);
    view.problem(status === "on" ? null : status === "interrupted" ? "microphoneStopped" : WHY[error.name] ?? "microphoneFailed");
    if (status !== "on" || !mic) return;
    diagnostics.about = { rate: mic.rate, settings: mic.settings, label: mic.label, browser: navigator.userAgent };
    $("about").textContent = JSON.stringify(diagnostics.about, null, 1);
    if (mic.rate !== coreRate) startCore(mic.rate);
    awake.update(true, performance.now());
    $("practice").hidden = true;
  }
);
start.onclick = () => void microphone.start();
document.addEventListener("visibilitychange", () => document.hidden ? microphone.hide() : void microphone.see());
$("again").onclick = () => {
  core.startOver();
  update({ kind: "notSure" }, { requested: 0, done: [], phase: "tuning" });
};
$("save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(diagnostics.wav());
  link.download = `tuner-${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}.wav`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 6e4);
};
menu.onchange = () => {
  remember(menu.value);
  load(menu.value);
};
view.problem("notStarted");
load(remembered());
start.textContent = "Start tuning";
start.disabled = false;
if (options.has("debug")) {
  const cents = $("cents");
  let practice = null;
  const pluck = () => {
    if (!practice) {
      practice = new Practice(48e3, hear);
      startCore(48e3);
      listening = true;
      view.problem(null);
      $("start").hidden = true;
    }
    practice.pluck(instrument.strings[progress.requested].hz * 2 ** (Number(cents.value) / 1200));
  };
  $("practice").hidden = false;
  $("diagnostics").hidden = false;
  cents.oninput = () => {
    $("cents-value").textContent = `${cents.value} cents`;
  };
  cents.onchange = pluck;
  $("pluck").onclick = pluck;
}
Object.assign(window, { tunerDiagnostics: diagnostics, tunerRequest: request });
