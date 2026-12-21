import {miniature} from './mini.mjs';
// ============================================================================
// Spellaho : INFINITY — Sanctuaire des Invocations & Aperçu des Gains Premium
// ----------------------------------------------------------------------------
// Portails runiques, rituel d'invocation cinématique (vortex, anneaux, burst
// de rareté, cartes retournables en 3D + « Tout révéler ») et aperçu enrichi
// des gains avec probabilités interactives, progression et fiches détaillées.
// ============================================================================

import {
  PORTALS,
  nextPullRates,
  performSummon,
  wishCost,
  redeem,
  RARITY_BY_ID,
  classifyCardRarity
} from "../engine/summoning.mjs";
import { COLOR_META } from "../engine/mana.mjs";
import { enlargeCard, escapeHtml as esc } from "./card-view.mjs";
import { audio } from "./audio.mjs";
import { fx } from "./fx.mjs";

const CURRENCY_META = {
  or: { label: "Or", dot: "#ffd47a" },
  cristaux: { label: "Cristaux", dot: "#66d9ff" },
  fragments: { label: "Fragments", dot: "#d99bff" }
};

const PORTAL_SUBTITLES = {
  richesses: "Créatures, sorts, artefacts et terrains de toutes les énergies d’Aetheria",
  dieux: "Formes terrestres et avatars divins primordiaux — taux célestes garantis",
  champions: "Héros légendaires et entités mythiques exclusivement",
  creatures: "Créatures d’élite de rareté Rare à Mythique pour forger tes armées",
  compagnons: "Catalogue complet d’Aetheria ouvert grâce aux Fragments de victoire"
};

const PORTAL_BADGES = {
  richesses: "Catalogue complet",
  dieux: "Divin & Légendaire",
  champions: "Mythique & Légendaire",
  creatures: "Rare à Mythique",
  compagnons: "Fragments en ligne"
};

const RARITY_FLAIR = {
  commune: { title: "APPEL D’AETHERIA", subtitle: "Les runes répondent à ton appel" },
  "peu-commune": { title: "ÉVEIL D’ÉMERAUDE", subtitle: "Une énergie vive traverse le sanctuaire" },
  rare: { title: "ONDE ARCANIQUE", subtitle: "Un artefact ou champion rare se matérialise" },
  epique: { title: "ÉCLAIR D’AMÉTHYSTE", subtitle: "Les chaînes du grimoire cèdent sous la puissance" },
  legendaire: { title: "ÉCLAT LÉGENDAIRE", subtitle: "Les runes s’embrasent d’or solaire !" },
  mythique: { title: "FRACTURE MYTHIQUE", subtitle: "Le voile dimensionnel se déchire !" },
  divine: { title: "DESCENTE DIVINE", subtitle: "Une divinité d’Aetheria répond à l’invocation !" }
};

const RARITY_FX_ELEMENT = {
  commune: "neutral",
  "peu-commune": "earth",
  rare: "water",
  epique: "dark",
  legendaire: "light",
  mythique: "fire",
  divine: "light"
};

const PRISM_LIGHTNING = ["#fff2b2", "#52d6ff", "#d07eff", "#ff5b66", "#55f29d"];

function drawLightningBolt(ctx, x1, y1, x2, y2, color, width = 2.6, depth = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) return;
  const segments = Math.max(5, Math.min(14, Math.floor(dist / 22)));
  const pts = [{ x: x1, y: y1 }];
  const nx = -dy / dist;
  const ny = dx / dist;
  for (let i = 1; i < segments; i += 1) {
    const t = i / segments;
    const jitter = (Math.random() - 0.5) * dist * (depth ? 0.14 : 0.22) * Math.sin(Math.PI * t);
    pts.push({ x: x1 + dx * t + nx * jitter, y: y1 + dy * t + ny * jitter });
  }
  pts.push({ x: x2, y: y2 });

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = depth ? 10 : 18;
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2.1;
  trace();
  ctx.stroke();

  ctx.shadowBlur = 6;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(0.9, width * 0.65);
  trace();
  ctx.stroke();
  ctx.restore();

  if (depth === 0 && pts.length > 4) {
    const branchIdx = 2 + Math.floor(Math.random() * (pts.length - 3));
    const p = pts[branchIdx];
    const angle = Math.atan2(dy, dx) + (Math.random() > 0.5 ? 0.55 : -0.55);
    const len = dist * (0.28 + Math.random() * 0.2);
    drawLightningBolt(ctx, p.x, p.y, p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len, color, width * 0.55, 1);
  }
}

