import {scene} from "./mythic.mjs";
import {chronicle} from "./chronicle.mjs";
import {library} from "./library.mjs";
import {forms,playEvolution} from "./evolution-film.mjs";
import {playFusion} from "./fusion-film.mjs";
// ============================================================================
// Spellaho : INFINITY — Grimoire de Collection & Codex Vivant d'Aetheria
// ----------------------------------------------------------------------------
// - Collection complète des 249 entrées avec filtres combinés & favoris
// - Codex des 6 Divinités (Ascension stades I-IV)
// - Codex des Fusions Découvertes & Arbre d'Évolutions
// - Tableau de bord d'Audit Automatique des 249 cartes (couverture 100 %)
// ============================================================================

import { COLOR_META } from "../engine/mana.mjs";
import { auditCatalog } from "../engine/catalog.mjs";
import { hasVerifiedEffect } from "../engine/effects.mjs";
import { DEITIES } from "../engine/deities.mjs";
import { EVOLUTION_BRANCHES, FUSION_RECIPES } from "../engine/evolutions.mjs";
import { escapeHtml, renderCardElement } from "./card-view.mjs";

export class CodexView {
  constructor(app) {
    this.app = app;
    this.tab = "collection"; // collection | deities | fusions | audit
    this.color = "ALL";
    this.kind = "ALL";
    this.onlyFav = false;
    this.search = "";
  }

