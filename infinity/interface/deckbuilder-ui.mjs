import {available,missing,playable} from '../progression/origin.mjs';
import {opening,sampleOpenings} from "../engine/opening.mjs";
import {unitHasKeyword} from "../engine/combat.mjs";
import {library, shelf} from "./library.mjs";
// ============================================================================
// Spellaho : INFINITY — Constructeur de Decks & Assistant de Synergies
// ----------------------------------------------------------------------------
// - Création, édition, duplication, suppression, import/export par code INF2
// - Validation automatique (40-60 cartes, max 4 exemplaires hors terrain)
// - Courbe de mana visuelle, répartition couleurs/types, conseils stratégiques
// - Assistant de synergie autour d'une carte centrale (100 % règles locales)
// - Simulateur de main de départ + Partie d'entraînement immédiate !
// ============================================================================

import { COLOR_META } from "../engine/mana.mjs";
import { DEITIES } from "../engine/deities.mjs";
import {
  DECK_SIZE,
  copyLimit,
  OFFICIAL_DECKS,
  analyzeDeck,
  buildSynergyDeckFromCenterpiece,
  decodeDeckCode,
  encodeDeckCode
} from "../engine/decks.mjs";
import { createRng } from "../engine/random.mjs";
import { escapeHtml, renderCardElement, enlargeCard } from "./card-view.mjs";

export class DeckbuilderView {
  constructor(app) {
    this.app = app;
    this.draft = {
      id: `custom_${Date.now()}`,
      name: "Mon Deck INFINITY",
      deityId: "aldia",
      coverCardId: "aventurier-mythique-daemon",
      entries: []
    };
    this.filterColor = "ALL";
    this.filterKind = "ALL";
    this.search = "";
    this.assistantNotes = [];
  }

  loadOfficialIntoDraft(deckId) {
    const d = OFFICIAL_DECKS.find((x) => x.id === deckId) || OFFICIAL_DECKS[0];
    this.draft = {
      id: `custom_${Date.now()}`,
      name: `${d.name} (Copie)`,
      deityId: d.deityId,
      coverCardId: d.coverCardId,
      entries: [
        ...d.list.lands.map((x) => ({ ...x })),
        ...d.list.creatures.map((x) => ({ ...x })),
        ...d.list.spells.map((x) => ({ ...x }))
      ]
    };
    this.assistantNotes = [];
    this.render();
  }

  assess(){
    const a=analyzeDeck(this.draft.entries,this.app.catalog),n=missing(this.app.profile,this.draft);
    if(n){a.valid=false;a.errors.unshift(n+" exemplaire(s) à obtenir au Sanctuaire.")}
    return a;
  }
  addCard(cardId) {
    const card = this.app.catalog.get(cardId);
    if (!card || card.kind === "token" || card.isSpecialSummon) return;
    const existing = this.draft.entries.find((e) => e.id === cardId);
    if((existing?.copies||0)>=(this.app.profile.ownedCards[cardId]||0))return this.app.toast("Invoque un exemplaire supplémentaire au Sanctuaire.");
    const limit = copyLimit(card);
    if (existing) {
      if (existing.copies >= limit) {
        this.app.toast(`Limite de ${limit} exemplaires atteinte pour ${card.name}.`);
        return;
      }
      existing.copies += 1;
    } else {
      this.draft.entries.push({ id: cardId, copies: 1 });
    }
    this.render();
  }

  removeCard(cardId) {
    const idx = this.draft.entries.findIndex((e) => e.id === cardId);
    if (idx < 0) return;
    this.draft.entries[idx].copies -= 1;
    if (this.draft.entries[idx].copies <= 0) this.draft.entries.splice(idx, 1);
    this.render();
  }

  saveDraft() {
    const analysis = this.assess();
    if (!analysis.valid) {
      this.app.toast(analysis.errors[0] || "Deck invalide.");
      return;
    }
    const saved = {
      ...this.draft,
      colors: analysis.activeColors,
      entries: this.draft.entries.map((e) => ({ ...e }))
    };
    const list = this.app.profile.customDecks;
    const idx = list.findIndex((d) => d.id === saved.id);
    if (idx >= 0) list[idx] = saved;
    else list.push(saved);
    this.app.saveCurrentProfile();
    this.app.toast(`💾 Deck « ${saved.name} » sauvegardé !`);
    this.render();
  }

