import { clamp, rand } from "@/lib/motion";

type Star = {
  x: number;
  y: number;
  r: number;
  layer: number;
  twPhase: number;
  twSpeed: number;
};
type Nebula = {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  hue: number;
};
type Amb = { x: number; y: number; vx: number; vy: number; r: number; hue: number };
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  hue: number;
  size: number;
  bh?: boolean;
};
type TrailPt = { x: number; y: number; life: number };
type Comet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  trail: TrailPt[];
  persistent: boolean;
};
type Ring = { x: number; y: number; life: number; maxLife: number };
type Crystal = {
  x: number;
  y: number;
  char: string;
  life: number;
  maxLife: number;
  shattered: boolean;
};
type PersistentTrail = { x: number; y: number; life: number; maxLife: number };

const COMMON_KEYS = new Set(["e", "t", "a", "o", "i", "n", "s", "h", "r"]);
const VOWELS = new Set(["a", "e", "i", "o", "u"]);

export class Scene {
  stars: Star[] = [];
  nebulae: Nebula[] = [];
  ambient: Amb[] = [];
  sparks: Spark[] = [];
  comets: Comet[] = [];
  rings: Ring[] = [];
  crystals: Crystal[] = [];
  persistentTrails: PersistentTrail[] = [];
  w = 1;
  h = 1;
  dpr = 1;
  reduced = false;
  intensity = 0;
  comboCharge = 0;
  lastKeystroke = 0;
  lastCrystalWasRecent = false;
  lastComet = 0;
  nextCometIn = 20000;
  lastDoubleComet = 0;
  pointerX = 0;
  pointerY = 0;
  pointerXCur = 0;
  pointerYCur = 0;
  moodHue = 240;
  moodHueCur = 240;
  bh: { cx: number; cy: number; start: number; maxR: number; hasImploded?: boolean } | null = null;
  milestonePending = false;