  openFullscreenCard(card) {
    const isFav = this.app.profile.favorites.includes(card.id);
    this.app.openModal(`
      <div class="touch-reading" style="display:grid;grid-template-columns:230px 1fr;gap:18px;align-items:start;">
        <img src="${escapeHtml(card.imageResolved)}" alt="${escapeHtml(card.name)}" id="art-zoom" role="button" tabindex="0" aria-label="Agrandir l’illustration" style="width:100%;border-radius:12px;border:2px solid var(--border-gold);">
        <div>
          <h2 style="font-family:var(--font-display);color:var(--text-gold);margin:0 0 4px;">${escapeHtml(card.name)}</h2>
          <p style="margin:0 0 8px;color:var(--text-muted);font-size:0.85rem;">${escapeHtml(card.type)} • ${escapeHtml(card.faction)} • <strong>${escapeHtml(card.rarity)}</strong></p>
          <p>Exemplaires · ${Number(this.app.profile.ownedCards[card.id]||0)} &nbsp; ✦ Maîtrise · ${Number(this.app.profile.heritage?.cards?.[card.id]||0)}</p>
          <p style="color:var(--text-gold)">${card.kind==="land"?"Terrain":"Coût : "+escapeHtml(card.cost ?? 0)}${card.attack!=null?" · Force : "+escapeHtml(card.attack)+" · Vie : "+escapeHtml(card.life):""}</p>
          <p style="margin:8px 0;">${escapeHtml(card.abilityText || "Carte de base.")}</p>
          ${card.flavor ? `<p style="font-style:italic;color:var(--text-muted);border-left:2px solid var(--gold);padding-left:8px;">« ${escapeHtml(card.flavor)} »</p>` : ""}
          <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
            <button class="btn btn-sm ${isFav ? "btn-primary" : ""}" id="codex-fav-btn">${isFav ? "★ Retirer des favoris" : "☆ Ajouter aux favoris"}</button>
            <button class="btn btn-sm" id="codex-close-btn">Fermer</button>
          </div>
        </div>
      </div>
    `);
    const zoom = document.getElementById("art-zoom");
    zoom.onclick = () => {
      const dialog = document.createElement('dialog');
      dialog.className = 'art-dialog';
      const img = new Image();
      img.src = zoom.src; img.alt = zoom.alt;
      const close = document.createElement('button');
      close.textContent = 'Fermer ×'; close.className = 'btn';
      dialog.append(img, close);
      dialog.onclick = () => dialog.close();
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog); dialog.showModal();
    };
    zoom.onkeydown = e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); zoom.click(); } };
    document.getElementById("codex-fav-btn")?.addEventListener("click", () => {
      const idx = this.app.profile.favorites.indexOf(card.id);
      if (idx >= 0) this.app.profile.favorites.splice(idx, 1);
      else this.app.profile.favorites.push(card.id);
      this.app.saveCurrentProfile();
      this.openFullscreenCard(card);
    });
    document.getElementById("codex-close-btn")?.addEventListener("click", () => {
      this.app.closeModal();
      if (document.body.dataset.screen === "codex") this.render();
    });
  }

  render() {
    const main = document.getElementById("app-main");
    if (!main) return;

    const tabBtn = (id, label) =>
      `<button class="btn btn-sm ${this.tab === id ? "btn-primary" : ""}" data-ctab="${id}">${label}</button>`;

    main.innerHTML = `
      <div class="section-header">
        <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">Explore les cartes d’Aetheria et touche une illustration pour l’agrandir.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${tabBtn("collection", `Grimoire (${this.app.catalog.counts.total})`)}
          ${tabBtn("deities", "Divinités (6)")}
          ${tabBtn("fusions", "Fusions & Évolutions")}
          ${tabBtn("heritage","Héritage")}
          ${location.search.includes("debug=1")?tabBtn("audit","Audit"):""}
        </div>
      </div>
      <div id="codex-body"></div>
    `;

    document.querySelectorAll("[data-ctab]").forEach((b) => {
      b.addEventListener("click", () => { this.tab = b.dataset.ctab; this.render(); });
    });

    const body = document.getElementById("codex-body");

    if(this.tab==="heritage")return chronicle(this,body);
    if (this.tab === "collection") {
      const filtered = this.app.catalog.all
        .filter((c) => this.color === "ALL" || c.family === this.color)
        .filter((c) => this.kind === "ALL" || c.kind === this.kind)
        .filter((c) => !this.onlyFav || this.app.profile.favorites.includes(c.id));

      body.innerHTML = `
        <div class="filter-bar">
          <input type="search" class="input" id="cx-search" value="${escapeHtml(this.search)}" placeholder="Rechercher nom, faction, capacité, mot-clé..." style="flex:1;min-width:200px;">
          <select class="select" id="cx-color">
            <option value="ALL">Toutes énergies</option>
            ${Object.keys(COLOR_META).map((c) => `<option value="${c}" ${this.color === c ? "selected" : ""}>${COLOR_META[c].symbol} ${c}</option>`).join("")}
          </select>
          <select class="select" id="cx-kind">
            <option value="ALL">Tous types (${this.app.catalog.counts.total})</option>
            <option value="creature" ${this.kind === "creature" ? "selected" : ""}>Créatures (${this.app.catalog.counts.creatures})</option>
            <option value="spell" ${this.kind === "spell" ? "selected" : ""}>Sorts &amp; Artefacts (${this.app.catalog.counts.spells})</option>
            <option value="land" ${this.kind === "land" ? "selected" : ""}>Terrains (${this.app.catalog.counts.lands})</option>
            <option value="token" ${this.kind === "token" ? "selected" : ""}>Jetons (${this.app.catalog.counts.tokens})</option>
          </select>
          <button class="btn btn-sm ${this.onlyFav ? "btn-primary" : ""}" id="cx-fav">★ Favoris (${this.app.profile.favorites.length})</button>
          <span style="font-size:0.84rem;color:var(--text-muted);"><span id="cx-result" role="status"></span></span>
        </div>
        <div class="card-grid" id="cx-grid"></div>
      `;

      library(this, filtered, "cx");
    document.getElementById("cx-color")?.addEventListener("change", (e) => { this.color = e.target.value; this.render(); });
      document.getElementById("cx-kind")?.addEventListener("change", (e) => { this.kind = e.target.value; this.render(); });
      document.getElementById("cx-fav")?.addEventListener("click", () => { this.onlyFav = !this.onlyFav; this.render(); });
      return;
    }

    if (this.tab === "deities") {
      body.innerHTML = `
        <div class="portal-grid">
          ${DEITIES.map((d) => `
            <article class="panel">
              <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
                <img src="${d.image}" alt="${escapeHtml(d.name)}" style="width:68px;height:68px;border-radius:12px;object-fit:cover;border:2px solid var(--gold);">
                <div>
                  <h3 style="margin:0;color:var(--text-gold);font-family:var(--font-display);">${escapeHtml(d.name)}</h3>
                  <div style="font-size:0.82rem;color:var(--text-muted);">${escapeHtml(d.title)} • ${COLOR_META[d.color]?.symbol || ""} ${d.color}</div>
                </div>
              </div>
              <button class="btn btn-sm" data-ascend="${d.id}">Voir l’ascension</button>
              <p style="font-size:0.84rem;font-style:italic;color:var(--text-muted);">${escapeHtml(d.lore)}</p>
              <p style="font-size:0.82rem;color:#9be2ff;"><strong>Condition d'éveil :</strong> ${escapeHtml(d.awakeningDesc)}</p>
              <div style="display:flex;flex-direction:column;gap:5px;margin-top:8px;">
                ${d.stages.map((s) => `<div style="font-size:0.78rem;padding:6px 8px;border-radius:7px;background:rgba(255,255,255,0.04);"><strong>Stade ${s.stage} (${s.pts} pts) — ${escapeHtml(s.name)} :</strong> ${escapeHtml(s.desc)}</div>`).join("")}
              </div>
            </article>
          `).join("")}
        </div>
      `;
      for(const button of body.querySelectorAll('[data-ascend]'))button.onclick=()=>scene(button.dataset.ascend,this,true);
      return;
    }

    if (this.tab === "fusions") {
      const discovered = new Set(this.app.profile.discoveredFusions || []);
      body.innerHTML = `
        <h3>Daemon · Les trois vies de l’Éternel</h3>
        <div class="daemon-trio">${forms.map((id,i)=>{const card=this.app.catalog.get(id);return `<button class="btn" data-transformation="${i}"><img src="${escapeHtml(card.imageResolved)}" alt=""><span>▷ ${["I","II","III"][i]} · ${escapeHtml(card.name)}</span></button>`}).join("")}</div>
        <div class="panel" style="margin-bottom:16px;">
          <h3 style="margin:0 0 8px;color:var(--text-gold);">🦋 Système d'Évolutions à Embranchement</h3>
          <p style="font-size:0.88rem;color:var(--text-muted);margin:0 0 10px;">À l’exception de Connor, toute créature qui élimine <strong>2 ennemis</strong> ou survit <strong>3 tours</strong> sur l'autel peut accomplir son Évolution permanente :</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div style="padding:10px;border-radius:10px;background:rgba(255,107,61,0.12);border:1px solid #ff7a59;">
              <strong>${EVOLUTION_BRANCHES.offensive.badge}</strong>
              <p style="margin:4px 0 0;font-size:0.84rem;">${EVOLUTION_BRANCHES.offensive.desc}</p><button class="btn film-preview" data-transformation="3">▷ Voir l’évolution</button>
            </div>
            <div style="padding:10px;border-radius:10px;background:rgba(70,182,255,0.12);border:1px solid #56c9ff;">
              <strong>${EVOLUTION_BRANCHES.protective.badge}</strong>
              <p style="margin:4px 0 0;font-size:0.84rem;">${EVOLUTION_BRANCHES.protective.desc}</p><button class="btn film-preview" data-transformation="4">▷ Voir l’évolution</button>
            </div>
          </div>
        </div>

        <article class="panel"><strong>Connor · ${EVOLUTION_BRANCHES.connor.badge}</strong>
          <p>${EVOLUTION_BRANCHES.connor.desc}</p>
          <button class="btn film-preview" data-transformation="5">▷ Voir l’évolution</button>
        </article>
        <h3 style="color:var(--text-gold);">🌀 Recettes de Fusions (${discovered.size}/${FUSION_RECIPES.length} découvertes en combat)</h3>
        <div class="portal-grid">
          ${FUSION_RECIPES.map((r) => {
            const unlocked = discovered.has(r.id);
            return `
              <article class="panel" style="border-color:${unlocked ? "var(--accent-green)" : "var(--border-subtle)"};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="color:var(--text-gold);">${escapeHtml(r.name)}</strong>
                  <span class="kw-pill">${unlocked ? "✅ Découverte" : "🔒 À découvrir"}</span>
                </div>
                <p style="font-size:0.84rem;margin:8px 0;">${escapeHtml(r.desc)}</p>
                <p style="font-size:0.78rem;font-style:italic;color:var(--text-muted);margin:0;">« ${escapeHtml(r.lore)} »</p>
                <button class="btn film-preview" data-film="${r.id}">▷ Voir la cinématique</button>
              </article>
            `;
          }).join("")}
        </div>
      `;
      for(const b of body.querySelectorAll("[data-transformation]")) b.onclick=()=>{
        const i=Number(b.dataset.transformation);
        if(i===5)return playEvolution(this.app,this.app.catalog.get('roi-sorcier-connor'),'connor',true);
        playEvolution(this.app,this.app.catalog.get(forms[i] || (i===3?'valerius':'johanna')),i===3?'offensive':i===4?'protective':null,true);
      };
      for(const b of body.querySelectorAll("[data-film]")) b.onclick=()=>playFusion(this.app,b.dataset.film,[],true);
      return;
    }

    if (this.tab === "audit") {
      const report = auditCatalog(this.app.catalog, hasVerifiedEffect);
      body.innerHTML = `
        <div class="portal-grid" style="margin-bottom:16px;">
          <div class="panel"><h3>Total Catalogue</h3><div style="font-size:2rem;font-weight:900;color:var(--text-gold);">${report.total}</div><small>99 créatures • 61 sorts • 60 terrains • 7 jetons</small></div>
          <div class="panel"><h3>Couverture Moteur</h3><div style="font-size:2rem;font-weight:900;color:var(--accent-green);">${report.coveragePct}%</div><small>${report.verifiedCount}/${report.total} effets reliés &amp; vérifiés</small></div>
          <div class="panel"><h3>Doublons ID</h3><div style="font-size:2rem;font-weight:900;color:${report.duplicateIds.length === 0 ? "var(--accent-green)" : "#ff6b6b"};">${report.duplicateIds.length}</div><small>Identifiants uniques garantis</small></div>
          <div class="panel"><h3>Anomalies Critiques</h3><div style="font-size:2rem;font-weight:900;color:${report.issues.length === 0 ? "var(--accent-green)" : "#ffdf8c"};">${report.issues.length}</div><small>Audit temps réel sur data/*.json</small></div>
        </div>
        <div class="panel" style="max-height:420px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.82rem;">
            <thead>
              <tr style="text-align:left;border-bottom:1px solid var(--border-gold);color:var(--text-gold);">
                <th style="padding:6px;">Nom</th>
                <th>Type</th>
                <th>Énergie</th>
                <th>Coût</th>
                <th>Stats</th>
                <th>Rareté</th>
                <th>Moteur</th>
              </tr>
            </thead>
            <tbody>
              ${report.entries.map((e) => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                  <td style="padding:5px 6px;font-weight:600;">${escapeHtml(e.name)}</td>
                  <td>${escapeHtml(e.kind)}</td>
                  <td>${escapeHtml(e.family)}</td>
                  <td>${e.cost}</td>
                  <td>${e.kind === "creature" || e.kind === "token" ? `${e.attack}/${e.life}` : "—"}</td>
                  <td>${escapeHtml(e.rarity)}</td>
                  <td>${e.effectVerified ? "✅ OK" : "⚠️ À vérifier"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }
}
