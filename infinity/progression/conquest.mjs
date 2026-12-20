import {OFFICIAL_DECKS as decks} from '../engine/decks.mjs';
import {createMatch} from '../engine/match.mjs';
import {missing} from './origin.mjs';
import {keepLimit,getEligiblePool,getPortal,recordResourceChange} from '../engine/summoning.mjs';

// Carte du lieu, adversaires, récit en trois actes et épilogue.
export const paths={
 'royaume-connor':['epee-roi-sorcier','chevalier-errant','roi-sorcier-connor','nilith','Le serment du roi',
 'Un chevalier a retrouvé la lame du roi. Gagne le droit de la porter.',
 'Connor exige son dû. Survis à sa colère pour lui rendre la mémoire.',
 'Nilith tient le roi par son ombre. Tranche les fils qui le retiennent.',
 'Connor plante sa lame au centre de la cour. La relève est assurée.'],
 'profondeurs-umi':['ile-marees','pirates','kraken','umi','La cloche engloutie',
 'Reprends aux pirates la carte du récif.','Un kraken garde le beffroi. Délivre les plongeurs.',
 'Umi répond à la cloche. Empêche la mer de recouvrir la côte.','La cloche sonne à chaque marée basse.'],
 'forge-eternelle':['auto-reparation','robot-antique-chien','robot-saccageur','aldia','La forge silencieuse',
 'Suis le chien de cuivre dans les galeries.','Arrête le Saccageur avant le dernier coup de marteau.',
 'Aldia a scellé la forge. Prouve que les machines peuvent servir la cité.','Les marteaux reprennent leur rythme.'],
 'trone-enfers':['lac-ulgod','diablotins','amrin','ulgod','La lave monte',
 'Les diablotins ont ouvert les vannes. Écarte-les du barrage.','Amrin garde la dernière écluse. Terrasse-le.',
 'Défie Ulgod au pied du trône avant la prochaine éruption.','Le fleuve refroidi forme un pont de basalte.'],
 'toile-nilith':['manoir-dracul','gargouille-maudite','mage-supreme-dominica','nilith','Le fil noir',
 'Réveille la sentinelle de pierre.','Dominica a lié son âme à la toile. Romps le pacte.',
 'Nilith descend de la voûte. Libère les captifs.','Les fenêtres du manoir laissent enfin entrer le jour.'],
 'enfants-rena':['premier-arbre','parasite-renard','uldrid','rena','Le dernier gland',
 'Récupère la graine volée par le renard.','Uldrid teste ta patience au pied du premier arbre.',
 'Rena veut reprendre la graine. Défends la jeune pousse.','À l’aube, la clairière est devenue forêt.'],
 'ordre-aldia':['chateau-bordeciel','porte-etendard','johanna','aldia','La bannière blanche',
 'Remporte le tournoi des écuyers.','Johanna te confie la porte nord pour une nuit d’épreuve.',
 'Affronte Aldia dans la cour du château.','La bannière porte désormais ton emblème.'],
 'heritiers-bhaal':['royaume-noxis','envoye-bhaal','noxis','bhaal','Le tribut des os',
 'Arrête le messager du dieu de la mort.','Noxis réclame une armée. Brise son cercle.',
 'Bhaal est venu lui-même percevoir le tribut. Repousse-le.','Les tombes de la vallée restent closes.'],
 'academie-claudia':['livre-claudia','adepte-claudia','mage-supreme-claudia','umi','Le sort inachevé',
 'Un élève a lu la première ligne. Arrête le déluge.','Claudia connaît la suite. Gagne sa confiance en duel.',
 'Umi réclame le livre. Referme le portail avant la dernière syllabe.','Une page blanche attend la prochaine promotion.'],
 'blanc-vert':['village-cache','guerrier-lapin','parasite','rena','Le dernier pont',
 'Un lapin en armes garde le pont du village. Il refuse de laisser passer une seule graine avant que tu prouves ta loyauté.',
 'Les semences tremblent dans leur sac. Arrête le parasite avant que ses larves ne gagnent les racines.',
 'Rena exige la forêt en échange du village. Tiens le pont jusqu’au retour des gardes.',
 'Le lapin range son épée. Au printemps, le pont se couvre de fleurs.'],
 'blanc-bleu':['temple-anormal','robot-antique-aigle','robot-antique-creation-divine','aldia','La treizième marche',
 'Daemon a disparu dans un escalier sans fin. Suis l’aigle de cuivre qui survole les marches inversées.',
 'Sous le temple, une machine consume les années de Daemon pour alimenter le soleil. Brise son armure.',
 'Aldia refuse une nuit de plus. Traverse sa lumière pour rendre au héros ses trois vies.',
 'À la treizième marche, Daemon ouvre les yeux. Le soleil se couche enfin.'],
 'noir-blanc':['capitale-madorr','chevalier-sans-espoir','valerius','bhaal','Le procès des morts',
 'Le dernier témoin du massacre refuse de lever sa visière. Gagne son témoignage en duel.',
 'Valerius a écrit le verdict avec le sang des innocents. Arrache-lui le registre.',
 'Bhaal réclame chaque nom inscrit sur la page. Défends les morts devant leur propre tribunal.',
 'La page blanchit. Pour la première fois, Madorr dort en silence.'],
 'blanc-rouge':['largage-ulgod','aventurier','creation-obscure','ulgod','Les cloches de feu',
 'Une pomme volée cache la clef du beffroi. Rattrape son voleur avant la fin de la fête.',
 'La cloche donne l’alarme à l’envers. Une créature ailée guide les assaillants vers les remparts.',
 'Ulgod ouvre le ciel au-dessus de la foule. Protège les trois sonneurs pendant leur ultime appel.',
 'Les survivants fondent une cloche neuve avec les épées tombées du ciel.'],
 'bleu-noir':['laboratoire-noir','tueur-requin','creation-obscure','nilith','Le nom sous le verre',
 'Un gardien au marteau bloque le laboratoire englouti. Récupère la clef prise dans ses filets.',
 'Une ombre derrière la vitre répète tes gestes avec un instant d’avance. Casse le miroir.',
 'Nilith a emprisonné les souvenirs de Claudia dans la dernière fiole. Fais-la céder sans oublier ton nom.',
 'Claudia se souvient du chemin. Elle laisse le laboratoire aux poissons.'],
 'rouge-bleu':['gouffre-namor','petit-elementaire-feu','ultime-vengeur','umi','La mer suspendue',
 'Une étincelle s’échappe du gouffre de Namor. Capture-la avant qu’elle ne dévore les amarres.',
 'Un capitaine revenu de la tempête porte la boussole qui commande aux vagues. Défie-le sur son épave.',
 'Umi retient tout un océan au-dessus du cratère. Détourne la vague avant qu’elle ne frappe le port.',
 'La mer retrouve son lit. Dans la boussole, une braise indique encore le nord.'],
 'bleu-vert':['parasite-larve','petit-elementaire-eau','parasite','rena','Le chant de la ruche',
 'Les larves ne chantent plus. Suis le cavalier des récifs jusque dans la première chambre noyée.',
 'Un parasite géant imite le chant de la reine. Réduis-le au silence pour retrouver la vraie voix.',
 'Rena veut fermer la ruche pour toujours. Prouve-lui que la colonie peut choisir son destin.',
 'Le premier accord est timide. Puis mille voix le reprennent sous la mer.'],
 'rouge-noir':['empire-bhaal','animal-bhaal','valerius','bhaal','Le prix du reflet',
 'Dans le miroir de son familier, Bhaal conserve le visage de chaque déserteur. Empare-toi du verre.',
 'Valerius propose de te rendre ton reflet contre une année de ta vie. Refuse le marché par les armes.',
 'Bhaal montre enfin son vrai visage. Brise le pacte qui lie son armée aux cendres.',
 'Les soldats se reconnaissent dans les éclats. Aucun ne reprend les armes.'],
 'noir-vert':['capitale-madorr','petit-elementaire-obscur','chevalier-sans-espoir','nilith','Le verger des spectres',
 'Un chat d’os emporte le dernier noyau vivant de Madorr. Déjoue la poursuite de son maître.',
 'Le chevalier veille sur une terre où rien ne doit pousser. Ouvre un sillon dans sa garde.',
 'Nilith arrache les racines à mesure qu’elles grandissent. Garde la pousse en vie jusqu’à l’aube.',
 'Un fruit noir tombe dans la poussière. À l’intérieur, deux graines.'],
 'rouge-vert':['village-cache','robot-antique-khajiit','robot-antique-aigle','aldia','La chasse au soleil',
 'Les accords d’un automate attirent les bêtes hors du village. Force le musicien à changer de refrain.',
 'Le dernier accord réveille un aigle de bronze. Suis son vol et libère les captifs de ses serres.',
 'Aldia veut sceller la vallée dans un été perpétuel. Rends aux troupeaux le droit de migrer.',
 'La première feuille rousse tombe sur les cordes du musicien.'],
 'rouge-noir-ulgod':['gouffre-namor','aventurier-mythique-daemon','noxis','ulgod','La couronne vide',
 'Daemon plante son épée au bord du gouffre. Il ne te laissera franchir le seuil qu’en duel.',
 'Noxis a caché la couronne dans une faille. Referme-la avant que les prétendants ne s’y engouffrent.',
 'Ulgod se lève du trône. Pour sauver sa cour, il faut vaincre le roi qui l’a fondée.',
 'Tu jettes la couronne dans le gouffre. Les portes de la cour restent ouvertes.']
};
export const tasks={
 aldia:['Gagne avec au moins 10 PV',s=>s.life>=10],
 umi:['Gagne avec 4 terrains ou plus',s=>s.lands.length>=4],
 rena:['Gagne avec 2 créatures en jeu',s=>s.board.length>=2],
 nilith:['Gagne avec 3 cartes au cimetière',s=>s.graveyard.length>=3],
 bhaal:['Gagne avec une créature au cimetière',s=>s.graveyard.some(c=>c.kind==='creature')],
 ulgod:['Gagne avant le tour 10',(_,m)=>m.turn<10]
};
export const families=['Blanc','Bleu','Vert','Noir','Rouge'];
export function book(p){
 return p.conquest??={wins:{},missions:{},claimed:{},keys:0,spent:0};
}
export function balance(p){
 const q=book(p);
 return q.keys+Math.floor(p.stats.summonsTotal/5)-q.spent;
}
export function milestones(p,c){
 const q=book(p);
 return [...families.map(f=>[f,c.all.filter(x=>x.family===f&&p.ownedCards[x.id]>0).length,15]),
 ...decks.map(d=>[d.name,60-missing(p,d),60])].map(([label,n,max],i)=>({label,n,max,id:i<5?label:decks[i-5].id,paid:!!q.claimed[i<5?label:decks[i-5].id]}));
}
export function collect(p,c,id){
 const item=milestones(p,c).find(x=>x.id===id);
 if(!item||item.paid||item.n<item.max)return false;
 const q=book(p);
 q.claimed[id]=true;q.keys+=item.max===60?3:2;
 return true;
}
export function encounter(p,c,id,i,god,seed=Date.now()){
 const d=decks.find(d=>d.id===id),q=book(p),r=paths[id];
 if(!d||missing(p,d)||![0,1,2].includes(i)||i>(q.wins[id]||0)||!Object.hasOwn(tasks,god))return null;
 const foe=c.get(r[i+1]),boss=i===2;
 const rivals=decks.filter(x=>x.id!==id);
 const enemy=rivals.find(x=>x.list.creatures.some(e=>e.id===foe.id))||rivals.find(x=>x.deityId===r[3]&&boss)||rivals.find(x=>x.colors.includes(foe.family))||rivals[i];
 const state=createMatch({mode:'conquest',seed,playerName:p.name,playerAvatar:p.avatar,playerDeckSpec:d,playerDeityId:god,
 opponentDeckSpec:enemy,opponentName:foe.name,opponentAvatar:foe.imageResolved,opponentLife:[15,19,25][i],
 opponentDeityId:boss?r[3]:enemy.deityId,enableEvents:i===1,
 raidBoss:boss?{name:foe.name,currentPhase:1,phase2Token:({aldia:'familier-aile',umi:'familier-aile',nilith:'zombie-ressuscite',rena:'gardien-nature'})[r[3]]||'squelette-ulgod'}:null},c);
 const {hand,deck}=state.sides.opponent;
 const index=deck.findIndex(x=>x.id===foe.id),slot=hand.findIndex(x=>x.kind==='creature');
 if(index>=0&&slot>=0&&!hand.some(x=>x.id===foe.id))[hand[slot],deck[index]]=[deck[index],hand[slot]];
 state.quest={id,i};
 return state;
}
export function complete(p,m){
 if(m.mode!=='conquest'||m.phase!=='over'||m.winner!=='player'||!m.quest)return null;
 const {id,i}=m.quest,q=book(p),side=m.sides.player,step=q.wins[id]||0;
 if(side.deckId!==id||!Object.hasOwn(paths,id)||![0,1,2].includes(i)||i>step)return null;
 const first=i===step,god=side.deity.id;
 const mission=!q.missions[god]&&tasks[god]?.[1](side,m);
 if(first)q.wins[id]=step+1;
 if(mission)q.missions[god]=true;
 const keys=(first?[2,3,6][i]:0)+(mission?3:0),seals=first?[3,5,10][i]:0,xp=first?[60,100,180][i]:0;
 q.keys+=keys;p.xp+=xp;p.resources.sceaux+=seals;
 if(seals)recordResourceChange(p,'sceaux',seals,paths[id][4]);
 return {first,mission,keys,seals,xp};
}
export function portals(p){
 const best=Math.max(0,...Object.values(book(p).wins));
 return ['deck','family','card'].slice(0,best);
}
export function targets(p,c,type,value){
 const pool=getEligiblePool(c,getPortal('classique')).filter(x=>(p.ownedCards[x.id]||0)<keepLimit(x));
 if(type==='card')return pool.filter(x=>x.id===value);
 if(type==='family')return pool.filter(x=>x.family===value);
 const d=decks.find(x=>x.id===value);
 return d?pool.filter(x=>Object.values(d.list).flat().some(e=>e.id===x.id&&e.copies>(p.ownedCards[x.id]||0))):[];
}
export function invoke(p,c,type,value,random=Math.random){
 if(!portals(p).includes(type))return null;
 const cost=type==='card'?4:1,list=targets(p,c,type,value);
 if(!list.length||balance(p)<cost)return null;
 const x=list[Math.floor(random()*list.length)];
 book(p).spent+=cost;
 p.ownedCards[x.id]=(p.ownedCards[x.id]||0)+1;
 return x;
}
