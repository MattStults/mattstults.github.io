// src/shared/sound-gaps.ts
var BlockWatch = class {
  next = null;
  blocks = 0;
  missing = 0;
  zeros = 0;
  /** The loudest sample lately, fading over about a tenth of a second. */
  loud = 0;
  /** The gaps that end in this block, if any. `frame` is the browser's count at its start. */
  block(sound, frame) {
    let jumped = this.blocks < 2 ? 0 : frame - this.next, found = [];
    if (!sound)
      return this.next !== null && (this.missing += 128 + jumped, this.next = frame + 128), found;
    this.next = frame + sound.length, this.blocks++, this.missing ? (this.missing <= 24e3 && found.push({ kind: "missing", samples: this.missing + jumped, ago: 0, live: this.loud >= 1e-3 }), this.missing = 0) : jumped > 0 && jumped <= 24e3 && found.push({ kind: "jump", samples: jumped, ago: 0, live: this.loud >= 1e-3 });
    let peak = 0;
    for (let i = 0; i < sound.length; i++) {
      let v = Math.abs(sound[i]);
      if (v === 0) {
        this.zeros++;
        continue;
      }
      this.zeros >= 128 && this.zeros <= 24e3 && Math.max(this.loud, peak) && found.push({ kind: "silent", samples: this.zeros, ago: sound.length - i + this.zeros, live: Math.max(this.loud, peak) >= 1e-3 }), this.zeros = 0, v > peak && (peak = v);
    }
    return peak && (this.loud = Math.max(peak, this.loud * 0.97)), found;
  }
};

// src/shared/capture-worklet.ts
var Capture = class extends AudioWorkletProcessor {
  watch;
  constructor(options) {
    super(), this.watch = options?.processorOptions?.watch ? new BlockWatch() : null;
  }
  process(inputs) {
    let sound = inputs[0]?.[0];
    if (this.watch) for (let gap of this.watch.block(sound, currentFrame)) this.port.postMessage(gap);
    return sound && this.port.postMessage(sound.slice()), !0;
  }
};
registerProcessor("capture", Capture);
