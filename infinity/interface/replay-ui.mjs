// ============================================================================
// Spellaho : INFINITY — Lecteur & Analyseur de Replays Déterministes
// ----------------------------------------------------------------------------
// Lecture, Pause, Pas arrière/avant, Vitesses x1/x2/x4, saut à une action,
// Export/Import JSON et « Reprendre en entraînement depuis cet instant » !
// ============================================================================

import { createMatch, dispatchAction } from "../engine/match.mjs";
import { escapeHtml } from "./card-view.mjs";

export class ReplayView {
  constructor(app) {
    this.app = app;
    this.activeReplay = null;
    this.stepIndex = 0;
    this.playing = false;
    this.speed = 1;
    this.timer = null;
  }

  stopPlayback() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  stateAtStep(replay, stepCount) {
    let state = createMatch({ ...replay.initOptions, initiativeVersion:replay.initOptions.initiativeVersion??1, awakeningVersion:replay.initOptions.awakeningVersion??1 }, this.app.catalog);
    const limit = Math.max(0, Math.min(stepCount, replay.history.length));
    for (let i = 0; i < limit; i += 1) {
      const entry = replay.history[i];
      const res = dispatchAction(state, entry.side, entry.action, this.app.catalog);
      if (!res.ok) break;
      state = res.state;
    }
    return state;
  }

  startTimer() {
    this.stopPlayback();
    this.playing = true;
    const ms = Math.max(180, Math.round(900 / this.speed));
    this.timer = setInterval(() => {
      if (!this.activeReplay || this.stepIndex >= this.activeReplay.history.length) {
        this.stopPlayback();
        this.render();
        return;
      }
      this.stepIndex += 1;
      this.render();
    }, ms);
    this.render();
  }

