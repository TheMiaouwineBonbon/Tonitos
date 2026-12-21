import { paint, preloadStageSprites, drawRenaPortraitCanvas } from "../prologue/stage.mjs";
import { CINEMA_ACTS } from "./cinema-scenes.mjs";
import { audio } from "./audio.mjs";
import { escapeHtml as esc } from "./card-view.mjs";

const FADE_IN_SEC = 0.55;
const FADE_OUT_SEC = 0.48;

const TYPE_CHARS_PER_SEC = 44;
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function getPrologueDuration() {
  return CINEMA_ACTS.reduce((sum, act) => sum + act.duration, 0);
}

export class CinemaPlayer {
  constructor(app) {
    this.app = app;
    this.root = null;
    this.stageEl = null;
    this.backdropEl = null;
    this.foregroundEl = null;
    this.vfxCanvas = null;
    this.vfxCtx = null;
    this.veilEl = null;
    this.actCardEl = null;
    this.locTagEl = null;
    this.dialogueEl = null;
    this.lineEl = null;
    this.counterEl = null;
    this.playBtn = null;
    this.speedBtn = null;
    this.drawerEl = null;
    this.endEl = null;
    this.segFills = [];

    this.raf = 0;
    this.running = false;
    this.paused = false;
    this.finished = false;
    this.reduced = false;
    this.speed = 1;

    this.actIndex = 0;
    this.actTime = 0;
    this.lastFrameTs = 0;
    this.currentMusic = null;
    this.shotNodes = [];
    this.specialState = null;
    this.firedEvents = new Set();
    this.dialogueIndex = -1;
    this.dialogueComplete = false;
    this.idleTimer = null;
    this.shakeTimer = null;


    this.bolts = [];
    this.boltCooldown = 0.5;
    this.vfxClock = 0;
    this.resizeObs = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onVisibility = this._onVisibility.bind(this);
    this._tick = this._tick.bind(this);
  }

  get act() {
    return CINEMA_ACTS[this.actIndex] || null;
  }

