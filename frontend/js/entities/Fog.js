export class Fog {
  constructor({ density = 0.28, wispCount = 12 } = {}) {
    this.density = density;
    this.wisps = [];
    this.width = 960;
    this.height = 560;
    this._initWisps(wispCount);
  }

  _initWisps(count) {
    this.wisps = [];
    for (let i = 0; i < count; i += 1) {
      this.wisps.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: 90 + Math.random() * 140,
        vx: (Math.random() * 18 + 6) * (Math.random() > 0.5 ? 1 : -1),
        vy: (Math.random() - 0.5) * 8,
        alpha: 0.04 + Math.random() * 0.06,
      });
    }
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    for (const wisp of this.wisps) {
      wisp.x = Math.min(wisp.x, width);
      wisp.y = Math.min(wisp.y, height);
    }
  }

  update(dt) {
    for (const wisp of this.wisps) {
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;

      if (wisp.x - wisp.radius > this.width) wisp.x = -wisp.radius;
      if (wisp.x + wisp.radius < 0) wisp.x = this.width + wisp.radius;
      if (wisp.y - wisp.radius > this.height) wisp.y = -wisp.radius;
      if (wisp.y + wisp.radius < 0) wisp.y = this.height + wisp.radius;
    }
  }

  render(ctx, lightSources = []) {
    if (this.density <= 0) return;

    ctx.save();

    // Base atmospheric veil
    ctx.fillStyle = `rgba(8, 16, 26, ${(this.density * 0.42).toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Drifting fog wisps
    for (const wisp of this.wisps) {
      const grad = ctx.createRadialGradient(
        wisp.x,
        wisp.y,
        wisp.radius * 0.1,
        wisp.x,
        wisp.y,
        wisp.radius
      );
      const a = wisp.alpha * (0.6 + this.density);
      grad.addColorStop(0, `rgba(148, 163, 184, ${a.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wisp.x, wisp.y, wisp.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle light clearing halos around active sources (player / theodolite / beacons)
    for (const source of lightSources) {
      const r = source.radius || 110;
      const grad = ctx.createRadialGradient(source.x, source.y, r * 0.15, source.x, source.y, r);
      grad.addColorStop(0, `rgba(56, 189, 248, ${(source.intensity ?? 0.12).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(source.x, source.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
