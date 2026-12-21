// Coordonnées dans les dix sprites source. Les pivots suivent épaule, coude, prise.
const names='Aldia Nilith Rena Bhaal Ulgod Umi Marinehote Connor Daemon Dyklanne'.split(' ')
const joints=[
 [[149,94],[168,118],[187,86],'M139 82L158 83L166 103L174 90L161 68L174 39L214 38L221 79L194 100L179 131L161 132L140 111Z','#cd8156'],
 [[80,80],[70,109],[55,69],'M91 72L80 108L64 122L53 114L41 87L21 48L30 15L86 13L91 53L64 74L69 89L73 68Z','#e7b899'],
 [[71,89],[58,120],[43,86],'M78 77L66 130L48 132L34 97L4 75L0 0H63L59 63L49 80L55 103L64 74Z','#936734'],
 [[129,75],[136,115],[139,154],'M120 67L138 67L148 114L152 175L129 177L126 118Z','#17151d'],
 [[142,76],[168,110],[193,87],'M128 64L154 56L166 96L176 83L166 52L183 12H216V104L173 129L153 119Z','#8d3923'],
 [[134,78],[145,117],[142,170],'M117 65L147 60L161 112L154 192L121 191L130 120Z','#303b72'],
 [[145,93],[158,141],[179,191],'M132 83L152 77L172 136L201 205L171 212L146 151Z','#713720'],
 [[177,89],[196,130],[198,175],'M162 85L187 78L210 121L217 179L206 197L181 191L182 136Z','#56132a'],
 [[62,87],[49,129],[51,184],'M39 64L68 62L82 81L64 135L66 211L31 211L29 149Z','#191421'],
 [[210,87],[225,93],[184,47],'M133 10L177 9L214 34L245 66L257 103L228 130L189 98L176 80L150 98L130 58Z','#54222a']
]
export const models=[]
let loading
function layer(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d')
}
function assemble(img,id){
 const w=img.naturalWidth,h=img.naturalHeight
 const [shoulder,elbow,hand,outline,back]=joints[id]
 const arm=new Path2D(outline)
 const trunk=layer(w,h),upper=layer(w,h),lower=layer(w,h)
 trunk.drawImage(img,0,0)
 trunk.globalCompositeOperation='source-atop'
 trunk.fillStyle=back;trunk.fill(arm)
 // La partie dégagée au-delà du manteau doit rester transparente.
 if([0,1,2,4,8].includes(id)){
  trunk.globalCompositeOperation='destination-out'
  trunk.clip(arm)
  const [x,y,W,H]=({0:[163,0,66,100],1:[0,0,84,71],2:[0,0,61,72],4:[153,0,65,123],8:[0,102,64,110]})[id]
  trunk.fillRect(x,y,W,H)
 }
 const [ex,ey]=elbow
 for(const part of [upper,lower]){
  part.clip(arm)
  if(id!==9){
   const raised=[0,1,2,4].includes(id)
   const sign=raised?Math.sign(hand[0]-ex):1
   part.beginPath()
   if(raised)part.rect(ex+sign*(part===upper?4:-4),0,sign*(part===upper?-w:w),h)
   else part.rect(0,ey+(part===upper?5:-5),w,part===upper?-h:h)
   part.clip()
  }else if(part===upper)continue
  part.drawImage(img,0,0)
 }
 // Bottes séparées à partir des genoux. Une doublure sombre reste derrière les jambes.
 const legs=[]
 const knees={4:[[70,230],[156,231]],5:[[53,232],[126,232]],7:[[95,239],[163,239]],8:[[73,260],[148,260]],9:[[70,280],[179,280]]}[id]
 if(knees){
   trunk.resetTransform()
   for(const [x,y] of knees){
     const foot=layer(w,h), side=x<w/2?-1:1
     const width=id===9?39:24
     foot.beginPath()
     foot.moveTo(x-width,y);foot.lineTo(x+width,y)
     foot.lineTo(x+width+side*16,h);foot.lineTo(x-width+side*16,h)
     foot.closePath();foot.clip();foot.drawImage(img,0,0)
     legs.push({x,y,side,canvas:foot.canvas,width})
   }
 }
 return {canvas:img,w,h,legs,trunk:trunk.canvas,upper:upper.canvas,lower:lower.canvas,shoulder,elbow,hand}
}
export function loadModels(){
 if(!loading)loading=Promise.all(names.map(async(name,id)=>{
  const im=new Image()
  im.src=new URL([0,5,7].includes(id)?'./'+name+'.png':'../../Images/'+(id<6?'Dieux/':'Heros/')+name+(id>=8?'.webp':'.png'),import.meta.url).href
  await im.decode()
  models[id]=assemble(im,id)
 })).catch(e=>{loading=null;console.warn('Modèle indisponible',e)})
 return loading
}
function rotate(c,[x,y],a){c.translate(x,y);c.rotate(a);c.translate(-x,-y)}
export function drawRig(c,m,id,t,w,h,hit,step){
 const u=t*2.7+id, breath=Math.sin(u), stride=step*Math.sin(t*11+id)
 const sign=[1,-1,-1,1,1,1,1,1,-1,-1][id]
 const swing=id===9?.085*breath:-sign*(.026*breath+hit*(id===7||id===8?.55:.16)+stride*.14)
 const bend=id===9?0:-sign*(.032*Math.sin(u+.6)+hit*.31)
 c.save()
 c.translate(-w/2,-h)
 c.scale(w/m.w,h/m.h)
 c.translate(0,m.h);c.scale(1,1+.005*breath);c.translate(0,-m.h)
 if(m.legs.length && (step||hit)){
  c.save()
  const mask=new Path2D()
  mask.rect(0,0,m.w,m.h)
  for(const {x,y,width:r,side} of m.legs){
   mask.moveTo(x-r,y);mask.lineTo(x+r,y)
   mask.lineTo(x+r+side*16,m.h);mask.lineTo(x-r+side*16,m.h);mask.closePath()
  }
  c.clip(mask,'evenodd');c.drawImage(m.trunk,0,0);c.restore()
  for(const leg of m.legs){
   c.save()
   const bend=stride*leg.side*.21+hit*.065*leg.side
   rotate(c,[leg.x,leg.y],bend)
   c.drawImage(leg.canvas,0,-Math.max(0,stride*leg.side)*5)
   c.restore()
  }
 }else c.drawImage(m.trunk,0,0)
 rotate(c,m.shoulder,swing);c.drawImage(m.upper,0,0)
 rotate(c,m.elbow,bend);c.drawImage(m.lower,0,0)
 const pt=c.getTransform().transformPoint(new DOMPoint(...(id===2?[36,36]:id===0?[191,69]:id===4?[194,61]:m.hand)))
 c.restore()
 return c.getTransform().inverse().transformPoint(pt)
}