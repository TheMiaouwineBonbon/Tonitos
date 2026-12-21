import {landProduction} from '../engine/mana.mjs';
import {enlargeCard} from './card-view.mjs';
import {landscapes} from './realms.mjs';
import {landsPanel,targeting} from "./battlecraft.mjs";
import {domains} from "./mythic.mjs";
import {engraving} from "./engraving.mjs";
import {getDeity} from "../engine/deities.mjs";
import {cardSvg} from './carte-gabarit.mjs';

export function arrangeTable(main, game, me, opp) {
  const altar = main.querySelector('.duel-altar');
  const shell = main.querySelector('.duel-shell');
  altar.style.setProperty('--awaken',String(Math.min(1,Math.max(me.deity?.stage||0,opp.deity?.stage||0)/4)));
  altar.insertAdjacentHTML('afterbegin',engraving);
  domains(altar,game,me,opp);
  altar.insertAdjacentHTML('afterbegin','<div aria-hidden="true" class="realm north"></div><div aria-hidden="true" class="realm south"></div>');
  landscapes(altar,game,me,opp);
  const tools = main.querySelector('.duel-tools');
  const add = (name, parent=altar, tag='div') => {
    const node=document.createElement(tag);
    node.className=name; parent.append(node); return node;
  };
  const button=(label,fn,parent=tools)=>{
    const b=add('table-action',parent,'button');
    b.textContent=label; b.onclick=fn; return b;
  };
  const toggle=button('☰',()=>{
    shell.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded',String(shell.classList.contains('menu-open')));
  },altar);
  altar.addEventListener('pointerdown', e=>{
    if(!toggle.contains(e.target)){shell.classList.remove('menu-open');toggle.setAttribute('aria-expanded','false')}
  });
  toggle.className='table-menu';
  toggle.setAttribute('aria-label','Menu du duel');
  shell.append(tools);
  const guide=main.querySelector(".tutorial-banner");
  if(guide)shell.append(guide);
  for(const [label,id] of [['Son','chrome-mute-btn'],['Options','chrome-settings-btn'],['Accueil','chrome-match-back']]){
    button(label,()=>document.getElementById(id)?.click());
  }
  tools.append(main.querySelector('#btn-concede'));
  if(game.panel){
    const panel=main.querySelector(game.panel==='powers'?'.duel-sidebar':'.combat-log-box');
    const close=button('Fermer ×',()=>{game.panel='';game.render()},panel);
    panel.prepend(close);
    if(game.panel==='powers'){
      const chosen=panel.querySelector('[data-mine="'+(game.powerFocus!=="north")+'"]');
      if(chosen)close.after(chosen);
    }
  }
  for(const [side,key] of [[opp,'north'],[me,'south']]){
    const bar=altar.querySelector(key==='north'?'#opp-hero-bar':'.player-tray .hero-bar');
    bar.classList.add(key);
    bar.dataset.stage=side.deity?.stage||0;
    if(!bar.classList.contains('valid-hero-target')){
      bar.onclick=()=>{game.powerFocus=key;game.panel='powers';game.render()};
      bar.setAttribute('aria-label','Pouvoirs de '+side.name);
    }
    bar.setAttribute('role','button');bar.tabIndex=0;
    bar.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();bar.click()}};
    bar.title=side.name+' · '+side.deckName;
    if(key==='north' && opp.avatar===me.avatar)bar.querySelector('img').src=getDeity(opp.deity.id).image;
    const lands=side.lands.length;
    const stats=add('table-stats',bar);
    for(const [label,value] of [['Vie','♥ '+side.life],['Mana','✦ '+(side.manaSummary.total+(side.bonusMana||0))],['Terrains','◆ '+lands]]){
      const stat=add('table-stat',stats,'span');stat.title=label;stat.textContent=value;
    }
    const grave=bar.querySelector('.zone-pill');
    grave.classList.add(key);altar.append(grave);
    grave.textContent='☠  '+side.graveyard.length;grave.setAttribute('aria-label','Cimetière de '+side.name+' · '+side.graveyard.length);
    const pile=add('table-pile '+key);
    pile.dataset.empty=String(!side.deckCount);
    pile.title='Pioche de '+side.name;pile.textContent=side.deckCount;
    const terrain=add('table-lands '+key,altar,'button');
    terrain.title='Terrains de '+side.name;
    terrain.setAttribute('aria-label',terrain.title);
    for(const land of side.lands.slice(-5)){
      const img=add(land.tapped?'spent':'',terrain,'img');
      img.src=game.app.catalog.get(land.id)?.imageResolved||land.imageResolved; img.alt=land.name;
    }
    if(lands)add('land-ready',terrain,'span').textContent=side.lands.filter(l=>!l.tapped).length+'/'+lands;
    terrain.onclick=()=>landsPanel(game,side);
    bar.classList.toggle('critical',side.life<=5);
    const portrait=bar.querySelector('img');
    if(portrait.src.includes('/Dieux/'))portrait.classList.add('divine-avatar');
    bar.style.setProperty('--stage',Math.min(12,side.deity?.points||0)*100/12+'%');
  }
  const hidden=add('enemy-fan');
  const turn=altar.querySelector('.phase-badge');
  turn.textContent=turn.textContent.replace(/^T(\d+) · À toi$/, 'Tour $1 · À toi de jouer');
  for(const row of main.querySelectorAll('.battle-row')){
    row.setAttribute('role','group');
    row.setAttribute('aria-label',(row.id==='my-board'?'Tes créatures':'Créatures adverses')+' · '+row.querySelectorAll('article').length);
    // A standard wheel also navigates crowded lanes on a desktop.
    row.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
      if(row.scrollWidth<=row.clientWidth)return;
      const previous=row.scrollLeft;
      row.scrollBy({left:Math.sign(e.deltaY)*row.clientWidth*.72,behavior:'instant'});
      if(row.scrollLeft!==previous)e.preventDefault();
    },{passive:false});
    row.addEventListener('keydown',e=>{
      const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
      if(!step)return;
      const cards=[...row.querySelectorAll('article')],i=cards.indexOf(e.target.closest('article'));
      if(i<0||!cards[i+step])return;
      e.preventDefault();
      cards[i+step].focus({preventScroll:true});
      cards[i+step].scrollIntoView({inline:'nearest',block:'nearest'});
    });
  }
  for(const node of main.querySelectorAll('.battle-row article')){
    if(!node.hasAttribute('tabindex'))node.tabIndex=0;
    
    const name=node.querySelector('.card-name').textContent;
    const state=node.classList.contains('valid-target')?'Cible':
      node.classList.contains('selected')?'Choisie':
      node.classList.contains('evolvable')?'Évoluer':
      node.classList.contains('frozen')?'Gel':
      node.classList.contains('tapped')?'Repos':
      node.classList.contains('can-attack')?'Attaque':'';
    const heading=add('duel-name',node);const full=add('unit-full',heading,'span');
    full.textContent=name;
    const brief=add('unit-short',heading,'span');
    brief.textContent=name.length<=15?name:name.split(/,| de | d['’]| du | des /)[0].split(' ').slice(0,2).join(' ');
    if(/Amrin$/i.test(name))brief.textContent='Amrin';
    if(brief.textContent.length>15)brief.textContent=brief.textContent.split(' ')[0];
    if(name.length>18)heading.classList.add('long-name');
    const tag=node.querySelector('.card-kind-tag');
    if(tag && state)tag.textContent=state;
    const fusion=node.querySelector('.fusion-sign')?.title;
    node.title=[name,state,fusion,'Cliquer pour agrandir'].filter(Boolean).join(' · ');
    node.setAttribute('aria-label',[name,state,fusion,...Array.from(node.querySelectorAll('.stat-badge'),n=>n.textContent)].join(' '));

  }
  hidden.setAttribute('aria-label',opp.handCount+' cartes adverses');
  for(let i=0;i<opp.handCount;i++){
    const c=add('back',hidden);c.style.setProperty('--tilt',(i-(opp.handCount-1)/2)*3+'deg');
  }
  targeting(main,me,opp);
  const cards=[...main.querySelectorAll('#my-hand .inf-card')];

  if(cards.length){
    const hand=add('hand-guide',altar,'button');
    hand.textContent=me.canRedraw?'Échanger · '+cards.length:'Main · '+cards.length;
    hand.onclick=()=>{
      game.app.openModal('<div class="hand-heading"><strong>Ta main</strong><button class="btn" id="hand-close">Retour</button></div><div class="hand-gallery"></div>');
      document.getElementById('hand-close').onclick=()=>game.app.closeModal();
      const gallery=document.querySelector('.hand-gallery');
      const selected=new Set();
      let confirm;
      if(me.canRedraw){
        const info=document.createElement('div');
        info.className='redraw-tools';
        document.querySelector('.hand-heading').append(info);
        info.parentElement.classList.add('opening-header');
        const lands=me.hand.filter(c=>c.kind==='land');
        const colors=[...new Set(lands.flatMap(c=>landProduction(game.app.catalog.get(c.id)).colors))];
        info.textContent=lands.length+' terrain(s) · '+(colors.join(' / ')||'aucune couleur')+' · Un échange gratuit avant de jouer.';
        confirm=button('Échanger',()=>{
          if(!hand.isConnected)return game.app.closeModal();
          game.app.closeModal();
          game.performAction({type:'REDRAW',cardUids:[...selected]});
        },info);
        confirm.disabled=true;
        button('Tout sélectionner',()=>{
          for(const b of gallery.querySelectorAll('.redraw-pick[aria-pressed=false]'))b.click();
        },info);
      }
      cards.forEach((el,i)=>{
        const item=add('hand-choice',gallery);
        const preview=add('',item,'button');
        const svg=el.querySelector('svg');
        if(svg)preview.innerHTML=svg.outerHTML.replaceAll("duel"+i+"-","gallery"+i+"-");
        else preview.textContent=me.hand[i].name;
        preview.setAttribute('aria-label','Examiner '+me.hand[i].name);
        preview.onclick=()=>enlargeCard(game.app,me.hand[i]);
        if(me.canRedraw){
          const pick=add('btn redraw-pick',item,'button');
          pick.textContent='Remplacer';
          pick.setAttribute('aria-pressed','false');
          pick.onclick=()=>{
            const id=me.hand[i].uid;
            if(selected.has(id))selected.delete(id);else selected.add(id);
            pick.setAttribute('aria-pressed',String(selected.has(id)));
            pick.textContent=selected.has(id)?'✓ À remplacer':'Remplacer';
            confirm.disabled=!selected.size;
            confirm.textContent='Échanger · '+selected.size;
          };
        }
        const play=add('btn',item,'button');
        play.disabled=!el.classList.contains('playable');
        play.textContent=play.disabled?'Indisponible':me.hand[i].kind==='land'?'Poser':'Jouer';
        play.onclick=()=>{
          game.app.closeModal();
          if(el.isConnected)el.playCard();
          else game.app.toast('La partie a évolué. Vérifie ta main.');
        };
      });
    };
  }
  cards.forEach((el,i)=>{
    const card=me.hand[i],data=game.app.catalog.get(card.id);
    const t=i-(cards.length-1)/2;
    el.style.setProperty('--tilt',t*1.35+'deg');
    el.style.setProperty('--drop',Math.min(3,Math.abs(t))*.13+'cqw');
    el.style.setProperty('--overlap',Math.min(0,(61-10.4*cards.length)/Math.max(1,cards.length-1))+'cqw');
    if(!data?.image)return;
    const svg=cardSvg({...data,...card},{elements:game.app.catalog.elements,prefixe:'duel'+i,image:path=>encodeURI(path.startsWith('../')?path:'../'+path)});
    el.innerHTML=svg;
    el.classList.add('paper');
    el.style.setProperty('--light',String(12*i)+'%');
    el.addEventListener('pointermove',ev=>{
      if(ev.pointerType!=='mouse')return;
      const r=el.getBoundingClientRect();
      el.style.setProperty('--light',100*(ev.clientX-r.left)/r.width+'%');
    });
  });
}
