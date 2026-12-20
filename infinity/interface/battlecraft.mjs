import {describeLandProduction} from "../engine/mana.mjs";
import {resolveUnitAttack} from "../engine/combat.mjs";
import {escapeHtml,enlargeCard} from "./card-view.mjs";

export function landsPanel(game,side){
  const groups=new Map();
  for(const l of side.lands){
    const row=groups.get(l.id)||{land:l,total:0,ready:0};
    row.total++;if(!l.tapped)row.ready++;
    groups.set(l.id,row);
  }
  game.app.openModal(`<div class="hand-heading"><strong>Terrains · ${side.manaSummary.total} mana disponible</strong><button class="btn" id="land-close">Retour</button></div>
    ${!groups.size?"Aucun terrain posé.":""}
    ${[...groups.values()].map(({land:l,total,ready})=>`<div class="mana-line"><img alt="" src="${escapeHtml(game.app.catalog.get(l.id)?.imageResolved||l.imageResolved||'')}"><div><strong>${escapeHtml(l.name)}</strong><br>${escapeHtml(describeLandProduction(l))}</div><b>${ready}/${total}</b></div>`).join("")}
    <p>Les compteurs indiquent les terrains disponibles sur le total posé.</p>`);
  const lands = [...groups.values()];
  document.querySelectorAll('.mana-line').forEach((row,i)=>{
    row.tabIndex=0;
    row.setAttribute('role','button');
    row.style.cursor='zoom-in';
    row.onclick=()=>enlargeCard(game.app,lands[i].land);
    row.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();row.click()}};
  });
  document.querySelector('#land-close').onclick=()=>game.app.closeModal();
}

export function preview(attacker,defender,me,opp){
  const a={...attacker},b=defender?{...defender}:null;
  const left={...me,board:me.board.map(c=>c.uid===a.uid?a:c)};
  const right={...opp,board:opp.board.map(c=>c.uid===b?.uid?b:c)};
  resolveUnitAttack(a,b,left,right);
  return {self:Math.max(0,a.life),target:Math.max(0,b?b.life:right.life),hero:right.life-opp.life,heal:left.life-me.life};
}

export function targeting(main,me,opp){
  const from=main.querySelector('#my-board .selected');
  if(!from)return;
  const a=me.board.find(c=>String(c.uid)===from.dataset.uid);
  if(!a)return;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');svg.classList.add('aim-trace');
  const path=document.createElementNS(ns,'path');svg.append(path);main.append(svg);

  const phase=main.querySelector('.phase-badge'),caption=phase.textContent;
  function paint(el,summary){
    const p=from.getBoundingClientRect(),q=el.getBoundingClientRect();
    const x=p.left+p.width/2,y=p.top,X=q.left+q.width/2,Y=q.bottom;
    path.setAttribute('d','M'+x+' '+y+' Q'+(X+x)/2+' '+(Y-15)+' '+X+' '+Y);
    phase.textContent=summary;
  }
  for(const el of main.querySelectorAll('#opp-board .valid-target,#opp-hero-bar.valid-hero-target')){
    const b=opp.board.find(c=>String(c.uid)===el.dataset.uid);
    const r=preview(a,b,me,opp);
    const tip='PV · toi '+r.self+' / cible '+r.target+(r.heal?' · soin +'+r.heal:'')+(b&&r.hero?' · héros '+r.hero:'');
    const mark=document.createElement('span');mark.className='hp-preview';
    mark.textContent=r.target+' ♥';mark.title=tip;
    if(!r.target)mark.classList.add('fatal');
    el.append(mark);
    el.setAttribute('aria-label',(el.getAttribute('aria-label')||'')+' · '+tip);
    for(const ev of ['pointerenter','focus','pointerdown'])el.addEventListener(ev,()=>paint(el,tip));
    for(const ev of ['pointerleave','blur','pointercancel'])el.addEventListener(ev,()=>{path.removeAttribute('d');phase.textContent=caption});
  }
}
