// ============================================================================
// Spellaho : INFINITY — Cinématique Pixel Art HD-2D « Les Légendes d'Aetheria »
// ----------------------------------------------------------------------------
// Restaure et sublime les 14 scènes 16-bit (480×270) conçues pour Spellaho :
//   - Rendu pixel art 100 % net (image-rendering: pixelated, ratio 16:9 exact)
//   - Surcouche atmosphérique HD-2D débrayable (rayons volumétriques, braises,
//     poussières d'or, aurores astrales, Ambilight dynamique par scène)
//   - Boîte de dialogue RPG 16-bit retravaillée avec portrait de Rena
//   - Barre cinéma discrète (Play/Pause, 14 chapitres cliquables, vitesse,
//     mode HD-2D / Pur 16-bit, frise chronologique interactive, Passer/Quitter)
// ============================================================================

import { ParticleField, PALETTE, clearLayerCache, makeRandom } from "../../histoire-art.mjs";
import { clearSkyCache } from "../../histoire-ciel.mjs";
import { CHAPITRES } from "../../histoire-scenes.mjs";
import { prechargerHistoire } from "../../histoire-assets.mjs";
import {
  dureeChapitreEffective,
  dureeSceneEffective,
  etatDialogue
} from "../../histoire-timeline.mjs";
import { audio } from "./audio.mjs";
import { escapeHtml as esc } from "./card-view.mjs";

const NATIVE_W = 480;
const NATIVE_H = 270;
const TRANSITION_SEC = 0.6;

export const CINEMA_SCENES_META = Object.freeze({
  ouverture:    { roman: "I",    title: "Le Grimoire",            mood: "arcane",    ambient: "#9b5de5", music: "codex" },
  prologue:     { roman: "I",    title: "Le Grimoire",            mood: "arcane",    ambient: "#9b5de5", music: "codex" },
  titre:        { roman: "II",   title: "Aetheria",               mood: "dawn",      ambient: "#ffd47a", music: "expedition" },
  royaumes:     { roman: "III",  title: "Les Royaumes",           mood: "dawn",      ambient: "#78d6ff", music: "expedition" },
  dieux:        { roman: "IV",   title: "Les Six Puissances",     mood: "cosmic",    ambient: "#c78bff", music: "light" },
  guerre:       { roman: "V",    title: "La Guerre des Dieux",    mood: "war",       ambient: "#ff5a52", music: "fire" },
  consequences: { roman: "VI",   title: "Les Cendres",            mood: "ember",     ambient: "#ff8c42", music: "water" },
  monstres:     { roman: "VII",  title: "Le Bestiaire",           mood: "shadow",    ambient: "#ff4f7a", music: "dark" },
  heros:        { roman: "VIII", title: "Les Quatre Héros",       mood: "heroic",    ambient: "#ffd066", music: "victory" },
  legendes:     { roman: "IX",   title: "Naissance des Légendes", mood: "archive",   ambient: "#e5b96f", music: "codex" },
  taverne:      { roman: "X",    title: "La Taverne",             mood: "hearth",    ambient: "#ffaa4d", music: "earth" },
  partout:      { roman: "XI",   title: "Des Villages aux Palais",mood: "royal",     ambient: "#85dcff", music: "earth" },
  memoire:      { roman: "XII",  title: "La Mémoire des Cartes",  mood: "arcane",    ambient: "#c78bff", music: "codex" },
  joueur:       { roman: "XIII", title: "L’Appel",                mood: "awakening", ambient: "#ffd47a", music: "portal" },
  logo:         { roman: "XIV",  title: "Spellaho : INFINITY",    mood: "infinity",  ambient: "#e29bff", music: "portal" }
});

const PRISM_COLORS = ["#fff2b2", "#52d6ff", "#d07eff", "#ff5b66", "#55f29d"];

function createAtmoParticles(count = 42) {
  return Array.from({ length: count }, (_, i) => ({
    x: (i * 0.6180339) % 1,
    y: ((i * 0.381966) + 0.13) % 1,
    size: 1.2 + (i % 4) * 0.75,
    speed: 0.014 + (i % 5) * 0.008,
    drift: ((i % 7) - 3) * 0.004,
    phase: i * 1.37
  }));
}

