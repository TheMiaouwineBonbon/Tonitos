import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {artwork,artPath,migratePath} from '../engine/artwork.mjs';
import {getDeity} from '../engine/deities.mjs';
import {loadCatalogNode} from '../engine/catalog.mjs';

test('Illustrations du catalogue, anciens chemins et portraits divins',async()=>{
  const catalog=await loadCatalogNode(new URL('../../data',import.meta.url));
  assert.equal(Object.keys(artwork).length,77);
  for(const id of ["chasseur-dragons","robot-antique-petit-compagnon","maree-inversee","fureur-divine","archer-bordeciel","familier-aile","gargouille-maudite","pacte-survie","auto-reparation","zombie-ressuscite","gardien-nature"])assert.equal(catalog.get(id).imageResolved,'../infinity/art292/'+id+'.webp');
  assert.notEqual(catalog.get('zombie-ressuscite').imageResolved,catalog.get('morts-vivants').imageResolved);
  assert.notEqual(catalog.get('gardien-nature').imageResolved,catalog.get('protecteurs-nature').imageResolved);
  for(const [id,old] of Object.entries(artwork)){
    assert.equal(catalog.get(id).imageResolved,'../'+artPath(id));
    assert.equal(migratePath('/'+old),'/'+artPath(id));
  }
  for(const id of ['bhaal','ulgod']){
    assert.equal(getDeity(id).image,'../'+artPath(id));
  }
  for(const sprite of ['/Images/Dieux/Ulgod.webp','/Images/Dieux/Bhaal.webp','/Images/Heros/Daemon.webp']){
    assert.equal(migratePath(sprite),sprite);
  }
  for(const id of [...Object.keys(artwork),'prison-demi-dieu']){
    const bytes=await readFile(new URL('../art27/'+id+'.webp',import.meta.url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP',id);
  }
});
