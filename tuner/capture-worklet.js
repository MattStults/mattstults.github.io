// src/shared/capture-worklet.ts
var Capture = class extends AudioWorkletProcessor {
  process(inputs) {
    const sound = inputs[0]?.[0];
    if (sound) this.port.postMessage(sound.slice());
    return true;
  }
};
registerProcessor("capture", Capture);
