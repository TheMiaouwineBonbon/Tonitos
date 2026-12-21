import {combatSpeed} from './tempo.mjs';
import {sigil} from "./sigils.mjs";
import { FUSION_RECIPES } from '../engine/evolutions.mjs';
import { audio } from './audio.mjs';

const films = {
 'fusion-noxis-bhaal':['noxis-bhaal-fusion.webp','#ff4876','Éclipse des âmes','eclipse'],
 'fusion-heritage-heros':['Héritage des héros.jpg','#ffdc86','Le serment des deux sceaux','sun'],
 'fusion-apocalypse-umi':["Apacalypse d'UMI.jpg",'#54e6ff','La dernière marée','tide'],
 'fusion-gardien-eveille':['fusion-gardien-eveille.webp','#ffe2ab','La forge du rempart','shield'],
 'fusion-dragon-orages':['fusion-dragon-orages.webp','#83d5ff','Le feu et la foudre','storm'],
 'fusion-ruche-souveraine':['fusion-ruche-souveraine.webp','#c8ff6a','Le cœur de l’essaim','hive'],
 'fusion-relique-eveillee':['fusion-relique-eveillee.webp','#c6a9ff','La mémoire des Anciens','circuit']
};
const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const master=file=>file.endsWith('.webp')?'../infinity/art27/'+file:new URL('../../Images/'+encodeURIComponent(file.replace(/\.[^.]+$/,'.webp')),import.meta.url).href;
let active;
export function warmFusion(id){
 if(!films[id]||navigator.connection?.saveData)return;
 const img=new Image();img.fetchPriority='low';img.src=master(films[id][0]);
}

