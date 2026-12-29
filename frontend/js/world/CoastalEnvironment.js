/**
 * Reusable high-performance 2D Coastal Lighthouse Environment renderer.
 * - Heavy static layers (sky, distant islands, rocky cliffs, deep chasm, lighthouse, beacon station)
 *   are baked into an offscreen canvas on resize so per-frame rendering stays fast at 60 FPS.
 * - Dynamic layers (moon glow, rotating Fresnel beam, ocean swells, foam, particles) animate smoothly.
 */
export class CoastalEnvironment {
  constructor(options = {}) {
    this.mode = options.mode || 'menu'; // 'menu' | 'play'
    this.width = 960;
    this.height = 560;
    this.phase = 0;

    // Offscreen static backdrop cache
    this._staticCanvas = document.createElement('canvas');
    this._staticCtx = this._staticCanvas.getContext('2d');
    this._dirty = true;

    // Pre-rendered particle sprites for cheap blitting
    this._glowSprite = this._createRadialSprite('rgba(203, 213, 225, 0.5)', 32);
    this._warmSprite = this._createRadialSprite('rgba(253, 224, 71, 0.65)', 24);
    this._spraySprite = this._createRadialSprite('rgba(186, 230, 253, 0.72)', 16);

    // Fixed arrays (no GC churn during update loop)
    this.stars = [];
    this.clouds = [];
    this.sprayParticles = [];
    this.mistParticles = [];
    this.rainMotes = [];
    this.birds = [];

    this._initEntities();
  }

