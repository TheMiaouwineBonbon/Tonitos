import { drawCastle, drawVillage, drawCandle, drawFireplace, drawTavernWall, drawTavernWindow, drawVignette } from './histoire-art.mjs'
import { drawText } from './histoire-fonte.mjs'

import {drawVillageScene,drawAcademyScene,drawPalaceScene,drawOak,drawPine,drawTinyPerson} from './histoire-lieux.mjs'

const cast=[
 ['ALDIA','#ffb438','#fff2c7','#ffdb62'],
 ['NILITH','#e2dcfa','#fff5eb','#ee73bf'],
 ['RENA','#156949','#fef1cf','#51ffad'],
 ['BHAAL','#211a35','#352844','#bc84ff'],
 ['ULGOD','#dc4022','#fff0b8','#ff5826'],
 ['UMI','#48609b','#b0dfff','#46dafa'],
 ['MARINEHOTE','#a3361b','#c3773e','#ffad42'],
 ['CONNOR','#891933','#383048','#ff4157'],
 ['DAEMON','#ff9726','#332434','#ffc440'],
 ['DYKLANNE','#af401b','#743025','#ffbc48']
]
const {sin,cos,round:R,floor:F}=Math, gold='#ffd174',ink='#120f24'
const rand=i=>Math.abs(sin(i*42.77+5)*4394)%1
export function paint(c,a,t){
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(R(x),R(y),R(w),R(h))}
 function oval(x,y,w,h,col){
  for(let i=-h;i<=h;i++){let b=R(w*Math.sqrt(1-i*i/h/h));box(x-b,y+i,b*2+1,1,col)}
 }
 function line(x,y,X,Y,col,w=1){
  let n=Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y)))||1
  for(let i=0;i<=n;i++)box(x+(X-x)*i/n,y+(Y-y)*i/n,w,w,col)
 }
 function glow(x,y,r,col){
  let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,g)
 }
 const label=(s,x,y,e=2)=>drawText(c,s,x,y,{centre:true,echelle:e,couleur:gold})
 function sigil(x,y,r,col){
  for(let j=0;j<90;j++){let v=j*Math.PI/45+t*.28;box(x+r*cos(v),y+r*sin(v),j%5?1:3,1,col)}
  for(let j=0;j<6;j++){let v=j*Math.PI/3+t*.28;line(x+r*cos(v),y+r*sin(v),x+r*cos(v+2.094),y+r*sin(v+2.094),col)}
 }
 function actor(id,x,y,z=2,dir=1){
  let [,hair,robe,magic]=cast[id],u=t*2+id,b=R(sin(u)),skin=id===5?'#8596c2':id===6?'#bd6848':id===8?'#ef9355':'#ffd09b'
  c.save();c.translate(R(x),R(y));c.scale(dir*z,z)
  glow(0,-16,34,magic+'60')
  if(id<6)sigil(0,-22,19,magic)
  for(let d of [-1,1]){
   for(let j=0;j<42;j++){
    let w=9+j*.27+sin(j*.2-u)*j*.08
    box(d*w-3,j-8,7,1,ink);box(d*w-2,j-8,5,1,id===7?hair:id===2?'#114339':'#58304a');box(d*w,j-8,1,1,gold)
   }
   box(d*5-4,10,8,22,ink);box(d*5-3,11,5,17,'#483145');box(d*5-3,26,6,2,gold)
  }
  c.translate(0,b)
  if([0,1,2,3,6].includes(id)){
   for(let j=0;j<45;j++){
    let w=11+j*.32
    for(let d of [-1,1]){
     let k=d*(w+2*sin(j*.29-u)+sin(j*1.6)*Number(id===6))
     box(k-4,j-24,8,1,ink);box(k-3,j-24,6,1,hair);box(k-2,j-24,1,1,'#ffffff60')
    }
   }
  }
  for(let j=-10;j<=(id<4||id===6?32:15);j++){
   let w=R(7+Math.abs(j)*.25+(id===9?4:0))
   box(-w-1,j,w*2+3,1,ink);box(-w,j,w*2+1,1,id===8&&j<7?skin:robe)
   box(-w,j,w,1,'#3b184044');box(-w+1,j,1,1,gold)
   if(j>8)box(j*.22,j,2,1,gold)
  }
  for(let d of [-1,1]){
   let X=d*(18+2*cos(u)),Y=d===1?(id===9?-9-7*sin(u):-7+4*sin(u)):9+b
   for(let [w,col] of [[7,ink],[5,id===8?skin:robe],[1,gold]]){
    line(d*8-3,-9,d*14-3,0,col,w);line(d*14-3,0,X-3,Y-3,col,w)
   }
   oval(X,Y,3,3,skin);oval(9*d,-8,4,3,gold);oval(9*d,-8,3,2,hair)
   if(d<0)continue
   if(id===9){box(X-4,Y-6,9,10,'#954829');for(let i of [-6,2])box(X-4,Y+i,9,2,gold);oval(X,Y-6,5,2,'#fffada')}
   else if(id===7||id===8){line(X,Y,X+6,Y-27,'#88a4ca',3);line(X,Y,X+6,Y-27,'#fffae4');box(X-4,Y-3,11,2,gold)}
   else{
    if(id===2)box(X,Y-17,2,47,gold)
    glow(X,Y-10,15,magic);oval(X,Y-10,4,4,id===2?'#b458f2':magic);oval(X-1,Y-11,1,1,'#fff')
    for(let j=0;j<9;j++)box(X+5*sin(j*4+u),Y-8-(t*12+j*4)%15,1,2,gold)
   }
  }
  line(-7,-8,6,2,gold,2);box(-8,6,17,3,'#833c2d');box(-8,6,17,1,gold);oval(1,7,3,2,gold);box(0,6,3,2,magic)
  c.translate(R(sin(u*.51)),0)
  oval(0,-21,12,13,ink);oval(0,-21,11,12,hair)
  if(id===5){for(let j=0;j<10;j++)box(3,-40+j,j+1,1,hair);oval(8,-18,9,5,skin);box(7,-17,9,2,ink);for(let j=8;j<16;j+=2)box(j,-17,1,1,'white')}
  else{
   oval(1,-19,8,9,id===7?ink:skin)
   if(id===9){oval(1,-26,9,7,skin);oval(1,-12,9,9,hair);for(let j=-5;j<8;j+=3)line(j,-12,j+sin(j+u),-2-Math.abs(j),gold)}
   else for(let j=-10;j<=9;j+=3){
    let h=id===8||id===4?4+5*sin(j+u):0
    line(j,-27,j+5*sin(j+u),-32-h,hair,3);line(j,-28,j+4*sin(j+u),-31-h,'#ffffff50');line(j,-27,j-2,-25+sin(j)*3,hair,3)
   }
   if(id<3||id===6)for(let j=-9;j<=9;j+=3)box(j,-29-Math.abs(j)/3,2,5,gold)
   if(id===7){line(-8,-21,1,-29,gold);line(1,-29,10,-21,gold);line(-4,-17,1,-12,'#948696');line(6,-17,1,-12,'#948696')}
   if(id!==7)box(2,-14,3,1,'#883d43')
  }
  for(let j of [-3,5]){
   if(id===9)oval(j,-20,4,3,gold)
   box(j-1,-21,4,1,ink)
   if((t+id*.43)%3>.14){box(j-1,-20,4,2,'white');box(j,-20,2,2,id===7?gold:ink)}
  }
  c.restore()
 }

 function card(x,y,id,z){
  c.save();c.translate(R(x),R(y));c.scale(z,z)
  box(-34,-47,68,94,ink);box(-32,-45,64,90,gold);box(-31,-44,62,88,'#261936')
  actor(id,0,1,1);label(cast[id][0],0,35,1);c.restore()
 }
 let war=a>=4&&a<=6,room=a===0||a===9||a===12||a===10&&t<3
 c.save();c.imageSmoothingEnabled=false
 let g=c.createLinearGradient(0,0,0,200)
 g.addColorStop(0,'#090e30');g.addColorStop(.52,war?'#862c43':'#514484');g.addColorStop(1,war?'#ff8b38':'#ffb575')
 box(0,0,480,270,g)
 for(let i=1;i<230;i++)box(rand(i)*480,rand(-i+.3)*155,1,1,sin(i+t*3)>.4?gold:'#fff8')
 glow(325,76,108,'#ffb76499');oval(325,76,32,32,'#fff2bb')
 if(war)oval(320+t,72,30,30,ink)
 for(let i=0;i<36;i++)oval((i*97+t*(3+i%3))%590-55,45+rand(i)*100,15+i,2+i%6,'#ffd7bc22')
 for(let j=0;j<3;j++)for(let x=0;x<480;x++){
  let h=145+j*18+18*sin((x+t*j*3)*.035+j)+7*cos(x*.09+j)+rand(x)*4
  box(x,h,1,135,['#614874','#423862','#202043'][j])
 }
 if([1,2,4,5,6,7,10].includes(a)){
  drawVillage(c,{x0:-15,x1:520,base:195,temps:t})
  drawCastle(c,{x:135+R(14*sin(t*.24)),base:194,temps:t,ruine:war?.7:0})
  if(war)box(0,90,480,108,'#420c2899')
  for(let i=0;i<7;i++){
   let x=(t*18+i*17)%540-30,y=72+i*3+sin(t+i)*4
   for(let d of [-1,1])line(x,y,x+d*4,y+3*sin(t*8+i),ink)
  }
 }
 box(0,197,480,80,'#191933')
 for(let j=0;j<430;j++){
  let x=rand(j)*480+6*sin(t*2+j)
  box(x,197+rand(j+1)*74,3+j%19,1,Math.abs(x-325)<30+20*sin(j+t)?gold:'#515083')
 }
 if(room){
  drawTavernWall(c,{x0:0,x1:480,y0:0,solY:210})
  for(let x=16;x<480;x+=110){box(x,0,12,212,'#3b1e29');drawTavernWindow(c,x+26,30,54,76)}
  drawFireplace(c,{x:365,solY:167,temps:t})
  box(0,0,480,230,'#13091d88');glow(390,144,90,'#ff710099')
  if(a===0)actor(2,240,136,3)
  else if(a!==12){actor(9,113,143,2);actor(7,350,137,2,-1)}
  for(let i=0;i<7;i++){box(0,165+i*16,480,16,'#472333');box(0,165+i*16,480,2,'#9b5136')}
  for(let x of [54,426]){drawCandle(c,x,181,t,2);glow(x,151,47,'#ffa33288')}
  if(!a){
   for(let w of [-78,78,78*cos(t*2)]){
    for(let j=0;j<Math.abs(w);j++){
     let y=166-7*sin(Math.PI*j/Math.abs(w))
     box(240+j*Math.sign(w),y,1,43,'#c77d45');box(240+j*Math.sign(w),y,1,39,'#ffedbc')
     if(j>6&&j<Math.abs(w)-5)for(let k=1;k<6;k++)box(240+j*Math.sign(w),y+k*6,1,1,'#b67b50')
    }
   }
   glow(240,166,64,'#ffd97499')
  }else if(a!==12)for(let i=0;i<4;i++){let f=Math.min(1,Math.max(0,t-i*.58));card(455-(304-i*58)*f,182-36*sin(f*Math.PI),i,.63)}
 }
 if(a===1&&t>2)label('AETHERIA',240,45,4)
 if(a===2&&t>3){
  let forest=t>6.3
  box(0,193,480,80,forest?'#183538':'#cfdeef')
  for(let i=0;i<13;i++){
   let x=i*44-40-(t*8)%44
   if(x>150&&x<320)continue
   if(forest)drawOak(c,x,211,102+R(rand(i)*76),i+1)
   else drawPine(c,x,208,55+R(rand(i)*60),i+1)
  }
  if(forest)for(let y=0;y<77;y++)box(218-y,193+y,32+y*2,1,'#946144')
  for(let i=0;i<5;i++)drawTinyPerson(c,R(175+t*7-i*17),209,'p',t,i,1,2)
  if(!forest)for(let i=0;i<160;i++)box(rand(i)*480+sin(t+i)*6,(i*31+t*26)%270,2,2,'white')
 }
 if(a===10&&t>=3){
  const scene=t<7.9?drawVillageScene:t<11.8?drawAcademyScene:drawPalaceScene
  scene(c,{W:480,H:270,temps:t})
  for(let j=0;j<3;j++)card(203+j*37,153+3*sin(j+t*3),j+4,.48)
 }
 if(a===9&&t>14)label('SPELLAHO',240,63,3)
 if(a===3||a===4){
  let pair=a===3?Math.min(2,F(t/6))*2:t<9.6?4:t<11.6?0:2
  for(let d of [-1,1]){
   let id=pair+(d===1?1:0),x=240+d*(118+7*cos(t))
   actor(id,x,132,2,-d);label(cast[id][0],x,39)
   if(war)for(let j=0;j<90;j++){
    let l=(j+t*60)%90
    box(x-d*(38+l),105+sin(l*.13+t*6)*8+rand(j)*11,4,3,cast[id][3])
   }
  }
  if(war){glow(240,111,70+14*sin(t*7),'#fff2bb');sigil(240,111,22,gold)}
 }
 if(a===5||a===6&&t<4.7){
  for(let j=0;j<5;j++){
   let x=52+j*92+9*sin(t+j),y=188-R(Math.min(1,t/4)*34)
   glow(x,y,44,'#cf4bff99')
   for(let i=0;i<48;i++){
    let w=6+i*.29
    box(x-w+sin(i*.1+t*3)*4,y+i,2*w,1,ink)
   }
   for(let d of [-1,1]){
    line(x+d*5,y+5,x+d*14,y-11,ink,3)
    box(x+d*4,y+7,3,2,'#ff616a')
   }
  }
 }
 if(a===6&&t>=4.7){
  let x=365-t*12,y=83+10*sin(t*2)
  for(let i=0;i<100;i++){
   let h=y+20*sin(i*.04)+i*.25
   box(x+i,h,2,24-i*.22,ink)
   if(i<65){let w=R(65*sin(i*.049)*cos(t*3));box(x+i,h,2,-w,'#381833');line(x+i,h-w,x+i,h-w+2,'#ee6347')}
  }
  oval(x,y,21,11,ink);box(x-12,y-4,6,2,gold);line(x,y-6,x+24,y-25,ink,4)
  if(a===6&&t>3)for(let j=0;j<140;j++)box(x-j,y+5+j*.7+rand(j)*j*.28+sin(t*12+j)*3,6,5,j%3?gold:'#ff5324')
 }
 if(a===7){
  let id=t<3.8?null:t<8.2?6:t<12.6?7:t<16.9?8:9
  if(!id)for(let i=0;i<4;i++)actor(i+6,107+i*87,151,1,i<2?1:-1)
  else{actor(id,295+10*sin(t),151,3,-1);label(cast[id][0],115,110)}
 }
 if(a===7&&t>=3.8&&t<8.2){
  for(let i=0;i<12;i++){
   let x=i*43,h=R(Math.min(1,(t-3.8)/2)*(36+rand(i)*35))
   line(x,238,x,238-h,'#62b164',2)
   oval(x-4,244-h,5,2,'#7fda84');oval(x,238-h,4,4,'#ff8b89');oval(x,238-h,2,2,gold)
  }
 }
 if([8,11,12,13].includes(a)){
  sigil(240,116,85+5*sin(t),gold);glow(240,115,126,'#844be677')
  if(a===13){box(85,85,310,64,ink);label('SPELLAHO',240,99,5);label('LES LEGENDES D AETHERIA',240,164,1)}
  else if(a===12)card(240,116+4*sin(t),2,Math.min(1.7,.6+t*.15))
  else for(let j=-1;j<=1;j++)card(240+115*j,114+6*sin(j+t*2),a===8?(7+j):(F(t/4)+j+11)%10,j?1.18:1.6)
 }
 for(let i=0;i<74;i++)box(rand(i)*480+7*sin(t+i),270-(i*41+t*(7+i%9))%270,i%2+1,2,war?'#ff9042':'#ffeca994')
 drawVignette(c,480,270,.46);c.restore()
}
