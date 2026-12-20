// Nom, palette, trajectoire, nombre de branches, sens du sceau.
export const signatures={
'bhaal-terrestre':['Morsure funeste','#ff745f','spiral',7,1],
'aldia-terrestre':['Aube bienveillante','#ffe9ac','spiral',7,1],
'nilith-terrestre':['Chant des fils','#e3b1ff','spiral',8,1],
'rena-terrestre':['Appel de la clairière','#92e593','spiral',5,1],
'umi-terrestre':['Veille des marées','#67cdff','spiral',6,1],
'ulgod-terrestre':['Trône de braise','#ff7b32','blade',6,-1],
 marinehote:['Serment du levant','#ffe6ab','spear',5,1],
 johanna:['Jugement solaire','#ffda68','blade',6,-1],
 valerius:['Soif écarlate','#fa405e','spiral',5,-1],
 noxis:['Faille du néant','#ce72ff','void',6,-1],
 amrin:['Couronne infernale','#ff5523','blade',7,1],
 dyklanne:['Plumes du zénith','#fff6ae','wing',8,1],
 uldrid:['Racines du monde','#bdfa73','vine',6,1],
 nilith:['Éclipse absolue','#c48fff','void',8,1],
 'roi-des-mers':['Trident des abysses','#4abfff','spear',3,-1],
 ragast:['Fracas des titans','#ff914a','blade',4,1],
 'trios-heros':['Triple serment','#ffdb7c','blade',3,1],
 aldia:['Aube éternelle','#fff6be','wing',12,1],
 'roi-sorcier-connor':['Couronne des damnés','#cf88ff','void',7,-1],
 kraken:['Étreinte abyssale','#30dfcc','vine',8,-1],
 umi:['Déluge céleste','#5bedff','spiral',6,1],
 ulgod:['Chute des soleils','#ff772b','spear',9,1],
 rena:['Essaim primordial','#8bff94','wing',9,-1],
 bhaal:['Pacte de sang','#ff436a','void',5,1],
 'noxis-bhaal-fusion':['Singularité carmin','#ff3489','void',10,-1],
 'heritage-heros':['Légion des étoiles','#ffda99','spear',7,-1],
 'apocalypse-umi':['Dernière marée','#549dff','spiral',9,-1],
 'hero-rena':['Ailes de la ruche','#b1f178','wing',6,1],
 'reine-parasite':['Éclosion royale','#b0ff38','vine',7,-1],
 parasite:['Venin rampant','#abfc61','vine',3,1],
 'terreur-rena':['Morsure colossale','#5fffac','blade',5,-1],
 'aventurier-mythique-daemon':['Trois vies, une lame','#d7afff','blade',3,-1],
 'robot-antique-creation-divine':['Orbite mécanique','#ffdf9a','spiral',8,1],
 'mage-supreme-claudia':['Torrent astral','#82b7ff','spiral',4,1],
 'mage-supreme-dominica':['Pluie stellaire','#ffc2ed','spear',6,1],
 'comte-thaelion':['Estoc royal','#ffa566','spear',4,-1],
 'diplomate-aethran':['Paix brisée','#fff298','wing',5,-1],
 'creation-obscure':['Effondrement','#9460ff','void',4,1],
 'horreur-fosses':['Vrilles du gouffre','#e273ba','vine',5,1],
 'rael-maitre-fielon':['Lames du parjure','#f6566b','blade',8,-1],
 'archidiable-nazar':['Spirale des enfers','#ff6534','spiral',7,1]
};
export function emblem(ctx,s,r,u,v){
 const [,tone,type,n,dir]=s;
 ctx.save();
 ctx.rotate(dir*(u+v*3));
 const size=r*(v?1.18-v:.4+u*.36);
 ctx.scale(size,size);
 ctx.strokeStyle=tone;ctx.lineWidth=.04;
 ctx.beginPath();ctx.arc(0,0,.8,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle=tone+'73';
 for(let i=0;i<n;i++){
   ctx.rotate(2*Math.PI/n);
   ctx.beginPath();ctx.moveTo(.12,0);
   switch(type){
    case 'wing':ctx.bezierCurveTo(.8,-.52,1,-.28,1.22,0);ctx.quadraticCurveTo(.55,.14,.12,0);break;
    case 'spear':ctx.lineTo(.72,-.09);ctx.lineTo(1.34,0);ctx.lineTo(.72,.09);break;
    case 'blade':ctx.quadraticCurveTo(.77,.5,1.25,-.2);ctx.lineTo(.73,.04);break;
    case 'vine':ctx.bezierCurveTo(.6,-.6,.64,.41,1.16,0);ctx.quadraticCurveTo(.7,.47,.12,0);break;
    case 'void':ctx.moveTo(.45,0);ctx.arc(.84,0,.21,0,Math.PI*2);break;
    case 'spiral':ctx.arc(.55,.1,.51,Math.PI,Math.PI*2);break;
   }
   ctx.closePath();ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
