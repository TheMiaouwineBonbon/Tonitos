import {keepLimit,classifyCardRarity,RARITY_BY_ID} from "./summoning.mjs";

export function path(profile){
  const total=profile.stats.summonsTotal||0;
  const spent=profile.summonState.wishesSpent||0;
  return {progress:total%10,available:Math.floor(total/10)-spent,
    rank:(spent+1)%3===0?4:3};
}

export function eligible(profile,card){
  if(!card || card.isSpecialSummon || card.kind==="token") return false;
  const rarity=RARITY_BY_ID[classifyCardRarity(card)];
  return rarity.rank<=path(profile).rank && (profile.ownedCards[card.id]||0)<keepLimit(card);
}

export function wish(profile,catalog,id){
  const card=catalog.get(id);
  if(path(profile).available<1 || !eligible(profile,card)) return false;
  profile.ownedCards[id]=(profile.ownedCards[id]||0)+1;
  profile.summonState.wishesSpent=(profile.summonState.wishesSpent||0)+1;
  return true;
}

export function pactReward(profile,side,day=new Date().toISOString().slice(0,10)){
  if(profile.summonState.pactDate===day)return null;
  let best=null;
  for(const card of [...(side.board||[]),...(side.graveyard||[])]){
    if(card.kind!=="creature" || card.isToken)continue;
    const copies=Math.min(4,profile.ownedCards[card.id]||0);
    if(copies>0 && (!best || copies>best.copies))best={name:card.name,copies,xp:25*copies};
  }
  if(best)profile.summonState.pactDate=day;
  return best;
}
