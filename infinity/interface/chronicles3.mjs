import {miniature} from './mini.mjs';
import {weekly,targets,objectives} from '../progression/weekly.mjs';
import {complete} from '../progression/conquest.mjs';
import {createMatch} from '../engine/match.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
import {FUSION_RECIPES} from '../engine/evolutions.mjs';
import {escapeHtml as esc,enlargeCard} from './card-view.mjs';
import {playFusion} from './fusion-film.mjs';

const key=app=>'spellaho:solo3:'+app.profile.accountType+':'+app.profile.name;
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const traceKey='spellaho:diagnostic3';
export function report(error){
 try{const x=read(traceKey)||{};x.errors=[...(x.errors||[]),[new Date().toISOString(),String(error?.stack||error).slice(0,800)]].slice(-8);localStorage.setItem(traceKey,JSON.stringify(x))}catch{}
}
window.addEventListener('error',e=>report(e.error||e.message));
window.addEventListener('unhandledrejection',e=>report(e.reason));
export function checkpoint(b){
 const {app,state:s,aiConfig,initOptionsForReplay,resumeNode,puzzleInfo}=b;
 if(!s||b.snapshot===s)return;
 b.snapshot=s;
 try{
  localStorage.setItem(traceKey,JSON.stringify({build:'3.0',time:new Date().toISOString(),mode:s.mode,seed:s.seed,turn:s.turn,version:s.version,
   decks:Object.values(s.sides).map(x=>x.deckId),actions:(s.history||s.log).slice(-30),errors:read(traceKey)?.errors||[]}));
  if(b.isOnline||!aiConfig)return;
  if(s.phase==='over'){clearRecovery(app);localStorage.removeItem(key(app)+':backup');if(read(key(app))?.state?.matchId===s.matchId)localStorage.removeItem(key(app));return}
  const last=read(key(app))
  if(last?.state?.matchId===s.matchId)localStorage.setItem(key(app)+':backup',JSON.stringify(last))
  localStorage.setItem(key(app),JSON.stringify({state:s,aiConfig,initOptionsForReplay,resumeNode,puzzleInfo}));
  sessionStorage.setItem(key(app)+':active',s.matchId);
 }catch(e){if(!b.warned){b.warned=true;app.toast('Sauvegarde locale indisponible.');report(e)}}
}
export function clearRecovery(app){
 try{sessionStorage.removeItem(key(app)+':active')}catch{}
}
export function recover(app){
 try{
  const k=key(app),id=sessionStorage.getItem(k+':active')
  if(!id)return false
  clearRecovery(app)
  for(const name of [k,k+':backup']){
   const x=read(name),s=x?.state
   if(!x?.aiConfig||s?.matchId!==id||s.phase==='over'||!['player','opponent'].every(side=>{
    const v=s.sides?.[side]
    return Number.isFinite(v?.life)&&['deck','hand','board','lands','graveyard'].every(f=>Array.isArray(v[f]))
   }))continue
   try{
    app.board.snapshot=s
    resume(app,x)
    if(app.board.state!==s)return false
    setTimeout(()=>{
     try{
      if(app.board.state===s&&document.body.classList.contains('in-match'))sessionStorage.setItem(k+':active',id)
     }catch{}
    },3500)
    app.toast('Partie restaurée · tour '+s.turn)
    return true
   }catch(e){report(e);app.board.cancelTurn()}
  }
 }catch{}
 return false
}
function resume(app,x){
 const {state,aiConfig,initOptionsForReplay,resumeNode,puzzleInfo}=x;
 const opts={aiConfig,initOptionsForReplay,resumeNode,puzzleInfo};
 if(state.mode==='conquest')opts.onMatchFinished=end=>{
   const r=complete(app.profile,end);app.recordMatch(end,'player');app.navigate('campaign');app.toast(r?'Victoire en Conquête':'Défaite en Conquête');
 };
 if(resumeNode!=null){
   const run=app.expedition.run,node=run?.stages[run.currentStage]?.nodes.find(n=>n.id===resumeNode&&!n.completed);
   if(!node)return app.toast('Cette étape a déjà été jouée.');
   opts.onMatchFinished=end=>app.expedition.handleCombatOutcome(end,node);
 }
 app.board.startLocalMatch(state,opts);
}
const tales=[
 ['aldia','Aldia et la première aube','Lorsque les portes de Bordeciel ont cédé, Aldia a confié sa dernière étincelle aux archers. Chaque matin, ils la rallument au sommet du rempart.',['archer-bordeciel','dernier-rempart','porte-etendard']],
 ['nilith','Le marché des ombres','Claudia pensait avoir acheté un livre. Nilith y avait cousu une ombre qui suivrait désormais chaque apprentie, même en plein soleil.',['mage-supreme-claudia','adepte-claudia','livre-claudia']],
 ['umi','Le filet du roi','UMI apprit aux pêcheurs à nouer les vagues. Quand la marée remonta le fleuve, leurs filets ramenèrent les bannières d’une armée disparue.',['filet-profondeurs','maree-inversee','roi-des-mers']],
 ['rena','La garde des bois','Rena offrit au vieux gardien une graine. Il la planta dans son casque, et toute une forêt vint se battre à ses côtés.',['gardien-nature','guerrier-lapin','protecteurs-nature']],
 ['ulgod','Le feu des anciens','Sous le trône d’Ulgod, un automate entretenait les braises. Son premier souffle éveilla les sentinelles des montagnes.',['tourelle-antique','robot-antique-petit-compagnon','auto-reparation']],
 ['bhaal','Une seule couronne','Pour conquérir les étoiles, Noxis prêta sa voix à Bhaal. Depuis leur fusion, même leurs fidèles ignorent lequel des deux commande.',['noxis','noxis-bhaal-fusion','roi-sorcier-connor']]
];
export function hub(app){
 const holder=document.getElementById('chrome-center');
 const saved=read(key(app));
 holder.innerHTML='<button class="game-pill" id="book3">Grimoire</button>'+(saved?'<button class="game-pill" id="resume3">Reprendre · T'+Number(saved.state.turn)+'</button>':'');
 if(saved)holder.querySelector('#resume3').onclick=()=>resume(app,saved);
 holder.querySelector('#book3').onclick=()=>book(app);
}
export function book(app){
 const d=document.createElement('dialog');d.className='book3';document.body.append(d);
 d.innerHTML='<header><b>Grimoire d’Aetheria</b><button aria-label="Fermer">×</button></header><nav></nav><section></section>';
 d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
 const body=d.querySelector('section'),c=app.catalog;
 function show(i){
 const p=app.profile,w=weekly(p),h=p.heritage?.cards||{};
 [...d.querySelectorAll('nav button')].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
 body.replaceChildren();body.scrollTop=0;
 if(i===0){
 const seed=Number(w.week.replaceAll('-','')),a=OFFICIAL_DECKS[seed%20],b=OFFICIAL_DECKS[(seed+7)%20];
 body.innerHTML='<h2>Semaine du '+w.week+'</h2><p>Les défis se réinitialisent chaque lundi à minuit UTC. Chaque réussite rapporte 100 XP.</p><button class="btn btn-primary" id="trial3">Défi commun · '+esc(a.name)+' contre '+esc(b.name)+'</button><p>Mêmes decks et même ordre de pioche pour tous. Un nouveau combat remplace ta sauvegarde solo.</p>';
 body.querySelector('#trial3').onclick=()=>{
  d.close();const m=createMatch({seed,mode:'weekly',playerDeckSpec:a,opponentDeckSpec:b,opponentName:b.name,playerName:p.name},c);
  m.week=w.week;app.board.startLocalMatch(m,{aiConfig:{side:'opponent',difficultyId:'stratege',personalityId:'umi'}});
 };
 objectives.forEach((text,j)=>{
 const row=document.createElement('div'),done=w.paid.includes(j),n=Math.min(w.progress[j],targets[j]);
 row.className='objective';row.innerHTML='<span>'+text+' · '+n+'/'+targets[j]+'</span><progress max="'+targets[j]+'" value="'+n+'"></progress><button class="btn" '+(done||n<targets[j]?'disabled':'')+'>'+(done?'Reçu':'+100 XP')+'</button>';
 row.querySelector('button').onclick=()=>{if(app.profile!==p||weekly(p)!==w||w.paid.includes(j))return show(0);const next=structuredClone(p);next.xp+=100;next.weekly.paid.push(j);if(app.commitRewards(next))show(0)};
 body.append(row);
 });
 }else if(i===1){
 body.innerHTML='<h2>Maîtrise des cartes</h2><p>Chaque utilisation dans une partie terminée donne un niveau. 5 · Argent　10 · Or　20 · Archives ou estampe dans la vue agrandie　30 · Animation　50 · Titre exclusif</p><input type="search" placeholder="Rechercher une carte"><div class="atlas3"></div>';
 const input=body.querySelector('input'),grid=body.querySelector('.atlas3');
 input.oninput=()=>{
 grid.replaceChildren();
 for(const x of c.all.filter(x=>x.name.toLowerCase().includes(input.value.toLowerCase())).sort((a,b)=>(h[b.id]||0)-(h[a.id]||0))){
 const n=h[x.id]||0,btn=document.createElement('button');btn.innerHTML='<img loading="lazy" src="'+esc(miniature(x))+'"><b>'+esc(x.name)+'</b><small>Niv. '+Math.min(50,n)+(n>=50?' · Maître de '+esc(x.name):'')+'</small>';
 btn.onclick=()=>enlargeCard(app,x);grid.append(btn);
 if(n>=50){const title=document.createElement('button');title.textContent='Porter le titre · '+x.name;title.onclick=()=>{p.title='Maître de '+x.name;app.saveCurrentProfile();app.toast('Titre équipé')};grid.append(title)}
 }
 };input.oninput();
 }else if(i===2){
 const films=document.createElement('article');films.innerHTML='<h2>Les sept fusions</h2><p>Choisis un récit pour revoir sa cinématique.</p>';body.append(films);
 for(const r of FUSION_RECIPES){
   const b=document.createElement('button');b.textContent=r.name;b.title=r.lore;b.onclick=()=>{d.close();playFusion(app,r.id,r.ingredients||r.ingredientsByGroup?.map(g=>g[0])||[],true)};films.append(b)
 }
 for(const [id,title,text,ids] of tales){
 const row=document.createElement('article');
 row.innerHTML='<img width="150" src="'+esc(c.get(id).imageResolved)+'"><h2>'+title+'</h2><p>'+text+'</p>';
 for(const k of [id,...ids]){const x=c.get(k);if(!x)continue;const b=document.createElement('button');b.textContent=x.name;b.onclick=()=>enlargeCard(app,x);row.append(b)}
 body.append(row);
 }
 }else{
 body.innerHTML='<h2>Parties et performances</h2><p>Les sauvegardes restent sur ce navigateur. Le diagnostic contient les 30 dernières actions et les erreurs récentes. Il ne sera envoyé à personne automatiquement.</p><button class="btn">Exporter le diagnostic</button>';
 body.querySelector('button').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(read(traceKey),null,2)],{type:'application/json'}));a.download='spellaho-diagnostic.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
 for(const [key,label] of [['weather','Météo du plateau'],['voices','Voix françaises des champions']]){
 const row=document.createElement('p');row.innerHTML='<label><input type="checkbox" '+(p.settings[key]!==false?'checked':'')+'> '+label+'</label>';row.querySelector('input').onchange=e=>{p.settings[key]=e.target.checked;app.saveCurrentProfile()};body.append(row)
 }
 const saved=read(key(app));if(saved){const b=document.createElement('button');b.textContent='Reprendre · tour '+saved.state.turn;b.onclick=()=>{d.close();resume(app,saved)};body.append(b)}
 }
 }
 ;['Défis','Collection','Récits','Options'].forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>show(i);d.querySelector('nav').append(b)});show(0);
}