  async open(startSceneIndex = 0) {
    this.close({ silent: true });

    this.reduced = Boolean(
      this.app.profile?.settings?.reducedMotion ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );

    const root = document.createElement("section");
    root.className = "cinema-theater controls-visible";
    root.dataset.state = "loading";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Cinématique — Les Légendes d’Aetheria");

    const totalDur = getPrologueDuration();


    root.innerHTML = `
      <div class="cinema-ambilight" aria-hidden="true"></div>
      <div class="cinema-stage">
        <div class="cinema-backdrop" title="Cliquer pour avancer le dialogue"></div>
        <div class="cinema-foreground" aria-hidden="true"></div>
        <canvas class="cinema-vfx" aria-hidden="true"></canvas>
        <div class="cinema-vignette" aria-hidden="true"></div>
        <div class="cinema-transition-veil" aria-hidden="true"></div>

        <div class="cinema-loading" aria-live="polite">
          <div class="cinema-loading-ring"></div>
          <span>Ouverture du Grimoire d’Aetheria…</span>
        </div>

        <div class="cinema-act-card" aria-hidden="true">
          <small></small>
          <strong></strong>
        </div>

        <div class="cinema-location-tag" aria-hidden="true"></div>

        <header class="cinema-topbar">
          <div class="cinema-brand">
            <span class="cinema-badge">LES LÉGENDES D’AETHERIA</span>
            <span class="cinema-counter">Acte I · Le Grimoire</span>
          </div>
          <div class="cinema-controls">
            <button type="button" class="cinema-ctl" data-action="prev" title="Acte précédent (←)" aria-label="Acte précédent">⏮</button>
            <button type="button" class="cinema-ctl" data-action="toggle" title="Pause / Lecture (P)" aria-label="Mettre en pause">⏸</button>
            <button type="button" class="cinema-ctl" data-action="next" title="Acte suivant (→)" aria-label="Acte suivant">⏭</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" data-action="chapters" aria-expanded="false">Scènes ▾</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" data-action="speed" title="Vitesse de lecture">×1</button>
            <button type="button" class="cinema-ctl cinema-ctl--pill" data-action="skip">Passer</button>
            <button type="button" class="cinema-ctl" data-action="close" title="Fermer (Échap)" aria-label="Fermer la cinématique">✕</button>
          </div>
        </header>

        <aside class="cinema-chapters-drawer hidden" aria-label="Choisir un acte">
          <div class="cinema-drawer-head">
            <strong>Les 14 Actes d’Aetheria</strong>
            <button type="button" class="cinema-ctl" data-action="close-drawer" aria-label="Fermer le sommaire">✕</button>
          </div>
          <div class="cinema-chapters-grid">
            ${CINEMA_ACTS.map((a, idx) => `
              <button type="button" class="cinema-chapter-btn" data-jump="${idx}">
                <span>${esc(a.roman)}</span>${esc(a.title)}
              </button>
            `).join("")}
          </div>
        </aside>

        <div class="cinema-dialogue" hidden data-complete="false" aria-live="polite">
          <figure class="cinema-portrait">
            <canvas class="cinema-portrait-canvas" width="56" height="68" aria-label="Rena, Déesse de la nature"></canvas>
            <figcaption>RENA</figcaption>
          </figure>
          <div class="cinema-speaker">Rena · Déesse de la nature</div>
          <p class="cinema-line"></p>
          <span class="cinema-hint">Cliquer ou Espace ▸</span>
        </div>

        <nav class="cinema-timeline" aria-label="Progression de la cinématique">
          ${CINEMA_ACTS.map((a, idx) => {
            const pct = (a.duration / totalDur) * 100;
            return `<button type="button" class="cinema-seg" style="flex:0 0 ${pct.toFixed(3)}%" data-jump="${idx}" title="Acte ${esc(a.roman)} — ${esc(a.title)}" aria-label="Aller à l’acte ${esc(a.roman)} : ${esc(a.title)}"><i></i></button>`;
          }).join("")}
        </nav>

        <div class="cinema-end hidden">
          <small>PROLOGUE ACCOMPLI</small>
          <h2>SPELLAHO : INFINITY</h2>
          <p>Les légendes d’Aetheria t’ont été confiées. Choisis ta divinité, forge ton deck et écris le prochain chapitre.</p>
          <div class="cinema-end-actions">
            <button type="button" class="btn btn-primary" data-action="replay">↻ Revoir depuis l’Acte I</button>
            <button type="button" class="btn" data-action="conquest">⚔ Explorer la Conquête</button>
            <button type="button" class="btn" data-action="close">Retour à l’accueil</button>
          </div>
        </div>
      </div>
    `;

    document.body.append(root);
    document.body.classList.add("cinema-open");

    this.root = root;
    this.stageEl = root.querySelector(".cinema-stage");
    this.backdropEl = root.querySelector(".cinema-backdrop");
    this.foregroundEl = root.querySelector(".cinema-foreground");
    this.vfxCanvas = root.querySelector(".cinema-vfx");
    this.vfxCtx = this.vfxCanvas.getContext("2d");
    this.veilEl = root.querySelector(".cinema-transition-veil");
    this.actCardEl = root.querySelector(".cinema-act-card");
    this.locTagEl = root.querySelector(".cinema-location-tag");
    this.dialogueEl = root.querySelector(".cinema-dialogue");
    this.lineEl = root.querySelector(".cinema-line");
    this.counterEl = root.querySelector(".cinema-counter");
    this.playBtn = root.querySelector('[data-action="toggle"]');
    this.speedBtn = root.querySelector('[data-action="speed"]');
    this.drawerEl = root.querySelector(".cinema-chapters-drawer");
    this.endEl = root.querySelector(".cinema-end");
    this.segFills = [...root.querySelectorAll(".cinema-seg i")];
    drawRenaPortraitCanvas(root.querySelector(".cinema-portrait-canvas"));

    this._bindEvents();
    this._syncCanvasSize();
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObs = new ResizeObserver(() => this._syncCanvasSize());
      this.resizeObs.observe(this.stageEl);
    }

    // Préchargement des 10 modèles pixel art (plafonné à 2 s pour ne jamais bloquer)
    const safeStart = Math.max(0, Math.min(CINEMA_ACTS.length - 1, Number(startSceneIndex) || 0));
    await Promise.race([
      preloadStageSprites(),
      new Promise((r) => setTimeout(r, 2000))
    ]);
    if (!this.root) return;
    drawRenaPortraitCanvas(root.querySelector(".cinema-portrait-canvas"));
    this.root.dataset.state = "playing";
    this.running = true;
    this.paused = false;
    this.finished = false;
    this.speed = 1;
    this._updateSpeedLabel();

    this._enterAct(safeStart, { announce: true });
    this._nudgeControls();

