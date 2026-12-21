import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {fileURLToPath} from 'node:url';
import {goals,recordHeritage,redeem} from '../progression/heritage.mjs';
import {recordMatchOutcome,createDefaultProfile,saveProfile,loadProfile} from '../progression/profile.mjs';
import {nextPullRates,PORTALS,performSummon,classifyCardRarity} from '../engine/summoning.mjs';
import {preview} from '../interface/battlecraft.mjs';

test('Quêtes UTC, cumul des cartes, unicité des gains',()=>{
 const p=createDefaultProfile(),date=new Date('2026-12-20T23:59:00Z');
 recordHeritage(p,{deckId:'x',stats:{playedIds:['a','a','b']}},true,date);
 assert.equal(p.heritage.cards.a,2);
 const g=goals(p,date)[0];
 assert.equal(redeem(p,g.id,date),1);assert.equal(redeem(p,g.id,date),0);
 assert.equal(goals(p,new Date('2026-12-21T00:01:00Z'))[1].value,0);
});
test('Impact simulé sans mutation des unités',()=>{
 const a={uid:'a',life:3,attack:4,keywords:[]},b={uid:'b',life:2,attack:2,keywords:[]};
 const out=preview(a,b,{board:[a],life:20},{board:[b],life:20});
 assert.equal(out.target,0);assert.equal(out.self,1);assert.equal(b.life,2);assert.equal(a.life,3);
});
test('Récupération du profil précédent après JSON invalide',()=>{
 const storage=new Map();
 globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 try{
 const p=createDefaultProfile('local','Test');saveProfile(p);p.name='Second';saveProfile(p);
 storage.set('spellaho_infinity_profile_v2','{');
 assert.equal(loadProfile().name,'Test');
 }finally{delete globalThis.localStorage}
});

test('Probabilités individuelles des cinq portails',async()=>{
 const p=createDefaultProfile(),c=await loadCatalogNode(fileURLToPath(new URL('../../data',import.meta.url)));
 for(const portal of PORTALS){
  const {entries}=nextPullRates(c,portal,p.summonState.pity);
  assert.ok(Math.abs(entries.reduce((n,x)=>n+x.probability,0)-1)<1e-8);
  assert.ok(entries.every(e=>e.probability>0));
 }
});

test('Un résultat déjà enregistré ne verse pas deux fois les gains',()=>{
 const p=createDefaultProfile(),state={matchId:"fixture-25",winner:"player",mode:"ai",turn:4,
 sides:{player:{life:10,colors:[],deckId:"x",stats:{playedIds:["a"]}},opponent:{name:"IA"}}};
 recordMatchOutcome(p,state);
 const before=JSON.stringify(p);
 assert.equal(recordMatchOutcome(p,state).duplicate,true);
 assert.equal(JSON.stringify(p),before);
});
