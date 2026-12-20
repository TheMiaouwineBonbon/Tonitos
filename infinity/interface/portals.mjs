import {PORTALS,RESOURCES_META} from "../engine/summoning.mjs";
import {path} from "../engine/pact.mjs";
import {escapeHtml} from "./card-view.mjs";

import {nextPullRates, RARITIES, classifyCardRarity,keepLimit} from "../engine/summoning.mjs";
import {enlargeCard} from "./card-view.mjs";

function rewardGuide(app,stage,portal,view,daily){
  const p=app.profile;
  const {entries}=nextPullRates(app.catalog,portal,p.summonState.pity);
  const items=entries.map(({card,probability})=>({card,probability,owned:p.ownedCards[card.id]||0,r:RARITIES.find(t=>t.id===classifyCardRarity(card))}));
  items.sort((a,b)=>b.r.rank-a.r.rank||a.owned-b.owned);
  const possible=items.filter(x=>x.probability>0);
  const row=document.createElement('div');
  row.className='reward-banner';
  const thumbs=[...new Map(possible.map(x=>[x.r.id,x])).values()].slice(0,3);
  row.innerHTML=`<button class="btn reward-list">${thumbs.map(x=>'<img alt="" src="'+escapeHtml(x.card.imageResolved)+'">').join('')}Voir les gains · ${possible.length} cartes</button><button class="btn reward-help">Comment invoquer ?</button>`;
  stage.querySelector('.sanctuary-header').after(row);
  const compare=document.createElement('button');
  compare.className='btn';
  compare.textContent='Trouver une carte';
  row.append(compare);
  const discovery=document.createElement('small');
  discovery.textContent='Chance de nouvelle carte · '+possible.reduce((v,x)=>v+(x.owned?0:x.probability*100),0).toLocaleString('fr',{maximumFractionDigits:2})+' % au prochain tirage';
  row.after(discovery);
  compare.onclick=()=>{
    const d=document.createElement('dialog');
    d.className='reward-book';
    d.innerHTML='<header><strong>Où obtenir ma carte ?</strong><button class="btn btn-sm">Fermer ×</button></header><p>Choisis une carte pour comparer les chances du prochain tirage simple. Sélectionner un portail ne dépense rien.</p><div class="reward-filters"><input type="search" aria-label="Nom de la carte" placeholder="Nom de la carte"><select aria-label="Carte recherchée"></select></div><div class="reward-options"></div>';
    document.body.append(d);
    d.onclose=()=>d.remove();
    d.querySelector('header button').onclick=()=>d.close();
    const search=d.querySelector('input'),select=d.querySelector('select'),out=d.querySelector('.reward-options');
    const pools=PORTALS.map(pt=>({pt,entries:nextPullRates(app.catalog,pt,p.summonState.pity).entries}));
    const cards=[...new Set(pools.flatMap(x=>x.entries.map(e=>e.card)))].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
    function display(){
      const card=app.catalog.get(select.value);
      out.replaceChildren();
      if(!card){out.textContent='Aucune carte invocable sous ce nom.';return;}
      const info=document.createElement('button');
      info.className='btn';
      info.textContent=card.name+' · Voir la carte';
      info.onclick=()=>enlargeCard(app,card);
      out.append(info);
      for(const {pt,rate} of pools.map(({pt,entries})=>({pt,rate:entries.find(e=>e.card.id===card.id)?.probability})).filter(x=>x.rate!==undefined).sort((a,b)=>b.rate-a.rate)){
        const button=document.createElement('button');
        button.className='btn';
        const cost=pt.resource==='free_daily'?(daily?'Gratuit':'Disponible demain'):pt.costSingle+' '+(pt.resource==='sceaux'&&pt.costSingle===1?'sceau':RESOURCES_META[pt.resource].short);
        button.textContent=pt.name+' · '+(100*rate).toLocaleString('fr',{maximumFractionDigits:5})+' % · '+cost+' →';
        button.onclick=()=>{d.close();view.selectedPortalId=pt.id;view.render()};
        out.append(button);
      }
    }
    const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    search.oninput=()=>{
      select.replaceChildren(...cards.filter(c=>norm(c.name).includes(norm(search.value))).map(c=>new Option(c.name,c.id)));
      display();
    };
    select.onchange=display;search.oninput();d.showModal();
  };
  function open(help){
    const d=document.createElement('dialog');
    d.className='reward-book';
    d.innerHTML=`<header><strong>${escapeHtml(portal.name)}</strong><button class="btn btn-sm" aria-label="Fermer">Fermer ×</button></header>
    <details ${help?'open':''}><summary>Comment obtenir et utiliser mes cartes ?</summary>
    <p><b>1 · Choisis un portail.</b> ${portal.resource==='free_daily'?'Un tirage gratuit par jour.':'Un tirage coûte '+portal.costSingle+' '+(portal.resource==='sceaux'&&portal.costSingle===1?'sceau':RESOURCES_META[portal.resource].short)+'. Solde actuel • '+(p.resources[portal.resource]||0)+'. '+RESOURCES_META[portal.resource].desc}</p>
    <p><b>2 · Vérifie les gains.</b> Clique sur une carte pour lire son effet. Ferme cette fenêtre, puis appuie sur Invoquer. Retourne les cartes pour découvrir tes gains.</p>
    <p><b>3 · Ouvre Mes decks.</b> Les cartes rejoignent automatiquement ta collection. Ajoute-les à un deck compatible avec leur couleur et enregistre-le. Les exemplaires au-delà de la limite de collection deviennent de l’Éther à dépenser dans la Forge.</p>
    <p><b>Un vœu tous les 10 tirages.</b> Choisis une carte jusqu’à la rareté épique, ou légendaire tous les trois vœux. Consulte Garanties pour suivre les compteurs par rareté.</p></details>
    <p>Chances au prochain tirage simple, garanties incluses. Elles évoluent après chaque carte. La consultation est gratuite.</p>
    <div class="reward-filters"><input type="search" placeholder="Rechercher une carte" aria-label="Rechercher une carte"><select aria-label="Rareté"><option value="">Toutes les raretés</option>${RARITIES.filter(r=>items.some(x=>x.r===r)).map(r=>'<option value="'+r.id+'">'+r.label+'</option>').join('')}</select><label><input type="checkbox"> Non obtenues</label></div>
    <small role="status"></small><div class="reward-grid"></div>`;
    document.body.append(d);
    d.onclose=()=>d.remove();
    d.querySelector('header button').onclick=()=>d.close();
    const grid=d.querySelector('.reward-grid'),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    function show(){
      const term=norm(d.querySelector('input').value),tier=d.querySelector('select').value;
      const list=items.filter(x=>(!tier||tier===x.r.id)&&(!d.querySelector('[type=checkbox]').checked||!x.owned)&&norm(x.card.name).includes(term));
      d.querySelector('[role=status]').textContent=list.length+' cartes · '+list.filter(x=>x.probability>0).length+' disponibles au prochain tirage';
      grid.replaceChildren();
      for(const {card,owned,r,probability} of list){
        const b=document.createElement('button');
        b.style.setProperty('--tier',r.color);
        b.innerHTML=`<img loading="lazy" alt="" src="${escapeHtml(card.imageResolved)}"><strong>${escapeHtml(card.name)}</strong><span>${r.label} · ${(probability*100).toLocaleString('fr',{maximumFractionDigits:5})} %</span><small>${owned>=keepLimit(card)?'Excédent → +'+r.dustValue+' Éther':owned?'En collection ×'+owned:'À découvrir'}</small>`;
        b.onclick=()=>enlargeCard(app,card);
        grid.append(b);
      }
    }
    d.querySelector('.reward-filters').oninput=show;
    show();d.showModal();
  }
  row.querySelector('.reward-list').onclick=()=>open(false);
  row.querySelector('.reward-help').onclick=()=>open(true);
}