    this.lastFrameTs = performance.now();
    this.raf = requestAnimationFrame(this._tick);
  }

  close({ silent = false } = {}) {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.running = false;
    this.paused = false;
    this.finished = false;
    clearTimeout(this.idleTimer);
    clearTimeout(this.shakeTimer);
    this.resizeObs?.disconnect();
    this.resizeObs = null;
    window.removeEventListener("keydown", this._onKeyDown);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this.root) {
      this.root.remove();
      this.root = null;
    }
    document.body.classList.remove("cinema-open");
    if (!silent && this.currentMusic) {
      this.currentMusic = null;
      audio.playMusic("portal");
    }
  }

  // =========================================================================
  // ÉVÉNEMENTS & NAVIGATION
  // =========================================================================
  _bindEvents() {
    window.addEventListener("keydown", this._onKeyDown);
    document.addEventListener("visibilitychange", this._onVisibility);

    this.root.addEventListener("pointermove", () => this._nudgeControls());
    this.root.addEventListener("pointerdown", () => this._nudgeControls());

    this.backdropEl.addEventListener("click", () => {
      if (!this.drawerEl.classList.contains("hidden")) {
        this._toggleDrawer(false);
        return;
      }
      this._advanceDialogueOrAct();
    });

    this.root.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest("[data-jump]");
      if (jumpBtn) {
        const idx = Number(jumpBtn.dataset.jump);
        if (Number.isFinite(idx)) {
          audio.playSfx("click");
          this._toggleDrawer(false);
          this._enterAct(idx, { announce: true });
        }
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === "close" || action === "skip") {
        audio.playSfx("click");
        this.close();
      } else if (action === "toggle") {
        audio.playSfx("click");
        this._setPaused(!this.paused);
      } else if (action === "prev") {
        audio.playSfx("click");
        if (this.actTime > 2.2) this._enterAct(this.actIndex, { announce: false });
        else this._enterAct(Math.max(0, this.actIndex - 1), { announce: true });
      } else if (action === "next") {
        audio.playSfx("click");
        if (this.actIndex < CINEMA_ACTS.length - 1) {
          this._enterAct(this.actIndex + 1, { announce: true });
        } else {
          this._showEndScreen();
        }
      } else if (action === "chapters") {
        audio.playSfx("click");
        this._toggleDrawer();
      } else if (action === "close-drawer") {
        audio.playSfx("click");
        this._toggleDrawer(false);
      } else if (action === "speed") {
        audio.playSfx("click");
        this.speed = this.speed === 1 ? 1.5 : this.speed === 1.5 ? 2 : 1;
        this._updateSpeedLabel();
      } else if (action === "replay") {
        audio.playSfx("portal");
        this.endEl.classList.add("hidden");
        this.finished = false;
        this.paused = false;
        this._enterAct(0, { announce: true });
        this.lastFrameTs = performance.now();
      } else if (action === "conquest") {
        audio.playSfx("click");
        this.close();
        this.app.navigate("campaign");
      }
    });
  }

  _onKeyDown(e) {
    if (!this.root) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!this.drawerEl.classList.contains("hidden")) this._toggleDrawer(false);
      else this.close();
    } else if (e.key === " " || e.key === "Enter") {
      if (e.target.closest("button")) return;
      e.preventDefault();
      this._advanceDialogueOrAct();
    } else if (e.key === "p" || e.key === "P") {
      e.preventDefault();
      this._setPaused(!this.paused);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (this.actIndex < CINEMA_ACTS.length - 1) this._enterAct(this.actIndex + 1, { announce: true });
      else this._showEndScreen();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (this.actTime > 2.2) this._enterAct(this.actIndex, { announce: false });
      else this._enterAct(Math.max(0, this.actIndex - 1), { announce: true });
    }
  }

  _onVisibility() {
    if (document.hidden && this.running && !this.finished) {
      this._setPaused(true);
    }
  }

  _nudgeControls() {
    if (!this.root) return;
    this.root.classList.add("controls-visible");
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.root && !this.paused && this.drawerEl.classList.contains("hidden") && !this.finished) {
        this.root.classList.remove("controls-visible");
      }
    }, 2800);
  }

  _toggleDrawer(force) {
    const show = typeof force === "boolean" ? force : this.drawerEl.classList.contains("hidden");
    this.drawerEl.classList.toggle("hidden", !show);
    this.root.querySelector('[data-action="chapters"]')?.setAttribute("aria-expanded", String(show));
    if (show) this.root.classList.add("controls-visible");
  }

  _setPaused(next) {
    this.paused = Boolean(next);
    if (this.playBtn) {
      this.playBtn.textContent = this.paused ? "▶" : "⏸";
      this.playBtn.setAttribute("aria-label", this.paused ? "Reprendre la lecture" : "Mettre en pause");
    }
    if (!this.paused) this.lastFrameTs = performance.now();
    this._nudgeControls();
  }

  _updateSpeedLabel() {
    if (this.speedBtn) this.speedBtn.textContent = `×${this.speed}`;
  }

  _advanceDialogueOrAct() {
    if (this.finished) return;
    const act = this.act;
    if (!act) return;
    const lines = act.dialogues || [];
    const cur = lines[this.dialogueIndex];

    // Si la réplique en cours est en train de s'écrire, la terminer instantanément
    if (cur && !this.dialogueComplete) {
      const revealTime = cur.at + (cur.texte.length / TYPE_CHARS_PER_SEC) + 0.05;
      this.actTime = Math.min(cur.end - 0.15, Math.max(this.actTime, revealTime));
      this._renderDialogue(act, this.actTime);
      return;
    }

    // Sinon sauter à la prochaine réplique de l'acte ou à l'acte suivant
    const nextLine = lines.find((d) => d.at > this.actTime + 0.15);
    if (nextLine) {
      this.actTime = nextLine.at;
      this._renderFrame(act, this.actTime, 0);
    } else if (this.actIndex < CINEMA_ACTS.length - 1) {
      this._enterAct(this.actIndex + 1, { announce: true });
    } else {
      this._showEndScreen();
    }
  }

  // =========================================================================
  // CHANGEMENT D'ACTE & SCÉNOGRAPHIE
  // =========================================================================
  _enterAct(index, { announce = true } = {}) {
    this.actIndex = Math.max(0, Math.min(CINEMA_ACTS.length - 1, index));
    this.actTime = 0;
    this.dialogueIndex = -1;
    this.dialogueComplete = false;
    this.firedEvents.clear();
    this.bolts = [];
    this.boltCooldown = 0.45;
    this.finished = false;
    this.endEl.classList.add("hidden");

    const act = this.act;
    if (!act) return;

    this.root.style.setProperty("--cinema-ambient", act.ambient || "#ffd47a");
    this.counterEl.textContent = `Acte ${act.roman} · ${act.title}`;

    // Mise à jour du tiroir des chapitres
    this.root.querySelectorAll(".cinema-chapter-btn").forEach((btn) => {
      btn.setAttribute("aria-current", String(Number(btn.dataset.jump) === this.actIndex));
    });

    // Mise à jour de la frise
    this.segFills.forEach((fill, idx) => {
      fill.style.transform = idx < this.actIndex ? "scaleX(1)" : "scaleX(0)";
    });

    // Musique synchronisée (clés valides de audio.mjs)
    if (act.music && act.music !== this.currentMusic) {
      this.currentMusic = act.music;
      audio.playMusic(act.music);
    }

    // Carton d'acte
    this.actCardEl.classList.remove("is-showing");
    if (announce) {
      this.actCardEl.querySelector("small").textContent = `ACTE ${act.roman}`;
      this.actCardEl.querySelector("strong").textContent = act.title;
      void this.actCardEl.offsetWidth;
      this.actCardEl.classList.add("is-showing");
    }

    // Réinitialisation étiquette lieu + boîte de dialogue
    this.locTagEl.classList.remove("visible");
    this.locTagEl.textContent = "";
    this.dialogueEl.hidden = true;
    this.lineEl.textContent = "";

    this._renderFrame(act, 0, 0);
  }

  _tick(now) {
    if (!this.running || !this.root) return;
    this.raf = requestAnimationFrame(this._tick);

    if(this.paused||this.finished||document.hidden){this.lastFrameTs=now;return}
    const low=this.app.profile?.settings?.graphicsQuality==='eco'||navigator.hardwareConcurrency<=4
    if(now-this.lastFrameTs<(low?48:32))return
    const rawDt = Math.min(0.12, Math.max(0, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;

    const act = this.act;
    if (!act) return;

    const dt = this.paused || this.finished ? 0 : rawDt * this.speed;
    if (dt > 0) {
      this.actTime += dt;
      if (this.actTime >= act.duration) {
        if (this.actIndex < CINEMA_ACTS.length - 1) {
          this._enterAct(this.actIndex + 1, { announce: true });
          return;
        } else {
          this.actTime = act.duration;
          this._renderFrame(act, this.actTime, 0);
          this._showEndScreen();
          return;
        }
      }
    }

    this._renderFrame(act, this.actTime, dt > 0 ? dt : (this.paused ? 0 : rawDt * 0.35));
  }

  _renderFrame(act, t, dt) {
    paint(this.vfxCtx,this.actIndex,t);
    this._triggerCinematicBeats(this.actIndex, t);
    this._renderTransitionVeil(act,t);
    this._renderDialogue(act, t);

    // Progression frise
    const fill = this.segFills[this.actIndex];
    if (fill) {
      fill.style.transform = `scaleX(${clamp01(t / act.duration).toFixed(4)})`;
    }

  }

  _triggerCinematicBeats(idx, t) {
    const once = (key, fn) => {
      if (!this.firedEvents.has(key)) {
        this.firedEvents.add(key);
        fn();
      }
    };
    if (idx === 1 && t >= 1.8) once("a1-title", () => audio.playSfx("solar"));
    if (idx === 3 && t >= 12.0) once("a3-storm", () => { this._triggerShake(); audio.playSfx("storm"); });
    if (idx === 4 && t >= 0.8) once("a4-war", () => { this._triggerShake(); audio.playSfx("fury"); });
    if (idx === 4 && t >= 9.4) once("a4-clash2", () => { this._triggerShake(); audio.playSfx("attack"); });
    if (idx === 4 && t >= 12.6) once("a4-clash3", () => audio.playSfx("eclipse"));
    if (idx === 6 && t >= 4.7) once("a6-dragon", () => { this._triggerShake(); audio.playSfx("fury"); });
    if (idx === 7 && t >= 3.8) once("a7-h1", () => audio.playSfx("summon"));
    if (idx === 7 && t >= 8.2) once("a7-h2", () => audio.playSfx("summon"));
    if (idx === 7 && t >= 12.6) once("a7-h3", () => audio.playSfx("summon"));
    if (idx === 7 && t >= 16.9) once("a7-h4", () => audio.playSfx("summon"));
    if (idx === 8 && t >= 3.15) once("a8-hit1", () => { this._triggerShake(); audio.playSfx("attack"); });
    if (idx === 8 && t >= 4.35) once("a8-hit2", () => { this._triggerShake(); audio.playSfx("attack"); });
    if (idx === 8 && t >= 9.0) once("a8-cards", () => audio.playSfx("spell"));
    if (idx === 9 && t >= 13.5) once("a9-title", () => audio.playSfx("ascension"));
    if (idx === 12 && t >= 9.2) once("a12-portal", () => audio.playSfx("portal"));
    if (idx === 13 && t >= 0.8) once("a13-logo", () => audio.playSfx("portal"));
    if (idx === 13 && t >= 1.9) once("a13-inf", () => audio.playSfx("victory"));
  }
  _renderTransitionVeil(act, t) {
    let op = 0;
    if (t < FADE_IN_SEC) {
      op = 1 - smoothstep(t / FADE_IN_SEC);
    } else if (t > act.duration - FADE_OUT_SEC && this.actIndex < CINEMA_ACTS.length - 1) {
      op = smoothstep((t - (act.duration - FADE_OUT_SEC)) / FADE_OUT_SEC);
    }
    this.veilEl.style.opacity = op.toFixed(3);
  }

  _renderDialogue(act, t) {
    const lines = act.dialogues || [];
    let foundIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (t >= lines[i].at && t <= lines[i].end) {
        foundIdx = i;
        break;
      }
    }

    if (foundIdx === -1) {
      this.dialogueIndex = -1;
      this.dialogueComplete = false;
      this.dialogueEl.hidden = true;
      return;
    }

    const line = lines[foundIdx];
    this.dialogueIndex = foundIdx;
    this.dialogueEl.hidden = false;

    const elapsed = Math.max(0, t - line.at);
    const totalChars = line.texte.length;
    const visibleChars = this.reduced
      ? totalChars
      : Math.min(totalChars, Math.floor(elapsed * TYPE_CHARS_PER_SEC) + 1);
    const textSlice = line.texte.slice(0, visibleChars);
    if (this.lineEl.textContent !== textSlice) {
      this.lineEl.textContent = textSlice;
    }

    const complete = visibleChars >= totalChars;
    this.dialogueComplete = complete;
    this.dialogueEl.dataset.complete = String(complete);
  }

  _triggerShake() {
    if (this.reduced || !this.stageEl) return;
    this.stageEl.classList.remove("is-shaking");
    void this.stageEl.offsetWidth;
    this.stageEl.classList.add("is-shaking");
    clearTimeout(this.shakeTimer);
    this.shakeTimer = setTimeout(() => this.stageEl?.classList.remove("is-shaking"), 380);
  }

  _showEndScreen() {
    this.finished = true;
    this.paused = true;
    this.dialogueEl.hidden = true;
    this.segFills.forEach((f) => { f.style.transform = "scaleX(1)"; });
    this.endEl.classList.remove("hidden");
    this.root.classList.add("controls-visible");
  }

  // =========================================================================
  // COUCHE VFX ATMOSPHÉRIQUE HD (CANVAS 2D)
  // =========================================================================
  _syncCanvasSize() { this.vfxCanvas.width=960; this.vfxCanvas.height=540;this.vfxCtx.setTransform(2,0,0,2,0,0); }
}
