// Liquid LSD's visuals (SPAZ TV, picture only) in an iframe. It answers over postMessage: see liquid-lsd's
// web/embedbridge.js for the messages. The iframe is made on first use and then kept, paused.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const TV = local ? `http://${location.hostname}:8765/index.html` : 'https://spaz.org/tv/';
const ORIGIN = new URL(TV).origin;

/** `on` may have ready(), failed(reason) and audio(running). */
export function createVisuals(holder, on = {}) {
  let frame = null, ready = false;
  const send = (type, extra, transfer = []) => frame?.contentWindow?.postMessage({ lsd: type, ...extra }, ORIGIN, transfer);
  window.addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== ORIGIN) return;
    const { lsd, reason, running } = e.data ?? {};
    if (lsd === 'ready') { ready = true; on.ready?.(); }
    else if (lsd === 'failed') { ready = false; on.failed?.(reason); }
    else if (lsd === 'audio') on.audio?.(running);
  });
  return {
    start() {
      if (frame) { send('resume'); return; }
      frame = document.createElement('iframe');
      frame.src = `${TV}?embed`;
      frame.allow = 'autoplay';   // lets the click on this page start its (silent) audio analysis
      frame.title = 'Liquid LSD';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.addEventListener('load', () => { send('hello'); send('option', { name: 'flashes', value: false }); });
      holder.append(frame);
    },
    stop() { send('pause'); },
    /** After a failure: the next start() loads it afresh. */
    remove() { frame?.remove(); frame = null; ready = false; },
    feed(pcm, rate) { if (ready) send('feed', { pcm, rate }, [pcm.buffer]); },
  };
}
