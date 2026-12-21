// ============================================================================
// Spellaho : INFINITY — Interface d'Expédition Roguelite d'Aetheria
// ============================================================================

import {
  EXPEDITION_HEROES,
  EXPEDITION_RELICS,
  NARRATIVE_EVENTS,
  addCardToExpeditionDeck,
  createExpeditionCombatMatch,
  createExpeditionRun,
  generateCardRewardChoices,
  grantRandomRelic
} from "../progression/expedition.mjs";
import { loadExpeditionRun, saveExpeditionRun } from "../progression/profile.mjs";
import { audio } from "./audio.mjs";
import { escapeHtml, renderCardElement } from "./card-view.mjs";

export class ExpeditionView {
  constructor(app) {
    this.app = app;
    this.run = loadExpeditionRun();
  }

  startRun(heroId) {
    this.run = createExpeditionRun(heroId, Date.now());
    saveExpeditionRun(this.run);
    audio.playMusic("expedition");
    this.app.toast(`Expédition lancée avec ${this.run.heroName} !`);
    this.render();
  }

  enterNode(stageIdx, nodeId) {
    if (!this.run || stageIdx !== this.run.currentStage) return;
    const stage = this.run.stages[stageIdx];
    const node = stage.nodes.find((n) => n.id === nodeId);
    if (!node || node.completed) return;

    if (node.type === "combat" || node.type === "elite" || node.type === "boss") {
      const match = createExpeditionCombatMatch(this.run, node, this.app.catalog);
      this.app.board.startLocalMatch(match, {
        viewerSide: "player",
        aiConfig: {
          side: "opponent",
          difficultyId: node.type === "boss" ? "archimage" : node.type === "elite" ? "stratege" : "aventurier",
          personalityId: node.type === "boss" ? "bhaal" : "ulgod"
        },
        resumeNode:node.id,
        onMatchFinished: (endState) => this.handleCombatOutcome(endState, node)
      });
      return;
    }

    if (node.type === "sanctuary") {
      this.openSanctuary(node);
      return;
    }

    if (node.type === "merchant") {
      this.openMerchant(node);
      return;
    }

    if (node.type === "event") {
      this.openNarrativeEvent(node);
    }
  }

  completeStage(node) {
    node.completed = true;
    this.run.currentStage += 1;
    if (this.run.currentStage >= this.run.stages.length) {
      this.run.status = "victory";
      this.app.profile.stats.expeditionClears += 1;
      this.app.profile.xp += 350;
      this.app.saveCurrentProfile();
      audio.playSfx("victory");
      this.app.toast("Expédition d'Aetheria terminée ! +350 XP !");
    }
    saveExpeditionRun(this.run.status === "active" ? this.run : null);
    this.render();
  }

