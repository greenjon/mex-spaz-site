// The header's Audio and Video buttons: SPAZ Radio, and Liquid LSD's visuals in place of the background picture.
// Each works without the other; Video alone listens to the stream silently.
import { setSound, setTap, onState } from './radio.js';
import { createVisuals } from './visuals.js';
import './lang.js';

const READY_MS = 30000;   // no picture by then (spaz.org down, say): give up and keep the background picture
const audio = document.getElementById('audio');
const video = document.getElementById('video');
const isOn = (b) => b.getAttribute('aria-pressed') === 'true';
const press = (b, on) => b.setAttribute('aria-pressed', on);
const busy = (b, on) => b.classList.toggle('busy', on);

// --- Audio ---
onState((playing) => busy(audio, isOn(audio) && !playing));
audio.addEventListener('click', () => {
  const on = !isOn(audio);
  press(audio, on);
  if (!on) busy(audio, false);
  // Only a refusal by the browser turns it off again: a stream that is down is retried (radio.js).
  setSound(on).catch((err) => { if (err?.name === 'NotAllowedError') { press(audio, false); busy(audio, false); setSound(false); } });
});

// --- Video ---
let ready = false;
let timer = 0;
const visuals = createVisuals(document.getElementById('visuals'), {
  ready() { ready = true; clearTimeout(timer); show(); },
  failed(reason) { console.warn('[video]', reason); fail(); },
});
const show = () => {
  const on = ready && isOn(video);
  document.body.classList.toggle('video-on', on);
  busy(video, isOn(video) && !ready);
};
function run(on) {
  if (on) visuals.start(); else visuals.stop();
  setTap(on ? visuals.feed : null).catch(() => {});   // the visuals still move without the sound
}
function fail() {
  clearTimeout(timer);
  press(video, false);
  ready = false;
  setTap(null);
  visuals.remove();
  show();
}
video.addEventListener('click', () => {
  const on = !isOn(video);
  press(video, on);
  run(on);
  clearTimeout(timer);
  if (on && !ready) timer = setTimeout(() => { console.warn('[video] no answer'); fail(); }, READY_MS);
  show();
});
// Hidden, the visuals rest, and so does the stream unless it is being listened to.
document.addEventListener('visibilitychange', () => { if (isOn(video) && ready) run(!document.hidden); });

document.getElementById('switches').hidden = false;   // they do nothing without this script
