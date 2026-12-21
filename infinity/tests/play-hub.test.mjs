import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('Arène et plateau chargent chacun leur feuille de style une seule fois',()=>{
 const html=read('index.html'),sw=read('sw.js');
 for(const [name,selector] of [['play-hub','.arena-stage'],['arena','.battle-row']]){
   const file='styles/'+name+'.css';
   assert.equal(html.split(file).length-1,1);
   assert.ok(sw.includes(file));
   assert.ok(read(file).includes(selector));
 }
 assert.ok(read('interface/arena.mjs').includes('class="arena-tile"'));
 assert.ok(!read('interface/arena.mjs').includes('class="quest"'));
});
