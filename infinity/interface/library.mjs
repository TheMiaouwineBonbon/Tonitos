import {miniature} from './mini.mjs';
import {available,missing,playable} from '../progression/origin.mjs';
import {classifyCardRarity} from "../engine/summoning.mjs";
import {enlargeCard,renderCardElement, escapeHtml} from "./card-view.mjs";

export function shelf(view, official) {
  const select = document.querySelector("#db-load-preset");
  const strip = document.createElement("div");
  strip.className = "deck-strip";
  select.closest(".section-header").after(strip);
  const own = view.app.profile.customDecks;
  [...own,...official].forEach((deck,i)=>{
    const cover = view.app.catalog.get(deck.coverCardId);
    const button = document.createElement("button");
    button.innerHTML = (cover ? '<img alt="" loading="lazy" src="'+escapeHtml(miniature(cover) || "")+'">' : "") +
      '<small>'+(i<own.length?"Personnel":"Modèle")+'</small><strong>'+escapeHtml(deck.name)+'</strong>';
    const needed=missing(view.app.profile,deck);
    if(needed)button.querySelector('small').textContent=needed+' à obtenir';
    const score=view.app.profile.heritage?.decks?.[deck.id];
    if(score)button.querySelector('small').textContent+=' · '+score.wins+'/'+score.games+' V';
    button.onclick = ()=>{
      select.selectedIndex = i+1;
      select.dispatchEvent(new Event("change"));
    };
    strip.append(button);
  });
  strip.scrollLeft = view.stripOffset || 0;
  strip.onscroll = ()=>view.stripOffset=strip.scrollLeft;
}

const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();

export function library(view, cards, prefix) {
  const db = prefix==="db";
  if(view.owned===undefined)view.owned="yes";
  const get = key=>document.getElementById(prefix+"-"+key);
  const grid = get(db?"catalog-grid":"grid");
  const search = get("search");
  search.placeholder="Nom, faction, capacité…";
  const bar = search.parentElement;
  bar.classList.add("library-tools");
  bar.insertAdjacentHTML("beforeend",`
    <select class="select lib-owned" aria-label="Possession"><option value="">Possession</option><option value="yes">Possédées</option><option value="no">Manquantes</option><option value="foil">Finitions</option></select>
    <select class="select lib-tier" aria-label="Rareté"><option value="">Rareté</option><option value="commune">Commune</option><option value="peu-commune">Peu commune</option><option value="rare">Rare</option><option value="epique">Épique</option><option value="legendaire">Légendaire</option><option value="mythique">Mythique</option><option value="divine">Divine</option></select>
    <select class="select lib-sort" aria-label="Trier les cartes">
      <option value="base">Tri initial</option><option value="master">Maîtrise</option><option value="az">Nom A–Z</option>
      <option value="low">Mana ↑</option><option value="high">Mana ↓</option>
    </select>
    <button class="btn btn-sm lib-toggle" aria-pressed="${!!view.compact}">Compact</button>
    <button class="btn btn-sm lib-reset">Réinitialiser</button>`);
  for(const key of ["owned","tier"]){
    const select=bar.querySelector(".lib-"+key);
    select.value=view[key]||"";
    select.onchange=()=>{view[key]=select.value;view.render()};
  }
  const p=view.app.profile;
  const mastery=c=>p.heritage?.cards?.[c.id]||0;
  cards=cards.filter(c=>(!view.tier||classifyCardRarity(c)===view.tier)&&(!view.owned||(view.owned==="foil"?p.cardFinishes?.[c.id]?.length:view.owned==="yes"?p.ownedCards[c.id]>0:!p.ownedCards[c.id])));
  const sort=bar.querySelector(".lib-sort");
  sort.value=view.sortBy || "base";
  sort.onchange=()=>{view.sortBy=sort.value;view.render()};
  grid.classList.toggle("compact",!!view.compact);
  bar.querySelector(".lib-toggle").onclick=e=>{
    view.compact=grid.classList.toggle("compact");
    e.currentTarget.setAttribute("aria-pressed",view.compact);
  };
  bar.querySelector(".lib-reset").onclick=()=>{
    view.owned=view.tier="";view.search="";view.onlyFav=false;view.sortBy="base";
    view[db?"filterColor":"color"]=view[db?"filterKind":"kind"]="ALL";
    view.render();
  };
  const az=(a,b)=>a.name.localeCompare(b.name,"fr");
  if(sort.value==="master")cards.sort((a,b)=>mastery(b)-mastery(a)||az(a,b));
  else if(sort.value==="az") cards.sort(az);
  else if(sort.value!=="base") cards.sort((a,b)=>((a.cost||0)-(b.cost||0))*(sort.value==="low"?1:-1)||az(a,b));
  const entries=cards.map(card=>{
    const node=document.createElement("div");
    node.className=mastery(card)>=5?"library-item mastered":"library-item";
    const inspect=()=>db ? enlargeCard(view.app,card,"Ajouter",plus) : view.app.codex.openFullscreenCard(card);
    const plus=()=>view.addCard(card.id);
    node.append(renderCardElement(card,{onClick:inspect}));
    const actions=document.createElement("div");
    const control=(label,title,fn)=>{
      const button=document.createElement("button");
      button.textContent=label;
      button.setAttribute("aria-label",title+" · "+card.name);
      button.onclick=fn;
      actions.append(button);
      return button;
    };
    if(db){
      const qty=view.draft.entries.find(e=>e.id===card.id)?.copies || 0;
      control("Voir","Examiner",inspect);
      control("−","Retirer",()=>view.removeCard(card.id)).disabled=!qty;
      actions.append(String(qty));
      control("+","Ajouter",plus);
    }else{
      const fav=view.app.profile.favorites;
      control("Détails","Examiner",inspect);
      const star=control("","Favori",()=>{
        const i=fav.indexOf(card.id);
        if(i<0) fav.push(card.id); else fav.splice(i,1);
        view.app.saveCurrentProfile();
        if(view.onlyFav) view.render();
        else {paint();get("fav").textContent="★ Favoris ("+fav.length+")"}
      });
      const paint=()=>{
        star.textContent=fav.includes(card.id)?"★":"☆";
        star.setAttribute("aria-pressed",fav.includes(card.id));
      };
      paint();
    }
    node.append(actions);
    const owned=view.app.profile.ownedCards[card.id]||0;
    if(!card.isSpecialSummon&&card.kind!=="token"){const badge=document.createElement("small");badge.className="bond-count";badge.textContent=owned?"Débloquée":"À invoquer";node.insertBefore(badge,actions)}
    grid.append(node);
    return {node,text:normalize([card.name,card.type,card.family,card.faction,card.rarity,card.abilityText,...(card.keywords||[])].join(" "))};
  });
  search.oninput=()=>{
    view.search=search.value;
    const words=normalize(view.search).split(/\s+/);
    let count=0;
    for(const {node,text} of entries){
      node.hidden=!words.every(word=>text.includes(word));
      if(!node.hidden) count++;
    }
    get("result").textContent=count?count+(count===1?" carte":" cartes"):"Aucun résultat";
  };
  search.oninput();
}
