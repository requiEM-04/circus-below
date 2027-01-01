const SCHLUESSEL = 'circus-below.einstellungen', ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const E = { empf: 1, blitze: ruhig ? 'gedaempft' : 'voll', wackeln: ruhig ? 'halb' : 'voll', ton: .8, hell: 1, gegner: 'normal', schwer: 'normal', laufen: 1 };
try { const s = JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}'); for (const k in E) if (typeof s[k] === typeof E[k]) E[k] = s[k]; } catch (_) { /* ohne Speicher geht es auch */ }
export function speichern() { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(E)); } catch (_) { /* egal */ } }
export const wackel = () => ({ voll: 1, halb: .45, aus: 0 }[E.wackeln]);
