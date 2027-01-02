/* Pausa entre series. Para que se vea y se maneje con el celular bloqueado, suena como si fuera un audio:
   silencio durante la pausa y una alarma al final. Así el teléfono muestra sus controles y no la duerme. */
import { clock } from './gym-model.js';
export const PAUSES = [60, 90, 120, 180];
export const pauseName = n => n % 60 === 0 && n > 60 ? `${n / 60} min` : n <= 90 ? `${n} s` : clock(n);
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const longer = n => PAUSES.find(x => x > n) || PAUSES[0], shorter = n => [...PAUSES].reverse().find(x => x < n) || PAUSES.at(-1);
const RATE = 8000, ALARM = 4, LONG = 900;
export function track(n) {
  const len = (n + ALARM) * RATE, b = new Uint8Array(44 + len).fill(128), v = new DataView(b.buffer), txt = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  txt(0, 'RIFF'); v.setUint32(4, 36 + len, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, 'data'); v.setUint32(40, len, true);
  for (let i = 0; i < ALARM * RATE; i++) { const t = i / RATE % 1; if (t < 0.6 && t % 0.2 < 0.13) b[44 + n * RATE + i] = 128 + Math.round(100 * Math.sin(2 * Math.PI * 1000 * i / RATE)); }
  return b;
}
export function createPause({ St, info, paint }) {
  const P = { end: 0, span: 0, over: false };
  const ms = navigator.mediaSession;
  let timer = null, el = null, url = '', loud = false, ctx = null, awake = null;
  P.left = () => Math.max(0, Math.ceil((P.end - Date.now()) / 1000));
  P.mode = () => St.pref('pausaModo') || 'audio';
  P.last = () => St.pref('pausa') || 90;
  const registration = async () => { try { return await navigator.serviceWorker?.getRegistration(); } catch { return null; } };
  const unnotify = async () => (await (await registration())?.getNotifications?.({ tag: 'pausa' }))?.forEach(n => n.close());
  function label(title, artist) {
    if (!ms || !globalThis.MediaMetadata) return;
    ms.metadata = new MediaMetadata({ title, artist, album: 'Gym', artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
  }
  const on = (k, f) => { try { ms?.setActionHandler(k, f); } catch { /* ese control no existe en este teléfono */ } };
  function silence(forget) {
    loud = false; el?.pause(); if (!forget || !el) return;
    el.removeAttribute('src'); el.load(); if (url) URL.revokeObjectURL(url); url = '';
    if (ms) { ms.metadata = null; ms.playbackState = 'none'; } ['play', 'pause', 'stop', 'nexttrack', 'previoustrack'].forEach(k => on(k, null));
  }
  function play(n) {
    el ??= Object.assign(new Audio(), { preload: 'auto', onplaying: () => { loud = true; }, ontimeupdate: () => check() });
    const old = url; url = URL.createObjectURL(new Blob([track(n)], { type: 'audio/wav' })); el.src = url; if (old) URL.revokeObjectURL(old);
    el.play().catch(() => { loud = false; });
    label(`Pausa ${pauseName(P.span)}`, info()); if (ms) ms.playbackState = 'playing';
    try { ms?.setPositionState({ duration: n, position: 0, playbackRate: 1 }); } catch { /* opcional */ }
    on('play', () => P.start(P.span)); on('pause', () => P.stop(true)); on('stop', () => P.stop(true));
    on('nexttrack', () => P.start(longer(P.span))); on('previoustrack', () => P.start(shorter(P.span)));
  }
  function beep() {
    if (!ctx) return;
    for (const k of [0, 0.35, 0.7]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + k; o.frequency.value = 880; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.27); }
  }
  async function notify() {
    if (!document.hidden || globalThis.Notification?.permission !== 'granted') return;
    const n = P.span, m = longer(n);
    (await registration())?.showNotification('¡A la próxima serie!', { body: info(), tag: 'pausa', renotify: true, icon: 'icon-180.png', vibrate: [400, 150, 400, 150, 600], data: { n }, actions: [{ action: String(n), title: `Repetir ${pauseName(n)}` }, { action: String(m), title: pauseName(m) }] }).catch(() => {});
  }
  const release = () => { awake?.then(w => w?.release()).catch(() => {}); awake = null; };
  function check() {
    if (!P.end) return; if (P.left()) return paint();
    clearInterval(timer); P.end = 0; P.over = true; release(); navigator.vibrate?.([400, 150, 400, 150, 600]); if (!loud) beep(); notify();
    if (ms?.metadata) label('¡A la próxima serie!', `Play: repetir · Siguiente: ${pauseName(longer(P.span))}`);
    paint(true);
  }
  P.start = n => {
    P.span = n; P.end = Date.now() + n * 1000; P.over = false; St.pref('pausa', n); clearInterval(timer); timer = setInterval(check, 250); unnotify();
    try { ctx ??= new AudioContext(); ctx.resume(); } catch { /* sin sonido, igual se ve */ }
    awake ??= navigator.wakeLock?.request('screen').catch(() => null); // la pantalla no se apaga sola durante la pausa
    const mode = P.mode(); loud = false;
    if (mode === 'audio' && n <= LONG) play(n); else silence(true);
    if (mode === 'atajo' && isApple && !document.hidden) location.href = `shortcuts://run-shortcut?name=Pausa&input=text&text=${n}`;
    paint(true);
  };
  P.stop = keep => { clearInterval(timer); P.end = 0; P.over = false; release(); silence(!keep); if (keep) { label('Pausa detenida', 'Play: empezar de nuevo'); if (ms) ms.playbackState = 'paused'; } unnotify(); paint(true); };
  P.add = n => { const left = Math.max(1, P.left() + n); P.end = Date.now() + left * 1000; if (P.mode() === 'audio' && left <= LONG) play(left); paint(); };
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.pausa) P.start(e.data.pausa); });
  return P;
}
