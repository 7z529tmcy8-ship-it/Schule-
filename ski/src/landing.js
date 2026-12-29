// Landebewertung: Ursache eines Sturzes aus den Messwerten der Landung bestimmen (ohne Grafik, in Node testbar).
// Ändert keine Schwellen: Ob gestürzt wird, entscheidet weiter player.js. Hier wird nur die ausschlaggebende Ursache benannt.
const TAU = Math.PI * 2;
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };

/** Texte für die Rückmeldung. title = große Zeile, detail = kleine Erklärung darunter. */
export const LANDING = {
  perfekt: { title: 'Perfekte Landung', cls: 'good' },
  sauber: { title: 'Saubere Landung', cls: 'ok' },
  unsicher: { title: 'Wackelige Landung', cls: 'warn' },
  unterdreht: { title: 'Unterdreht', detail: 'Drehung nicht zu Ende gebracht' },
  ueberdreht: { title: 'Überdreht', detail: 'Zu weit gedreht' },
  verkanten: { title: 'Verkanten', detail: 'Board quer zur Fahrtrichtung aufgesetzt' },
  spitze: { title: 'Spitze eingegraben', detail: 'Boardspitze zuerst im Sand' },
  heck: { title: 'Hecklandung', detail: 'Boardende zuerst im Sand' },
  koerper: { title: 'Harte Bruchlandung', detail: 'Auf dem Körper gelandet' },
  hart: { title: 'Harte Landung', detail: 'Aus großer Höhe, kurz in die Knie', cls: 'warn' },
  kollision: { title: 'Kollision', detail: 'Hindernis getroffen' },
  wasser: { title: 'Ins Wasser', detail: 'Kein Sand mehr unter dem Board' },
  pose: { title: 'Abgeworfen', detail: 'Hände und Füße nicht rechtzeitig zurück an die Maschine' },
};

/**
 * Messwerte (alle aus player.js land()):
 *  flip, spin   – gesamte Salto- bzw. Drehbewegung in der Luft (rad, mit Vorzeichen; flip > 0 = Spitze nach oben/Backflip)
 *  dYaw         – Boardrichtung minus Fahrtrichtung entlang des Hangs (rad)
 *  slopePitch   – Hangneigung in Fahrtrichtung (rad, < 0 = bergab)
 *  rot          – Drehtempo beim Aufsetzen (|spinVel| + |flipVel|)
 *  vn           – Aufprall senkrecht zum Hang (m/s), nur zur Info: entscheidet nicht über den Sturz
 *  slow         – zu langsam, um quer zu verkanten (wie in player.js)
 * Gibt den Schlüssel der ausschlaggebenden Ursache zurück.
 */
export function crashCause(m) {
  const fr = ((m.flip % TAU) + TAU) % TAU, flipErr = fr > Math.PI ? TAU - fr : fr;
  const res = wrap(m.dYaw - Math.round(m.dYaw / Math.PI) * Math.PI), yawErr = Math.abs(res);
  // dieselben Anteile wie die Fehlerformel in player.js
  // Der Aufprall (vn) zählt nicht mehr: gestürzt wird nur durch schiefe Stellung oder zu schnelle Drehung
  const flipT = flipErr / 0.95, yawT = m.slow ? 0 : yawErr;
  if (Math.max(flipT, yawT) < 0.8) return Math.abs(m.flip) > Math.abs(m.spin) * 0.5 ? flipDir(m) : spinDir(m, res);
  if (flipT >= yawT) {
    if (flipErr > 2.1) return 'koerper';                       // fast kopfüber: Rücken oder Bauch zuerst
    if (Math.abs(m.flip) >= Math.PI * 0.75) return flipDir(m);  // echter Salto versucht
    const rel = wrap(m.flip) - (m.slopePitch ?? 0);             // Board gegen den Hang gekippt
    return rel > 0 ? 'heck' : 'spitze';
  }
  if (Math.abs(m.spin) >= Math.PI / 2) return spinDir(m, res);
  return 'verkanten';
}
function flipDir(m) {
  const sd = Math.sign(m.flip) || 1, target = sd * Math.max(1, Math.round(Math.abs(m.flip) / TAU)) * TAU;
  return (m.flip - target) * sd > 0 ? 'ueberdreht' : 'unterdreht';
}
function spinDir(m, res) {
  const sd = Math.sign(m.spin) || 1;
  return res * sd > 0 ? 'ueberdreht' : 'unterdreht';
}
