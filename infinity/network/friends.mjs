import {createMatch,dispatchAction,projectStateForViewer} from '../engine/match.mjs';
import {chooseAiAction} from '../ai/evaluator.mjs';
import {combatSpeed} from '../interface/tempo.mjs';
export const bosses={bhaal:'Bhaal',nilith:'Nilith',umi:'UMI',noxis:'Noxis Bhaal',connor:'Connor'};
import {OFFICIAL_DECKS,analyzeDeck,expandDeckCards} from '../engine/decks.mjs';
import {DEITIES} from '../engine/deities.mjs';

const EMOTES={
 'bien-joue':'Bien joué !',
 'impressionnant':'Impressionnant !',
 'aetheria':'Pour Aetheria !',
 'strategie':'Belle stratégie…',
 'oups':'Oups !',
 'merci':'Merci, belle partie !'
};

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>alphabet[x%32]).join('');
const prefix='spellaho-duel-v29-';
const slot=(x,catalog)=>{
 let deck=OFFICIAL_DECKS.find(d=>d.id===x.deckId);
 if(!deck && x.customDeck?.entries?.length && catalog){
  const check=analyzeDeck(x.customDeck.entries,catalog);
  if(check.valid)deck={id:x.customDeck.id||'custom',name:String(x.customDeck.name||'Deck Perso').slice(0,28),colors:check.activeColors,deityId:x.customDeck.deityId||check.recommendedDeity,entries:x.customDeck.entries};
 }
 if(!deck)throw Error('Deck absent');
 return {name:String(x.name||'Invocateur').replace(/[<>&"']/g,'').slice(0,30),deck,
 deity:DEITIES.find(d=>d.id===x.deityId)?.id||deck.deityId};
};
export class Friends {
 constructor(app){this.app=app;this.direct=true}
 async checkServerAvailable(){return !!window.RTCPeerConnection}
 get saveKey(){return 'spellaho:room3:'+this.app.profile.name}
 saved(){try{return JSON.parse(localStorage.getItem(this.saveKey))}catch{return null}}
 forget(){try{if(this.saved()?.code===this.code)localStorage.removeItem(this.saveKey)}catch{}}
 remember(data){try{localStorage.setItem(this.saveKey,JSON.stringify(data))}catch{this.app.toast('Sauvegarde du salon indisponible.')}}
 async resumeSavedSession(){
   const x=this.saved();if(!x)return null;
   if(x.side==='player'){
     const res=await this.createRoom(x.settings,x);
     this.broadcast();this.runBoss();return res;
   }
   return this.joinRoom(x.code,x.payload);
 }
 status(detail){this.onStatusChange?.({status:'connected',detail})}
 disconnect(){
   this.stopRecovery?.();this.stopRecovery=null;this.retryLink=null;
   const peer=this.peer;this.peer=null;peer?.destroy();this.side=null;this.state=null;this.links=new Map();this.guest=null;
   this.pending?.({ok:false,error:'Connexion fermée.'});this.pending=null;
 }
 async open(id){
   this.disconnect();
   await import('./peerjs.min.js');
   const peer=this.peer=new window.Peer(id,{secure:true});
   await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(Error('Service de connexion indisponible. Réessaie.')),14000);
     peer.once('open',()=>{clearTimeout(timer);ok()});
     peer.on('error',e=>{if(peer!==this.peer)return;if(this.retryLink&&e.type==='peer-unavailable'){this.retryLink();return}clearTimeout(timer);fail(Error(e.message));this.status('Connexion impossible · '+e.type);this.fail?.(Error('Salon inaccessible. Vérifie le code et le réseau.'))});
     peer.on('disconnected',()=>{if(!peer.destroyed&&peer.disconnected)peer.reconnect()});
   });
   return peer;
 }
 async createRoom(x,saved){
   const id=saved?.code||code(),peer=await this.open(prefix+id);
   this.code=id;this.side='player';this.host=slot(x,this.app.catalog);this.settings=x;
   this.boss=Object.hasOwn(bosses,x.boss)?x.boss:null;
   this.ready=new Set();this.pilot=saved?.pilot||'player';this.turnStartedAt=Date.now();this.lastEmote=null;
   if(saved){this.state=saved.state;this.guest=saved.guest}
   peer.on('connection',link=>{
     link.on('close',()=>{
       if(this.peer!==peer)return;const role=this.links.get(link);this.links.delete(link);
       if(role==='opponent'){this.status('Adversaire déconnecté');if(!this.state)this.guest=null}
     });
     link.on('data',msg=>{
       try{
         if(this.peer!==peer)return;let role=this.links.get(link);
         if(!role){
           if(msg.type!=='join')return;
           const watch=msg.payload.role==='spectator';
           const resume=!watch&&this.guest&&this.guest.key&&msg.payload.key===this.guest.key;
           if(watch?!x.allowSpectators:(!msg.payload.key||!!this.guest&&!resume)){link.send({error:'Salon complet ou accès refusé.'});return}
           role=watch?'spectator':'opponent';
           if(resume){
             for(const [old,r] of this.links)if(r==='opponent'){this.links.delete(old);old.close()}
           }else if(!watch)this.guest={...slot(msg.payload,this.app.catalog),key:msg.payload.key};
           this.links.set(link,role);if(resume)this.status("Adversaire reconnecté");
           if(resume){this.broadcast();this.runBoss()}else if(!watch)this.start();else link.send({room:this.room(role)});
         }else if(role==='opponent'){
           if(msg.type==='action')this.act(role,msg.action,msg.version);
           if(msg.type==='again')this.again(role);
           if(msg.type==='emote')this._applyEmote('opponent',msg.emoteId);
         }
       }catch{if(link.open)link.send({error:'Demande invalide.'})}
     });
   });
   return {code:id,side:this.side,room:this.room('player')};
 }
 _applyEmote(side,emoteId){
   const text=EMOTES[emoteId];if(!text)return;
   const who=side==='player'?this.host:this.guest;
   this.lastEmote={id:emoteId,side,name:who?.name||'Invocateur',text,ts:Date.now()};
   this.broadcast();
 }
 async sendEmote(emoteId){
   if(this.side==='player'){this._applyEmote('player',emoteId);return {ok:true}}
   if(this.side==='opponent'&&this.link?.open){this.link.send({type:'emote',emoteId});return {ok:true}}
   return {ok:false};
 }
 start(){
   this.ready=new Set();
   const a=this.host,b=this.guest;
   this.pilot='player';
   const god=({connor:'ulgod',noxis:'bhaal'})[this.boss]||this.boss;
   const enemy=OFFICIAL_DECKS.find(d=>this.boss==='connor'?d.id==='royaume-connor':d.deityId===god)||OFFICIAL_DECKS[0];
   this.state=createMatch({mode:'online',matchId:'mp_'+crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],
     playerDeckSpec:a.deck,opponentDeckSpec:b.deck,playerName:a.name,opponentName:b.name,
     playerDeityId:a.deity,opponentDeityId:b.deity,enableEvents:!!this.settings.enableEvents,
     ...(this.boss?{playerCards:[a,b].flatMap(x=>expandDeckCards(x.deck,this.app.catalog)),playerLife:32,
       playerName:a.name+' & '+b.name,opponentName:bosses[this.boss],opponentDeckSpec:enemy,opponentDeityId:god,
       opponentLife:44,raidBoss:{name:bosses[this.boss],avatarId:({noxis:"noxis-bhaal-fusion",connor:"roi-sorcier-connor",umi:"apocalypse-umi"})[this.boss]||this.boss,currentPhase:1,phase2Token:({umi:'familier-aile',nilith:'zombie-ressuscite'})[god]||'squelette-ulgod'}}:{})},this.app.catalog);
   this.broadcast();
 }
 room(role){
   const team=this.boss&&role!=='spectator';
   const match=this.state?projectStateForViewer(this.state,team?'player':role):null;
   if(match&&this.boss)match.coop={active:team&&this.pilot===role,pilot:(this.pilot==='player'?this.host:this.guest).name};
   return {code:this.code,viewerRole:role,matchVersion:this.state?.version||0,turnStartedAt:this.turnStartedAt||Date.now(),lastEmote:this.lastEmote||null,players:{player:{online:true,rematchReady:this.ready?.has('player')},opponent:{online:Boolean(this.guest),rematchReady:this.ready?.has('opponent')}},match};
 }
 async runBoss(){
   const peer=this.peer;
   if(!this.boss||this.busy===peer||!peer)return;
   this.busy=peer;
   try{
     let n=0;
     while(this.peer===peer&&this.state?.phase==='main'&&this.state.currentTurn==='opponent'){
       await new Promise(r=>setTimeout(r,760/combatSpeed(this.app.profile.settings)));
       if(this.peer!==peer||this.state?.currentTurn!=='opponent'||this.state.phase!=='main')break;
       const c=this.app.catalog,s=this.state;
       let res;
       try{if(++n<24)res=dispatchAction(s,'opponent',chooseAiAction(s,'opponent',c,{difficultyId:'stratege'}),c)}catch(e){console.error(e)}
       if(!res?.ok)res=dispatchAction(s,'opponent',{type:'END_TURN'},c);
       if(!res.ok)break;
       this.state=res.state;this.broadcast();
     }
   }finally{if(this.busy===peer)this.busy=null}
 }
 broadcast(){
   if(this.state?.phase==="over")this.forget();else if(this.state)this.remember({side:'player',code:this.code,state:this.state,guest:this.guest,settings:this.settings,pilot:this.pilot});
   for(const [link,role] of this.links)if(link.open)link.send({room:this.room(role)});
   this.onUpdate?.(this.room('player'));
 }
 async joinRoom(raw,payload){
   const id=raw.trim().toUpperCase();
   if(!/^[A-Z0-9]{6}$/.test(id))throw Error('Code de six caractères requis.');
   const prior=this.saved();
   payload={...payload,key:prior?.code===id&&prior.side==='opponent'?prior.payload.key:crypto.randomUUID()};
   const peer=await this.open(prefix+crypto.randomUUID());
   this.side=payload.role==='spectator'?'spectator':'opponent';this.code=id;
   let connected=false,attempt=0,retry,deadline,done=false
   const lost=()=>{
     if(done||this.peer!==peer||retry||!connected)return
     clearTimeout(deadline)
     this.pending?.({ok:false,error:'Connexion interrompue. Vérifie le plateau après la reprise.'})
     this.onStatusChange?.({status:'reconnecting',detail:'Reconnexion au salon '+id+'…'})
     retry=setTimeout(()=>{
       retry=null
       if(this.peer!==peer||done)return
       if(peer.destroyed){this.app.toast('Reprends le salon depuis Multijoueur.');return}
       if(navigator.onLine===false||peer.disconnected){lost();return}
       attach()
     },Math.min(10000,800*2**Math.min(4,attempt++)))
   }
   const online=()=>{if(!this.link?.open)lost()}
   window.addEventListener('online',online)
   this.stopRecovery=()=>{done=true;clearTimeout(retry);clearTimeout(deadline);window.removeEventListener('online',online)}
   let attach
   return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>this.fail?.(Error('Connexion impossible. Essaie un autre réseau.')),22000);
     this.fail=err=>{this.stopRecovery?.();clearTimeout(timer);this.fail=null;peer.destroy();reject(err)};
     attach=()=>{
     const old=this.link
     const link=this.link=peer.connect(prefix+id,{reliable:true})
     old?.close()
     if(connected)deadline=setTimeout(lost,12000)
     link.on('open',()=>link.send({type:'join',payload}))
     link.on('error',()=>{if(link===this.link)lost()})
     link.on('close',()=>{if(link===this.link)lost()})
     link.on('data',m=>{
       if(link!==this.link||peer!==this.peer||done)return
       if(m.error&&attempt){this.stopRecovery();this.app.toast(m.error);return}
       if(m.error){this.fail?.(Error(m.error));this.pending?.({ok:false,error:m.error});return}
       if(!m.room)return;
       if(peer!==this.peer)return;
       if(m.room.match?.phase==='over')this.forget();else if(this.side==='opponent')this.remember({side:'opponent',payload,code:id});
       if(attempt)this.app.toast('Connexion rétablie · plateau synchronisé')
       clearTimeout(deadline);clearTimeout(retry);retry=null;attempt=0
       connected=true;this.retryLink=lost;this.status('En ligne · '+id)
       if(m.room.match?.phase==='over')connected=false
       clearTimeout(timer);this.fail=null;this.lastVersion=m.room.matchVersion;
       this.pending?.({ok:true,room:m.room,events:m.room.match?.lastEvents});
       this.onUpdate?.(m.room);
       resolve({code:id,room:m.room,side:this.side});
     });
     };attach()
   });
 }
 act(role,action,version){
   if(version!==this.state.version||this.boss&&(role!==this.pilot||this.state.currentTurn!=='player')){
     this.broadcast();return {ok:false,error:'Attends ton tour.'}
   }
   const r=dispatchAction(this.state,this.boss?'player':role,action,this.app.catalog);
   if(!r.ok){
     for(const [link,s] of this.links)if(s===role&&link.open)link.send({error:r.error});
     return {ok:false,error:r.error};
   }
   const prevTurn=this.state.currentTurn;
   this.state=r.state;
   if(this.state.currentTurn!==prevTurn)this.turnStartedAt=Date.now();
   if(this.boss&&r.state.currentTurn==='opponent')this.pilot=role==='player'?'opponent':'player';this.broadcast();this.runBoss();return {ok:true,events:r.events};
 }
 async sendAction(action){
   if(this.side==='player')return this.act('player',action,this.state.version);
   if(this.side!=='opponent'||!this.link.open||this.pending)return {ok:false,error:'Action indisponible.'};
   return new Promise(resolve=>{
     const timer=setTimeout(()=>this.pending?.({ok:false,error:'Pas de réponse de l’hôte.'}),10000);
     this.pending=r=>{clearTimeout(timer);this.pending=null;resolve(r)};
     this.link.send({type:'action',version:this.lastVersion,action});
   });
 }
 again(role){if(this.state?.phase==='over'){this.ready.add(role);if(this.ready.size===2)this.start()}}
 async requestRematch(){if(this.side==='player')this.again('player');else if(this.side==='opponent')this.link.send({type:'again'});return {ok:true}}
}
