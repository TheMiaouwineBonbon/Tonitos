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
