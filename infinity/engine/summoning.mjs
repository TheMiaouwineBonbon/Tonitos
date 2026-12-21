import {createRng} from './random.mjs';
export const RARITIES = Object.freeze([
  { id: "commune",     rank: 0, label: "Commune",     color: "#bfc7d4", prob: 0.45,  anim: "Apparition simple" },
  { id: "peu-commune", rank: 1, label: "Peu commune", color: "#5cd685", prob: 0.28,  anim: "Particules légères" },
  { id: "rare",        rank: 2, label: "Rare",        color: "#52b6ff", prob: 0.16,  anim: "Onde magique" },
  { id: "epique",      rank: 3, label: "Épique",      color: "#b47aff", prob: 0.07,  anim: "Éclairs arcaniques" },
  { id: "legendaire",  rank: 4, label: "Légendaire",  color: "#ffd059", prob: 0.03,  anim: "Explosion lumineuse" },
  { id: "mythique",    rank: 5, label: "Mythique",    color: "#ff5768", prob: 0.008, anim: "Fracture dimensionnelle" },
  { id: "divine",      rank: 6, label: "Divine",      color: "#fff5d1", prob: 0.002, anim: "Descente céleste" }
]);

export const RARITY_BY_ID = Object.freeze(Object.fromEntries(RARITIES.map((r) => [r.id, r])));

export const FINISHES = Object.freeze({
  classique:    { id: "classique",    label: "Classique",    color: "#d9c6a3" },
  brillante:    { id: "brillante",    label: "Brillante",    color: "#8ce0ff" },
  holographique:{ id: "holographique",label: "Holographique",color: "#cfa0ff" },
  doree:        { id: "doree",        label: "Dorée",        color: "#ffd47a" },
  infinity:     { id: "infinity",     label: "INFINITY",     color: "#ff9ef5" }
});

export function classifyCardRarity(card) {
  if (!card) return "commune";
  if (["aldia", "bhaal", "ulgod", "umi", "rena", "nilith"].includes(card.id)) return "divine";
  if (
    ["noxis", "aventurier-mythique-daemon", "robot-antique-creation-divine", "terreur-rena",
      "kraken", "reine-parasite", "parasite", "desolation", "reincarnation-divine"].includes(card.id)
  ) return "mythique";
  if (card.isLegendary || /légendaire/i.test(String(card.type || ""))) return "legendaire";
  if (card.kind === "spell" && (card.cost >= 4 || /artefact/i.test(String(card.type || "")))) return "epique";
  if (card.kind === "creature" && card.cost >= 5) return "epique";
  if (card.kind === "land") {
    if ((card.production?.colors?.length || 0) >= 3) return "legendaire";
    if ((card.production?.colors?.length || 0) === 2 || (card.production?.amount || 1) >= 2) return "rare";
    return "commune";
  }
  if (card.cost >= 4) return "rare";
  if (card.cost === 3) return "peu-commune";
  return "commune";
}

