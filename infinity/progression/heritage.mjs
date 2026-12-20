export function period(now=new Date()){
  const day=now.toISOString().slice(0,10);
  const monday=new Date(day);
  monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
  return {day,week:monday.toISOString().slice(0,10)};
}
export function goals(p,now){
  const {day,week}=period(now);
  const state=p.heritage||{};
  return [
    {id:day,title:"Jouer trois cartes hors terrains",value:state.day===day?state.plays:0,cap:3,seals:1},
    {id:week+"-wins",title:"Gagner cinq duels cette semaine",value:state.week===week?state.wins:0,cap:5,seals:3},
    {id:"pantheon",title:"Réunir les six divinités",value:["umi","aldia","bhaal","ulgod","rena","nilith"].filter(id=>p.ownedCards[id]>0).length,cap:6,seals:10},
    {id:"seven",title:"Découvrir les sept fusions",value:new Set(p.discoveredFusions).size,cap:7,seals:7},
    {id:"master",title:"Jouer dix cartes différentes cinq fois chacune",value:Object.values(state.cards||{}).filter(n=>n>=5).length,cap:10,seals:5}
  ];
}
export function recordHeritage(profile,side,won,now){
  const h=profile.heritage??={};
  const {day,week}=period(now);
  if(day!==h.day){h.day=day;h.plays=0}
  if(week!==h.week){h.week=week;h.wins=0}
  if(won)h.wins++;
  h.cards??={};
  for(const id of side.stats?.playedIds||[]){
    h.cards[id]=(h.cards[id]||0)+1;
    h.plays++;
  }
  h.decks??={};
  if(side.deckId && !Object.hasOwn(Object.prototype,side.deckId)){
    const d=h.decks[side.deckId]??={games:0,wins:0};
    d.games++;if(won)d.wins++;
  }
}
export function redeem(p,id,now){
  const g=goals(p,now).find(x=>x.id===id);
  if(!g||g.value<g.cap)return 0;
  const h=p.heritage??={};h.claimed??={};
  if(h.claimed[id])return 0;
  h.claimed[id]=true;
  p.resources.cristaux+=g.seals;
  return g.seals;
}
