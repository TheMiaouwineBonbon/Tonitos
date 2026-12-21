import {emblem} from './signatures.mjs';
// Coordinates are frozen before casualties leave the row. Each strike owns
// only its travel corridor, never a full screen texture.
const tau=Math.PI*2;
export function strike(a,b,family,color,settings,speed,signature){
  if(signature)color=signature[1];
  const eco=settings.graphicsQuality==='eco';
  const compact=eco||innerHeight<540||matchMedia('(pointer:coarse)').matches;
  const r=Math.max(26,Math.min(126,b.height*.76)),pad=r*1.65;
  const x=a.x+a.width/2,y=a.y+a.height/2;
  const dx=b.x+b.width/2-x,dy=b.y+b.height/2-y;
  const len=Math.hypot(dx,dy);
  const el=document.createElement('canvas'),ctx=el.getContext('2d');
  if(!ctx||!len)return;
  const dpr=Math.min(devicePixelRatio,eco?1:1.5);
  el.width=Math.ceil((len+2*pad)*dpr);
  el.height=Math.ceil(2*pad*dpr);
  el.setAttribute('aria-hidden','true');
  Object.assign(el.style,{position:'fixed',left:x-pad+'px',top:y-pad+'px',
    width:el.width/dpr+'px',height:el.height/dpr+'px',zIndex:65,pointerEvents:'none',
    transformOrigin:pad+'px '+pad+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
  document.body.append(el);
  ctx.scale(dpr,dpr);ctx.translate(pad,pad);
  ctx.lineCap='round';
  const glow=ctx.createRadialGradient(0,0,0,0,0,r);
  glow.addColorStop(0,'#fff7dd');glow.addColorStop(.24,color+'ad');glow.addColorStop(1,color+'00');
  const halo=(x,y,k)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.fillStyle=glow;
    ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
  };
  function line(path,w,c){
    ctx.beginPath();path();ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
  }
  const start=performance.now();
  function frame(now){
    const t=(now-start)*speed;
    if(t>=740||!document.body.classList.contains('in-match')||document.hidden){el.remove();return}
    ctx.clearRect(-pad,-pad,len+2*pad,pad*2);
    ctx.save();
    ctx.globalAlpha=settings.softLight ? .58 : .96;
    const u=Math.min(1,t/210),v=Math.max(0,(t-210)/530),h=1-(1-v)**3;
    const head=len*u*u,tail=Math.max(0,head-len*.85*(1-h));
    if(signature){
      ctx.save();
      ctx.translate(head,0);
      ctx.globalAlpha*=Math.min(1,u*5)*(1-v);
      emblem(ctx,signature,r,u,v);
      ctx.restore();
    }
    if(v<.5){
      ctx.save();ctx.globalAlpha*=1-2*v;
      halo(0,0,.58*(1-u));halo(head,0,.56);
      const n=family==='Vert'?3:family==='Rouge'?5:2;
      for(let j=0;j<n;j++){
        const s=(j-(n-1)/2)*r*.21;
        const path=()=>{
          ctx.moveTo(tail,0);
          if(signature){
            const [, ,kind,n,dir]=signature;
            for(let i=1;i<=16;i++){
              const q=i/16,theta=Math.PI*q,phase=q*n+dir*u*6+j*2;
              const y=kind==='spiral'?Math.cos(phase)*.34:kind==='vine'?Math.sin(phase*2)*.21:
                kind==='wing'?Math.sin(theta*2)*(j%2?1:-1)*.52:kind==='blade'?dir*.46:
                kind==='void'?Math.cos(phase)*.48:s/r;
              ctx.lineTo(tail+(head-tail)*q,(r*y+s*.45)*Math.sin(theta));
            }
          }else if(family==='Bleu'){
            for(let i=1;i<12;i++)
              ctx.lineTo(tail+(head-tail)*i/12,s*Math.sin(i*.26)+r*.09*Math.sin(i*31+j+u*12));
            ctx.lineTo(head,0);
          }else if(family==='Noir'){
            ctx.bezierCurveTo(tail,s*6,head,-s*6,head,0);
          }else ctx.quadraticCurveTo((tail+head)/2,s*2,head,0);
        };
        line(path,r*.083,color+'91');line(path,r*.021,'#fffae5');
      }
      ctx.restore();
    }
    if(v>0){
      ctx.translate(len,0);ctx.globalAlpha*=(1-v)**1.45;
      halo(0,0,1.25*(1-h)+.38);
      if(v<.18){
        ctx.save();
        ctx.fillStyle='#ffffff';
        ctx.globalAlpha*=(1-v/.18)*.85;
        ctx.beginPath();ctx.arc(0,0,r*(.42+v*2.2),0,tau);ctx.fill();
        ctx.restore();
      }
      ctx.rotate(v*(family==='Noir'?-1:1));
      const radius=r*(.25+h*1.08);
      line(()=>ctx.arc(0,0,radius,0,tau),r*.04,color);
      line(()=>ctx.arc(0,0,radius*.72,0,tau),r*.018,'#fff7dc');
      const blades=({Vert:3,Blanc:4,Rouge:8,Noir:5,Bleu:6})[family]||4;
      for(let j=0;j<blades;j++){
        ctx.rotate(tau/blades);
        ctx.beginPath();ctx.moveTo(radius*.14,0);
        const bend=family==='Noir'?.72:family==='Vert'?.42:.04;
        ctx.quadraticCurveTo(radius*.7,r*bend,radius*1.16,0);
        ctx.quadraticCurveTo(radius*.63,r*(bend-.23),radius*.14,0);
        ctx.fillStyle=j%2?color:'#fff5da';ctx.fill();
      }
      if(!compact&&v<.55){
        for(let k=0;k<4;k++){
          const ang=k*(tau/4)+v*3;
          const r2=radius*(.9+k*.14);
          line(()=>{
            ctx.moveTo(Math.cos(ang)*radius*.25,Math.sin(ang)*radius*.25);
            const mx=Math.cos(ang+.16)*r2*.62,my=Math.sin(ang+.16)*r2*.62;
            ctx.lineTo(mx,my);
            ctx.lineTo(Math.cos(ang-.08)*r2,Math.sin(ang-.08)*r2);
          },1.8,k%2?'#ffffff':color);
        }
      }
      for(let j=0;j<(compact?14:34);j++){
        ctx.rotate(2.4);
        const z=radius*(.54+(j%7)*.12);
        line(()=>{ctx.moveTo(z,0);ctx.lineTo(z+r*(1-v)*.2,0)},1+j%3,j%2?'#fff':color);
      }
    }
    ctx.restore();requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
