import {combatSpeed} from './tempo.mjs';
import {audio} from "./audio.mjs";
import {getDeity} from '../engine/deities.mjs';

const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const themes={
 aldia:['#ffda80','Colonnes de lumière','translateY(-42%) scale(.7)',
 repeat(13,i=>'<path transform="rotate('+((i-6)*12)+' 500 0)" d="M496 0L460 600H540L504 0Z" fill="currentColor" opacity=".23"/>')+'<circle cx="500" cy="210" r="127" stroke-width="4"/>'],
 bhaal:['#ff406e','Autel nécrotique','translateY(38%) scale(.72)',
 repeat(9,i=>'<path transform="translate('+(i*126)+' 0)" d="M0 520Q-85 400 8 288T0 32Q110 200 44 322T0 520" fill="currentColor" opacity=".23"/>')+'<ellipse cx="500" cy="407" rx="340" ry="56" stroke-dasharray="14 5" stroke-width="6"/>'],
 ulgod:['#ff762e','Fissures volcaniques','translateY(54%) scale(1.35)',
 repeat(12,i=>'<path transform="rotate('+i*30+' 500 250)" stroke-width="4" d="M500 250l-27 -80 53 -41 -37 -72 23 -19 -15 -308 M526 129l72 -28 66 -105"/>')],
 umi:['#47eaff','Runes abyssales','translateX(-42%) rotate(-12deg)',
 repeat(10,i=>'<path transform="translate(0 '+(i*49)+')" d="M-200 0Q-75 -70 50 0T300 0T550 0T800 0T1050 0T1300 0" stroke-width="4"/>')+repeat(22,i=>'<circle cx="'+(i*137%1000)+'" cy="'+(i*79%500)+'" r="'+(4+i%6*3)+'"/>')],
 rena:['#8cffad','Racines vivantes','scale(.3) rotate(12deg)',
 repeat(4,i=>'<g transform="translate('+(i%2*1000)+' '+(i>1?500:0)+') scale('+(i%2?-1:1)+' '+(i>1?-1:1)+')"><path d="M0 0Q190 270 265 90T500 250M113 114Q160 20 206 30M200 148Q164 270 254 234" stroke-width="5"/><path fill="currentColor" d="M111 111Q60 124 54 62Q115 67 111 111M206 30Q259 62 280 10Q232 4 206 30M247 235Q309 170 322 229Q298 260 247 235"/></g>')],
 nilith:['#c38aff','Nuit éternelle','scale(1.6)',
 '<circle cx="500" cy="250" r="185" fill="#080412" stroke-width="6"/><circle cx="545" cy="222" r="154" stroke-width="2"/>'+repeat(63,i=>'<path transform="translate('+(i*157%1000)+' '+(i*83%500)+')" d="M-5 0H5M0 -7V7"/>')]
};
const motif=id=>'<svg class="domain-lines" viewBox="0 0 1000 500" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">'+themes[id][3]+'</svg>';
const quiet=()=>document.body.classList.contains('reduced-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches;
const small=()=>innerWidth<960||innerHeight<520;
const create=(parent,cls)=>{
 const el=document.createElement('div');el.className=cls;parent.append(el);return el;
};
function animate(el,frames,duration,delay=0){
 return el.animate(frames,{duration,delay,fill:'both',easing:'cubic-bezier(.2,.68,.22,1)'});
}
export function scene(id,game,preview=false){
 const main=document.querySelector(preview?'#app-main':'body.in-match #app-main');
 if(!main||!themes[id]||(!preview&&quiet()))return;
 main.querySelector('.god-scene')?.remove();
 const [color,title,entry]=themes[id], def=getDeity(id);
 const stage=create(main,'god-scene '+id);
 stage.style.setProperty('--tone',color);
 stage.innerHTML=motif(id)+'<div class="god-halo"></div><img alt=""><div class="god-title"><strong></strong><span></span></div><button type="button">Passer ›</button>';
 const backdrop=game.app.catalog.get(id)?.imageResolved;
 if(backdrop)stage.style.backgroundImage='radial-gradient(ellipse,#0e07183d,#090516ed),url("'+backdrop+'")';
 const art=stage.querySelector('img');art.src=def.image;
 stage.querySelector('strong').textContent=def.name;
 stage.querySelector('span').textContent=title;
 stage.querySelector('button').onclick=()=>stage.remove();
 if(preview){
   stage.classList.add('divine-preview');
   if(quiet()){stage.querySelector('button').textContent='Fermer';return}
 }
 audio.playSfx(({aldia:'sun',nilith:'eclipse',bhaal:'fury',rena:'hive',umi:'tide',ulgod:'storm'})[id]);
 const duration=preview?3600:(small()?1820:2360)/combatSpeed(game.app.profile.settings);
 const lines=stage.firstElementChild;
 const paths={
 aldia:['scaleY(.04)','scaleY(1.25)'],bhaal:['translateY(60%)','translateY(-22%)'],
 ulgod:['scale(.06)','scale(1.6)'],umi:['translateX(-20%)','translateX(20%)'],
 rena:['scale(1.9)','scale(.94)'],nilith:['rotate(-55deg) scale(2.4)','rotate(12deg) scale(1)']
 };
 lines.style.transformOrigin=id==='aldia'?'top':'center';
 animate(lines,paths[id].map(transform=>({transform})),duration);
 animate(art,[{opacity:0,transform:entry},{opacity:1,transform:'none',offset:.4},{opacity:1,transform:'scale(1.09)'}],duration);
 animate(stage.querySelector('.god-title'),[{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],duration*.24,duration*.18);
 stage.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.78},{opacity:0}],{duration,fill:'both',easing:'linear'}).onfinish=()=>stage.remove();
}
export function domains(altar,game,me,opp){
 const previous=game.divineState||{};
 const current={};
 for(const [side,key] of [[me,'south'],[opp,'north']]){
   const {id,stage,ascended}=side.deity||{};
   if(!themes[id])continue;
   current[side.side]=ascended;
   if(stage>=3||ascended){
     const layer=create(altar,'domain '+id+' '+key);
     layer.style.setProperty('--tone',themes[id][0]);
     layer.style.opacity=ascended?'.88':'.5';
     layer.innerHTML=motif(id);
   }
   if(ascended&&!previous[side.side])scene(id,game);
 }
 game.divineState=current;
}
export function ritual(ev,unit,old,speed){
 if(!unit||quiet())return;
 const r=unit.getBoundingClientRect();
 const fusion=ev.type==='fusion',evolution=ev.type==='evolve',rebirth=ev.type==='resurrect';
 const tone=fusion?'#e08aff':evolution?(ev.branch==='offensive'?'#ff874c':'#70dbff'):rebirth?'#ac8aff':unit.style.getPropertyValue('--aura');
 const scene=create(document.body,'summon-bloom');
 scene.setAttribute('aria-hidden','true');
 const size=Math.max(60,r.height*1.52);
 Object.assign(scene.style,{left:r.left+r.width/2-size/2+'px',top:r.top+r.height/2-size/2+'px',width:size+'px',height:size+'px',color:tone});
 const time=(fusion?1120:evolution?950:720)/speed;
 if(fusion){
   for(const [i,id] of (ev.ingredients||[]).entries()){
     const source=old.get(String(id));
     const img=source?.n.querySelector('.card-art')?.cloneNode();
     if(!img)continue;
     scene.append(img);
     const x=source.r.x+source.r.width/2-r.x-r.width/2;
     const y=source.r.y+source.r.height/2-r.y-r.height/2;
     animate(img,[{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate('+(i%2?54:-54)+'%,-44%) rotate('+(i%2?20:-20)+'deg)',offset:.52},{transform:'scale(.1)',opacity:0}],time*.57);
   }
 }
 const ring=create(scene,'sigil');
 animate(ring,[{transform:'rotate(-80deg) scale(.12)',opacity:0},{transform:'rotate(0) scale(.9)',opacity:1,offset:.45},{transform:'rotate(95deg) scale(1.3)',opacity:0}],time);
 if(evolution||fusion||rebirth){
   const label=create(scene,'ritual-label');
   label.textContent=fusion?'Fusion':rebirth?'Renaissance':ev.branch==='offensive'?'Fureur':'Protection';
   animate(label,[{opacity:0},{opacity:1,offset:.23},{opacity:1,offset:.72},{opacity:0,transform:'translateY(-16px)'}],time);
 }
 const n=small()?8:16;
 for(let i=0;i<n;i++){
   const spark=create(scene,'rune-spark'),angle=360*i/n;
   const distance= size*(.43+.08*(i%3));
   const a='rotate('+angle+'deg) translateY(';
   const frames=[{transform:a+'0px)',opacity:0},{opacity:1,offset:.4},{transform:a+distance+'px)',opacity:0}];
   if(evolution)frames[2].transform='translate('+Math.sin(i*4)*size*.4+'px,'+(-distance)+'px)';
   animate(spark,fusion?frames.reverse().map(({transform,opacity})=>({transform,opacity})):frames,time*.65,time*.25);
 }
 setTimeout(()=>scene.remove(),time+50);
}
