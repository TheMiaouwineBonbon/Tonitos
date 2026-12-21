import {miniature} from './mini.mjs';
import {chooseStarter} from '../progression/origin.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
export function origin(app,screen){
 const main=document.getElementById('app-main');
 main.innerHTML='<section class="origin"><div class="o-hero"><div><small>INFINITY　 /　 PREMIER SERMENT</small><h1>Choisis ton premier deck</h1><h2></h2><p></p><button class="btn btn-primary"></button><small>Un seul choix par profil · 60 cartes. Invoque les autres au Sanctuaire.</small></div></div><div class="o-list"></div></section>';
 const hero=main.querySelector('.o-hero'),list=main.querySelector('.o-list'),ok=hero.querySelector('button');
 let selected;
 function select(d){
   selected=d;
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.id===d.id));
   hero.style.setProperty('--cover','url("'+new URL(app.catalog.get(d.coverCardId).imageResolved,document.baseURI).href+'")');
   hero.querySelector('h2').textContent=d.name;
   hero.querySelector('p').textContent=d.archetype;
   ok.textContent='Choisir ce deck';
   ok.onclick=()=>{
     ok.textContent='Confirmer · '+d.name;
     ok.onclick=()=>{
       const next=structuredClone(app.profile);
       if(chooseStarter(next,selected.id)&&app.commitRewards(next))app.navigate(screen);
     };
   };
 }
 for(const d of OFFICIAL_DECKS){
   const b=document.createElement('button');b.dataset.id=d.id;
   const img=new Image();img.alt='';img.loading="lazy";img.src=miniature(app.catalog.get(d.coverCardId));
   const text=document.createElement('span');text.textContent=d.name;
   const sub=document.createElement('small');sub.textContent=d.colors.join(' · ');
   text.append(sub);b.append(img,text);b.onclick=()=>select(d);list.append(b);
 }
 select(OFFICIAL_DECKS[0]);
}
