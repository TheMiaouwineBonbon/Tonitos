import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { planPayment, manaRequirements } from "../engine/mana.mjs";
import {
  createMatch,
  dispatchAction,
  instantiateCard,
  projectStateForViewer,
  replayMatch
} from "../engine/match.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

test("Déterminisme absolu & Relecture intégrale (Replay) à partir de la graine", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const initOpts = { seed: 1007919, playerDeckId: "blanc-vert", opponentDeckId: "rouge-noir", enableEvents: true };
  let state = createMatch(initOpts, catalog);

  for (let step = 0; step < 8; step += 1) {
    const actor = state.currentTurn;
    const land = state.sides[actor].hand.find((c) => c.kind === "land");
    if (land) {
      const r = dispatchAction(state, actor, { type: "PLAY_LAND", cardUid: land.uid }, catalog);
      assert.equal(r.ok, true);
      state = r.state;
    }
    const end = dispatchAction(state, actor, { type: "END_TURN" }, catalog);
    assert.equal(end.ok, true);
    state = end.state;
  }

  const replayed = replayMatch(initOpts, state.history, catalog);
  assert.equal(replayed.version, state.version);
  assert.equal(replayed.turn, state.turn);
  assert.deepEqual(replayed.sides.player.life, state.sides.player.life);
  assert.deepEqual(replayed.sides.player.hand.map((c) => c.id), state.sides.player.hand.map((c) => c.id));
  assert.deepEqual(replayed.sides.opponent.hand.map((c) => c.id), state.sides.opponent.hand.map((c) => c.id));
});

test("Paiement de mana optimal (terrains bicolores, générique et réductions)", () => {
  const lands = [
    { uid: "l1", tapped: false, family: "Blanc", manaProduction: { mode: "choice", colors: ["Blanc"], amount: 1 } },
    { uid: "l2", tapped: false, family: "Blanc", manaProduction: { mode: "choice", colors: ["Blanc", "Vert"], amount: 1 } },
    { uid: "l3", tapped: false, family: "Vert", manaProduction: { mode: "choice", colors: ["Vert"], amount: 1 } }
  ];
  const req = manaRequirements({ cost: 2, family: "Blanc", manaCost: { Blanc: 1, generic: 1 } });
  const plan = planPayment(lands, req);
  assert.ok(plan);
  assert.equal(plan.landUids.length, 2);
  // Doit conserver le terrain bicolore l2 dégagé en privilégiant les terrains mono-couleur l1 + l3 !
  assert.equal(plan.landUids.includes("l2"), false);
});

test("Brouillard de Guerre : aucune fuite de main adverse, pioche ou graine RNG", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const state = createMatch({ seed: 42, playerDeckId: "blanc-vert", opponentDeckId: "rouge-noir" }, catalog);

  const pView = projectStateForViewer(state, "player");
  assert.equal(pView.sides.player.hand.length, 7);
  assert.equal(pView.sides.opponent.hand.length, 0);
  assert.equal(pView.sides.opponent.handCount, 8);
  assert.equal("deck" in pView.sides.player, false);
  assert.equal("deck" in pView.sides.opponent, false);
  assert.equal("rngSnapshot" in pView, false);

  const specView = projectStateForViewer(state, "spectator");
  assert.equal(specView.sides.player.hand.length, 0);
  assert.equal(specView.sides.opponent.hand.length, 0);
});

