import {miniature} from './mini.mjs';
// ============================================================================
// Spellaho : INFINITY — Rendu des Cartes Authentiques & Inspecteur Agrandi
// ============================================================================

import {recipesFor, fusionGroups} from '../engine/evolutions.mjs';
import {artwork} from '../engine/artwork.mjs';
import {decorate} from './atmosphere.mjs';
import { COLOR_META, describeLandProduction, describeManaCost } from "../engine/mana.mjs";
import { KEYWORDS_GLOSSARY } from "../engine/combat.mjs";
import { normalizeKeyword, cardFraming } from "../engine/catalog.mjs";
import { icon, defenderShield } from "./icons.mjs";

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderCardElement(card, opts = {}) {
  const el = document.createElement("article");
  el.className = "inf-card";
  decorate(el,card);
  const focus = cardFraming(card)?.position;
  if(focus) el.style.setProperty("--art-focus",focus);
  el.dataset.family = card.family || "Incolore";
  if (card.uid) el.dataset.uid = card.uid;
  el.dataset.cardId = card.id;
  el.tabIndex = 0;

  if (opts.playable) el.classList.add("playable");
  if (opts.canAttack) el.classList.add("can-attack");
  if (opts.selected) el.classList.add("selected");
  if (opts.validTarget) el.classList.add("valid-target");
  if (card.tapped) el.classList.add("tapped");
  if (card.frozenTurns > 0) el.classList.add("frozen");
  if (opts.evolvable) el.classList.add("evolvable");

  const meta = COLOR_META[card.family] || COLOR_META.Incolore;
  const isUnit = card.kind === "creature" || card.kind === "token";
  const imgSrc = card.imageResolved || card.image || "../Images/Tapis de Jeu/Carte Dos.webp";
  const costHtml = card.kind === "land"
    ? `<img src="${meta.icon}" alt="${escapeHtml(meta.name)}">`
    : `<img src="${meta.icon}" alt=""><span>${card.cost ?? 0}</span>`;

  const kws = (card.keywords || []).slice(0, 3);
  const kwHtml = kws.map((k) => `<span class="kw-pill">${escapeHtml(k)}</span>`).join("");

  const atkBuffed = isUnit && card.baseAttack !== undefined && card.attack > card.baseAttack;
  const lifeBuffed = isUnit && card.baseLife !== undefined && card.life > card.baseLife;
  const lifeWounded = isUnit && card.maxLife !== undefined && card.life < card.maxLife;

  const footerHtml = isUnit
    ? `
      <span class="stat-badge stat-atk ${atkBuffed ? "stat-buffed" : ""}">${card.attack}</span>
      <span class="card-kind-tag">${card.evolved ? "Évoluée" : (card.isToken ? "Jeton" : "")}</span>
      <span class="stat-badge stat-life ${lifeWounded ? "stat-wounded" : lifeBuffed ? "stat-buffed" : ""}">${card.life}</span>
    `
    : `<span class="card-kind-tag">${escapeHtml(card.kind === "land" ? "Terrain" : (card.type || "Sort").split("-")[0])}</span>`;

  el.innerHTML = `
    ${defenderShield(card, 'class="guard-shield"')}
    <div class="card-top">
      <span class="card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</span>
      <span class="card-cost">${costHtml}</span>
    </div>
    <div class="card-art-wrap">
      <img class="card-art" src="${escapeHtml(miniature(card,imgSrc))}" alt="${escapeHtml(card.name)}" loading="lazy" decoding="async">
      <span class="card-family-dot" title="${escapeHtml(meta.name)}">
        <img src="${meta.icon}" alt="${escapeHtml(meta.name)}">
      </span>
    </div>
    <div class="card-body">
      ${kwHtml ? `<div class="card-kw-row">${kwHtml}</div>` : ""}
      <div class="card-text-mini">${escapeHtml(card.abilityText || card.flavor || "")}</div>
    </div>
    <div class="card-footer">${footerHtml}</div>
  `;

  const recipes=recipesFor(card.id);
  if(recipes.length){
    const ready=opts.readyFusions?.length;
    const mark=document.createElement('span');
    mark.className='fusion-sign'+(ready?' fusion-ready':'');
    mark.textContent=ready?'Prête':'Fusion';
    mark.title=(ready?'Fusion prête · ':'Fusion · ')+(ready?opts.readyFusions:recipes.map(r=>r.name)).join(' / ');
    el.append(mark);
  }
  const picture = el.querySelector(".card-art");
  picture.addEventListener("load", () => el.style.setProperty("--picture", "url(" + JSON.stringify(picture.src) + ")"));
  el.setAttribute("aria-label", card.name + " · " + (card.abilityText || card.type || ""));
  if (opts.onClick) el.setAttribute("role","button");
  el.addEventListener("mouseenter", () => showCardInspector(card));
  el.addEventListener("mouseleave", () => hideCardInspector());
  el.addEventListener("focus", () => showCardInspector(card));
  el.addEventListener("blur", () => hideCardInspector());

  if (typeof opts.onClick === "function") {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      opts.onClick(card, el);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        opts.onClick(card, el);
      }
    });
  }

  return el;
}

