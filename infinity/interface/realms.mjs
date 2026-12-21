import {combatSpeed} from './tempo.mjs';
import {migratePath} from '../engine/artwork.mjs';
import {getDeity} from '../engine/deities.mjs';
const zones={
 aldia:['Terrain blanc - Monde céleste azure','#ffe59d','Aurore','sun'],
 umi:['Terrain bleu - Trône des Mers','#72e9ff','Marée','tide'],
 rena:['Terrain vert - Premier arbre','#a9ff92','Floraison','leaf'],
 nilith:['Terrain Noir - Royaume de Noxis','#ce94ff','Éclipse','moon'],
 bhaal:['Terrain Rouge-Noir - Empire de Bhaal','#ff587a','Lune de sang','blood'],
 ulgod:["Terrain rouge - Lac d'Ulgod",'#ff963f','Brasier','ember']
};
function paint(el,id){
 const [img,tone,title,kind]=zones[id]||zones.aldia;
 el.style.setProperty('--vista','url("'+new URL('..'+migratePath('/Images/'+img+'.webp'),document.baseURI).href+'")');
 el.style.setProperty('--light',tone);
 el.dataset.sky=kind;
 return title;
}
export function landscapes(altar,game,me,opp){
 const s=game.app.profile.settings;
 const still=s.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const few=s.graphicsQuality==='eco'||innerWidth<960||innerHeight<520;
 for(const [side,key] of [[me,'south'],[opp,'north']]){
  const el=altar.querySelector('.realm.'+key);
  paint(el,side.deity?.id);
  const level=side.deity?.stage||0;
  el.style.opacity=s.softLight?'.43':String(.61+level*.06);
  el.style.setProperty('--phase',-performance.now()/1000+'s');
  el.classList.toggle('still',still);
  el.innerHTML='<i class="sky-glow"></i><i class="sky-disc"></i>';
  if(still)continue;
  const count=(few?5:12)+level*(few?1:2);
  for(let i=0;i<count;i++){
    const spark=document.createElement('i');
    spark.className='sky-mote';
    spark.style.cssText='left:'+(5+i*47%90)+'%;top:'+(10+i*17%80)+'%;animation-duration:'+(3+i%6)+'s;animation-delay:'+(-performance.now()/1000-i*1.6)+'s';
    el.append(spark);
  }
 }
}
export function finale(board){
 const s=board.app.profile.settings;
 if(s.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(!board.state.sides[board.viewerSide])return;
 const win=board.state.winner,draw=!board.state.sides[win],won=win===board.viewerSide;
 const side=board.state.sides[win]||board.state.sides.player;
 const id=side.deity?.id||'aldia',god=getDeity(id);
 const dialog=document.createElement('dialog');
 dialog.className='last-sky '+(draw?'balance':won?'triumph':'fall');
 const title=paint(dialog,id);
 const duration=2450/combatSpeed(s);
 dialog.style.setProperty('--time',duration+'ms');
 dialog.setAttribute('aria-label','Fin du duel');
 dialog.innerHTML='<div class="final-art"></div><div class="final-orbit"></div><img alt=""><section><small></small><strong></strong><span></span></section><button autofocus>Passer ›</button>';
 dialog.querySelector('img').src=god.image;
 dialog.querySelector('small').textContent=draw?'ÉQUILIBRE DES MONDES':god.name+' · '+title;
 dialog.querySelector('strong').textContent=draw?'Égalité':won?'Victoire':'Défaite';
 dialog.querySelector('span').textContent='Tour '+board.state.turn+'   ✦   '+(board.state.winReason||'');
 document.body.append(dialog);
 dialog.showModal();
 const done=()=>dialog.close();
 const delay=(board.state.lastEvents||[]).some(e=>e.type==='combat'||e.type==='attack_hero')?Math.round(duration*.19):0;
 dialog.style.animationDelay=delay+'ms';
 for(const child of dialog.children)child.style.animationDelay=delay+'ms';
 const timer=setTimeout(done,duration+delay);
 dialog.onclick=done;
 dialog.onclose=()=>{clearTimeout(timer);dialog.remove()};
}
