// Géométrie propre à chaque révélation. Une animation compositée par anneau.
const signs={
 eclipse:[9,'M0 -43Q-16 -32 0 -21Q-6 -32 0 -43Z'],
 sun:[16,'M0 -49L3 -34L0 -29L-3 -34Z'],
 tide:[5,'M0 -39Q19 -28 25 -37Q21 -23 0 -33Z'],
 shield:[4,'M-23 -29L0 -43L23 -29L0 -34Z'],
 storm:[7,'M0 -48L-8 -32H0L-5 -22L11 -38H3Z'],
 hive:[6,'M0 -47L9 -42V-32L0 -27L-9 -32V-42Z'],
 circuit:[8,'M-9 -27V-37H0V-45H7V-38H0'],
 blade:[3,'M0 -49L5 -25H10V-22H-10V-25H-5Z'],
 solar:[12,'M0 -42Q13 -21 0 -30Q-13 -21 0 -42Z'],
 wings:[2,'M0 -18Q24 -22 38 -34L26 -19L34 -20L19 -11L24 -10Z'],
 fury:[5,'M-9 -40L9 -28L2 -21L-4 -28L-7 -25'],
 ward:[10,'M0 -43Q15 -34 0 -25Q-15 -34 0 -43Z']
};
export function sigil(stage,id,ms,start){
 const [n,d]=signs[id];
 const ring=document.createElementNS('http://www.w3.org/2000/svg','svg');
 ring.setAttribute('viewBox','-50 -50 100 100');
 ring.setAttribute('aria-hidden','true');
 ring.classList.add('cinema-sigil');
 ring.innerHTML='<circle r="33" fill="none"/><circle r="39" fill="none" stroke-dasharray="1 2"/>'+Array.from({length:n},(_,i)=>'<path d="'+d+'" transform="rotate('+i*360/n+')"/>').join('');
 stage.append(ring);
 ring.animate([{transform:'scale(.3) rotate(-60deg)',opacity:0},{transform:'scale(.9) rotate(-8deg)',opacity:.84,offset:.46},{transform:'scale(1.38) rotate(12deg)',opacity:0}],{duration:ms*.52,delay:ms*start,fill:'both',easing:'ease-in-out'});
}
