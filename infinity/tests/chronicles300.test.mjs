import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {FUSION_RECIPES} from '../engine/evolutions.mjs';
import {weekly,weeklyProgress} from '../progression/weekly.mjs';
import {createDefaultProfile} from '../progression/profile.mjs';
import {createMatch,dispatchAction} from '../engine/match.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const INFINITY_DIR=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const c=await loadCatalogNode(new URL('../../data',import.meta.url));
test('253 illustrations distinctes',async()=>{
 const cards=c.all.concat(FUSION_RECIPES.map(x=>x.customResult).filter(Boolean));
 const images=new Set();
 for(const x of cards)images.add(createHash('sha256').update(await readFile(path.resolve(INFINITY_DIR,x.imageResolved||x.image))).digest('hex'));
 assert.equal(images.size,253);
});
test('Les six défis et le renouvellement',()=>{
 const p=createDefaultProfile();p.heritage={cards:{}};
 const w=weekly(p);
 for(const id of ['nilith','umi','rena','bhaal','aldia','ulgod'])weeklyProgress(p,{mode:'weekly',week:w.week,raidBoss:{}},{deity:{id},life:4,stats:{creaturesPlayed:1,fusions:1}},true);
 assert.deepEqual(w.progress,[1,6,1,1,6,1]);w.week='2020-01-01';assert.equal(weekly(p).progress.reduce((a,b)=>a+b),0);
});
test('Les cinq avatars entrent en phase deux après restauration',()=>{
 for(const avatarId of ['nilith','apocalypse-umi','bhaal','noxis-bhaal-fusion','roi-sorcier-connor']){
 const s=JSON.parse(JSON.stringify(createMatch({raidBoss:{currentPhase:1,name:avatarId,avatarId}},c)));
 s.sides.opponent.life=9;
 const r=dispatchAction(s,'player',{type:'END_TURN'},c);
 assert.ok(r.ok);assert.ok(r.state.sides.opponent.board.some(x=>x.id===avatarId),avatarId);
 }
});