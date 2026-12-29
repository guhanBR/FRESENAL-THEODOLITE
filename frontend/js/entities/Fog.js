export class Fog {
  constructor({ density = 0.28, wispCount = 12 } = {}) {
    this.density = density;
    this.refractionEnabled = false;
    this.width = 960;
    this.height = 560;
    this.phase = 0;

    this.wisps = [];
    this.bands = [];
    this.particles = [];

    this._initWisps(wispCount);
    this._initBands(3);
    this._initParticles(32);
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

  _initBands(count) {
    this.bands = [];
    for (let i = 0; i < count; i += 1) {
      this.bands.push({
        x: ((i + 0.5) / count) * this.width,
        width: 72 + Math.random() * 68,
        vx: (18 + Math.random() * 20) * (i % 2 === 0 ? 1 : -1),
        baseStrength: (i % 2 === 0 ? 1 : -1) * (0.045 + Math.random() * 0.045), // radians
        strengthPhase: Math.random() * Math.PI * 2,
        opacity: 0.14 + Math.random() * 0.12,
      });
    }
  }

  _initParticles(count) {
    this.particles = [];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: 10 + Math.random() * 22,
        vy: (Math.random() - 0.5) * 6,
        radius: 1.5 + Math.random() * 2.8,
        alpha: 0.12 + Math.random() * 0.22,
      });
    }
  }

  setRefractionEnabled(enabled) {
    this.refractionEnabled = Boolean(enabled);
  }

  resize(width, height) {
    const prevW = this.width || 1;
    this.width = width;
    this.height = height;
    for (const wisp of this.wisps) {
      wisp.x = Math.min(wisp.x, width);
      wisp.y = Math.min(wisp.y, height);
    }
    for (const band of this.bands) {
      band.x = (band.x / prevW) * width;
    }
    for (const p of this.particles) {
      p.x = Math.min(p.x, width);
      p.y = Math.min(p.y, height);
    }
  }

  /**
   * Computes total laser beam angular deflection (in radians) caused by
   * moving sea fog refraction bands along the segment from origin to target.
   */
  getDeflectionForRay(ox, oy, angle, sampleDist = 260) {
    if (!this.refractionEnabled || this.density <= 0.02) return 0;

    let totalDeflection = 0;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const samples = 5;

    for (let s = 1; s <= samples; s += 1) {
      const dist = (sampleDist * s) / samples;
      const sx = ox + dx * dist;
      const sy = oy + dy * dist;
      if (sx < 0 || sx > this.width || sy < 0 || sy > this.height) break;

      for (const band of this.bands) {
        const half = band.width * 0.5;
        if (Math.abs(sx - band.x) <= half) {
          const centerFactor = 1 - Math.abs(sx - band.x) / half;
          const wave = Math.sin(this.phase * 1.15 + band.strengthPhase);
          totalDeflection += band.baseStrength * wave * centerFactor * this.density * 0.55;
        }
      }
    }

    // Cap deflection to keep aiming fair and solvable
    return Math.max(-0.18, Math.min(0.18, totalDeflection));
  }

  update(dt) {
    this.phase += dt;

    for (const wisp of this.wisps) {
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;

      if (wisp.x - wisp.radius > this.width) wisp.x = -wisp.radius;
      if (wisp.x + wisp.radius < 0) wisp.x = this.width + wisp.radius;
      if (wisp.y - wisp.radius > this.height) wisp.y = -wisp.radius;
      if (wisp.y + wisp.radius < 0) wisp.y = this.height + wisp.radius;
    }

    if (this.refractionEnabled) {
      for (const band of this.bands) {
        band.x += band.vx * dt;
        if (band.x - band.width > this.width) band.x = -band.width * 0.5;
        if (band.x + band.width < 0) band.x = this.width + band.width * 0.5;
      }
    }

    for (const p of this.particles) {
      p.x += p.vx * dt * (0.6 + this.density);
      p.y += p.vy * dt;
      if (p.x > this.width + 6) p.x = -6;
      if (p.y < -6) p.y = this.height + 6;
      if (p.y > this.height + 6) p.y = -6;
    }
  }

  render(ctx, lightSources = []) {
    if (this.density <= 0) return;

    ctx.save();

    // Base atmospheric veil
    ctx.fillStyle = `rgba(8, 16, 26, ${(this.density * 0.36).toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Moving Sea Fog Refraction Bands (only when enabled on level)
    if (this.refractionEnabled) {
      for (const band of this.bands) {
        const half = band.width * 0.5;
        const grad = ctx.createLinearGradient(band.x - half, 0, band.x + half, 0);
        const alpha = (band.opacity * (0.65 + this.density * 0.9)).toFixed(3);
        const shimmer = (0.06 + 0.05 * Math.sin(this.phase * 1.8 + band.strengthPhase)).toFixed(3);

        grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        grad.addColorStop(0.3, `rgba(148, 163, 184, ${alpha})`);
        grad.addColorStop(0.5, `rgba(125, 211, 252, ${shimmer})`);
        grad.addColorStop(0.7, `rgba(148, 163, 184, ${alpha})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(band.x - half, 0, band.width, this.height);

        // Subtle vertical refraction shimmer line down band center
        ctx.strokeStyle = `rgba(186, 230, 253, ${(0.12 * this.density).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([10, 14]);
        ctx.lineDashOffset = -this.phase * 22;
        ctx.beginPath();
        ctx.moveTo(band.x, 0);
        ctx.lineTo(band.x, this.height);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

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

    // Fine drifting fog particles
    ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(0.45, p.alpha * (0.5 + this.density));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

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
