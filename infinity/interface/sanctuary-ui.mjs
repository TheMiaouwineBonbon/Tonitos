import {missing} from '../progression/origin.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
import {portals} from "./portals.mjs";
import {renderPath,ritual} from "./pact.mjs";
// ============================================================================
// Spellaho : INFINITY — Le Sanctuaire des Invocations & Forge d'Éther
// ----------------------------------------------------------------------------
// Temple ancestral suspendu, autel circulaire en pierre sculptée, 5 cristaux
// d'énergie, Grimoire d'Invocation flottant, rituel tactile (maintien / clic
// rapide), 6 phases de révélation (Légendaire / Mythique / Divine / INFINITY),
// transparence complète des probabilités & compteurs de garantie, et Forge !
// ============================================================================

import {
  FINISHES,
  PITY_LIMITS,
  PORTALS,
  RARITIES,
  nextPullRates, RARITY_BY_ID,
  RESOURCES_META,
  classifyCardRarity, keepLimit,
  craftCard,
  getPortal,
  performSummon
} from "../engine/summoning.mjs";
import { checkAndClaimMissions } from "../progression/profile.mjs";
import { audio } from "./audio.mjs";

import { escapeHtml, renderCardElement } from "./card-view.mjs";



export class SanctuaryView {
  constructor(app) {
    this.app = app;
    this.selectedPortalId = "classique";
    this.tab = "altar"; // altar | forge | rates
    this.forgeSearch = "";
    this.forgeRarity = "ALL";
    this.holdTimer = null;
    this.charging = false;
    this.lastReveal = null; // { results, flipped: Set, portalId, totalDustGained }
    this.animatingPhase = null; // null | "activating" | "revealing"
  }

