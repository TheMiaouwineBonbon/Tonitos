// ============================================================================
// Spellaho : INFINITY — Générateur aléatoire déterministe (Mulberry32)
// ----------------------------------------------------------------------------
// Aucun Math.random() dans le moteur : chaque partie est entièrement
// reproductible à partir de sa graine (replay, débogage, défi quotidien,
// équité serveur autoritaire).
// ============================================================================

export function hashSeed(input) {
  if (typeof input === "number" && Number.isFinite(input)) {
    return (Math.trunc(input) >>> 0) || 0x9e3779b9;
  }
  const text = String(input ?? "spellaho-infinity");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h || 0x9e3779b9;
}

export function createRng(seed = 20260907) {
  let state = hashSeed(seed);
  let calls = 0;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    calls += 1;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextInt(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  }

  function flipCoin() {
    return next() < 0.5;
  }

  function pick(array) {
    if (!Array.isArray(array) || array.length === 0) return null;
    return array[Math.floor(next() * array.length)];
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function snapshot() {
    return { state, calls };
  }

  function restore(snap) {
    if (!snap || typeof snap.state !== "number") return;
    state = snap.state >>> 0;
    calls = Number(snap.calls || 0);
  }

  return {
    next,
    nextInt,
    flipCoin,
    pick,
    shuffle,
    snapshot,
    restore,
    getState: () => state,
    getCalls: () => calls
  };
}