export class CinemaPlayer {
  constructor(app) {
    this.app = app;
    this.chapitre = CHAPITRES[0];
    this.root = null;
    this.pixelCanvas = null;
    this.pixelCtx = null;
    this.atmoCanvas = null;
    this.atmoCtx = null;

    this.particules = new ParticleField(200);
    this.atmoMotes = createAtmoParticles(46);

    this.raf = 0;
    this.running = false;
    this.paused = false;
    this.finished = false;
    this.hd2d = true;
    this.speed = 1;

    this.sceneIndex = 0;
    this.sceneTime = 0;
    this.lastFrameTs = 0;
    this.shake = 0;
    this.playedSfx = new Set();
    this.currentMusic = null;
    this.dialogueIndex = -1;
    this.dialogueComplete = false;
    this.idleTimer = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onVisibility = this._onVisibility.bind(this);
    this._tick = this._tick.bind(this);
  }

  get scene() {
    return this.chapitre.scenes[this.sceneIndex] || null;
  }

  get meta() {
    const id = this.scene?.id || "prologue";
    return CINEMA_SCENES_META[id] || { roman: "✦", title: id, mood: "arcane", ambient: "#ffd47a", music: "portal" };
  }

  async open(startSceneIndex = 0) {
    this.close({ silent: true });

    const reduced = Boolean(
      this.app.profile?.settings?.reducedMotion ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );
    this.reduced = reduced;

    const root = document.createElement("section");
    root.className = "cinema-theater";
    root.dataset.state = "loading";
    root.dataset.hd2d = String(this.hd2d);
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Cinématique — Les Légendes d'Aetheria");

    const sceneButtons = this.chapitre.scenes.map((sc, i) => {
      const m = CINEMA_SCENES_META[sc.id] || { roman: String(i + 1), title: sc.id };
      return `<button type="button" class="cinema-chapter-btn" data-jump="${i}"><span>${m.roman}</span><strong>${esc(m.title)}</strong></button>`;
    }).join("");

    const timelineSegs = this.chapitre.scenes.map((sc, i) => {
      const m = CINEMA_SCENES_META[sc.id] || { roman: String(i + 1), title: sc.id };
      const weight = Math.max(8, Math.round(dureeSceneEffective(sc)));
      return `<button type="button" class="cinema-seg" data-seg="${i}" style="flex:${weight}" title="${m.roman} · ${esc(m.title)}" aria-label="Aller à la scène ${i + 1} : ${esc(m.title)}"><i></i></button>`;
    }).join("");

    root.innerHTML = `
      <div class="cinema-ambilight" aria-hidden="true"></div>
      <div class="cinema-stage">
        <canvas class="cinema-pixel" width="${NATIVE_W}" height="${NATIVE_H}" tabindex="-1"></canvas>
        <canvas class="cinema-atmo" aria-hidden="true"></canvas>
        <div class="cinema-vignette" aria-hidden="true"></div>

        <div class="cinema-loading">
          <div class="cinema-loading-ring"></div>
          <p>Ouverture des Archives d’Aetheria…</p>
        </div>

        <div class="cinema-act-card" aria-hidden="true">
          <small id="cinema-act-roman">ACTE I</small>
          <strong id="cinema-act-title">Le Grimoire</strong>
        </div>

        <div class="cinema-infinity-crown hidden" id="cinema-infinity-crown" aria-hidden="true">
          <span>I N F I N I T Y</span>
        </div>

        <header class="cinema-topbar">
          <div class="cinema-brand">
            <span class="cinema-badge">PROLOGUE · PIXEL ART</span>
            <span class="cinema-counter" id="cinema-counter">1 / ${this.chapitre.scenes.length}</span>
          </div>
          <div class="cinema-controls">
            <button type="button" class="cinema-ctl" id="cin-prev" title="Scène précédente (←)" aria-label="Scène précédente">⏮</button>
            <button type="button" class="cinema-ctl" id="cin-play" title="Pause / Lecture (P)" aria-label="Pause ou lecture">⏸</button>
            <button type="button" class="cinema-ctl" id="cin-next" title="Scène suivante (→)" aria-label="Scène suivante">⏭</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" id="cin-chapters-btn" title="Choisir une scène">Scènes ▾</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" id="cin-hd2d" title="Basculer HD-2D / Pur 16-bit">HD-2D</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" id="cin-speed" title="Vitesse de lecture">×1</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" id="cin-skip">Passer</button>
            <button type="button" class="cinema-ctl" id="cin-close" title="Fermer (Échap)" aria-label="Fermer">✕</button>
          </div>
        </header>

        <div class="cinema-chapters-drawer hidden" id="cinema-chapters-drawer" role="menu">
          <div class="cinema-drawer-head">
            <strong>Les 14 tableaux d’Aetheria</strong>
            <button type="button" class="cinema-ctl" id="cin-drawer-close" aria-label="Fermer la liste">✕</button>
          </div>
          <div class="cinema-chapters-grid">${sceneButtons}</div>
        </div>

        <div class="cinema-dialogue" id="cinema-dialogue" hidden>
          <figure class="cinema-portrait">
            <img src="../Images/Dieux/Rena.webp" alt="Rena, Déesse de la Nature">
            <figcaption>RENA</figcaption>
          </figure>
          <div class="cinema-dialogue-body">
            <div class="cinema-speaker">Rena · Voix d’Aetheria</div>
            <p class="cinema-line" id="cinema-line"></p>
            <span class="cinema-hint">Cliquer ou Entrée pour continuer</span>
          </div>
        </div>

        <div class="cinema-timeline" aria-label="Chronologie des 14 scènes">${timelineSegs}</div>

        <div class="cinema-end hidden" id="cinema-end">
          <small>PROLOGUE ACHEVÉ</small>
          <h2>SPELLAHO : INFINITY</h2>
          <p>Aetheria t’a confié ses légendes. À toi d’écrire la suite sur l’Autel.</p>
          <div class="cinema-end-actions">
            <button type="button" class="btn btn-primary" id="cin-end-play">Entrer dans l’Arène</button>
            <button type="button" class="btn" id="cin-end-replay">Revoir le Prologue</button>
            <button type="button" class="btn" id="cin-end-scenes">Choisir une scène</button>
            <button type="button" class="btn" id="cin-end-exit">Retour</button>
          </div>
        </div>
      </div>
    `;

    document.body.classList.add("cinema-open");
    document.body.append(root);
    this.root = root;

    this.pixelCanvas = root.querySelector(".cinema-pixel");
    this.pixelCtx = this.pixelCanvas.getContext("2d", { alpha: false });
    this.pixelCtx.imageSmoothingEnabled = false;

    this.atmoCanvas = root.querySelector(".cinema-atmo");
    this.atmoCtx = this.atmoCanvas.getContext("2d");

    this._bindUi();
    window.addEventListener("keydown", this._onKeyDown);
    document.addEventListener("visibilitychange", this._onVisibility);

    await prechargerHistoire();
    if (this.root !== root) return;

    root.dataset.state = "playing";
    this._resizeAtmo();
    this.running = true;
    this.paused = false;
    this.finished = false;
    this.jumpToScene(startSceneIndex, { resetTime: true });
    this.lastFrameTs = performance.now();
    this._pokeControls();
    this.raf = requestAnimationFrame(this._tick);
  }

