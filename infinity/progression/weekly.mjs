import {period} from './heritage.mjs';
export const objectives=['Gagne avec des créatures communes uniquement','Réalise trois fusions','Gagne avec moins de 5 PV','Bats un boss sans perdre de créature','Gagne avec chacune des six divinités','Remporte le défi à pioche commune'];
export function weekly(p){
 const week=period().week;
 if(p.weekly?.week!==week)p.weekly={week,gods:[],progress:[0,0,0,0,0,0],paid:[]};
 return p.weekly;
}
export const targets=[1,3,1,1,6,1];
export function weeklyProgress(p,m,s,won){
 const w=weekly(p),v=w.progress;
 const h=p.heritage;
 for(const id of s.stats?.landIds||[])h.cards[id]=(h.cards[id]||0)+1;
 v[1]+=s.stats?.fusions||0;
 if(!won)return;
 if(s.stats?.creaturesPlayed&&!s.stats.nonCommon)v[0]=1;
 if(s.life>0&&s.life<5)v[2]=1;
 if(m.raidBoss&&!s.stats?.losses)v[3]=1;
 if(s.deity?.id&&!w.gods.includes(s.deity.id))w.gods.push(s.deity.id);
 v[4]=w.gods.length;
 if(m.mode==='weekly'&&m.week===w.week)v[5]=1;
}