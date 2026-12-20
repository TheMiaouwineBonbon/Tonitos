import {createMatch,dispatchAction,projectStateForViewer} from '../engine/match.mjs';
import {OFFICIAL_DECKS} from '../engine/decks.mjs';
import {DEITIES} from '../engine/deities.mjs';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>alphabet[x%32]).join('');
const prefix='spellaho-duel-v29-';
const slot=x=>{
 const deck=OFFICIAL_DECKS.find(d=>d.id===x.deckId);
 if(!deck)throw Error('Deck absent');
 return {name:String(x.name||'Invocateur').replace(/[<>&"']/g,'').slice(0,30),deck,
 deity:DEITIES.find(d=>d.id===x.deityId)?.id||deck.deityId};
};
export class Friends {
 constructor(app){this.app=app;this.direct=true}
 async checkServerAvailable(){return !!window.RTCPeerConnection}
 async resumeSavedSession(){return null}
 status(detail){this.onStatusChange?.({status:'connected',detail})}
 disconnect(){
   this.peer?.destroy();this.peer=null;this.side=null;this.state=null;this.links=new Map();this.guest=null;
   this.pending?.({ok:false,error:'Connexion fermée.'});this.pending=null;
 }
 async open(id){
   this.disconnect();
   await import('./peerjs.min.js');
   const peer=this.peer=new window.Peer(id,{secure:true});
   await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(Error('Service de connexion indisponible. Réessaie.')),14000);
     peer.once('open',()=>{clearTimeout(timer);ok()});
     peer.on('error',e=>{clearTimeout(timer);fail(Error(e.message));this.status('Connexion impossible · '+e.type);this.fail?.(Error('Salon inaccessible. Vérifie le code et le réseau.'))});
     peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect()});
   });
   return peer;
 }
 async createRoom(x){
   const id=code(),peer=await this.open(prefix+id);
   this.code=id;this.side='player';this.host=slot(x);this.settings=x;
   peer.on('connection',link=>{
     link.on('close',()=>{
       const role=this.links.get(link);this.links.delete(link);
       if(role==='opponent'){this.status('Adversaire déconnecté');if(!this.state)this.guest=null}
     });
     link.on('data',msg=>{
       try{
         let role=this.links.get(link);
         if(!role){
           if(msg.type!=='join')return;
           const watch=msg.payload.role==='spectator';
           if(watch?!x.allowSpectators:!!this.guest){link.send({error:'Salon complet ou accès refusé.'});return}
           role=watch?'spectator':'opponent';
           if(!watch)this.guest=slot(msg.payload);
           this.links.set(link,role);
           if(!watch)this.start();else link.send({room:this.room(role)});
         }else if(role==='opponent'){
           if(msg.type==='action')this.act(role,msg.action,msg.version);
           if(msg.type==='again')this.again(role);
         }
       }catch{if(link.open)link.send({error:'Demande invalide.'})}
     });
   });
   return {code:id,side:this.side,room:this.room('player')};
 }
 start(){
   this.ready=new Set();
   const a=this.host,b=this.guest;
   this.state=createMatch({mode:'online',matchId:'mp_'+crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],
     playerDeckSpec:a.deck,opponentDeckSpec:b.deck,playerName:a.name,opponentName:b.name,
     playerDeityId:a.deity,opponentDeityId:b.deity,enableEvents:!!this.settings.enableEvents},this.app.catalog);
   this.broadcast();
 }
 room(role){
   return {code:this.code,viewerRole:role,matchVersion:this.state?.version||0,match:this.state?projectStateForViewer(this.state,role):null};
 }
 broadcast(){
   for(const [link,role] of this.links)if(link.open)link.send({room:this.room(role)});
   this.onUpdate?.(this.room('player'));
 }
 async joinRoom(raw,payload){
   const id=raw.trim().toUpperCase();
   if(!/^[A-Z0-9]{6}$/.test(id))throw Error('Code de six caractères requis.');
   const peer=await this.open(prefix+crypto.randomUUID());
   this.side=payload.role==='spectator'?'spectator':'opponent';this.code=id;
   const link=this.link=peer.connect(prefix+id,{reliable:true});
   return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>this.fail?.(Error('Connexion impossible. Essaie un autre réseau.')),22000);
     this.fail=err=>{clearTimeout(timer);this.fail=null;peer.destroy();reject(err)};
     link.on('open',()=>link.send({type:'join',payload}));
     link.on('close',()=>{this.status('Hôte déconnecté');this.pending?.({ok:false,error:'Connexion fermée.'})});
     link.on('data',m=>{
       if(m.error){this.fail?.(Error(m.error));this.pending?.({ok:false,error:m.error});return}
       if(!m.room)return;
       clearTimeout(timer);this.fail=null;this.lastVersion=m.room.matchVersion;
       this.pending?.({ok:true,room:m.room,events:m.room.match?.lastEvents});
       this.onUpdate?.(m.room);
       resolve({code:id,room:m.room,side:this.side});
     });
   });
 }
 act(role,action,version){
   if(version!==this.state.version)return this.broadcast();
   const r=dispatchAction(this.state,role,action,this.app.catalog);
   if(!r.ok){
     for(const [link,s] of this.links)if(s===role&&link.open)link.send({error:r.error});
     return {ok:false,error:r.error};
   }
   this.state=r.state;this.broadcast();return {ok:true,events:r.events};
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
