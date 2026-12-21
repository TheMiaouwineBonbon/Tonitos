import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
import {createDefaultProfile} from '../progression/profile.mjs';
import {chooseStarter} from '../progression/origin.mjs';
import {book,encounter,complete,collect,balance,tasks} from '../progression/conquest.mjs';
import {chooseAiAction} from '../ai/evaluator.mjs';
import {dispatchAction} from '../engine/match.mjs';
const c=await loadCatalogNode(fileURLToPath(new URL('../../data/',import.meta.url)));
function fresh(d=OFFICIAL_DECKS[0]){
 const p=createDefaultProfile();chooseStarter(p,d.id);return p;
}
test('60 rencontres jouables du premier tour au dénouement',()=>{
 let index=0;
 for(const d of OFFICIAL_DECKS){
  const p=fresh(d);
  for(let i=0;i<3;i++){
   book(p).wins[d.id]=i;
   let m=encounter(p,c,d.id,i,d.deityId,27000+index++);
   assert.equal(!!m.raidBoss,i===2);
   for(let j=0;j<600&&m.phase!=='over';j++){
    const side=m.currentTurn;
    const res=dispatchAction(m,side,chooseAiAction(m,side,c,{difficultyId:'aventurier'}),c);
    assert.ok(res.ok);m=res.state;
   }
   assert.equal(m.phase,'over');
  }
 }
 assert.equal(index,60);
});
test('Les actes se déverrouillent dans l’ordre et la première victoire ne se paie qu’une fois',()=>{
 for(const god of Object.keys(tasks)){
  const p=fresh();
  assert.equal(encounter(p,c,p.starterId,1,god),null);
  for(let i=0;i<3;i++){
   const m=encounter(p,c,p.starterId,i,god);
   assert.equal(complete(p,m),null);
   Object.assign(m,{phase:'over',winner:'opponent'});
   assert.equal(complete(p,m),null);
   m.winner='player';
   Object.assign(m.sides.player,{board:[{},{}],lands:[{},{},{},{}],graveyard:[{kind:'creature'},{},{}]});
   assert.ok(complete(p,m).first);
   assert.equal(book(p).wins[p.starterId],i+1);
   const before=JSON.stringify(p);
   assert.equal(complete(p,m).keys,0);assert.equal(JSON.stringify(p),before);
  }
  assert.ok(p.conquest.missions[god]);
 }
});
test('Objectifs et invocations sans débit indu',()=>{
 const p=fresh();book(p).wins[p.starterId]=3;
 assert.ok(collect(p,c,p.starterId));assert.ok(!collect(p,c,p.starterId));
 assert.equal(balance(p),503);
});
