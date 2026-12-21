// ============================================================================
// Campagne C — Simulation de 100 000 Invocations, Garanties, Doublons & Forge
// ============================================================================

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";

import {PORTALS,performSummon,redeem,wishCost} from '../engine/summoning.mjs';
import {createDefaultProfile} from '../progression/profile.mjs';
const c=await loadCatalogNode(fileURLToPath(new URL('../../data',import.meta.url)));
test('Portails, prix, doublons et déduplication',()=>{
 assert.equal(PORTALS.length,5);
 for(const portal of PORTALS){
 const p=createDefaultProfile(),r=portal.resource;
 p.resources[r]=10000;
 for(const count of [1,5,10,20]){
 const before=p.resources[r],w=p.summonState.wishes||0;
 const options={portalId:portal.id,count,claimId:String(count),seed:42};
 const result=performSummon(p,c,options);
 const cost=count===20?{or:1000,fragments:50,cristaux:50}[r]:count===5&&r==='cristaux'?5:0;
 assert.equal(result.ok,!!cost);
 if(cost){
 assert.equal(result.results.length,count);
 assert.ok(performSummon(p,c,options).deduplicated);
 const duplicates=result.results.filter(x=>!x.isNew).length;
 assert.equal(result.duplicateWishes,duplicates);
 assert.equal(result.totalWishGain,1+duplicates);
 assert.equal(p.summonState.wishes,w+1+duplicates);
 assert.ok(Object.values(p.ownedCards).every(n=>n===1));
 }
 assert.equal(p.resources[r],before-cost);
 }
 }
});
 test('Vœux et carte unique',()=>{
 for(const n of [10,15]){
 const p=createDefaultProfile(),card=c.all.find(x=>wishCost(x)===n);
 p.summonState.wishes=n-1;
 assert.ok(!redeem(p,c,card.id));
 p.summonState.wishes=2*n;
 assert.ok(redeem(p,c,card.id));
 assert.ok(!redeem(p,c,card.id));
 assert.equal(p.summonState.wishes,n);
 }
});
test('Conversion automatique des doublons en vœux Pity',()=>{
 const p=createDefaultProfile();
 p.resources.cristaux=50;
 for(const card of c.all)p.ownedCards[card.id]=1;
 const beforeWishes=p.summonState.wishes||0;
 const res=performSummon(p,c,{portalId:'dieux',count:5,seed:123,claimId:'dup-test-1'});
 assert.equal(res.ok,true);
 assert.equal(res.results.every(r=>!r.isNew&&r.wishGain===1),true);
 assert.equal(res.duplicateWishes,5);
 assert.equal(res.totalWishGain,6);
 assert.equal(p.summonState.wishes,beforeWishes+6);
 // La déduplication ne re-crédite pas les vœux une seconde fois
 const replay=performSummon(p,c,{portalId:'dieux',count:5,seed:123,claimId:'dup-test-1'});
 assert.equal(replay.deduplicated,true);
 assert.equal(p.summonState.wishes,beforeWishes+6);
});
