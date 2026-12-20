const repeat=(n,draw)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+')">'+draw(i)+'</g>').join('');
const stones=['#bb72ff','#ff693b','#53e0a1','#65caff','#ffe3a2'];
export const dial = `<span class="dial-rotor"><svg class="astral-dial" viewBox="-220 -220 440 440" aria-hidden="true">
<defs>
<linearGradient id="brass" x2=".28" y2="1"><stop stop-color="#fff5c3"/><stop offset=".25" stop-color="#c28945"/><stop offset=".5" stop-color="#ffe4a0"/><stop offset=".76" stop-color="#855123"/><stop offset="1" stop-color="#ffdf91"/></linearGradient>
<radialGradient id="violet"><stop stop-color="#160f23"/><stop offset=".72" stop-color="#482257"/><stop offset=".96" stop-color="#160f21"/><stop offset="1" stop-color="#845390"/></radialGradient>
<radialGradient id="sun" cx=".43" cy=".27" r=".75"><stop stop-color="#fff3ba"/><stop offset=".55" stop-color="#f8ca75"/><stop offset=".88" stop-color="#c2833a"/><stop offset="1" stop-color="#7c4219"/></radialGradient>
</defs>
<g fill="none" stroke="url(#brass)">
<g class="wheel"><circle r="189" fill="url(#violet)" stroke-width="2"/><circle r="181"/><circle r="160"/><circle r="154" stroke-width="3"/>
<g class="minutes" stroke="#fcdc94">${repeat(120,i=>'<path opacity="'+(i%5?'.55':'1')+'" d="M0 -177v'+(i%5?5:13)+'"/>')}</g>
${repeat(10,()=>'<path d="M-91 -125Q0 -148 91 -125L0 -86Z" fill="#422953" fill-opacity=".4"/><path d="M0 -148L14 -118L0 -91L-14 -118Z" fill="#160d24"/><path d="M0 -140L5 -120L0 -107L-5 -120Z" fill="url(#brass)"/>')}
</g>
<g class="wheel">${repeat(5,i=>'<g transform="translate(0 -178)"><path d="M0 -37L16 -9L32 0L13 11L0 29L-13 11L-32 0L-16 -9Z" fill="#281927" stroke-width="2"/><path d="M0 -22L13 0L0 18L-13 0Z" fill="'+stones[i]+'" style="filter:drop-shadow(0 0 7px '+stones[i]+')"/><path d="M0 -21L-12 0H0Z" fill="white" opacity=".65"/><path d="M0 17L12 0H0Z" fill="#160922" opacity=".55"/></g>')}
</g></g></svg></span><svg class="astral-dial" viewBox="-220 -220 440 440" aria-hidden="true"><g fill="none" stroke="url(#brass)"><circle r="106" stroke-width="5" fill="#30182c"/><circle r="98" stroke-width="2" fill="url(#sun)"/><circle r="91" stroke="#ffecac"/><path d="M-57 43H-10L0 35L10 43H57M-57 -43H-10L0 -35L10 -43H57" stroke="#7b491f" stroke-width="2"/>
</g></svg>`;
