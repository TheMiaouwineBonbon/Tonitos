import {cardSvg} from './carte-gabarit.mjs';
import {legalAttackTargets,canUnitAttack} from '../engine/combat.mjs';
import {cardAcceptsAllyTarget,cardAcceptsEnemyTarget} from '../engine/effects.mjs';

export function bindGestures(main,game,me,opp,myTurn,playable){
  game.stopGestures?.();
  const q=s=>main.querySelector(s), row=q('#my-board'), enemy=q('#opp-board');
  const controls=new AbortController();
  const listen=(el,name,fn,capture=false)=>el.addEventListener(name,fn,{capture,signal:controls.signal});
  let drag, timer, zoom, held, blocked;
  function layer(cls){
    const el=document.createElement('div');
    el.className=cls;
    el.setAttribute('aria-hidden','true');
    document.body.append(el);
    return el;
  }
  function hide(){
    clearTimeout(timer);
    zoom?.remove();zoom=null;
  }
  function cancel(){
    held=null;
    hide();
    if(!drag)return;
    const {el,targets,overlay,pointerId}=drag;
    drag=null;
    el.classList.remove('carried');
    targets.forEach(t=>t.classList.remove('eligible','over-target'));
    overlay?.remove();
    if(el.hasPointerCapture(pointerId))el.releasePointerCapture(pointerId);
  }
  game.stopGestures=()=>{cancel();controls.abort()};
  listen(window,'blur',cancel);
  listen(window,'keydown',e=>{if(e.key==='Escape')cancel()});
  listen(main,'scroll',hide,true);
  function artwork(card){
    const data=game.app.catalog.get(card.id);
    return cardSvg({...data,...card},
      {elements:game.app.catalog.elements,prefixe:'focusCard',image:p=>encodeURI(p.startsWith('../')?p:'../'+p)});
  }
  function preview(el,card){
    if(drag||held||!el.isConnected||document.querySelector('dialog[open]'))return;
    hide();
    zoom=layer('duel-zoom');
    zoom.innerHTML=artwork(card);
    if(card.id==='roi-sorcier-connor'&&!card.evolved){
      const note=document.createElement('div');
      note.textContent='Pleine puissance · '+(card.turnsAlive||0)+'/3 tours ou PV < 50 % · +3/+3';
      zoom.append(note);
    }
    const r=el.getBoundingClientRect(),w=zoom.offsetWidth,h=zoom.offsetHeight;
    zoom.style.left=(r.right+w+20<innerWidth?r.right+12:Math.max(6,r.left-w-12))+'px';
    zoom.style.top=Math.max(6,Math.min(innerHeight-h-6,r.top+(r.height-h)/2))+'px';
  }
  const units=[...me.board,...opp.board,...me.hand];
  for(const el of main.querySelectorAll('.battle-row .inf-card,#my-hand .inf-card')){
    const card=units.find(c=>String(c.uid)===el.dataset.uid);
    if(!card)continue;
    const hand=!!el.closest('#my-hand'),attack=row.contains(el);
    const inspect=()=>game.app.codex.openFullscreenCard({...game.app.catalog.get(card.id),...card});
    el.draggable=false;
    el.querySelectorAll('img').forEach(im=>im.draggable=false);
    listen(el,'dragstart',e=>e.preventDefault());
    listen(el,'pointerenter',e=>{
      if(e.pointerType==='mouse'&&!e.buttons&&!drag){hide();timer=setTimeout(()=>preview(el,card),190)}
    });
    listen(el,'pointerleave',()=>{if(!held)hide()});
    listen(el,'focus',()=>{if(el.matches(':focus-visible'))preview(el,card)});
    listen(el,'blur',()=>{if(!held)hide()});
    listen(el,'contextmenu',e=>{e.preventDefault();if(!drag&&!blocked){hide();inspect()}});
    listen(el,'keydown',e=>{if(e.key.toLowerCase()==='i'){hide();inspect()}});
    listen(el,'click',e=>{if(blocked===el&&e.detail){e.preventDefault();e.stopImmediatePropagation();blocked=null}},true);
    listen(el,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag)return;
      hide();blocked=null;
      held={el,x:e.clientX,y:e.clientY};
      const {clientX:x,clientY:y,pointerId}=e;
      if(e.pointerType!=='mouse')timer=setTimeout(()=>{
        if(held?.el===el&&el.isConnected){blocked=el;cancel();inspect()}
      },460);
      if(!myTurn||!(hand||attack)||attack&&!canUnitAttack(card))return;
      const legal=attack?legalAttackTargets(card,opp):null;
      const targets=[];
      const land=card.kind==='land';
      const aimed=cardAcceptsEnemyTarget(card)?enemy:cardAcceptsAllyTarget(card)?row:null;
      if(attack){
        for(const t of enemy.querySelectorAll('article'))if(legal.units.some(id=>String(id)===t.dataset.uid))targets.push(t);
        if(legal.hero)targets.push(q('#opp-hero-bar'));
      }else if(playable.has(card.uid)){
        if(aimed&&aimed.querySelector('article'))targets.push(...aimed.querySelectorAll('article'));
        else {
          targets.push(row);
          if(land)targets.push(q('.table-lands.south'));
          if(card.kind==='spell')targets.push(enemy);
        }
      }
      drag={x,y,pointerId,el,card,attack,land,targets};
    });
  }
  function point(e){
    const d=drag;
    if(!d||d.pointerId!==e.pointerId)return;
    if(!d.el.isConnected){cancel();return}
    const x=e.clientX,y=e.clientY;
    if(!d.overlay){
      if(Math.hypot(x-d.x,y-d.y)<9)return;
      if(e.pointerType==='touch' && Math.abs(x-d.x)>Math.abs(y-d.y)){
        hide();drag=null;return;
      }
      hide();held=null;blocked=d.el;
      if(!e.buttons){cancel();return}
      d.el.setPointerCapture(e.pointerId);
      d.el.classList.add('carried');
      d.overlay=layer('drag-field');
      d.overlay.innerHTML='<svg width="100%" height="100%"><path/><circle r="10"/></svg><div class="drag-piece"></div><strong></strong><i></i>';
      d.targets.forEach(t=>t.classList.add('eligible'));
      if(!d.attack)d.overlay.querySelector('.drag-piece').innerHTML=artwork(d.card);
    }
    const hit=document.elementFromPoint(x,y);
    d.target=d.targets.find(t=>t.contains(hit));
    d.targets.forEach(t=>t.classList.toggle('over-target',t===d.target));
    const r=d.el.getBoundingClientRect(),a=r.left+r.width/2,b=r.top+r.height/2;
    const get=s=>d.overlay.querySelector(s);
    d.overlay.classList.toggle('locked',!!d.target);
    get('path').setAttribute('d','M'+a+' '+b+' Q'+((a+x)/2+Math.min(48,Math.abs(y-b)*.19))+' '+((b+y)/2)+' '+x+' '+y);
    get('circle').setAttribute('cx',x);get('circle').setAttribute('cy',y);
    get('.drag-piece').style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%) rotate(-5deg)';
    const tag=get('strong');
    tag.textContent=!d.targets.length?(d.attack?'Aucune cible':'Carte indisponible'):!d.target?(d.attack?'Viser un adversaire':d.targets[0].matches('article')?'Choisir une cible':'Glisser sur le plateau'):d.attack?'Attaquer · '+d.card.attack:d.land?'Poser le terrain':d.card.kind==='creature'?'Invoquer':'Lancer le sort';
    tag.style.left=Math.max(94,Math.min(innerWidth-94,x))+'px';
    tag.style.top=(y>innerHeight-50?y-46:y+18)+'px';
    const mark=get('i');mark.hidden=true;
    if(d.target===row&&d.card.kind==='creature'){
      const cards=[...row.querySelectorAll('article')],rr=row.getBoundingClientRect();
      const next=cards.find(c=>{const box=c.getBoundingClientRect();return x<box.left+box.width/2});
      d.before=me.board.find(u=>String(u.uid)===next?.dataset.uid)?.uid;
      const left=next?next.getBoundingClientRect().left-5:cards.length?cards.at(-1).getBoundingClientRect().right+4:x;
      Object.assign(mark.style,{left:Math.max(rr.left,Math.min(rr.right-3,left))+'px',top:rr.top+'px',height:rr.height+'px'});
      mark.hidden=false;
    }
  }
  listen(window,'pointermove',e=>{
    if(held&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>9){held=null;hide()}
    point(e);
  });
  listen(window,'pointerup',e=>{
    if(!e.isPrimary)return;
    held=null;hide();
    if(!drag||drag.pointerId!==e.pointerId)return;
    const d=drag;
    if(d.overlay)point(e);
    cancel();
    if(!d.overlay||!d.el.isConnected||!d.target)return;
    if(!d.targets.includes(d.target))return;
    const targetUid=units.find(u=>String(u.uid)===d.target.dataset.uid)?.uid??null;
    if(d.attack)game.performAction({type:'ATTACK',attackerUid:d.card.uid,targetUid});
    else game.performAction({type:d.land?'PLAY_LAND':'PLAY_CARD',cardUid:d.card.uid,targetUid,beforeUid:d.before});
  });
  listen(window,'pointercancel',()=>{held=null;cancel()});
}
