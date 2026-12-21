import {combatSpeed} from './tempo.mjs';
import {EVOLUTION_BRANCHES} from '../engine/evolutions.mjs';
import {artPath} from '../engine/artwork.mjs';
import {sigil} from "./sigils.mjs";

import {audio} from './audio.mjs';
export const forms=['aventurier-mythique-daemon','daemon-forme-2','daemon-forme-3'];
const chapters=[
 ['I   ·   L’Éternel errant','Daemon, l’Aventurier','#80caff','blade'],
 ['II   ·   La Flamme renaissante','Daemon, l’Éveillé solaire','#ffd076','solar'],
 ['III   ·   La Forme transcendée','Daemon, l’Ascendant antique','#88eeff','wings'],
 ['Voie offensive','Ascendant furieux','#ff8146','fury'],
 ['Voie protectrice','Gardien éveillé','#6af6df','ward']
];
const tau=2*Math.PI, clamp=x=>Math.min(1,Math.max(0,x));
const source=card=>artPath(card.id)?'../'+artPath(card.id):card.imageResolved;
let running;
function paint(c,w,h,t,k,color,count){
 const p=clamp((t-.18)*3.2), bloom=Math.sin(p*Math.PI), r=h*.5;
 c.clearRect(0,0,w,h);c.save();c.globalCompositeOperation='lighter';
 c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.6;
 const path=(pts,close=false)=>{c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);if(close)c.closePath();c.stroke()};
 const circle=(x,y,r,a=0,len=tau)=>{c.beginPath();c.arc(x,y,r,a,a+len);c.stroke()};
 const glow=(x,y,size)=>{
   const g=c.createRadialGradient(x,y,0,x,y,size);
   g.addColorStop(0,'#fffada');g.addColorStop(.24,color+'aa');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);c.fillStyle=color;
 };
 c.globalAlpha=.95-.6*p;
 if(k===0){
   const y=h*.245;
   for(let i=0;i<count;i++){
     const x=(i*.618+t*.12)%1*w,dy=(i*.31+t*2)%1*h;
     path([[x,dy],[x-5,dy+17]]);
   }
   c.globalAlpha=.85;
   glow(w*.22,y,r*(.14+.9*bloom));
   for(let j=0;j<3;j++)path(Array.from({length:26},(_,i)=>[w*(.32-i*.012),y+Math.sin(i*23+t*47+j)*r*.019]));
   c.fillStyle='#cef7ff';c.fillRect(0,y,w*.32,2);
 }else if(k===1){
   c.translate(w*.317,h*.33);
   glow(0,0,r*(.26+1.5*bloom));
   c.rotate(t*2);
   for(let j=0;j<32;j++){
     c.rotate(tau/32);
     path([[0,-r*.19],[0,-r*(.32+(j%3)*.06+bloom)]]);
   }
   for(let i=0;i<5;i++)circle(0,0,r*(.2+i*.045+bloom*.55),i*2+t*4,4);
 }else if(k===2){
   c.translate(w*.459,h*.526);glow(0,0,r*(.18+.8*bloom));
   for(const sign of [-1,1]){
     c.save();c.scale(sign,1);
     for(let j=0;j<10;j++){
       c.save();c.rotate(-p*.75+j*.096);
       const length=(.16+.26*p)*w*(1-j*.043);
       path([[r*.16,0],[length*.72,-r*.15],[length,-r*.32],[length*.65,0]],true);c.restore();
     }c.restore();
   }
   c.rotate(t*6);for(let i=0;i<12;i++)circle(0,0,r*(.28+bloom*.74),i*tau/12,.39);
 }else if(k===3){
   for(let i=0;i<3;i++){
     const x=w*(.16+i*.18),d=clamp((t-.15-i*.045)*5);
     c.lineWidth=2+5*bloom;path([[x,0],[x+w*.31*d,h*d]]);
     glow(x+w*.31*d,h*d,8+r*.44*bloom);
   }
 }else{
   c.translate(w/2,h/2);
   for(let i=0;i<4;i++){
     const s=r*(.26+.69*p+i*.1);
     path([[0,-s],[s*.8,-s*.59],[s*.65,s*.29],[0,s],[-s*.65,s*.29],[-s*.8,-s*.59]],true);
   }
   for(let i=0;i<8;i++)circle(0,0,r*.8,t*3+i*tau/8,.52);
 }
 c.restore();c.save();c.fillStyle=color;
 for(let i=0;i<count;i++){
   const q=(i*.381+t*.96)%1;c.globalAlpha=Math.sin(q*Math.PI)*.8;
   c.fillRect(w*(i*.618%1)+18*Math.sin(t*7+i),h*(1-q),1+i%3,2+i%4);
 }
 c.restore();
}

