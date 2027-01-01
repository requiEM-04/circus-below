// Eingabe. Handy zuerst: Stick links (schwebt unterm Daumen), rechts schauen, zwei Knöpfe. Maus und Tastatur nur zum Testen.
// Hochkant wird das Spiel gedreht gezeichnet, darum laufen alle Finger durch ort().
export const ein = { mx: 0, mz: 0, rennen: false, blickX: 0, blickY: 0, zugX: 0, zugY: 0, greift: false, greifNeu: false, kriechNeu: false, lichtNeu: false, fach: -1, an: false, hoch: false };
const $ = (id) => document.getElementById(id), finger = new Map(), R = 50, tasten = new Set(); let stick, knauf, greif, seit = 0;
export const mass = () => ein.hoch ? { b: innerHeight, h: innerWidth } : { b: innerWidth, h: innerHeight };
const ort = (t) => ein.hoch ? [t.clientY, innerWidth - t.clientX] : [t.clientX, t.clientY];
export function leeren() { finger.clear(); tasten.clear(); Object.assign(ein, { mx: 0, mz: 0, rennen: false, blickX: 0, blickY: 0, zugX: 0, zugY: 0, greift: false, greifNeu: false, kriechNeu: false, lichtNeu: false }); stick.className = ''; stick.style.transform = knauf.style.transform = ''; greif.classList.remove('an'); }
/** Der Greifknopf ist nur da, wenn es etwas zu greifen gibt */
export function greifZeigen(art, text) { text = text || { tuer: 'Tür', ding: 'Nehmen' }[art] || ''; if (greif.dataset.art === art && $('greif-text').textContent === text) return; if (!greif.dataset.art) seit = performance.now(); greif.dataset.art = art; $('greif-text').textContent = text; }

function stickSetzen(f) {
  let dx = f.x - f.x0, dy = f.y - f.y0; const L = Math.hypot(dx, dy) || 1, s = Math.min(1, Math.max(0, (L / R - .14) / .70)); ein.mx = dx / L * s; ein.mz = dy / L * s;
  // Rennen: den Stick deutlich über den Ring nach vorn schieben. Eigene Schwelle zum Zurückfallen, damit nichts flackert
  const vorn = -dy / L > .55; ein.rennen = vorn && L > R * (ein.rennen ? 1.2 : 1.5); stick.className = 'an' + (ein.rennen ? ' rennt' : '');
  const max = R * 1.75; if (L > max) { f.x0 += dx * (1 - max / L); f.y0 += dy * (1 - max / L); dx *= max / L; dy *= max / L; }
  stick.style.transform = `translate(${f.x0}px,${f.y0}px)`; knauf.style.transform = `translate(${dx}px,${dy}px)`;
}
export function eingabeStarten(leinwand, beruehrt) {
  stick = $('stick'); knauf = stick.firstElementChild; greif = $('greif'); const o = { passive: false };
  addEventListener('touchstart', (e) => {
    beruehrt(); if (!ein.an || e.target.closest('button:not(.tk)')) return; e.preventDefault();
    for (const t of e.changedTouches) {
      const [x, y] = ort(t), k = t.target.closest && t.target.closest('.tk'); let rolle = 'blick';
      // Knopf taucht unter dem Daumen auf: die ersten Augenblicke zählt die Berührung noch als Umsehen
      if (k && !(k === greif && (!greif.dataset.art || performance.now() - seit < 180))) { rolle = k.id; k.classList.add('an'); if (rolle === 'greif') { ein.greift = ein.greifNeu = true; } if (rolle === 'kriech') ein.kriechNeu = true; if (rolle === 'licht') ein.lichtNeu = true; if (k.dataset.fach) { rolle = 'fach'; ein.fach = +k.dataset.fach; } }
      else if (x < mass().b * .42 && ![...finger.values()].some((f) => f.rolle === 'stick')) rolle = 'stick';
      const f = { rolle, x, y, t: e.timeStamp, x0: Math.max(R * 1.1, x), y0: Math.min(mass().h - R * .8, y), el: k }; finger.set(t.identifier, f); if (rolle === 'stick') stickSetzen(f);
    }
  }, o);
  addEventListener('touchmove', (e) => {
    if (!ein.an) return; e.preventDefault();
    for (const t of e.changedTouches) {
      const f = finger.get(t.identifier); if (!f) continue; const [x, y] = ort(t), dx = x - f.x, dy = y - f.y, dt = Math.max(4, e.timeStamp - f.t); f.x = x; f.y = y; f.t = e.timeStamp;
      if (f.rolle === 'stick') stickSetzen(f); else if (f.rolle === 'greif') { ein.zugX += dx; ein.zugY += dy; }
      else if (f.rolle === 'blick') { const g = 1 + .8 * Math.min(1, Math.max(0, (Math.hypot(dx, dy) / dt - .5) / 1.8)); ein.blickX += dx * g; ein.blickY += dy * g; }
    }
  }, o);
  const ab = (e) => { for (const t of e.changedTouches) { const f = finger.get(t.identifier); if (!f) continue; finger.delete(t.identifier); if (e.cancelable) e.preventDefault(); if (f.el) f.el.classList.remove('an'); if (f.rolle === 'stick') { ein.mx = ein.mz = 0; ein.rennen = false; stick.className = ''; stick.style.transform = knauf.style.transform = ''; } if (f.rolle === 'greif') ein.greift = false; } };
  addEventListener('touchend', ab, o); addEventListener('touchcancel', ab, o);
  for (const n of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => e.preventDefault(), o);
  // Testen am Rechner: WASD, Umschalt = rennen, C = kriechen, linke Maustaste = greifen und ziehen
  const lauf = () => { const h = (a, b) => (tasten.has(a) ? 1 : 0) - (tasten.has(b) ? 1 : 0), x = h('KeyD', 'KeyA'), z = h('KeyS', 'KeyW'), l = Math.hypot(x, z) || 1; ein.mx = x / l; ein.mz = z / l; ein.rennen = tasten.has('ShiftLeft'); };
  addEventListener('keydown', (e) => { if (!ein.an || e.repeat) return; tasten.add(e.code); if (e.code === 'KeyC') ein.kriechNeu = true; if (e.code === 'KeyF') ein.lichtNeu = true; lauf(); });
  addEventListener('keyup', (e) => { if (tasten.delete(e.code)) lauf(); });
  leinwand.addEventListener('mousedown', () => { beruehrt(); if (!ein.an) return; if (document.pointerLockElement) ein.greift = ein.greifNeu = true; else { const p = leinwand.requestPointerLock && leinwand.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } });
  addEventListener('mouseup', () => { if (!finger.size) ein.greift = false; }); addEventListener('mousemove', (e) => { if (!ein.an || !document.pointerLockElement) return; if (ein.greift) { ein.zugX += e.movementX; ein.zugY += e.movementY; } else { ein.blickX += e.movementX * .4; ein.blickY += e.movementY * .4; } });
}
export function bildEnde() { ein.blickX = ein.blickY = ein.zugX = ein.zugY = 0; ein.greifNeu = ein.kriechNeu = ein.lichtNeu = false; ein.fach = -1; }
