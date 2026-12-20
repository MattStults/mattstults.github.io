// src/shared/diagnostics.ts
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
    const size2 = this.samples * 4, header = new DataView(new ArrayBuffer(44));
    const text = (at, s) => [...s].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF");
    header.setUint32(4, 36 + size2, true);
    text(8, "WAVEfmt ");
    header.setUint32(16, 16, true);
    header.setUint16(20, 3, true);
    header.setUint16(22, 1, true);
    header.setUint32(24, this.rate, true);
    header.setUint32(28, this.rate * 4, true);
    header.setUint16(32, 4, true);
    header.setUint16(34, 32, true);
    text(36, "data");
    header.setUint32(40, size2, true);
    return new Blob([header, ...this.blocks], { type: "audio/wav" });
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

// src/shared/broken-view.ts
function brokenView(place2) {
  let shown2 = false;
  return {
    show() {
      if (shown2) throw new Error("The broken look fails to draw, for testing");
      shown2 = true;
      place2.append("Half drawn by the broken look");
    }
  };
}

// src/shared/report.ts
function report(error) {
  if (typeof reportError === "function") reportError(error);
  else console.error(error);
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

// src/shared/settings.css
var settings_default = `/* Settings as a full view (docs/settings-view-plan.md): the whole screen, colours by the look's roles.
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
function addSettings(gear, sheet2, looks, current, use) {
  if (sheet2.classList.contains("full") && !document.getElementById("settings-style")) {
    const style = document.createElement("style");
    style.id = "settings-style";
    style.textContent = settings_default;
    document.head.append(style);
  }
  const menu = sheet2.querySelector("#look");
  menu.replaceChildren(...looks.map((look2) => new Option(look2[0].toUpperCase() + look2.slice(1), look2)));
  menu.value = current;
  menu.onchange = () => use(menu.value);
  let opener = null;
  gear.onclick = () => {
    const was = document.activeElement;
    opener = was instanceof HTMLElement && was !== document.body ? was : gear;
    sheet2.showModal();
    menu.focus();
  };
  sheet2.addEventListener("close", () => {
    const now = document.activeElement;
    if ((!now || now === document.body || sheet2.contains(now)) && opener?.checkVisibility()) opener.focus();
  });
  if (!sheet2.classList.contains("full")) sheet2.onclick = (e) => {
    if (e.target === sheet2) sheet2.close();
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
  constructor(place2, actions, options2) {
    this.place = place2;
    this.actions = actions;
    this.options = options2;
  }
  use(make) {
    this.draw(make, "asked");
  }
  show(snapshot) {
    this.last = snapshot;
    if (this.view === null) return;
    try {
      this.view.show(snapshot);
    } catch (error) {
      this.failed(error, this.kind);
    }
  }
  /** Takes the view off the page: it is shown nothing more, as what it would draw on is gone. The
   * latest snapshot is kept, for the next view. */
  clear() {
    this.place.replaceChildren();
    this.view = null;
  }
  /** Makes a view in an empty place and shows it the latest snapshot. */
  draw(make, kind2) {
    this.clear();
    try {
      const view = make(this.place, this.actions);
      this.view = view;
      this.kind = kind2;
      if (this.last !== null) view.show(this.last);
    } catch (error) {
      this.failed(error, kind2);
    }
  }
  /** A view failed: it goes, emptying the place it may have half drawn; then the fallback, unless that was what failed. */
  failed(error, kind2) {
    this.clear();
    this.options.report(error);
    if (kind2 === "asked" && this.options.fallback) this.draw(this.options.fallback, "fallback");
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
  constructor(screen2) {
    this.screen = screen2;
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

// src/shared/default-look.ts
var DEFAULT_LOOK = "console";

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
  room: "thin",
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
      top: "clamp(header.y - edge - 2, 3, b)",
      under: "ceil(topRow + 5)",
      hb: {
        upright: "b",
        other: "clamp(floor(lanes.y) - 1 - under, 2, b)"
      },
      playTop: "lanes.y - gap - b",
      split: "header.middle",
      foot: {
        upright: "b",
        other: "clamp(H - edge - low - 4, 3, b)"
      }
    },
    layers: [
      {
        shapes: {
          all: [
            {
              when: [
                "up > 0"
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
                "up > 0"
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
                "up < 1"
              ],
              rect: "c1",
              x: "left",
              y: "edge",
              width: "reach",
              height: "top",
              round: "top / 2"
            },
            {
              when: [
                "up < 1"
              ],
              rect: "c1",
              x: "left + top",
              y: "edge",
              width: "reach - top",
              height: "top"
            },
            {
              when: [
                "up < 1",
                "playTop - (under + hb) >= 16"
              ],
              rect: "c4",
              x: "left",
              y: "under",
              width: "reach",
              height: "hb",
              round: "hb / 2"
            },
            {
              when: [
                "up < 1",
                "playTop - (under + hb) >= 16"
              ],
              rect: "c4",
              x: "left + hb",
              y: "under",
              width: "reach - hb",
              height: "hb"
            },
            {
              when: [
                "up < 1",
                "playTop - (under + hb) < 16"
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
              gapFirst: true,
              roundEnd: true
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
              gapFirst: true,
              roundEnd: true
            },
            {
              when: [
                "playTop - (under + hb) >= 16"
              ],
              elbow: "c1",
              x: "left",
              top: "playTop",
              bottom: "middle",
              arm: "a",
              thick: "b",
              end: "end",
              turn: "up",
              inner: "floor(lanes.y) - playTop - b"
            },
            {
              when: [
                "playTop - (under + hb) >= 16"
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
              thick: "b",
              gap: 4,
              gapFirst: true,
              roundEnd: true
            },
            {
              when: [
                "up > 0",
                "playTop - (under + hb) < 16"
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
              bottom: "low + 4 + foot",
              arm: "a",
              thick: "foot",
              end: "end",
              turn: "down",
              inner: "min(min(foot, a) * .9, low + 4 - ceil(low))"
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
              y: "low + 4",
              thick: "foot",
              gap: 4,
              gapFirst: true,
              roundEnd: true
            },
            {
              when: [
                "H - edge - (low + 8 + foot) >= 20"
              ],
              rect: "c2",
              x: "left",
              y: "low + 8 + foot",
              width: "a",
              height: "H - edge - (low + 8 + foot)"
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
      e4: {
        fill: "button3"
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
          ],
          other: [
            {
              elbow: "e4",
              x: "x",
              top: "max(link.bottom + 15, H - 70)",
              bottom: "H - 4",
              arm: "a",
              thick: "12",
              end: "reach",
              turn: "down",
              outer: "14",
              inner: "7"
            }
          ]
        }
      }
    ]
  },
  footFrame: {
    paints: {
      f: {
        fill: "button3"
      }
    },
    values: {
      x: "16",
      a: "22",
      reach: "x + a + 11"
    },
    layers: [
      {
        shapes: {
          all: [
            {
              elbow: "f",
              x: "x",
              top: "0",
              bottom: "H",
              arm: "a",
              thick: "12",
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
var settings_default2 = {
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
var settings_default3 = {};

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
var settings_default4 = {};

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
              gapFirst: false,
              roundEnd: false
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
              gapFirst: false,
              roundEnd: false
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
var settings_default5 = {};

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
  const { name, menuOrder, theme } = files.theme;
  return { name, menuOrder, theme, shapes: { ...files.addlist, ...files.controls }, game: files.game, home: files.home, settings: files.settings };
}
var LOOK_FILES = {
  headstock: assemble({ theme: theme_default2, game: game_default2, addlist: addlist_default2, home: home_default2, settings: settings_default3, controls: controls_default2 }),
  console: assemble({ theme: theme_default, game: game_default, addlist: addlist_default, home: home_default, settings: settings_default2, controls: controls_default }),
  terminal: assemble({ theme: theme_default4, game: game_default4, addlist: addlist_default4, home: home_default4, settings: settings_default5, controls: controls_default4 }),
  neon: assemble({ theme: theme_default3, game: game_default3, addlist: addlist_default3, home: home_default3, settings: settings_default4, controls: controls_default3 })
};

// src/shared/look-fields/addlist.ts
var FIELDS = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--addlistLetters, var(--letters)).
  letters: { write: (v) => String(v) }
};

// src/shared/look-fields/control.ts
var role = (v) => `var(--${String(v)})`;
var FIELDS2 = {
  kind: { kind: true, write: (v) => String(v) },
  fill: { write: role },
  edge: { write: role },
  ink: { write: role },
  gear: { write: role }
};

// src/shared/look-check/common.ts
var LIMITS = { bytes: 32 * 1024, values: 60, shapes: 100, glows: 2, glowingShapes: 12, barBlocks: 12, grids: 2, glowingDot: 12, gridEvery: 8, ticksEvery: 4, commands: 40, lines: 1e3 };

// src/shared/look-expr.ts
var FUNCTIONS = { min: [1, 8], max: [1, 8], clamp: [3, 3], floor: [1, 1], ceil: [1, 1] };
var FUNCTION_NAMES = Object.keys(FUNCTIONS);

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
};
var HOME_COLOURS = ["change", "tune", "add", "row", "row2", "row3", "row4", "row5", "rowTitle", "rowDetail", "carryOnEdge", "carryOnTitle", "linkEdge", "linkLabel"];

// src/shared/look-fields/home.ts
function homeStrip(strip2) {
  if (strip2.ends === "round") return roundStrip(strip2.blocks);
  let at = 0;
  const blocks = strip2.blocks.map(([share, role3], i, all) => {
    const from = at, colour = role3 === "none" ? "transparent" : `var(--${role3})`;
    at += share;
    return i === 0 ? `${colour} 0 ${at}%` : i === all.length - 1 ? `${colour} ${from}%` : `${colour} ${from}% ${at}%`;
  });
  return `linear-gradient(90deg,${blocks.join(",")})`;
}
function roundStrip(blocks) {
  const r = 2.5, place2 = " 0 100%/100% 5px no-repeat", ends = [], stops = [];
  let at = 0, open = `transparent 0`;
  for (const [share, role3] of blocks) {
    const from = at, to = at + share;
    at = to;
    if (role3 === "none") continue;
    const a = `calc(${from}% + ${r}px)`, b = `calc(${to}% - ${r}px)`, c = `var(--${role3})`;
    ends.push(`radial-gradient(circle ${r}px at ${a} 50%,${c} 98%,transparent)${place2}`, `radial-gradient(circle ${r}px at ${b} 50%,${c} 98%,transparent)${place2}`);
    stops.push(`${open} ${a}`, `${c} ${a} ${b}`);
    open = `transparent ${b}`;
  }
  return [...ends, `linear-gradient(90deg,${[...stops, open].join(",")})`].join(",");
}
var kind = { kind: true, write: (v) => String(v) };
var role2 = { write: (v) => `var(--${String(v)})` };
var FIELDS3 = {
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
var FIELDS4 = {
  // Capitals on this screen, or not (format gap 4): text-transform: var(--settingsLetters, var(--letters)).
  letters: { write: (v) => String(v) },
  // Whether a switch shows its On and Off words (X7): data-settings-on-off.
  onOff: { kind: true, write: (v) => String(v) },
  // The menu rows' shape (S.c.3): data-settings-rows.
  rows: { kind: true, write: (v) => String(v) }
};

// src/shared/themes.ts
var KINDS2 = ["rowCorner", "rowFill", "rowBrackets", "capSide", "capFill", "numberBrackets", "panelFill", "warning", "buttons", "cancel"];
var system = "system-ui,sans-serif";
var typewriter = 'Menlo,"Roboto Mono","Cascadia Mono",Consolas,"DejaVu Sans Mono",ui-monospace,monospace';
var FONT_STACKS = {
  system,
  typewriter,
  condensed: '"Roboto Condensed","sans-serif-condensed","Avenir Next Condensed","Arial Narrow",sans-serif'
};
var see = (c, role3, alpha) => c[role3] + Math.round(alpha * 255).toString(16).padStart(2, "0");
var offset = (v) => typeof v === "number" ? v ? `${v}px` : "0" : v;
function texture(t) {
  if (t.texture === "none") return "none";
  return t.texture.map((layer) => {
    if ("grid" in layer) {
      const { every, offsetX, offsetY, colour, alpha } = layer.grid, line = see(t.colours, colour, alpha), size2 = `${every}px ${every}px`;
      return `linear-gradient(${line} 1px,#0000 1px) ${offset(offsetX)} ${offset(offsetY)}/${size2},linear-gradient(90deg,${line} 1px,#0000 1px) ${offset(offsetX)} 0/${size2}`;
    }
    const [w, h] = layer.glow.size ?? [75, 75];
    return `radial-gradient(${w}% ${h}%,${t.colours[layer.glow.from]},${t.colours[layer.glow.to]})`;
  }).join(",");
}
function film(t) {
  if (t.film === "none") return "none";
  const { every, thick, colour, alpha } = t.film.lines;
  return `repeating-linear-gradient(#0000 0 ${every - thick}px,${see(t.colours, colour, alpha)} ${every - thick}px ${every}px)`;
}
function strip(t) {
  if (t.strip === "none") return "none";
  let at = 0;
  const blocks = t.strip.blocks.map(([share, role3], i, all) => {
    const from = at, colour = role3 === "none" ? "#0000" : `var(--${role3})`;
    at += share;
    return i === 0 ? `${colour} 0 ${at}%` : i === all.length - 1 ? `${colour} ${from}%` : `${colour} ${from}% ${at}%`;
  });
  return `linear-gradient(90deg,${blocks.join(",")})`;
}
var px = (v) => `${v}px`;
var corner = (v) => v === "pill" ? "999px" : px(v);
var size = (v) => v ? px(v) : "0";
var pad = (p) => typeof p === "number" ? size(p) : p.map(size).join(" ");
var innerCut = (outer, edge) => outer - Math.round(edge * (2 - Math.SQRT2));
function rowsOf(t, rows, buttons) {
  const { row, cap, panel } = rows, cut = row.corner === "square" ? 0 : row.corner.cut, edge = row.edge === "none" ? 0 : row.edge.width;
  const outer = (c, first) => {
    if (c === 0) return "0";
    const r = corner(t[c]);
    return first ? `${r} 0 0 ${r}` : `0 ${r} ${r} 0`;
  };
  const rowBrackets = row.brackets === "none" ? { size: 0, thick: 0 } : row.brackets, number = cap.number.brackets === "none" ? { size: 0, thick: 0, pad: 0 } : cap.number.brackets;
  const b = buttons, of = (k) => k in b ? b[k] : 0;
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
var SECTION_FIELDS = { home: FIELDS3, settings: FIELDS4, addlist: FIELDS, control: FIELDS2 };
function sectionValues(look2, tables = SECTION_FIELDS) {
  const out = {};
  for (const [section, table] of Object.entries(tables)) for (const [field, { write }] of Object.entries(table ?? {})) {
    const fields = look2[section];
    if (fields && Object.hasOwn(fields, field)) out[section + field[0].toUpperCase() + field.slice(1)] = write(fields[field]);
  }
  return out;
}
var sectionNames = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.keys(table ?? {}).map((field) => section + field[0].toUpperCase() + field.slice(1)));
var sectionKinds = (tables = SECTION_FIELDS) => Object.entries(tables).flatMap(([section, table]) => Object.entries(table ?? {}).filter(([, f]) => f.kind).map(([field]) => section + field[0].toUpperCase() + field.slice(1)));
function themeOf(look2) {
  const t = look2.theme, c = t.colours, colour = (k) => c[k] === "none" ? "#0000" : c[k];
  const colours = Object.fromEntries(COLOUR_KEYS.map((k) => [k, colour(k)]));
  return {
    ...colours,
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
];
var THEMES = {
  headstock: themeOf(LOOK_FILES.headstock),
  console: themeOf(LOOK_FILES.console),
  terminal: themeOf(LOOK_FILES.terminal),
  neon: themeOf(LOOK_FILES.neon)
};

// src/shared/wear.ts
function wear(name, on = document.documentElement, kinds = sectionKinds(), theme = THEMES[name]) {
  for (const [what, value] of Object.entries(theme)) on.style.setProperty(`--${what}`, value);
  for (const what of sectionNames()) if (!Object.hasOwn(theme, what)) on.style.removeProperty(`--${what}`);
  for (const kind2 of KINDS2) on.dataset[kind2] = THEMES[name][kind2];
  for (const kind2 of kinds) if (theme[kind2] === void 0) delete on.dataset[kind2];
  else on.dataset[kind2] = theme[kind2];
}

// src/shared/listening.ts
var Listening = class {
  mic = null;
  wanted = false;
  attempt = 0;
  open;
  report;
  constructor(open, report2) {
    this.open = open;
    this.report = report2;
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
  /** Lets go of the microphone until the next `start`, so returning to the page doesn't open it. */
  stop() {
    this.wanted = false;
    this.close();
    this.report("off", null);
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

// src/shared/tunings.ts
function tuned(instrument) {
  if (!instrument.tunings?.length) return [{ ...instrument }];
  return instrument.tunings.map((t) => ({ ...instrument, strings: t.strings, tuning: { name: t.name }, heads: instrument.heads.map((h) => ({ ...h })) }));
}
var allTuned = (instruments2) => instruments2.flatMap((i) => tuned(i));

// src/tuner/octave.ts
var LOWER = 250;
var HIGHER = 50;
var centsBetween = (hz4, reference) => 1200 * Math.log2(hz4 / reference);
function strungAs(chosen, requested, cents, others) {
  const target = chosen.strings[requested].hz, heard = target * 2 ** (cents / 1200);
  const other = others.find((o) => {
    const there = o.strings[requested]?.hz;
    if (!o.tuning || there === void 0 || Math.abs(centsBetween(there, target)) < 100) return false;
    return Math.abs(centsBetween(heard, there)) <= (there < target ? LOWER : HIGHER);
  });
  return other?.tuning.name ?? null;
}

// src/tuner/controller.ts
var WHY = { NotAllowedError: "microphoneBlocked", NotSupportedError: "noMicrophone", NotFoundError: "noMicrophone" };
var beginning = () => ({ requested: 0, done: [], phase: "tuning" });
var checkBeginning = () => ({ requested: 0, done: [], phase: "checking" });
var NOTICE_HOLD = 1e3;
var Controller = class {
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
    this.parts = parts;
    this.publish = publish;
    this.choices = allTuned(parts.instruments).flatMap((instrument) => instrument.heads.map((head) => ({ instrument, head })));
    this.lastTuning = parts.tuningName ?? null;
    this.choice = this.find(parts.headName, this.lastTuning);
    if (parts.headName && this.choice.head.name !== parts.headName && this.choice.head.formerly?.includes(parts.headName)) parts.remember(this.choice.head.name, this.tuning());
    this.microphone = new Listening(
      (interrupted) => parts.openMicrophone((s) => this.hear(s), interrupted),
      (status, mic, error) => {
        if (status === "starting") this.listening = "starting";
        else if (status === "on") this.listenAt(mic.rate);
        else if (status === "off") {
          this.listening = "no";
          this.heard = null;
        } else {
          this.listening = "no";
          this.heard = null;
          this.problem = status === "interrupted" ? "microphoneStopped" : WHY[error.name] ?? "microphoneFailed";
        }
        this.send();
      }
    );
    this.send();
  }
  start() {
    void this.microphone.start();
  }
  /** Lets go of the microphone until the next `start`, as when a check ends. */
  release() {
    this.microphone.stop();
  }
  pageHidden() {
    this.microphone.hide();
  }
  pageShown() {
    void this.microphone.see();
  }
  /** Generated sound instead of a microphone: call this, then `hear`. */
  startWithoutMicrophone(rate) {
    this.listenAt(rate);
    this.send();
  }
  startOver() {
    if (this.rate) this.parts.core.startOver();
    this.mode = "tune";
    this.progress = beginning();
    this.heard = this.news = this.strung = null;
    this.send();
  }
  /** Shows the check's start at once, so an earlier check's "finished" isn't reported again. */
  startCheck() {
    if (this.rate) this.parts.core.startCheck();
    this.mode = "check";
    this.progress = checkBeginning();
    this.heard = this.news = this.strung = null;
    this.send();
  }
  chooseString(string) {
    if (this.rate) this.parts.core.request(string);
    this.moveTo({ ...this.progress, requested: string });
    this.send();
  }
  chooseHead(name, tuning) {
    this.change(this.find(name, tuning === void 0 ? this.tuning() ?? this.lastTuning : tuning));
    this.send();
  }
  chooseTuning(name) {
    this.change(this.find(this.choice.head.name, name));
    this.send();
  }
  /** To another head, tuning or both. Changing only the head keeps what has been tuned. Another
   * tuning is another instrument, so the core starts again. */
  change(choice) {
    const old = this.choice.instrument;
    this.choice = choice;
    this.lastTuning = this.tuning() ?? this.lastTuning;
    this.parts.remember(choice.head.name, this.tuning());
    if (choice.instrument !== old) {
      this.progress = this.mode === "check" ? checkBeginning() : beginning();
      this.heard = this.news = this.strung = null;
      if (this.rate) this.startCore(this.rate);
    }
  }
  hear(sound) {
    if (this.listening !== "yes") return;
    this.parts.recorder?.sound(sound);
    const result = this.parts.core.push(sound);
    if (!result) return;
    const { state, progress } = result, old = this.progress, at = this.parts.now();
    const passed = progress.done.some((d, i) => d && !old.done[i]);
    this.parts.stayAwake(state.kind !== "notSure" || passed);
    this.parts.recorder?.state(progress.requested, state);
    if (progress.requested !== old.requested) {
      this.moveTo(progress);
      if (progress.phase === "tuning") {
        if (old.phase === "checking") this.news = { kind: "slipped", string: progress.requested, at };
        else if (old.phase === "tuning" && progress.done[old.requested]) this.news = { kind: "inTune", string: old.requested, at };
      }
    }
    this.progress = progress;
    if (state.kind !== "notSure") {
      const { instrument } = this.choice, tuning = strungAs(instrument, progress.requested, state.cents, this.tunings().filter((i) => i !== instrument));
      if (tuning) {
        this.strung = { tuning, set: this.tuning() };
        this.strungAt = at;
      } else if (this.strung && at - this.strungAt >= NOTICE_HOLD) this.strung = null;
      this.heard = this.strung ? null : { reading: state, at };
    }
    this.send();
  }
  /** The chosen instrument in each of its tunings. */
  tunings() {
    return [...new Set(this.choices.map((c) => c.instrument))].filter((i) => i.name === this.choice.instrument.name);
  }
  moveTo(progress) {
    if (progress.requested !== this.progress.requested) this.heard = this.news = this.strung = null;
    this.progress = progress;
  }
  listenAt(rate) {
    this.listening = "yes";
    this.problem = null;
    if (rate !== this.rate) this.startCore(rate);
    this.parts.stayAwake(true);
  }
  startCore(rate) {
    this.rate = rate;
    if (this.mode === "check") {
      this.progress = checkBeginning();
      this.heard = this.news = null;
    }
    this.parts.core.start(this.choice.instrument, rate);
    this.parts.core.request(this.progress.requested);
    if (this.mode === "check") this.parts.core.startCheck();
  }
  /** By head, or a name it had before, and tuning; a missing or unknown tuning is the instrument's first. */
  find(name, tuning) {
    const inTuning = (cs) => cs.find((c) => c.instrument.tuning?.name === tuning) ?? cs[0];
    return inTuning(this.choices.filter((c) => c.head.name === name)) ?? inTuning(this.choices.filter((c) => name !== null && c.head.formerly?.includes(name))) ?? this.choices[0];
  }
  tuning() {
    return this.choice.instrument.tuning?.name ?? null;
  }
  send() {
    const now = this.parts.now(), { heard, news, progress } = this;
    this.publish({
      ...this.choice,
      headNames: [...new Set(this.choices.map((c) => c.head.name))],
      progress,
      tunings: this.tunings().flatMap((i) => i.tuning ? [i.tuning.name] : []),
      heard: heard && { reading: heard.reading, msAgo: now - heard.at },
      news: news && { kind: news.kind, string: news.string, msAgo: now - news.at },
      listening: this.listening,
      problem: this.problem,
      canStartOver: progress.phase !== "tuning" || progress.done.includes(true),
      mode: this.mode,
      strungAs: this.strung,
      lowGOffered: this.parts.lowGOffered?.() ?? true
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
    const module = await WebAssembly.compile(bytes);
    const instance = await WebAssembly.instantiate(module, {});
    return new _Core(instance.exports);
  }
  start(instrument, rate) {
    const json = new TextEncoder().encode(JSON.stringify(instrument));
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
  startCheck() {
    this.wasm.start_check();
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

// src/tuner/kept.ts
function kept(store) {
  const read = (key) => {
    try {
      return store.read(key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      store.write(key, value);
    } catch {
    }
  };
  const offerLowG2 = read("offerLowG") === "true";
  return {
    headName: read("head"),
    tuningName: offerLowG2 ? read("tuning") : null,
    offerLowG: offerLowG2,
    // An instrument with only one tuning, such as a guitar, leaves the tuning kept for a ukulele alone.
    remember: (head, tuning) => {
      write("head", head);
      if (tuning !== null) write("tuning", tuning);
    }
  };
}

// src/shared/practice.ts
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
  pluck(hz4) {
    this.hz = hz4;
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

// src/tuner/debug.ts
var $ = (id) => document.getElementById(id);
function openDebug(controller2, diagnostics2) {
  let practice = null, last = null;
  const cents = $("cents");
  const pluck = () => {
    if (!last) return;
    if (!practice) {
      practice = new Practice(48e3, (s) => controller2.hear(s));
      diagnostics2.rate = 48e3;
      controller2.startWithoutMicrophone(48e3);
    }
    practice.pluck(last.instrument.strings[last.progress.requested].hz * 2 ** (Number(cents.value) / 1200));
  };
  $("practice").hidden = $("diagnostics").hidden = false;
  cents.oninput = () => {
    $("cents-value").textContent = `${cents.value} cents`;
  };
  cents.onchange = pluck;
  $("pluck").onclick = pluck;
  $("save").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(diagnostics2.wav());
    link.download = `tuner-${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}.wav`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 6e4);
  };
  Object.assign(window, { tunerDiagnostics: diagnostics2, tunerRequest: (s) => controller2.chooseString(s) });
  return (s) => {
    last = s;
    $("practice").hidden = s.listening === "yes" && !practice;
    $("raw").textContent = JSON.stringify(diagnostics2.states.at(-1)?.state);
    $("about").textContent = JSON.stringify(diagnostics2.about, null, 1);
  };
}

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
function problemText(problem, pluck, checking = false) {
  switch (problem) {
    case "notStarted":
      return checking ? "Getting the microphone ready\u2026" : `Tap Start tuning. ${pluck}.`;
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
function noteName(hz4) {
  const n = Math.round(69 + 12 * Math.log2(hz4 / 440));
  return [NAMES[n % 12], Math.floor(n / 12) - 1];
}
var heardHz = (target, cents) => target * 2 ** (cents / 1200);
var stringNumber = (instrument, i) => instrument.strings.length - i;

// src/tuner/views/words.ts
var NEWS_MS = 2500;
function instructions(s, shown2, sounding) {
  const { instrument, progress, problem, news } = s;
  const name = (i, start = false) => {
    const n = instrument.strings[i].name;
    return start ? n[0].toUpperCase() + n.slice(1) : n;
  };
  const p = shown2.last, wanted = name(progress.requested);
  const pluck = `Pluck string ${stringNumber(instrument, progress.requested)}, ${wanted}`;
  const advice = p?.suspected != null ? `If it is the ${wanted} string, ${p.turn} it slowly` : p?.turn ? `${p.turn === "tighten" ? "Tighten" : "Loosen"} the peg` : "";
  return {
    advice: progress.phase === "checking" ? "" : advice,
    caption: problem ? problemText(problem, pluck, s.mode === "check") : progress.phase === "checking" ? "Final check: play each string once" : shown2.checkPeg ? `The pitch isn't changing. Are you turning the ${wanted} peg?` : p?.suspected != null ? `Is that the ${wanted} string? It sounds like ${name(p.suspected)}.` : shown2.live ? sounding : progress.phase === "finished" ? "All in tune. Ready to play!" : news && news.msAgo < NEWS_MS ? news.kind === "slipped" ? `${name(news.string, true)} is a little off. Pluck it again.` : `${name(news.string, true)} is in tune. Next: ${wanted}` : pluck
  };
}
var centsText = (cents) => `${cents > 0 ? "+" : "\u2212"}${Math.abs(cents).toFixed(0)}\xA2`;
var readingText = (p) => p.look === "inTune" ? "IN TUNE \u2713" : `${p.look === "flat" ? "FLAT" : "SHARP"} \u2022 ${centsText(p.cents).replace("\xA2", " cents")}`;
var agoText = (seconds) => seconds < 1 ? "just now" : seconds < 60 ? `${seconds}s ago` : "a while ago";
function say(e, text) {
  if (e.textContent !== text) e.textContent = text;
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
    this.menu.id = "instrument";
    this.menu.setAttribute("aria-label", "Instrument");
    this.start.id = "start";
    this.start.textContent = "Start tuning";
    this.again.id = "again";
    this.again.textContent = "Start over";
    this.menu.onchange = () => actions.chooseHead(this.menu.value);
    this.start.onclick = () => actions.start();
    this.again.onclick = () => actions.startOver();
    this.strung.id = "strung";
    this.strung.setAttribute("role", "status");
  }
  show(s) {
    if (this.names !== s.headNames.join()) {
      this.names = s.headNames.join();
      this.menu.replaceChildren(...s.headNames.map((n) => new Option(n)));
    }
    if (this.menu.value !== s.head.name) this.menu.value = s.head.name;
    const checking = s.mode === "check";
    this.menu.hidden = checking;
    this.start.textContent = checking ? "Try again" : "Start tuning";
    this.start.hidden = checking ? !canTryAgain(s.problem) : s.listening === "yes";
    this.start.disabled = s.listening === "starting";
    this.again.hidden = checking || !s.canStartOver;
    say(this.strung, s.strungAs ? strungText(s.strungAs.tuning, s.strungAs.set, s.lowGOffered) : "");
  }
};
function chooseByTouch(picture2, actions) {
  const pick = (e) => {
    const s = e.target.closest("[data-string]")?.dataset["string"];
    if (s !== void 0) actions.chooseString(Number(s));
  };
  picture2.addEventListener("click", pick);
  picture2.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(e);
    }
  });
}

// src/shared/instrument-drawing.ts
var CENTRE = 180;
var NUT_Y = 300;
var END_Y = 560;
var NUT_WIDTH = 100;
var OUTLINES = {
  open: "M130 300C129 282 122 271 112 262Q109 259 109 255L99 59Q99 52 106 52C142 49 152 33 180 33C208 33 218 49 254 52Q261 52 261 59L251 255Q251 259 248 262C238 271 231 282 230 300",
  crown: "M130 300C130 268 106 262 105 240L98 62Q98 54 108 54C140 54 160 46 172 37Q180 32 188 37C200 46 220 54 252 54Q262 54 262 62L255 240C254 262 230 268 230 300",
  inline: "M130 300C130 278 104 278 112 256L187 47C198 8 258 6 264 50C267 80 238 84 236 108C234 146 258 190 257 226C256 250 230 256 230 300"
};
var NECK_EDGES = `M130 ${NUT_Y}L124 ${END_Y}M230 ${NUT_Y}L236 ${END_Y}`;
var NECK = `M130 ${NUT_Y}L124 ${END_Y}H236L230 ${NUT_Y}Z`;
var halfNeck = (y) => 50 + 6 * (y - NUT_Y) / (END_Y - NUT_Y);
var FRETS = [352, 402, 449, 494, 536];
var DOT = { x: CENTRE, y: 515 };
var fretLine = (y, dy = 0) => {
  const w = halfNeck(y);
  return `M${CENTRE - w} ${y + dy}H${CENTRE + w}`;
};
var FRET_LINES = FRETS.map((y) => fretLine(y)).join("");
var nutBox = (thick, spare = 2) => `x="${CENTRE - NUT_WIDTH / 2 - spare}" y="${NUT_Y - thick / 2}" width="${NUT_WIDTH + 2 * spare}" height="${thick}"`;
function layout(strings, head) {
  const n = strings;
  return Array.from({ length: n }, (_, i) => {
    const nutX = 138 + 84 * i / (n - 1), endX = 133 + 94 * i / (n - 1);
    if (head.shape === "inline") {
      const postX2 = 143 + 69 * i / (n - 1), postY2 = 238 - 192 * i / (n - 1);
      return { postX: postX2, postY: postY2, postRadius: 8, stringX: postX2, pegX: postX2 - 49, pegY: postY2 - 17.6, pegAngle: 19.8, nutX, endX, side: "left" };
    }
    const left = head.left.includes(i), side = left ? head.left : head.right, up = side.indexOf(i);
    const open = head.shape === "open", postX = open ? 134 - up : 126 + 4 * up, pegX = open ? 82 - 2.7 * up : 74;
    const postY = open ? 232 - 63 * up : 205 - 95 * up;
    const mirror = (x) => left ? x : 2 * CENTRE - x;
    return { postX: mirror(postX), postY, postRadius: 11, stringX: mirror(postX + (open ? 6 : 0)), pegX: mirror(pegX), pegY: postY, pegAngle: left ? 0 : 180, nutX, endX, side: left ? "left" : "right" };
  });
}
var stringLine = (p) => `M${p.stringX} ${p.postY}L${p.nutX} ${NUT_Y}L${p.endX} ${END_Y}`;

// src/tuner/views/shown.ts
var GAP_MS = 250;
function shown(heard) {
  if (!heard) return { last: null, live: false, checkPeg: false, secondsAgo: 0 };
  if (heard.reading.kind === "notMoving") return { last: null, live: false, checkPeg: true, secondsAgo: 0 };
  return { last: picture(heard.reading), live: heard.msAgo < GAP_MS, checkPeg: false, secondsAgo: Math.floor(heard.msAgo / 1e3) };
}

// src/tuner/views/console-view.ts
var END_CENTS = 50;
var LIGHTS = 20;
var CROP = { x: 36, y: 8, width: 288, height: 532 };
var twoDigits = (n) => String(n).padStart(2, "0");
var hz = (n) => `${n.toFixed(1)} Hz`;
var ConsoleView = class {
  svg;
  gauge;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place2, actions) {
    this.controls = new Controls(actions);
    const label = (cents, text = String(cents).replace("-", "\u2212")) => `<span style="left:${50 + cents}%">${text}</span>`;
    place2.innerHTML = `<style>${console_default}</style><div class="console">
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
      </footer></div>`;
    this.find = (css) => place2.querySelector(css);
    this.svg = place2.querySelector("svg");
    this.gauge = this.find('[aria-label="Pitch deviation"]');
    this.find(".cap").after(this.controls.menu);
    this.find(".buttons").before(this.controls.strung);
    this.find(".buttons").append(this.controls.start, this.controls.again);
    chooseByTouch(this.svg, actions);
  }
  show(s) {
    const { instrument, progress } = s, now = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s);
    if (s.head !== this.head) this.draw(instrument, s.head);
    this.mark("chosen", (i) => i === string);
    this.mark("done", (i) => progress.done[i] ?? false);
    this.mark("suspected", (i) => i === now.last?.suspected);
    this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    const look2 = `${now.checkPeg ? "checkPeg" : now.last?.look ?? "listening"} ${now.live ? "live" : ""}`;
    this.svg.setAttribute("class", look2);
    this.gauge.className = `gauge here ${now.last ? "read" : ""} ${look2}`;
    const number = stringNumber(instrument, string), { advice, caption } = instructions(s, now, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${instrument.name} // ${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`);
    say(this.find(".which"), `String ${twoDigits(number)}`);
    say(this.find(".note"), `Note ${noteName(target.hz).join("")}`);
    say(this.find("#advice"), advice);
    this.find("#advice").classList.toggle("faded", !now.live);
    this.find("#advice").classList.toggle("long", advice.length > 20);
    say(this.find("#caption"), caption);
    this.find("#caption").classList.toggle("long", caption.length > 60);
    say(this.find(".target"), `Target ${hz(target.hz)}`);
    this.meter(now, s.listening, target.hz);
  }
  meter({ last: p, live, checkPeg, secondsAgo }, listening, target) {
    say(this.find(".status"), checkPeg ? "Check the peg" : p ? live ? readingText(p) : `Last heard ${agoText(secondsAgo)}` : { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening]);
    say(this.find(".heard"), `Heard ${p ? hz(heardHz(target, p.cents)) : "\u2014"}`);
    const cents = p?.cents ?? 0, at = Math.max(-END_CENTS, Math.min(END_CENTS, cents)), text = centsText(cents);
    say(this.find(".value"), !p ? "" : cents < -END_CENTS ? `\u25C0 [${text}]` : cents > END_CENTS ? `[${text}] \u25B6` : `[${text}]`);
    this.gauge.style.setProperty("--at", String(0.5 + at / 100));
    this.find(".needle").style.transform = `translateX(${at}%)`;
    this.gauge.querySelectorAll(".light").forEach((e, i) => {
      const fromEnd = cents < 0 ? i : LIGHTS - 1 - i, reached = Math.max(1, Math.floor((END_CENTS - Math.abs(at)) / 5));
      e.classList.toggle("lit", !!p && (p.look === "inTune" || fromEnd < reached));
    });
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset["string"]))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    const places = layout(instrument.strings.length, head), outline = OUTLINES[head.shape];
    const each = (make) => places.map(make).join("");
    this.svg.innerHTML = `
      <clipPath id="inside"><path d="${outline}"/></clipPath>
      <g clip-path="url(#inside)"><path class="inset" d="${outline}"/><path class="inset cover" d="${outline}"/></g>
      <path class="guide" d="M${CENTRE} ${CROP.y}V${END_Y}${each((p) => {
      const r = p.postRadius + 9;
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
  const run = (x1, y1, x2, y2, t) => {
    const length = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length;
    return [4, 7, 10, 7, 4].map((half, n) => {
      const along = length * t + (n - 2) * 4, x = x1 + dx * along, y = y1 + dy * along;
      return `M${(x - dy * half).toFixed(1)} ${(y + dx * half).toFixed(1)}L${(x + dy * half).toFixed(1)} ${(y - dx * half).toFixed(1)}`;
    }).join("");
  };
  return run(p.stringX, p.postY, p.nutX, NUT_Y, 0.5) + run(p.nutX, NUT_Y, p.endX, END_Y, 0.3) + run(p.nutX, NUT_Y, p.endX, END_Y, 0.67);
}
function peg(p, number, name, i, crowded) {
  const x = p.pegX + (p.side === "right" ? 5 : -5), y = p.pegY;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name}">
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
var GAUGE = { pivot: 74, y: 452, radius: 80, spread: 60 };
var HeadstockView = class {
  svg;
  caption;
  advice;
  controls;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  instrument;
  requested = -1;
  places = [];
  constructor(place2, actions) {
    this.controls = new Controls(actions);
    place2.innerHTML = `<style>${headstock_default}</style><div class="headstock"><p id="advice"></p>
      <svg id="picture" role="group" aria-label="Tuning head" viewBox="0 0 360 ${END_Y}"></svg><p id="caption" role="status"></p></div>`;
    const svg = this.svg = place2.querySelector("svg"), root = place2.querySelector(".headstock");
    this.caption = place2.querySelector("#caption");
    this.advice = place2.querySelector("#advice");
    root.prepend(this.controls.menu);
    root.append(this.controls.strung, this.controls.again, this.controls.start);
    chooseByTouch(svg, actions);
  }
  show(s) {
    this.controls.show(s);
    if (s.head !== this.head) this.draw(s.instrument, s.head);
    if (s.progress.requested !== this.requested) this.choose(s.progress.requested);
    this.mark("done", (i) => s.progress.done[i] ?? false);
    const now = shown(s.heard), p = now.last;
    const look2 = now.checkPeg ? "checkPeg" : now.live ? p.look : "listening";
    this.svg.setAttribute("class", `${look2} ${now.live ? "live" : ""}`);
    this.mark("suspected", (i) => i === p?.suspected);
    this.gauges(now);
    this.words(now, s);
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.instrument = instrument;
    this.head = head;
    this.requested = -1;
    const places = this.places = layout(instrument.strings.length, head);
    this.svg.innerHTML = `
      <path class="outline" d="${OUTLINES[head.shape]}"/>
      <path class="outline" d="${NECK_EDGES}"/>
      <path class="fret" d="${FRET_LINES}"/>
      <circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="5"/>
      <rect class="nut" ${nutBox(12)} rx="3"/>
      <g class="strings">${places.map((p, i) => `<path data-string="${i}" class="string" d="${stringLine(p)}"/>`).join("")}</g>
      ${places.map((p, i) => this.peg(p, i)).join("")}${this.gauge("left")}${this.gauge("right")}`;
  }
  choose(string) {
    this.requested = string;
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
  words(shown2, s) {
    const hz4 = shown2.live ? `${heardHz(this.instrument.strings[this.requested].hz, shown2.last.cents).toFixed(1)} Hz` : "";
    const { advice, caption } = instructions(s, shown2, hz4);
    say(this.advice, advice);
    this.advice.classList.toggle("faded", !shown2.live);
    say(this.caption, caption);
  }
  gauges({ last: p, secondsAgo }) {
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
      const cents = centsText(p.cents);
      const liveText = g.querySelector(".now .reading"), oldText = g.querySelector(".old .reading");
      const words = readingText(p);
      if (liveText.textContent !== words) liveText.textContent = words;
      liveText.classList.toggle("long", words.length > 16);
      liveText.classList.toggle("longer", words.length > 18);
      const old = `[${p.look === "inTune" ? "in tune" : cents}] ${agoText(secondsAgo)}`;
      if (oldText.textContent !== old) oldText.textContent = old;
    }
  }
  gauge(side) {
    const d = side === "left" ? -1 : 1, { y, radius: r, spread } = GAUGE, x = CENTRE + d * GAUGE.pivot, middle = CENTRE + d * 118;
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
var CROP2 = { x: -14, y: 8, width: 388, height: 534 };
var GAUGE2 = { pivot: 66, y: 425, outer: 80, inner: 72, spread: 60 };
var MIDDLE_CENTS = 3;
var TICKS = [5, 10, 25, 50, 75, 100];
var LONG_TICKS = [25, 100];
var hz2 = (n) => `${n.toFixed(1)} Hz`;
var NeonView = class {
  root;
  svg;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place2, actions) {
    this.controls = new Controls(actions);
    place2.innerHTML = `<style>${neon_default}</style><div class="neon">
      <header><div class="frame"><i></i></div><p class="count"></p><p id="advice"></p></header>
      <div class="stage"><svg id="picture" role="group" aria-label="Tuning head" viewBox="${CROP2.x} ${CROP2.y} ${CROP2.width} ${CROP2.height}" preserveAspectRatio="xMidYMax meet"></svg></div>
      <footer class="frame"><i></i><p id="caption" role="status"></p><div class="buttons"></div></footer></div>`;
    this.find = (css) => place2.querySelector(css);
    this.root = this.find(".neon");
    this.svg = place2.querySelector("svg");
    this.find("header .frame").append(this.controls.menu);
    this.find(".buttons").before(this.controls.strung);
    this.find(".buttons").append(this.controls.start, this.controls.again);
    chooseByTouch(this.svg, actions);
  }
  show(s) {
    const { instrument, progress } = s, now = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s);
    if (s.head !== this.head) this.draw(instrument, s.head);
    this.mark("chosen", (i) => i === string);
    this.mark("done", (i) => progress.done[i] ?? false);
    this.mark("suspected", (i) => i === now.last?.suspected);
    this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    this.svg.querySelector(".strings").append(this.svg.querySelector(`.string[data-string="${string}"]`));
    const look2 = now.checkPeg ? "checkPeg" : now.last?.look ?? "listening";
    this.svg.setAttribute("class", `${look2} ${now.live ? "live" : ""}`);
    this.root.classList.toggle("problem", s.problem !== null);
    this.root.classList.toggle("finished", progress.phase === "finished" && !s.problem);
    const { advice, caption } = instructions(s, now, `String ${stringNumber(instrument, string)}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length} in tune`);
    say(this.find("#advice"), advice);
    this.find("#advice").classList.toggle("faded", !now.live);
    say(this.find("#caption"), caption);
    this.find("#caption").classList.toggle("long", caption.length > 42);
    this.gauges(now, s, target.hz, layout(instrument.strings.length, s.head)[string].side);
  }
  gauges({ last: p, live, checkPeg, secondsAgo }, { listening, problem }, target, side) {
    const cents = p?.cents ?? 0, full = p ? readingText(p) : "";
    const words = full.length > 16 ? full.replace(" cents", "\xA2") : full;
    const reading = checkPeg ? "CHECK THE PEG" : words || { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening];
    for (const s of ["left", "right"]) {
      const g = this.svg.querySelector(`.gauge.${s}`), text = (css, words2) => say(g.querySelector(css), words2);
      g.setAttribute("class", `gauge ${s} ${s === side ? "here" : ""} ${p ? "read" : ""} ${cents > 100 ? "above" : cents < -100 ? "below" : ""}`);
      text(".wanted", noteName(target).join(""));
      text(".reading", reading);
      text(".age", p && !live ? `Heard ${agoText(secondsAgo)}` : "");
      text(".cents", p ? centsText(cents) : "");
      text(".sounding", p ? noteName(heardHz(target, cents)).join("") : "");
      text(".heard", p && !problem ? `Heard ${hz2(heardHz(target, cents))}` : "");
      text(".target", problem ? "" : `Target ${hz2(target)}`);
      g.querySelector(".needle").style.transform = `rotate(${(p?.needle ?? 0) * GAUGE2.spread * (s === "left" ? 1 : -1)}deg)`;
      g.querySelector(".note").setAttribute("transform", `translate(0 ${cents > 5 ? 38 : -27})`);
    }
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset["string"]))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    const places = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], inline = head.shape === "inline";
    const each = (make) => places.map(make).join("");
    this.svg.innerHTML = `<defs>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-opacity=".2"/><stop offset="1" stop-opacity=".08"/></linearGradient>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop/><stop offset=".35"/><stop offset=".55"/><stop offset="1"/></linearGradient>
        <clipPath id="inside"><path d="${outline}"/></clipPath></defs>
      <g clip-path="url(#inside)"><path class="sheen" d="M60 20H158L204 310H60Z"/></g>
      <path class="glass" d="${outline}Z${NECK}"/>
      ${inline ? "" : plan(places)}
      <path class="fret" d="${FRETS.map((y) => fretLine(y, -1.6) + fretLine(y, 1.6)).join("")}"/><circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="5"/>
      <path class="outline" d="${outline}${NECK_EDGES}"/>
      <rect class="nut" ${nutBox(11, 2.5)} rx="2"/>
      ${each((p, i) => post(p, i, inline))}
      <g class="strings">${each((p, i) => `<g data-string="${i}" class="string" style="--thick:${thickness(instrument.strings[i].hz)}">
        <path class="line" d="${stringLine(p)}"/><path class="core" d="${stringLine(p)}"/><path class="ripple" d="${ripple(p)}"/><path class="touch" d="${stringLine(p)}"/></g>`)}</g>
      ${each((p, i) => peg2(p, stringNumber(instrument, i), instrument.strings[i].name, i, inline))}${gauge("left")}${gauge("right")}`;
  }
};
var thickness = (hz4) => Math.max(1.3, Math.min(2.6, 2.6 - 0.65 * Math.log2(hz4 / 82))).toFixed(2);
var hexagon = (x, y, r) => `M${[0, 60, 120, 180, 240, 300].map((a) => `${(x + r * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(y + r * Math.sin(a * Math.PI / 180)).toFixed(1)}`).join("L")}Z`;
function plan(places) {
  const rows = [...new Set(places.map((p) => p.postY))], top = Math.min(...rows), edge = Math.min(...places.map((p) => p.postX)), y = top - 36;
  return `<path class="plan" d="M${CENTRE} ${y - 22}V${NUT_Y - 8}${rows.map((r) => `M${edge + 22} ${r}H${338 - edge}`).join("")}
    M${edge} ${y - 6}V${top - 20}M${360 - edge} ${y - 6}V${top - 20}M${edge + 3} ${y}H${357 - edge}m-5 -3l5 3l-5 3M${edge + 8} ${y - 3}l-5 3l5 3"/>
    ${rows.map((r) => `<circle class="plan" cx="${CENTRE}" cy="${r}" r="3"/>`).join("")}`;
}
function post({ postX: x, postY: y, postRadius }, i, crowded) {
  const r = postRadius + (crowded ? 3 : 4), aim = r + 6, cross = (dx, dy) => `M${x + dx * (aim - 3)} ${y + dy * (aim - 3)}L${x + dx * (aim + 5)} ${y + dy * (aim + 5)}`;
  return `<g class="post" data-string="${i}"><circle class="washer" cx="${x}" cy="${y}" r="${r}"/><path class="hex" d="${hexagon(x, y, r - 1.5)}"/>
    <circle class="hole" cx="${x}" cy="${y}" r="${r * 0.52}"/><circle class="shine" cx="${x - 1.5}" cy="${y - 1.5}" r="${r * 0.2}"/>
    <g class="aim"><circle cx="${x}" cy="${y}" r="${aim}" pathLength="360" stroke-dasharray="60 30" stroke-dashoffset="-15"/><path d="${cross(1, 0)}${cross(-1, 0)}${cross(0, 1)}${cross(0, -1)}"/></g></g>`;
}
function ripple(p) {
  const run = (x1, y1, x2, y2, t, size2, spikes) => {
    const length = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length;
    const at = (along, across) => `${(x1 + dx * (length * t + along) - dy * across).toFixed(1)} ${(y1 + dy * (length * t + along) + dx * across).toFixed(1)}`;
    if (spikes) return [3, 6, 10, 14, 9, 13, 7, 4].map((half, n) => `M${at((n - 3.5) * 2.8, half)}L${at((n - 3.5) * 2.8, -half)}`).join("");
    return [1, -1].map((way) => `M${Array.from({ length: 37 }, (_, n) => {
      const u = (n - 18) / 18;
      return at(u * 34, way * size2 * Math.cos(u * Math.PI * 1.5) * (1 - u * u));
    }).join("L")}`).join("");
  };
  const head = (t, size2, spikes = false) => run(p.stringX, p.postY, p.nutX, NUT_Y, t, size2, spikes), neck = (t, size2, spikes = false) => run(p.nutX, NUT_Y, p.endX, END_Y, t, size2, spikes);
  const roomy = NUT_Y - p.postY > 110;
  return (roomy ? head(0.3, 7) + head(0.68, 0, true) : "") + neck(0.22, 10) + neck(0.52, 0, true) + neck(0.78, 8);
}
function peg2(p, number, name, i, crowded) {
  const d = p.side === "right" ? 1 : -1, x = p.pegX + d * 5, y = p.pegY, r = crowded ? 20 : 29, tag = x + d * (r + (crowded ? 7 : 8)), c = r * 0.86;
  const corner2 = (dx, dy) => `M${x + dx * c} ${y + dy * (c + 6)}h${dx * 6}v${-dy * 6}`;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name}">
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
function gauge(side) {
  const d = side === "left" ? -1 : 1, { y, outer, inner, spread } = GAUGE2, x = CENTRE + d * GAUGE2.pivot, label = CENTRE + d * 124;
  const at = (v, radius) => {
    const a = v * spread * Math.PI / 180;
    return `${(x + d * radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
  };
  const arc = (from, to, r, start = "M") => `${start}${at(from, r)}A${r} ${r} 0 0 ${d > 0 === from > to ? 1 : 0} ${at(to, r)}`;
  const band = (from, to) => `${arc(from, to, outer)}${arc(to, from, inner, "L")}Z`;
  const ticks = (some, length) => some.flatMap((c) => [c, -c]).map((c) => `M${at(needle(c), inner - 3)}L${at(needle(c), inner - 3 - length)}`).join("");
  const middle = needle(MIDDLE_CENTS), noteX = x + d * 20;
  const wave = (n, way) => `M${noteX + way * (17 + n * 4)} ${y - 5 - 4 - n * 2}q${way * (3 + n)} ${4 + n * 2} 0 ${8 + n * 4}`;
  const box = (middle2, top, w, h) => `M${middle2 - w / 2 + 7} ${top}H${middle2 + w / 2 - 7}l7 7V${top + h - 7}l-7 7H${middle2 - w / 2 + 7}l-7 -7V${top + 7}Z`;
  const beyond = (v, css) => `<path class="${css}" d="M${at(v * 1.09, inner - 1)}L${at(v * 1.17, (inner + outer) / 2)}L${at(v * 1.09, outer + 1)}M${at(v * 1.17, inner - 1)}L${at(v * 1.25, (inner + outer) / 2)}L${at(v * 1.17, outer + 1)}"/>`;
  const end = d > 0 ? "start" : "end";
  return `<g class="gauge ${side}">
    <path class="lead" d="M${label - d * 30} 279H${CENTRE + d * 80}L${CENTRE + d * 69} 290"/><circle class="lead-end" cx="${CENTRE + d * 68}" cy="291" r="2.5"/>
    <path class="label" d="${box(label, 266, 60, 26)}"/><text class="wanted" x="${label}" y="285.5"></text>
    <path class="label wide" d="${box(CENTRE + d * 123, 298, 136, 26)}"/><text class="reading" x="${CENTRE + d * 123}" y="316"></text>
    <text class="age" x="${CENTRE + d * 123}" y="341"></text>
    <g class="dial"><path class="band" d="${band(1, middle)}${band(-middle, -1)}"/><path class="band good" d="${band(middle, -middle)}"/>
    <path class="ticks" d="${ticks(TICKS.filter((c) => !LONG_TICKS.includes(c)), 6)}"/><path class="ticks long" d="${ticks(LONG_TICKS, 12)}"/><path class="middle" d="M${at(0, inner - 12)}L${at(0, outer + 3)}"/>
    ${beyond(1, "over up")}${beyond(-1, "over down")}
    <text class="scale" x="${x + d * 52}" y="${y - 63}" text-anchor="${end}">+100</text><text class="scale" x="${x + d * 52}" y="${y + 69}" text-anchor="${end}">\u2212100</text>
    <text class="cents" x="${x + d * (outer + 6)}" y="${y + 5}" text-anchor="${end}"></text>
    <g class="note"><text class="sounding" x="${noteX}" y="${y}"></text><path class="waves" d="${[0, 1].map((n) => wave(n, 1) + wave(n, -1)).join("")}"/></g>
    <g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x + d * 6} ${y - 4.5}L${x + d * 64} ${y - 1.5}V${y + 1.5}L${x + d * 6} ${y + 4.5}"/><circle cx="${x}" cy="${y}" r="7"/></g>
    <text class="heard" x="${CENTRE + d * 122}" y="514"></text><text class="target" x="${CENTRE + d * 122}" y="530"></text></g></g>`;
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
var CROP3 = { x: 20, y: 0, width: 320, height: 548 };
var DIAL = { x: 12, y: 75, radius: 80, spread: 55 };
var END_CENTS2 = 100;
var SPANS = { open: [99, 261, 14], crown: [98, 262, 14], inline: [106, 265, 4] };
var TUBE = "M6 1.6Q50 -.8 94 1.6Q98 1.9 98.4 5Q101 50 98.4 95Q98 98.1 94 98.4Q50 100.8 6 98.4Q2 98.1 1.6 95Q-1 50 1.6 5Q2 1.9 6 1.6Z";
var hz3 = (n) => `${n.toFixed(1)} Hz`;
var TerminalView = class {
  svg;
  gauge;
  controls;
  find;
  // What is drawn now, so only changes are redrawn. Never used to decide anything.
  head = null;
  constructor(place2, actions) {
    this.controls = new Controls(actions);
    place2.innerHTML = `<style>${terminal_default}</style><div class="terminal">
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
    </div>`;
    this.find = (css) => place2.querySelector(css);
    this.svg = place2.querySelector("svg");
    this.gauge = this.find('[aria-label="Pitch"]');
    this.find(".menu").append(this.controls.menu);
    this.find(".buttons").before(this.controls.strung);
    this.find(".buttons").append(this.controls.start, this.controls.again);
    chooseByTouch(this.svg, actions);
  }
  show(s) {
    const { instrument, progress } = s, now = shown(s.heard), string = progress.requested, target = instrument.strings[string];
    this.controls.show(s);
    if (s.head !== this.head) this.draw(instrument, s.head);
    this.mark("chosen", (i) => i === string);
    this.mark("done", (i) => progress.done[i] ?? false);
    this.mark("suspected", (i) => i === now.last?.suspected);
    this.svg.querySelectorAll(".peg").forEach((e, i) => e.setAttribute("aria-pressed", String(i === string)));
    const side = layout(instrument.strings.length, s.head)[string].side;
    const look2 = `${now.checkPeg ? "checkPeg" : now.last?.look ?? "listening"} ${now.live ? "live" : ""} gauge-${side}`;
    this.svg.setAttribute("class", look2);
    this.gauge.className = `gauge here ${now.last ? "read" : ""} ${look2}`;
    const number = stringNumber(instrument, string), { advice, caption } = instructions(s, now, `String ${number}, ${target.name}`);
    say(this.find(".count"), `${progress.done.filter(Boolean).length} of ${instrument.strings.length}`);
    say(this.find(".which"), `${number} of ${instrument.strings.length}`);
    say(this.find(".note"), noteName(target.hz).join(""));
    say(this.find("#advice"), advice);
    this.find("#advice").classList.toggle("faded", !now.live);
    this.find("#advice").classList.toggle("long", advice.length > 20);
    say(this.find("#caption"), caption);
    this.find("#caption").classList.toggle("long", caption.length > 60);
    this.reading(now, s.listening, target.hz);
  }
  reading({ last: p, live, checkPeg, secondsAgo }, listening, target) {
    const status = checkPeg ? "CHECK THE PEG" : p ? readingText(p) : { yes: "Listening\u2026", starting: "Starting\u2026", no: "Not listening" }[listening];
    say(this.find(".status"), status);
    this.find(".status").classList.toggle("long", status.length > 16);
    say(this.find(".when"), !p ? "" : !live ? `Heard ${agoText(secondsAgo)}` : Math.abs(p.cents) > END_CENTS2 ? "Off the gauge" : "Sounding now");
    say(this.find(".heard"), `Heard  ${p ? hz3(heardHz(target, p.cents)) : "\u2014"}`);
    say(this.find(".target"), `Target ${hz3(target)}`);
    this.find(".needle").style.transform = `rotate(${-(p?.needle ?? 0) * DIAL.spread}deg)`;
  }
  mark(css, test) {
    this.svg.querySelectorAll("[data-string]").forEach((e) => e.classList.toggle(css, test(Number(e.dataset["string"]))));
  }
  /** Draws everything once. Later changes only alter it, so they can be animated. */
  draw(instrument, head) {
    this.head = head;
    const places = layout(instrument.strings.length, head), outline = OUTLINES[head.shape], inline = head.shape === "inline";
    const each = (make) => places.map(make).join("");
    const strings = (css) => each((p, i) => `<path data-string="${i}" class="${css}" d="${stringLine(p)}"/>`);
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
  const d = p.side === "left" ? -1 : 1, r = p.postRadius + 5, out = p.pegX + d * 29;
  return `M${p.postX} ${p.postY - r}v-7M${p.postX} ${p.postY + r}v7M${p.postX - d * r} ${p.postY}h${-d * 6}M${out} ${p.pegY}h${d * 9}`;
}
function measures(head) {
  const [left, right, y] = SPANS[head.shape], bottom = 544;
  const plus = (x, y2) => `M${x - 7} ${y2}h14M${x} ${y2 - 7}v14`;
  const ticks = (from, to, step, make) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => make(from + i * step)).join("");
  const ruler = (side) => {
    const d = side === "left" ? -1 : 1, x = CENTRE + d * 74;
    return `<g class="ruler ${side}"><path class="guide" d="M${x - d * 16} ${NUT_Y + 5}H${x + d * 6}M${x} ${NUT_Y + 8}V${bottom}${ticks(NUT_Y + 22, bottom - 8, 14.5, (y2) => `M${x} ${y2}h${d * 5}`)}${plus(CENTRE + d * 92, 276)}"/>
      <path class="arrow" d="M${x} ${NUT_Y + 5}l-2.6 8h5.2ZM${x} ${bottom}l-2.6 -8h5.2Z"/></g>`;
  };
  return `<path class="guide" d="M${left} ${y - 5}v${head.shape === "inline" ? 14 : 24}M${right} ${y - 5}v${head.shape === "inline" ? 14 : 24}M${left} ${y}H${right}M${(left + right) / 2} ${y - 5}v5"/>
    <path class="arrow" d="M${left} ${y}l8 -2.6v5.2ZM${right} ${y}l-8 -2.6v5.2Z"/>
    ${head.shape === "inline" ? "" : `<path class="guide" d="${plus(CENTRE, 62)}M${CENTRE} 98V238${ticks(106, 238, 11, (y2) => `M${CENTRE - 4} ${y2}h8`)}M${CENTRE - 7} 169h14"/>`}${ruler("left")}${ruler("right")}`;
}
function peg3(p, number, name, i, crowded) {
  const x = p.pegX + (p.side === "right" ? 6 : -6), y = p.pegY;
  return `<g data-string="${i}" class="peg" role="button" tabindex="0" aria-label="String ${number}, ${name}">
    <circle class="ring" cx="${x}" cy="${y}" r="${crowded ? 20 : 25}"/><circle class="ring second" cx="${x}" cy="${y}" r="${crowded ? 23 : 29}"/>
    <g transform="translate(${p.pegX} ${y}) rotate(${p.pegAngle}) scale(1 ${crowded ? 0.85 : 1})">
      <path class="shaft" d="M10 -7H14V7H10M14 -4.5H27M14 4.5H27"/>
      <path class="knob" d="M-14 -16H1.5Q4 -16 5 -13.5L10 -6V6L5 13.5Q4 16 1.5 16H-14Q-17 16 -19.5 11Q-24 0 -19.5 -11Q-17 -16 -14 -16Z"/></g>
    <path class="tick" d="M${p.postX - 3.6} ${p.postY + 0.2}l2.6 2.8l4.7 -5.6"/>
    <text x="${x}" y="${y + 6}" text-anchor="middle">${number}</text></g>`;
}
function dial() {
  const { x, y, radius: r, spread } = DIAL;
  const at = (v, radius) => {
    const a = v * spread * Math.PI / 180;
    return `${(x + radius * Math.cos(a)).toFixed(1)} ${(y - radius * Math.sin(a)).toFixed(1)}`;
  };
  const marks = (cents, from, to) => cents.flatMap((c) => c ? [c, -c] : [c]).map((c) => `M${at(needle(c), from)}L${at(needle(c), to)}`).join("");
  return `<svg viewBox="0 0 100 150" aria-hidden="true"><path class="arc" d="M${at(1, r)}A${r} ${r} 0 0 1 ${at(-1, r)}"/>
    <path class="minor" d="${marks([5, 10, 50, 75], r - 17, r - 10)}"/><path class="major" d="${marks([0, 25, 100], r - 20, r + 3)}"/>
    <g class="needle" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 4.5}L${x + 54} ${y - 1.2}Q${x + 56} ${y} ${x + 54} ${y + 1.2}L${x} ${y + 4.5}Z"/><circle cx="${x}" cy="${y}" r="7"/></g></svg>`;
}

// src/tuner/views/text-view.ts
var TextView = class {
  controls;
  caption = document.createElement("p");
  constructor(place2, actions) {
    this.controls = new Controls(actions);
    this.caption.id = "caption";
    this.caption.setAttribute("role", "status");
    place2.append(this.controls.menu, this.caption, this.controls.strung, this.controls.again, this.controls.start);
  }
  show(s) {
    this.controls.show(s);
    const text = this.words(s);
    if (this.caption.textContent !== text) this.caption.textContent = text;
  }
  words({ instrument, progress, heard, problem, mode }) {
    const name = (i) => instrument.strings[i].name, wanted = name(progress.requested);
    if (problem) return problemText(problem, `Pluck the ${wanted} string`, mode === "check");
    if (progress.phase === "checking") return "Final check. Play each string once";
    const { last: p, live, checkPeg } = shown(heard);
    if (checkPeg) return `Check the peg. The pitch isn't changing. Are you turning the ${wanted} peg?`;
    if (!live || !p) return progress.phase === "finished" ? "All strings are in tune" : `Listening\u2026 Pluck the ${wanted} string`;
    if (p.look === "inTune") return "In tune";
    const turn = p.turn === "tighten" ? "Too low: tighten" : "Too high: loosen";
    return p.suspected === null ? `${turn}. ${Math.abs(p.cents).toFixed(0)} cents off` : `Is that the ${wanted} string? It sounds like ${name(p.suspected)}. If it is the ${wanted} string: ${turn.toLowerCase()}, slowly.`;
  }
};

// src/tuner/views/index.ts
var VIEWS = {
  headstock: (place2, actions) => new HeadstockView(place2, actions),
  console: (place2, actions) => new ConsoleView(place2, actions),
  terminal: (place2, actions) => new TerminalView(place2, actions),
  neon: (place2, actions) => new NeonView(place2, actions),
  text: (place2, actions) => new TextView(place2, actions)
};

// src/tuner/main.ts
var INSTRUMENTS = ["guitar.json", "ukulele.json"];
var options = new URLSearchParams(location.search);
var place = document.getElementById("app");
async function get(file) {
  const answer = await fetch(file);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return answer;
}
async function load() {
  const [core2, ...instruments2] = await Promise.all([
    get("tuner_wasm.wasm").then(async (a) => Core.load(await a.arrayBuffer())),
    ...INSTRUMENTS.map(async (f) => await (await get(f)).json())
  ]);
  return { core: core2, instruments: instruments2 };
}
var saved = remembered("look") ?? "";
var sheet = document.querySelector("#settings");
var look = LOOKS[options.has("text") ? "text" : Object.hasOwn(LOOKS, saved) ? saved : DEFAULT_LOOK];
var stage = null;
var broken = options.has("debug") && options.has("broken");
wear(look.theme);
addSettings(document.querySelector("#gear"), sheet, Object.keys(LOOKS), Object.keys(LOOKS).find((name) => LOOKS[name] === look), (name) => {
  look = LOOKS[name];
  remember("look", name);
  wear(look.theme);
  stage?.use(VIEWS[look.view]);
});
var { core, instruments } = await load().catch((e) => {
  place.textContent = "The tuner didn't load. Check your connection, then reload the page.";
  throw e;
});
var awake = new StayAwake(navigator.wakeLock);
var diagnostics = new Diagnostics();
var receivers = [];
var latest;
var { offerLowG, ...keeping } = kept({ read: (k) => localStorage.getItem(k), write: (k, v) => localStorage.setItem(k, v) });
var controller = new Controller({
  core,
  instruments,
  ...keeping,
  lowGOffered: () => offerLowG,
  now: () => performance.now(),
  stayAwake: (heard) => awake.update(heard, performance.now()),
  recorder: diagnostics,
  openMicrophone: async (hear, interrupted) => {
    const mic = await openMicrophone(hear, interrupted);
    diagnostics.rate = mic.rate;
    diagnostics.about = { rate: mic.rate, settings: mic.settings, label: mic.label, browser: navigator.userAgent };
    return mic;
  }
}, (s) => {
  latest = s;
  for (const r of receivers) guard(r)(s);
});
var screen = stage = new Stage(place, controller, { report, fallback: VIEWS.text });
receivers.push((s) => screen.show(s));
var tuningMenu = document.querySelector("#tuning");
tuningMenu.onchange = () => controller.chooseTuning(tuningMenu.value);
receivers.push((s) => {
  if ([...tuningMenu.options].map((o) => o.value).join() !== s.tunings.join()) tuningMenu.replaceChildren(...s.tunings.map((t) => new Option(t)));
  tuningMenu.closest("label").hidden = !offerLowG || !s.tunings.length;
  tuningMenu.value = s.instrument.tuning?.name ?? "";
});
if (options.has("debug")) receivers.push(openDebug(controller, diagnostics));
screen.use(broken ? brokenView : VIEWS[look.view]);
for (const r of receivers) guard(r)(latest);
document.addEventListener("visibilitychange", () => document.hidden ? controller.pageHidden() : controller.pageShown());
function remember(what, value) {
  try {
    localStorage.setItem(what, value);
  } catch {
  }
}
function remembered(what) {
  try {
    return localStorage.getItem(what);
  } catch {
    return null;
  }
}
