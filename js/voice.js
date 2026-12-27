/* Dictado: convierte la voz en texto con el reconocimiento del navegador y lo escribe en el cuadro elegido. */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canDictate = !!Rec;
/* no se dicta en contraseñas, números ni fechas */
export const isTextBox = el => !!el?.matches?.('textarea,input:not([type]),input[type=text],input[type=search]') && !el.readOnly && !el.disabled && !/decimal|numeric/.test(el.inputMode);
const ERRORS = {
  'not-allowed': 'El micrófono está bloqueado. Dale permiso a esta página en los ajustes del navegador.',
  'service-not-allowed': 'Este navegador no permite dictar en esta página.',
  'audio-capture': 'No encontré un micrófono.', network: 'Para dictar hace falta conexión a internet.', 'no-speech': 'No escuché nada. Probá de nuevo.'
};
let now = null;
export const dictating = () => now?.el || null;
export const stopDictation = () => now?.rec.stop();
export function cancelDictation() { if (now) { now.cancelled = true; now.rec.abort(); } }

/* une lo dictado con lo que ya estaba escrito, respetando espacios y mayúsculas */
export function weave(before, said, after, single) {
  said = said.replace(/\s+/g, ' ').trim(); if (single) said = said.replace(/[.。]$/, '');
  if (!said) return before + after;
  const start = !before.trim() || /[.!?\n]\s*$/.test(before);
  said = start ? said[0].toUpperCase() + said.slice(1) : said;
  return before + (before && !/\s$/.test(before) ? ' ' : '') + said + (after && !/^[\s.,;:!?]/.test(after) ? ' ' : '') + after;
}
/* onEnd recibe { said, error } */
export function dictate(el, onEnd) {
  cancelDictation();
  const rec = new Rec(), single = el.tagName === 'INPUT', at = el === document.activeElement ? el.selectionStart : el.value.length, to = el === document.activeElement ? el.selectionEnd : at;
  const before = el.value.slice(0, at), after = el.value.slice(to), me = now = { el, rec, cancelled: false }; let said = '', error = '';
  rec.lang = 'es-AR'; rec.interimResults = true; rec.continuous = !single;
  rec.onresult = e => {
    if (me.cancelled) return;
    said = [...e.results].map(r => r[0].transcript.trim()).join(' ');
    el.value = weave(before, said, after, single).slice(0, el.maxLength > 0 ? el.maxLength : undefined);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rec.onerror = e => { if (e.error !== 'aborted') error = ERRORS[e.error] || 'No pude dictar. Probá de nuevo.'; };
  rec.onend = () => { if (now === me) now = null; if (!me.cancelled && said) el.dispatchEvent(new Event('change', { bubbles: true })); onEnd({ said: me.cancelled ? '' : said, error: me.cancelled ? '' : error }); };
  try { rec.start(); } catch { now = null; onEnd({ said: '', error: ERRORS['service-not-allowed'] }); }
}
