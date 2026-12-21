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
 // Tous les sommets sont exprimés en pixels locaux, autour du bassin.
 function poly(col,...p){
  let ys=p.filter((_,i)=>i%2)
  for(let y=Math.min(...ys);y<Math.max(...ys);y++){
   let hits=[]
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    if((p[i+1]>y)!==(p[j+1]>y))hits.push(p[i]+(y-p[i+1])*(p[j]-p[i])/(p[j+1]-p[i+1]))
   }
   hits.sort((a,b)=>a-b)
   for(let j=0;j<hits.length;j+=2)box(hits[j],y,hits[j+1]-hits[j]+1,1,col)
  }
 }
 function actor(id,x,y,z=2,dir=1,step=0,hit=0,dodge=0){
  const [,hair,robe,magic]=cast[id],u=t*2.7+id,k=sin(u),dwarf=id===9,hood=id===7,shark=id===5
  const flesh=id===6?'#ad5940':shark?'#6581ac':id===8?'#d67941':id===3?'#cfbdc1':'#eca471'
  const shine=shark?'#d4ebed':id===6?'#ec9c69':id===3?'#fff5ee':'#ffdfaa'
  const dark='#29192c',bronze='#9b4e27',metal='#47516b',silk=id===3?'#49344c':hood?'#db3930':dwarf?'#9c572c':'#fff9df'
  c.save();c.translate(R(x),R(y));c.scale(dir*z,z)
  const stride=sin(t*12)*step,bob=R(k+2*Math.abs(stride)-5*dodge)
  const hip=dwarf?8:0
  function limb(x,y,X,Y,r,col,light){
   for(let i=0;i<3;i++){
    let w=r-i
    if(w<1)break
    let fill=[ink,col,light][i]
    line(x-w,y-w-i*.6,X-w,Y-w-i*.6,fill,2*w)
   }
  }
  if(id<6){glow(0,-18,42,magic+'77');sigil(0,-19,23,magic)}
  // Manteau à plis, ourlet au vent
  for(let j=0;j<47;j++){
   let edge=-8-j*(.34+step*.25)-j*.13*sin(j*.19-u),width=15+j*.24
   box(edge,j-16-bob,width,1,ink)
   for(let l=0;l<4;l++)box(edge+1+l*width/4,j-16-bob,width/5,1,l%2?dark:hood?hair:id===2?'#165145':'#38243d')
   box(edge+2,j-16-bob,1,1,bronze)
  }
  for(let s of [-1,1]){
   let foot=s*(8+10*stride+6*hit+4*dodge),fy=32-Math.max(0,s*cos(t*12))*step*10
   let knee=foot*.66+3+5*Math.abs(stride)+5*dodge,ky=(hip+fy)/2-bob*.4
   limb(s*5,hip-bob,knee,ky,5,dark,id===8?'#473544':metal)
   limb(knee,ky,foot,fy-2,4,ink,dark)
   oval(knee,ky,4,3,bronze);box(knee-2,ky-2,5,1,gold)
   line(knee+1,ky+2,foot+1,fy-3,'#93725d')
   box(foot-4,fy-2,11,5,ink);box(foot-3,fy-2,7,2,metal);box(foot-4,fy+1,11,1,bronze)
  }
  c.translate(0,hip-bob)
  let lean=R(5*hit+step*2-dodge*6)
  if(id<4||id===6){
   for(let j=0;j<32;j++){
    let w=7+j*.39+sin(u+j*.14)*j*.09
    box(-w,j,w*2,1,ink)
    for(let i=-3;i<=3;i++)box(w*i/4-w/8,j,w/4,1,[dark,robe,bronze,robe,silk,robe,dark][i+3])
    box(-w+2,j,1,1,gold);box(w-3,j,1,1,gold)
    if(j===29)box(-w,j,w*2,1,gold)
   }
  }
  c.translate(lean,0)
  if([0,1,2,3,6].includes(id)){
   for(let j=0;j<48;j++)for(let d of [-1,1]){
    let v=d*(8+j*.14)-j*(.12+step*.2)+sin(j*.37-u)*j*.072
    if(id===6)v+=sin(j*1.6)*1.6
    box(v-5,j-29,10,1,ink);box(v-4,j-29,8,1,hair)
    box(v-3,j-29,1,1,'#ffffff70');box(v+1,j-29,2,1,'#21072775')
   }
  }
  let suit=id===8?flesh:hood||dwarf?metal:robe
  for(let j=-17;j<=4;j++){
   let w=R(6+Math.max(0,12-Math.abs(j+12))*.29+(dwarf?3:0))
   box(-w-1,j,w*2+2,1,ink);box(-w,j,w*2,1,suit)
   box(-w,j,w*.68,1,'#270e3266');box(w-3,j,2,1,'#ffffff55')
   if(id===8&&j%4===0)box(-4,j,7,1,'#853b30')
  }
  if(id===8){line(-7,-16,3,-4,'#963533');line(-4,-14,-8,-9,ink,2);line(1,-10,1,-1,bronze)}
  else for(let j=0;j<3;j++){line(-8,-15+j*3,0,-8+j*3,bronze);line(0,-8+j*3,8,-14+j*3,gold)}
  box(-9,0,18,4,dark);box(-9,0,18,1,gold);oval(1,2,3,2,gold);box(0,1,3,2,magic)
  for(let s of [-1,1]){
   let reach=s>0?hit:0
   let hand=s*(13+10*reach)+stride*s*5,hy=s<0?3+sin(u):dwarf?-9+7*cos(u):id<7?-8+3*k-6*hit:1-14*hit
   let elbow=s*(12+4*reach),ey=-4-4*reach
   let sleeve=id===8&&s>0?flesh:hood||dwarf||id===8?metal:robe
   limb(8*s,-13,elbow,ey,4,dark,sleeve);limb(elbow,ey,hand,hy,3,bronze,sleeve)
   oval(9*s,-13,5,4,ink);oval(9*s,-14,4,3,sleeve);box(9*s-3,-16,6,1,gold)
   if(s<0&&id===8)oval(-9,-14,2,2,'#3266a0')
   if(s>0){
    if(dwarf){
     box(hand-3,hy-6,9,10,bronze);box(hand-2,hy-5,2,7,gold)
     for(let j=0;j<3;j++)oval(hand+j*3-2,hy-6,2,1,'#fff2bb')
     box(hand-3,hy+2,9,1,gold)
    }else if(hood||id===8){
     let angle=-1.38+hit*1.52,dx=cos(angle),dy=sin(angle)
     for(let i=0;i<32;i++){
      let w=i>28?1:2
      box(hand+dx*i-w,hy+dy*i-w,w*2,w*2,'#54759c')
      box(hand+dx*i,hy+dy*i,1,2,'#efffff')
     }
     line(hand+dx*4-dy*5,hy+dy*4+dx*5,hand+dx*4+dy*5,hy+dy*4-dx*5,gold,2)
    }else if(id===1){
     for(let j=0;j<9;j++)line(hand,hy,hand+13*cos(j*.24-2),hy+13*sin(j*.24-2),j%2?gold:'#fff5da',2)
    }else{
     if(id===2){box(hand,hy-15,2,45,bronze);box(hand,hy-15,1,45,gold)}
     glow(hand,hy-11,13,magic);oval(hand,hy-11,4,4,gold);oval(hand,hy-11,3,3,id===2?'#ae51f5':magic)
     for(let j=0;j<12;j++)box(hand+5*sin(j+u),hy-8-(j*5+t*18)%14,1,2,'#fff9ce')
    }
   }
   oval(hand,hy,2,2,flesh);box(hand,hy-1,2,1,shine)
  }
  c.translate(R(k*.65),-25)
  oval(0,0,9,11,ink);oval(0,-1,8,10,hair)
  if(shark){
   poly(hair,-6,-5,-11,-16,2,-9,6,-3)
   oval(5,1,10,5,flesh);oval(6,4,8,2,shine);box(5,3,10,1,ink)
   for(let j=5;j<14;j+=2)box(j,3,1,1,'white')
  }else{
   oval(1,1,6,8,hood?ink:flesh)
   if(!hood){oval(3,2,4,6,shine);box(3,3,2,1,bronze);box(2,5,3,1,'#963d3c')}
   if(dwarf){
    oval(0,-6,7,5,flesh);oval(2,8,8,8,hair)
    for(let j=-5;j<8;j+=3)line(j,6,j+sin(j+u),17-Math.abs(j),gold)
    oval(2,4,3,2,flesh)
   }else if(hood){
    poly(hair,-11,7,-8,-7,0,-14,9,-6,11,7,1,-6)
    for(let s of [-1,1]){line(s*9,2,1,-7,gold);line(s*5,2,1,8,metal)}
    for(let i=-2;i<5;i+=2)box(i,3,1,3,'#848695')
   }else{
    for(let i=-8;i<8;i+=3){
     let h=id===8||id===4?6+sin(i+u)*3:0
     poly(hair,i-3,-4,i+sin(i+u)*3,-11-h,i+4,-6,i-1,-1)
     line(i,-5,i+sin(i+u)*2,-9-h,'#ffffff65')
    }
    if(id<3||id===6)for(let j=-7;j<=7;j+=2)line(j,-5,j+Math.sign(j)*2,-8-Math.abs(j)*.34,gold)
    if(id<3)box(1,-6,2,2,id===2?'#9949ea':magic)
   }
  }
  for(let j of shark?[4]:[-2,5]){
   if(dwarf)oval(j,0,3,2,gold)
   line(j-2,-2,j+1,-1,ink)
   if((t+id*.43)%3>.12){box(j-1,0,3,2,'white');box(j,0,2,2,hood?gold:ink)}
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
  if(a===0)actor(2,240,146,3)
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
 function wave(power){
  for(let i=0;i<255;i++){
   let x=480-i,y=192-power*(55+45*sin(i*.018)+53*Math.exp(-((i-209)**2)/560))+sin(i*.1+t*5)*4
   box(x,y,1,218-y,'#135587')
   for(let j=0;j<4;j++)box(x,y+j*7+sin(t*3+i*.06)*j,1,4-j,['#e2ffff','#4ed4ec','#2184ae','#43aec5'][j])
  }
 }
 function grove(loss){
  for(let i=0;i<9;i++){
   let x=i*56+18,h=Math.max(0,Math.min(1,(t-11.6)*2-i*.09))*125
   if(h<4)continue
   let dead=x>480-loss
   line(x,194,x,194-h,'#3a2234',5)
   for(let j=0;j<8;j++){
    let v=x+sin(j*4)*h*.26,y=194-h+j*6
    line(x,y+21,v,y,dead?ink:'#804036',2)
    if(!dead)oval(v+sin(uTime+j)*2,y,16,10,j%2?'#217354':'#74ac52')
    else box(v+sin(t+j)*8,y+35*(t+j*.2)%55,3,2,'#de944d')
   }
  }
 }
 const uTime=t*3
 if(a===3||a===4){
  let pair=a===3?Math.min(2,F(t/6))*2:t<9.6?4:t<11.6?0:2
  let pulse=Math.pow(Math.max(0,sin(t*3.4)),4),center=240+26*sin(t*2)
  if(war){
   if(pair===2)grove(Math.min(410,Math.max(0,t-13)*125))
   if(pair===4){
    for(let i=0;i<90;i++){
     let x=rand(i)*216,h=12+rand(i+9)*52
     let y=193-(t*67+i*13)%h
     let X=x+sin(i+t*6)*4
     poly('#bd3528',x-6,194,X,y,x+8,194)
     poly('#ff9923',x-3,194,X,y+5,x+4,194)
     box(X,y-4,2,2,gold)
    }
    wave(Math.min(1,t*.65)*(.8+.2*sin(t*3)))
    for(let j=0;j<6;j++)for(let i=0;i<54;i++)box(100+i*2+sin(j+i*.6)*4,197+i*j*.19,3,2,i%5?gold:'#fa5425')
   }
   for(let i=0;i<10;i++)drawTinyPerson(c,R((i*48+t*38)%480),205,'p',t,i,1,1)
  }
  for(let d of [-1,1]){
   let id=pair+(d===1?1:0),x=240+d*(118+7*cos(t)-pulse*11)
   actor(id,x,132,2,-d,0,war?.5+.5*sin(t*3.4):0)
   label(cast[id][0],x,23)
   if(war)for(let j=0;j<100;j++){
    let f=(j+t*64)%100/100,l=x-d*34
    let y=99+sin(f*13+t*6)*8+rand(j)*11
    box(l+(center-l)*f,y,4,4,cast[id][3])
    box(l+(center-l)*f,y+4,2,1,'#fffada')
   }
  }
  if(war){
   glow(center,106,42+pulse*55,'#fff2bb');sigil(center,106,16+pulse*20,gold)
   for(let j=0;j<25;j++)box(center+cos(j)*pulse*62,106+sin(j)*pulse*58,2,2,gold)
  }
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
  let x=365-t*12,y=97+10*sin(t*2)
  for(let i=0;i<100;i++){
   let h=y+20*sin(i*.04)+i*.25
   box(x+i,h,2,24-i*.22,ink)
   if(i<65){let w=R(65*sin(i*.049)*cos(t*3));box(x+i,h,2,-w,'#381833');line(x+i,h-w,x+i,h-w+2,'#ee6347')}
  }
  oval(x,y,21,11,ink);box(x-12,y-4,6,2,gold);line(x,y-6,x+24,y-25,ink,4)
  let flap=.22+.76*cos(t*3)
  for(let j=0;j<6;j++){
   let v=x+12+j*11,h=y-5+sin(j*.5)*7
   poly('#982d32',v,h+10,v+6,h-12,v+9,h+9)
   line(v+5,h-9,v+8,h+3,'#ec7742')
  }
  for(let j=0;j<4;j++){
   let end=x+67+j*14,tip=y+5-(74-j*15)*flap
   poly(j%2?'#752138':'#9b343a',x+30,y+14,x+59,y-38*flap,end,tip,end+14,tip+17*flap)
   line(x+30,y+14,end,tip,'#30152b',3)
   line(x+30,y+13,end,tip,'#e07748')
  }
  poly('#5a1d35',x-24,y-6,x-6,y-15,x+19,y-22,x+10,y-6,x+22,y+6,x-18,y+13)
  line(x-22,y-5,x+6,y-12,'#ec7440',2)
  box(x-15,y-4,9,3,gold);box(x-12,y-4,2,3,ink)
  line(x-23,y+5,x-6,y+4,ink,4)
  for(let i=0;i<5;i++)box(x-22+i*3,y+5,1,3,'#ffecb6')
  let reach=R(144*Math.max(0,Math.min(1,1.1+sin(t*2))))
  for(let j=0;j<reach;j++){
   let v=x-21-j,h=y+8+j*.7+sin(t*10+j*.2)*j*.04
   box(v,h,4,4+j*.21,'#ef4d25');box(v,h+2,3,2+j*.13,gold)
   if(j%2)box(v,h+rand(j)*j*.25,2,4,'#fff8cd')
  }
  glow(x-22,y+7,reach*.24+1,'#ff974399')
 }
 if(a===7){
  const metal="#8797be"
  let id=t<3.8?null:t<8.2?6:t<12.6?7:t<16.9?8:9
  if(id===6){
   box(0,193,480,80,'#163737')
   for(let j=0;j<7;j++){
    let x=j*82-10
    box(x-6,32,12,164,'#352438')
    for(let i=0;i<16;i++){
     let X=x+sin(i*4+j)*46+3*sin(t+i),Y=33+rand(i+j)*56
     line(x,125,X,Y,'#45283b',4)
     oval(X,Y,27,17,['#133735','#245247','#397356'][i%3])
     oval(X-4,Y-10,19,6,'#62874b')
    }
   }
   for(let i=0;i<64;i++){
    let x=rand(i)*480+sin(t+i)*10,y=64+rand(i+9)*144+cos(t*2+i)*6
    glow(x,y,6,'#ebff8066');box(x,y,2,1,'#fffa98')
   }
  }else if(id===7){
   drawPalaceScene(c,{W:480,H:270,temps:t})
   box(0,0,480,270,'#190e30ac')
   for(let x of [49,409]){
    for(let i=0;i<128;i++)box(x+sin(i*.055+t*2)*4,i,28,1,'#871637')
    sigil(x+14,60,11,gold)
   }
  }else if(id===8){
   box(0,0,480,270,'#20153199')
   for(let i=0;i<36;i++){
    let x=i*14,y=196+sin(i)*10
    box(x,y,11,45,ink);oval(x+5,R(y),5,6,ink);box(x+5,y,1,7,metal);box(x+3,y+2,5,1,metal)
    let v=(i*35+t*32)%80
    glow(x,y-v,9,'#94d4ff55');box(x,y-v,1,3,'#cef7ff')
   }
  }else if(id===9){
   drawTavernWall(c,{x0:0,x1:480,y0:0,solY:230})
   drawFireplace(c,{x:79,solY:182,temps:t})
   for(let i=0;i<22;i++)box(102+sin(i+t)*16,160-(i*11+t*26)%65,1,2,gold)
   glow(112,151,108,'#ff89287a')
  }
  if(id){
   const bronze="#9b4e27"
   box(28,92,174,42,'#120d21db');box(28,92,174,1,bronze);box(28,133,174,1,bronze)
   glow(290,122,116,cast[id][3]+'55')
  }
  if(!id)for(let i=0;i<4;i++)actor(i+6,78+i*87+t*13,151,1,1,1)
  else{actor(id,346+8*sin(t),148,3,-1,0,id===7||id===8?Math.max(0,sin(t*4)):0);label(cast[id][0],115,110)}
 }
 if(a===7&&t>=3.8&&t<8.2){
  for(let i=0;i<12;i++){
   let x=i*43,h=R(Math.min(1,(t-3.8)/2)*(36+rand(i)*35))
   line(x,238,x,238-h,'#62b164',2)
   oval(x-4,244-h,5,2,'#7fda84');oval(x,238-h,4,4,'#ff8b89');oval(x,238-h,2,2,gold)
  }
 }
 if(a===8){
  // Approche, feinte, parade, riposte et conversion du duel en cartes.
  let f=Math.min(1,t/2.5),phase=(t-2.5+12)%3
  const beat=(p,w)=>Math.max(0,1-Math.abs(phase-p)/w)
  let A=beat(.78,.45),B=beat(1.94,.39),run=f<1?1:0
  box(0,191,480,80,'#20192d')
  for(let i=0;i<130;i++)box(rand(i)*480,195+rand(i+8)*70,3+i%21,1,'#68404b')
  let L=46+f*128+14*A-5*B,H=434-f*128-14*B+5*A
  // Les deux lames se croisent lors de la parade.
  let clash=Math.max(A,B)
  let guard=clash*.63
  for(let x of [L,H])oval(x,202,36,4,ink)
  actor(7,L,134,2,1,run,Math.max(A,guard),B*.4)
  actor(8,H,134,2,-1,run,Math.max(B,guard),A*.4)
  let impact=f<1?0:Math.max(beat(.78,.13),beat(1.94,.13))
  if(impact){
   glow(240,110,80*impact,'#fff7dd')
   for(let i=0;i<28;i++)line(240,110,240+cos(i)*impact*(30+i),110+sin(i)*impact*35,i%2?gold:'#fff')
  }
  if(t>9){
   c.globalAlpha=Math.min(1,(t-9)/2);box(0,0,480,270,'#100d25cf')
   for(let j=0;j<4;j++)card(93+j*98,110+Math.max(0,11+j*.32-t)*112+sin(j+t*2)*4,6+j,1.3)
   c.globalAlpha=1
  }
 }
 if([11,12,13].includes(a)){
  sigil(240,116,85+5*sin(t),gold);glow(240,115,126,'#844be677')
  if(a===13){box(85,85,310,64,ink);label('SPELLAHO',240,99,5);label('LES LEGENDES D AETHERIA',240,164,1)}
  else if(a===12)card(240,116+4*sin(t),2,Math.min(1.7,.6+t*.15))
  else for(let j=-1;j<=1;j++)card(240+115*j,114+6*sin(j+t*2),a===8?(7+j):(F(t/4)+j+11)%10,j?1.18:1.6)
 }
 for(let i=0;i<74;i++)box(rand(i)*480+7*sin(t+i),270-(i*41+t*(7+i%9))%270,i%2+1,2,war?'#ff9042':'#ffeca994')
 drawVignette(c,480,270,.46);c.restore()
}