  _bindUi() {
    const r = this.root;
    const stage = r.querySelector(".cinema-stage");
    const drawer = r.querySelector("#cinema-chapters-drawer");

    r.addEventListener("pointermove", () => this._pokeControls());
    this.pixelCanvas.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (!drawer.classList.contains("hidden")) {
        drawer.classList.add("hidden");
        return;
      }
      this._pokeControls();
      this.advanceDialogue();
    });

    r.querySelector("#cin-prev").onclick = () => this.jumpToScene(this.sceneIndex - 1);
    r.querySelector("#cin-next").onclick = () => this.jumpToScene(this.sceneIndex + 1);
    r.querySelector("#cin-play").onclick = () => this.togglePause();
    r.querySelector("#cin-skip").onclick = () => this.showEndScreen();
    r.querySelector("#cin-close").onclick = () => this.close();

    r.querySelector("#cin-chapters-btn").onclick = (e) => {
      e.stopPropagation();
      drawer.classList.toggle("hidden");
      this._syncChapterHighlight();
    };
    r.querySelector("#cin-drawer-close").onclick = () => drawer.classList.add("hidden");

    r.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.onclick = () => {
        drawer.classList.add("hidden");
        this.jumpToScene(Number(btn.dataset.jump));
      };
    });
    r.querySelectorAll("[data-seg]").forEach((btn) => {
      btn.onclick = () => this.jumpToScene(Number(btn.dataset.seg));
    });

    const hdBtn = r.querySelector("#cin-hd2d");
    hdBtn.onclick = () => {
      this.hd2d = !this.hd2d;
      r.dataset.hd2d = String(this.hd2d);
      hdBtn.textContent = this.hd2d ? "HD-2D" : "16-bit";
      if (!this.hd2d && this.atmoCtx) {
        this.atmoCtx.clearRect(0, 0, this.atmoCanvas.width, this.atmoCanvas.height);
      }
    };

    const spdBtn = r.querySelector("#cin-speed");
    const speeds = [1, 1.5, 0.75];
    spdBtn.onclick = () => {
      const idx = (speeds.indexOf(this.speed) + 1) % speeds.length;
      this.speed = speeds[idx];
      spdBtn.textContent = `×${this.speed}`;
    };

    r.querySelector("#cin-end-replay").onclick = () => {
      r.querySelector("#cinema-end").classList.add("hidden");
      this.finished = false;
      this.running = true;
      this.paused = false;
      this.jumpToScene(0);
      this.lastFrameTs = performance.now();
      if (!this.raf) this.raf = requestAnimationFrame(this._tick);
    };
    r.querySelector("#cin-end-scenes").onclick = () => {
      r.querySelector("#cinema-end").classList.add("hidden");
      this.finished = false;
      this.running = true;
      this.paused = true;
      this._updatePlayBtn();
      drawer.classList.remove("hidden");
      this._syncChapterHighlight();
    };
    r.querySelector("#cin-end-play").onclick = () => {
      this.close();
      this.app.navigate("play");
    };
    r.querySelector("#cin-end-exit").onclick = () => this.close();

    window.addEventListener("resize", () => this._resizeAtmo(), { passive: true });
    stage.addEventListener("touchstart", () => this._pokeControls(), { passive: true });
  }

  _pokeControls() {
    if (!this.root) return;
    this.root.classList.add("controls-visible");
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.root && !this.paused && this.root.querySelector("#cinema-chapters-drawer")?.classList.contains("hidden")) {
        this.root.classList.remove("controls-visible");
      }
    }, 3200);
  }

  _resizeAtmo() {
    if (!this.atmoCanvas) return;
    const rect = this.atmoCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.atmoCanvas.width = Math.round(rect.width * dpr);
    this.atmoCanvas.height = Math.round(rect.height * dpr);
    this.atmoCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _onKeyDown(e) {
    if (!this.root) return;
    if (e.key === "Escape") {
      e.preventDefault();
      this.close();
      return;
    }
    if (this.finished) return;
    if (e.target?.closest?.("button")) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.advanceDialogue();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      this.jumpToScene(this.sceneIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this.jumpToScene(this.sceneIndex - 1);
    } else if (e.key.toLowerCase() === "p") {
      e.preventDefault();
      this.togglePause();
    }
  }

  _onVisibility() {
    if (document.hidden) {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (this.running && !this.paused && !this.raf) {
      this.lastFrameTs = performance.now();
      this.raf = requestAnimationFrame(this._tick);
    }
  }

  togglePause() {
    if (!this.running || this.finished) return;
    this.paused = !this.paused;
    if (this.root) this.root.dataset.state = this.paused ? "paused" : "playing";
    this._updatePlayBtn();
    this._pokeControls();
    if (!this.paused) {
      this.lastFrameTs = performance.now();
      if (!this.raf) this.raf = requestAnimationFrame(this._tick);
    }
  }

  _updatePlayBtn() {
    const btn = this.root?.querySelector("#cin-play");
    if (btn) btn.textContent = this.paused ? "▶" : "⏸";
  }

  advanceDialogue() {
    if (!this.running || this.finished || !this.scene) return;
    this._updateDialogue();
    if (this.dialogueIndex >= 0 && !this.dialogueComplete) {
      this.dialogueComplete = true;
      this._updateDialogue();
      return;
    }
    const nextLine = this.scene.dialogues?.[this.dialogueIndex + 1];
    if (nextLine) {
      this.sceneTime = Math.max(this.sceneTime, nextLine.at);
      this.particules.clear();
      this.shake = 0;
      this.dialogueIndex = -1;
      this._updateDialogue();
      this._updateTimeline();
      if (this.paused) this._renderFrame(1 / 60, true);
    } else {
      this.jumpToScene(this.sceneIndex + 1);
    }
  }

  jumpToScene(index) {
    if (index >= this.chapitre.scenes.length) {
      this.showEndScreen();
      return;
    }
    this.sceneIndex = Math.max(0, Math.min(this.chapitre.scenes.length - 1, Math.trunc(index)));
    this.sceneTime = 0;
    this.particules.clear();
    this.shake = 0;
    this.playedSfx.clear();
    this.dialogueIndex = -1;
    this.dialogueComplete = false;
    this.finished = false;
    this.root?.querySelector("#cinema-end")?.classList.add("hidden");

    const m = this.meta;
    this.root?.style.setProperty("--cinema-ambient", m.ambient);
    this._showActCard(m);
    this._syncChapterHighlight();

    if (m.music && m.music !== this.currentMusic) {
      this.currentMusic = m.music;
      audio.playMusic(m.music);
    }

    this._renderFrame(1 / 60, true);
    this._updateDialogue(true);
    this._updateTimeline();
    if (this.running && !this.paused && !this.raf) {
      this.lastFrameTs = performance.now();
      this.raf = requestAnimationFrame(this._tick);
    }
  }

  _showActCard(meta) {
    const card = this.root?.querySelector(".cinema-act-card");
    if (!card) return;
    card.querySelector("#cinema-act-roman").textContent = `ACTE ${meta.roman}`;
    card.querySelector("#cinema-act-title").textContent = meta.title;
    card.classList.remove("is-showing");
    void card.offsetWidth;
    card.classList.add("is-showing");
  }

  _syncChapterHighlight() {
    if (!this.root) return;
    this.root.querySelectorAll("[data-jump]").forEach((b) => {
      b.setAttribute("aria-current", String(Number(b.dataset.jump) === this.sceneIndex));
    });
  }

  _playSfx(key) {
    if (this.playedSfx.has(key)) return;
    this.playedSfx.add(key);
    if (/logo|divin|eclair|eveil|ascension/i.test(key)) audio.playSfx("ascension");
    else if (/guerre|impact|choc|tonnerre|feu/i.test(key)) audio.playSfx("hit");
    else if (/carte|taverne|page|grimoire/i.test(key)) audio.playSfx("cardPlay");
    else audio.playSfx("portal");
  }

  _tick(now) {
    if (!this.running || this.paused || this.finished) {
      this.raf = 0;
      return;
    }
    const rawDt = Math.max(0, Math.min(0.05, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;
    const dt = rawDt * this.speed;
    this.sceneTime += dt;

    const sc = this.scene;
    if (!sc) {
      this.showEndScreen();
      return;
    }

    const dur = dureeSceneEffective(sc);
    if (this.sceneTime >= dur) {
      if (this.sceneIndex + 1 >= this.chapitre.scenes.length) {
        this.showEndScreen();
        return;
      }
      this.jumpToScene(this.sceneIndex + 1);
      this.raf = requestAnimationFrame(this._tick);
      return;
    }

    this._renderFrame(dt, false);
    this._updateDialogue(false);
    this._updateTimeline();
    this.raf = requestAnimationFrame(this._tick);
  }

  _renderFrame(dt, silent = false) {
    const ctx = this.pixelCtx;
    const sc = this.scene;
    if (!ctx || !sc) return;
    const dur = dureeSceneEffective(sc);

    ctx.save();
    if (this.shake > 0.05 && !this.reduced) {
      const rnd = makeRandom((((Math.floor(this.sceneTime * 60) + 1) * 2654435761) ^ this.sceneIndex) >>> 0);
      const dx = Math.round((rnd() - 0.5) * this.shake * 2);
      const dy = Math.round((rnd() - 0.5) * this.shake * 2);
      ctx.translate(dx, dy);
      this.shake *= 0.86;
    } else {
      this.shake = 0;
    }

    ctx.fillStyle = PALETTE["0"];
    ctx.fillRect(-8, -8, NATIVE_W + 16, NATIVE_H + 16);

    sc.dessiner(ctx, {
      t: this.sceneTime,
      k: Math.min(1, this.sceneTime / dur),
      dt,
      W: NATIVE_W,
      H: NATIVE_H,
      par: this.particules,
      reduit: this.reduced,
      sfx: (key) => { if (!silent) this._playSfx(key); },
      shake: (force) => { if (!silent && !this.reduced) this.shake = Math.max(this.shake, force); }
    });

    if (!this.reduced) {
      this.particules.update(dt);
      this.particules.draw(ctx);
    }
    ctx.restore();

    // Fondu doux d'entrée/sortie entre les tableaux
    const fadeIn = Math.min(1, this.sceneTime / TRANSITION_SEC);
    const fadeOut = Math.min(1, (dur - this.sceneTime) / TRANSITION_SEC);
    const veil = 1 - Math.min(fadeIn, fadeOut);
    if (veil > 0.01) {
      ctx.globalAlpha = veil;
      ctx.fillStyle = PALETTE["0"];
      ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
      ctx.globalAlpha = 1;
    }

    // Couronne INFINITY sur le tableau final (logo)
    const crown = this.root?.querySelector("#cinema-infinity-crown");
    if (crown) {
      const showCrown = sc.id === "logo" && this.sceneTime >= 3.2;
      crown.classList.toggle("hidden", !showCrown);
    }

    if (this.hd2d && !this.reduced) {
      this._renderAtmo(dt, veil);
    }
  }

  _renderAtmo(dt, veil) {
    const ctx = this.atmoCtx;
    const canvas = this.atmoCanvas;
    if (!ctx || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);
    if (veil > 0.85) return;

    const m = this.meta;
    const alphaScale = Math.max(0, 1 - veil);

    // 1. Rayons volumétriques doux (HD-2D light shafts)
    ctx.save();
    ctx.globalAlpha = 0.16 * alphaScale;
    if (["dawn", "heroic", "royal", "archive", "awakening"].includes(m.mood)) {
      const rayGrad = ctx.createLinearGradient(w * 0.12, 0, w * 0.65, h * 0.9);
      rayGrad.addColorStop(0, m.ambient);
      rayGrad.addColorStop(0.55, "rgba(255, 224, 150, 0.25)");
      rayGrad.addColorStop(1, "transparent");
      ctx.fillStyle = rayGrad;
      for (let i = 0; i < 3; i += 1) {
        const shift = Math.sin(this.sceneTime * 0.45 + i * 1.9) * w * 0.02;
        ctx.beginPath();
        ctx.moveTo(w * (0.04 + i * 0.22) + shift, 0);
        ctx.lineTo(w * (0.14 + i * 0.22) + shift, 0);
        ctx.lineTo(w * (0.34 + i * 0.22) + shift, h);
        ctx.lineTo(w * (0.20 + i * 0.22) + shift, h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (m.mood === "hearth") {
      const flick = 0.85 + Math.sin(this.sceneTime * 8.5) * 0.15;
      const fire = ctx.createRadialGradient(w * 0.18, h * 0.65, 8, w * 0.22, h * 0.65, w * 0.45);
      fire.addColorStop(0, `rgba(255, 174, 72, ${0.42 * flick})`);
      fire.addColorStop(1, "transparent");
      ctx.fillStyle = fire;
      ctx.fillRect(0, 0, w, h);
    } else if (m.mood === "war" || m.mood === "ember") {
      const pulse = 0.75 + Math.sin(this.sceneTime * 5.2) * 0.25;
      const heat = ctx.createLinearGradient(0, h, 0, h * 0.25);
      heat.addColorStop(0, `rgba(255, 88, 52, ${0.42 * pulse})`);
      heat.addColorStop(1, "transparent");
      ctx.fillStyle = heat;
      ctx.fillRect(0, 0, w, h);
    } else if (m.mood === "infinity" || m.mood === "cosmic") {
      const aura = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, w * 0.52);
      aura.addColorStop(0, "rgba(255, 224, 146, 0.35)");
      aura.addColorStop(0.45, "rgba(155, 93, 229, 0.26)");
      aura.addColorStop(0.75, "rgba(82, 214, 255, 0.16)");
      aura.addColorStop(1, "transparent");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // 2. Particules atmosphériques HD-2D (braises montantes, poussières dorées, étoiles)
    const rising = ["war", "ember", "hearth", "awakening", "infinity"].includes(m.mood);
    ctx.save();
    for (let i = 0; i < this.atmoMotes.length; i += 1) {
      const mote = this.atmoMotes[i];
      mote.y += (rising ? -1 : 0.45) * mote.speed * dt * 2.2;
      mote.x += (mote.drift + Math.sin(this.sceneTime * 0.9 + mote.phase) * 0.008) * dt * 2;
      if (mote.y < -0.04) mote.y = 1.04;
      if (mote.y > 1.04) mote.y = -0.04;
      if (mote.x < -0.04) mote.x = 1.04;
      if (mote.x > 1.04) mote.x = -0.04;

      const twinkle = 0.45 + 0.55 * Math.sin(this.sceneTime * 2.6 + mote.phase);
      const col = m.mood === "infinity"
        ? PRISM_COLORS[i % PRISM_COLORS.length]
        : m.mood === "war" || m.mood === "ember"
          ? (i % 2 ? "#ff7a48" : "#ffd27a")
          : m.ambient;

      ctx.globalAlpha = twinkle * 0.52 * alphaScale;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mote.x * w, mote.y * h, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _updateDialogue(silent = false) {
    const sc = this.scene;
    const box = this.root?.querySelector("#cinema-dialogue");
    const lineEl = this.root?.querySelector("#cinema-line");
    if (!sc || !box || !lineEl) return;

    const state = etatDialogue(sc, this.sceneTime, false);
    const idx = state?.index ?? -1;

    if (idx !== this.dialogueIndex) {
      this.dialogueIndex = idx;
      this.dialogueComplete = false;
      if (idx >= 0 && !silent) audio.playSfx("click");
    }

    if (idx < 0) {
      box.hidden = true;
      return;
    }

    if (state.complete) this.dialogueComplete = true;
    box.hidden = false;
    const visible = this.dialogueComplete ? state.replique.texte : state.texte;
    if (lineEl.textContent !== visible) lineEl.textContent = visible;
    box.dataset.complete = String(this.dialogueComplete);
  }

  _updateTimeline() {
    if (!this.root || !this.scene) return;
    const counter = this.root.querySelector("#cinema-counter");
    if (counter) {
      counter.textContent = `${this.sceneIndex + 1} / ${this.chapitre.scenes.length} · ${this.meta.title}`;
    }
    const dur = Math.max(0.01, dureeSceneEffective(this.scene));
    const ratio = Math.min(1, this.sceneTime / dur);
    this.root.querySelectorAll("[data-seg]").forEach((seg) => {
      const idx = Number(seg.dataset.seg);
      const fill = seg.querySelector("i");
      if (!fill) return;
      if (idx < this.sceneIndex) fill.style.transform = "scaleX(1)";
      else if (idx === this.sceneIndex) fill.style.transform = `scaleX(${ratio})`;
      else fill.style.transform = "scaleX(0)";
    });
  }

  showEndScreen() {
    if (this.finished) return;
    this.finished = true;
    this.paused = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const dlg = this.root?.querySelector("#cinema-dialogue");
    if (dlg) dlg.hidden = true;
    this.root?.querySelector("#cinema-end")?.classList.remove("hidden");
    this.root?.classList.add("controls-visible");
    audio.playSfx("victory");
  }

  close({ silent = false } = {}) {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    clearTimeout(this.idleTimer);
    this.running = false;
    this.paused = false;
    this.finished = false;
    window.removeEventListener("keydown", this._onKeyDown);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.particules.clear();
    this.playedSfx.clear();
    this.currentMusic = null;
    clearLayerCache();
    clearSkyCache();
    this.root?.remove();
    this.root = null;
    document.body.classList.remove("cinema-open");
    if (!silent) audio.playMusic("portal");
  }
}

export function getPrologueDuration() {
  return dureeChapitreEffective(CHAPITRES[0]);
}
