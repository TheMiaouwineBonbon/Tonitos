import {PORTALS, nextPullRates, performSummon, wishCost, redeem, RARITY_BY_ID, classifyCardRarity} from '../engine/summoning.mjs';
import {enlargeCard,escapeHtml as esc} from './card-view.mjs';
import {audio} from './audio.mjs';
const currency={or:'Or',cristaux:'Cristaux',fragments:'Fragments'};
const fmt=n=>(100*n).toLocaleString('fr',{maximumFractionDigits:4})+' %';
export class SanctuaryView{
 constructor(app){this.app=app;this.portal=PORTALS[0];this.tab='draw'}
 render(){
  const app=this.app,p=app.profile,c=app.catalog,pt=this.portal,root=document.getElementById('app-main');
  const wishes=p.summonState.wishes||0;
  const tabs=[['draw','Portails'],['pool','Gains et chances'],['wish','Pity · '+wishes+' vœux']];
  root.innerHTML=`<section class="vault">
  <header><div>${Object.entries(currency).map(([k,v])=>'<b>'+p.resources[k]+' '+v+'</b>').join('')}</div>
  <nav>${tabs.map(([k,v])=>'<button data-tab="'+k+'" aria-pressed="'+(k===this.tab)+'">'+v+'</button>').join('')}</nav></header>
  <div class="vportals">${PORTALS.map(x=>`<button data-id="${x.id}" aria-pressed="${pt===x&&this.tab!=='wish'}"><img src="${esc(c.get(x.cover).imageResolved)}" alt=""><span>${currency[x.resource]}</span><strong>${x.name}</strong></button>`).join('')}</div>
  <div class="vbody"></div></section>`;
  const body=root.querySelector('.vbody');
  const go=t=>{this.tab=t;this.render()};
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
  root.querySelectorAll('.vportals button').forEach(b=>b.onclick=()=>{this.portal=PORTALS.find(x=>x.id===b.dataset.id);go(this.tab==='pool'?'pool':'draw')});
  const {entries,tiers}=nextPullRates(c,pt);
  const items=entries.sort((a,b)=>RARITY_BY_ID[classifyCardRarity(b.card)].rank-RARITY_BY_ID[classifyCardRarity(a.card)].rank);
  const tiles=(list,target,action)=>{
   target.replaceChildren();
   for(const {card:x,probability,isNew} of list){
    const r=RARITY_BY_ID[classifyCardRarity(x)],b=document.createElement('button');
    b.style.setProperty('--tier',r.color);
    b.innerHTML=`<img loading="lazy" src="${esc(x.imageResolved)}" alt=""><strong>${esc(x.name)}</strong><span>${r.label}${probability!=null?' · '+fmt(probability):''}</span><small>${isNew?'Nouvelle carte':p.ownedCards[x.id]?'Déjà acquise':action?wishCost(x)+' vœux':'À découvrir'}</small>`;
    b.onclick=()=>action?action(x):enlargeCard(app,x);
    target.append(b);
   }
  };
  if(this.tab==='draw'){
    const price=(n,cost)=>`<button class="btn btn-primary" data-count="${n}" ${p.resources[pt.resource]<cost?'disabled':''}>${n===5?'Tirage simple':'Tirages multiples'} · ${n} cartes<small>${cost} ${currency[pt.resource]}${p.resources[pt.resource]<cost?' · Il manque '+(cost-p.resources[pt.resource]):''}</small></button>`;
    body.innerHTML=`<div class="vhero"><div><small>${pt.costSingle?'GRANDES CHANCES':'CHANCES MOYENNES'} · ${items.length} CARTES</small><h2>${pt.name}</h2>
    <p>${pt.id==='dieux'?'Formes terrestres et divines':pt.id==='champions'?'Héros et créatures légendaires ou mythiques':pt.id==='creatures'?'Créatures rares à mythiques':'Créatures, sorts et terrains de toutes les couleurs'}</p>
    <button class="btn" id="vgains">Voir les gains et les probabilités</button></div><div class="vbuy">${pt.costSingle?price(5,5):''}${price(20,pt.costMulti)}<small>+1 vœu par tirage, quel que soit le format</small></div></div>
    <p>Chaque partie rapporte <b>100 Or et 1 Cristal</b>. Une victoire en ligne ajoute <b>1 Fragment</b>. Un seul exemplaire débloque la carte dans Mes decks, dans la limite des copies autorisées.</p>
    <div class="vhead"><h3>Aperçu des gains</h3><span>${fmt(items.reduce((s,x)=>s+(p.ownedCards[x.card.id]?0:x.probability),0))} de chance de nouveauté par carte</span></div><div class="reward-grid"></div>`;
    const hero=body.querySelector('.vhero');
    hero.dataset.portal=pt.id;
    hero.style.setProperty('--scene','url("'+new URL(c.get(pt.cover).imageResolved,document.baseURI).href+'")');
    body.querySelector('#vgains').onclick=()=>go('pool');
    tiles(items.filter((x,i)=>items.findIndex(y=>classifyCardRarity(x.card)===classifyCardRarity(y.card))===i),body.querySelector('.reward-grid'));
    for(const b of body.querySelectorAll('[data-count]'))b.onclick=()=>{
      if(!b.isConnected)return;
      const next=structuredClone(p);
      const res=performSummon(next,c,{portalId:pt.id,count:+b.dataset.count,claimId:crypto.randomUUID()});
      if(!res.ok)return app.toast(res.error);
      if(!app.commitRewards(next))return;
      audio.playSfx('portal');
      this.render();
      const out=root.querySelector('.vbody');
      out.innerHTML=`<div class="vhead"><h2>${res.results.length} cartes · ${res.results.filter(x=>x.isNew).length} nouvelles · +1 vœu</h2><button class="btn">Retour</button><button class="btn btn-primary">Mes decks</button></div><p>Les nouvelles cartes sont disponibles immédiatement. Les doublons ne s’accumulent pas.</p><div class="reward-grid vresults"></div>`;
      out.querySelector('button').onclick=()=>go('draw');
      out.querySelector('.btn-primary').onclick=()=>app.navigate('deckbuilder');
      tiles(res.results.map(x=>({...x,card:c.get(x.cardId)})),out.querySelector('.reward-grid'));
      out.scrollIntoView({block:'nearest'});
    };
    return;
  }
  const pity=this.tab==='wish';
  const list=pity?c.all.filter(x=>wishCost(x)).map(card=>({card})):items;
  body.innerHTML=`<h2>${pity?'Pity · Choisis ta carte':pt.name}</h2><p>${pity?'Un tirage donne un vœu. Dépense 10 vœux pour une légendaire ou 15 pour une mythique. Clique sur la carte pour confirmer ton choix.':'Chances par carte · '+Object.entries(tiers).filter(([,n])=>n).map(([k,n])=>RARITY_BY_ID[k].label+' '+fmt(n)).join(' · ')}</p>
  <div class="reward-filters"><input type="search" aria-label="Rechercher" placeholder="Nom de carte"><select aria-label="Rareté"><option value="">Toutes les raretés</option>${[...new Set(list.map(x=>classifyCardRarity(x.card)))].map(k=>'<option value="'+k+'">'+RARITY_BY_ID[k].label+'</option>').join('')}</select><label><input type="checkbox" ${pity?'checked':''}> À obtenir</label></div><small role="status"></small><div class="reward-grid"></div>`;
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function update(){
    const q=norm(body.querySelector('input').value),r=body.querySelector('select').value;
    const visible=list.filter(({card:x})=>norm(x.name).includes(q)&&(!r||classifyCardRarity(x)===r)&&(!body.querySelector('[type=checkbox]').checked||!p.ownedCards[x.id]));
    body.querySelector('[role=status]').textContent=visible.length+' cartes';
    tiles(visible,body.querySelector('.reward-grid'),pity?x=>{
      const cost=wishCost(x);
      if(p.ownedCards[x.id]||cost>wishes){if(!p.ownedCards[x.id])app.toast('Il manque '+(cost-wishes)+' vœux.');return enlargeCard(app,x)}
      enlargeCard(app,x,'Obtenir · '+cost+' vœux',()=>{
        const next=structuredClone(p);
        if(redeem(next,c,x.id)&&app.commitRewards(next)){audio.playSfx('ascension');go('wish');app.toast(x.name+' obtenue !')}
      });
    }:null);
  }
  body.querySelector('.reward-filters').oninput=update;update();
 }
}
