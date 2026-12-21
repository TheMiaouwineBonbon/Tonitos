import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogNode} from '../engine/catalog.mjs';
import {createMatch,dispatchAction,instantiateCard,getCardCostModifier,projectStateForViewer} from '../engine/match.mjs';
import {OFFICIAL_DECKS,copyLimit,expandDeckCards} from '../engine/decks.mjs';
import {FUSION_RECIPES} from '../engine/evolutions.mjs';
import {refreshStarter,missing} from '../progression/origin.mjs';
import {fileURLToPath} from 'node:url';
const c=await loadCatalogNode(fileURLToPath(new URL('../../data/',import.meta.url)));
const make=()=>createMatch({seed:321,skipInitialDraw:true},c);
function add(s,id,zone='board',side='player'){
 const u=instantiateCard(s,c.get(id),side);
 s.sides[side][zone].push(u);
 return u;
}
function play(s,id,targetUid){
 const card=add(s,id,'hand');
 s.sides.player.lands=Array.from({length:10},()=>instantiateCard(s,c.get('royaume-celeste'),'player'));
 const r=dispatchAction(s,'player',{type:'PLAY_CARD',cardUid:card.uid,targetUid},c);
 assert.ok(r.ok,r.error);
 return r.state;
}
test('Échange unique, cartes distinctes, main privée et pioche conservées',()=>{
 const s=createMatch({seed:12},c),p=s.sides.player;
 const ids=p.hand.slice(0,3).map(u=>u.uid);
 const move={type:'REDRAW',cardUids:ids};
 assert.equal(dispatchAction(s,'player',{...move,cardUids:[ids[0],ids[0]]},c).ok,false);
 const r=dispatchAction(s,'player',move,c);
 assert.ok(r.ok);
 const q=r.state.sides.player;
 assert.equal(q.hand.length,p.hand.length);
 assert.equal(new Set([...q.hand,...q.deck].map(u=>u.uid)).size,60);
 assert.ok(!q.hand.some(u=>ids.includes(u.uid)));
 assert.equal(dispatchAction(r.state,'player',move,c).ok,false);
 assert.equal(projectStateForViewer(r.state,'opponent').sides.player.hand.length,0);
});
test('Les vingt decks sont finançables et les anciennes collections conservent leur départ',()=>{
 for(const d of OFFICIAL_DECKS){
   const cards=expandDeckCards(d,c),colors=new Set(cards.flatMap(x=>x.production?.colors||[]));
   for(const x of cards)for(const [k] of x.manaReq.colored)assert.ok(colors.has(k),d.id+' '+x.id);
   const p={starterId:d.id,ownedCards:{noxis:3}};
   refreshStarter(p);refreshStarter(p);assert.equal(missing(p,d),0);assert.ok(p.ownedCards.noxis);
 }
 assert.equal(copyLimit(c.get('epee-roi-sorcier')),1);
 assert.equal(copyLimit(c.get('roi-sorcier-connor')),1);
});
test('Marée inversée résout les fusions hors catalogue et efface les jetons',()=>{
 const s=make(),o=s.sides.opponent;
 const def=FUSION_RECIPES.find(r=>r.customResult).customResult;
 o.board.push(instantiateCard(s,{...def,kind:'creature'},'opponent'));
 add(s,'guerrier-lapin','board','opponent').isToken=true;
 const after=play(s,'maree-inversee').sides.opponent;
 assert.equal(after.board.length,0);assert.equal(after.hand[0].id,def.id);assert.equal(after.hand.length,1);
});
test('Résonance et surcharge ne se cumulent pas à chaque action',()=>{
 let s=make();const g=add(s,'robot-antique-gardien');add(s,'robot-antique-mage');
 s=play(s,'robot-antique-chasseur');
 assert.equal(s.sides.player.board[0].maxLife,g.maxLife+2);
 assert.equal(getCardCostModifier(s.sides.player,c.get('epee-roi-sorcier')).genericDelta,-1);
 add(s,'adepte-claudia');s=play(s,'repos-eternel');
 const hp=s.sides.opponent.life;
 s=play(s,'repos-eternel');s=play(s,'repos-eternel');
 assert.equal(s.sides.opponent.life,hp-2);
 assert.equal(s.sides.player.board[0].maxLife,g.maxLife+2);
});
test('Filet, renforts et dernier rempart',()=>{
 let s=make();const u=add(s,'griffon','board','opponent');
 s=play(s,'filet-profondeurs',u.uid);
 assert.ok(!s.sides.opponent.board[0].keywords.includes('Vol'));
 assert.equal(s.sides.opponent.board[0].frozenTurns,1);
 s=play(s,'renforts-aube');assert.equal(s.sides.player.board.length,2);
 s.sides.player.life=8;s=play(s,'dernier-rempart');assert.equal(s.sides.player.board.length,4);
});

test('Connor équipé évolue sous la moitié de ses PV, une seule fois',()=>{
 let s=make();const u=add(s,'roi-sorcier-connor');
 s=play(s,'epee-roi-sorcier',u.uid);
 const k=s.sides.player.board[0];
 assert.equal(k.attack,u.attack+4);assert.equal(k.maxLife,u.maxLife+4);
 k.life=k.maxLife/2;
 s=play(s,'repos-eternel');assert.ok(!s.sides.player.board[0].evolved);
 s.sides.player.board[0].life--;
 s=play(s,'repos-eternel');assert.ok(s.sides.player.board[0].evolved);
 s=play(s,'repos-eternel');assert.equal(s.sides.player.board[0].attack,k.attack+3);
});

test('Formation commence à la troisième attaque et expire en fin de tour',()=>{
 let s=make();const flag=add(s,'porte-etendard');
 const troops=Array.from({length:4},()=>add(s,'guerrier-lapin'));
 troops.forEach(u=>u.summoningSick=false);
 for(const [i,t] of troops.entries()){
   const r=dispatchAction(s,'player',{type:'ATTACK',attackerUid:t.uid},c);
   assert.ok(r.ok,r.error);s=r.state;
   assert.equal(s.sides.player.board[0].attack,flag.attack+Number(i>=2));
 }
 s=dispatchAction(s,'player',{type:'END_TURN'},c).state;
 assert.equal(s.sides.player.board[0].attack,flag.attack);
});
test('Fureur touche les deux camps et Pacte consomme un seul allié',()=>{
 let s=make();add(s,'guerrier-lapin');add(s,'guerrier-lapin','board','opponent');
 const u=add(s,'tourelle-antique');
 s=play(s,'fureur-divine');
 assert.equal(s.sides.opponent.board.length,0);
 assert.equal(s.sides.player.board.length,1);assert.equal(s.sides.player.board[0].life,2);
 s.sides.player.life=10;
 s=play(s,'pacte-survie',u.uid);
 assert.equal(s.sides.player.life,14);assert.equal(s.sides.player.board.length,0);assert.equal(s.sides.player.hand.length,1);
});

test('Les trois avatars terrestres ont leurs propres effets et illustrations',()=>{
 const ids=['aldia','aldia-terrestre','nilith-terrestre','rena-terrestre'];
 assert.equal(new Set(ids.map(id=>c.get(id).imageResolved)).size,4);
 let s=make();s.sides.player.life=10;
 s=play(s,ids[1]);assert.equal(s.sides.player.life,13);
 const hp=s.sides.opponent.life;
 s=play(s,ids[2]);assert.equal(s.sides.player.life,14);assert.equal(s.sides.opponent.life,hp-1);
 s=play(s,ids[3]);assert.ok(s.sides.player.board.some(u=>u.id==='guerrier-lapin'&&u.isToken));
});