test("Ascension Divine Stade I->IV + Contre-jeu Rupture Runique", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  let state = createMatch({
    seed: 77,
    skipInitialDraw: true,
    playerDeityId: "ulgod",
    opponentDeityId: "aldia"
  }, catalog);

  // Donne 11 pts d'ascension à Ulgod et 4 volcans + Courroux d'Ulgod en main
  state.sides.player.deity.points = 11;
  state.sides.player.deity.stage = 3;
  state.sides.opponent.deity.points = 5;
  state.sides.opponent.deity.stage = 2;
  for (let i = 0; i < 6; i += 1) {
    state.sides.player.lands.push(instantiateCard(state, catalog.get("volcan-rouge"), "player"));
  }
  const spell = instantiateCard(state, catalog.get("courroux-ulgod"), "player");
  state.sides.player.hand.push(spell);

  // Rupture Runique retire 2 pts d'Ascension à l'adversaire
  let res = dispatchAction(state, "player", { type: "RUPTURE_RUNIQUE" }, catalog);
  assert.equal(res.ok, true);
  assert.equal(res.state.sides.opponent.deity.points, 3);
  state = res.state;

  // Lancer Courroux d'Ulgod (3 dégâts) déclenche l'Ascension Stade IV et invoque Ulgod !
  res = dispatchAction(state, "player", { type: "PLAY_CARD", cardUid: spell.uid }, catalog);
  assert.equal(res.ok, true);
  assert.equal(res.state.sides.player.deity.ascended, true);
  assert.ok(res.state.sides.player.board.some((u) => u.id === "ulgod"));
  // 3 dégâts du sort + 5 dégâts ETB d'Ulgod = 8 dégâts au héros adverse (20 -> 12)
  assert.equal(res.state.sides.opponent.life, 12);
});

test("Évolutions à embranchement, Immortalité de Daemon et Fusion Noxis-Bhaal", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  let state = createMatch({ seed: 88, skipInitialDraw: true }, catalog);

  // 1. Évolution offensive sur une créature ayant survécu 3 tours
  const unit = instantiateCard(state, catalog.get("chevalier-errant"), "player");
  unit.turnsAlive = 3;
  state.sides.player.board.push(unit);
  let res = dispatchAction(state, "player", { type: "EVOLVE_UNIT", unitUid: unit.uid, branch: "offensive" }, catalog);
  assert.equal(res.ok, true);
  const evolved = res.state.sides.player.board.find((u) => u.uid === unit.uid);
  assert.equal(evolved.evolved, "offensive");
  assert.equal(evolved.attack, unit.baseAttack + 2);
  state = res.state;

  // 2. Fusion Noxis + Bhaal
  const noxis = instantiateCard(state, catalog.get("noxis"), "player");
  const bhaal = instantiateCard(state, catalog.get("bhaal"), "player");
  state.sides.player.board.push(noxis, bhaal);
  res = dispatchAction(state, "player", { type: "FUSE_UNITS", recipeId: "fusion-noxis-bhaal" }, catalog);
  assert.equal(res.ok, true);
  assert.ok(res.state.sides.player.board.some((u) => u.id === "noxis-bhaal-fusion"));
  assert.ok(res.state.sides.player.discoveredFusions.includes("fusion-noxis-bhaal"));
});

test("Initiative, ordre inversé, scénarios et anciens replays",async()=>{
  const catalog=await loadCatalogNode(DATA_DIR);
  const init={seed:42,playerDeckId:"blanc-vert",opponentDeckId:"rouge-noir",firstPlayer:"opponent"};
  for(const mode of ["online","ai","duel","local"]){
    const {player,opponent}=createMatch({...init,mode},catalog).sides;
    assert.equal(player.hand.length,8);
    assert.equal(player.deck.length,52);
    assert.equal(opponent.hand.length,7);
    assert.equal(player.life,20);
    const legacy=createMatch({...init,mode,initiativeVersion:1},catalog).sides;
    assert.deepEqual(player.hand,[...legacy.player.hand,legacy.player.deck[0]]);
    assert.deepEqual(opponent.hand,legacy.opponent.hand);
  }
  for(const mode of ["daily","tutorial","expedition","puzzle","raid"])
    assert.equal(createMatch({...init,mode},catalog).sides.player.hand.length,7);
});

test("Les 20 decks officiels restent légaux et complets",async()=>{
  const {OFFICIAL_DECKS,expandDeckCards,analyzeDeck}=await import('../engine/decks.mjs');
  const catalog=await loadCatalogNode(DATA_DIR);
  assert.equal(OFFICIAL_DECKS.length,20);
  for(const deck of OFFICIAL_DECKS){
    const analysis=analyzeDeck(Object.values(deck.list).flat(),catalog);
    assert.deepEqual(analysis.errors,[],deck.name+' '+analysis.errors.join(' '));
    assert.equal(expandDeckCards(deck,catalog).length,60,deck.name);
  }
});


