// Preserve special artwork on transformed units and generated tokens.
export function miniature(card,src=card.imageResolved||card.image){
  const original=globalThis.__SPELLAHO_INFINITY__?.catalog?.get(card.id);
  if(!original||!src||![original.image,original.imageResolved].includes(src))return src;
  return '../infinity/mini/'+original.id+'.webp';
}

export function warmDeck(board){
 const s=board.state,me=s?.sides?.player
 if(!me||s.phase==='over'||navigator.connection?.saveData)return
 const urls=new Set([...me.hand,...me.board,...me.deck.slice(0,3)].map(x=>miniature(board.app.catalog.get(x.id)||x)).filter(Boolean))
 const run=()=>{
  if(board.state!==s||board.isOnline)return
  for(const src of urls){
   const img=new Image()
   img.fetchPriority='low';img.decoding='async';img.src=src
  }
 }
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:850})
 else setTimeout(run,180)
}
