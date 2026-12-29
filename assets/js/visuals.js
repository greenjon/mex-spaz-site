// Liquid LSD's visuals (SPAZ TV, picture only) in an iframe. It answers over postMessage: see liquid-lsd's
// web/embedbridge.js for the messages. The iframe is kept, paused, while it is not wanted.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const TV = local ? `http://${location.hostname}:8765/index.html` : 'https://spaz.org/tv/';
const ORIGIN = new URL(TV).origin;

const STALE_MS = 45000;   // loading for this long with no picture: probably failed, so a click starts over

/** `on` may have ready(), failed(reason) and audio(running). */
export function createVisuals(holder, on = {}) {
  let frame = null, ready = false, wanted = false, since = 0;
  const send = (type, extra, transfer = []) => frame?.contentWindow?.postMessage({ lsd: type, ...extra }, ORIGIN, transfer);
  window.addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== ORIGIN) return;
    const { lsd, reason, running } = e.data ?? {};
    if (lsd === 'ready') { ready = true; on.ready?.(); }
    else if (lsd === 'failed') { ready = false; on.failed?.(reason); }
    else if (lsd === 'audio') on.audio?.(running);
  });
  function load() {
    if (frame) return;
    since = performance.now();
    frame = document.createElement('iframe');
    frame.src = `${TV}?embed`;
    frame.allow = 'autoplay';   // lets a click on this page start its (silent) audio analysis
    frame.title = 'Liquid LSD';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.addEventListener('load', () => {
      send('hello');
      send('option', { name: 'flashes', value: false });
      if (!wanted) send('pause');
    });
    holder.append(frame);
  }
  function unload() { frame?.remove(); frame = null; ready = false; }
  return {
    /** Loads it ahead of time, paused. */
    load,
    start() {
      wanted = true;
      if (frame && !ready && performance.now() - since > STALE_MS) unload();
      if (frame) send('resume'); else load();
    },
    stop() { wanted = false; send('pause'); },
    /** After a failure: the next start() loads it afresh. */
    remove() { wanted = false; unload(); },
    feed(pcm, rate) { if (ready) send('feed', { pcm, rate }, [pcm.buffer]); },
  };
}
