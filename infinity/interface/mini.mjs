// Preserve special artwork on transformed units and generated tokens.
export function miniature(card,src=card.imageResolved||card.image){
  const original=globalThis.__SPELLAHO_INFINITY__?.catalog?.get(card.id);
  if(!original||!src||![original.image,original.imageResolved].includes(src))return src;
  return '../infinity/mini/'+original.id+'.webp';
}
