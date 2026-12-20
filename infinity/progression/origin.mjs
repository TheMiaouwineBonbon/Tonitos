import {OFFICIAL_DECKS,analyzeDeck} from '../engine/decks.mjs';
function counts(deck){
 const result=new Map();
 for(const {id,copies} of deck.entries??Object.values(deck.list).flat())
   result.set(id,(result.get(id)||0)+Number(copies));
 return result;
}
export function starterFloor(profile,id){
 const deck=OFFICIAL_DECKS.find(d=>d.id===profile.starterId);
 return deck?counts(deck).get(id)||0:0;
}
export function refreshStarter(profile){
 const deck=OFFICIAL_DECKS.find(d=>d.id===profile.starterId);
 if(deck)for(const [id,n] of counts(deck))profile.ownedCards[id]=Math.max(n,profile.ownedCards[id]||0);
}
export function chooseStarter(profile,id){
 const deck=OFFICIAL_DECKS.find(d=>d.id===id);
 if(!deck||profile.starterId)return false;
 const owned={...profile.ownedCards};
 for(const [card,n] of counts(deck))owned[card]=Math.max(owned[card]||0,n);
 profile.ownedCards=owned;
 profile.starterId=id;
 return true;
}
export function missing(p,d){
 let n=0;
 for(const [id,count] of counts(d))n+=Math.max(0,count-(p.ownedCards[id]||0));
 return n;
}
export function playable(app,d){
 return !!d&&!missing(app.profile,d)&&(!d.entries||analyzeDeck(d.entries,app.catalog).valid);
}
export function available(app){
 return [...OFFICIAL_DECKS,...app.profile.customDecks].filter(d=>playable(app,d));
}