  simulateOpeningHand() {
    const flat = [];
    for (const e of this.draft.entries) {
      const c = this.app.catalog.get(e.id);
      if (!c) continue;
      for (let i = 0; i < e.copies; i += 1) flat.push(c);
    }
    if (flat.length < 7) {
      this.app.toast("Ajoute au moins 7 cartes pour simuler une main de départ.");
      return;
    }
    const rng = createRng(Date.now());
    const {hand,lands,turns}=opening(flat,rng);
    const stats=sampleOpenings(flat);
    const pct=n=>Math.round(100*n/stats.count)+" %";
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Main de départ</h2>
      <div class="draw-odds"><span>2 à 5 terrains<b>${pct(stats.stable)}</b></span><span>Mana adapté au tour 1<b>${pct(stats.t1)}</b></span><span>Mana adapté d’ici le tour 2<b>${pct(stats.t2)}</b></span></div>
      <p>Sur 200 mains simulées avec les remélanges du jeu. Coûts et couleurs vérifiés hors pioches suivantes, effets et cibles.</p>
      <strong>Terrains · ${lands} &nbsp; Cartes hors terrains finançables · ${turns.filter(Boolean).length}</strong>
      <div class="card-grid" id="sim-hand-grid" style="margin:12px 0;"></div>
      <div class="sim-buttons">
        <button class="btn btn-primary" id="btn-sim-again">Nouvelle main</button>
        <button class="btn" id="btn-sim-close">Fermer</button>
      </div>
    `);
    const grid = document.getElementById("sim-hand-grid");
    hand.forEach((c,i)=>{
      const item=document.createElement("div");item.className="sim-choice";
      const label=document.createElement("b");
      label.textContent=c.kind==="land"?(c.entersTapped?"Terrain engagé":"Terrain disponible"):turns[i]?"Dès le tour "+turns[i]:"Mana insuffisant";
      item.append(label,renderCardElement(c,{onClick:()=>enlargeCard(this.app,c)}));grid.append(item);
    });
    document.getElementById("btn-sim-again")?.addEventListener("click", () => this.simulateOpeningHand());
    document.getElementById("btn-sim-close")?.addEventListener("click", () => this.app.closeModal());
  }

  captureDraft(){
    const snapshot=JSON.stringify(this.draft);
    if(snapshot===this.current)return;
    if(this.current){this.past.push(this.current);if(this.past.length>30)this.past.shift();this.future=[]}
    this.current=snapshot;
    this.app.profile.deckDraft=JSON.parse(snapshot);
    this.app.saveCurrentProfile();
  }

  render() {
    if(this.owner!==this.app.profile){
      if(this.owner)this.draft={id:"custom_"+Date.now(),name:"Mon Deck INFINITY",deityId:"aldia",entries:[],coverCardId:"aventurier-mythique-daemon"};
      this.owner=this.app.profile;this.past=[];this.future=[];
      const d=this.owner.deckDraft;
      if(d&&typeof d.name==="string"&&Array.isArray(d.entries)&&d.entries.every(e=>e&&this.app.catalog.get(e.id)&&Number.isInteger(e.copies)&&e.copies>0))this.draft=structuredClone(d);
      this.current=JSON.stringify(this.draft);
    }
    this.captureDraft();
    const main = document.getElementById("app-main");
    if (!main) return;

    const analysis = this.assess();
    const god=DEITIES.find(d=>d.id===this.draft.deityId)||DEITIES[0];
    const guards=this.draft.entries.reduce((n,e)=>{
      const c=this.app.catalog.get(e.id);
      return n+(c?.kind==="creature"&&(unitHasKeyword(c,"Vigilance")||unitHasKeyword(c,"Défenseur"))?e.copies:0);
    },0);
    const maxCurve = Math.max(1, ...Object.values(analysis.curve));

    const pool = [...this.app.catalog.creatures, ...this.app.catalog.spells, ...this.app.catalog.lands]
      .filter((c) => !c.isSpecialSummon)
      .filter((c) => this.filterColor === "ALL" || c.family === this.filterColor)
      .filter((c) => this.filterKind === "ALL" || c.kind === this.filterKind);

    const savedOptions = [
      ...this.app.profile.customDecks.map((d) => `<option value="custom:${escapeHtml(d.id)}">⭐ ${escapeHtml(d.name)}</option>`),
      ...OFFICIAL_DECKS.map((d) => `<option value="official:${escapeHtml(d.id)}">📚 Modèle : ${escapeHtml(d.name)}</option>`)
    ].join("");

    main.innerHTML = `
      <div class="section-header">
        <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">Forge tes decks de 40 à 60 cartes, analyse ta courbe de mana ou laisse l'assistant bâtir autour d'une carte phare.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <select class="select" id="db-load-preset">
            <option value="">Charger un deck / modèle…</option>
            ${savedOptions}
          </select>
          <button class="btn btn-purple btn-sm" id="db-assistant-btn">Assistant Synergie</button>
          <button class="btn btn-sm" id="db-import-btn">Importer code</button>
          <button class="btn btn-sm" id="db-export-btn">Exporter code</button>
        </div>
      </div>

      ${this.assistantNotes.length > 0 ? `
        <div class="panel" style="margin-bottom:14px;border-color:var(--accent-purple);">
          <strong style="color:#dfbeff;">✨ Analyse de l'Assistant de Deck :</strong>
          ${this.assistantNotes.map((n) => `<div style="font-size:0.86rem;margin-top:4px;">• ${escapeHtml(n)}</div>`).join("")}
        </div>
      ` : ""}

      <button id="deck-switch" class="btn" aria-expanded="${!!this.showDraft}">${this.showDraft ? "Voir les cartes" : "Voir mon deck · " + analysis.total + (analysis.total === 1 ? " carte" : " cartes")}</button>
      <div class="deckbuilder-layout" data-draft="${!!this.showDraft}">
        <!-- Catalogue cliquable -->
        <section>
          <div class="filter-bar">
            <input type="search" class="input" id="db-search" placeholder="Rechercher nom, mot-clé, capacité..." value="${escapeHtml(this.search)}" style="flex:1;min-width:200px;">
            <select class="select" id="db-color">
              <option value="ALL">Toutes énergies</option>
              ${["Blanc", "Bleu", "Noir", "Rouge", "Vert", "Incolore", "Multicolore"].map((c) =>
                `<option value="${c}" ${this.filterColor === c ? "selected" : ""}>${COLOR_META[c]?.symbol || ""} ${c}</option>`
              ).join("")}
            </select>
            <select class="select" id="db-kind">
              <option value="ALL">Tous types</option>
              <option value="creature" ${this.filterKind === "creature" ? "selected" : ""}>Créatures (99)</option>
              <option value="spell" ${this.filterKind === "spell" ? "selected" : ""}>Sorts &amp; Artefacts (61)</option>
              <option value="land" ${this.filterKind === "land" ? "selected" : ""}>Terrains (60)</option>
            </select>
            <span style="font-size:0.82rem;color:var(--text-muted);"><span id="db-result" role="status"></span></span>
          </div>
          <div class="card-grid" id="db-catalog-grid"></div>
        </section>

        <!-- Panneau Deck en cours -->
        <aside class="panel" style="position:sticky;top:76px;">
          <input class="input" id="db-name" value="${escapeHtml(this.draft.name)}" style="width:100%;font-weight:700;margin-bottom:8px;">
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
            <label style="font-size:0.82rem;color:var(--text-muted);">Divinité :</label>
            <select class="select" id="db-deity" style="flex:1;">
              ${DEITIES.map((d) => `<option value="${d.id}" ${this.draft.deityId === d.id ? "selected" : ""}>${d.name} (${d.color})</option>`).join("")}
            </select>
          </div>

          <details class="deity-plan"><summary>Plan de jeu · ${escapeHtml(god.name)}</summary><p>${escapeHtml(god.awakeningDesc)}</p><p>${guards} protecteurs · ${analysis.creatures} créatures · ${analysis.spells} sorts · ${analysis.lands} terrains</p><p>${escapeHtml(god.stages[1].desc)}</p></details>
          <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px;">
            <span>Cartes : <span style="color:${analysis.valid ? "var(--accent-green)" : "#ff8e83"};">${analysis.total} / ${DECK_SIZE}</span></span>
            <span style="font-size:0.8rem;color:var(--text-muted);">🏔️ ${analysis.lands} • 🛡️ ${analysis.creatures} • ✨ ${analysis.spells}</span>
          </div>

          <small>${analysis.activeColors.map(color => `${color} · ${analysis.landSources[color]} sources`).join(" │ ")}</small>
          <!-- Courbe de mana -->
          <div class="curve-bars">
            ${Object.entries(analysis.curve).map(([cost, count]) => `
              <div class="curve-col">
                <span class="curve-lbl">${count}</span>
                <div class="curve-bar" style="height:${Math.round((count / maxCurve) * 52)}px;"></div>
                <span class="curve-lbl">${cost}</span>
              </div>
            `).join("")}
          </div>

          ${analysis.errors.length > 0 ? `
            <div style="font-size:0.78rem;color:#ff9c90;margin:6px 0;">
              ${analysis.errors.map((e) => `<div>⚠️ ${escapeHtml(e)}</div>`).join("")}
            </div>
          ` : `<div style="font-size:0.78rem;color:var(--accent-green);margin:6px 0;">✅ Deck conforme aux règles INFINITY !</div>`}

          ${analysis.advice.length > 0 ? `
            <div style="font-size:0.76rem;color:#ffdf8c;margin:6px 0;">
              ${analysis.advice.map((a) => `<div>💡 ${escapeHtml(a)}</div>`).join("")}
            </div>
          ` : ""}

          <div style="max-height:270px;overflow-y:auto;margin:10px 0;display:flex;flex-direction:column;gap:4px;">
            ${this.draft.entries.length === 0
              ? `<p style="color:var(--text-muted);font-size:0.84rem;">Utilise + pour ajouter une carte ou utilise l’assistant.</p>`
              : this.draft.entries.map((e) => {
                const c = this.app.catalog.get(e.id);
                if (!c) return "";
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:7px;background:rgba(255,255,255,0.05);font-size:0.8rem;">
                    <button class="db-preview" data-id="${c.id}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${COLOR_META[c.family]?.symbol || ""} ${escapeHtml(c.name)} <small style="color:var(--text-muted);">(${c.cost})</small></button>
                    <div style="display:flex;align-items:center;gap:4px;">
                      <button class="btn btn-sm db-dec" data-id="${c.id}" style="padding:2px 7px;">-</button>
                      <strong>${e.copies}</strong>
                      <button class="btn btn-sm db-inc" data-id="${c.id}" style="padding:2px 7px;">+</button>
                    </div>
                  </div>
                `;
              }).join("")}
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="btn btn-primary btn-sm" id="db-save-btn">Sauvegarder</button>
            <button class="btn btn-sm" id="db-test-match-btn" ${analysis.valid ? "" : "disabled"}>Tester vs IA</button>
            <button class="btn btn-sm" id="db-sim-hand-btn">Main de départ</button>
            <button class="btn btn-sm btn-danger" id="db-clear-btn">Vider</button>
          </div>
        </aside>
      </div>
    `;

    document.getElementById("deck-switch").onclick = () => {
      this.showDraft = !this.showDraft;
      this.render();
      document.getElementById("deck-switch").scrollIntoView({block:"start"});
    };
    // Grille de cartes cliquables
    library(this, pool, "db");
    main.querySelectorAll(".db-preview").forEach(b=>b.onclick=()=>enlargeCard(this.app,this.app.catalog.get(b.dataset.id)));
    shelf(this, OFFICIAL_DECKS);
    const tools=document.createElement("div");
    tools.className="draft-tools";
    main.querySelector(".deck-strip").after(tools);
    for(const [label,stack,other] of [["Annuler",this.past,this.future],["Rétablir",this.future,this.past],["Dupliquer"]]){
      const btn=document.createElement("button");btn.className="btn btn-sm";btn.textContent=label;
      btn.disabled=stack?!stack.length:!this.draft.entries.length;
      btn.onclick=()=>{
        if(stack){
          other.push(this.current);this.current=stack.pop();this.draft=JSON.parse(this.current);
          this.owner.deckDraft=JSON.parse(this.current);this.app.saveCurrentProfile();
        }else this.draft={...this.draft,id:"custom_"+Date.now(),name:this.draft.name+" · copie"};
        this.assistantNotes=[];this.render();
      };
      tools.append(btn);
    }
    document.getElementById("db-color")?.addEventListener("change", (e) => { this.filterColor = e.target.value; this.render(); });
    document.getElementById("db-kind")?.addEventListener("change", (e) => { this.filterKind = e.target.value; this.render(); });
    document.getElementById("db-name")?.addEventListener("input", (e) => { this.draft.name = e.target.value;this.owner.deckDraft=structuredClone(this.draft); });
    document.getElementById("db-name").onchange=()=>this.captureDraft();
    document.getElementById("db-deity")?.addEventListener("change", (e) => { this.draft.deityId = e.target.value;this.render(); });

    document.getElementById("db-load-preset")?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val.startsWith("official:")) this.loadOfficialIntoDraft(val.slice(9));
      else if (val.startsWith("custom:")) {
        const found = this.app.profile.customDecks.find((d) => d.id === val.slice(7));
        if (found) {
          this.draft = JSON.parse(JSON.stringify(found));
          this.render();
        }
      }
    });

    document.querySelectorAll(".db-inc").forEach((b) => b.addEventListener("click", () => this.addCard(b.dataset.id)));
    document.querySelectorAll(".db-dec").forEach((b) => b.addEventListener("click", () => this.removeCard(b.dataset.id)));
    document.getElementById("db-save-btn")?.addEventListener("click", () => this.saveDraft());
    document.getElementById("db-sim-hand-btn")?.addEventListener("click", () => this.simulateOpeningHand());
    document.getElementById("db-clear-btn")?.addEventListener("click", () => {
      if (this.draft.entries.length && !confirm("Retirer toutes les cartes du deck en cours ?")) return;
      this.draft.entries = [];
      this.assistantNotes = [];
      this.render();
    });
    document.getElementById("db-test-match-btn")?.addEventListener("click", () => {
      const a = this.assess();
      if (!a.valid) return;
      this.app.launchQuickAiMatch({
        playerDeckSpec: { ...this.draft, colors: a.activeColors },
        playerDeityId: this.draft.deityId
      });
    });

    document.getElementById("db-assistant-btn")?.addEventListener("click", () => {
      const heroes = this.app.catalog.creatures.filter((c) => !c.isSpecialSummon && (c.isLegendary || c.cost >= 3));
      this.app.openModal(`
        <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">✨ Assistant de Synergie INFINITY</h2>
        <p>Choisis une carte centrale : l'assistant analysera ses synergies (Robots antiques, Parasites, Démons, Gel, Soins...) et bâtira un deck complet de 60 cartes expliqué !</p>
        <select class="select" id="ast-center-select" style="width:100%;margin:12px 0;">
          ${heroes.map((c) => `<option value="${c.id}">${escapeHtml(c.name)} (${c.family}, coût ${c.cost})</option>`).join("")}
        </select>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button class="btn btn-primary" id="ast-go">⚡ Construire le deck</button>
          <button class="btn" id="ast-cancel">Annuler</button>
        </div>
      `);
      document.getElementById("ast-go")?.addEventListener("click", () => {
        const cid = document.getElementById("ast-center-select").value;
        const built = buildSynergyDeckFromCenterpiece(cid, this.app.catalog);
        if (built) {
          this.draft = { id: `custom_${Date.now()}`, ...built };
          this.assistantNotes = built.explanations;
          this.app.closeModal();
          this.app.toast(`✨ Deck généré autour de ${this.app.catalog.get(cid)?.name} !`);
          this.render();
        }
      });
      document.getElementById("ast-cancel")?.addEventListener("click", () => this.app.closeModal());
    });

    document.getElementById("db-export-btn")?.addEventListener("click", () => {
      const code = encodeDeckCode(this.draft);
      navigator.clipboard?.writeText(code).catch(() => {});
      this.app.openModal(`
        <h2 style="color:var(--text-gold);margin-top:0;">📤 Code de Partage de Deck</h2>
        <p>Copie ce code pour partager ton deck ou l'importer sur un autre appareil :</p>
        <textarea class="input" style="width:100%;height:110px;">${escapeHtml(code)}</textarea>
        <div style="text-align:right;margin-top:12px;"><button class="btn btn-primary" id="exp-ok">Fermer</button></div>
      `);
      document.getElementById("exp-ok")?.addEventListener("click", () => this.app.closeModal());
    });

    document.getElementById("db-import-btn")?.addEventListener("click", () => {
      this.app.openModal(`
        <h2 style="color:var(--text-gold);margin-top:0;">📥 Importer un Deck par Code</h2>
        <textarea class="input" id="imp-textarea" placeholder="Colle ici ton code INF2-..." style="width:100%;height:110px;"></textarea>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <button class="btn btn-primary" id="imp-go">Importer</button>
          <button class="btn" id="imp-cancel">Annuler</button>
        </div>
      `);
      document.getElementById("imp-go")?.addEventListener("click", () => {
        try {
          const decoded = decodeDeckCode(document.getElementById("imp-textarea").value);
          this.draft = { id: `custom_${Date.now()}`, ...decoded };
          this.app.closeModal();
          this.app.toast(`📥 Deck « ${decoded.name} » importé !`);
          this.render();
        } catch (err) {
          this.app.toast(err.message);
        }
      });
      document.getElementById("imp-cancel")?.addEventListener("click", () => this.app.closeModal());
    });
  }
}
