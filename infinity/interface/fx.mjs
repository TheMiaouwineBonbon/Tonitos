// ============================================================================
// Spellaho : INFINITY — Moteur d'Effets Visuels & Particules Élémentaires
// ============================================================================

const ELEMENT_COLORS = {
  light: ["#fff2b2", "#e8c46b"],
  water: ["#52c8ff", "#c4f0ff"],
  dark: ["#b57bff", "#e7ccff"],
  fire: ["#ff6b3d", "#ffd166"],
  earth: ["#56cc6f", "#c8f59b"],
  neutral: ["#e8c46b", "#ffffff"]
};

class FxEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.raf = 0;
    this.reduced = false;
  }

  init() {
    this.canvas = document.getElementById("fx-canvas");
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize(), { passive: true });
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setReduced(flag) {
    this.reduced = Boolean(flag);
  }

  burstAt(x, y, element = "neutral", count = 24) {
    if (this.reduced || !this.ctx) return;
    if(window.matchMedia?.('(pointer:coarse)').matches)count=Math.min(60-this.particles.length,Math.ceil(count/2));
    const palette = ELEMENT_COLORS[element] || ELEMENT_COLORS.neutral;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 4.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        size: 2.2 + Math.random() * 3.8,
        life: 1,
        decay: 0.02 + Math.random() * 0.02,
        color: palette[i % palette.length]
      });
    }
    if (!this.raf) this.loop();
  }

  burstCenter(element = "light", count = 36) {
    this.burstAt(window.innerWidth / 2, window.innerHeight / 2, element, count);
  }

  loop() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      this.ctx.globalAlpha = Math.max(0, p.life);
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    if (this.particles.length > 0) {
      this.raf = requestAnimationFrame(() => this.loop());
    } else {
      this.raf = 0;
    }
  }
}

export const fx = new FxEngine();