export function showCardInspector(card) {
  const box = document.getElementById("card-inspector");
  if (!box || !card || document.body.classList.contains("in-match")) return;
  const meta = COLOR_META[card.family] || COLOR_META.Incolore;
  const imgSrc = card.imageResolved || card.image || "../Images/Tapis de Jeu/Carte Dos.webp";
  const isUnit = card.kind === "creature" || card.kind === "token";

  const costText = card.kind === "land"
    ? describeLandProduction(card)
    : describeManaCost(card);

  const kwDetails = (card.keywords || [])
    .map((k) => {
      const info = KEYWORDS_GLOSSARY[normalizeKeyword(k)];
      if (!info) return `<div class="insp-kw-item"><strong>${escapeHtml(k)}</strong></div>`;
      return `<div class="insp-kw-item"><strong>${escapeHtml(info.name)} :</strong> ${escapeHtml(info.detail)}</div>`;
    })
    .join("");

  const buffDetails = (card.buffs || []).length > 0
    ? `<div class="insp-kw-list"><strong>Modificateurs actifs :</strong>${card.buffs.map((b) =>
      `<div class="insp-kw-item">• ${escapeHtml(b.source)} (${b.atk >= 0 ? "+" : ""}${b.atk}/${b.life >= 0 ? "+" : ""}${b.life}${b.keyword ? `, ${b.keyword}` : ""})</div>`
    ).join("")}</div>`
    : "";

  const statsDiff = isUnit
    ? `<p style="margin:6px 0;font-weight:700;">Force : ${card.attack}${card.baseAttack !== undefined && card.attack !== card.baseAttack ? ` <small>(base ${card.baseAttack})</small>` : ""} &nbsp;·&nbsp; Vie : ${card.life}/${card.maxLife || card.life}${card.baseLife !== undefined && (card.maxLife || card.life) !== card.baseLife ? ` <small>(base ${card.baseLife})</small>` : ""}</p>`
    : "";

  const deedNote = card.id === "roi-sorcier-connor" && !card.evolved ? `<p>Pleine puissance automatique · ${card.turnsAlive || 0}/3 tours ou PV sous 50 %</p>` : isUnit && card.uid && !card.evolved
    ? `<p style="font-size:0.75rem;color:#d8b8ff;margin:4px 0;">Évolution : ${card.kills || 0}/2 éliminations ou ${card.turnsAlive || 0}/3 tours de survie</p>`
    : "";

  box.innerHTML = `
    <img class="insp-art" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(card.name)}">
    <h3 class="insp-title">${escapeHtml(card.name)}</h3>
    <p class="insp-sub" style="display:flex;align-items:center;gap:6px;"><img src="${meta.icon}" alt="" style="width:14px;height:14px;"> ${escapeHtml(card.family)} · ${escapeHtml(card.type || card.kind)} · ${escapeHtml(card.rarity || "")}</p>
    <p style="font-size:0.78rem;color:var(--text-gold);margin:4px 0;">${escapeHtml(costText)}</p>
    ${statsDiff}
    ${deedNote}
    <p class="insp-rule">${escapeHtml(card.abilityText || "Aucune capacité spéciale.")}</p>
    ${card.flavor ? `<p class="insp-flavor">« ${escapeHtml(card.flavor)} »</p>` : ""}
    ${kwDetails ? `<div class="insp-kw-list">${kwDetails}</div>` : ""}
    ${buffDetails}
  `;
  box.classList.remove("hidden");
}

