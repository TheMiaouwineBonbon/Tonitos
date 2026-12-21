import {combatSpeed} from './tempo.mjs';
import {signatures} from './signatures.mjs';
import {strike} from './strike.mjs';
import {ritual} from "./mythic.mjs";
import {fx} from "./fx.mjs";
const colors={Blanc:'#ffe9a7',Bleu:'#77deff',Vert:'#62efad',Noir:'#d39afa',Rouge:'#ff7655'};
const fxElement={Blanc:'light',Bleu:'water',Vert:'earth',Noir:'dark',Rouge:'fire'};
export function battleMotion(board,events){
  const settings=document.body.classList.contains('eco3')?{...board.app.profile.settings,graphicsQuality:'eco'}:board.app.profile.settings;
  if(settings.reducedMotion||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const speed=combatSpeed(settings);
  const nodes=()=>new Map([...document.querySelectorAll('.battle-row article')].map(n=>[n.dataset.uid,n]));
  const rect=n=>n?.getBoundingClientRect();
  const old=new Map([...nodes()].map(([id,n])=>[id,{r:rect(n),n,lane:n.closest('.battle-row').id}]));
  const move=(n,frames,ms,delay=0)=>n?.animate(frames,{duration:ms/speed,delay:delay/speed,easing:'cubic-bezier(.22,.74,.27,1)'});
  const effect=(r,cls,frames,ms,text='',delay=0,source=null)=>{
    if(!r?.width)return;
    if(document.getElementsByClassName('spell-motion').length>=48)return;
    const node=source?source.cloneNode(true):document.createElement('div');
    if(!source)node.textContent=text;
    node.className='spell-motion '+cls;
    node.setAttribute('aria-hidden','true');
    Object.assign(node.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'});
    document.body.append(node);
    const animation=move(node,frames,ms,delay);
    animation.onfinish=animation.oncancel=()=>node.remove();
  };
  const arc=(a,b,ms,cls,src,delay=0)=>{
    if(!a||!b)return;
    const x=b.x-a.x+(b.width-a.width)/2,y=b.y-a.y+(b.height-a.height)/2;
    effect(a,cls,[{transform:'scale(1)'},{transform:'translate('+x+'px,'+y+'px) rotate(12deg) scale(.5)',opacity:0}],ms,'',delay,src);
  };
  const number=(r,x,delay=0)=>{if(x)effect(r,x>0?'plus':'minus',[{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'translateY(-10px) scale(1.25)',offset:.25},{opacity:0,transform:'translateY(-64px) scale(.95)'}],920,(x>0?'+':'−')+Math.abs(x),delay)};
  const shakeBoard=(px=4,delay=0)=>{
    if(settings.softLight||settings.graphicsQuality==='eco')return;
    const shell=document.querySelector('.duel-shell');
    if(!shell)return;
    move(shell,[
      {transform:'translate(0,0)'},
      {transform:`translate(${px}px,${-px*.6}px)`},
      {transform:`translate(${-px*.85}px,${px*.5}px)`},
      {transform:`translate(${px*.5}px,${px*.35}px)`},
      {transform:`translate(${-px*.25}px,${-px*.2}px)`},
      {transform:'translate(0,0)'}
    ],240,delay);
  };
  const burstRect=(r,family='Blanc',count=18,delay=0)=>{
    if(!r||settings.graphicsQuality==='eco')return;
    const cx=r.x+r.width/2,cy=r.y+r.height/2,el=fxElement[family]||'light';
    if(delay>0)setTimeout(()=>{if(session===board.session)fx.burstAt(cx,cy,el,count)},delay/speed);
    else fx.burstAt(cx,cy,el,count);
  };
  const session=board.session;
  requestAnimationFrame(()=>{
    if(session!==board.session)return;
    if(!document.body.classList.contains('in-match'))return;
    const live=nodes(), mine=board.getViewState()?.viewerSide==='opponent'?'opponent':'player';
    const side=s=>s===mine?'.south':'.north';
    // Clamp off-screen attackers to their visible lane on narrow boards.
    const pos=id=>{
      const key=String(id),r=old.get(key)?.r||rect(live.get(key));
      if(!r)return;
      const lane=rect(live.get(key)?.closest('.battle-row')||document.getElementById(old.get(key)?.lane));
      if(!lane||r.x>=lane.left&&r.right<=lane.right)return r;
      return {...r.toJSON(),x:Math.min(Math.max(lane.left,r.x),lane.right-r.width)};
    };

    const scatter=(r,family,death=false,delay=0)=>{
      if(!r)return;
      const n=settings.graphicsQuality==='eco'?4:matchMedia('(pointer:coarse)').matches?7:13;
      for(let i=0;i<n;i++){
        const theta=2*Math.PI*i/n;
        const x=Math.cos(theta)*r.width*.62,y=Math.sin(theta)*r.height*.52;
        const dx=family==='Noir'?-x:x,dy=family==='Rouge'?-r.height*.8:family==='Vert'?r.height*.55:y;
        const size=Math.max(4,r.width*.075);
        const point={x:r.x+r.width/2+(death?x*.5:0),y:r.y+r.height/2+(death?y*.5:0),width:size,height:size};
        effect(point,'shard '+family,[{opacity:0,transform:'scale(0)'},{opacity:1,transform:'scale(1.35)',offset:.18},{opacity:0,transform:'translate('+dx+'px,'+dy+'px) rotate('+i*57+'deg) scale(.25)'}],death?640:390,'',delay);
      }
    };
    const hit=events.some(e=>['combat','attack_hero'].includes(e.type));
    if(hit)for(const ev of events){
      if(ev.type!=='death')continue;
      const before=old.get(String(ev.unitUid));
      if(!before||pos(ev.unitUid)?.x!==before.r.x)continue;
      const art=before.n.querySelector('img.card-art');
      if(art)effect(before.r,'last-stand',[
        {opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(.98)',offset:.62},
        {opacity:0,transform:'scale(.74) rotate(5deg)'}],370,'',0,art);
    }
    for(const ev of events){
      const unit=live.get(String(ev.unitUid)),target=rect(unit);
      const hero=s=>document.querySelector('.hero-bar'+side(s)+' .hero-avatar');
      if(['play_creature','summon','resurrect','evolve','deity_ascension'].includes(ev.type)){
        const fam=unit?.dataset.family||'Blanc';
        if(unit)unit.style.setProperty('--aura',colors[fam]||'#ffcb72');
        move(unit,[{transform:'translateY(-24%) scale(.58)',opacity:.1,filter:'brightness(3)'},{transform:'scale(1.13)',offset:.68},{transform:'scale(1)',opacity:1}],540);
        ritual(ev,unit,old,speed);
        effect(target,'ritual',[{transform:'rotate(-95deg) scale(.45)'},{transform:'rotate(60deg) scale(1.72)',opacity:0}],780);
        if(ev.type==='resurrect'){
          const gy=rect(document.querySelector('.zone-pill'+side(ev.side)));
          if(gy&&target)arc({...gy.toJSON(),width:22,height:22},target,520,'resurrect-beam');
          burstRect(target,'Noir',24,140);
        }else{
          const landsRect=rect(document.querySelector('.table-lands'+side(ev.side)));
          const mana=landsRect||rect(document.querySelector('.hero-bar'+side(ev.side)+' .table-stat:nth-child(2)'));
          if(mana&&target)arc({...mana.toJSON(),x:mana.x+mana.width/2-8,y:mana.y+mana.height/2-8,width:16,height:16},target,420,'spark');
          burstRect(target,fam,ev.type==='deity_ascension'?36:18,120);
          if(ev.type==='deity_ascension')shakeBoard(6,100);
        }
      }
      if(ev.type==='play_spell'){
        const tgt=pos(ev.targetUid)||(ev.targetSide?rect(hero(ev.targetSide)):null)||rect(document.querySelector('.altar-midbar'));
        const fam=ev.family||'Bleu';
        const landsRect=rect(document.querySelector('.table-lands'+side(ev.side)));
        if(landsRect&&tgt)arc({...landsRect.toJSON(),x:landsRect.x+landsRect.width/2-8,y:landsRect.y+landsRect.height/2-8,width:16,height:16},tgt,360,'spark');
        if(tgt){
          effect(tgt,'ritual',[{transform:'scale(.3) rotate(-60deg)',opacity:1},{transform:'scale(1.65) rotate(80deg)',opacity:0}],620);
          burstRect(tgt,fam,22,80);
        }
      }
      if(ev.type==='play_land'){
        const pile=document.querySelector('.table-lands'+side(ev.side));
        const chip=pile?.querySelector('.land-chip:last-of-type')||pile?.querySelector('img:last-of-type');
        move(chip,[{opacity:0,transform:'translateY(42%) scale(.55)'},{opacity:1,filter:'brightness(2)',offset:.55},{transform:'none',filter:'none'}],500);
        const pr=rect(pile);
        effect(pr,'pulse-ring',[{transform:'scale(.6)'},{transform:'scale(1.32)',opacity:0}],540);
        if(pr)effect({x:pr.x,y:pr.y-12,width:pr.width,height:24},'mana-gain',[{opacity:0,transform:'translateY(8px) scale(.85)'},{opacity:1,transform:'translateY(-4px) scale(1.08)',offset:.35},{opacity:0,transform:'translateY(-26px)'}],760,'+1 Mana');
        burstRect(pr,ev.family||'Vert',14,60);
      }
      if(ev.type==='draw')arc(rect(document.querySelector('.table-pile'+side(ev.side))),rect(document.querySelector(ev.side===mine?'#my-hand':'.enemy-fan')),460,'drawn');
      if(ev.type==='death')scatter(pos(ev.unitUid),old.get(String(ev.unitUid))?.n.dataset.family,true,hit?245:0);
      if(ev.type==='death')arc(pos(ev.unitUid),rect(document.querySelector('.zone-pill'+side(ev.side))),580,'spirit',old.get(String(ev.unitUid))?.n.querySelector('.card-art'),hit?225:0);
      if(ev.type==='combat'||ev.type==='attack_hero'){
        const a=pos(ev.attackerUid),b=ev.type==='combat'?pos(ev.defenderUid):rect(hero(ev.targetSide));
        if(a&&b){
          const family=old.get(String(ev.attackerUid))?.n.dataset.family;
          const signature=signatures[old.get(String(ev.attackerUid))?.n.dataset.cardId];
          if(signature){
            const w=Math.min(innerWidth*.52,315);
            effect({x:Math.min(innerWidth-w,Math.max(0,a.x+a.width/2-w/2)),y:Math.max(4,a.y-32),width:w,height:29},
              'skill-name',[{opacity:0,transform:'translateY(7px)'},{opacity:1,offset:.12},{opacity:1,offset:.69},{opacity:0,transform:'translateY(-5px)'}],890,signature[0]);
          }
          strike(a,b,family,colors[family]||'#ffcb72',settings,speed,signature);
          const attacker=live.get(String(ev.attackerUid));
          const defender=ev.type==='combat'?live.get(String(ev.defenderUid)):hero(ev.targetSide);
          const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2;
          const shift=k=>'translate('+dx*k+'px,'+dy*k+'px)';
          const art=old.get(String(ev.attackerUid))?.n.querySelector('.card-art');
          if(art) effect(a,'charge-echo',[
            {opacity:0,transform:'scale(.86)'},{opacity:.93,transform:shift(.08)+' scale(1.06)',offset:.24},
            {opacity:.85,transform:shift(.83)+' scale(.76)',offset:.62},{opacity:0,transform:shift(.94)+' scale(.44)'}
          ],350,'',0,art);
          effect(b,'pulse-ring',[{transform:'scale(.24)',opacity:1},{transform:'scale(1.65)',opacity:0}],360,'',205);
          effect(b,'impact-flash',[{transform:'scale(.35)',opacity:.95},{transform:'scale(1.35)',opacity:0}],220,'',195);
          const dmg=Math.max(Number(ev.damageToDefender??ev.damage??0),Number(ev.damageToAttacker??0));
          burstRect(b,family||'Rouge',dmg>=5?28:18,205);
          shakeBoard(ev.type==='attack_hero'||dmg>=5?7:dmg>=3?4:2.5,205);
          move(attacker,[{transform:'none'},{transform:shift(-.025)+' scale(.91)',offset:.25},
            {transform:shift(.05)+' scale(1.06)',offset:.49},{transform:'none'}],430);
          move(defender,[{transform:'none'},{transform:shift(.028)+' scale(.91)',offset:.22},
            {transform:'scale(1.04)'},{transform:'none'}],320,210);
          number(b,-(ev.damageToDefender??ev.damage),220);number(a,-ev.damageToAttacker,210);
        }
      }
      if(ev.type==='damage_unit'||ev.type==='recoil'){
        const r=pos(ev.targetUid);
        number(r,-ev.amount);
        burstRect(r,'Rouge',12,40);
      }
      if(['heal','damage_hero'].includes(ev.type)){
        const hr=rect(hero(ev.side));
        number(hr,ev.type==='heal'?ev.amount:-ev.amount);
        burstRect(hr,ev.type==='heal'?'Vert':'Rouge',ev.amount>=4?24:14,40);
        if(ev.type==='damage_hero'&&ev.amount>=3)shakeBoard(5,20);
        if(!settings.softLight)move(hero(ev.side),[{filter:'brightness(2.2)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],350);
      }
    }
  });
}
export function victorySeal(side){
  const node=document.createElement('div');
  node.className='victory-seal';
  node.style.setProperty('--aura',colors[side.colors?.[0]]||'#ffe49b');
  node.style.setProperty('--second',colors[side.colors?.[1]]||'#d7984f');
  node.textContent=({Blanc:'☀',Bleu:'☽',Vert:'❧',Rouge:'✹',Noir:'☠'})[side.colors?.[0]]||'✦';
  document.querySelector('#modal-box')?.prepend(node);
}