const medium={commune:35,"peu-commune":25,rare:20,epique:12,legendaire:5,mythique:2,divine:1};
function portal(id,name,cover,resource,weights,filter){
 return {id,name,cover,resource,weights,filter,costSingle:resource==='cristaux'?5:null,costMulti:resource==='or'?1000:50};
}
export const PORTALS=[
 portal('richesses','Richesses d’Aetheria','aldia','or',medium,()=>true),
 portal('dieux','Dieux','bhaal','cristaux',{legendaire:85,divine:15},c=>c.id.endsWith('-terrestre')||classifyCardRarity(c)==='divine'),
 portal('champions','Champions','roi-sorcier-connor','cristaux',{legendaire:75,mythique:25},c=>c.kind==='creature'&&['legendaire','mythique'].includes(classifyCardRarity(c))),
 portal('creatures','Créatures','rena','cristaux',{rare:40,epique:27,legendaire:23,mythique:10},c=>c.kind==='creature'&&['rare','epique','legendaire','mythique'].includes(classifyCardRarity(c))),
 portal('compagnons','Voie des compagnons','trios-heros','fragments',medium,()=>true)
];
export const getPortal=id=>PORTALS.find(p=>p.id===id);
export const keepLimit=()=>1;
export const createDefaultPityState=()=>({});
export function getEligiblePool(catalog,portal){
 return catalog.all.filter(c=>c.kind!=='token'&&!c.isSpecialSummon&&portal.filter(c));
}
export function nextPullRates(catalog,portal){
 const pool=getEligiblePool(catalog,portal),counts={};
 for(const c of pool){const id=classifyCardRarity(c);counts[id]=(counts[id]||0)+1}
 const tiers=Object.fromEntries(RARITIES.map(r=>[r.id,(portal.weights[r.id]||0)/100]));
 return {tiers,entries:pool.map(card=>{const id=classifyCardRarity(card);return {card,probability:tiers[id]/counts[id]}})};
}
export const wishCost=c=>c&&!c.isSpecialSummon&&c.kind!=='token'?({legendaire:10,mythique:15}[classifyCardRarity(c)]||0):0;
export function redeem(p,catalog,id){
 const cost=wishCost(catalog.get(id));
 if(!cost||p.ownedCards[id]||!(p.summonState.wishes>=cost))return false;
 p.summonState.wishes-=cost;p.ownedCards[id]=1;return true;
}
export function performSummon(p,catalog,{portalId,count,seed=Date.now(),claimId}={}){
 const portal=getPortal(portalId),state=p.summonState;
 if(!portal||![5,20].includes(count))return {ok:false,error:'Tirage invalide'};
 const price=count===5?portal.costSingle:portal.costMulti;
 const claims=state.processedClaims??={};
 if(claimId&&Object.hasOwn(claims,claimId)){
  const cached=claims[claimId];
  const duplicateWishes=cached.reduce((s,x)=>s+(x.wishGain||(x.isNew?0:1)),0);
  return {ok:true,deduplicated:true,results:cached,pullsCount:cached.length,baseWishes:1,duplicateWishes,totalWishGain:1+duplicateWishes};
 }
 if(!price||!(p.resources[portal.resource]>=price))return {ok:false,error:'Tirage indisponible ou solde insuffisant.'};
 const rng=createRng(seed),{entries}=nextPullRates(catalog,portal);
 if(Math.abs(entries.reduce((n,x)=>n+x.probability,0)-1)>1e-8)throw Error('Portail incomplet');
 const results=[];
 let duplicateWishes=0;
 for(let i=0;i<count;i++){
  let n=rng.next();
  const card=(entries.find(e=>(n-=e.probability)<0)||entries.at(-1)).card;
  const isNew=!p.ownedCards[card.id];
  p.ownedCards[card.id]=1;
  const wishGain=isNew?0:1;
  if(wishGain)duplicateWishes+=wishGain;
  results.push({cardId:card.id,isNew,rarityId:classifyCardRarity(card),wishGain});
 }
 p.resources[portal.resource]-=price;
 recordResourceChange(p,portal.resource,-price,portal.name);
 const baseWishes=1;
 const totalWishGain=baseWishes+duplicateWishes;
 state.wishes=(state.wishes||0)+totalWishGain;
 if(duplicateWishes>0){
  recordResourceChange(p,'voeux',duplicateWishes,`Doublons convertis · ${portal.name}`);
 }
 p.stats.summonsTotal=(p.stats.summonsTotal||0)+count;
 if(claimId){claims[claimId]=results;if(Object.keys(claims).length>40)delete claims[Object.keys(claims)[0]]}
 return {ok:true,results,pullsCount:count,baseWishes,duplicateWishes,totalWishGain};
}
export function recordResourceChange(profile, resourceId, delta, reason) {
  profile.resourceHistory = profile.resourceHistory || [];
  profile.resourceHistory.unshift({
    date: new Date().toISOString(),
    resourceId,
    delta,
    reason
  });
  if (profile.resourceHistory.length > 60) profile.resourceHistory.pop();
}

