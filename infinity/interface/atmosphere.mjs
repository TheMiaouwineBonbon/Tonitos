import {classifyCardRarity} from '../engine/summoning.mjs';
import {combatSpeed} from './tempo.mjs';
const effects={
 aldia:['#ffda82','✦','Que le jour se lève.'],
 umi:['#64ddff','≋','La mer reprend ses droits.'],
 rena:['#8de6a4','❧','Les racines se souviennent.'],
 nilith:['#d49bff','✧','Écoute vibrer ma toile.'],
 bhaal:['#ff5577','☾','Vos mondes sont à moi.'],
 ulgod:['#ff923f','♨','Que la montagne s’éveille.']
};
const lines={'roi-sorcier-connor':'Mon royaume ne tombera pas.',noxis:'Même les dieux ont peur du noir.','mage-supreme-claudia':'Un sort en cache un autre.','aventurier-mythique-daemon':'La mort devra patienter.'};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function decorate(el,x,app=window.__SPELLAHO_INFINITY__){
 const n=app?.profile.heritage?.cards?.[x.id]||0;
 const tier=classifyCardRarity(app?.catalog?.get(x.id)||x);
 if(n>=5)el.dataset.trim=n>=10?'gold':'silver';
 if((n>=30||tier==='mythique'||tier==='divine')&&!app?.profile.settings.reducedMotion)el.classList.add('living3');
 if(effects[x.id])el.style.setProperty('--aura3',effects[x.id][0]);
 return n;
}
export function ambience(b,me){
 const s=b.app.profile.settings,root=document.body;
 const [color,glyph]=effects[me.deity?.id]||effects.aldia;
 root.style.setProperty('--sky3',color);
 root.style.setProperty('--stage3',Math.min(0.6,.12*(me.deity?.stage||1)));
 if(b.skySession===b.session)return;
 b.skySession=b.session;
 const auto=!s.graphicsQuality||s.graphicsQuality==='auto'
 const levels=['eco','standard','high']
 let level=auto?(navigator.deviceMemory<=2||navigator.hardwareConcurrency<=4?0:matchMedia('(pointer:coarse)').matches?1:2):levels.indexOf(s.graphicsQuality)
 const apply=()=>{root.dataset.quality=levels[level]||'high';root.classList.toggle('eco3',level===0)}
 apply()
 if(s.reducedMotion||reduced())return;
 const sky=document.createElement('div');sky.id='sky3';root.append(sky);
 if(s.weather!==false)for(let i=0;i<18;i++){
  const mote=document.createElement('i');mote.textContent=glyph;
  mote.style.cssText='left:'+((i*37)%100)+'%;animation-delay:-'+i*1.7+'s;animation-duration:'+(7+i%6)+'s;font-size:'+(10+i%4*3)+'px';
  sky.append(mote);
 }
 if(!auto)return;
 let stable=0;const session=b.session;
 let frames=0,last=performance.now();
 function measure(now){
   if(b.session!==session||!sky.isConnected)return;
   if(document.hidden){frames=0;last=now}
   if(now-last>1800){
     const fps=1000*frames/(now-last);
     if(fps<38){level=Math.max(0,level-1);stable=0}
     else if(fps>54&&++stable>=4){level=Math.min(2,level+1);stable=0}
     else if(fps<=54)stable=0
     apply()
     frames=0;last=now;
   }
   frames++;requestAnimationFrame(measure);
 }
 requestAnimationFrame(measure);
}
export function appearance(b,x){
 const s=b.app.profile.settings,divine=effects[x.id],tier=classifyCardRarity(b.app.catalog.get(x.id)||x);
 if(!divine&&!['legendaire','mythique'].includes(tier))return;
 if(s.voices!==false&&!s.muted&&window.speechSynthesis&&!speechSynthesis.speaking){
   const voice=new SpeechSynthesisUtterance(lines[x.id]||divine?.[2]||x.flavor||x.name);
   voice.lang='fr-FR';voice.volume=.6;voice.pitch=divine?.[0]==='#ff5577'?.72:1;speechSynthesis.speak(voice);
 }
 if(!divine||s.reducedMotion||reduced())return;
 const [color,glyph]=divine,el=document.createElement('div');el.className='god3';el.style.color=color;
 el.textContent=glyph+' '+x.name+' '+glyph;document.body.append(el);
 const ms=1300/combatSpeed(s);
 const start={aldia:'translateY(60px)',umi:'translateX(-22vw)',rena:'scaleY(.1)',nilith:'rotate(-9deg)',bhaal:'scale(2)',ulgod:'translateY(-28vh)'};
 const anim=el.animate([{opacity:0,transform:start[x.id]},{opacity:1,transform:'none',offset:.35},{opacity:1,offset:.7},{opacity:0,transform:'scale(1.12)'}],{duration:ms});
 anim.onfinish=anim.oncancel=()=>el.remove();
}