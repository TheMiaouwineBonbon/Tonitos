import {recordMatchOutcome} from '../progression/profile.mjs';
import {OFFICIAL_DECKS as decks} from '../engine/decks.mjs';
import {book,paths,tasks,encounter,complete,collect,milestones,balance} from '../progression/conquest.mjs';
import {missing} from '../progression/origin.mjs';
import {escapeHtml as esc} from './card-view.mjs';
const names={deck:'Deck',family:'Famille',card:'Carte précise'};
const opt=(v,label,selected)=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(label)+'</option>';
export function conquest(app,tab='route',id=app.profile.starterId,chapter,patron){
 const p=app.profile,c=app.catalog,q=book(p),root=document.querySelector('#app-main');
 const d=decks.find(x=>x.id===id)||decks[0],r=paths[d.id],step=q.wins[d.id]||0,i=chapter??Math.min(2,step);
 const god=patron||d.deityId,art=x=>esc(new URL(c.get(x).imageResolved,document.baseURI).href.replaceAll("\u0027","%27"));
 const go=(t,k=d.id,j,g)=>conquest(app,t,k,j,g);
 root.innerHTML=`<section class="quest"><header><div><small>INFINITY　 /　 LIVRE II</small><h1>La Conquête d’Aetheria</h1></div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;"><button type="button" class="btn btn-sm" id="q-cinema-btn">✦ Cinématique (Prologue)</button><b>✧ ${balance(p)} or</b></div></header>
 <nav>${[['route','Parcours'],['gods','Missions'],['gate','Pity · Vœux'],['old','Chroniques']].map(([key,label])=>'<button data-tab="'+key+'" aria-pressed="'+(key===tab)+'">'+label+'</button>').join('')}</nav><div class="qcontent"></div></section>`;
 const body=root.querySelector('.qcontent');
 root.querySelector('#q-cinema-btn')?.addEventListener('click',()=>app.openCinema(0));
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
 if(tab==='route'){
  const foe=c.get(r[i+1]),need=missing(p,d);
  body.innerHTML=`<div class="qstory"><div class="qscene" style="--land:url('${art(r[0])}')">
   <div><small>${esc(d.name)}　 /　 ${step} sur 3</small><h2>${r[4]}</h2>
   <div class="qsteps">${['I · Rencontre','II · Tempête','III · Boss'].map((t,j)=>'<button data-part="'+j+'" aria-pressed="'+(j===i)+'" '+(j>step?'disabled':'')+'>'+(j<step?'✓ ':'')+t+'</button>').join('')}</div>
   <p>${r[i+5]}</p>${step===3&&i===2?'<em>'+r[8]+'</em>':''}</div></div>
   <aside><img src="${art(foe.id)}" alt=""><div><small>${['Duel · 15 PV','Événements actifs · 19 PV','Boss · 25 PV · 3 phases'][i]}</small><h3>${esc(foe.name)}</h3>
   ${i===2?'<p>À 65 %, deux renforts. À 30 %, +2/+2 pour ses créatures et 2 dégâts contre toi.</p>':''}
   <label>Divinité <select id="qgod">${Object.keys(tasks).map(v=>opt(v,c.get(v).name,v===god?v:null)).join('')}</select></label>
   <p>${q.missions[god]?'✓ ':''}${tasks[god][0]}</p>
   <small>${need?need+' emplacements à compléter':i<step?'Récompense déjà acquise':'+'+[2,3,6][i]+ ' or · +'+[3,5,10][i]+' or · +'+[60,100,180][i]+' XP'}</small>
   <button class="btn btn-primary" id="qfight">${need?'Chercher les cartes':i<step?'Rejouer':'Combattre'}　›</button></div></aside></div>
   <div class="qstrip">${decks.map(x=>'<button data-path="'+x.id+'" aria-pressed="'+(x.id===d.id)+'"><img loading="lazy" src="'+art(x.coverCardId)+'" alt=""><span>'+esc(x.name)+'<small>'+(missing(p,x)?(60-missing(p,x))+'/60 cartes':(q.wins[x.id]||0)+'/3 victoires')+'</small></span></button>').join('')}</div>`;
  body.querySelectorAll('[data-path]').forEach(b=>{
   b.onclick=()=>go('route',b.dataset.path);
   if(b.dataset.path===d.id)b.parentElement.scrollLeft=b.offsetLeft-16;
  });
  body.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>go(tab,d.id,+b.dataset.part,god));
  body.querySelector('#qgod').onchange=e=>go(tab,d.id,i,e.target.value);
  body.querySelector('#qfight').onclick=()=>{
   if(need)return go('gate');
   const m=encounter(p,c,d.id,i,god);
   if(!m)return;
   app.board.startLocalMatch(m,{aiConfig:{side:'opponent',difficultyId:['initie','aventurier','stratege'][i],personalityId:({rena:'daemon',nilith:'noxis'})[r[3]]||r[3]},
    onMatchFinished:end=>{
     const next=structuredClone(app.profile),reward=complete(next,end);
     const base=recordMatchOutcome(next,end,'player',null,false);
     const saved=app.commitRewards(next);
     app.navigate('campaign');go('route',d.id,reward?undefined:i,god);
     app.openModal('<div class="quest"><h2>'+(reward?'Victoire':'Reprends le combat')+'</h2><p>'+esc(end.winReason||'')+'</p>'+
      (saved?'<p>Duel · +'+base.xpGain+' XP · +'+base.goldGain+' or · +'+base.crystalsGain+' cristal</p>':'Sauvegarde impossible')+
      (reward&&saved?'<p>Conquête · +'+(reward.keys+reward.seals)+' or · +'+reward.xp+' XP</p>'+(reward.mission?'Mission divine réussie. ':'')+(reward.first?'Chapitre terminé':'')+(i===2?'<p>'+r[8]+'</p>':''):'')+
      '<button class="btn btn-primary" id="qnext">Retour au parcours</button></div>');
     document.querySelector('#qnext').onclick=()=>app.closeModal();
    }});
  };
 }else if(tab==='gods'){
  body.innerHTML=`<h3>Serments divins · 3 or chacun</h3><p>Choisis ta divinité avant un duel de Conquête. Chaque serment peut être accompli une fois, même en rejouant un chapitre.</p>
  <div class="qgrid">${Object.entries(tasks).map(([v,[text]])=>'<button data-god="'+v+'"><img src="'+art(v)+'" alt=""><strong>'+esc(c.get(v).name)+'</strong><p>'+text+'</p><small>'+(q.missions[v]?'✓ Accompli':'Choisir　›')+'</small></button>').join('')}</div>
  <h3>Collection · familles et decks</h3><p>Réunis 15 cartes différentes par couleur ou complète les 60 exemplaires d’un deck.</p><div class="qgrid">${milestones(p,c).map(x=>'<button data-claim="'+x.id+'" '+(x.paid||x.n<x.max?'disabled':'')+'>'+esc(x.label)+'<progress max="'+x.max+'" value="'+x.n+'"></progress>'+x.n+'/'+x.max+' · '+(x.paid?'✓ Reçu':(x.n>=x.max?'Recevoir ':'')+(x.max===60?3:2)+' or')+'</button>').join('')}</div>`;
  body.querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>{const n=structuredClone(p);if(collect(n,c,b.dataset.claim)&&app.commitRewards(n))go(tab)});
  body.querySelectorAll('[data-god]').forEach(b=>b.onclick=()=>go('route',missing(p,d)?p.starterId:d.id,undefined,b.dataset.god));
 }else if(tab==='old'){
  app.campaign.render(body);
 }else{
  app.sanctuary.tab='wish';app.navigate('sanctuary');
 }
}
