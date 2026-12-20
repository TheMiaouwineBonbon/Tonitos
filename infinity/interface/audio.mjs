// ============================================================================
// Spellaho : INFINITY — Moteur Audio & Ambiances Dynamiques
// ----------------------------------------------------------------------------
// - Musiques par thème/faction (pistes vérifiées de ../Sons/Musiques/, en
//   excluant les pistes signalées "à vérifier" dans CREDITS.md)
// - Effets sonores élémentaires synthétisés en Web Audio API (zéro latence)
// - Réglages indépendants musique / effets / muet
// ============================================================================

export const TRACKS = Object.freeze({
  portal: "../Sons/Musiques/accueil.mp3",
  light: "../Sons/Musiques/amour-d-aldia.mp3",
  water: "../Sons/Musiques/tristesse-d-umi.mp3",
  dark: "../Sons/Musiques/danse-malefique.mp3",
  fire: "../Sons/Musiques/danse-malefique.mp3",
  earth: "../Sons/Musiques/balade-de-rena.mp3",
  expedition: "../Sons/Musiques/cite-aethran.mp3",
  codex: "../Sons/Musiques/le-sanctuaire.mp3",
  victory: "../Sons/Musiques/retour-du-hero.mp3"
});

class InfinityAudio {
  constructor() {
    this.ctx = null;
    this.musicEl = null;
    this.currentSrc = "";
    this.musicVolume = 0.3;
    this.sfxVolume = 0.65;
    this.muted = false;
  }

  configure({ musicVolume, sfxVolume, muted }) {
    if (typeof musicVolume === "number") this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (typeof sfxVolume === "number") this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    if (typeof muted === "boolean") this.muted = muted;
    this.updateMix();
  }

  updateMix(){
    if(this.bus)this.bus.gain.setTargetAtTime(this.muted?0:this.sfxVolume,this.ctx.currentTime,.015);
    if(!this.musicEl)return;
    if(this.muted)this.musicEl.pause();
    else if(this.musicEl.paused)this.musicEl.play().catch(()=>{});
    this.musicEl.volume=this.muted?0:this.musicVolume;
    if(this.muted)this.previous?.pause();
  }

  toggleMute() {
    this.muted=!this.muted;
    this.updateMix();
    return this.muted;
  }

  playMusic(keyOrPath) {
    const src=TRACKS[keyOrPath]||keyOrPath;
    if(!src||typeof Audio==="undefined")return;
    if(src===this.currentSrc){if(this.musicEl.paused&&!this.muted)this.musicEl.play().catch(()=>{});return;}
    cancelAnimationFrame(this.fade);
    this.previous?.pause();
    const old=this.previous=this.musicEl;
    const startVolume=old?.volume||0;
    this.currentSrc=src;
    const next=this.musicEl=new Audio(src);
    next.loop=true;
    next.volume=0;
    if(this.muted){old?.pause();return;}
    next.play().then(()=>{
      if(next!==this.musicEl)return;
      const start=performance.now();
      const step=t=>{
        const k=Math.min(1,Math.max(0,(t-start)/800));
        next.volume=this.muted?0:this.musicVolume*Math.sin(k*Math.PI/2);
        if(old)old.volume=this.muted?0:startVolume*Math.cos(k*Math.PI/2);
        if(k<1&&!this.muted)this.fade=requestAnimationFrame(step);
        else {old?.pause();this.previous=null;}
      };
      this.fade=requestAnimationFrame(step);
    }).catch(()=>{if(next===this.musicEl)old?.pause()});
  }

  ensureCtx() {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      const c=this.ctx=new AudioCtx();
      const limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-16;limiter.ratio.value=5;limiter.attack.value=.004;limiter.release.value=.16;
      this.bus=c.createGain();this.bus.gain.value=this.sfxVolume;
      this.bus.connect(limiter).connect(c.destination);
      this.air=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const samples=this.air.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      this.recent=new Map();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  playSfx(kind = "click") {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0) return;

    const now = ctx.currentTime;
    if(now-(this.recent.get(kind)??-1)<.065)return;
    this.recent.set(kind,now);
    const vol = kind==='click'?.052:.145;
    const sweep=(from,to,len,level)=>{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
      src.buffer=this.air;filter.type='bandpass';filter.Q.value=1.3;
      filter.frequency.setValueAtTime(from,now);
      filter.frequency.exponentialRampToValueAtTime(to,now+len);
      amp.gain.setValueAtTime(0,now);
      amp.gain.linearRampToValueAtTime(level,now+len*.22);
      amp.gain.exponentialRampToValueAtTime(.0001,now+len);
      src.connect(filter).connect(amp).connect(this.bus);
      src.start(now);src.stop(now+len);
    };

    const tone = (freq, start, dur, type = "sine", endFreq = null) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(gain);
      gain.connect(this.bus);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    switch (kind) {
      case "land":
        tone(190, now, 0.16, "triangle", 260);
        break;
      case "portal":
        sweep(260,2400,.86,.21);
        [196,294,392,494,587,784].forEach((f,i)=>tone(f,now+i*.09,.62));
        break;
      case "summon":
        sweep(400,1700,.29,.12);
        tone(240, now, 0.2, "triangle", 420);
        tone(360, now + 0.06, 0.22, "sine", 540);
        break;
      case "spell":
        tone(520, now, 0.28, "sine", 880);
        tone(660, now + 0.05, 0.24, "triangle", 990);
        break;
      case "attack":
        sweep(3400,320,.24,.36);
        tone(148,now+.055,.23,"sine",46);
        tone(790,now+.066,.09,"triangle",390);
        break;
      case "heal":
        tone(440, now, 0.18, "sine", 660);
        tone(554, now + 0.08, 0.22, "sine", 880);
        break;
      case "blade": case "solar": case "wings": case "fury": case "ward":
      case "eclipse": case "sun": case "tide": case "shield": case "storm": case "hive": case "circuit": {
        const notes={blade:[147,220,440,880],solar:[196,247,294,392,494,784],wings:[98,196,293,440,587,880],fury:[220,147,110,330],ward:[330,494,659,988],eclipse:[220,165,110,55],sun:[294,370,440,587],tide:[196,294,392,294,587],shield:[110,220,330,440],storm:[147,440,220,587],hive:[247,370,494,740],circuit:[262,523,392,784,1047]};
        notes[kind].forEach((f,i)=>tone(f,now+i*.14,.38,i%2?"sine":"triangle"));
        break;
      }
      case "ascension":
      case "fusion":
        [330, 440, 554, 659, 880].forEach((f, i) => tone(f, now + i * 0.07, 0.38, "triangle"));
        break;
      case "victory":
        [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, now + i * 0.1, 0.45, "triangle"));
        break;
      case "error":
        tone(196,now,.18,"triangle",147);
        break;
      default:
        tone(620,now,.085,"sine",390);
    }
  }
}

export const audio = new InfinityAudio();