  _createRadialSprite(innerColor, size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.5, innerColor.replace(/[\d.]+\)$/, '0.18)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  _initEntities() {
    this.stars = Array.from({ length: 68 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.52,
      size: 0.6 + Math.random() * 1.4,
      speed: 1.0 + Math.random() * 2.4,
      offset: Math.random() * Math.PI * 2,
    }));

    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: (i / 6) * 1.2 - 0.1,
      y: 0.08 + Math.random() * 0.24,
      w: 0.16 + Math.random() * 0.16,
      h: 0.035 + Math.random() * 0.03,
      speed: 0.006 + Math.random() * 0.008,
      alpha: 0.07 + Math.random() * 0.06,
    }));

    this.sprayParticles = Array.from({ length: 28 }, () => this._makeSprayParticle(true));
    this.mistParticles = Array.from({ length: 16 }, () => this._makeMistParticle(true));
    this.rainMotes = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: -0.04 - Math.random() * 0.03,
      vy: 0.18 + Math.random() * 0.14,
      len: 7 + Math.random() * 8,
      alpha: 0.08 + Math.random() * 0.1,
    }));

    this.birds = Array.from({ length: 4 }, () => ({
      x: Math.random(),
      y: 0.16 + Math.random() * 0.2,
      speed: 0.015 + Math.random() * 0.014,
      flap: Math.random() * Math.PI * 2,
      scale: 0.6 + Math.random() * 0.5,
    }));
  }

  _makeSprayParticle(randomLife = false) {
    // Cluster around the chasm base & right cliff rock impact zone
    const nearChasm = Math.random() < 0.45;
    const baseX = nearChasm ? 0.52 + (Math.random() - 0.5) * 0.08 : 0.64 + (Math.random() - 0.5) * 0.08;
    return {
      x: baseX,
      y: 0.63 + Math.random() * 0.04,
      vx: (Math.random() - 0.5) * 0.035,
      vy: -(0.04 + Math.random() * 0.08),
      size: 6 + Math.random() * 14,
      life: randomLife ? Math.random() : 0,
      maxLife: 0.9 + Math.random() * 0.9,
    };
  }

  _makeMistParticle(randomX = false) {
    return {
      x: randomX ? Math.random() : -0.1,
      y: 0.58 + Math.random() * 0.26,
      vx: 0.01 + Math.random() * 0.018,
      size: 90 + Math.random() * 130,
      alpha: 0.07 + Math.random() * 0.09,
    };
  }

  resize(width, height) {
    const w = Math.max(320, Math.floor(width));
    const h = Math.max(240, Math.floor(height));
    if (w === this.width && h === this.height && !this._dirty) return;
    this.width = w;
    this.height = h;
    this._staticCanvas.width = w;
    this._staticCanvas.height = h;
    this._dirty = true;
    this._bakeStaticLayer();
  }

  _getLayout() {
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.61;
    const cliffTopY = horizonY - h * 0.1;
    const lhX = w * 0.78;
    const towerH = Math.min(h * 0.31, 185);
    const lanternY = cliffTopY - towerH + 14;
    const beaconX = w * 0.22;
    const beaconY = horizonY - h * 0.055;
    return { w, h, horizonY, cliffTopY, lhX, towerH, lanternY, beaconX, beaconY };
  }

  _bakeStaticLayer() {
    const ctx = this._staticCtx;
    const { w, h, horizonY, cliffTopY, lhX, towerH, lanternY, beaconX, beaconY } = this._getLayout();

    ctx.clearRect(0, 0, w, h);

    // 1. Dark coastal sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#02060d');
    sky.addColorStop(0.35, '#071426');
    sky.addColorStop(0.7, '#0f2842');
    sky.addColorStop(1, '#1e425e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Atmospheric horizon glow
    const glow = ctx.createRadialGradient(w * 0.62, horizonY, 10, w * 0.62, horizonY, w * 0.5);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.2)');
    glow.addColorStop(0.4, 'rgba(56, 189, 248, 0.12)');
    glow.addColorStop(1, 'rgba(7, 20, 38, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, horizonY);

    // 2. Moon silhouette + soft atmospheric halo
    const moonX = w * 0.16;
    const moonY = h * 0.17;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 90);
    moonHalo.addColorStop(0, 'rgba(226, 232, 240, 0.34)');
    moonHalo.addColorStop(0.4, 'rgba(148, 163, 184, 0.1)');
    moonHalo.addColorStop(1, 'rgba(7, 20, 38, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(7, 20, 38, 0.72)';
    ctx.beginPath();
    ctx.arc(moonX + 6, moonY - 3, 14, 0, Math.PI * 2);
    ctx.fill();

    // 3. Distant islands (layered atmospheric perspective)
    this._drawDistantIsland(ctx, w * 0.05, horizonY, w * 0.36, h * 0.06, '#0c2238');
    this._drawDistantIsland(ctx, w * 0.32, horizonY, w * 0.24, h * 0.042, '#0a1c2e');
    this._drawDistantIsland(ctx, w * 0.56, horizonY, w * 0.14, h * 0.032, '#09192a');

    // 4. Left rocky islet + Beacon Station structure
    ctx.fillStyle = '#07111c';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, horizonY + 14);
    ctx.lineTo(w * 0.12, beaconY + 12);
    ctx.lineTo(w * 0.26, beaconY + 8);
    ctx.lineTo(w * 0.33, horizonY + 14);
    ctx.closePath();
    ctx.fill();

    // Beacon station platform & mast
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(beaconX - 18, beaconY + 4, 36, 7);
    ctx.fillStyle = '#334155';
    ctx.fillRect(beaconX - 10, beaconY - 10, 20, 14);
    ctx.fillStyle = '#475569';
    ctx.fillRect(beaconX - 2, beaconY - 30, 4, 22);
    // Tiny jetty pier
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(beaconX + 18, beaconY + 10);
    ctx.lineTo(beaconX + 42, horizonY + 6);
    ctx.stroke();

    // 5. Right rocky cliff with deep jagged chasm splitting the headland
    // Inner chasm shadow backdrop
    ctx.fillStyle = '#03080e';
    ctx.beginPath();
    ctx.moveTo(w * 0.44, horizonY + 18);
    ctx.lineTo(w * 0.48, cliffTopY + 16);
    ctx.lineTo(w * 0.58, cliffTopY + 18);
    ctx.lineTo(w * 0.62, horizonY + 28);
    ctx.closePath();
    ctx.fill();

    // Left cliff ridge bordering the chasm
    const leftCliffGrad = ctx.createLinearGradient(0, cliffTopY, 0, horizonY + 30);
    leftCliffGrad.addColorStop(0, '#162435');
    leftCliffGrad.addColorStop(1, '#050b12');
    ctx.fillStyle = leftCliffGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.39, horizonY + 22);
    ctx.lineTo(w * 0.43, cliffTopY + 26);
    ctx.lineTo(w * 0.47, cliffTopY + 12);
    ctx.lineTo(w * 0.51, cliffTopY + 30);
    ctx.lineTo(w * 0.5, horizonY + 32);
    ctx.closePath();
    ctx.fill();

    // Chasm depth shading & rock strata highlights
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.47, cliffTopY + 12);
    ctx.lineTo(w * 0.495, horizonY + 24);
    ctx.stroke();

    // Main lighthouse rocky headland (right of chasm)
    const rightCliffGrad = ctx.createLinearGradient(0, cliffTopY, 0, horizonY + 40);
    rightCliffGrad.addColorStop(0, '#192a3d');
    rightCliffGrad.addColorStop(0.55, '#0b1623');
    rightCliffGrad.addColorStop(1, '#040910');
    ctx.fillStyle = rightCliffGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.55, horizonY + 32);
    ctx.lineTo(w * 0.59, cliffTopY + 18);
    ctx.lineTo(w * 0.65, cliffTopY + 2);
    ctx.lineTo(lhX - 42, cliffTopY);
    ctx.lineTo(w, cliffTopY + 12);
    ctx.lineTo(w, horizonY + 36);
    ctx.closePath();
    ctx.fill();

    // Faceted rock highlights on cliff face
    ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.beginPath();
    ctx.moveTo(w * 0.65, cliffTopY + 2);
    ctx.lineTo(w * 0.72, cliffTopY + 34);
    ctx.lineTo(w * 0.6, cliffTopY + 30);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w * 0.85, cliffTopY + 8);
    ctx.lineTo(w * 0.94, cliffTopY + 44);
    ctx.lineTo(w * 0.8, cliffTopY + 42);
    ctx.closePath();
    ctx.fill();

    // 6. Keeper's cottage beside the lighthouse
    const houseX = lhX + 34;
    const houseY = cliffTopY - 22;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(houseX, houseY, 46, 28);
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(houseX - 5, houseY + 2);
    ctx.lineTo(houseX + 23, houseY - 16);
    ctx.lineTo(houseX + 51, houseY + 2);
    ctx.closePath();
    ctx.fill();
    // Warm cottage window
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(houseX + 10, houseY + 8, 9, 10);
    ctx.fillRect(houseX + 27, houseY + 8, 9, 10);

    // 7. Lighthouse structure (masonry tower + red stripes + gallery + dome)
    const towerGrad = ctx.createLinearGradient(lhX - 20, 0, lhX + 20, 0);
    towerGrad.addColorStop(0, '#94a3b8');
    towerGrad.addColorStop(0.45, '#f1f5f9');
    towerGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = towerGrad;
    ctx.beginPath();
    ctx.moveTo(lhX - 20, cliffTopY + 4);
    ctx.lineTo(lhX + 20, cliffTopY + 4);
    ctx.lineTo(lhX + 12, lanternY + 14);
    ctx.lineTo(lhX - 12, lanternY + 14);
    ctx.closePath();
    ctx.fill();

    // Coastal warning bands
    ctx.fillStyle = '#991b1b';
    this._drawTowerBand(ctx, lhX, cliffTopY + 4, lanternY + 14, 0.25, 0.44);
    this._drawTowerBand(ctx, lhX, cliffTopY + 4, lanternY + 14, 0.64, 0.8);

    // Tower slit windows
    ctx.fillStyle = '#fde047';
    ctx.fillRect(lhX - 2.5, cliffTopY - towerH * 0.28, 5, 9);
    ctx.fillRect(lhX - 2.5, cliffTopY - towerH * 0.54, 5, 9);

    // Gallery deck & railing
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lhX - 17, lanternY + 11, 34, 5);
    ctx.fillRect(lhX - 11, lanternY - 12, 22, 4);

    // Dome roof & lightning rod
    ctx.beginPath();
    ctx.arc(lhX, lanternY - 12, 11, Math.PI, 0);
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lhX, lanternY - 23);
    ctx.lineTo(lhX, lanternY - 31);
    ctx.stroke();

    // Narrow bridge across the chasm toward the lighthouse cliff
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.47, cliffTopY + 14);
    ctx.quadraticCurveTo(w * 0.535, cliffTopY + 28, w * 0.6, cliffTopY + 18);
    ctx.stroke();

    this._dirty = false;
  }

  _drawTowerBand(ctx, lhX, bottomY, topY, t0, t1) {
    const h = bottomY - topY;
    const y0 = bottomY - h * t0;
    const y1 = bottomY - h * t1;
    const hw0 = 20 - (20 - 12) * t0;
    const hw1 = 20 - (20 - 12) * t1;
    ctx.beginPath();
    ctx.moveTo(lhX - hw0, y0);
    ctx.lineTo(lhX + hw0, y0);
    ctx.lineTo(lhX + hw1, y1);
    ctx.lineTo(lhX - hw1, y1);
    ctx.closePath();
    ctx.fill();
  }

  _drawDistantIsland(ctx, startX, horizonY, span, peakH, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(startX, horizonY + 2);
    ctx.quadraticCurveTo(startX + span * 0.28, horizonY - peakH * 0.85, startX + span * 0.5, horizonY - peakH);
    ctx.quadraticCurveTo(startX + span * 0.78, horizonY - peakH * 0.65, startX + span, horizonY + 2);
    ctx.closePath();
    ctx.fill();
  }

  update(dt) {
    this.phase += dt;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.15) c.x = -c.w - 0.05;
    }

    for (let i = 0; i < this.sprayParticles.length; i += 1) {
      const p = this.sprayParticles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.16 * dt; // gravity
      if (p.life >= p.maxLife) {
        this.sprayParticles[i] = this._makeSprayParticle(false);
      }
    }

    for (let i = 0; i < this.mistParticles.length; i += 1) {
      const m = this.mistParticles[i];
      m.x += m.vx * dt;
      if (m.x > 1.18) {
        this.mistParticles[i] = this._makeMistParticle(false);
      }
    }

    for (const r of this.rainMotes) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.y > 1 || r.x < -0.05) {
        r.x = Math.random() * 1.15;
        r.y = -0.04;
      }
    }

    for (const b of this.birds) {
      b.x += b.speed * dt;
      b.flap += dt * 7.5;
      if (b.x > 1.1) {
        b.x = -0.08;
        b.y = 0.15 + Math.random() * 0.22;
      }
    }
  }

  render(ctx) {
    if (this._dirty) this._bakeStaticLayer();

    const { w, h, horizonY, lhX, lanternY, beaconX, beaconY } = this._getLayout();

    // Draw cached static sky, islands, cliffs, chasm, lighthouse, and beacon station
    ctx.drawImage(this._staticCanvas, 0, 0);

    // Subtle twinkling stars
    for (const s of this.stars) {
      const a = 0.28 + 0.55 * ((Math.sin(this.phase * s.speed + s.offset) + 1) * 0.5);
      ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`;
      ctx.fillRect(s.x * w, s.y * h, s.size, s.size);
    }

    // Drifting dark cloud wisps
    for (const c of this.clouds) {
      ctx.fillStyle = `rgba(30, 58, 90, ${c.alpha})`;
      ctx.beginPath();
      ctx.ellipse(c.x * w, c.y * h, c.w * w * 0.5, c.h * h, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant coastal birds
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 1.4;
    for (const b of this.birds) {
      const bx = b.x * w;
      const by = b.y * h;
      const wing = Math.sin(b.flap) * 4 * b.scale;
      const span = 7 * b.scale;
      ctx.beginPath();
      ctx.moveTo(bx - span, by - wing);
      ctx.quadraticCurveTo(bx - span * 0.4, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + span * 0.4, by - 4, bx + span, by - wing);
      ctx.stroke();
    }

    // Rotating Fresnel lighthouse beams
    const sweep = Math.sin(this.phase * 0.58);
    const mainAngle = Math.PI + sweep * 0.22;
    const beamAlpha = 0.16 + 0.08 * Math.cos(this.phase * 1.16);
    this._renderBeam(ctx, lhX, lanternY, mainAngle, w * 0.94, 0.11, beamAlpha);
    this._renderBeam(ctx, lhX, lanternY, 0.08 - sweep * 0.09, w * 0.52, 0.09, beamAlpha * 0.55);

    // Lighthouse lantern core glow sprite
    ctx.drawImage(this._warmSprite, lhX - 38, lanternY - 38, 76, 76);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(lhX - 6, lanternY - 8, 12, 18);

    // Beacon station pulsing signal light
    const bPulse = 0.5 + 0.5 * Math.sin(this.phase * 2.8);
    const bSize = 24 + bPulse * 18;
    ctx.drawImage(this._warmSprite, beaconX - bSize / 2, beaconY - 30 - bSize / 2, bSize, bSize);
    ctx.fillStyle = bPulse > 0.45 ? '#fde047' : '#f97316';
    ctx.beginPath();
    ctx.arc(beaconX, beaconY - 30, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Animated layered ocean waves
    const ocean = ctx.createLinearGradient(0, horizonY, 0, h);
    ocean.addColorStop(0, '#0d263d');
    ocean.addColorStop(0.4, '#081b2c');
    ocean.addColorStop(1, '#030910');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Beam shimmer reflection on water
    const reflectX = w * 0.54 + sweep * 85;
    const reflect = ctx.createRadialGradient(
      reflectX,
      horizonY + (h - horizonY) * 0.2,
      8,
      reflectX,
      horizonY + (h - horizonY) * 0.26,
      w * 0.34
    );
    reflect.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
    reflect.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
    reflect.addColorStop(1, 'rgba(8, 27, 44, 0)');
    ctx.fillStyle = reflect;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    const waveLayers = [
      { yOff: 0.06, amp: 3.5, freq: 0.013, speed: 0.9, fill: 'rgba(148, 210, 255, 0.1)' },
      { yOff: 0.22, amp: 6.5, freq: 0.0095, speed: 1.4, fill: 'rgba(56, 189, 248, 0.1)' },
      { yOff: 0.45, amp: 9.5, freq: 0.0072, speed: 1.85, fill: 'rgba(14, 116, 144, 0.17)' },
      { yOff: 0.72, amp: 12, freq: 0.0056, speed: 2.3, fill: 'rgba(4, 14, 24, 0.55)' },
    ];

    for (let i = 0; i < waveLayers.length; i += 1) {
      const layer = waveLayers[i];
      const baseY = horizonY + (h - horizonY) * layer.yOff;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 22) {
        const y =
          baseY +
          Math.sin(x * layer.freq + this.phase * layer.speed + i * 1.4) * layer.amp +
          Math.cos(x * layer.freq * 1.7 - this.phase * layer.speed * 0.65) * (layer.amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer.fill;
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 22) {
        const y =
          baseY +
          Math.sin(x * layer.freq + this.phase * layer.speed + i * 1.4) * layer.amp +
          Math.cos(x * layer.freq * 1.7 - this.phase * layer.speed * 0.65) * (layer.amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Sea spray particles splashing from cliffs & chasm
    for (const p of this.sprayParticles) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * 0.65;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.drawImage(this._spraySprite, p.x * w - p.size / 2, p.y * h - p.size / 2, p.size, p.size);
    }

    // Drifting mist particles across chasm & ocean
    for (const m of this.mistParticles) {
      ctx.globalAlpha = m.alpha;
      ctx.drawImage(this._glowSprite, m.x * w - m.size / 2, m.y * h - m.size * 0.3, m.size, m.size * 0.6);
    }
    ctx.globalAlpha = 1;

    // Fine coastal rain/mist motes
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of this.rainMotes) {
      const rx = r.x * w;
      const ry = r.y * h;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + r.len);
    }
    ctx.stroke();

    // Darken slightly when used behind active gameplay grid
    if (this.mode === 'play') {
      ctx.fillStyle = 'rgba(5, 10, 18, 0.58)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  _renderBeam(ctx, x, y, angle, length, spread, alpha) {
    const x1 = x + Math.cos(angle - spread) * length;
    const y1 = y + Math.sin(angle - spread) * length;
    const x2 = x + Math.cos(angle + spread) * length;
    const y2 = y + Math.sin(angle + spread) * length;

    const grad = ctx.createRadialGradient(x, y, 8, x, y, length);
    grad.addColorStop(0, `rgba(254, 249, 195, ${(alpha * 2.1).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(251, 191, 36, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(56, 189, 248, ${(alpha * 0.38).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }
}
