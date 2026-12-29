// Saving. Everything lives in localStorage on the device.
const PRE = 'words:';
const memory = {};
export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PRE + key);
    return raw == null ? memory[key] ?? fallback : JSON.parse(raw);
  } catch { return memory[key] ?? fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(PRE + key, JSON.stringify(value)); return true; }
  catch { memory[key] = value; return false; }
}
const KEYS = ['settings', 'games', 'records', 'daily', 'badges', 'prefs', 'replays', 'coach', 'bosses', 'ghosts'];
export const exportAll = () => ({ app: 'searchforwords', v: 1, data: Object.fromEntries(KEYS.map((k) => [k, load(k, null)])) });
export function importAll(obj) {
  if (obj?.app !== 'searchforwords' || !obj.data || typeof obj.data !== 'object') return false;
  for (const k of KEYS) if (obj.data[k] != null) save(k, obj.data[k]);
  return true;
}
export function wipe() {
  for (const k of [...KEYS, 'installAsked']) { delete memory[k]; try { localStorage.removeItem(PRE + k); } catch {} }
}

export const DEFAULTS = {
  errors: 'count', limit: 0, near: true, spotDefault: false,
  pen: 'fill', ink: 'bright', rainbow: true, fade: false, got: 'strike', order: 'az',
  timer: true, ghost: true, confetti: 'paper', haptics: true, awake: true, sounds: true,
  theme: 'auto', accent: 'green', letters: 'normal', lower: false, motion: true,
};
