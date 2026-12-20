import {migratePath} from '../engine/artwork.mjs';
import {getDeity} from "../engine/deities.mjs";
import {audio} from "./audio.mjs";

const signs={
  aldia:["#ffcb65","L’aube sacrée"],umi:["#54ceff","La marée astrale"],
  rena:["#65ffac","L’éveil des racines"],ulgod:["#ff7239","Le brasier originel"],
  bhaal:["#fa416f","La lune de sang"],nilith:["#d692ff","L’éclipse éternelle"]
};
const families={Blanc:"aldia",Bleu:"umi",Vert:"rena",Rouge:"ulgod",Noir:"bhaal"};
const tau=2*Math.PI, clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**3;

export function ritual(view,root,rarity){
  const reveal=view.lastReveal, app=view.app;
  const card=app.catalog.get(reveal.topCardId);
  const eco=app.profile.settings.graphicsQuality==='eco';
  const rank=rarity.rank, power=reveal.hasInfinity?7:rank;
  const god=Object.hasOwn(signs,card.id)?card.id:families[card.family]||"nilith";
  const [tone,title]=signs[god];
  const ids=[...new Set([god,...reveal.results.map(r=>families[r.family]),...Object.keys(signs)])].filter(Boolean).slice(0,power>=6?3:power>=4?2:1);
  const speed=Math.max(.5,Math.min(3,Number(app.profile.settings.animSpeed)||1));
  const rate=speed*(power<2?1.38:1);
  const burst=power>=4?2.95:2.35;
  const end=burst+(power>=4?2.1:1.55);
  root.innerHTML='<div class="wish-film"><canvas aria-hidden="true"></canvas><div class="apparitions"></div><div class="prize"><img alt=""></div><div class="prophecy"><small></small><strong></strong></div><button class="btn">Passer</button></div>';
  const film=root.firstElementChild,canvas=film.querySelector('canvas'),ctx=canvas.getContext('2d');
  const label=film.querySelector('small'),name=film.querySelector('strong'),prize=film.querySelector('.prize');
  film.style.setProperty('--tone',tone);
  const landscape={aldia:"Terrain blanc - Monde céleste azure",umi:"Terrain bleu - Trône des Mers",rena:"Terrain vert - Montagnes Merveilleuses",bhaal:"Terrain Rouge-Noir - Empire de Bhaal",nilith:"Terrain Noir - Portail vers l'autre monde",ulgod:"Terrain rouge - Lac d'Ulgod"};
  film.style.background='linear-gradient(#050416db,#09051677,#030318eb),url("..'+migratePath('/Images/'+landscape[god]+'.webp')+'") center/cover';
  prize.firstChild.src=card.imageResolved||card.image;
  const gods=ids.map((id,i)=>{
    const image=new Image();
    image.src=getDeity(id).image; image.alt=getDeity(id).name;
    image.style.zIndex=3-i;
    film.querySelector('.apparitions').append(image);
    return image;
  });
  let w,h,r,frame,clock,phase=-1,stopped=false;
  function fit(){
    if(!film.clientHeight || !film.clientWidth)return;
    const ratio=Math.min(devicePixelRatio||1,eco?1:1.6,Math.sqrt(1500000/(film.clientWidth*film.clientHeight)));
    w=canvas.width=Math.round(film.clientWidth*ratio);
    h=canvas.height=Math.round(film.clientHeight*ratio);
    r=Math.min(w*.44,h*.355);
    ctx.translate(w/2,h*.45);
    ctx.scale(r,r);
  }
  if(ctx)fit();
  const observer=new ResizeObserver(fit);observer.observe(film);
  function finish(){
    if(stopped)return;
    stopped=true;observer.disconnect();cancelAnimationFrame(frame);
    if(view.lastReveal!==reveal || view.animatingPhase!=='activating')return;
    view.animatingPhase='revealing';
    if(view.onReplayEnd){view.onReplayEnd();return}
    if(app.screen==='sanctuary' && film.isConnected)view.render();
  }
  film.querySelector('button').onclick=finish;
  if(document.activeElement?.matches(':focus-visible'))film.querySelector('button').focus({preventScroll:true});
  if(!ctx){finish();return}
  function line(points,color,width=.004,fill=false){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(fill){ctx.fillStyle=color;ctx.fill()}
    else {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  }
  function glow(x,y,size,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2);
  }
  const stars=Array.from({length:eco?44:matchMedia('(pointer:coarse)').matches?85:150},(_,i)=>[i*2.39996,(i*.41391)%1]);
  const facets=[[0,-1],[.52,-.26],[.4,.48],[0,1],[-.43,.44],[-.57,-.25]];
  const veins=[[[-.52,-.27],[-.16,-.16],[-.24,-.05],[.12,.06],[.01,.22],[.38,.47]],[[.12,.06],[.19,-.18],[.1,-.28],[.28,-.55]],[[-.24,-.05],[-.17,.23],[-.4,.46]]];
  function crystal(i,t,crack,shatter){
    const color=['#ffd574','#51cfff','#c37eff','#ff693d','#6dff96'][i];
    ctx.save();
    ctx.rotate(t*.45+i*tau/5);
    ctx.translate(0,-(.79+.65*(1-ease(t*1.6))-.22*crack));
    ctx.scale(.21,.21);
    glow(0,0,1.7,color+'aa');
    for(let j=0;j<6;j++){
      const a=facets[j],b=facets[(j+1)%6];
      ctx.save();
      ctx.translate(a[0]*shatter*6,a[1]*shatter*4);
      ctx.rotate(j*shatter);
      const points=[a,b,[.13*Math.sin(4*t+i),-.13],a];
      line(points,[color,'#fff6db',color,'#190d43',color+'aa','#ffffff'][j],0,true);
      line(points,'#ffecb9',.026);
      ctx.restore();
    }
    if(!shatter)for(const path of veins){
      const segment=path.slice(0,Math.floor(crack*path.length)+1);
      line(segment,'#2a0a3b',.085);line(segment,'#ffffff',.035);
    }
    ctx.restore();
  }
  function draw(now){
    if(!film.isConnected){observer.disconnect();return}
    clock??=now;
    const t=(now-clock)*rate/1000;
    if(t>end){finish();return}
    const dt=t-burst,impact=ease(dt*1.7),crack=clamp((t-.72)*1.8);
    const color=dt>=0?(reveal.hasInfinity?'#a1faff':rarity.color):tone;
    const step=dt>=0?3:t>1.32?2:t>.74?1:0;
    if(step!==phase){
      phase=step;
      label.textContent=['SANCTUAIRE  ✦  AETHERIA','FRACTURE',ids.map(id=>getDeity(id).name).join('  ·  '),rarity.label+(reveal.hasInfinity?'  ✦  Tirage INFINITY':'')][step];
      name.textContent=['Les cinq sceaux','Le cristal se brise',power===7?'Convergence infinie':power===6?'Trinité divine':title,card.name][step];
      if(step)audio.playSfx(['spell','attack',power>=4?'fusion':'summon',power>=4?'ascension':'spell'][step]);
      film.style.setProperty('--tone',color);
    }
    ctx.clearRect(-w/r,-h/r,2*w/r,2*h/r);
    glow(0,0,1.95,color+'75');
    const opening=ease((t-1.22)*1.8);
    ctx.save();
    ctx.scale(.38+.62*opening,.89+.11*opening);
    ctx.rotate(.18*Math.sin(t*3)*(1-opening));
    for(let j=0;j<4;j++){
      ctx.save();
      ctx.rotate(t*(j%2?1:-1)*(.13+j*.07)+impact*2);
      const radius=.68+j*.102+impact*.22;
      ctx.beginPath();ctx.arc(0,0,radius,0,tau);
      ctx.strokeStyle=j%2?'#ffdead':color;ctx.lineWidth=j===1?.013:.004;
      ctx.stroke();
      for(let k=0;k<12;k++){
        if(j!==2)ctx.rotate(tau/12);
        if(j===3)line([[-.06,-radius],[0,-radius-.073],[.06,-radius],[0,-radius+.05],[-.06,-radius]],'#ffdc99',.006);
        if(j===1)line([[0,-radius],[-.39,-radius*.86],[-.68,-radius*.5]],color,.006);
        if(j===2)for(let l=0;l<5;l++){ctx.rotate(tau/60);line([[0,-radius],[0,-radius+(l?.03:.08)]],'#ffe7b2',.009)}
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    ctx.rotate(t*.17);
    for(let i=0;i<36;i++){
      ctx.rotate(tau/36);
      const len=1.2+.65*Math.sin(i*12.3+t*2)+impact;
      line([[0,0],[-.045,len],[.032,len]],color+'12',0,true);
    }
    ctx.restore();
    for(let j=0;j<3;j++){
      ctx.save();
      ctx.rotate(t*(j===1?-1:1)+j*2.1);
      const radius=.81+impact*.2+j*.065;
      for(let k=0;k<19;k++){
        ctx.beginPath();ctx.arc(0,0,radius,k*.041,k*.041+.042);
        ctx.strokeStyle=color;ctx.globalAlpha=(k+1)/20;ctx.lineWidth=.014;ctx.stroke();
      }
      glow(radius*Math.cos(.78),radius*Math.sin(.78),.12,'#fffada');
      ctx.restore();
    }

    if(power>=4 && opening>0 && dt<.6){
      ctx.save();
      ctx.globalAlpha=opening*(1-impact);
      ctx.rotate(-t*.4);
      const points=power>=6?12:6;
      for(let k=0;k<points;k++){
        ctx.rotate(tau/points);
        const ink=power===7?Object.values(signs)[k%6][0]:'#ffdf9a';
        const tip=1.02+.18*opening+.035*Math.sin(t*5+k);
        line([[-.12,-.91],[0,-tip],[.12,-.91],[0,-1.02],[-.12,-.91]],ink,.008);
        line([[0,-tip],[.055,-1.03],[0,-.96]],ink+'aa',0,true);
        glow(0,-tip,.065,ink);
      }
      ctx.restore();
    }
    for(const [a,d] of stars){
      const f=((d+t*.14)%1),dist=.22+f*f*3.3+impact*.66;
      const x=Math.cos(a+t*.07),y=Math.sin(a+t*.07);
      const length=.009+f*.024+.32*Math.sin(impact*Math.PI);
      line([[dist*x,dist*y],[(dist+length)*x,(dist+length)*y]],d>.6?'#fff1c8cc':color+'99',.002+d*.005);
    }
    if(t<1.95){
      ctx.globalAlpha=1-clamp((t-1.38)*1.8);
      for(let i=0;i<5;i++)crystal(i,t,crack,ease((t-1.32)*1.8));
      ctx.globalAlpha=1;
    }
    glow(0,0,.33+.5*crack,color+'a0');
    if(!app.profile.settings.softLight)for(const flash of [1.32,burst]){
      const f=clamp((t-flash)*3);
      if(f>0&&f<1)glow(0,0,1.6*Math.sin(f*Math.PI),'#fff5cecc');
    }
    gods.forEach((image,i)=>{
      const enter=ease((t-1.3-i*.13)*2.1);
      const offset=ids.length===2?(i?-36:31):[0,-61,61][i];
      image.style.opacity=enter*(1-clamp((dt+.09)*6))*(i?.84:1);
      image.style.transform='translateX('+(offset*enter)+'%) scale('+(enter*(i?.78:1)+.09*opening)+')';
    });
    prize.style.opacity=clamp(dt*5);
    prize.style.transform='perspective(900px) rotateY('+(1-ease(dt*2.5))*82+'deg) scale('+(.56+.44*ease(dt*2.5)+.035*impact)+')';
    frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
}
