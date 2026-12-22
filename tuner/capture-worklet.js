// src/shared/sound-gaps.ts
var ZEROS = 128;
var LONG = 24e3;
var LIVE = 1e-3;
var BlockWatch = class {
  next = null;
  blocks = 0;
  missing = 0;
  zeros = 0;
  /** The loudest sample lately, fading over about a tenth of a second. */
  loud = 0;
  /** The gaps that end in this block, if any. `frame` is the browser's count at its start. */
  block(sound, frame) {
    const jumped = this.blocks < 2 ? 0 : frame - this.next, found = [];
    if (!sound) {
      if (this.next !== null) {
        this.missing += 128 + jumped;
        this.next = frame + 128;
      }
      return found;
    }
    this.next = frame + sound.length;
    this.blocks++;
    if (this.missing) {
      if (this.missing <= LONG) found.push({ kind: "missing", samples: this.missing + jumped, ago: 0, live: this.loud >= LIVE });
      this.missing = 0;
    } else if (jumped > 0 && jumped <= LONG) found.push({ kind: "jump", samples: jumped, ago: 0, live: this.loud >= LIVE });
    let peak = 0;
    for (let i = 0; i < sound.length; i++) {
      const v = Math.abs(sound[i]);
      if (v === 0) {
        this.zeros++;
        continue;
      }
      if (this.zeros >= ZEROS && this.zeros <= LONG && Math.max(this.loud, peak)) found.push({ kind: "silent", samples: this.zeros, ago: sound.length - i + this.zeros, live: Math.max(this.loud, peak) >= LIVE });
      this.zeros = 0;
      if (v > peak) peak = v;
    }
    if (peak) this.loud = Math.max(peak, this.loud * 0.97);
    return found;
  }
};

// src/shared/capture-worklet.ts
var Capture = class extends AudioWorkletProcessor {
  watch;
  constructor(options) {
    super();
    this.watch = options?.processorOptions?.watch ? new BlockWatch() : null;
  }
  process(inputs) {
    const sound = inputs[0]?.[0];
    if (this.watch) for (const gap of this.watch.block(sound, currentFrame)) this.port.postMessage(gap);
    if (sound) this.port.postMessage(sound.slice());
    return true;
  }
};
registerProcessor("capture", Capture);
