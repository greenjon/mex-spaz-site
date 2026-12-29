// AudioWorklet: hands the radio's sound to the page as mono blocks, for the visuals. Outputs silence.
const BLOCK = 1024;
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(BLOCK); this.n = 0; }
  process([input]) {
    if (!input.length) return true;
    const len = input[0].length;
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (const ch of input) s += ch[i];
      this.buf[this.n++] = s / input.length;
      if (this.n === BLOCK) {
        this.port.postMessage(this.buf, [this.buf.buffer]);
        this.buf = new Float32Array(BLOCK);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('tap', Tap);
