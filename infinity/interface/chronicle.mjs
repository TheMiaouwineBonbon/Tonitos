import {miniature} from './mini.mjs';
import {goals,redeem} from "../progression/heritage.mjs";
import {escapeHtml} from "./card-view.mjs";
import {recordResourceChange,RARITY_BY_ID} from "../engine/summoning.mjs";
import {ritual} from "./omens.mjs";

export function chronicle(view,body){
  const app=view.app,p=app.profile,h=p.heritage||{};
  const summons=Object.values(p.summonState.processedClaims||{}).reverse().filter(Array.isArray);
  const mastered=app.catalog.all.filter(c=>h.cards?.[c.id]).sort((a,b)=>h.cards[b.id]-h.cards[a.id]).slice(0,8);
  const pool=app.catalog.all.filter(c=>!c.isSpecialSummon&&c.kind!=="token");
  const owned=pool.filter(c=>p.ownedCards[c.id]>0).length;
  body.innerHTML=`<section class="legacy"><div class="legacy-head"><h2>Héritage</h2>Collection · ${owned} / ${pool.length} cartes hors jetons et invocations spéciales</div>
  <h3>Quêtes et constellations</h3>
  <div class="quests">${goals(p).map(g=>`<article><strong>${g.title}</strong><progress value="${g.value}" max="${g.cap}"></progress><div>${Math.min(g.value,g.cap)} / ${g.cap} <button class="btn btn-sm" data-claim="${g.id}" ${g.value<g.cap||h.claimed?.[g.id]?'disabled':''}>${h.claimed?.[g.id]?'Obtenu':'+'+g.seals+(g.seals>1?' cristaux':' cristal')}</button></div></article>`).join("")}</div>
  <h3>Maîtrise des cartes</h3>
  <p>Un point par utilisation en duel terminé depuis cette mise à jour. Cadre doré dès cinq utilisations.</p>
  <div class="deck-strip" id="masters"></div>
  <h3>Galerie des miracles</h3><p>Meilleure carte de chaque tirage conservé, du plus récent au plus ancien. Revoir une scène ne dépense aucune ressource.</p>
  <div class="deck-strip" id="miracles"></div></section>`;
  for(const btn of body.querySelectorAll('[data-claim]'))btn.onclick=()=>{
    const candidate=structuredClone(p);const n=redeem(candidate,btn.dataset.claim);
    if(n){recordResourceChange(candidate,'cristaux',n,'Héritage');if(!app.commitRewards(candidate))return;view.render();app.toast('Récompense reçue · +'+n)}
  };
  function tile(id,c,label,fn){
    const button=document.createElement('button');
    button.innerHTML='<img alt="" loading="lazy" src="'+escapeHtml(miniature(c))+'"><small>'+escapeHtml(label)+'</small><strong>'+escapeHtml(c.name)+'</strong>';
    button.onclick=fn;body.querySelector(id).append(button);
  }
  for(const c of mastered)tile('#masters',c,h.cards[c.id]+' utilisations',()=>view.openFullscreenCard(c));
  for(const results of summons){
    const valid=results.filter(item=>item&&app.catalog.get(item.cardId)&&Object.hasOwn(RARITY_BY_ID,item.rarityId));
    if(!valid.length)continue;
    const top=valid.reduce((a,b)=>RARITY_BY_ID[b.rarityId].rank>RARITY_BY_ID[a.rarityId].rank?b:a);
    const c=app.catalog.get(top.cardId),rarity=RARITY_BY_ID[top.rarityId];
    tile('#miracles',c,'▶ '+rarity.label+' · ×'+valid.length,()=>{
      if(app.profile.settings.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)return view.openFullscreenCard(c);
      const host=document.createElement('div');body.append(host);
      ritual({app,animatingPhase:'activating',lastReveal:{topCardId:c.id,results:valid,hasInfinity:valid.some(i=>i.finish==='infinity')},onReplayEnd:()=>host.remove()},host,rarity);
    });
  }
  for(const div of body.querySelectorAll('.deck-strip'))if(!div.children.length)div.textContent='Aucune découverte pour le moment.';
}
