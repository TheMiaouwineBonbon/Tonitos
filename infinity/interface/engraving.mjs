const corner=`<path d="M0 64V16Q0 0 16 0H94M6 60Q6 6 69 6M6 35Q18 7 37 7L13 13Z"/><path d="M0 0L8 3L12 12L3 8Z" fill="#ffdb8d"/><circle cx="7" cy="7" r="2" fill="#fff"/>`;
const wing=`<path d="M0 0H320L355 -13L324 5H168L137 14H100L80 8H34L12 19Z" fill="#211332"/>
<path d="M24 7H75L94 18H142L169 8H303M6 -3H320L341 -11M113 -3L127 -14L141 -3M158 -3L202 -10L308 -3"/>
<path d="M0 0L12 -8L24 0L12 8Z M118 0L127 -9L136 0L127 9Z" fill="#a27fe8"/>
<path d="M6 0L12 -6L18 0Z M121 0L127 -6L133 0Z" fill="#fff9ce"/>`;
const astrum=Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30})"><path d="M0 -54L6 -34L0 -16L-6 -34Z"/><path d="M0 -47V-22M10 -40L12 -45"/></g>`).join('');
export const engraving=`<svg class="inscription" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
<defs><linearGradient id="tgold" x2="0" y2="1"><stop stop-color="#fff5bb"/><stop offset=".46" stop-color="#b78242"/><stop offset=".74" stop-color="#ffdc8a"/><stop offset="1" stop-color="#87542b"/></linearGradient></defs>
<g stroke="url(#tgold)" stroke-width="1.5" fill="none">
<g transform="translate(24 22)">${corner}</g><g transform="translate(1176 22) scale(-1 1)">${corner}</g>
<g transform="translate(24 578) scale(1 -1)">${corner}</g><g transform="translate(1176 578) scale(-1)">${corner}</g>
<g transform="translate(219 300)">${wing}</g><g transform="translate(976 300) scale(-1 1)">${wing}</g>
${[170,431].map((y,i)=>`<g transform="translate(598 ${y}) scale(1 ${i?-1:1})"><g transform="translate(-377 0) scale(.8 .55)">${wing}</g><g transform="translate(377 0) scale(-.8 .55)">${wing}</g><path d="M-78 0L-24 -6L0 -21L24 -6L78 0L24 6L0 21L-24 6Z" fill="#151127"/><path d="M0 -15L11 0L0 15L-11 0Z" fill="${i?'#62cdff':'#cf86ff'}"/><path d="M0 -14V0H-10Z" fill="white"/></g>`).join('')}
</g>
${[224,377].map((y,i)=>`<g transform="translate(598 ${y})" stroke="${i?'#8cdafe':'#f3bcff'}" opacity=".26" fill="none"><circle r="47"/><circle r="31"/>${astrum}</g>`).join('')}
</svg>`;