  render() {
    const main = document.getElementById("app-main");
    if (!main) return;

    const replays = this.app.profile.savedReplays || [];

    if (!this.activeReplay) {
      main.innerHTML = `
        <div class="section-header">
          <p style="margin:0;color:var(--text-muted);">Rejoue tes parties action par action grâce au moteur déterministe, ou reprends un tournant en mode entraînement.</p>
          <button class="btn btn-sm" id="rep-import-btn">Importer un Replay JSON</button>
        </div>

        ${replays.length === 0 ? `
          <div class="panel" style="text-align:center;padding:36px;">
            <p style="color:var(--text-muted);">Aucun replay enregistré pour l'instant. Joue un duel contre l'IA pour archiver automatiquement sa relecture complète !</p>
          </div>
        ` : `
          <div class="portal-grid">
            ${replays.map((r) => `
              <article class="panel" style="display:flex;flex-direction:column;gap:8px;">
                <strong style="font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(r.title)}</strong>
                <div style="font-size:0.82rem;color:var(--text-muted);">
                  ${r.won ? "Victoire" : "Défaite"} · ${r.turns} tours · ${r.actionsCount} actions · Moteur v${escapeHtml(r.engineVersion || "2.0.0")}
                </div>
                <div style="display:flex;gap:8px;margin-top:6px;">
                  <button class="btn btn-primary btn-sm rep-open" data-rid="${r.id}">Ouvrir le Lecteur</button>
                  <button class="btn btn-sm rep-export" data-rid="${r.id}">Exporter JSON</button>
                </div>
              </article>
            `).join("")}
          </div>
        `}
      `;

      document.querySelectorAll(".rep-open").forEach((b) => {
        b.addEventListener("click", () => {
          this.activeReplay = replays.find((x) => x.id === b.dataset.rid) || null;
          this.stepIndex = 0;
          this.stopPlayback();
          this.render();
        });
      });

      document.querySelectorAll(".rep-export").forEach((b) => {
        b.addEventListener("click", () => {
          const r = replays.find((x) => x.id === b.dataset.rid);
          if (!r) return;
          const blob = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `spellaho-replay-${r.id}.json`;
          a.click();
          this.app.toast("Replay exporté.");
        });
      });

      document.getElementById("rep-import-btn")?.addEventListener("click", () => {
        this.app.openModal(`
          <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Importer un Replay JSON</h2>
          <textarea class="input" id="rep-imp-area" style="width:100%;height:140px;" placeholder="Colle ici un replay JSON Spellaho INFINITY…"></textarea>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
            <button class="btn btn-primary" id="rep-imp-ok">Charger</button>
            <button class="btn" id="rep-imp-no">Annuler</button>
          </div>
        `);
        document.getElementById("rep-imp-ok")?.addEventListener("click", () => {
          try {
            const parsed = JSON.parse(document.getElementById("rep-imp-area").value);
            if (!parsed?.initOptions || !Array.isArray(parsed.history)) throw new Error("Format de replay invalide.");
            this.activeReplay = parsed;
            this.stepIndex = 0;
            this.app.closeModal();
            this.render();
          } catch (err) {
            this.app.toast(err.message);
          }
        });
        document.getElementById("rep-imp-no")?.addEventListener("click", () => this.app.closeModal());
      });
      return;
    }

    // Lecteur actif
    const rep = this.activeReplay;
    const snap = this.stateAtStep(rep, this.stepIndex);
    const p = snap.sides.player;
    const o = snap.sides.opponent;
    const currentAct = this.stepIndex > 0 ? rep.history[this.stepIndex - 1] : null;

    main.innerHTML = `
      <div class="panel" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <strong style="font-family:var(--font-display);color:var(--text-gold);font-size:1.1rem;">${escapeHtml(rep.title)}</strong>
            <div style="font-size:0.82rem;color:var(--text-muted);">Action ${this.stepIndex} / ${rep.history.length} · Tour ${snap.turn} · ${currentAct ? `${currentAct.side} → ${currentAct.action.type}` : "État initial"}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm" id="rep-prev">◀ Précédent</button>
            <button class="btn btn-primary btn-sm" id="rep-play">${this.playing ? "Pause" : "Lecture"}</button>
            <button class="btn btn-sm" id="rep-next">Suivant ▶</button>
            <button class="btn btn-sm" id="rep-speed">Vitesse ×${this.speed}</button>
            <button class="btn btn-purple btn-sm" id="rep-branch">Reprendre en entraînement ici</button>
            <button class="btn btn-sm" id="rep-list">Liste des Replays</button>
          </div>
        </div>
        <input type="range" id="rep-scrubber" min="0" max="${rep.history.length}" value="${this.stepIndex}" style="width:100%;margin-top:12px;">
      </div>

      <div class="portal-grid">
        <div class="panel">
          <h3 style="margin:0 0 8px;font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(p.name)} — ${p.life} PV</h3>
          <div style="font-size:0.82rem;color:var(--text-muted);">Main : ${p.hand.length} · Terrains : ${p.lands.length} · Ascension : ${p.deity.points}/12</div>
          <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;">
            ${p.board.length === 0 ? `<span style="color:var(--text-muted);">Plateau vide</span>` : p.board.map((u) => `<span class="kw-pill">${escapeHtml(u.name)} (${u.attack}/${u.life})</span>`).join("")}
          </div>
        </div>

        <div class="panel">
          <h3 style="margin:0 0 8px;font-family:var(--font-display);color:#ffb09c;">${escapeHtml(o.name)} — ${o.life} PV</h3>
          <div style="font-size:0.82rem;color:var(--text-muted);">Main : ${o.hand.length} · Terrains : ${o.lands.length} · Ascension : ${o.deity.points}/12</div>
          <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;">
            ${o.board.length === 0 ? `<span style="color:var(--text-muted);">Plateau vide</span>` : o.board.map((u) => `<span class="kw-pill">${escapeHtml(u.name)} (${u.attack}/${u.life})</span>`).join("")}
          </div>
        </div>
      </div>

      <div class="panel" style="margin-top:14px;max-height:240px;overflow-y:auto;">
        <strong style="font-family:var(--font-display);color:var(--text-gold);">Chronique jusqu'à cette action</strong>
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:0.82rem;">
          ${[...snap.log].reverse().slice(0, 14).map((l) => `<div class="log-entry"><strong>T${l.turn}</strong> ${escapeHtml(l.text)}</div>`).join("")}
        </div>
      </div>
    `;

    document.getElementById("rep-prev")?.addEventListener("click", () => { this.stopPlayback(); this.stepIndex = Math.max(0, this.stepIndex - 1); this.render(); });
    document.getElementById("rep-next")?.addEventListener("click", () => { this.stopPlayback(); this.stepIndex = Math.min(rep.history.length, this.stepIndex + 1); this.render(); });
    document.getElementById("rep-play")?.addEventListener("click", () => {
      if (this.playing) { this.stopPlayback(); this.render(); }
      else this.startTimer();
    });
    document.getElementById("rep-speed")?.addEventListener("click", () => {
      this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1;
      if (this.playing) this.startTimer();
      else this.render();
    });
    document.getElementById("rep-scrubber")?.addEventListener("input", (e) => {
      this.stopPlayback();
      this.stepIndex = Number(e.target.value);
      this.render();
    });
    document.getElementById("rep-branch")?.addEventListener("click", () => {
      this.stopPlayback();
      const branched = this.stateAtStep(rep, this.stepIndex);
      branched.mode = "ai";
      this.app.toast("Reprise en entraînement depuis cet instant !");
      this.app.board.startLocalMatch(branched, {
        viewerSide: "player",
        aiConfig: { side: "opponent", difficultyId: "stratege", personalityId: "ulgod" }
      });
    });
    document.getElementById("rep-list")?.addEventListener("click", () => {
      this.stopPlayback();
      this.activeReplay = null;
      this.render();
    });
  }
}
