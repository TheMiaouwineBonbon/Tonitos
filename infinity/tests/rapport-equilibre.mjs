import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url)));
const base=read('balance-25b.json'),next=read('balance-252.json');
assert.equal(next.totalGames,base.totalGames);
assert.equal(next.matchups.length,55);
for(const d of next.decks){
 const pairs=next.matchups.filter(p=>p.a===d.id||p.b===d.id);
 assert.equal(pairs.length,10);
 assert.equal(pairs.reduce((n,p)=>n+(p.a===d.id?p.winsA:p.winsB),0),d.wins);
}
const pct=d=>100*d.wins/d.games;
const before=d=>pct(base.decks.find(b=>b.id===d.id));
const inside=d=>100*d.wins>=45*d.games&&100*d.wins<=55*d.games;
const fmt=n=>n.toLocaleString("fr-FR",{minimumFractionDigits:1,maximumFractionDigits:2});
const rows=next.decks.map(d=>`<tr><th>${d.name}</th><td>${fmt(before(d))}</td><td class="${inside(d)?'ok':'warn'}">${fmt(pct(d))}</td><td>${fmt(pct(d)-before(d))}</td><td>${fmt(d.avgTurns)}</td></tr>`).join("");
const cells=next.decks.map((d,i)=>`<tr><th>${i+1} · ${d.name}</th>${next.decks.map((o,j)=>{
 if(i===j)return '<td>—</td>';
 const p=next.matchups.find(p=>p.a===d.id&&p.b===o.id||p.b===d.id&&p.a===o.id);
 const w=p.a===d.id?p.winsA:p.winsB,rate=w/2;
 const text=d.name+' contre '+o.name+' · '+w+' victoires, '+(200-w-p.draws)+' défaites, '+p.draws+' sans résultat à 600 actions · '+fmt(p.turns/200)+' tours en moyenne';
 return '<td><button title="'+text+'" style="background:'+(rate>55?'#175f56':rate<45?'#793644':'#36314a')+'">'+rate.toLocaleString('fr')+'</button></td>';
}).join("")}</tr>`).join("");
const out=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>INFINITY · Équilibrage</title>
<style>body{margin:0 auto;padding:4vw;max-width:1120px;background:linear-gradient(140deg,#23172b,#0b1021);color:#fff4df;font:16px/1.5 system-ui}h1,h2{font-family:Georgia;color:#ffe29e}h1{font-size:clamp(28px,5vw,55px);margin:8px 0}small{color:#e5ba79;letter-spacing:3px}section{overflow:auto;margin:20px auto}table{width:100%;border-spacing:3px;text-align:right;font-variant-numeric:tabular-nums}th,td{padding:7px;background:#231f35}th:first-child{text-align:left;white-space:nowrap;position:sticky;left:0}button{width:100%;border:none;color:white;padding:10px 5px;cursor:pointer;font:inherit;border-radius:4px}button:hover,button:focus{outline:2px solid gold}.ok{color:#92eacb}.warn{color:#ffb5a8}#detail{border-left:3px solid #deb270;padding:12px;background:#211e33}td:has(button){padding:0}p{max-width:850px}@media(max-width:680px){table{font-size:12px}th,td{padding:4px}}</style>
<small>SPELLAHO · INFINITY / 2.5.2</small><h1>Les onze decks et l’initiative</h1>
<p>Deux séries de 11 000 parties IA contre IA, avec les mêmes graines et premiers joueurs. Chaque deck joue 2 000 fois. Les 11 decks comptent 60 cartes chacun. La cible de 45 à 55 % est atteinte par <b>${next.decks.filter(inside).length} decks sur 11</b>, contre ${base.decks.filter(inside).length} auparavant.</p>
<h2>Avant et après · victoires en %</h2><section><table><tr><th>Deck</th><th>Avant</th><th>Après</th><th>Écart (pts)</th><th>Tours</th></tr>${rows}</table></section>
<p>Victoires du premier joueur · ${fmt(base.firstPlayerWinPct)} % → ${fmt(next.firstPlayerWinPct)} %. Le premier joueur a remporté ${next.matchups.reduce((s,p)=>s+p.startsA+p.startsB,0)} duels sur 11 000.</p>
<p>Les listes de six decks ont changé. Le second joueur reçoit la carte suivante de sa pioche après la distribution. Le plafond de simulation passe de 180 à 600 actions. Parties inachevées dans la nouvelle série — ${next.unfinished.length}. Ces mesures combinent les changements.</p><h2>Les 55 confrontations</h2><p>Chaque case donne le pourcentage de victoires du deck en ligne contre celui de la colonne. Vert au-dessus de 55 %, rose sous 45 %. Les numéros correspondent aux lignes.</p>
<div id="detail" role="status">Sélectionne une case pour explorer ses 200 duels.</div>
<section><table><tr><th>Deck / adversaire</th>${next.decks.map((d,i)=>'<th title="'+d.name+'">'+(i+1)+'</th>').join('')}</tr>${cells}</table></section>
<p>Difficulté Aventurier, 100 départs de chaque côté par paire. Graines déterminées par les indices i et j dans le catalogue et le numéro k du duel, selon 90 000 + (11i + j) × 200 + k. Ces résultats dépendent du comportement de l’IA et ne mesurent pas les performances de joueurs humains.</p><script>for(const b of document.querySelectorAll('button'))b.onclick=()=>document.getElementById('detail').textContent=b.title;</script></html>`;
fs.writeFileSync(process.argv[2]||fileURLToPath(new URL('../docs/equilibre.html',import.meta.url)),out);
console.log('Cible',next.decks.filter(inside).length,'Premier',next.firstPlayerWinPct);