export function playEvolution(app,unit,branch=null,preview=false){
 const royal=branch==='connor' && unit.id==='roi-sorcier-connor' ? EVOLUTION_BRANCHES.connor : null;
 const k=royal?3:branch==='offensive'?3:branch==='protective'?4:forms.indexOf(unit.id);
 if(k<0)return;
 const s=app.profile.settings;
 const quiet=s.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(quiet&&!preview)return;
 const card=app.catalog.get(unit.id)||unit;
 if(!card.imageResolved&&!card.image)return;
 running?.();
 const [legend,title,color,sound]=royal?['Connor · Roi Sorcier',royal.name,'#ffb545','fury']:chapters[k];
 const film=document.createElement('dialog');
 film.className='evo-film';film.style.setProperty('--tone',color);
 film.setAttribute('aria-label',title);
 film.innerHTML='<header></header><section><img class="past" alt=""><img class="future" alt=""><canvas aria-hidden="true"></canvas></section><footer><small></small><strong></strong><span></span></footer><button type="button">Passer ›</button>';
 const frame=film.querySelector('section'),art=frame.querySelector('.future'),past=frame.querySelector('.past'),canvas=frame.querySelector('canvas'),foot=film.querySelector('footer');
 film.querySelector('header').textContent=k===0?'INVOCATION MYTHIQUE':k<3?'RENAISSANCE':'ÉVOLUTION';
 foot.querySelector('small').textContent=legend;
 foot.querySelector('strong').textContent=royal||k<3?title:card.name;
 foot.querySelector('span').textContent=royal?'Puissance royale   ·   +3 / +3':k<3?'Force '+unit.attack+'   ✦   Vie '+unit.life:k===3?'Massacre   ·   +2 / +1':'Lien de vie   ·   +1 / +3';
 const prior=royal?card:k===1||k===2?app.catalog.get(forms[k-1]):null;
 if(prior)past.src=prior.imageResolved;
 else past.remove();
 art.alt=card.name;
 document.body.append(film);film.showModal();
 let raf,timeout,started=false,closed=false,resolve;
 const result=new Promise(r=>resolve=r);
 function close(){
   if(closed)return;
   closed=true;clearTimeout(timeout);cancelAnimationFrame(raf);film.close();film.remove();running=null;resolve();
 }
 running=close;film.oncancel=e=>{e.preventDefault();close()};
 film.querySelector('button').onclick=close;
 function start(){
   if(closed||started)return;
   started=true;clearTimeout(timeout);
   frame.style.setProperty('--ratio',String((art.naturalWidth||16)/(art.naturalHeight||9)));
   if(quiet){past.remove();film.querySelector('button').textContent='Fermer';return}
   audio.playSfx(sound);
   const lite=innerWidth<960||innerHeight<550||s.graphicsQuality==='eco';
   const ms=(preview?3900:royal?2900:k<3?(lite?2200:2700):1450)/combatSpeed(s);
   if(!document.body.classList.contains("soft-light"))sigil(film,sound,ms,.04);
   const run=(node,frames,length,delay=0)=>node.animate(frames,{duration:ms*length,delay:ms*delay,fill:'both',easing:'ease-in-out'});
   if(prior)run(past,[{opacity:1},{opacity:1,offset:.49},{opacity:0}],.47);
   const masks=[
    ['inset(24% 100% 75% 0)','inset(24% 0 75% 0)','inset(0 0 0 0)'],
    ['circle(0% at 32% 33%)','circle(18% at 32% 33%)','circle(105% at 32% 33%)'],
    ['inset(0 50%)','inset(0 37%)','inset(0 0)'],
    ['polygon(0 0,0 0,0 100%,0 100%)','polygon(0 0,30% 0,61% 100%,0 100%)','polygon(0 0,100% 0,100% 100%,0 100%)'],
    ['circle(0%)','circle(28%)','circle(76%)']
   ];
   run(art,masks[k].map(clipPath=>({clipPath})),.39,prior?.16:.03);
   run(foot,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],.15,.36);
   run(film,[{opacity:1},{opacity:0}],.1,.9);
   const ctx=canvas.getContext('2d');
   const scale=Math.min(devicePixelRatio||1,(lite?960:1500)/frame.clientWidth);
   canvas.width=Math.round(frame.clientWidth*scale);canvas.height=Math.round(frame.clientHeight*scale);
   const begin=performance.now();
   function draw(now){
     const t=(now-begin)/ms;
     if(closed||t>=1){close();return}
     if(ctx)paint(ctx,canvas.width,canvas.height,t,k,color,lite?24:56);
     raf=requestAnimationFrame(draw);
   }
   raf=requestAnimationFrame(draw);timeout=setTimeout(close,ms+100);
 }
 art.onload=start;
 art.onerror=()=>{art.onerror=close;art.src=card.imageResolved||card.image};
 art.src=royal?.image||source(card)||card.image;
 timeout=setTimeout(()=>{if(!art.naturalWidth)art.src=card.imageResolved||card.image;start()},950);
 return result;
}
