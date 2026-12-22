// Lightweight particle system: drift sparks, boost flames, sand spray,
// shield shards and finish-line confetti. One flat array, no allocations
// beyond the particle objects themselves.

export class Particles {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list.length = 0;
  }

  spawn(p) {
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
    this.list.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, life: 0.5, age: 0,
      size: 3, color: '#ffffff', gravity: 0, drag: 0,
      shape: 'dot', rot: 0, vr: 0, shrink: true,
    }, p));
  }

  burst(x, y, count, opts = {}) {
    const speed = opts.speed ?? 130;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.spawn({
        x, y,
        vx: Math.cos(a) * v + (opts.vx ?? 0),
        vy: Math.sin(a) * v + (opts.vy ?? 0),
        life: (opts.life ?? 0.55) * (0.6 + Math.random() * 0.8),
        size: (opts.size ?? 3.4) * (0.6 + Math.random() * 0.9),
        color: Array.isArray(opts.color)
          ? opts.color[(Math.random() * opts.color.length) | 0]
          : (opts.color ?? '#ffffff'),
        gravity: opts.gravity ?? 0,
        drag: opts.drag ?? 1.6,
        shape: opts.shape ?? 'dot',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 14,
      });
    }
  }

  // A single spark/flame puff trailing behind a kart.
  trail(x, y, vx, vy, color, size = 4, life = 0.32) {
    this.spawn({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 6,
      vx: vx + (Math.random() - 0.5) * 40,
      vy: vy + (Math.random() - 0.5) * 40,
      life: life * (0.7 + Math.random() * 0.6),
      size: size * (0.7 + Math.random() * 0.7),
      color,
      drag: 2.4,
    });
  }

  confetti(x, y, count = 90) {
    const colors = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
      const v = 190 + Math.random() * 260;
      this.spawn({
        x: x + (Math.random() - 0.5) * 60,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 1.5 + Math.random() * 1.3,
        size: 4.5 + Math.random() * 4,
        color: colors[(Math.random() * colors.length) | 0],
        gravity: 300,
        drag: 0.7,
        shape: 'rect',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 16,
        shrink: false,
      });
    }
  }

  update(dt) {
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) {
        list.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = 1 - p.age / p.life;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      const size = p.shrink ? p.size * (0.35 + 0.65 * t) : p.size;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-size / 2, -size / 4, size, size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, size / 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
