// src/shared/capture-worklet.ts
var Capture = class extends AudioWorkletProcessor {
  process(inputs) {
    let sound = inputs[0]?.[0];
    return sound && this.port.postMessage(sound.slice()), !0;
  }
};
registerProcessor("capture", Capture);
