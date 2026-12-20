import {path,eligible,wish} from "../engine/pact.mjs";
import {classifyCardRarity,RARITY_BY_ID} from "../engine/summoning.mjs";
import {escapeHtml} from "./card-view.mjs";
import {audio} from "./audio.mjs";

export function renderPath(app,root){
  const p=app.profile,{available,rank,progress}=path(p);
  const done=p.summonState.pactDate===new Date().toISOString().slice(0,10);
  root.insertAdjacentHTML("beforeend",`<section class="wish-path">
  <div><strong>✦ Voie des vœux · ${progress}/10</strong>
  <div class="wish-gems">${Array.from({length:10},(_,i)=>'<i class="'+(i<progress?'lit':'')+'"></i>').join('')}</div>
  <small>Un choix tous les 10 tirages · Épique maximum, Légendaire tous les 3 vœux.</small></div>
  <button class="btn btn-primary" id="wish-open" ${available<1?'disabled':''}>${available>0?'Choisir · '+available+' disponible'+(available>1?'s':''):'Encore '+(10-progress)+' tirage'+(progress===9?'':'s')}</button>
  <small>☾ Pacte quotidien ${done?'· accompli ✓':'· +2 sceaux et 25 XP par exemplaire (4 max)'}<br>Gagne avec une créature possédée sur ton plateau ou dans ton cimetière. Seule la mieux dotée compte. Renouvelé à minuit UTC.</small></section>`);
  root.querySelector('#wish-open').onclick=()=>{
    app.openModal(`<h2>Choisis ta carte · jusqu’à ${rank===4?'Légendaire':'Épique'}</h2><p>Un vœu ajoute un exemplaire à ta collection. Les cartes au maximum sont exclues.</p><input class="input" placeholder="Nom ou énergie" id="wish-find"><div id="wish-list"></div><button class="btn" id="wish-back">Retour</button>`);
    const list=document.querySelector('#wish-list'),find=document.querySelector('#wish-find');
    const rarity=c=>RARITY_BY_ID[classifyCardRarity(c)];
    const cards=app.catalog.all.filter(c=>eligible(p,c)).sort((a,b)=>rarity(b).rank-rarity(a).rank);
    function refresh(){
      list.replaceChildren();
      for(const c of cards.filter(c=>(c.name+' '+c.family).toLowerCase().includes(find.value.toLowerCase()))){
        const row=document.createElement('button');
        row.innerHTML=`<img loading="lazy" alt="" src="${escapeHtml(c.imageResolved||c.image)}"><span>${escapeHtml(c.name)}<br><small style="color:${rarity(c).color}">${rarity(c).label} · ×${p.ownedCards[c.id]||0}</small></span>`;
        row.onclick=()=>{
          if(!row.isConnected)return;
          list.querySelector('.chosen')?.remove();
          const confirm=document.createElement('button');
          confirm.className='chosen btn btn-primary';
          confirm.textContent='Confirmer · 1 vœu';
          row.after(confirm);
          confirm.scrollIntoView({block:'nearest'});
          confirm.onclick=()=>{
            const candidate=structuredClone(p);if(!confirm.isConnected||!wish(candidate,app.catalog,c.id)||!app.commitRewards(candidate))return;
            app.closeModal();app.sanctuary.render();audio.playSfx('ascension');app.toast(c.name+' rejoint ta collection !');
          };
        };
        list.append(row);
      }
      if(!list.children.length)list.textContent='Aucune carte disponible.';
    }
    find.oninput=refresh;refresh();
    document.querySelector('#wish-back').onclick=()=>app.closeModal();
  };
}

export {ritual} from "./omens.mjs";