// Coordinates are centred on the illustration. Only the effects use the canvas.
function paint(ctx,w,h,kind,t,tint,lite){
 const R=Math.min(w,h)*.43;
 const q=clamp((t-.18)*4), burst=Math.sin(Math.PI*q);
 ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);
 ctx.lineWidth=1.5;ctx.strokeStyle=tint;ctx.fillStyle=tint;
 const line=(pts,close=false)=>{
   ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
   if(close)ctx.closePath();ctx.stroke();
 };
 const ring=(x,y,r,start=0,end=tau)=>{
   ctx.beginPath();ctx.arc(x,y,r,start,end);ctx.stroke();
 };
 const point=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
 ctx.globalAlpha=.88-.55*q;
 switch(kind){
 case 'eclipse':{
   const r=R*(.2+.63*burst+.9*q);
   ctx.fillStyle='#08010e';ctx.globalAlpha=1-q;
   ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();
   ctx.globalAlpha=.88-.64*q;ctx.lineWidth=3;
   ring(0,0,r);ring(0,0,r+7);
   for(let i=0;i<16;i++){
     const a=i*tau/16+5*t;
     line(Array.from({length:18},(_,j)=>point(a+j*.046,r+j*R*.063)));
   }break;
 }
 case 'sun':
   for(const sign of [-1,1]){
     ctx.save();ctx.translate(sign*(1-q)*R,0);ctx.rotate(sign*t*2);
     ring(0,0,R*.65);ring(0,0,R*.71);
     for(let i=0;i<12;i++){
       const a=i*tau/12;
       line([point(a-.07,R*.7),point(a,R*(.85+q)),point(a+.07,R*.7)],true);
     }ctx.restore();
   }break;
 case 'tide':
   for(let i=0;i<9;i++){
     const y=h*(.55-t*1.65)+i*h*.086;
     ctx.lineWidth=i%3===0?3:1;
     line(Array.from({length:65},(_,j)=>[w*(j/64-.5),y+R*.12*Math.sin(j*.24+i*.5+t*13)]));
   }
   for(let i=1;i<25;i++)ring(w*((i*.618)%1-.5),h*(.5-((i*.31+t*.8)%1)),2+i%8);
   break;
 case 'shield':
   for(let i=0;i<4;i++){
     ctx.save();ctx.scale(1+i*.11,1+i*.11);ctx.translate(0,-R*(1-q)*.8);
     line([[-.72*R,-.6*R],[0,-R*.8],[R*.72,-R*.6],[R*.6,R*.23],[0,R*.86],[-R*.6,R*.23]],true);
     ctx.restore();
   }
   for(const sign of [-1,1])for(let i=0;i<6;i++){
     const x=sign*(w*.5*(1-q)+R*.8+i*12);
     line([[x,-R],[x-sign*R*.18,0],[x,R]]);
   }break;
 case 'storm':
   for(const sign of [-1,1]){
     ctx.strokeStyle=sign<0?'#ff8b38':tint;
     for(let k=0;k<4;k++){
       ctx.lineWidth=k===0?3:1;
       line(Array.from({length:18},(_,i)=>[sign*w*(.5-i*.029*clamp(t*3)),R*((k-1.5)*.51+Math.sin(i*53+k+t*18)*.14)*(1-i/18)]));
     }
   }break;
 case 'hive':{
   const s=R*.24;
   for(let j=-4;j<=4;j++)for(let i=-6;i<=6;i++){
     const x=i*s*1.5,y=(j+(i%2)*.5)*s*1.732;
     const f=clamp(t*6-Math.hypot(i,j)*.19);
     if(!f)continue;
     ctx.globalAlpha=(.7-.58*q)*f;
     line(Array.from({length:6},(_,k)=>[x+s*f*Math.cos(k*tau/6),y+s*f*Math.sin(k*tau/6)]),true);
   }break;
 }
 case 'circuit':
   for(let i=0;i<4;i++){
     ctx.save();ctx.rotate(i*Math.PI/2);
     for(let j=-3;j<=3;j++){
       const x=R*j*.13,y=R*(.85+Math.abs(j)*.09);
       line([[x*2,-w],[x*2,-y],[x,-y+Math.abs(x)],[x,-R*.44]]);
       ring(x,-R*.44,3);ring(x*2,-y,2);
     }ctx.restore();
   }
   ctx.rotate(t*3);for(let i=0;i<8;i++)ring(0,0,R*.79,i*tau/8,i*tau/8+.57);
 }
 ctx.fillStyle=tint;
 for(let i=0;i<(lite?25:60);i++){
   const a=i*2.399+t*(kind==='eclipse'?4:.6);
   const p=(i*.382+t*.67)%1,r=R*(.12+1.65*p);
   const [x,y]=point(a,r);
   ctx.globalAlpha=Math.sin(p*Math.PI)*.82;
   ctx.fillRect(x,y,1+i%3,2+i%4);
 }
 ctx.restore();
}