  triggerSummon(count = 1) {
    if (this.animatingPhase === "activating" || this.app.screen !== "sanctuary") return;
    const portal = getPortal(this.selectedPortalId);
    const claimId = `sum_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    // Attribution ATOMIQUE AVANT toute animation (aucune perte ni duplication !)
    const candidate=structuredClone(this.app.profile);
    const res = performSummon(candidate, this.app.catalog, {
      portalId: portal.id,
      count,
      seed: Date.now() ^ Math.floor(Math.random() * 1e9),
      claimId
    });

    if (!res.ok) {
      audio.playSfx("error");
      this.app.toast(res.error);
      return;
    }

    const gains=OFFICIAL_DECKS.map(d=>({name:d.name,before:missing(this.app.profile,d),after:missing(candidate,d)}))
      .filter(x=>x.after<x.before).sort((a,b)=>a.after-b.after);
    const missions = checkAndClaimMissions(candidate);
    if(!this.app.commitRewards(candidate))return;
    if (missions.length > 0) {
      this.app.toast(`Mission accomplie : ${missions[0].title} !`);
    }

    // Détermine la plus haute rareté obtenue pour la mise en scène lumineuse
    let topRank = 0;
    let topResult = res.results[0];
    let hasInfinity = false;
    for (const item of res.results) {
      if (item.finish === "infinity") hasInfinity = true;
      const rk = RARITY_BY_ID[item.rarityId].rank;
      if (rk > topRank) { topRank = rk; topResult = item; }
    }

    window.scrollTo(0,0);
    this.lastReveal = {
      portalId: portal.id,
      gains,results: res.results,
      flipped: new Set(),
      totalDustGained: res.totalDustGained,
      topRarityId: topResult.rarityId,
      topCardId: topResult.cardId,
      hasInfinity
    };

    const reduced = this.app.profile.settings.reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      res.results.forEach((_, idx) => this.lastReveal.flipped.add(idx));
      this.animatingPhase = null;
      this.render();
      return;
    }

    this.animatingPhase = "activating";
    audio.playSfx("portal");
    this.render();


  }

  render() {
    const main = document.getElementById("app-main");
    if (!main) return;

    const p = this.app.profile;
    const portal = getPortal(this.selectedPortalId);
    const today = new Date().toISOString().slice(0, 10);
    const dailyReady = p.summonState.lastDailyDate !== today;

    main.classList.toggle("summon-still",!!p.settings.reducedMotion);
    const resBar = Object.values(RESOURCES_META).map((r) => `
      <div class="res-chip" title="${escapeHtml(r.desc)}">
        <span class="res-dot" style="background:${r.color};"></span>
        <span class="res-lbl">${r.short}</span>
        <strong>${p.resources[r.id] ?? 0}</strong>
      </div>
    `).join("");

    main.innerHTML = `
      <div class="sanctuary-topbar">
        <div class="res-strip">${resBar}</div><button class="btn btn-sm" id="togate">✧ Invocation ciblée</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm ${this.tab === "altar" ? "btn-primary" : ""}" data-stab="altar">Portails</button>
          <button class="btn btn-sm ${this.tab === "forge" ? "btn-primary" : ""}" data-stab="forge">Forge</button>
          <button class="btn btn-sm ${this.tab === "rates" ? "btn-primary" : ""}" data-stab="rates">Garanties</button>
        </div>
      </div>
      <div id="sanctuary-body"></div>
    `;

    main.querySelector('#togate').onclick=()=>{this.app.questTab='gate';this.app.navigate('campaign')};
    document.querySelectorAll("[data-stab]").forEach((b) => {
      b.addEventListener("click", () => {
        this.tab = b.dataset.stab;
        this.animatingPhase = null;
        this.render();
      });
    });

    const body = document.getElementById("sanctuary-body");

    if (this.tab === "altar") {
      this.renderAltar(body, portal, dailyReady);
    } else if (this.tab === "forge") {
      this.renderForge(body);
    } else {
      this.renderRatesAndPity(body);
    }
  }

  renderAltar(container, portal, dailyReady) {
    const p = this.app.profile;
    const pity = p.summonState.pity;

    // Écran cinématique d'activation ou de révélation des cartes invoquées
    if (this.lastReveal) {
      const topRar = RARITY_BY_ID[this.lastReveal.topRarityId];


      if (this.animatingPhase === "activating") return ritual(this,container,topRar);

      // Phase de retournement & résultats
      const discoveries=this.lastReveal.results.filter(x=>x.isNew).length;
      const allFlipped = this.lastReveal.flipped.size >= this.lastReveal.results.length;
      container.innerHTML = `
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;font-family:var(--font-display);color:var(--text-gold);">${allFlipped ? "Bilan · "+discoveries+(discoveries===1?" découverte":" découvertes") : "Révélation · "+this.lastReveal.flipped.size+" / "+this.lastReveal.results.length}</h3>
              <p style="margin:4px 0 0;font-size:0.84rem;color:var(--text-muted);">${allFlipped?this.lastReveal.gains.slice(0,3).map(x=>escapeHtml(x.name)+" · "+(x.after?(60-x.after)+"/60":"Deck débloqué !")+"<br>").join(""):""}${allFlipped ? escapeHtml(getPortal(this.lastReveal.portalId).name) : "Touche une carte ou révèle toute la série."}${this.lastReveal.totalDustGained > 0 ? ` · +${this.lastReveal.totalDustGained} Poussière d'Éther (doublons)` : ""}</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${!allFlipped ? `<button class="btn btn-primary btn-sm" id="btn-flip-all">Tout révéler</button>` : ""}
              <button class="btn btn-sm" id="btn-close-reveal">Retour</button>
            </div>
          </div>

          <div class="reveal-grid" id="reveal-grid"></div>
        </div>
      `;

      if(allFlipped)renderPath(this.app,container.querySelector(".panel"));
      const grid = document.getElementById("reveal-grid");
      this.lastReveal.results.forEach((item, idx) => {
        const flipped = this.lastReveal.flipped.has(idx);
        const slot = document.createElement("div");
        slot.className = `reveal-slot ${flipped ? "is-flipped" : ""} rarity-${item.rarityId} finish-${item.finish}`;

        slot.style.setProperty("--delay", (this.lastReveal.cascade ? idx*65 : 0)+"ms");
        if(flipped && (this.lastReveal.cascade || this.lastReveal.fresh===idx))slot.classList.add("just-drawn");
        if (!flipped) {
          slot.tabIndex=0;slot.setAttribute("role","button");slot.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();slot.click()}};
          slot.innerHTML = `
            <div class="card-back-reveal" style="border-color:${item.rarityColor};box-shadow:0 0 24px ${item.rarityColor}55;">
              <img src="../Images/Tapis de Jeu/Carte Dos.webp" alt="Dos de carte">
              <span class="reveal-badge" style="color:${item.rarityColor};">${escapeHtml(item.rarityLabel)}</span>
              <small style="color:var(--text-muted);font-size:0.7rem;">Toucher pour révéler</small>
            </div>
          `;
          slot.addEventListener("click", () => {
            this.lastReveal.fresh=idx;
            this.lastReveal.flipped.add(idx);
            audio.playSfx(RARITY_BY_ID[item.rarityId].rank >= 4 ? "ascension" : "summon");
            this.render();
          });
        } else {
          const cardDef = this.app.catalog.get(item.cardId);
          const cardEl = renderCardElement(cardDef, { onClick: () => this.app.codex.openFullscreenCard(cardDef) });
          if (item.finish !== "classique") cardEl.classList.add(`card-finish-${item.finish}`);
          slot.append(cardEl);
          const metaDiv = document.createElement("div");
          metaDiv.className = "reveal-meta";
          metaDiv.innerHTML = `
            <span style="color:${item.rarityColor};font-weight:700;">${escapeHtml(item.rarityLabel)}</span>
            ${item.finish !== "classique" ? `<span class="kw-pill">${escapeHtml(FINISHES[item.finish].label)}</span>` : ""}
            ${item.isNew ? `<span class="kw-pill" style="border-color:var(--accent-green);color:var(--accent-green);">NOUVELLE</span>` : ""}
            ${item.convertedDust > 0 ? `<small style="color:#8de8b5;">+${item.convertedDust} Éther</small>` : `<small style="color:var(--text-muted);">Possédées : ${item.newCount}</small>`}
          `;
          slot.append(metaDiv);
        }
        grid.append(slot);
      });


      this.lastReveal.cascade=false;
      this.lastReveal.fresh=null;
      if(allFlipped){
        const actions=document.getElementById("btn-close-reveal").parentElement;
        const decks=document.createElement('button');
        decks.className='btn btn-primary btn-sm';
        decks.textContent='Mes decks';
        decks.onclick=()=>{this.lastReveal=null;this.animatingPhase=null;this.app.navigate('deckbuilder')};
        actions.prepend(decks);
        grid.insertAdjacentHTML('beforebegin','<p>Gains enregistrés. Ajoute tes cartes dans Mes decks ou utilise ton Éther dans la Forge.</p>');
        const wish=container.querySelector("#wish-open");
        if(wish && !wish.disabled){
          const choose=document.createElement("button");
          choose.className="btn btn-primary btn-sm";
          choose.textContent="✦ Utiliser un vœu";
          choose.onclick=()=>wish.click();
          actions.prepend(choose);
        }
        if(discoveries && discoveries<this.lastReveal.results.length){
          const filter=document.createElement("button");
          filter.className="btn btn-sm";
          filter.textContent="Nouveautés";
          filter.onclick=()=>{
            const only=filter.getAttribute("aria-pressed")!=="true";
            filter.setAttribute("aria-pressed",only);
            filter.textContent=only?"Tout afficher":"Nouveautés";
            [...grid.children].forEach((slot,i)=>slot.style.display=only&&!this.lastReveal.results[i].isNew?"none":"");
          };
          actions.prepend(filter);
        }
      }
      document.getElementById("btn-flip-all")?.addEventListener("click", () => {
        this.lastReveal.cascade=true;
        this.lastReveal.results.forEach((_, idx) => this.lastReveal.flipped.add(idx));
        audio.playSfx("ascension");
        this.render();
      });
      document.getElementById("btn-close-reveal")?.addEventListener("click", () => {
        window.scrollTo(0,0);
        this.lastReveal = null;
        this.animatingPhase = null;
        this.render();
      });
      return;
    }

    // Vue principale du Sanctuaire : Sélecteur de Portails + Autel Circulaire Interactif
    const canSingle = portal.resource === "free_daily"
      ? dailyReady
      : (p.resources[portal.resource] || 0) >= portal.costSingle;
    const canMulti = portal.costMulti != null && (p.resources[portal.resource] || 0) >= portal.costMulti;

    container.innerHTML = `
      <div class="sanctuary-layout">
        <!-- Liste des 10 Portails (Quotidien, Classique, 5 Élémentaires, Champions, Divin, INFINITY) -->
        <aside class="portal-selector">
          ${PORTALS.map((pt) => `
            <button class="portal-item ${pt.id === portal.id ? "active" : ""}" data-pid="${pt.id}">
              <strong>${escapeHtml(pt.name)}</strong>
              <small>${escapeHtml(pt.subtitle)}</small>
            </button>
          `).join("")}
        </aside>

        <!-- Temple & Autel Circulaire Interactif -->
        <section class="sanctuary-stage sanctuary-stage--${portal.theme}">
          <div class="sanctuary-header">
            <h2 style="font-family:var(--font-display);color:var(--text-gold);margin:0;">${escapeHtml(portal.name)}</h2>
            <p style="margin:4px 0 0;color:var(--text-muted);font-size:0.88rem;">${escapeHtml(portal.subtitle)}</p>
          </div>

          <!-- Autel Tactile : maintenir le Grimoire ou cliquer le bouton rapide -->
          <div class="sanctuary-altar-wrap">
            <button class="sanctuary-grimoire" id="grimoire-touch-btn" title="Maintiens pour concentrer l'énergie ou clique pour invoquer">
              <div class="grimoire-ring"></div>
              <div class="grimoire-crystals">
                <img src="../Images/Types/Lumieres.webp" class="gc c0" alt="">
                <img src="../Images/Types/Eau.webp" class="gc c1" alt="">
                <img src="../Images/Types/Tenebres.webp" class="gc c2" alt="">
                <img src="../Images/Types/Feu.webp" class="gc c3" alt="">
                <img src="../Images/Types/Plantes.webp" class="gc c4" alt="">
              </div>
              <div class="grimoire-core">
                <span style="font-family:var(--font-display);font-size:1.15rem;color:var(--text-gold);">Grimoire</span>
                <small style="font-size:0.72rem;color:var(--text-muted);">Toucher ou maintenir</small>
              </div>
            </button>
          </div>

          <div class="sanctuary-actions">
            <button class="btn btn-primary" id="btn-summon-1" ${canSingle ? "" : "disabled"}>Invoquer ×1</button>
            ${portal.costMulti != null ? `
              <button class="btn btn-purple" id="btn-summon-10" ${canMulti ? "" : "disabled"}>
                Invoquer ×10
              </button>
            ` : ""}
          </div>

          <!-- Compteurs de garantie visibles en direct -->
          <div class="pity-strip">
            <span>Rare+ : <strong>${pity.rare}/${PITY_LIMITS.rare}</strong></span>
            <span>Épique+ : <strong>${pity.epique}/${PITY_LIMITS.epique}</strong></span>
            <span>Légendaire+ : <strong>${pity.legendaire}/${PITY_LIMITS.legendaire}</strong></span>
            <span>Mythique+ : <strong>${pity.mythique}/${PITY_LIMITS.mythique}</strong></span>
            <span>Divine : <strong>${pity.divine}/${PITY_LIMITS.divine}</strong></span>
          </div>
        </section>
      </div>
    `;

    renderPath(this.app,container.querySelector(".sanctuary-stage"));
    portals(this,container,portal,dailyReady);
    document.querySelectorAll(".portal-item").forEach((b) => {
      b.addEventListener("click", () => {
        this.selectedPortalId = b.dataset.pid;
        this.render();
      });
    });

    document.getElementById("btn-summon-1")?.addEventListener("click", () => this.triggerSummon(1));
    document.getElementById("btn-summon-10")?.addEventListener("click", () => this.triggerSummon(10));

    // Rituel tactile sur le Grimoire (appui maintenu ou simple clic)
    const grim = document.getElementById("grimoire-touch-btn");
    if (grim) grim.disabled = !canSingle;
    if (grim && canSingle) {
      grim.onclick = e => { if(e.detail === 0) this.triggerSummon(1); };
      grim.addEventListener("pointerdown", () => {
        grim.classList.add("is-charging");
        this.holdTimer = setTimeout(() => {
          this.holdTimer = null;
          grim.classList.remove("is-charging");
          if (grim.isConnected) this.triggerSummon(1);
        }, 550);
      });
      const cancelHold = () => {
        if (this.holdTimer) { clearTimeout(this.holdTimer); this.holdTimer = null; }
        grim.classList.remove("is-charging");
      };
      grim.addEventListener("pointerup", () => {
        if (this.holdTimer) {
          cancelHold();
          this.triggerSummon(1);
        }
      });
      grim.addEventListener("pointerleave", cancelHold);
      grim.addEventListener("pointercancel", cancelHold);
    }
  }

  renderForge(container) {
    const p = this.app.profile;
    const craftable = this.app.catalog.all
      .filter((c) => c.kind !== "token" && !c.isSpecialSummon)
      .filter((c) => this.forgeRarity === "ALL" || classifyCardRarity(c) === this.forgeRarity)
      .filter((c) => !this.forgeSearch.trim() || `${c.name} ${c.family} ${c.abilityText}`.toLowerCase().includes(this.forgeSearch.toLowerCase()));

    container.innerHTML = `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;font-family:var(--font-display);color:var(--text-gold);">Forge d'Éther — Fabrication Directe</h3>
            <p style="margin:4px 0 0;font-size:0.85rem;color:var(--text-muted);">Ne dépends jamais uniquement du hasard : fabrique directement n'importe quelle carte avec ta Poussière d'Éther (${p.resources.poussiere} disponibles).</p>
          </div>
        </div>
        <div class="filter-bar">
          <input class="input" id="forge-search" value="${escapeHtml(this.forgeSearch)}" placeholder="Rechercher une carte à fabriquer…" style="flex:1;min-width:200px;">
          <select class="select" id="forge-rar">
            <option value="ALL">Toutes raretés</option>
            ${RARITIES.map((r) => `<option value="${r.id}" ${this.forgeRarity === r.id ? "selected" : ""}>${r.label} (${r.craftCost} Éther)</option>`).join("")}
          </select>
        </div>
        <div class="forge-list" id="forge-list"></div>
      </div>
    `;

    const listEl = document.getElementById("forge-list");
    for (const card of craftable.slice(0, 60)) {
      const rar = RARITY_BY_ID[classifyCardRarity(card)];
      const owned = Number(p.ownedCards[card.id] || 0);
      const canCraft = owned>0 && owned < keepLimit(card) && (p.resources.poussiere || 0) >= rar.craftCost;
      const row = document.createElement("div");
      row.className = "forge-row";
      row.innerHTML = `
        <img src="${escapeHtml(card.imageResolved)}" alt="" style="width:42px;height:42px;border-radius:8px;object-fit:cover;border:1px solid ${rar.color};">
        <div style="flex:1;min-width:0;">
          <div style="font-family:var(--font-display);font-weight:700;">${escapeHtml(card.name)}</div>
          <div style="font-size:0.76rem;color:${rar.color};">${rar.label} · ${escapeHtml(card.family)} · Possédées : ${owned}/${keepLimit(card)}</div>
        </div>
        <button class="btn btn-sm ${canCraft ? "btn-primary" : ""}" data-craft="${card.id}" ${canCraft ? "" : "disabled"}>
          ${!owned?"À invoquer":owned >= keepLimit(card) ? "Complet" : `Fabriquer (${rar.craftCost} Éther)`}
        </button>
      `;
      row.querySelector("[data-craft]")?.addEventListener("click", () => {
        const candidate=structuredClone(p);
        const res = craftCard(candidate, this.app.catalog, card.id);
        if (!res.ok) return this.app.toast(res.error);
        if(!this.app.commitRewards(candidate))return;
        audio.playSfx("ascension");
        this.app.toast(`${card.name} fabriquée !`);
        this.render();
      });
      listEl.append(row);
    }

    document.getElementById("forge-search")?.addEventListener("input", (e) => { const position=e.target.selectionStart;this.forgeSearch=e.target.value;this.render();const box=document.getElementById("forge-search");box.focus({preventScroll:true});box.setSelectionRange(position,position); });
    document.getElementById("forge-rar")?.addEventListener("change", (e) => { this.forgeRarity = e.target.value; this.render(); });
  }

  renderRatesAndPity(container) {
    const portal=getPortal(this.selectedPortalId);
    const {entries,tiers}=nextPullRates(this.app.catalog,portal,this.app.profile.summonState.pity);
    const pity = this.app.profile.summonState.pity;
    container.innerHTML = `
      <div class="portal-grid">
        <div class="panel">
          <h3 style="margin:0 0 10px;font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(portal.name)}</h3><p>Prochain tirage simple, garanties actuelles incluses. Les taux évoluent après chaque carte.</p>
          <details><summary>Voir les ${entries.length} cartes et leurs chances</summary><div style="max-height:34dvh;overflow:auto">${entries.map(({card,probability})=>`<p>${escapeHtml(card.name)} · ${(probability*100).toLocaleString("fr",{maximumFractionDigits:4})} %</p>`).join("")}</div></details>
          <table style="width:100%;border-collapse:collapse;font-size:0.84rem;">
            <thead>
              <tr style="text-align:left;border-bottom:1px solid var(--border-gold);color:var(--text-gold);">
                <th style="padding:6px 0;">Rareté</th>
                <th>Taux</th>
                <th>Fabrication</th>
                <th>Doublon → Éther</th>
              </tr>
            </thead>
            <tbody>
              ${RARITIES.map((r) => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                  <td style="padding:6px 0;color:${r.color};font-weight:700;">${r.label}</td>
                  <td>${(tiers[r.id] * 100).toFixed(1)} %</td>
                  <td>${r.craftCost}</td>
                  <td>+${r.dustValue}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          <p style="font-size:0.78rem;color:var(--text-muted);margin-top:10px;">Les finitions cosmétiques (Brillante, Holographique, Dorée, INFINITY) sont tirées séparément et ne donnent aucun avantage en combat.</p>
        </div>

        <div class="panel">
          <h3 style="margin:0 0 10px;font-family:var(--font-display);color:var(--text-gold);">Garanties du prochain tirage</h3>
          <p style="font-size:0.84rem;color:var(--text-muted);">Une carte de rareté supérieure réinitialise également les garanties inférieures. Total invoqué : <strong>${pity.totalPulls}</strong>.</p>
          ${Object.entries(PITY_LIMITS).map(([rid, max]) => {
            const cur = pity[rid] || 0;
            const pct = Math.min(100, Math.round((cur / max) * 100));
            const r = RARITY_BY_ID[rid];
            return `
              <div style="margin:10px 0;">
                <div style="display:flex;justify-content:space-between;font-size:0.82rem;">
                  <span style="color:${r.color};font-weight:700;">${r.label} ou supérieure</span>
                  <span>${cur} / ${max}</span>
                </div>
                <div class="ascension-track" style="margin-top:4px;"><div class="ascension-fill" style="width:${pct}%;"></div></div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }
}
