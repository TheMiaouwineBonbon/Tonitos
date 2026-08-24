// Spellaho — régie d'effets visuels légère et réutilisable.
//
// Les particules partagent un seul canvas et une seule boucle RAF. Les nœuds
// DOM servent uniquement aux éléments qui gagnent vraiment à rester du texte
// ou une forme CSS (projectile, cercle, annonce). Tout est borné et nettoyable
// d'un appel à `clear()`, notamment lors d'une revanche.

export const EFFECT_QUALITY = Object.freeze({
  low: Object.freeze({ particles: 7, maxParticles: 34, maxNodes: 12, dpr: 1, duration: 0.78 }),
  normal: Object.freeze({ particles: 13, maxParticles: 72, maxNodes: 20, dpr: 1.35, duration: 1 }),
  high: Object.freeze({ particles: 21, maxParticles: 120, maxNodes: 30, dpr: 1.7, duration: 1.08 })
});

export const ELEMENT_THEMES = Object.freeze({
  fire: Object.freeze({ primary: "#ff6b2d", secondary: "#ffd36b", shadow: "#6e160d", shape: "ember" }),
  water: Object.freeze({ primary: "#4ecbff", secondary: "#c9f5ff", shadow: "#104a91", shape: "drop" }),
  earth: Object.freeze({ primary: "#75cf68", secondary: "#d7ed82", shadow: "#51411d", shape: "leaf" }),
  light: Object.freeze({ primary: "#ffe99a", secondary: "#ffffff", shadow: "#d99b38", shape: "star" }),
  dark: Object.freeze({ primary: "#a96bff", secondary: "#e5c8ff", shadow: "#28103e", shape: "wisp" }),
  multi: Object.freeze({ primary: "#ff94dc", secondary: "#8deaff", shadow: "#6246bd", shape: "star" }),
  neutral: Object.freeze({ primary: "#d7e1ec", secondary: "#ffffff", shadow: "#596675", shape: "spark" })
});

const QUALITY_KEY = "spellaho-effect-quality";
const REDUCED_KEY = "spellaho-reduced-effects";
const QUALITY_NAMES = new Set(Object.keys(EFFECT_QUALITY));

function safeStorageGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) || "";
  } catch {
    return "";
  }
}

function safeStorageSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Navigation privée / stockage désactivé : le réglage reste en mémoire.
  }
}

export function normalizeElementFamily(value) {
  const key = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (Object.hasOwn(ELEMENT_THEMES, key)) return key;
  const familles = [
    ["rouge", "feu"],
    ["bleu", "eau"],
    ["vert", "terre", "nature"],
    ["blanc", "lumiere"],
    ["noir", "obscur"]
  ].filter((mots) => mots.some((mot) => key.includes(mot)));
  if (key.includes("multi") || (/[\/+]/.test(key) && familles.length > 1)) return "multi";
  if (key.includes("rouge") || key.includes("feu")) return "fire";
  if (key.includes("bleu") || key.includes("eau")) return "water";
  if (key.includes("vert") || key.includes("terre") || key.includes("nature")) return "earth";
  if (key.includes("blanc") || key.includes("lumiere")) return "light";
  if (key.includes("noir") || key.includes("obscur")) return "dark";
  return "neutral";
}