export function playFusion(app,id,ids=[],preview=false){
 const recipe=FUSION_RECIPES.find(r=>r.id===id);
 if(!recipe||!films[id])return;
 const [file,tint,subtitle,kind]=films[id];
 const result=recipe.customResult||app.catalog.get(recipe.resultCardId);
 const settings=app.profile.settings;
 const quiet=settings.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(quiet&&!preview)return;
 active?.();
 const stage=document.createElement('dialog');
 stage.className='fusion-cinema';
 stage.setAttribute('aria-label',recipe.name);
 stage.style.setProperty('--tone',tint);
 stage.innerHTML='<img class="film-art" alt=""><canvas aria-hidden="true"></canvas><div class="film-cast"></div><header></header><footer><small></small><strong></strong><span></span></footer><button type="button">Passer ›</button>';
 const art=stage.querySelector('.film-art'),cast=stage.querySelector('.film-cast'),canvas=stage.querySelector('canvas'),foot=stage.querySelector('footer');
 art.alt=recipe.name;
 stage.dataset.kind=kind;
 art.addEventListener('load',()=>{
   stage.style.setProperty('--illustration','url('+JSON.stringify(art.src)+')');
   stage.style.setProperty('--ratio',art.naturalWidth+'/'+art.naturalHeight);
 });
 stage.querySelector('header').textContent=recipe.ingredients?.length===1?'MÉTAMORPHOSE':'FUSION';
 foot.querySelector('small').textContent=subtitle;
 foot.querySelector('strong').textContent=recipe.name;
 foot.querySelector('span').textContent='Force  '+result.attack+'    ✦    Vie  '+result.life;
 const sourceIds=ids.length?ids:recipe.ingredients||recipe.ingredientsByGroup.map(group=>group[0]);
 for(const key of sourceIds){
   const card=app.catalog.get(key);if(!card)continue;
   const node=document.createElement('figure'),pic=new Image(),caption=document.createElement('figcaption');
   pic.src=card.imageResolved;pic.alt='';caption.textContent=card.name;
   node.append(pic,caption);cast.append(node);
 }
 const prev=document.activeElement;
 document.body.append(stage);stage.showModal();
 const ctx=canvas.getContext('2d');
 let frame,timer,closed=false,started=false,resolve;
 const done=new Promise(r=>resolve=r);
 function close(){
   if(closed)return;closed=true;cancelAnimationFrame(frame);clearTimeout(timer);
   stage.close();stage.remove();active=null;resolve();
   if(prev?.isConnected)prev.focus({preventScroll:true});
 }
 active=close;
 const skip=stage.querySelector('button');skip.onclick=close;
 stage.oncancel=e=>{e.preventDefault();close()};
 const lite=innerWidth<960||innerHeight<550||settings.graphicsQuality==='eco';
 const duration=(preview?3700:lite?2180:2650)/combatSpeed(settings);
 const scale=Math.min(devicePixelRatio||1,(lite?940:1600)/Math.max(innerWidth,innerHeight));
 canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale);
 function start(){
   if(started||closed)return;started=true;clearTimeout(timer);
   if(quiet){cast.hidden=true;skip.textContent='Fermer';stage.classList.add('still');return}
   audio.playSfx(kind);
   const from={eclipse:'circle(0% at 50% 50%)',sun:'inset(0 50%)',tide:'inset(100% 0 0)',shield:'polygon(50% 0,50% 0,50% 100%,50% 100%)',storm:'polygon(70% 0,70% 0,30% 100%,30% 100%)',hive:'circle(0% at 50% 72%)',circuit:'inset(50% 0)'}[kind];
   const to=from.startsWith('circle')?from.replace('0% at','76% at'):from.startsWith('polygon')?'polygon(0% 0,100% 0,100% 100%,0% 100%)':'inset(0)';
   if(!document.body.classList.contains("soft-light"))sigil(stage,kind,duration,.10);
   const run=(el,keys,len,delay)=>el.animate(keys,{duration:duration*len,delay:duration*delay,fill:'both',easing:'cubic-bezier(.27,.58,.32,1)'});
   [...cast.children].forEach((el,i)=>{
     const sign=i?1:-1;
     run(el,[{opacity:0,transform:'translateX('+sign*70+'%) scale(.6)'},{opacity:1,transform:'none',offset:.27},{opacity:1,transform:'none',offset:.64},{opacity:0,transform:'translateX('+(cast.children.length===1?0:-sign*55)+'%) scale(.2)'}],.37,0);
   });
   run(art,[{clipPath:from,opacity:.2},{clipPath:to,opacity:1}],.27,.28);
   run(foot,[{opacity:0,transform:'translateY(25px)'},{opacity:1,transform:'none'}],.14,.42);
   run(stage,[{opacity:1},{opacity:0}],.1,.9);
   const begin=performance.now();
   function draw(now){
     const t=(now-begin)/duration;
     if(t>=1||closed){close();return}
     if(ctx)paint(ctx,canvas.width,canvas.height,kind,t,tint,lite);
     frame=requestAnimationFrame(draw);
   }
   frame=requestAnimationFrame(draw);
   timer=setTimeout(close,duration+100);
 }
 art.onerror=()=>{art.onerror=null;art.src=result.imageResolved||result.image};
 art.onload=start;
 art.src=master(file);
 timer=setTimeout(()=>{if(!art.naturalWidth)art.src=result.imageResolved||result.image;start()},900);
 return done;
}