test("Connor évolue au troisième début de tour allié, une seule fois, sans commande manuelle", async()=>{
  const catalog=await loadCatalogNode(DATA_DIR);
  let state=createMatch({seed:88,skipInitialDraw:true},catalog);
  const c=instantiateCard(state,catalog.get("roi-sorcier-connor"),"player");
  c.kills=2;
  state.sides.player.board.push(c);
  for(const branch of ["offensive","protective","connor"]){
    assert.equal(dispatchAction(state,"player",{type:"EVOLVE_UNIT",unitUid:c.uid,branch},catalog).ok,false);
  }
  for(let turn=1;turn<=4;turn++){
    for(const side of ["player","opponent"]){
      const res=dispatchAction(state,side,{type:"END_TURN"},catalog);
      assert.equal(res.ok,true);
      assert.equal(res.events.filter(e=>e.type==="evolve"&&e.unitUid===c.uid).length,Number(turn===3&&side==="opponent"));
      state=res.state;
    }
    const u=state.sides.player.board[0];
    assert.equal(u.attack,c.attack+turn+(turn>=3?3:0));
    assert.equal(!!u.evolved,turn>=3);
  }
});
test("Connor adverse reste normal à 50 %, évolue sous 50 % et succombe aux coups fatals",async()=>{
  const catalog=await loadCatalogNode(DATA_DIR);
  for(const damage of [2,3,4]){
    const s=createMatch({seed:88,skipInitialDraw:true},catalog);
    const c=instantiateCard(s,catalog.get("roi-sorcier-connor"),"opponent");
    const a=instantiateCard(s,catalog.get("chevalier-errant"),"player");
    a.attack=damage;a.summoningSick=false;
    c.life=c.maxLife=4;
    s.sides.player.board.push(a);s.sides.opponent.board.push(c);
    const res=dispatchAction(s,"player",{type:"ATTACK",attackerUid:a.uid,targetUid:c.uid},catalog);
    assert.equal(res.ok,true);
    const u=res.state.sides.opponent.board[0];
    assert.equal(res.events.some(e=>e.type==="evolve"&&e.side==="opponent"),damage===3);
    if(damage===4)assert.equal(u,undefined);
    else assert.equal(u.life,damage===3?4:2);
  }
});

test("Insertion avant une unité et nouveau délai de Connor après résurrection",async()=>{
  const catalog=await loadCatalogNode(DATA_DIR);
  const state=createMatch({seed:88,skipInitialDraw:true},catalog);
  const make=id=>instantiateCard(state,catalog.get(id),"player");
  const side=state.sides.player;
  const c=make("roi-sorcier-connor"),a=make("chevalier-errant"),b=make("chevalier-errant"),spell=make("retour-vie");
  Object.assign(c,{turnsAlive:4,life:0,evolved:"connor",name:"Pleine puissance du Roi Sorcier"});
  side.graveyard.push(c);
  side.board.push(a);
  for(const card of [b,spell]){
    card.manaCost=null;card.cost=0;side.hand.push(card);
  }
  const first=dispatchAction(state,"player",{type:"PLAY_CARD",cardUid:b.uid,beforeUid:a.uid},catalog);
  assert.equal(first.ok,true,first.error);
  assert.equal(first.state.sides.player.board[0].uid,b.uid);
  const second=dispatchAction(first.state,"player",{type:"PLAY_CARD",cardUid:spell.uid},catalog);
  assert.equal(second.ok,true,second.error);
  const revived=second.state.sides.player.board.find(u=>u.uid===c.uid);
  assert.equal(revived.evolved,null);
  assert.equal(revived.turnsAlive,0);
  assert.equal(revived.name,catalog.get(c.id).name);
});