export function hideCardInspector() {
  const box = document.getElementById("card-inspector");
  if (box) box.classList.add("hidden");
}

import {cardSvg} from './carte-gabarit.mjs';

export function enlargeCard(app, card, label, action) {
  const full = {...app.catalog.get(card.id), ...card};
  full.abilityName ??= full.subtitle || "Capacité";
  hideCardInspector();
  const dialog = document.createElement('dialog');
  dialog.className = 'card-loupe';
  dialog.setAttribute('aria-label',full.name);
  dialog.innerHTML = cardSvg({...full},{
    elements:app.catalog.elements, prefixe:'largeCard',
    image:p=>encodeURI(p.startsWith('../')?p:'../'+p)
  }) + '<footer></footer>';
  const button = (text, fn) => {
    const b = document.createElement('button');
    b.className = 'btn btn-sm';
    b.textContent = text;
    b.onclick = fn;
    dialog.querySelector('footer').append(b);
    return b;
  };
  const close = () => dialog.close();
  button('Fermer ×',close);
  const art = new Image();
  art.alt = full.name;
  art.src = full.imageResolved;
  art.hidden = true;
  dialog.prepend(art);
  const svg = dialog.querySelector('svg');
  const recipes=recipesFor(full.id);
  if(recipes.length){
    const panel=document.createElement('section');
    panel.className='fusion-info';
    panel.hidden=true;
    const listed=app.catalog;
    for(const recipe of recipes){
      const title=document.createElement('strong');
      title.textContent=recipe.name;
      const partners=fusionGroups(recipe).filter(group=>!group.includes(full.id)).flat();
      const line=document.createElement('p');
      line.textContent=(partners.length?'Avec '+partners.map(id=>listed.get(id)?.name||id).join(' ou '):'Sans partenaire')+
        (recipe.minTurns?' · '+recipe.minTurns+' tours sur le plateau pour chaque carte.':' · Dès que les deux cartes sont en jeu.');
      panel.append(title,line);
    }
    dialog.append(panel);
    const info=button('Fusions',()=>{
      panel.hidden=!panel.hidden;
      info.textContent=panel.hidden?'Fusions':'Masquer les fusions';
    });
    svg.querySelector('image[href="./art292/fusion.webp"]')?.parentNode.addEventListener('click',e=>{e.stopPropagation();info.click()});
  }
  const level=decorate(dialog,full,app);
  if(level>=20){
    const original=artwork[full.id]||({'trios-heros':'Images/Trios des Héros.webp','maree-inversee':null})[full.id];
    const alt=button(original?'Archives':'Estampe',()=>{
      const active=dialog.classList.toggle('alternate3');
      if(original){
        const src=active?'../'+original:full.imageResolved;
        art.src=src;
        svg.querySelector('.illustration3')?.setAttribute('href',src);
      }else dialog.classList.toggle('print3',active);
      alt.textContent=active?'Original':original?'Archives':'Estampe';
    });
  }
  const toggle = button('Illustration',()=>{
    art.hidden = !art.hidden;
    svg.style.display = art.hidden ? 'block' : 'none';
    toggle.textContent = art.hidden ? 'Illustration' : 'Carte';
  });
  svg.onclick = art.onclick = () => toggle.click();
  if(label && action) button(label,()=>{close();action()}).classList.add('btn-primary');
  dialog.onclick = e => {if(e.target===dialog)close()};
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
