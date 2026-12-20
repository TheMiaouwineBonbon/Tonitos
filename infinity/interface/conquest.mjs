import {recordMatchOutcome} from '../progression/profile.mjs';
import {OFFICIAL_DECKS as decks} from '../engine/decks.mjs';
import {book,paths,tasks,encounter,complete,collect,milestones,balance,invoke,portals,targets,families} from '../progression/conquest.mjs';
import {missing} from '../progression/origin.mjs';
import {escapeHtml as esc} from './card-view.mjs';
const names={deck:'Deck',family:'Famille',card:'Carte précise'};
const opt=(v,label,selected)=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(label)+'</option>';
export function conquest(app,tab='route',id=app.profile.starterId,chapter,patron){
 const p=app.profile,c=app.catalog,q=book(p),root=document.querySelector('#app-main');
 const d=decks.find(x=>x.id===id)||decks[0],r=paths[d.id],step=q.wins[d.id]||0,i=chapter??Math.min(2,step);
 const god=patron||d.deityId,art=x=>esc(new URL(c.get(x).imageResolved,document.baseURI).href.replaceAll("\u0027","%27"));
 const go=(t,k=d.id,j,g)=>conquest(app,t,k,j,g);
 root.innerHTML=`<section class="quest"><header><div><small>INFINITY　 /　 LIVRE II</small><h1>La Conquête d’Aetheria</h1></div><b>✧ ${balance(p)} clés</b></header>
 <nav>${[['route','Parcours'],['gods','Missions'],['gate','Invocation ciblée'],['old','Chroniques']].map(([key,label])=>'<button data-tab="'+key+'" aria-pressed="'+(key===tab)+'">'+label+'</button>').join('')}</nav><div class="qcontent"></div></section>`;
 const body=root.querySelector('.qcontent');
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>b.dataset.tab==='old'?app.campaign.render():go(b.dataset.tab));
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
   <small>${need?need+' exemplaires manquants':i<step?'Récompense déjà acquise':'+'+[2,3,6][i]+' clés · +'+[3,5,10][i]+' sceaux · +'+[60,100,180][i]+' XP'}</small>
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
      (saved?'<p>Duel · +'+base.xpGain+' XP · +'+base.goldGain+' or · +'+base.sealsGain+' sceaux</p>':'Sauvegarde impossible')+
      (reward&&saved?'<p>Conquête · +'+reward.keys+' clés · +'+reward.seals+' sceaux · +'+reward.xp+' XP</p>'+(reward.mission?'Mission divine réussie. ':'')+(reward.first?'Portail accessible · '+Object.values(names)[i]:'')+(i===2?'<p>'+r[8]+'</p>':''):'')+
      '<button class="btn btn-primary" id="qnext">Retour au parcours</button></div>');
     document.querySelector('#qnext').onclick=()=>app.closeModal();
    }});
  };
 }else if(tab==='gods'){
  body.innerHTML=`<h3>Serments divins · 3 clés chacun</h3><p>Choisis ta divinité avant un duel de Conquête. Chaque serment peut être accompli une fois, même en rejouant un chapitre.</p>
  <div class="qgrid">${Object.entries(tasks).map(([v,[text]])=>'<button data-god="'+v+'"><img src="'+art(v)+'" alt=""><strong>'+esc(c.get(v).name)+'</strong><p>'+text+'</p><small>'+(q.missions[v]?'✓ Accompli':'Choisir　›')+'</small></button>').join('')}</div>
  <h3>Collection · familles et decks</h3><p>Réunis 15 cartes différentes par couleur ou complète les 60 exemplaires d’un deck.</p><div class="qgrid">${milestones(p,c).map(x=>'<button data-claim="'+x.id+'" '+(x.paid||x.n<x.max?'disabled':'')+'>'+esc(x.label)+'<progress max="'+x.max+'" value="'+x.n+'"></progress>'+x.n+'/'+x.max+' · '+(x.paid?'✓ Reçu':(x.n>=x.max?'Recevoir ':'')+(x.max===60?3:2)+' clés')+'</button>').join('')}</div>`;
  body.querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>{const n=structuredClone(p);if(collect(n,c,b.dataset.claim)&&app.commitRewards(n))go(tab)});
  body.querySelectorAll('[data-god]').forEach(b=>b.onclick=()=>go('route',missing(p,d)?p.starterId:d.id,undefined,b.dataset.god));
 }else{
  const open=portals(p);
  body.innerHTML=`<div class="qgate"><section><small>LE SANCTUAIRE　 /　 ${balance(p)} clés</small><h2>Invocation ciblée</h2>
  <p>Gagne les chapitres I, II et III d’un parcours pour ouvrir les portails Deck, Famille et Carte précise. Chaque série de cinq tirages classiques ou spéciaux rapporte aussi une clé.</p>
  <div class="qsteps">${Object.keys(names).map(k=>'<button data-type="'+k+'" '+(open.includes(k)?'':'disabled')+'>'+names[k]+'</button>').join('')}</div>
  <div id="qpick"></div><button class="btn" id="qnormal">Invocations du Sanctuaire</button></section><div id="qpool"></div></div>`;
  body.querySelector('#qnormal').onclick=()=>app.navigate('sanctuary');
  const pick=body.querySelector('#qpick'),pool=body.querySelector('#qpool');
  function choose(type,prev){
   if(!type){pick.innerHTML='<p>Remporte ta première rencontre pour commencer.</p>';return}
   body.querySelectorAll('[data-type]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));
   const choices=type==='deck'?decks.filter(x=>missing(p,x)).map(x=>[x.id,x.name+' · '+missing(p,x)+' à obtenir']):type==='family'?families.map(f=>[f,f]):getEligiblePool(c,getPortal('classique')).filter(x=>(p.ownedCards[x.id]||0)<keepLimit(x)).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(x=>[x.id,x.name]);
   pick.innerHTML='<select aria-label="Cible">'+choices.map(([v,t])=>opt(v,t,prev)).join('')+'</select><p></p><button id="qinvoke" class="btn btn-primary"></button>';
   const sel=pick.querySelector('select'),button=pick.querySelector('button'),cost=type==='card'?4:1;
   function refresh(){
    const list=targets(p,c,type,sel.value);
    pick.querySelector('p').textContent=!list.length?'Collection complète pour cette cible.':(list.length===1?'Carte garantie':list.length+' cartes possibles · 1 chance sur '+list.length+' chacune')+' · Hors garanties des autres portails.';
    button.textContent='Invoquer · '+cost+(cost===1?' clé':' clés');button.disabled=!list.length||balance(p)<cost;
    pool.innerHTML=list.map(x=>'<figure><img loading="lazy" src="'+art(x.id)+'" alt=""><figcaption>'+esc(x.name)+' · ×'+(p.ownedCards[x.id]||0)+'</figcaption></figure>').join('');
   }
   sel.onchange=refresh;refresh();
   button.onclick=()=>{
    const n=structuredClone(p),x=invoke(n,c,type,sel.value);
    if(!x||!app.commitRewards(n))return;
    const value=sel.value;
    go(tab);bodyRoot(type,value);
    app.openModal('<div class="quest qreveal"><small>INVOCATION CIBLÉE</small><h2>'+esc(x.name)+'</h2><img src="'+art(x.id)+'" alt=""><p>Collection · ×'+n.ownedCards[x.id]+'</p><button id="qok" class="btn btn-primary">Continuer</button></div>');
    document.querySelector('#qok').onclick=()=>app.closeModal();
   };
  }
  function bodyRoot(type,value){
   root.querySelector('[data-type="'+type+'"]').click();
   const s=root.querySelector('#qpick select');
   if([...s.options].some(o=>o.value===value)){s.value=value;s.onchange()}
  }
  body.querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>choose(b.dataset.type,d.id));
  choose(open[0],d.id);
 }
}
import {getEligiblePool,getPortal,keepLimit} from '../engine/summoning.mjs';
