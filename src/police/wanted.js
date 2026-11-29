import { CFG } from '../config.js';

// Fahndungssystem: ein Hitze-Wert, der nur steigt. Die Stufe ergibt sich aus Schwellwerten.
export function createWanted(onLevelUp) {
  const W = CFG.wanted;
  let heat = 0, level = 0;

  function check() {
    while (level + 1 < W.levels.length && heat >= W.levels[level + 1].heat) {
      level++;
      onLevelUp(level);
    }
  }

  return {
    reset() { heat = 0; level = 0; },
    update(dt) { heat += W.perSecond * dt; check(); },
    add(amount) { heat += amount; check(); },
    get heat() { return heat; },
    get level() { return level; },                 // 0-basiert (Anzeige: level + 1)
    get cfg() { return W.levels[level]; },
    // Fortschritt zur nächsten Stufe (0 … 1), 1 auf der höchsten Stufe
    get progress() {
      const next = W.levels[level + 1];
      if (!next) return 1;
      const cur = W.levels[level].heat;
      return Math.min(1, (heat - cur) / (next.heat - cur));
    },
    get maxLevel() { return W.levels.length; },
  };
}
