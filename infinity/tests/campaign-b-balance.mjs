// Comparaison historique par défaut, DECK_COUNT=20 pour le tournoi complet — 55 paires, 100 départs de chaque côté.
// node tests/campaign-b-balance.mjs 200 balance-252.json
import fs from "node:fs";
import { Worker,workerData,parentPort } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { OFFICIAL_DECKS as allDecks } from "../engine/decks.mjs";
import { createMatch, dispatchAction } from "../engine/match.mjs";
import { chooseAiAction } from "../ai/evaluator.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const OUT_FILE = path.resolve(__dirname, process.argv[3] || "balance-results.json");

const OFFICIAL_DECKS=allDecks.slice(0,Number(process.env.DECK_COUNT||11));
const catalog = await loadCatalogNode(DATA_DIR);
const MATCHES_PER_PAIR = Number(workerData?.count || process.argv[2] || 20); // 55 * 20 = 1100 parties

const stats = Object.fromEntries(
  OFFICIAL_DECKS.map((d) => [d.id, {
    id: d.id,
    name: d.name,
    colors: d.colors.join(" / "),
    deity:d.deityId, ascensions:0, stageSum:0, games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    totalTurns: 0
  }])
);

const matchups={};
function tally(a,b,winner,first,turns){
 const pair=matchups[a+'/'+b]??={a,b,winsA:0,winsB:0,draws:0,startsA:0,startsB:0,turns:0};
 pair[winner==='player'?'winsA':winner==='opponent'?'winsB':'draws']++;
 if(first===winner)pair[winner==='player'?'startsA':'startsB']++;
 pair.turns+=turns;
}
const unfinished=[];
let totalGames = 0;
let firstPlayerWins = 0;
let secondPlayerWins = 0;
let totalDraws = 0;
let totalTurnsAll = 0;
let totalActionsAll = 0;
const tStart = performance.now();

if(!workerData && MATCHES_PER_PAIR>=12){
  const parts=await Promise.all(Array.from({length:6},(_,index)=>new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{index,count:MATCHES_PER_PAIR}});w.on("message",resolve);w.on("error",reject)})));
  for(const part of parts){
    unfinished.push(...part.unfinished);
    for(const [key,pair] of Object.entries(part.matchups)){
      if(!matchups[key])matchups[key]={...pair};
      else for(const field of ['winsA','winsB','draws','startsA','startsB','turns'])matchups[key][field]+=pair[field];
    }
  }
  for(const p of parts){totalGames+=p.totalGames;firstPlayerWins+=p.firstPlayerWins;secondPlayerWins+=p.secondPlayerWins;totalDraws+=p.totalDraws;totalTurnsAll+=p.totalTurnsAll;totalActionsAll+=p.totalActionsAll;for(const [id,d] of Object.entries(p.stats))for(const key of ["games","wins","losses","draws","totalTurns","ascensions","stageSum"])stats[id][key]+=d[key]}
}else for (let i = 0; i < OFFICIAL_DECKS.length; i += 1) {
  for (let j = i + 1; j < OFFICIAL_DECKS.length; j += 1) {
    const deckA = OFFICIAL_DECKS[i];
    const deckB = OFFICIAL_DECKS[j];

    for (let k = 0; k < MATCHES_PER_PAIR; k += 1) {
      if(workerData && Math.floor(k/2)%6!==workerData.index)continue;
      const firstPlayer = k % 2 === 0 ? "player" : "opponent";
      let state = createMatch({
        seed: 90000 + (i*OFFICIAL_DECKS.length+j)*MATCHES_PER_PAIR + k,
        playerDeckSpec: deckA,
        opponentDeckSpec: deckB,
        firstPlayer
      }, catalog);

      let steps = 0;
      while (state.phase !== "over" && steps < 1500) {
        const side = state.currentTurn;
        const action = chooseAiAction(state, side, catalog, { difficultyId: "aventurier" });
        const res = dispatchAction(state, side, action, catalog);
        if (!res.ok) throw Error(JSON.stringify(res.error));
        state = res.state;
        steps += 1;
        totalActionsAll += 1;
      }

      if(state.phase!=="over")unfinished.push({i,j,k,seed:state.seed});
      tally(deckA.id,deckB.id,state.winner,firstPlayer,state.turn);
      totalGames += 1;
      totalTurnsAll += state.turn;
      for(const [d,side] of [[deckA,state.sides.player],[deckB,state.sides.opponent]]){
        stats[d.id].stageSum+=side.deity.stage;
        if(side.deity.stage>=4)stats[d.id].ascensions++;
      }
      stats[deckA.id].games += 1;
      stats[deckB.id].games += 1;
      stats[deckA.id].totalTurns += state.turn;
      stats[deckB.id].totalTurns += state.turn;

      if (state.winner === "player") {
        stats[deckA.id].wins += 1;
        stats[deckB.id].losses += 1;
        if (firstPlayer === "player") firstPlayerWins += 1;
        else secondPlayerWins += 1;
      } else if (state.winner === "opponent") {
        stats[deckB.id].wins += 1;
        stats[deckA.id].losses += 1;
        if (firstPlayer === "opponent") firstPlayerWins += 1;
        else secondPlayerWins += 1;
      } else {
        stats[deckA.id].draws += 1;
        stats[deckB.id].draws += 1;
        totalDraws += 1;
      }
    }
  }
}

const durationSec = (performance.now() - tStart) / 1000;
const ranked = Object.values(stats)
  .map((s) => ({
    ...s,
    winRatePct: Number(((s.wins / Math.max(1, s.games)) * 100).toFixed(1)),
    avgTurns: Number((s.totalTurns / Math.max(1, s.games)).toFixed(1))
  }))
  .sort((a, b) => b.winRatePct - a.winRatePct);

const summary = {
  generatedAt: new Date().toISOString(),
  totalGames,
  pairsTested: Object.keys(matchups).length,
  matchesPerPair: MATCHES_PER_PAIR,
  durationSec: Number(durationSec.toFixed(2)),
  avgActionsPerMatch: Number((totalActionsAll / Math.max(1, totalGames)).toFixed(1)),
  avgTurns: Number((totalTurnsAll / Math.max(1, totalGames)).toFixed(1)),
  firstPlayerWinPct: Number(((firstPlayerWins / Math.max(1, totalGames)) * 100).toFixed(1)),
  secondPlayerWinPct: Number(((secondPlayerWins / Math.max(1, totalGames)) * 100).toFixed(1)),
  drawPct: Number(((totalDraws / Math.max(1, totalGames)) * 100).toFixed(1)),
  unfinished,matchups:Object.values(matchups),
  decks: ranked
};

if(workerData)parentPort.postMessage({unfinished,matchups,stats,totalGames,firstPlayerWins,secondPlayerWins,totalDraws,totalTurnsAll,totalActionsAll});
else {
fs.writeFileSync(OUT_FILE, JSON.stringify(summary, null, 2), "utf8");
console.log(`Campagne B terminée : ${totalGames} parties en ${summary.durationSec}s`);
for (const d of ranked) {
  console.log(`  ${d.name.padEnd(26)} (${d.colors.padEnd(13)}) : ${d.winRatePct}% (${d.wins}V/${d.losses}D/${d.draws}N, moy ${d.avgTurns} tours)`);
}

}
