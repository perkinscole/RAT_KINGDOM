// Brings the sound back after somebody has been in another app.
//
// A phone takes the sound away then, and an iPhone often doesn't give it back: it stays "interrupted", or says "running"
// while its clock stands still (webkit.org/b/263627, b/276016). So the clock is watched. Waking it up mostly helps. If it
// doesn't, the next touch makes a new one, as phones only allow that in a touch.
const TOUCHES = ['pointerup', 'touchend', 'click', 'keydown'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * now: gives the AudioContext in use, or null.
 * renew: makes a new one that now() gives from then on, and connects everything to it again. Its clock starts at 0, so
 * forget any moments noted on the old one. AudioBuffers can be used again.
 * Gives what to call on a touch in a frame of our own inside this page, as those aren't noticed here.
 */
export function keepSound(now, renew) {
  let last = -1, tries = 0, busy = false, heard = null; // heard: the one that has worked. Before that it only waits for the first touch.
  const going = (c) => c.state === 'running' && c.currentTime !== last;
  const wake = (c) => { c.resume().catch(() => {}); };
  const check = async () => {
    const c = now(); if (!c || document.hidden || busy) return;
    if (going(c)) { last = c.currentTime; tries = 0; heard = c; return; }
    if (c !== heard) return;
    busy = true; tries++;
    if (c.state === 'running') { c.suspend().catch(() => {}); await wait(250); }
    wake(c); await wait(250); busy = false;
    if (tries > 2 && navigator.userActivation?.isActive) touched(); // they touched a frame inside this page
  };
  const touched = () => {
    const c = now(); if (!c || document.hidden || going(c)) return;
    if (c !== heard || tries < 2) { wake(c); return; }
    try { renew(); } catch (e) { console.warn('No new sound', e); return; }
    const fresh = now(); last = -1; tries = 0; if (!fresh || fresh === c) return;
    wake(fresh); c.onstatechange = null; c.close().catch(() => {}); // phones allow only so many
  };
  const back = () => { const c = now(); if (document.hidden || !c) return; tries = 0; if (c.state !== 'running') wake(c); };
  setInterval(check, 700);
  for (const e of TOUCHES) addEventListener(e, touched, { capture: true, passive: true });
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', back);
  return touched;
}
