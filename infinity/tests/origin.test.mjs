import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
import {createDefaultProfile} from '../progression/profile.mjs';
import {chooseStarter,available,missing,playable} from '../progression/origin.mjs';
import {getEligiblePool,PORTALS,keepLimit,performSummon} from '../engine/summoning.mjs';
import {signatures} from '../interface/signatures.mjs';
const catalog=await loadCatalogNode(fileURLToPath(new URL('../../data/',import.meta.url)));
test('Vingt départs possibles, deck de 60 et choix unique',()=>{
 for(const deck of OFFICIAL_DECKS){
   const profile=createDefaultProfile();
   assert.ok(chooseStarter(profile,deck.id));
   assert.ok(Object.values(profile.ownedCards).every(n=>n===1));
   assert.ok(available({profile,catalog}).includes(deck));
   assert.equal(chooseStarter(profile,OFFICIAL_DECKS[1].id),false);
   const id=deck.list.lands[0].id;
   const entries=Object.values(deck.list).flat();
   assert.ok(playable({profile,catalog},{entries}));
   assert.equal(missing(profile,{entries:[...entries,{id,copies:1}]}),0);
 }
});
test('Toutes les listes sont accessibles par invocation avec les bonnes limites',()=>{
 const pool=getEligiblePool(catalog,PORTALS[0]);
 for(const deck of OFFICIAL_DECKS)for(const {id,copies} of Object.values(deck.list).flat()){
   const c=catalog.get(id);
   assert.ok(pool.includes(c),id);
   assert.ok(keepLimit(c)===1,id);
 }
});
test('Migration, première invocation et déduplication',()=>{
 const p=createDefaultProfile();
 p.ownedCards.aldia=1;
 assert.ok(chooseStarter(p,'rouge-bleu'));
 assert.equal(p.ownedCards.aldia,1);
 const options={portalId:'dieux',count:5,seed:42,claimId:'first'};
 assert.ok(performSummon(p,catalog,options).ok);
 const owned=structuredClone(p.ownedCards);
 assert.ok(performSummon(p,catalog,options).deduplicated);
 assert.deepEqual(p.ownedCards,owned);
});
test('Les légendaires ont toutes un nom de technique distinct',()=>{
 const names=catalog.creatures.filter(c=>c.isLegendary).map(c=>signatures[c.id][0]);
 assert.equal(new Set(names).size,names.length);
});
