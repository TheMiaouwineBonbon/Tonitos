import {escapeHtml as esc} from './card-view.mjs';
import {DEITIES} from '../engine/deities.mjs';
import {AI_PERSONALITIES,AI_DIFFICULTIES} from '../ai/personalities.mjs';
import {TACTICAL_PUZZLES,RAID_BOSSES} from '../engine/puzzles.mjs';

export function arena(main,decks,app){
  const options=list=>list.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
  const tile=(id,title,sub,art)=>`<button id="${id}" class="arena-tile" style="--scene:url('${new URL('../infinity/art27/'+art+'.webp',document.baseURI).href}')"><strong>${title}</strong><small>${sub}</small></button>`;
  main.innerHTML=`<section class="arena">
    <nav aria-label="Mode de duel" class="arena-modes">
      <button data-side="ai" aria-pressed="true">Contre l’IA</button>
      <button data-side="local" aria-pressed="false">À deux</button>
      <button id="btn-goto-mp">En ligne ↗</button>
    </nav>
    <div class="arena-stage">
      <img class="arena-art" alt="">
      <div class="arena-copy">
        <small id="arena-kicker"></small>
        <h2 id="arena-rival"></h2>
        <p id="arena-info"></p>
        <div class="arena-loadout">
          <label>Mon deck<select id="play-p-deck">${options(decks.map(d=>({...d,id:(d.isCustom?'custom:':'')+d.id})))}</select></label>
          <label>Divinité<select id="play-p-deity">${options(DEITIES)}</select></label>
          <label class="solo">Adversaire<select id="play-ai-pers">${options(Object.values(AI_PERSONALITIES))}</select></label>
          <label class="solo">Difficulté<select id="play-ai-diff">${options(Object.values(AI_DIFFICULTIES))}</select></label>
        </div>
        <small class="initiative-note">Le second joueur commence avec 8 cartes, le premier avec 7.</small>
        <label class="arena-event"><input type="checkbox" id="play-events-chk"> Événements d’Aetheria</label>
        <button class="btn btn-primary" id="btn-launch-ai">Lancer le duel</button>
        <button class="btn btn-primary" id="btn-launch-local" hidden>Jouer à deux</button>
      </div>
    </div>
    <div class="arena-links">
      ${tile('btn-goto-campaign','Conquête','20 parcours • 60 duels','empire-bhaal')}
      ${tile('btn-goto-expedition','Expédition','Choisis ton chemin','village-cache')}
      ${tile('btn-hub-daily','Défi du jour','Une nouvelle épreuve','gouffre-namor')}
      ${tile('arena-puzzles','Puzzles',TACTICAL_PUZZLES.length+' énigmes tactiques','laboratoire-noir')}
      ${tile('arena-raids','Raids divins','Boss en trois phases','robot-antique-creation-divine')}
    </div>
    <div class="arena-extras"><button id="btn-hub-tuto">Tutoriel guidé</button><button id="btn-goto-replays">Mes replays</button></div>
    <dialog class="arena-picker">
      <header><h2></h2><button aria-label="Fermer">×</button></header>
      <section id="arena-puzzle-list"><div><input type="search" placeholder="Rechercher un puzzle" aria-label="Rechercher un puzzle"><button class="btn" id="btn-puzzle-editor">Éditeur</button></div>
      ${TACTICAL_PUZZLES.map(x=>`<button class="btn-puzzle-go" data-pz="${x.id}">${esc(x.title)}<small>${esc(x.difficulty)}</small></button>`).join('')}<p hidden>Aucun puzzle trouvé.</p></section>
      <section id="arena-raid-list"><p></p>${RAID_BOSSES.map(x=>`<button class="btn-raid-go" data-raid="${x.id}">${esc(x.name)}<small>${x.life} PV</small></button>`).join('')}</section>
    </dialog>
  </section>`;
  const q=sel=>main.querySelector(sel);
  const local=q('#btn-launch-local'),ai=q('#btn-launch-ai'),picture=q('.arena-art');
  const diff=q('#play-ai-diff'),pers=q('#play-ai-pers');
  diff.value='stratege';
  function draw(two){
    const hero=AI_PERSONALITIES[pers.value];
    const rival=DEITIES.find(d=>d.id===hero.id);
    const art=app.catalog.get(two?'ultime-vengeur':hero.id==='daemon'?'aventurier-mythique-daemon':hero.id);
    const image=art?.imageResolved||rival?.image||app.catalog.get('noxis').imageResolved;
    if(picture.getAttribute('src')!==image){
      picture.src=image;
      if(!app.profile.settings.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        picture.animate([{opacity:.3,transform:'scale(1.05)'},{opacity:1,transform:'none'}],{duration:420});
    }
    q('#arena-kicker').textContent=two?'Duel local':'Duel solo  ·  '+diff.selectedOptions[0].textContent;
    q('#arena-rival').textContent=two?'Face à face':hero.name;
    q('#arena-info').textContent=two?'Passez-vous le même appareil à chaque tour.':hero.title;
    q('.arena').classList.toggle('local',two);
    ai.hidden=two;local.hidden=!two;
    for(const b of main.querySelectorAll('[data-side]'))b.setAttribute('aria-pressed',String((b.dataset.side==='local')===two));
  }
  for(const b of main.querySelectorAll('[data-side]'))b.onclick=()=>draw(b.dataset.side==='local');
  diff.onchange=pers.onchange=()=>draw(false);
  const syncGod=()=>{const deck=decks[q('#play-p-deck').selectedIndex];if(deck?.deityId)q('#play-p-deity').value=deck.deityId};
  q('#play-p-deck').onchange=syncGod;
  syncGod();
  draw(false);
  const picker=q('dialog');
  picker.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();picker.close()}};
  function open(puzzles){
    q('#arena-puzzle-list').hidden=!puzzles;q('#arena-raid-list').hidden=puzzles;
    q('#arena-raid-list p').textContent=[q('#play-p-deck'),q('#play-p-deity')].map(e=>e.selectedOptions[0].textContent).join(' · ');
    q('dialog h2').textContent=puzzles?'Puzzles tactiques':'Raids divins';
    picker.showModal();picker.scrollTop=0;
  }
  q('#arena-puzzles').onclick=()=>open(true);
  q('#arena-raids').onclick=()=>open(false);
  picker.addEventListener('click',e=>{if(e.target===picker||e.target.closest('button'))picker.close()});
  q('input[type=search]').oninput=e=>{
    const term=e.target.value.trim().toLowerCase();
    let hits=0;
    for(const b of main.querySelectorAll('[data-pz]')){
      b.hidden=!b.textContent.toLowerCase().includes(term);
      if(!b.hidden)hits++;
    }
    q('#arena-puzzle-list p').hidden=!!hits;
  };
}
