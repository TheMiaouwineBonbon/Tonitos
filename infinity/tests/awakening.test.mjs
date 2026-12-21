import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {fileURLToPath} from 'node:url';
import {createMatch,instantiateCard,dispatchAction} from '../engine/match.mjs';
import {sampleOpenings,opening} from '../engine/opening.mjs';
import {createRng} from '../engine/random.mjs';
const catalog=await loadCatalogNode(fileURLToPath(new URL('../../data',import.meta.url)));
function play(god,version,ids){
 let s=createMatch({playerDeityId:god,seed:231,skipInitialDraw:true,awakeningVersion:version},catalog);
 const side=s.sides.player;
 for(let i=0;i<10;i++)side.lands.push({...instantiateCard(s,catalog.get("royaume-celeste"),"player"),tapped:false});
 const pts=[];
 for(const id of ids){
   const card=instantiateCard(s,catalog.get(id),"player");
   s.sides.player.hand.push(card);
   const r=dispatchAction(s,'player',{type:"PLAY_CARD",cardUid:card.uid},catalog);
   assert.ok(r.ok,r.error);
   s=r.state;
   pts.push(s.sides.player.deity.points);
 }
 return pts;
}
test('Aldia cumule la première créature et Vigilance uniquement à la première pose',()=>{
 const cards=['robot-antique-petit-compagnon','robot-antique-gardien'];
 assert.deepEqual(play('aldia',2,cards),[2,3]);assert.deepEqual(play('aldia',1,cards),[1,2]);
});
test('Le soin du deuxième Compagnon donne son propre point à Aldia',()=>{
 assert.deepEqual(play('aldia',2,['robot-antique-petit-compagnon','robot-antique-petit-compagnon']),[2,4]);
});
test('Rena ne cumule plus plusieurs poses dans le même tour',()=>{
 const cards=['robot-antique-petit-compagnon','robot-antique-petit-compagnon'];
 assert.deepEqual(play('rena',2,cards),[1,1]);assert.deepEqual(play('rena',1,cards),[1,2]);
});
test('Umi ne gagne plus de point sur la pioche de début de tour',()=>{
 for(const v of [1,2]){
   const s=createMatch({opponentDeityId:'umi',seed:25,awakeningVersion:v},catalog);
   const r=dispatchAction(s,'player',{type:'END_TURN'},catalog);
   assert.equal(r.state.sides.opponent.deity.points,v===1?1:0);
 }
});
test('Nilith gagne deux points au lancement du sort',()=>{
 const cards=['pierre-norne'];
 assert.equal(play('nilith',2,cards)[0]-play('nilith',1,cards)[0],2);
});
test('Une main de départ respecte les couleurs et les terrains engagés',()=>{
 const white=catalog.get('chateau-bordeciel'),red=catalog.get('petit-chat-flammes');
 const nonland=Array(5).fill(red);
 const hand=[white,white,...nonland];
 assert.equal(sampleOpenings(hand,10).t2,0);
 const tapped={...catalog.get('royaume-celeste'),entersTapped:true};
 const second=opening([tapped,tapped,...nonland],createRng(1));
 assert.equal(second.turns.filter(x=>x===2).length,5);
});