  constructor(w: number, h: number, dpr: number, reduced: boolean) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.reduced = reduced;
    this.pointerX = w / 2;
    this.pointerY = h / 2;
    this.pointerXCur = w / 2;
    this.pointerYCur = h / 2;
    this.init();
  }

  private isMobile() {
    return this.w < 768;
  }

  private sparkCap() {
    return this.isMobile() ? 250 : 400;
  }

  private init() {
    const starCount = this.reduced ? 140 : this.isMobile() ? 150 : 220;
    this.stars = [];
    for (let i = 0; i < starCount; i++) {
      this.stars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: rand(0.3, 1.3),
        layer: Math.floor(Math.random() * 3),
        twPhase: Math.random() * Math.PI * 2,
        twSpeed: rand(0.4, 1.4),
      });
    }
    this.nebulae = [];
    for (let i = 0; i < 3; i++) {
      this.nebulae.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: rand(this.w * 0.25, this.w * 0.5),
        phase: Math.random() * Math.PI * 2,
        speed: rand(0.00015, 0.0005),
        hue: 240 + i * 20,
      });
    }
    if (!this.reduced) {
      const ambCount = this.isMobile() ? 60 : 110;
      this.ambient = [];
      for (let i = 0; i < ambCount; i++) this.ambient.push(this.newAmbient());
    }
    this.nextCometIn = rand(15000, 35000);
  }

  private newAmbient(): Amb {
    const hues = [190, 260, 215];
    return {
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      vx: rand(-0.05, 0.05),
      vy: rand(-0.05, 0.05),
      r: rand(0.6, 1.8),
      hue: hues[Math.floor(Math.random() * hues.length)],
    };
  }

  resize(w: number, h: number, dpr: number) {
    const sx = w > 0 && this.w > 0 ? w / this.w : 1;
    const sy = h > 0 && this.h > 0 ? h / this.h : 1;
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    for (const s of this.stars) {
      s.x *= sx;
      s.y *= sy;
    }
    for (const n of this.nebulae) {
      n.x *= sx;
      n.y *= sy;
      n.r *= (sx + sy) / 2;
    }
    for (const a of this.ambient) {
      a.x *= sx;
      a.y *= sy;
    }
  }

  private addSpark(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    hue: number,
    size: number,
    bh?: boolean
  ) {
    const cap = this.sparkCap();
    if (this.sparks.length >= cap) this.sparks.splice(0, this.sparks.length - cap);
    this.sparks.push({ x, y, vx, vy, life, maxLife: life, hue, size, bh });
  }

  emitSparkGraded(x: number, y: number, key: string) {
    if (this.reduced) return;
    const k = key.toLowerCase();
    const isSpace = key === " ";
    const isPunct = /[^a-zA-Z\s]/.test(key);
    const isCommon = COMMON_KEYS.has(k) || VOWELS.has(k);

    if (isSpace) {
      this.emitRing(x, y);
      this.updateCombo();
      return;
    }

    let count: number;
    let hue: number;
    let size: number;

    if (isPunct) {
      count = 3 + Math.floor(Math.random() * 3);
      hue = 190;
      size = 2.2;
    } else if (isCommon) {
      count = 1 + Math.floor(Math.random() * 2);
      hue = Math.random() < 0.7 ? 190 : 200;
      size = 1.4;
    } else {
      count = 2 + Math.floor(Math.random() * 2);
      hue = 195;
      size = 1.8;
    }

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(0.3, 1.4) * (isPunct ? 1.3 : 1);
      this.addSpark(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        rand(350, 500),
        hue,
        size
      );
    }

    this.intensity = clamp(this.intensity + 0.12, 0, 1);
    this.updateCombo();

    if (
      !isPunct &&
      !isSpace &&
      !this.lastCrystalWasRecent &&
      Math.random() < 0.05
    ) {
      this.emitCrystal(x, y, key);
      this.lastCrystalWasRecent = true;
    } else {
      this.lastCrystalWasRecent = false;
    }
  }

  emitRing(x: number, y: number) {
    if (this.reduced) return;
    this.rings.push({ x, y, life: 200, maxLife: 200 });
  }

  emitCrystal(x: number, y: number, char: string) {
    if (this.reduced) return;
    this.crystals.push({
      x,
      y,
      char,
      life: 650,
      maxLife: 650,
      shattered: false,
    });
  }

  private updateCombo() {
    const now = performance.now();
    if (now - this.lastKeystroke < 400) {
      this.comboCharge = clamp(this.comboCharge + 0.04, 0, 1);
    } else {
      this.comboCharge = clamp(this.comboCharge + 0.02, 0, 1);
    }
    this.lastKeystroke = now;
  }

  triggerBlackHole(
    glyphs: { x: number; y: number }[],
    cx: number,
    cy: number
  ) {
    if (this.reduced) return;
    const maxR = this.isMobile() ? 90 : 140;
    this.bh = { cx, cy, start: performance.now(), maxR };

    for (const g of glyphs) {
      const dx = cx - g.x;
      const dy = cy - g.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp = rand(0.2, 0.5);
      this.addSpark(
        g.x,
        g.y,
        (dx / dist) * sp + rand(-0.3, 0.3),
        (dy / dist) * sp + rand(-0.3, 0.3),
        rand(1800, 2400),
        190,
        1.8,
        true
      );
    }
  }

  setMood(sentiment: number) {
    if (sentiment > 0.2) this.moodHue = 200;
    else if (sentiment < -0.2) this.moodHue = 300;
    else this.moodHue = 240;
  }

  setPointer(x: number, y: number) {
    this.pointerX = x;
    this.pointerY = y;
  }

  triggerMilestoneComet() {
    if (this.reduced) return;
    const t = performance.now();
    if (t - this.lastDoubleComet < 30000) return;
    this.lastDoubleComet = t;
    this.spawnDoubleComet();
  }

  nudge(n: number) {
    this.intensity = clamp(this.intensity + n, 0, 1);
  }

  private spawnComet(t: number) {
    if (this.reduced || this.comets.length > 0) return;
    const fromLeft = Math.random() < 0.5;
    const startY = rand(-50, this.h * 0.55);
    const startX = fromLeft ? -50 : this.w + 50;
    const ang = fromLeft ? rand(0.18, 0.5) : Math.PI - rand(0.18, 0.5);
    const sp = rand(8, 13);
    this.comets.push({
      x: startX,
      y: startY,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: 0,
      maxLife: 1400,
      trail: [],
      persistent: Math.random() < 0.2,
    });
    this.lastComet = t;
    this.nextCometIn = rand(15000, 40000);
  }

  private spawnDoubleComet() {
    const fromLeft = Math.random() < 0.5;
    const startY = rand(-50, this.h * 0.5);
    const startX = fromLeft ? -50 : this.w + 50;
    const ang = fromLeft ? rand(0.18, 0.5) : Math.PI - rand(0.18, 0.5);
    const sp = rand(8, 12);
    const sep = 80;
    for (let i = 0; i < 2; i++) {
      const offset = (i - 0.5) * sep;
      this.comets.push({
        x: startX,
        y: startY + offset,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: 0,
        maxLife: 1600,
        trail: [],
        persistent: false,
      });
    }
  }

  update(dt: number, t: number) {
    if (!this.reduced) {
      const sinceKey = t - this.lastKeystroke;
      if (sinceKey > 100) {
        this.comboCharge = clamp(
          this.comboCharge - dt * 0.0008,
          0,
          1
        );
      }
      this.intensity = clamp(this.intensity - dt * 0.0008, 0, 1);
      this.intensity = Math.max(this.intensity, this.comboCharge * 0.5);

      if (t - this.lastComet > this.nextCometIn) this.spawnComet(t);
    }

    const prevPointerXCur = this.pointerXCur;
    const prevPointerYCur = this.pointerYCur;

    this.pointerXCur += (this.pointerX - this.pointerXCur) * 0.08;
    this.pointerYCur += (this.pointerY - this.pointerYCur) * 0.08;
    this.moodHueCur += (this.moodHue - this.moodHueCur) * 0.02;

    const pDx = this.pointerXCur - prevPointerXCur;
    const pDy = this.pointerYCur - prevPointerYCur;
    const pDist = Math.sqrt(pDx * pDx + pDy * pDy);
    
    if (!this.reduced && pDist > 0.4) {
      const particleCount = Math.min(2, Math.floor(pDist / 2.5) + 1);
      for (let i = 0; i < particleCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rand(0.15, 0.45);
        const size = rand(0.9, 1.6);
        const life = rand(450, 750);
        const hue = this.moodHueCur + rand(-18, 18);
        this.addSpark(
          this.pointerXCur + rand(-3, 3),
          this.pointerYCur + rand(-3, 3),
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          life,
          hue,
          size
        );
      }
    }

    let bhRadius = 0;
    let bhProgress = 0;
    const bhActive = this.bh !== null;
    if (this.bh) {
      bhProgress = clamp((t - this.bh.start) / 2800, 0, 1);
      if (bhProgress < 0.25) {
        const ease = bhProgress / 0.25;
        bhRadius = this.bh.maxR * (1 - Math.pow(1 - ease, 3));
      } else if (bhProgress < 0.85) {
        const stableProgress = (bhProgress - 0.25) / 0.6;
        const pulsation = 1 + 0.04 * Math.sin(stableProgress * Math.PI * 18);
        bhRadius = this.bh.maxR * pulsation;
      } else {
        const collapseProgress = (bhProgress - 0.85) / 0.15;
        bhRadius = this.bh.maxR * Math.max(0, 1 - Math.pow(collapseProgress, 2));
      }
    }

    if (!this.reduced) {
      for (const s of this.stars) {
        s.y += 0.02 + s.layer * 0.012;
        if (s.y > this.h) {
          s.y = 0;
          s.x = Math.random() * this.w;
        }
        s.twPhase += s.twSpeed * dt * 0.001;
      }
      for (const n of this.nebulae) n.phase += n.speed * dt;

      const boost = 1 + (this.intensity + this.comboCharge) * 1.5;
      for (const a of this.ambient) {
        a.x += a.vx * boost;
        a.y += a.vy * boost;
        if (bhActive && this.bh) {
          const dx = this.bh.cx - a.x;
          const dy = this.bh.cy - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist < bhRadius * 3) {
            const pullForce = 0.22 * (1 + 10 / dist);
            const orbitForce = 0.16 * (1 + 5 / dist);
            a.vx += (dx / dist) * pullForce + (-dy / dist) * orbitForce;
            a.vy += (dy / dist) * pullForce + (dx / dist) * orbitForce;
            a.vx *= 0.93;
            a.vy *= 0.93;
          } else {
            const pullForce = 0.06;
            a.vx += (dx / dist) * pullForce;
            a.vy += (dy / dist) * pullForce;
          }
        }
        if (a.x < 0) a.x = this.w;
        else if (a.x > this.w) a.x = 0;
        if (a.y < 0) a.y = this.h;
        else if (a.y > this.h) a.y = 0;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      if (s.bh && this.bh) {
        const dx = this.bh.cx - s.x;
        const dy = this.bh.cy - s.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const elapsed = t - this.bh.start;
        
        const pullPower = (0.04 + (elapsed / 2800) * 0.1) * (1 + 20 / dist);
        s.vx += (dx / dist) * pullPower;
        s.vy += (dy / dist) * pullPower;
        
        const orbitPower = (0.08 + (elapsed / 2800) * 0.08) * (1 + 10 / dist);
        s.vx += (-dy / dist) * orbitPower;
        s.vy += (dx / dist) * orbitPower;
        
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.95;
        s.vy *= 0.95;
        
        if (dist < Math.max(8, bhRadius * 0.95)) {
          s.life = 0;
        }
      } else {
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy *= 0.96;
      }
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i];
      c.life -= dt;
      if (!c.shattered && c.life < c.maxLife - 250) {
        c.shattered = true;
        const n = 6 + Math.floor(Math.random() * 5);
        for (let j = 0; j < n; j++) {
          const a = Math.random() * Math.PI * 2;
          const sp = rand(0.5, 2);
          this.addSpark(
            c.x,
            c.y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            rand(300, 500),
            190,
            1.5
          );
        }
      }
      if (c.life <= 0) this.crystals.splice(i, 1);
    }

    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i];
      c.x += c.vx;
      c.y += c.vy;
      c.life += dt;
      c.trail.push({ x: c.x, y: c.y, life: 600 });
      if (c.trail.length > 42) c.trail.shift();
      for (const tr of c.trail) tr.life -= dt;
      if (c.persistent && c.trail.length > 0 && c.life % 100 < dt) {
        this.persistentTrails.push({
          x: c.x,
          y: c.y,
          life: 3000,
          maxLife: 3000,
        });
      }
      if (
        c.x < -120 ||
        c.x > this.w + 120 ||
        c.y > this.h + 120 ||
        c.life > c.maxLife
      ) {
        this.comets.splice(i, 1);
      }
    }

    for (let i = this.persistentTrails.length - 1; i >= 0; i--) {
      this.persistentTrails[i].life -= dt;
      if (this.persistentTrails[i].life <= 0)
        this.persistentTrails.splice(i, 1);
    }

    if (this.bh) {
      const elapsed = t - this.bh.start;
      const progress = elapsed / 2800;
      
      if (progress >= 0.85 && !this.bh.hasImploded) {
        this.bh.hasImploded = true;
        this.emitRing(this.bh.cx, this.bh.cy);
        for (let j = 0; j < 15; j++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = rand(3, 8);
          this.addSpark(
            this.bh.cx,
            this.bh.cy,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            rand(500, 800),
            190,
            2.0
          );
        }
      }
      
      if (elapsed > 2800) {
        this.bh = null;
      }
    }
  }

  private lensDisplacement(
    sx: number,
    sy: number,
    cx: number,
    cy: number,
    eventR: number,
    lensR: number,
    out: { dx: number; dy: number }
  ): void {
    const dx = sx - cx;
    const dy = sy - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1 || dist > lensR) {
      out.dx = 0;
      out.dy = 0;
      return;
    }
    const factor =
      dist < eventR
        ? (eventR / dist) * 0.3
        : ((lensR - dist) / (lensR - eventR)) * 0.3;
    out.dx = (dx / dist) * factor * eventR;
    out.dy = (dy / dist) * factor * eventR;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    const bhProgress = this.bh
      ? clamp((performance.now() - this.bh.start) / 2800, 0, 1)
      : 0;
    
    let bhRadius = 0;
    if (this.bh) {
      if (bhProgress < 0.25) {
        const ease = bhProgress / 0.25;
        bhRadius = this.bh.maxR * (1 - Math.pow(1 - ease, 3));
      } else if (bhProgress < 0.85) {
        const stableProgress = (bhProgress - 0.25) / 0.6;
        const pulsation = 1 + 0.04 * Math.sin(stableProgress * Math.PI * 18);
        bhRadius = this.bh.maxR * pulsation;
      } else {
        const collapseProgress = (bhProgress - 0.85) / 0.15;
        bhRadius = this.bh.maxR * Math.max(0, 1 - Math.pow(collapseProgress, 2));
      }
    }

    ctx.globalCompositeOperation = "source-over";
    for (const n of this.nebulae) {
      const r = n.r * (0.9 + 0.1 * Math.sin(n.phase));
      const hue = this.reduced ? 240 : this.moodHueCur + (n.hue - 240);
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, r);
      g.addColorStop(0, `hsla(${hue}, 70%, 50%, 0.10)`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(n.x - r, n.y - r, r * 2, r * 2);
    }

    if (this.bh && bhProgress > 0.01) {
      const dimR = this.bh.maxR * 4;
      const g = ctx.createRadialGradient(
        this.bh.cx,
        this.bh.cy,
        0,
        this.bh.cx,
        this.bh.cy,
        dimR
      );
      g.addColorStop(0, "rgba(0,0,0,0.06)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    ctx.globalCompositeOperation = "lighter";

    const twBase = this.reduced ? 0.6 : 0.4;
    const lensOut = { dx: 0, dy: 0 };

    for (const s of this.stars) {
      let sx = s.x;
      let sy = s.y;

      if (this.bh && bhProgress > 0.01) {
        const lensR = this.bh.maxR * 1.6;
        this.lensDisplacement(
          sx,
          sy,
          this.bh.cx,
          this.bh.cy,
          bhRadius,
          lensR,
          lensOut
        );
        sx += lensOut.dx;
        sy += lensOut.dy;
      }

      sx = ((sx % this.w) + this.w) % this.w;
      sy = ((sy % this.h) + this.h) % this.h;

      const tw =
        twBase +
        (this.reduced ? 0 : 0.5 * (0.5 + 0.5 * Math.sin(s.twPhase)));
      ctx.globalAlpha = tw;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!this.reduced) {
      const baseA = 0.1 + (this.intensity + this.comboCharge * 0.5) * 0.3;
      for (const a of this.ambient) {
        ctx.globalAlpha = baseA;
        ctx.fillStyle = `hsl(${a.hue}, 90%, 70%)`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      
      // Draw pointer stardust glow (aura)
      const auraR = 70;
      const auraG = ctx.createRadialGradient(
        this.pointerXCur,
        this.pointerYCur,
        0,
        this.pointerXCur,
        this.pointerYCur,
        auraR
      );
      auraG.addColorStop(0, `hsla(${this.moodHueCur}, 85%, 65%, 0.10)`);
      auraG.addColorStop(0.5, `hsla(${this.moodHueCur}, 85%, 65%, 0.03)`);
      auraG.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = auraG;
      ctx.beginPath();
      ctx.arc(this.pointerXCur, this.pointerYCur, auraR, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.globalAlpha = 1;
    }

    for (const pt of this.persistentTrails) {
      const a = clamp(pt.life / pt.maxLife, 0, 1) * 0.15;
      ctx.globalAlpha = a;
      ctx.fillStyle = "hsl(40, 95%, 65%)";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const s of this.sparks) {
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = `hsl(${s.hue}, 95%, 78%)`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * a + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const r of this.rings) {
      const progress = 1 - r.life / r.maxLife;
      const radius = progress * 30;
      const a = clamp(r.life / r.maxLife, 0, 1) * 0.5;
      ctx.globalAlpha = a;
      ctx.strokeStyle = "hsl(190, 95%, 70%)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const c of this.crystals) {
      if (!c.shattered) {
        const a = clamp(c.life / c.maxLife, 0, 1);
        ctx.globalAlpha = a * 0.4;
        ctx.strokeStyle = "hsl(190, 95%, 75%)";
        ctx.lineWidth = 0.8;
        ctx.font = "16px Inter, sans-serif";
        ctx.strokeText(c.char, c.x, c.y);
      }
    }
    ctx.globalAlpha = 1;

    for (const c of this.comets) {
      for (let i = 0; i < c.trail.length; i++) {
        const tr = c.trail[i];
        const a = clamp(tr.life / 600, 0, 1) * (i / c.trail.length);
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = "hsl(40, 95%, 65%)";
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 1.5 * a + 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.bh && bhProgress > 0.01 && bhProgress < 0.99) {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(this.bh.cx, this.bh.cy, bhRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = "lighter";
      
      // Outer Gravitational Lensing Glow (violet-indigo aura)
      const lensG = ctx.createRadialGradient(
        this.bh.cx,
        this.bh.cy,
        bhRadius * 0.95,
        this.bh.cx,
        this.bh.cy,
        bhRadius * 1.6
      );
      lensG.addColorStop(0, "rgba(167, 139, 250, 0.35)"); // violet
      lensG.addColorStop(0.4, "rgba(103, 232, 249, 0.15)"); // cyan
      lensG.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = lensG;
      ctx.beginPath();
      ctx.arc(this.bh.cx, this.bh.cy, bhRadius * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Accretion Disk (high-intensity cyan-white core)
      const diskG = ctx.createRadialGradient(
        this.bh.cx,
        this.bh.cy,
        bhRadius * 0.85,
        this.bh.cx,
        this.bh.cy,
        bhRadius * 1.15
      );
      diskG.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      diskG.addColorStop(0.3, "rgba(103, 232, 249, 0.85)"); // cyan
      diskG.addColorStop(0.7, "rgba(167, 139, 250, 0.3)"); // violet
      diskG.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = diskG;
      ctx.beginPath();
      ctx.arc(this.bh.cx, this.bh.cy, bhRadius * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.bh && bhProgress >= 0.99) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = "#67E8F9";
      ctx.beginPath();
      ctx.arc(this.bh.cx, this.bh.cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
