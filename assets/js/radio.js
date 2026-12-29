// The SPAZ Radio stream: heard (setSound) and/or handed to the visuals as PCM (setTap), from one connection.
// Safari plays the stream but gives Web Audio only silence, and iPhones ignore an element's volume. So there the
// element is used for sound only, and the visuals get a second, silent copy of the stream (sidefeed.js, from SPAZ TV).
import { startSideFeed, backoffMs } from './sidefeed.js';

const STREAM = 'https://radio.spaz.org:8060/radio.ogg';
const STUCK_MS = 5000;   // the playhead has not moved for this long: reconnect
const ua = navigator.userAgent;
export const webkit = /AppleWebKit/.test(ua) && !/Chrome\/|Chromium\/|Edg\/|Android/.test(ua);

const el = new Audio();
el.crossOrigin = 'anonymous';
el.preload = 'none';

let ctx = null, gain = null, tapIn = null, tapReady = null, side = null;
let sound = false, onPcm = null;
let playing = false, lastTime = -1, movedAt = 0, waitMs = 0, attempt = 0;

const now = () => performance.now();
const elementWanted = () => sound || (!!onPcm && !webkit);

function context() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  tapIn = ctx.createGain();
  if (!webkit) {
    const src = ctx.createMediaElementSource(el);
    gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(ctx.destination);
    src.connect(tapIn);
  }
  tapReady = ctx.audioWorklet.addModule(new URL('./tap-worklet.js', import.meta.url)).then(() => {
    const tap = new AudioWorkletNode(ctx, 'tap');
    tap.port.onmessage = ({ data }) => onPcm?.(data, ctx.sampleRate);
    tapIn.connect(tap).connect(ctx.destination);   // silent; connected so that it runs
  });
  tapReady.catch((err) => console.warn('[radio] no audio for the visuals:', err));
}

/** A fresh address each time: with the same one, Firefox replays what it kept from the last connection. */
function connect() {
  playing = true;
  lastTime = -1;
  movedAt = now();
  el.src = `${STREAM}?t=${Date.now()}`;
  return el.play();
}

/** Brings the connection, the volume and the side feed in line with what is wanted. Call it from a click. */
function apply() {
  let started = Promise.resolve();
  if (onPcm || (sound && !webkit)) { context(); ctx.resume(); }
  if (gain) gain.gain.setTargetAtTime(sound ? 1 : 0, ctx.currentTime, 0.05);
  if (elementWanted() && !playing) { attempt = 0; waitMs = STUCK_MS; started = connect(); }
  else if (!elementWanted() && playing) { playing = false; el.pause(); el.removeAttribute('src'); el.load(); }
  if (webkit && onPcm && !side) side = startSideFeed(ctx, tapIn, STREAM);
  else if (side && !onPcm) { side.stop(); side = null; }
  if (ctx && !onPcm && !playing) ctx.suspend();
  return started;
}

setInterval(() => {
  if (!playing) return;
  if (el.currentTime !== lastTime) {
    if (lastTime >= 0 && el.currentTime > 0) { attempt = 0; waitMs = STUCK_MS; }
    lastTime = el.currentTime;
    movedAt = now();
  } else if (now() - movedAt > waitMs) {
    waitMs = Math.max(STUCK_MS, backoffMs(attempt++));
    connect().catch(() => {});
  }
}, 1000);

/** Resolves once playing; rejects with NotAllowedError if the browser wants a click first. */
export function setSound(on) { sound = on; return apply(); }
/** `fn(Float32Array, sampleRate)` gets the sound, mono; null stops it. */
export function setTap(fn) { onPcm = fn; return apply(); }
/** `fn(playing)`: sound is coming in, or it has stopped to load or reconnect. */
export function onState(fn) {
  el.addEventListener('playing', () => fn(true));
  for (const type of ['loadstart', 'waiting', 'error']) el.addEventListener(type, () => { if (playing) fn(false); });
}
export const status = () => ({ webkit, sound, tap: !!onPcm, playing, time: el.currentTime, context: ctx?.state ?? 'none', side: side?.status ?? 'none' });