function startPortalLightning(canvas, { peakColor = "#ffd059", intensity = 1, compact = false } = {}) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  let active = true;
  let raf = 0;
  let lastBurst = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const palette = [peakColor, ...PRISM_LIGHTNING];
  const tick = (now) => {
    if (!active || !canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 300;
    const h = rect.height || 180;
    ctx.clearRect(0, 0, w, h);

    // Persiste un léger halo prismatique au centre du portail
    const cx = w * 0.5;
    const cy = compact ? h * 0.52 : h * 0.46;
    const minDim = Math.min(w, h);
    const bolts = compact ? 3 : Math.round(5 * intensity);

    if (now - lastBurst > (compact ? 95 : 58)) {
      lastBurst = now;
      for (let i = 0; i < bolts; i += 1) {
        const angle = (Math.PI * 2 * i) / bolts + (Math.random() - 0.5) * 0.85;
        const rStart = minDim * (compact ? 0.08 : 0.06);
        const rEnd = minDim * (compact ? 0.46 + Math.random() * 0.35 : 0.28 + Math.random() * 0.34);
        const color = palette[(i + Math.floor(now / 70)) % palette.length];
        drawLightningBolt(
          ctx,
          cx + Math.cos(angle) * rStart,
          cy + Math.sin(angle) * rStart,
          cx + Math.cos(angle) * rEnd,
          cy + Math.sin(angle) * rEnd,
          color,
          compact ? 1.8 : 2.5
        );
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    active = false;
    if (raf) cancelAnimationFrame(raf);
  };
}

const CARD_BACK_SRC = "../Images/Tapis de Jeu/Carte Dos.webp";
const ENERGY_ICONS = [
  "../Images/Types/Lumieres.webp",
  "../Images/Types/Eau.webp",
  "../Images/Types/Tenebres.webp",
  "../Images/Types/Feu.webp",
  "../Images/Types/Plantes.webp"
];

const fmt = (n) => (100 * n).toLocaleString("fr", { maximumFractionDigits: 3 }) + " %";
const fmtTier = (n) => (100 * n).toLocaleString("fr", { maximumFractionDigits: 1 }) + " %";
const wishLabel = (n) => (n === 1 ? "1 vœu" : `${n} vœux`);

function formatCardSpecs(card) {
  if (!card) return "";
  if (card.kind === "creature") {
    return `${card.attack ?? 0}/${card.life ?? 0} · Coût ${card.cost ?? 0}`;
  }
  if (card.kind === "spell") {
    return `Sort · Coût ${card.cost ?? 0}`;
  }
  if (card.kind === "land") {
    const cols = card.production?.colors?.length || 1;
    return cols > 1 ? `Terrain (${cols} énergies)` : "Terrain";
  }
  return card.type || "";
}

function getCardColorHex(card) {
  const fam = card?.family || card?.colors?.[0];
  return COLOR_META[fam]?.hex || "#d9c6a3";
}

function selectPreviewHighlights(items, ownedCards, maxCount = 8) {
  // 1) Garde au moins 1 représentant par rareté (en priorisant les cartes non acquises)
  const byTier = new Map();
  for (const entry of items) {
    const rId = classifyCardRarity(entry.card);
    if (!byTier.has(rId)) byTier.set(rId, []);
    byTier.get(rId).push(entry);
  }
  const picked = [];
  const used = new Set();

  for (const [, list] of byTier) {
    const best = list.find((e) => !ownedCards[e.card.id]) || list[0];
    if (best && !used.has(best.card.id)) {
      picked.push(best);
      used.add(best.card.id);
    }
  }

  // 2) Complète jusqu'à maxCount avec les cartes les plus rares (non acquises en priorité)
  const remaining = items
    .filter((e) => !used.has(e.card.id))
    .sort((a, b) => {
      const rankDiff = RARITY_BY_ID[classifyCardRarity(b.card)].rank - RARITY_BY_ID[classifyCardRarity(a.card)].rank;
      if (rankDiff !== 0) return rankDiff;
      return Number(Boolean(ownedCards[a.card.id])) - Number(Boolean(ownedCards[b.card.id]));
    });

  for (const entry of remaining) {
    if (picked.length >= maxCount) break;
    picked.push(entry);
    used.add(entry.card.id);
  }

  return picked.sort(
    (a, b) => RARITY_BY_ID[classifyCardRarity(b.card)].rank - RARITY_BY_ID[classifyCardRarity(a.card)].rank
  );
}

export class SanctuaryView {
  constructor(app) {
    this.app = app;
    this.portal = PORTALS[0];
    this.tab = "draw";
    this.poolRarityFilter = "";
    this._ceremonyTimer = null;
    this._stopLightning = null;
    this._stopRiftLightning = null;
  }

  _clearCeremony() {
    if (this._ceremonyTimer) {
      clearTimeout(this._ceremonyTimer);
      this._ceremonyTimer = null;
    }
    this._stopLightning?.();
    this._stopLightning = null;
    this._stopRiftLightning?.();
    this._stopRiftLightning = null;
    document.querySelector(".summon-ceremony")?.remove();
  }

  _buildGainCard(entry, { ownedCards, action = null, showProb = true } = {}) {
    const { card: x, probability, isNew } = entry;
    const rarityId = classifyCardRarity(x);
    const r = RARITY_BY_ID[rarityId];
    const owned = Boolean(ownedCards[x.id]);
    const colorHex = getCardColorHex(x);

    const b = document.createElement("button");
    b.type = "button";
    b.className = `gain-card tier-${rarityId}${r.rank >= 4 ? " is-premium" : ""}${isNew ? " is-new" : ""}${owned && !isNew ? " is-owned" : ""}`;
    b.style.setProperty("--tier", r.color);
    b.style.setProperty("--energy", colorHex);

    let statusBadge = "";
    if (isNew) {
      statusBadge = `<span class="gain-badge gain-badge--new">Nouvelle</span>`;
    } else if (action) {
      statusBadge = owned
        ? `<span class="gain-badge gain-badge--owned">Acquise</span>`
        : `<span class="gain-badge gain-badge--wish">${esc(wishLabel(wishCost(x)))}</span>`;
    } else if (owned) {
      statusBadge = `<span class="gain-badge gain-badge--owned">Acquise</span>`;
    } else {
      statusBadge = `<span class="gain-badge gain-badge--unowned">À découvrir</span>`;
    }

    b.innerHTML = `
      <div class="gain-media">
        <img src="${esc(miniature(x))}" alt="${esc(x.name)}" decoding="async">
        <span class="gain-rarity">${esc(r.label)}</span>
        ${statusBadge}
        ${r.rank >= 4 ? `<span class="gain-foil" aria-hidden="true"></span>` : ""}
      </div>
      <div class="gain-info">
        <strong>${esc(x.name)}</strong>
        <div class="gain-meta">
          <span class="gain-specs"><i class="gain-dot" aria-hidden="true"></i>${esc(formatCardSpecs(x))}</span>
          ${showProb && probability != null ? `<span class="gain-prob">${esc(fmt(probability))}</span>` : ""}
        </div>
      </div>
    `;

    b.onclick = () => (action ? action(x) : enlargeCard(this.app, x));
    return b;
  }

  _launchSummonCeremony(res, portal, onComplete) {
    this._clearCeremony();
    const reduced = Boolean(
      this.app.profile.settings?.reducedMotion ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );

    const ranked = res.results.map((r) => ({
      ...r,
      rarity: RARITY_BY_ID[r.rarityId] || RARITY_BY_ID.commune
    }));
    const peak = ranked.reduce((best, cur) => (cur.rarity.rank > best.rarity.rank ? cur : best), ranked[0]);
    const peakRarity = peak.rarity;
    const flair = RARITY_FLAIR[peakRarity.id] || RARITY_FLAIR.commune;

    audio.playSfx("portal");
    if (peakRarity.rank >= 4) {
      setTimeout(() => audio.playSfx(peakRarity.rank >= 6 ? "victory" : "ascension"), 420);
    }

    if (reduced) {
      onComplete(peakRarity, true);
      return;
    }

    const overlay = document.createElement("div");
    overlay.className = `summon-ceremony tier-${peakRarity.id}`;
    overlay.style.setProperty("--peak", peakRarity.color);
    const launchCards = Math.min(res.results.length, 7);
    overlay.innerHTML = `
      <canvas class="ceremony-lightning" aria-hidden="true"></canvas>
      <div class="ceremony-rays" aria-hidden="true"></div>
      <div class="ceremony-vortex" aria-hidden="true">
        <div class="ceremony-rift-swirl"></div>
        <svg class="ceremony-ring ceremony-ring--outer" viewBox="0 0 300 300">
          <circle cx="150" cy="150" r="136" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="10 7"/>
          <circle cx="150" cy="150" r="122" fill="none" stroke="currentColor" stroke-width="2" opacity="0.65"/>
          <polygon points="150,24 259,213 41,213" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
          <polygon points="150,276 41,87 259,87" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
        </svg>
        <svg class="ceremony-ring ceremony-ring--inner" viewBox="0 0 300 300">
          <circle cx="150" cy="150" r="92" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 10"/>
          <circle cx="150" cy="150" r="74" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
        </svg>
        <div class="ceremony-orbs">
          ${ENERGY_ICONS.map((src, idx) => `<span class="ceremony-orb" style="--i:${idx}"><img src="${src}" alt=""></span>`).join("")}
        </div>
        <div class="ceremony-eject">
          ${Array.from({ length: launchCards }, (_, i) => {
            const ang = -65 + (i / Math.max(1, launchCards - 1)) * 130;
            const col = PRISM_LIGHTNING[i % PRISM_LIGHTNING.length];
            return `<span class="ceremony-card-shot" style="--i:${i};--ang:${ang}deg;--bolt:${col}"><img src="${CARD_BACK_SRC}" alt=""></span>`;
          }).join("")}
        </div>
        <div class="ceremony-core"></div>
        <div class="ceremony-shockwave"></div>
      </div>
      <div class="ceremony-caption">
        <small>${esc(portal.name)} · ${res.results.length} cartes jaillissent du portail</small>
        <h2>${esc(flair.title)}</h2>
        <p>${esc(flair.subtitle)}</p>
      </div>
      <button type="button" class="btn btn-sm ceremony-skip">Passer l’animation</button>
    `;

    let finished = false;
    const finish = (instantReveal = false) => {
      if (finished) return;
      finished = true;
      if (this._ceremonyTimer) {
        clearTimeout(this._ceremonyTimer);
        this._ceremonyTimer = null;
      }
      this._stopLightning?.();
      this._stopLightning = null;
      overlay.classList.add("is-leaving");
      setTimeout(() => overlay.remove(), 260);
      onComplete(peakRarity, instantReveal);
    };

    overlay.addEventListener("click", () => finish(false));
    document.body.append(overlay);

    this._stopLightning = startPortalLightning(overlay.querySelector(".ceremony-lightning"), {
      peakColor: peakRarity.color,
      intensity: peakRarity.rank >= 4 ? 1.5 : 1.1
    });

    const duration = peakRarity.rank >= 5 ? 1750 : peakRarity.rank >= 4 ? 1550 : 1280;
    this._ceremonyTimer = setTimeout(() => finish(false), duration);

    // Bursts multicolores sur la couche FX globale
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.46;
    const fxEl = RARITY_FX_ELEMENT[peakRarity.id] || "light";
    fx.burstAt(cx, cy, fxEl, peakRarity.rank >= 4 ? 38 : 22);
    setTimeout(() => {
      if (!finished) {
        fx.burstAt(cx, cy, "water", 24);
        fx.burstAt(cx, cy, "dark", 24);
      }
    }, 340);
    setTimeout(() => {
      if (!finished) fx.burstAt(cx, cy, "light", peakRarity.rank >= 5 ? 46 : 24);
    }, 680);
  }

  _renderSummonResults(res, portal, peakRarity, autoRevealAll = false) {
    const app = this.app;
    const c = app.catalog;
    const p = app.profile;
    const root = document.getElementById("app-main");
    if (!root) return;

    this.render();
    const out = root.querySelector(".vbody");
    if (!out) return;

    const newCount = res.results.filter((x) => x.isNew).length;
    const dupWishes = res.duplicateWishes ?? res.results.filter((x) => !x.isNew).length;
    const totalWishes = res.totalWishGain ?? (1 + dupWishes);
    const count = res.results.length;
    const repeatPrice = count === 5 ? portal.costSingle : portal.costMulti;
    const canRepeat = Boolean(repeatPrice && p.resources[portal.resource] >= repeatPrice);

    // Trie les résultats pour mettre en scène les plus rares en tête
    const sorted = [...res.results].sort((a, b) => {
      const rankDiff = (RARITY_BY_ID[b.rarityId]?.rank || 0) - (RARITY_BY_ID[a.rarityId]?.rank || 0);
      if (rankDiff !== 0) return rankDiff;
      return Number(b.isNew) - Number(a.isNew);
    });

    out.innerHTML = `
      <div class="vresults-rift" style="--peak:${esc(peakRarity.color)}">
        <canvas class="vresults-rift-lightning" aria-hidden="true"></canvas>
        <div class="vresults-rift-orb" aria-hidden="true"></div>
        <div class="vresults-banner">
          <div>
            <div class="vresults-pills">
              <span class="vpill vpill--peak">Meilleure : ${esc(peakRarity.label)}</span>
              <span class="vpill vpill--new">${newCount} nouvelle${newCount > 1 ? "s" : ""}</span>
              ${dupWishes > 0 ? `<span class="vpill vpill--dup">${dupWishes} doublon${dupWishes > 1 ? "s" : ""} → +${wishLabel(dupWishes)} Pity</span>` : ""}
              <span class="vpill vpill--wish">+${wishLabel(totalWishes)} au total</span>
            </div>
            <h2>Portail ouvert · ${count} cartes invoquées</h2>
            <p>Les cartes jaillissent du portail ! Chaque doublon est converti automatiquement en <b>+1 vœu Pity</b>.</p>
          </div>
          <div class="vresults-actions">
            <button type="button" class="btn btn-primary" id="v-reveal-all">Tout révéler</button>
            ${canRepeat ? `<button type="button" class="btn" id="v-repeat-btn">Relancer (${repeatPrice} ${CURRENCY_META[portal.resource].label})</button>` : ""}
            <button type="button" class="btn" id="v-goto-decks">Mes decks</button>
            <button type="button" class="btn" id="v-back-draw">Retour</button>
          </div>
        </div>
      </div>
      <div class="reward-grid vresults-grid"></div>
    `;

    const reduced = Boolean(
      app.profile.settings?.reducedMotion ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );
    if (!reduced) {
      this._stopRiftLightning = startPortalLightning(out.querySelector(".vresults-rift-lightning"), {
        peakColor: peakRarity.color,
        compact: true
      });
    }

    const grid = out.querySelector(".vresults-grid");
    const revealBtn = out.querySelector("#v-reveal-all");
    const sealedCards = [];

    const updateRevealButton = () => {
      const remaining = sealedCards.filter((node) => node.classList.contains("is-sealed")).length;
      if (revealBtn) {
        revealBtn.hidden = remaining === 0;
        revealBtn.textContent = remaining > 0 ? `Tout révéler (${remaining})` : "Tout révélé";
      }
    };

    const revealNode = (node, card, rarity, playSound = true) => {
      if (!node.classList.contains("is-sealed")) return;
      node.classList.remove("is-sealed");
      node.classList.add("is-revealed");
      node.setAttribute("aria-label", `${card.name} (${rarity.label}) — cliquer pour inspecter`);
      if (playSound) {
        audio.playSfx(rarity.rank >= 4 ? "ascension" : "cardPlay");
      }
      if (rarity.rank >= 3) {
        const rect = node.getBoundingClientRect();
        fx.burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, RARITY_FX_ELEMENT[rarity.id] || "light", rarity.rank >= 5 ? 28 : 16);
      }
      updateRevealButton();
    };

    sorted.forEach((entry, idx) => {
      const card = c.get(entry.cardId);
      const rarityId = classifyCardRarity(card);
      const r = RARITY_BY_ID[rarityId];
      const colorHex = getCardColorHex(card);
      const spreadX = ((idx % 5) - 2) * -85;
      const spreadY = -120 - Math.floor(idx / 5) * 90;
      const spin = ((idx % 2 === 0 ? -1 : 1) * (10 + (idx % 4) * 5)) + "deg";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `reveal-card tier-${rarityId}${r.rank >= 4 ? " is-premium" : ""}${entry.isNew ? " is-new" : " is-dup"}${autoRevealAll ? " is-revealed" : " is-sealed"}`;
      btn.style.setProperty("--tier", r.color);
      btn.style.setProperty("--energy", colorHex);
      btn.style.setProperty("--idx", String(idx));
      btn.style.setProperty("--from-x", `${spreadX}px`);
      btn.style.setProperty("--from-y", `${spreadY}px`);
      btn.style.setProperty("--spin", spin);
      btn.setAttribute("aria-label", autoRevealAll ? `${card.name} (${r.label})` : `Carte scellée (${r.label}) — cliquer pour retourner`);

      btn.innerHTML = `
        <div class="reveal-card-inner">
          <div class="reveal-face reveal-face--back">
            <img src="${CARD_BACK_SRC}" alt="" decoding="async">
            <span class="reveal-seal-glow" aria-hidden="true"></span>
            <span class="reveal-seal-tier">${esc(r.label)}</span>
          </div>
          <div class="reveal-face reveal-face--front">
            <div class="gain-media">
              <img src="${esc(card.imageResolved)}" alt="${esc(card.name)}" decoding="async">
              <span class="gain-rarity">${esc(r.label)}</span>
              ${entry.isNew
                ? `<span class="gain-badge gain-badge--new">Nouvelle</span>`
                : `<span class="gain-badge gain-badge--dup">Doublon → +1 vœu</span>`}
              ${r.rank >= 2 ? `<span class="gain-foil" aria-hidden="true"></span>` : ""}
            </div>
            <div class="gain-info">
              <strong>${esc(card.name)}</strong>
              <div class="gain-meta">
                <span class="gain-specs"><i class="gain-dot" aria-hidden="true"></i>${esc(formatCardSpecs(card))}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      btn.onclick = () => {
        if (btn.classList.contains("is-sealed")) {
          revealNode(btn, card, r, true);
        } else {
          enlargeCard(app, card);
        }
      };

      sealedCards.push(btn);
      grid.append(btn);
    });

    updateRevealButton();

    revealBtn?.addEventListener("click", () => {
      const pending = sealedCards.filter((node) => node.classList.contains("is-sealed"));
      if (!pending.length) return;
      audio.playSfx(peakRarity.rank >= 4 ? "ascension" : "portal");
      pending.forEach((node, step) => {
        const entry = sorted[sealedCards.indexOf(node)];
        const card = c.get(entry.cardId);
        const r = RARITY_BY_ID[classifyCardRarity(card)];
        setTimeout(() => revealNode(node, card, r, false), step * 55);
      });
    });

    out.querySelector("#v-back-draw")?.addEventListener("click", () => {
      this.tab = "draw";
      this.render();
    });
    out.querySelector("#v-goto-decks")?.addEventListener("click", () => app.navigate("deckbuilder"));
    out.querySelector("#v-repeat-btn")?.addEventListener("click", () => {
      this._triggerSummon(portal, count);
    });

    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  _triggerSummon(portal, count) {
    const app = this.app;
    const next = structuredClone(app.profile);
    const res = performSummon(next, app.catalog, {
      portalId: portal.id,
      count,
      claimId: crypto.randomUUID()
    });
    if (!res.ok) return app.toast(res.error);
    if (!app.commitRewards(next)) return;

    this._launchSummonCeremony(res, portal, (peakRarity, instant) => {
      this._renderSummonResults(res, portal, peakRarity, instant);
    });
  }

  render() {
    this._clearCeremony();
    const app = this.app;
    const p = app.profile;
    const c = app.catalog;
    const pt = this.portal;
    const root = document.getElementById("app-main");
    if (!root) return;

    const wishes = p.summonState.wishes || 0;
    const tabs = [
      ["draw", "Portails"],
      ["pool", "Gains et chances"],
      ["wish", `Pity · ${wishLabel(wishes)}`]
    ];

    root.innerHTML = `
      <section class="vault">
        <header class="vault-topbar">
          <div class="vault-wallet">
            ${Object.entries(CURRENCY_META).map(([k, meta]) => `
              <span class="vault-coin" style="--coin:${meta.dot}">
                <i aria-hidden="true"></i>
                <b>${p.resources[k] || 0}</b>
                <span>${meta.label}</span>
              </span>
            `).join("")}
          </div>
          <nav class="vault-tabs" aria-label="Sections du Sanctuaire">
            ${tabs.map(([k, v]) => `<button type="button" data-tab="${k}" aria-pressed="${k === this.tab}">${esc(v)}</button>`).join("")}
          </nav>
        </header>

        <div class="vportals" role="tablist" aria-label="Portails d'invocation">
          ${PORTALS.map((x) => {
            const coin = CURRENCY_META[x.resource];
            return `
              <button type="button" data-id="${x.id}" aria-pressed="${pt === x && this.tab !== "wish"}" style="--coin:${coin.dot}">
                <img src="${esc(miniature(c.get(x.cover)))}" alt="" decoding="async">
                <span class="vportal-cost"><i aria-hidden="true"></i>${coin.label}</span>
                <strong>${esc(x.name)}</strong>
                <small class="vportal-tag">${esc(PORTAL_BADGES[x.id] || "")}</small>
              </button>
            `;
          }).join("")}
        </div>

        <div class="vbody"></div>
      </section>
    `;

    const body = root.querySelector(".vbody");
    const go = (t, rarityFilter = null) => {
      this.tab = t;
      if (rarityFilter !== null) this.poolRarityFilter = rarityFilter;
      this.render();
    };

    root.querySelectorAll("[data-tab]").forEach((b) => {
      b.onclick = () => go(b.dataset.tab, b.dataset.tab === "pool" ? "" : null);
    });
    root.querySelectorAll(".vportals button").forEach((b) => {
      b.onclick = () => {
        this.portal = PORTALS.find((x) => x.id === b.dataset.id) || PORTALS[0];
        this.poolRarityFilter = "";
        go(this.tab === "pool" ? "pool" : "draw");
      };
    });

    const { entries, tiers } = nextPullRates(c, pt);
    const items = entries.sort(
      (a, b) => RARITY_BY_ID[classifyCardRarity(b.card)].rank - RARITY_BY_ID[classifyCardRarity(a.card)].rank
    );
    const ownedInPortal = items.filter((x) => p.ownedCards[x.card.id]).length;
    const completionPct = items.length ? Math.round((ownedInPortal / items.length) * 100) : 0;
    const noveltyRate = items.reduce((s, x) => s + (p.ownedCards[x.card.id] ? 0 : x.probability), 0);

    const tierOddsHtml = Object.entries(tiers)
      .filter(([, prob]) => prob > 0)
      .sort(([a], [b]) => RARITY_BY_ID[b].rank - RARITY_BY_ID[a].rank)
      .map(([k, prob]) => {
        const r = RARITY_BY_ID[k];
        return `
          <button type="button" class="tier-odd-pill" data-jump-tier="${k}" style="--tier:${r.color}" title="Voir les cartes ${esc(r.label)} de ce portail">
            <i aria-hidden="true"></i>
            <span>${esc(r.label)}</span>
            <strong>${esc(fmtTier(prob))}</strong>
          </button>
        `;
      })
      .join("");

    if (this.tab === "draw") {
      const coin = CURRENCY_META[pt.resource];
      const priceBtn = (n, cost) => {
        const missing = Math.max(0, cost - (p.resources[pt.resource] || 0));
        return `
          <button type="button" class="btn btn-primary vsummon-btn ${n === 20 ? "vsummon-btn--multi" : ""}" data-count="${n}" ${missing ? "disabled" : ""}>
            <span class="vsummon-title">${n === 5 ? "Invocation simple" : "Invocation multiple"} · ${n} cartes</span>
            <small class="vsummon-cost" style="--coin:${coin.dot}">
              <i aria-hidden="true"></i>${cost} ${coin.label}${missing ? ` · Il manque ${missing}` : ""}
            </small>
          </button>
        `;
      };

      const highlights = selectPreviewHighlights(items, p.ownedCards, 8);

      body.innerHTML = `
        <div class="vhero" data-portal="${pt.id}">
          <svg class="vhero-sigil" viewBox="0 0 260 260" aria-hidden="true">
            <circle cx="130" cy="130" r="118" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="8 6"/>
            <circle cx="130" cy="130" r="96" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
            <polygon points="130,22 224,184 36,184" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
            <polygon points="130,238 36,76 224,76" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
          </svg>
          <div class="vhero-copy">
            <small class="vhero-kicker">${pt.costSingle ? "GRANDES CHANCES" : "CHANCES MOYENNES"} · ${items.length} CARTES</small>
            <h2>${esc(pt.name)}</h2>
            <p>${esc(PORTAL_SUBTITLES[pt.id] || "")}</p>
            <button type="button" class="btn btn-sm" id="vgains">Voir les ${items.length} gains &amp; chances</button>
          </div>
          <div class="vbuy">
            ${pt.costSingle ? priceBtn(5, 5) : ""}
            ${priceBtn(20, pt.costMulti)}
            <small class="vbuy-note">+1 vœu par tirage · chaque doublon converti en +1 vœu Pity</small>
          </div>
        </div>

        <p class="vault-rule-note">
          Chaque partie rapporte <b>100 Or et 1 Cristal</b>. Une victoire en ligne ajoute <b>1 Fragment</b>. Un seul exemplaire débloque la carte dans <b>Mes decks</b>, et <b>chaque carte déjà obtenue est convertie automatiquement en +1 vœu Pity</b>.
        </p>

        <section class="gains-showcase">
          <div class="gains-head">
            <div>
              <h3>Aperçu des gains</h3>
              <p class="gains-sub">
                <strong>${ownedInPortal} / ${items.length}</strong> cartes débloquées (${completionPct} %) ·
                <span class="gains-novelty">${esc(fmt(noveltyRate))} de chance de nouveauté par carte</span>
              </p>
              <div class="gains-progress"><i style="width:${completionPct}%"></i></div>
            </div>
            <button type="button" class="btn btn-sm" id="vgains-all">Tout explorer (${items.length}) →</button>
          </div>
          <div class="tier-odds-strip" aria-label="Probabilités par rareté">${tierOddsHtml}</div>
          <div class="reward-grid"></div>
        </section>
      `;

      const hero = body.querySelector(".vhero");
      hero.style.setProperty(
        "--scene",
        'url("' + new URL(c.get(pt.cover).imageResolved, document.baseURI).href.replaceAll('"', "%22").replaceAll("'", "%27") + '")'
      );

      body.querySelector("#vgains").onclick = () => go("pool", "");
      body.querySelector("#vgains-all").onclick = () => go("pool", "");
      body.querySelectorAll("[data-jump-tier]").forEach((btn) => {
        btn.onclick = () => go("pool", btn.dataset.jumpTier);
      });

      const grid = body.querySelector(".reward-grid");
      for (const entry of highlights) {
        grid.append(this._buildGainCard(entry, { ownedCards: p.ownedCards, showProb: true }));
      }

      for (const b of body.querySelectorAll("[data-count]")) {
        b.onclick = () => {
          if (!b.isConnected) return;
          this._triggerSummon(pt, +b.dataset.count);
        };
      }
      return;
    }

    const pity = this.tab === "wish";
    const list = pity ? c.all.filter((x) => wishCost(x)).map((card) => ({ card })) : items;
    const availableRarities = [...new Set(list.map((x) => classifyCardRarity(x.card)))];

    body.innerHTML = `
      <div class="gains-head">
        <div>
          <h2>${pity ? "Pity · Choisis ta carte garantie" : `${esc(pt.name)} — Tous les gains`}</h2>
          <p class="gains-sub">
            ${pity
              ? `Chaque tirage donne 1 vœu. Dépense <b>10 vœux</b> pour une Légendaire ou <b>15 vœux</b> pour une Mythique. Tu disposes de <b>${wishLabel(wishes)}</b>.`
              : `<strong>${ownedInPortal} / ${items.length}</strong> cartes débloquées · ${esc(fmt(noveltyRate))} de chance de nouveauté par carte`}
          </p>
        </div>
      </div>
      ${!pity ? `<div class="tier-odds-strip">${tierOddsHtml}</div>` : ""}
      <div class="reward-filters">
        <input type="search" aria-label="Rechercher" placeholder="Nom de carte…">
        <select aria-label="Rareté">
          <option value="">Toutes les raretés</option>
          ${availableRarities.map((k) => `<option value="${k}" ${!pity && this.poolRarityFilter === k ? "selected" : ""}>${esc(RARITY_BY_ID[k].label)}</option>`).join("")}
        </select>
        <label><input type="checkbox" ${pity ? "checked" : ""}> À découvrir uniquement</label>
        <small role="status" class="reward-count"></small>
      </div>
      <div class="reward-grid"></div>
    `;

    const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const grid = body.querySelector(".reward-grid");
    const searchInput = body.querySelector("input[type=search]");
    const raritySelect = body.querySelector("select");
    const onlyNewChk = body.querySelector("input[type=checkbox]");
    const statusEl = body.querySelector("[role=status]");

    const update = () => {
      const q = norm(searchInput.value);
      const r = raritySelect.value;
      const onlyUnowned = onlyNewChk.checked;
      const visible = list.filter(
        ({ card: x }) =>
          norm(x.name).includes(q) &&
          (!r || classifyCardRarity(x) === r) &&
          (!onlyUnowned || !p.ownedCards[x.id])
      );
      statusEl.textContent = `${visible.length} carte${visible.length > 1 ? "s" : ""}`;
      grid.replaceChildren();
      for (const entry of visible) {
        grid.append(
          this._buildGainCard(entry, {
            ownedCards: p.ownedCards,
            showProb: !pity,
            action: pity
              ? (x) => {
                  const cost = wishCost(x);
                  if (p.ownedCards[x.id] || cost > wishes) {
                    if (!p.ownedCards[x.id]) app.toast(`Il manque ${wishLabel(cost - wishes)}.`);
                    return enlargeCard(app, x);
                  }
                  enlargeCard(app, x, `Obtenir · ${wishLabel(cost)}`, () => {
                    const next = structuredClone(p);
                    if (redeem(next, c, x.id) && app.commitRewards(next)) {
                      audio.playSfx("ascension");
                      go("wish");
                      app.toast(`${x.name} obtenue !`);
                    }
                  });
                }
              : null
          })
        );
      }
    };

    body.querySelectorAll("[data-jump-tier]").forEach((btn) => {
      btn.onclick = () => {
        raritySelect.value = raritySelect.value === btn.dataset.jumpTier ? "" : btn.dataset.jumpTier;
        update();
      };
    });

    body.querySelector(".reward-filters").oninput = update;
    update();
  }
}
