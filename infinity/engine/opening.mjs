import {manaRequirements,planPayment} from './mana.mjs';
import {createRng} from './random.mjs';

// Le dernier mélange est toujours conservé, même si sa main est atypique.
export function drawInitialHandSmart(side,count,rng){
  for(let attempt=0;attempt<3;attempt++){
    const n=side.deck.slice(0,count).filter(c=>c.kind==="land").length;
    if(n>=2&&n<=5)break;
    side.deck=rng.shuffle(side.deck);
  }
  side.hand.push(...side.deck.splice(0,count));
}

export function opening(flat,rng){
  const side={deck:rng.shuffle(flat),hand:[]};
  drawInitialHandSmart(side,7,rng);
  const lands=side.hand.filter(c=>c.kind==="land");
  const ready=land=>({...land,tapped:false});
  const first=lands.filter(l=>!l.entersTapped).map(l=>[ready(l)]);
  const second=lands.map(l=>[ready(l)]);
  for(const a of lands.keys())for(const b of lands.keys()){
    if(a!==b&&!lands[b].entersTapped)second.push([ready(lands[a]),ready(lands[b])]);
  }
  function earliest(card){
    if(card.kind==="land")return null;
    const cost=manaRequirements(card);
    if(!cost.total||first.some(xs=>planPayment(xs,cost)))return 1;
    return second.some(xs=>planPayment(xs,cost))?2:null;
  }
  return {hand:side.hand,lands:lands.length,turns:side.hand.map(earliest)};
}

export function sampleOpenings(flat,count=200){
  const rng=createRng(2501);
  let stable=0,t1=0,t2=0;
  for(let i=0;i<count;i++){
    const {lands,turns}=opening(flat,rng);
    if(lands>=2&&lands<=5)stable++;
    if(turns.includes(1))t1++;
    if(turns.some(Boolean))t2++;
  }
  return {stable,t1,t2,count};
}