  handleCombatOutcome(endState, node) {
    this.app.recordMatch(endState,'player');
    document.body.classList.remove("in-match");
    const won = endState.winner === "player";
    if (!won) {
      this.run.status = "defeat";
      this.run.life = 0;
      this.app.toast("🌑 Ton expédition s'achève dans les brumes d'Aetheria...");
      this.render();
      return;
    }

    // Conserve les PV restants (avec un petit soin de reprise +3 PV)
    this.run.life = Math.min(this.run.maxLife, Math.max(5, endState.sides.player.life + 3));
    this.run.gold += node.rewardGold || 30;
    let newRelic = null;
    if (node.grantsRelic) newRelic = grantRandomRelic(this.run);

    if (node.type === "boss") {
      this.completeStage(node);
      return;
    }

    // Choix de 1 carte parmi 3 en récompense !
    const choices = generateCardRewardChoices(this.run, this.app.catalog, 3);
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">🏆 Victoire ! Choisis ton Butin</h2>
      <p>+${node.rewardGold || 30} Or ${newRelic ? ` • Nouvelle Relique : <strong>${newRelic.icon} ${escapeHtml(newRelic.name)}</strong> !` : ""}</p>
      <p style="font-size:0.86rem;color:var(--text-muted);">Clique sur l'une de ces 3 cartes pour l'ajouter à ton deck d'expédition :</p>
      <div class="card-grid" id="exp-reward-grid" style="justify-content:center;margin:14px 0;"></div>
      <div style="text-align:right;"><button class="btn btn-sm" id="exp-skip-card">Passer la carte</button></div>
    `);
    const grid = document.getElementById("exp-reward-grid");
    for (const card of choices) {
      grid.append(renderCardElement(card, {
        playable: true,
        onClick: () => {
          addCardToExpeditionDeck(this.run, card.id);
          this.app.closeModal();
          this.app.toast(`🃏 ${card.name} ajoutée à ton deck !`);
          this.completeStage(node);
        }
      }));
    }
    document.getElementById("exp-skip-card")?.addEventListener("click", () => {
      this.app.closeModal();
      this.completeStage(node);
    });
  }

  openSanctuary(node) {
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">⛪ ${escapeHtml(node.label)}</h2>
      <p>La lumière apaisante d'Aldia baigne cet autel. Que souhaites-tu faire ?</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;">
        <button class="panel" id="sanc-heal" style="cursor:pointer;text-align:left;">
          <h3 style="margin:0 0 6px;color:var(--accent-green);">💚 Repos Sacré</h3>
          <p style="margin:0;font-size:0.85rem;">Restaure +10 PV (jusqu'au max ${this.run.maxLife}).</p>
        </button>
        <button class="panel" id="sanc-relic" style="cursor:pointer;text-align:left;">
          <h3 style="margin:0 0 6px;color:var(--text-gold);">🌟 Bénédiction</h3>
          <p style="margin:0;font-size:0.85rem;">+4 PV max permanents et +20 Or.</p>
        </button>
      </div>
    `);
    document.getElementById("sanc-heal")?.addEventListener("click", () => {
      this.run.life = Math.min(this.run.maxLife, this.run.life + 10);
      this.app.closeModal();
      this.completeStage(node);
    });
    document.getElementById("sanc-relic")?.addEventListener("click", () => {
      this.run.maxLife += 4;
      this.run.life += 4;
      this.run.gold += 20;
      this.app.closeModal();
      this.completeStage(node);
    });
  }

  openMerchant(node) {
    const stock = generateCardRewardChoices(this.run, this.app.catalog, 3);
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">🪙 ${escapeHtml(node.label)}</h2>
      <p>Ton Or : <strong style="color:var(--text-gold);">${this.run.gold} 🪙</strong> — Chaque carte coûte 25 Or ; une Relique aléatoire coûte 45 Or.</p>
      <div class="card-grid" id="merch-grid" style="justify-content:center;margin:12px 0;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;">
        <button class="btn btn-purple btn-sm" id="merch-relic" ${this.run.gold >= 45 ? "" : "disabled"}>✨ Acheter une Relique (45 Or)</button>
        <button class="btn btn-primary btn-sm" id="merch-leave">Continuer la route ➔</button>
      </div>
    `);
    const grid = document.getElementById("merch-grid");
    for (const card of stock) {
      grid.append(renderCardElement(card, {
        playable: this.run.gold >= 25,
        onClick: () => {
          if (this.run.gold < 25) return this.app.toast("Pas assez d'Or !");
          this.run.gold -= 25;
          addCardToExpeditionDeck(this.run, card.id);
          this.app.toast(`🪙 ${card.name} achetée !`);
          this.openMerchant(node);
        }
      }));
    }
    document.getElementById("merch-relic")?.addEventListener("click", () => {
      if (this.run.gold < 45) return;
      const r = grantRandomRelic(this.run);
      if (r) {
        this.run.gold -= 45;
        this.app.toast(`✨ Relique acquise : ${r.name} !`);
      } else {
        this.app.toast("Tu possèdes déjà toutes les reliques !");
      }
      this.openMerchant(node);
    });
    document.getElementById("merch-leave")?.addEventListener("click", () => {
      this.app.closeModal();
      this.completeStage(node);
    });
  }

  openNarrativeEvent(node) {
    const ev = NARRATIVE_EVENTS.find((e) => e.id === node.eventId) || NARRATIVE_EVENTS[0];
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">❓ ${escapeHtml(ev.title)}</h2>
      <p>${escapeHtml(ev.desc)}</p>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">
        ${ev.choices.map((c) => `<button class="btn" data-evchoice="${c.effect}">${escapeHtml(c.label)}</button>`).join("")}
      </div>
    `);
    document.querySelectorAll("[data-evchoice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const eff = btn.dataset.evchoice;
        if (eff === "heal_gold") {
          this.run.life = Math.min(this.run.maxLife, this.run.life + 6);
          this.run.gold += 15;
        } else if (eff === "blood_relic") {
          this.run.life = Math.max(4, this.run.life - 4);
          const r = grantRandomRelic(this.run);
          if (r) this.app.toast(`✨ Relique obtenue : ${r.name} !`);
        } else if (eff === "buy_legend" && this.run.gold >= 25) {
          this.run.gold -= 25;
          const legs = this.app.catalog.creatures.filter((c) => c.isLegendary && !c.isSpecialSummon);
          const pick = legs[Math.floor(Math.random() * legs.length)];
          if (pick) {
            addCardToExpeditionDeck(this.run, pick.id);
            this.app.toast(`🌟 Carte légendaire obtenue : ${pick.name} !`);
          }
        } else {
          this.run.life = Math.min(this.run.maxLife, this.run.life + 3);
        }
        this.app.closeModal();
        this.completeStage(node);
      });
    });
  }

  render() {
    const main = document.getElementById("app-main");
    if (!main) return;

    if (!this.run) {
      main.innerHTML = `
        <div class="section-header">
          <p style="margin:0;color:var(--text-muted);">Choisis un Héros d'Aetheria, enrichis ton deck au fil des rencontres et conquiers le Sommet Divin.</p>
        </div>
        <div class="portal-grid">
          ${EXPEDITION_HEROES.map((h) => `
            <article class="panel" style="display:flex;flex-direction:column;gap:12px;">
              <div style="display:flex;gap:12px;align-items:center;">
                <img src="${h.avatar}" alt="${escapeHtml(h.name)}" style="width:66px;height:66px;border-radius:12px;object-fit:cover;border:1.5px solid var(--or);">
                <div>
                  <h3 style="margin:0;font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(h.name)}</h3>
                  <div style="font-size:0.82rem;color:var(--text-muted);">${escapeHtml(h.title)} · ${h.startingLife} PV</div>
                </div>
              </div>
              <p style="font-size:0.86rem;margin:0;color:var(--text-muted);">${escapeHtml(h.desc)}</p>
              <button class="btn btn-primary exp-start-btn" data-hero="${h.id}" style="margin-top:auto;">Lancer l'Expédition</button>
            </article>
          `).join("")}
        </div>
      `;
      document.querySelectorAll(".exp-start-btn").forEach((b) => {
        b.addEventListener("click", () => this.startRun(b.dataset.hero));
      });
      return;
    }

    const totalDeckCards = this.run.deckEntries.reduce((s, e) => s + e.copies, 0);
    main.innerHTML = `
      <div class="section-header">
        <div>
          <div style="font-family:var(--font-display);font-size:1.15rem;color:var(--text-gold);font-weight:700;">${escapeHtml(this.run.heroName)}</div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:5px;font-size:0.86rem;color:var(--text-muted);">
            <span>Vie : <strong style="color:var(--text-main);">${this.run.life}/${this.run.maxLife} PV</strong></span>
            <span>Or : <strong style="color:var(--text-gold);">${this.run.gold}</strong></span>
            <span>Deck : <strong style="color:var(--text-main);">${totalDeckCards} cartes</strong></span>
            <span>Reliques : <strong style="color:var(--text-main);">${this.run.relics.map((id) => EXPEDITION_RELICS[id]?.name || id).join(", ")}</strong></span>
          </div>
        </div>
        <button class="btn btn-danger btn-sm" id="exp-abandon">Nouvelle Expédition</button>
      </div>

      ${this.run.status === "victory" ? `
        <div class="panel" style="margin-bottom:16px;border-color:var(--accent-green);text-align:center;">
          <h2 style="color:var(--text-gold);margin:0;">👑 EXPÉDITION TRIOMPHANTE !</h2>
          <p>Tu as conquis le Sommet Divin d'Aetheria avec ${this.run.heroName} !</p>
        </div>
      ` : this.run.status === "defeat" ? `
        <div class="panel" style="margin-bottom:16px;border-color:#ff6352;text-align:center;">
          <h2 style="color:#ff8e83;margin:0;">🌑 EXPÉDITION INTERROMPUE</h2>
          <p>Ton héros est tombé au combat. Retente avec une autre stratégie !</p>
        </div>
      ` : ""}

      <div class="expedition-map">
        ${this.run.stages.map((st) => `
          <div class="expedition-stage ${st.index === this.run.currentStage && this.run.status === "active" ? "current" : ""}">
            <div class="stage-region">Étape ${st.index + 1}/6<br><small style="color:var(--text-muted);">${escapeHtml(st.region)}</small></div>
            <div class="stage-nodes">
              ${st.nodes.map((n) => `
                <button class="map-node ${n.completed ? "done" : ""}" data-stage="${st.index}" data-node="${n.id}" ${st.index === this.run.currentStage && this.run.status === "active" && !n.completed ? "" : "disabled"}>
                  <div style="font-weight:800;font-size:0.95rem;">${n.icon} ${escapeHtml(n.label)}</div>
                  <div style="font-size:0.76rem;color:var(--text-muted);margin-top:4px;">${n.completed ? "✅ Accompli" : st.index === this.run.currentStage ? "➔ Cliquer pour entrer" : "Verrouillé"}</div>
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `;

    document.getElementById("exp-abandon")?.addEventListener("click", () => { this.run = null; saveExpeditionRun(null); this.render(); });
    document.querySelectorAll(".map-node").forEach((btn) => {
      btn.addEventListener("click", () => this.enterNode(Number(btn.dataset.stage), btn.dataset.node));
    });
  }
}
