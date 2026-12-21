import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {FUSION_RECIPES} from '../engine/evolutions.mjs';
import {composerPanneau} from '../interface/carte-gabarit.mjs';
import {combatSpeed} from '../interface/tempo.mjs';
test('Chaque carte et fusion a une citation lisible',async()=>{
 const catalog=await loadCatalogNode(new URL('../../data',import.meta.url));
 for(const card of [...catalog.all,...FUSION_RECIPES.map(r=>r.customResult).filter(Boolean)]){
   assert.ok(card.flavor?.trim(),card.id);
   const p=composerPanneau(card);
   assert.ok(p.flavorLines.length && !p.tronque,card.id);
 }
});
test('Le combat respecte le réglage de vitesse à 75 %',()=>{
 for(const animSpeed of [.5,.75,1,1.25,1.5,1.75,2])assert.equal(combatSpeed({animSpeed}),animSpeed*.75);
 assert.equal(combatSpeed({}),.75);
});