export function effectProfileForCard(card = {}) {
  const text = `${card.name || ""} ${card.effect || ""} ${card.ability || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const element = normalizeElementFamily(card.family || card.color || card.type);
  if (/soin|heal|gainlife|rest|regen|revigor|amour/.test(text)) return { kind: "heal", element, target: "ally" };
  if (/gel|freeze|engage|abyss|tornade/.test(text)) return { kind: "freeze", element: element === "neutral" ? "water" : element, target: "enemy" };
  if (/rean|retour|resur|zombie|squelette|esprit/.test(text)) return { kind: "resurrect", element: element === "neutral" ? "dark" : element, target: "ally" };
  if (/buff|\+|bened|confiance|bouclier|crown|couronne|limitless|assault/.test(text)) return { kind: "buff", element, target: "ally" };
  if (/draw|pioche|livre|conseil|verite|memoire/.test(text)) return { kind: "draw", element, target: "ally" };
  if (/destroy|detruit|deal|damage|inflige|blessure|assass|chute|colere|courroux|explosion|eclair|flamme|damnation|desolation|apocalypse|shot|tir/.test(text)) {
    return { kind: "projectile", element, target: "enemy" };
  }
  return { kind: "spell", element, target: "center" };
}

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function centerOf(target) {
  if (!target) return null;
  const rect = typeof target.getBoundingClientRect === "function" ? target.getBoundingClientRect() : target;
  if (!rect || finite(rect.width) <= 0 || finite(rect.height) <= 0) return null;
  return {
    x: finite(rect.left) + finite(rect.width) / 2,
    y: finite(rect.top) + finite(rect.height) / 2,
    width: finite(rect.width),
    height: finite(rect.height)
  };
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function createEffectDirector(options = {}) {
  let quality = QUALITY_NAMES.has(options.quality) ? options.quality : safeStorageGet(QUALITY_KEY) || "normal";
  if (!QUALITY_NAMES.has(quality)) quality = "normal";
  let reduced = safeStorageGet(REDUCED_KEY) === "1";
  const particles = [];
  const pool = [];
  const timers = new Set();
  const nodes = new Set();
  const touched = new Set();
  let layer = null;
  let canvas = null;
  let context = null;
  let frame = 0;
  let lastFrame = 0;
  let width = 0;
  let height = 0;
  let resizeBound = false;

  const systemReduced = () => {
    try {
      return Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    } catch {
      return false;
    }
  };

  const isReduced = () => reduced || systemReduced();
  const settings = () => EFFECT_QUALITY[quality] || EFFECT_QUALITY.normal;

  function updateDocumentState() {
    const body = globalThis.document?.body;
    if (!body) return;
    body.dataset.effectQuality = quality;
    body.classList.toggle("reduced-effects", isReduced());
  }

  function ensureLayer() {
    if (!globalThis.document?.body) return null;
    if (layer && layer.isConnected !== false) return layer;
    layer = document.querySelector("#spellaho-fx-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "spellaho-fx-layer";
      layer.className = "spellaho-fx-layer";
      layer.setAttribute("aria-hidden", "true");
      document.body.append(layer);
    }
    canvas = layer.querySelector?.("canvas") || document.createElement("canvas");
    if (!canvas.parentNode) layer.append(canvas);
    canvas.className = "spellaho-fx-canvas";
    context = typeof canvas.getContext === "function" ? canvas.getContext("2d", { alpha: true }) : null;
    resizeCanvas();
    if (!resizeBound && globalThis.addEventListener) {
      globalThis.addEventListener("resize", resizeCanvas, { passive: true });
      resizeBound = true;
    }
    return layer;
  }

  function resizeCanvas() {
    if (!canvas) return;
    width = Math.max(1, finite(globalThis.innerWidth, document?.documentElement?.clientWidth || 1));
    height = Math.max(1, finite(globalThis.innerHeight, document?.documentElement?.clientHeight || 1));
    const dpr = Math.min(settings().dpr, Math.max(1, finite(globalThis.devicePixelRatio, 1)));
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    context?.setTransform?.(dpr, 0, 0, dpr, 0, 0);
  }

  function later(callback, delay) {
    const timer = globalThis.setTimeout?.(() => {
      timers.delete(timer);
      callback();
    }, Math.max(0, delay));
    if (timer !== undefined) timers.add(timer);
    return timer;
  }

  function addNode(node) {
    if (!node || !ensureLayer()) return null;
    const max = settings().maxNodes;
    while (nodes.size >= max) {
      const oldest = nodes.values().next().value;
      oldest?.remove?.();
      nodes.delete(oldest);
    }
    layer.append(node);
    nodes.add(node);
    return node;
  }

  function retireNode(node, delay = 900) {
    later(() => {
      node?.remove?.();
      nodes.delete(node);
    }, isReduced() ? Math.min(240, delay) : delay * settings().duration);
  }

  function particleAt(x, y, spec) {
    const limit = settings().maxParticles;
    if (particles.length >= limit) {
      const retired = particles.shift();
      if (retired) pool.push(retired);
    }
    const particle = pool.pop() || {};
    Object.assign(particle, spec, { x, y, age: 0 });
    particles.push(particle);
  }

  function burst(target, { element = "neutral", count, direction = "all", intensity = 1 } = {}) {
    if (isReduced()) return;
    const point = centerOf(target);
    if (!point || !ensureLayer()) return;
    const theme = ELEMENT_THEMES[normalizeElementFamily(element)] || ELEMENT_THEMES.neutral;
    const total = Math.max(3, Math.round((count || settings().particles) * Math.max(0.55, intensity)));
    for (let index = 0; index < total; index += 1) {
      const base = direction === "up" ? -Math.PI / 2 : randomBetween(0, Math.PI * 2);
      const spread = direction === "up" ? randomBetween(-0.75, 0.75) : 0;
      const angle = base + spread;
      const speed = randomBetween(36, 118) * Math.max(0.7, intensity);
      particleAt(
        point.x + randomBetween(-point.width * 0.2, point.width * 0.2),
        point.y + randomBetween(-point.height * 0.16, point.height * 0.16),
        {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (direction === "up" ? randomBetween(18, 55) : 0),
          gravity: theme.shape === "ember" ? -14 : theme.shape === "drop" ? 76 : 28,
          life: randomBetween(0.52, 0.92),
          size: randomBetween(2.4, 6.4) * Math.max(0.75, intensity),
          rotation: randomBetween(0, Math.PI * 2),
          spin: randomBetween(-4.5, 4.5),
          color: index % 3 === 0 ? theme.secondary : theme.primary,
          shadow: theme.shadow,
          shape: theme.shape
        }
      );
    }
    startFrame();
  }

  function drawParticle(particle) {
    if (!context) return;
    const progress = particle.age / particle.life;
    const alpha = Math.max(0, Math.min(1, (1 - progress) * Math.min(1, progress * 6)));
    const size = particle.size * (1 - progress * 0.42);
    context.save();
    context.globalAlpha = alpha;
    context.translate(particle.x, particle.y);
    context.rotate(particle.rotation);
    context.fillStyle = particle.color;
    context.shadowColor = particle.shadow || particle.color;
    context.shadowBlur = size * 2;
    context.beginPath();
    if (particle.shape === "drop") {
      context.ellipse(0, 0, size * 0.58, size, 0, 0, Math.PI * 2);
    } else if (particle.shape === "leaf") {
      context.ellipse(0, 0, size, size * 0.42, 0, 0, Math.PI * 2);
    } else if (particle.shape === "star") {
      for (let i = 0; i < 8; i += 1) {
        const radius = i % 2 === 0 ? size : size * 0.28;
        const angle = -Math.PI / 2 + (i * Math.PI) / 4;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
    } else if (particle.shape === "wisp") {
      context.ellipse(0, 0, size * 1.35, size * 0.48, 0, 0, Math.PI * 2);
    } else {
      context.rect(-size / 2, -size / 2, size, size);
    }
    context.fill();
    context.restore();
  }

  function renderFrame(now) {
    frame = 0;
    if (!context || !canvas) return;
    const delta = Math.min(0.034, Math.max(0.001, (now - (lastFrame || now)) / 1000));
    lastFrame = now;
    context.clearRect(0, 0, width, height);
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.age += delta;
      if (particle.age >= particle.life) {
        particles.splice(index, 1);
        pool.push(particle);
        continue;
      }
      particle.vy += particle.gravity * delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.rotation += particle.spin * delta;
      drawParticle(particle);
    }
    if (particles.length > 0) startFrame();
    else lastFrame = 0;
  }

  function startFrame() {
    if (frame || !context || !globalThis.requestAnimationFrame) return;
    frame = globalThis.requestAnimationFrame(renderFrame);
  }

  function pulse(target, kind = "impact", important = false) {
    if (!target?.classList) return;
    const className = `fx-${kind}`;
    target.classList.remove(className, "fx-impact-strong");
    // Rejoue correctement la même réaction sur deux dégâts successifs.
    void target.offsetWidth;
    target.classList.add(className);
    if (important && kind === "impact") target.classList.add("fx-impact-strong");
    touched.add(target);
    later(() => {
      target.classList?.remove(className, "fx-impact-strong");
      touched.delete(target);
    }, isReduced() ? 170 : 520);
  }

  function floatingText(target, text, kind = "neutral", important = false) {
    if (!text || !globalThis.document) return;
    const point = centerOf(target);
    if (!point || !ensureLayer()) return;
    const node = document.createElement("span");
    node.className = `fx-floating-text is-${kind}${important ? " is-heavy" : ""}`;
    node.textContent = String(text);
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    addNode(node);
    retireNode(node, 920);
  }

  function ring(target, element = "neutral", important = false) {
    if (isReduced() || !globalThis.document) return;
    const point = centerOf(target);
    if (!point || !ensureLayer()) return;
    const theme = ELEMENT_THEMES[normalizeElementFamily(element)] || ELEMENT_THEMES.neutral;
    const node = document.createElement("i");
    node.className = `fx-magic-ring${important ? " is-important" : ""}`;
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    node.style.width = `${Math.max(54, point.width * (important ? 1.35 : 1.05))}px`;
    node.style.height = `${Math.max(54, point.height * (important ? 0.82 : 0.68))}px`;
    node.style.setProperty("--fx-primary", theme.primary);
    node.style.setProperty("--fx-secondary", theme.secondary);
    addNode(node);
    retireNode(node, important ? 1080 : 760);
  }

  function daemonDeath(target) {
    pulse(target, "daemon-death", true);
    ring(target, "water", true);
    burst(target, { element: "water", intensity: 1.9 });
    if (isReduced() || !globalThis.document) return;

    const point = centerOf(target);
    if (!point || !ensureLayer()) return;
    const cloud = document.createElement("span");
    cloud.className = "fx-daemon-smoke-cloud";
    cloud.style.left = `${point.x}px`;
    cloud.style.top = `${point.y}px`;
    cloud.style.width = `${Math.max(64, point.width * 1.2)}px`;
    cloud.style.height = `${Math.max(84, point.height * 1.08)}px`;
    for (let index = 0; index < 8; index += 1) {
      const smoke = document.createElement("i");
      smoke.className = "fx-daemon-smoke";
      smoke.style.setProperty("--smoke-x", `${(index - 3.5) * 9 + (index % 2 ? 6 : -4)}px`);
      smoke.style.setProperty("--smoke-y", `${-52 - (index % 3) * 18}px`);
      smoke.style.setProperty("--smoke-delay", `${index * 42}ms`);
      smoke.style.setProperty("--smoke-scale", String(0.72 + (index % 4) * 0.16));
      cloud.append(smoke);
    }
    addNode(cloud);
    retireNode(cloud, 1250);
  }

  function projectile(source, target, element = "neutral", important = false, onImpact) {
    const from = centerOf(source);
    const to = centerOf(target);
    if (!from || !to || isReduced() || !globalThis.document || !ensureLayer()) {
      onImpact?.();
      return;
    }
    const theme = ELEMENT_THEMES[normalizeElementFamily(element)] || ELEMENT_THEMES.neutral;
    const node = document.createElement("i");
    node.className = `fx-projectile${important ? " is-important" : ""}`;
    node.style.left = `${from.x}px`;
    node.style.top = `${from.y}px`;
    node.style.setProperty("--fx-x", `${to.x - from.x}px`);
    node.style.setProperty("--fx-y", `${to.y - from.y}px`);
    node.style.setProperty("--fx-primary", theme.primary);
    node.style.setProperty("--fx-secondary", theme.secondary);
    addNode(node);
    const duration = (important ? 520 : 390) * settings().duration;
    later(() => {
      node.remove?.();
      nodes.delete(node);
      burst(target, { element, intensity: important ? 1.55 : 1.05 });
      ring(target, element, important);
      onImpact?.();
    }, duration);
  }

  function announce(text, {
    kind = "turn",
    element = "light",
    image = "",
    x = 50,
    y = 42,
    scale = 1
  } = {}) {
    if (!text || !globalThis.document || !ensureLayer()) return;
    const theme = ELEMENT_THEMES[normalizeElementFamily(element)] || ELEMENT_THEMES.light;
    const node = document.createElement("strong");
    node.className = `fx-announcement is-${kind}`;
    if (image && kind === "turn") {
      node.classList.add("has-artwork");
      const artwork = document.createElement("span");
      artwork.className = "fx-announcement-art";
      artwork.setAttribute("aria-hidden", "true");
      artwork.style.setProperty(
        "--announcement-art",
        `url("${encodeURI(String(image).replaceAll('"', '').replaceAll('\\', '/'))}")`
      );
      artwork.style.setProperty("--announcement-art-x", `${x}%`);
      artwork.style.setProperty("--announcement-art-y", `${y}%`);
      artwork.style.setProperty("--announcement-art-scale", String(scale));
      node.append(artwork);
      const label = document.createElement("span");
      label.className = "fx-announcement-label";
      label.textContent = String(text);
      node.append(label);
    } else {
      node.textContent = String(text);
    }
    node.style.setProperty("--fx-primary", theme.primary);
    node.style.setProperty("--fx-secondary", theme.secondary);
    addNode(node);
    retireNode(node, kind === "victory" || kind === "defeat" ? 1800 : 980);
  }

  function play(name, options = {}) {
    const target = options.target;
    const source = options.source;
    const element = normalizeElementFamily(options.element);
    const important = Boolean(options.important || options.intensity > 1.25);
    const text = options.text;

    if (name === "turn") {
      announce(text || "VOTRE TOUR", {
        kind: "turn",
        element,
        image: options.image,
        x: options.x,
        y: options.y,
        scale: options.scale
      });
      return;
    }
    if (name === "victory" || name === "defeat") {
      announce(text || (name === "victory" ? "VICTOIRE" : "DÉFAITE"), { kind: name, element: name === "victory" ? "light" : "dark" });
      ring(target, name === "victory" ? "light" : "dark", true);
      burst(target, { element: name === "victory" ? "light" : "dark", intensity: 1.8 });
      return;
    }
    if (name === "projectile" || name === "spell") {
      projectile(source || target, target, element, important, () => pulse(target, "impact", important));
      if (text) later(() => floatingText(target, text, options.textKind || "damage", important), 300);
      return;
    }
    if (name === "summon" || name === "resurrect" || name === "land") {
      ring(target, name === "resurrect" ? "dark" : element, important);
      burst(target, { element: name === "resurrect" ? "dark" : element, direction: "up", intensity: important ? 1.65 : 1 });
      pulse(target, name === "land" ? "mana" : "summon");
      if (text) floatingText(target, text, name === "resurrect" ? "dark" : "buff");
      return;
    }
    if (name === "daemon-death") {
      daemonDeath(target);
      return;
    }
    if (name === "damage" || name === "impact" || name === "death") {
      pulse(target, name === "death" ? "death" : "impact", important);
      burst(target, { element: name === "damage" ? (options.element || "fire") : element, intensity: important ? 1.45 : 0.9 });
      if (text) floatingText(target, text, "damage", important);
      return;
    }
    if (name === "heal" || name === "buff" || name === "mana-gain" || name === "mana-spend") {
      const kind = name.startsWith("mana") ? "mana" : name;
      pulse(target, kind);
      burst(target, { element: name === "heal" ? "light" : element, direction: "up", intensity: 0.8 });
      if (text) floatingText(target, text, kind === "mana-spend" ? "mana" : kind);
      return;
    }
    if (name === "freeze" || name === "debuff") {
      pulse(target, name);
      burst(target, { element: name === "freeze" ? "water" : element, intensity: 0.75 });
      if (text) floatingText(target, text, name);
      return;
    }
    ring(target, element, important);
    burst(target, { element, intensity: important ? 1.4 : 0.8 });
    if (text) floatingText(target, text, options.textKind || "neutral");
  }

  function clear() {
    for (const timer of timers) globalThis.clearTimeout?.(timer);
    timers.clear();
    if (frame) globalThis.cancelAnimationFrame?.(frame);
    frame = 0;
    lastFrame = 0;
    particles.splice(0, particles.length).forEach((particle) => pool.push(particle));
    context?.clearRect?.(0, 0, width, height);
    for (const node of nodes) node.remove?.();
    nodes.clear();
    for (const target of touched) {
      target.classList?.remove("fx-impact", "fx-impact-strong", "fx-heal", "fx-buff", "fx-debuff", "fx-freeze", "fx-death", "fx-daemon-death", "fx-mana", "fx-summon");
    }
    touched.clear();
  }

  function setQuality(next) {
    if (!QUALITY_NAMES.has(next)) return quality;
    quality = next;
    safeStorageSet(QUALITY_KEY, quality);
    updateDocumentState();
    resizeCanvas();
    while (particles.length > settings().maxParticles) pool.push(particles.shift());
    return quality;
  }

  function setReduced(flag) {
    reduced = Boolean(flag);
    safeStorageSet(REDUCED_KEY, reduced ? "1" : "0");
    updateDocumentState();
    if (isReduced()) clear();
    return reduced;
  }

  updateDocumentState();
  return Object.freeze({
    play,
    clear,
    announce,
    burst,
    floatingText,
    pulse,
    setQuality,
    setReduced,
    isReduced,
    get quality() { return quality; },
    get reduced() { return reduced; },
    stats: () => ({ quality, reduced: isReduced(), particles: particles.length, nodes: nodes.size, timers: timers.size })
  });
}
