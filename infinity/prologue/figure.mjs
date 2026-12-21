// Coordonnées anatomiques locales. Les poses partagent les mêmes articulations.
export function figure(c,id,pose){
 const {sin,cos,PI}=Math
 const npc=id>=10, dwarf=id===9||id===14, woman=[0,1,2,6,10,13].includes(id)
 const hood=id===7||id===10||id===16, armor=[7,8,9,12,14].includes(id)
 const motion=pose===1||pose===13?1:pose===2||pose===14?-1:0, atk=pose>=5?(pose-4)/8:0
 const stride=pose===13?1:pose===14?-1:0
 const ink='#160f20',sun='#fff2ae',gold='#e9aa45'
 const satin=['#544266','#aa97b7','#fff4ed','#fffefa','#d1bdd7','#82708f']
 const brass=['#43202a','#b26424','#fff5a4','#ffc950','#a15821','#57232a']
 const steel=['#101020','#343343','#9498ac','#434659','#191a29','#10101b']
 const night=['#090917','#242031','#49394a','#211929','#090919']
 const ruby=['#330d21','#77152a','#f33839','#a9162e','#410d24']
 const green=['#05242c','#07604c','#45bb68','#126143','#04212a']
 const copper=['#34121b','#873421','#ffac54','#b05325','#501b1b']
 const blue=['#0f1239','#162c86','#527eeb','#243aa5','#0b1034']
 const pale=['#542836','#b55b40','#ffe2ae','#ffcf98','#aa513e']
 const skin=id===6||id===8?['#431d27','#8c3726','#f6a15d','#dc7541','#732a23']:id===5?['#263353','#6581ab','#eff4fb','#aebbd7','#434d78']:id===3?['#331f32','#876263','#f6dad1','#c4a398','#603744']:pale
 const cloth=[satin,satin,green,night,satin,blue,copper,ruby,night,ruby,green,green,blue,blue,copper,ruby,night][id]
 const hair=[brass,satin,green,night,copper,steel,copper,night,brass,copper,copper,brass,steel,night,copper,night,steel][id]
 const jewel=['#ffab27','#ff2541','#ba51ff','#bb9353','#fc5425','#1670ec','#f5c055','#ffb43d','#238efc','#ffbe5a'][id]||'#5ddbea'
 c.scale(2,2);c.translate(55,0)
 const grad=(x,w,colors)=>{if(typeof colors==='string')return colors;let g=c.createLinearGradient(x,0,x+w,0);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function path(d,fill,edge=ink,width=.65){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
 }
 function oval(x,y,w,h,col){c.fillStyle=grad(x-w,w*2,col);c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill()}
 function stroke(d,col,w=1){path(d,null,col,w)}
 function gem(x,y,r,col=jewel){
  oval(x,y,r+1,r+1,brass);oval(x,y,r,r,col);oval(x-.4*r,y-.45*r,.32*r,.32*r,'#fffbea')
 }
 function mirror(fn){for(let side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}}
 function bone(x,y,X,Y,r,R,mat){
  c.save();c.translate(x,y);c.rotate(Math.atan2(y-Y,x-X)+PI/2)
  let l=Math.hypot(X-x,Y-y)
  path('M'+(-r)+' 0 Q0 '+(-r*1.6)+' '+r+' 0 Q'+(r+1)+' '+l*.35+' '+R+' '+l+' Q0 '+(l+R)+' '+(-R)+' '+l+'Z',grad(-r,r*2,mat))
  c.restore()
 }
 const shoulders=dwarf?21:woman?12:16
 const waist=dwarf?17:woman?7:10
 const top=dwarf?47:35, belt=dwarf?81:68,head=top-11
 // Capes, doublures et tombé des pans arrière
 mirror(s=>{
  const hem=(id===7?48:id===8?32:dwarf?23:woman?37:30)+motion*2*s
  const bottom=id===7||id===8?111:npc?108:140
  c.save();c.translate(0,top);c.scale(hem/42,(bottom-top)/100)
  path('M5 0 Q21 -4 23 25 C24 56 48 59 42 94 Q35 80 25 95 Q10 108 3 97Z',grad(3,40,id===8?night:cloth))
  for(let i=0;i<4;i++){
   c.save();c.scale(1-i*.17,1)
   stroke('M14 4 C21 45 38 62 40 87 Q30 81 23 96',i===0?gold:'#130e2677',i===0?1:2.6)
   c.restore()
  }
  c.restore()
 })
 // Bottes et jambières
 mirror(s=>{
  let x=(dwarf?16:woman?7:12)+stride*s*7
  let y=140-Math.max(0,stride*s)*6
  let knee=x*.77+stride*s*4
  let boots=armor?steel:npc?night:brass
  bone(x*.5,belt+6,knee,107,dwarf?11:7,5,armor||npc?night:skin)
  bone(knee,107,x,y-2,dwarf?8:5,3.8,boots)
  oval(knee,107,dwarf?8:5,5,boots);gem(knee,106,1.3,gold)
  c.save();c.translate(x,y)
  path('M-4 -5 L4 -5 Q6 -1 10 0 L11 4 L-5 4Z',grad(-5,15,boots))
  stroke('M-5 3H10 M-4 -5L4 -4',gold,.8)
  for(let i=0;i<3;i++)stroke('M-4 '+(-9-i*5)+'l7 2',i===0?gold:'#b99563',.7)
  c.restore()
 })
 c.translate(0,-motion-Math.abs(stride))
 // Longues mèches dessinées derrière la tête
 if([0,1,2,3,6,11].includes(id))mirror(s=>{
  for(let i=0;i<18;i++){
   let len=(id===6?64:id===3?96:81)-i*1.35+sin(i*7+s)*7
   let d='M4 '+head
   for(let j=1;j<=len;j+=2){
    let x=5+Math.min(j*.63,12+i*.78)+sin(j*.15+i*.38+motion*.31)*5+sin(j*(id===6?1.26:.45)+i)*1.6+motion*j*s*.04
    d+=' L'+x+' '+(head+j)
   }
   stroke(d,hair[0],3.7);stroke(d,hair[1],2.6);stroke(d,hair[i%3===0?2:3],.95)
  }
 })
 // Robes plissées, galons et drapés
 if(woman||id===3||id===4||id===5||id===15){
  mirror(s=>{
   let fabric=id===6?copper:id===3?night:npc?cloth:satin
   c.save();c.translate(0,belt)
   c.scale(1+motion*s*.045,id===4?.46:id===5?.63:npc?.72:1)
   path('M-2 0 Q14 -4 15 15 C21 40 19 51 35 68 Q29 75 20 69 Q12 76 3 72 Q9 46 -2 0',grad(0,34,fabric))
   for(let j=0;j<5;j++){
    c.save();c.scale(1-j*.16,1)
    stroke('M6 3 Q16 50 32 68',fabric[1],2.4)
    stroke('M6 3 Q16 50 32 68',fabric[2],.85)
    c.restore()
   }
   stroke('M0 0 Q14 53 4 72 Q11 76 20 69 Q29 75 35 68',gold,1.2)
   c.restore()
  })
 }
 bone(0,top+3,0,belt,shoulders-2,waist,id===4||id===8?skin:armor?steel:id===2?satin:cloth)
 if(id===8||id===4){
  mirror(()=>{oval(6,top+8,7.5,5.6,skin);for(let j=0;j<3;j++)oval(3.6,top+16+j*5,3.7,3.4,skin)})
  if(id===8){
   stroke('M-16 38 Q-4 33 -5 43 Q-7 49 -11 43 Q-12 40 -8 40 M-14 43L-6 55L-10 53L-5 64',ink,2)
   stroke('M12 38L-3 56 M0 40L9 52','#a83330',1)
  }
 }
 if(id===4||id===5||woman||id===3){
  for(let j=0;j<4;j++){
   let d='M'+(shoulders-j*2)+' '+(top-2)+' Q8 '+(top+17+j*5)+' -10 '+(belt-11+j*2)
   stroke(d,id===3?night[2]:id===6?copper[2]:satin[1],4)
   stroke(d,j===0?gold:id===3?night[1]:id===6?copper[3]:sun,1)
  }
 }
 if(armor&&id!==8){
  for(let j=0;j<4;j++)stroke('M-12 '+(top+8+j*4)+' Q0 '+(top+18+j*4)+' 12 '+(top+8+j*4),j%2?gold:'#86889a',1)
 }
  // Garnitures et superpositions propres à chaque costume.
 if(id===7||id===8||dwarf){
  mirror(s=>{
   let x=dwarf?16:12
   for(let j=0;j<4;j++){
    const y=83+j*5
    stroke('M2 '+y+'q8 6 16 -1','#130e1a',2)
    stroke('M3 '+y+'q8 5 14 -1','#815338',.65)
   }
   c.save();c.translate(x,109)
   path('M-6 -3L0 -8L6 -3L4 13L0 22L-4 13Z',grad(-6,12,steel),gold,.48)
   stroke('M-5 0L0 6L5 0 M-4 6L0 12L4 6 M0 -5V19',brass[1],.9)
   for(let j=0;j<3;j++)oval(0,j*6,1,1,brass)
   c.restore()
   if(id!==8){
    const material=dwarf?copper:ruby
    path('M0 '+belt+' q6 18 20 34 l-9 -4 -6 -11 -4 23Z',grad(0,20,material),'#d59836',.65)
    stroke('M1 '+(belt+3)+'l2 20 2 -4 8 15','#6d3021')
   }
  })
 }
 if(woman||id===3||id===4||id===5){
  const lining=id===2?green:id===5?blue:id===6?copper:id===3?night:satin
  if(!npc)mirror(s=>{
   const fall=id===4?103:id===5?116:140
   c.save();c.translate(0,belt+1);c.scale(id===4?.43:id===5?.66:1,(fall-belt)/70)
   path('M0 0 Q11 9 15 34 Q17 51 24 60 Q5 60 2 70 L-1 67Z',grad(0,23,id===3?night:id===6?copper:satin),brass[1],.6)
   for(let j=0;j<4;j++){
    stroke('M1 3 Q'+(j*2+4)+' 25 '+(j*5+3)+' 59',id===3?'#917459':'#a47854',.65)
   }
   path('M8 0 C19 16 11 31 24 42 Q30 52 38 55 Q28 54 22 62 Q20 42 13 40Z',grad(10,25,lining),gold,.65)
   for(let i=0;i<8;i++)oval(10+i*.91,i*4.4,1,.6,brass)
   c.restore()
  })
  if(woman&&!npc){
   mirror(s=>{
    path('M0 53 Q5 42 11 39 Q12 46 8 56 L1 65',grad(0,11,id===6?copper:satin),brass[1],.6)
    for(let i=0;i<3;i++)stroke('M0 '+(54+i*4)+'Q7 '+(54+i*3)+' 10 '+(46+i*3),brass[1],.8)
   })
   gem(0,54,1.8)
  }
  if(id===4||id===5){
   path('M10 31 Q5 53 -14 58L-11 65Q7 60 15 33Z',grad(-10,22,satin),gold)
   stroke('M11 37Q3 56 -12 61','#947d8b',.85)
  }
 }
 if(id===8||id===4){
  stroke('M-9 47Q-2 49 0 46Q3 49 10 46M0 48V63','#863623',.65)
  for(let j=0;j<3;j++)stroke('M-6 '+(51+j*5)+'q4 2 6 0q3 2 6 0','#9c492c',.75)
 }
 mirror(s=>{
  if(id===7||id===8||dwarf){
   c.save();c.translate(shoulders,top+3)
   if(id!==8||s===-1){
    path('M-8 1Q-6 -10 3 -6Q9 -5 9 4L7 9Q0 3 -8 3Z',grad(-8,17,id===7?ruby:steel),brass[1],.85)
    stroke('M-7 0Q-1 -5 8 2M-6 2Q2 -1 8 5',gold,.6)
    gem(-3,1,2.1,id===8?'#206dd0':gold)
   }
   c.restore()
  }
  for(let j=0;j<9;j++){
   let x=(shoulders-2)*j/9
   oval(x,top+4+4*cos(x*.14),.76,.85,brass)
  }
  for(let j=0;j<12;j++)oval(j*.84,belt+3+sin(j*.32)*3,.64,.76,brass)
 })
 gem(0,top+8,1.6)
 c.fillStyle=grad(-waist,waist*2,night);c.fillRect(-waist,belt-2,waist*2,5)
 for(let j=-1;j<2;j++)stroke('M'+(-waist)+' '+(belt+j*2)+'q'+waist+' 3 '+waist*2+' 0',gold,.65)

 gem(0,belt,3)
 if(id===7||dwarf||id===8){
  mirror(()=>{path('M0 '+belt+' l11 2 12 33 -9 -6Z',grad(0,22,id===7?ruby:night),gold,.85)})
 }
 // Épaules, coudes et poignets articulés
 mirror(s=>{
  let armed=id===8&&s<0,cast=(id===4||id===0)&&s>0,staff=id===2&&s<0,fan=id===1&&s<0,drink=id===9&&s>0
  let x=shoulders+3+stride*s*5+motion*1.1,y=top+43+motion*s
  if(id===7&&s>0){x=24+9*atk;y=82-20*atk}
  if(armed){x=22+atk*9;y=82-atk*22}
  if(cast||staff||fan){x=32+3*atk;y=top+6-6*atk}
  if(drink){x=13;y=42+motion*3}
  const elbow=shoulders+7+motion*.6,ey=top+20
  let mat=armed||armor&&id!==8?steel:skin
  bone(shoulders-1,top+3,elbow,ey,woman?3.6:dwarf?8:5,3.6,mat)
  bone(elbow,ey,x,y,4.2,2.4,armed?steel:id===4||id===5?brass:mat)
  if(armor||id===12||id===5){
   oval(shoulders,top+3,dwarf?9:6,5,id===7?ruby:steel)
   gem(shoulders,top+3,2,armed?'#217ed3':gold)
  }
  if(armed)gem(elbow,ey,2.8,'#239cef')
  if(!armed&&id!==7){
   c.save();c.translate(x,y)
   for(let j=0;j<4;j++)stroke('M'+(-2+j)+' 1l.5 4',skin[2],.76)
   c.restore()
  }
  if(staff){
   stroke('M34 22L30 138','#65341b',3);stroke('M34 22L30 138',gold,1.5)
   gem(34,20,6);gem(34,20,4,'#a13afc')
   for(let j=0;j<8;j++)oval(34+8*cos(j*PI/4),20+8*sin(j*PI/4),1.5,2,brass)
  }
  if(fan)for(let j=0;j<13;j++){
   let d='M32 41L'+(32+17*cos(j*.16-2.6))+' '+(41+17*sin(j*.16-2.6))
   stroke(d,brass[1],3);stroke(d,j%2?sun:'#fff5ed',1.8)
  }
  if(cast){
   if(id===0){oval(x,y-10,7,7,brass);oval(x,y-10,6,6,sun);oval(x-2,y-12,2,2,'white')}
   else for(let j=0;j<5;j++){
    const X=x+j*2-4,Y=y-18+sin(j+motion)*5
    stroke('M'+x+' '+(y-2)+' Q'+(X-6)+' '+(y-14)+' '+X+' '+Y,'#ed4b10',4)
    stroke('M'+x+' '+(y-3)+' Q'+(X-5)+' '+(y-11)+' '+X+' '+Y,sun,1.7)
   }
  }
  if(drink){
   path('M6 31L21 38L19 51L4 43Z',grad(5,16,copper),gold,1.5)
   oval(13,35,8,3,'#fff1c6')
  }
  if(id===3){
   for(let j=0;j<4;j++)stroke('M'+(x-3)+' '+(y-j*1.45)+'l6 -1',gold,.8)
  }
  if(id===12&&s>0){stroke('M24 24V142',gold,2);path('M21 25L24 9L27 25Z',grad(21,6,steel))}
  if(id===10&&s>0){oval(x,y+9,6,8,brass);oval(x,y+9,4,6,'#ffe193')}
  oval(x,y,3,4,armed||id===7?steel:skin)
 })

 oval(0,top-3,4,7,skin)
 if(id===7){
  mirror(s=>{
   path('M0 39 Q18 43 23 23 Q24 45 12 51 L0 46',grad(0,21,ruby),'#602022')
   for(let j=0;j<4;j++)stroke('M0 '+(43+j*2)+'Q16 '+(49+j*2)+' 22 '+(29+j*3),j===3?gold:'#92182a',1)
   gem(13,42,3,gold)
  })
 }
 if(id===7)mirror(()=>{
  gem(12,40,3.8,gold);gem(12,40,1.4,'#a54423')
  stroke('M2 50L4 55L1 61L6 64M5 51L8 54L7 58',gold,.65)
 })
 if(id===0){oval(0,15,14,14,brass);oval(0,15,13,13,'#ffb937')}
 if(hood){
  path('M-16 40Q-11 0 0 3Q10 7 15 40L0 48Z',grad(-16,31,cloth))
  stroke('M-13 34Q-9 13 0 9Q9 15 12 34',gold,1.3)
 }
 if(id===5){
  path('M-18 25L-6 14L3 13L12 5L10 15L13 34L-7 32Z',grad(-16,28,skin))
  path('M-18 25L1 23L-6 31Z','#eee5d9')
  stroke('M-15 25L-3 23',ink,1.3);oval(-6,20,2,1.2,gold);oval(-6,20,.7,1,ink)
  for(let i=0;i<5;i++)oval(-13+i*2,24, .65,.8,'white')
 }else{
  c.translate(0,head)
  if(!hood&&!dwarf)oval(0,-2,10,11,hair)
  if(dwarf)oval(0,-4,10,10,skin)
  path('M-8 -5 Q-2 -15 8 -6L7 4Q0 14 -7 4Z',grad(-8,16,id===7?steel:skin))
  mirror(()=>{
   stroke(woman?'M1 -2Q4 -4 6 -2':'M1 -1L6 -3',ink,woman?.7:1.13)
   if(pose!==4){
    oval(3.4,0,2.1,1,'#fff0cc');oval(3.1,0,1.05,1.1,id===7?gold:id===1?'#dd1032':ink);oval(3,-.4,.33,.32,'white')
   }else stroke('M1 0L5 0',ink,.65)
   if(dwarf){c.strokeStyle=gold;c.lineWidth=.85;c.beginPath();c.arc(4,0,3.3,0,PI*2);c.stroke()}
   if(id===7)stroke('M2 2L5 6L1 9',gold,.8)
  })
  if(id!==7){stroke('M0 0L-1 3L1 3','#874534',.6);stroke(woman?'M-2 5Q0 6 2 5':'M-2 5Q0 4 2 5',woman?'#a13441':'#6c3330',.85)}
  if(id===7){
   mirror(()=>{
    stroke('M.5 -8Q7 -5 7 -1M1 2L5 1L4 5L1 8',brass[1],1)
    stroke('M2 3L2 7M4 3L4 5',gold,.55)
   })
   stroke('M0 -7L0 8','#dab778',.8)
  }
  if(id===16){
   oval(0,0,8,10,"#b8baa7")
   for(let d of [-1,1]){oval(d*3,0,2.6,2.4,ink);oval(d*3,0,1,1,"#69fcef")}
   oval(0,3,1,1.5,ink);for(let j=-3;j<=3;j+=2)stroke("M"+j+" 5v3",ink,.7)
  }
  if(dwarf){
   for(let i=-8;i<=8;i++){
    let d='M'+i+' 4q'+(sin(i)*6)+' 5 '+(-i*.5)+' '+(29-Math.abs(i)*2)
    stroke(d,'#622027',4);stroke(d,i%2?'#b94315':'#f78425',1.8)
   }
   oval(0,3,3,2,skin)
  }else if(!hood){
   mirror(s=>{
    if(id===8){
     for(let i=0;i<10;i++){
      const x=3+i*.9,y=-10+i*1.1,tipX=x+3+sin(i*4)*3,tipY=y-7+2*cos(i*3)+motion*s
      path('M'+(x-4)+' '+y+'Q'+(x+2)+' '+(y-2)+' '+tipX+' '+tipY+'Q'+(x+2)+' '+(y+6)+' '+(x-1)+' '+(y+3),grad(x-4,9,copper),'#81340a',.6)
      stroke('M'+(x-2)+' '+(y+2)+'L'+tipX+' '+tipY,gold,.7)
     }
     stroke('M0 -9Q6 -8 3 -3','#ed8018',2.4)
    }else{
     for(let i=0;i<10;i++){
      const x=6+i*.69, start=-8+sin(i*6+s)*3
      let d='M0 '+start+'Q'+(x*.6)+' '+(start-4)+' '+x+' '+(start+4)
      let n=id===4?17:npc?8:28+Math.floor(sin(i*3+s)*7)
      for(let j=0;j<n;j++){
       let v=x+sin(j*(.24+i*.016)+i*.81+motion*.35)*2.1+j*.35+(id===6?sin(j*2.7)*1.6:0)
       d+='L'+v+' '+(start+5+j)
      }
      stroke(d,hair[0],2.7);stroke(d,hair[1],1.85);stroke(d,hair[i%2?2:3],.65)
     }
    }
   })

   mirror(s=>{
    if(id===6)stroke('M7 -6L17 -18M12 -12L12 -18','#743c22',2)
    if(id<3||id===4||id===15)for(let i=0;i<5;i++){
     stroke('M'+2*i+' -6l3 -5',gold,1.7)
     oval(2*i+1,-7,1,.6,sun)
    }
   })
   if(id===8||id===4){
    for(let i=-5;i<=5;i++){
     let x=i*1.3,dy=2*Math.sin(i+motion)
     path('M'+(x-3)+' -6L'+(x+3)+' '+(-15+dy)+'L'+(x+2)+' -5L'+(x-1)+' -2Z',grad(x-3,6,id===4?copper:brass),'#a34c1b',.5)
    }
   }
   if(id===3)stroke('M-5 -9Q8 -12 4 4L9 16','#171523',2)
   if(id<3||id===4)gem(0,-6,1.2)
   if(id===12){oval(0,-5,10,7,steel);stroke('M-9 -2H9M0 -10V4',gold,1.4)}
  }
 }
}
