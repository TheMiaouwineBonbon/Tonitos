import {COLOR_META,describeLandProduction,landProduction} from "../engine/mana.mjs";
import {resolveUnitAttack} from "../engine/combat.mjs";
import {escapeHtml,enlargeCard} from "./card-view.mjs";

export function landsPanel(game,side){
  const groups=new Map();
  for(const l of side.lands){
    const def=game.app.catalog.get(l.id)||l;
    const row=groups.get(l.id)||{land:def,total:0,ready:0};
    row.total++;if(!l.tapped)row.ready++;
    groups.set(l.id,row);
  }
  const byColor=side.manaSummary?.byColor||{};
  const poolHtml=["Blanc","Bleu","Noir","Rouge","Vert"].map((col)=>{
    const meta=COLOR_META[col];
    const val=Number(byColor[col]||0);
    return `<span class="land-pool-chip ${val?'has-mana':''}" style="--col:${meta.hex}"><img src="${escapeHtml(meta.icon)}" alt=""><b>${val}</b><span>${col}</span></span>`;
  }).join("");
  const totalLands=side.lands.length;
  const readyLands=side.lands.filter(l=>!l.tapped).length;
  game.app.openModal(`<div class="hand-heading"><strong>Sanctuaire des Terrains · ${side.manaSummary.total} mana (${readyLands}/${totalLands} prêts)</strong><button class="btn" id="land-close">Retour</button></div>
    <div class="land-pool-strip">${poolHtml}</div>
    ${!groups.size?"<p style='color:var(--text-muted);'>Aucun terrain posé pour le moment. Pose 1 terrain par tour depuis ta main.</p>":""}
    <div class="land-modal-list">${[...groups.values()].map(({land:l,total,ready})=>{
      const prod=landProduction(l);
      const c1=COLOR_META[prod.colors?.[0]]?.hex||'#e6bf74';
      const c2=COLOR_META[prod.colors?.[1]]?.hex||c1;
      const icons=(prod.colors||[]).map(c=>COLOR_META[c]?.icon?`<img class="land-ico" src="${escapeHtml(COLOR_META[c].icon)}" alt="${c}">`:'').join('');
      const gems=Array.from({length:total},(_,idx)=>`<i class="land-gem ${idx<ready?'ready':'spent'}"></i>`).join('');
      return `<div class="mana-line land-modal-row" style="--c1:${c1};--c2:${c2}">
        <img class="land-thumb" alt="" src="${escapeHtml(l.imageResolved||'')}">
        <div class="land-row-body">
          <div class="land-row-head">${icons}<strong>${escapeHtml(l.name)}</strong></div>
          <small>${escapeHtml(describeLandProduction(l))}</small>
          <div class="land-gems" aria-hidden="true">${gems}</div>
        </div>
        <b class="land-ratio ${ready?'has-mana':''}">${ready}/${total}</b>
      </div>`;
    }).join("")}</div>
    <p style="font-size:0.8rem;color:var(--text-muted);margin-top:10px;">Clique sur un terrain pour l’agrandir. Les gemmes illuminées indiquent les terrains prêts ce tour.</p>`);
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