const covers=["aldia","uldrid","trios-heros","umi","nilith","ulgod","rena","aventurier-mythique-daemon","bhaal","nilith"];
const names=["Quotidien","Classique","Lumière","Eau","Ombre","Feu","Nature","Champions","Divin","Infinity"];

export function portals(view,root,portal,daily){
  const profile=view.app.profile;
  const strip=root.querySelector(".portal-selector");
  const stage=root.querySelector(".sanctuary-stage");
  const {available,progress}=path(profile);
  const buttons=[...strip.querySelectorAll("button")];
  buttons.forEach((b,i)=>{
    const pt=PORTALS[i];
    const c=view.app.catalog.get(covers[i])||view.app.catalog.creatures[i];
    const img=c.imageResolved||c.image;
    const active=pt.id===portal.id;
    b.setAttribute('aria-pressed',active);
    b.title=pt.name;
    b.innerHTML='<img alt="" src="'+escapeHtml(img)+'"><strong>'+names[i]+'</strong><small>'+(i===0?(daily?'Gratuit ✦':'Déjà reçu'):pt.costSingle+' '+(pt.resource==='sceaux'&&pt.costSingle===1?'sceau':RESOURCES_META[pt.resource].short))+'</small>';
    if(active){
      stage.style.setProperty('--scene','url("'+new URL(img,document.baseURI).href+'")');
      strip.scrollLeft=b.offsetLeft-(strip.clientWidth-b.offsetWidth)/2;
    }
  });
  rewardGuide(view.app,stage,portal,view,daily);
  const wish=stage.querySelector('.wish-path');
  const shortcut=document.createElement("button");
  shortcut.className="wish-link";
  shortcut.textContent=available?'✦ Choisir une carte · '+available+' vœu'+(available>1?'x':''):'✦ Prochain vœu · '+progress+'/10';
  shortcut.onclick=()=>available?wish.querySelector("button").click():wish.scrollIntoView({block:'center'});
  stage.querySelector('.sanctuary-actions').after(shortcut);
  const multi=stage.querySelector('#btn-summon-10');
  if(multi)multi.innerHTML='Invoquer ×10<small>'+portal.costMulti+' '+RESOURCES_META[portal.resource].short+' · Rare ou mieux</small>';
  const single=stage.querySelector('#btn-summon-1');
  single.innerHTML=portal.resource==="free_daily"?(daily?"Invoquer gratuitement":"Reviens demain"):'Invoquer ×1<small>'+portal.costSingle+' '+(portal.costSingle===1&&portal.resource==='sceaux'?'sceau':RESOURCES_META[portal.resource].short)+'</small>';
  if(single.disabled && portal.resource!=="free_daily"){
    const note=document.createElement("small");
    note.textContent='Solde insuffisant · '+profile.resources[portal.resource]+' '+RESOURCES_META[portal.resource].short;
    shortcut.before(note);
  }
  const glyph=stage.querySelector('.grimoire-core');
  glyph.innerHTML='<b>✦</b><strong>'+(single.disabled?'Épuisé':'Invoquer')+'</strong><small>'+(portal.resource==='free_daily'?(daily?'Gratuit':'Demain'):single.querySelector('small').textContent)+'</small>';
}
