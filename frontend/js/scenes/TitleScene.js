import { Scene } from '../engine/Scene.js';
import { Fog } from '../entities/Fog.js';

export class TitleScene extends Scene {
  constructor() {
    super('title');
    this.fog = new Fog({ density: 0.24, wispCount: 10 });
    this.phase = 0;
    this.stars = [];
    this._unsubKey = null;
    this._initStars(55);
  }

  _initStars(count) {
    this.stars = [];
    for (let i = 0; i < count; i += 1) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.56,
        size: 0.6 + Math.random() * 1.4,
        twinkleOffset: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.2 + Math.random() * 2.2,
      });
    }
  }

  onEnter() {
    this.phase = 0;
    this._unsubKey = this.game.events.on('input:keydown', ({ code }) => {
      if (code === 'Enter') {
        this.game.events.emit('menu:startRequest');
      }
    });
  }

  onExit() {
    if (this._unsubKey) this._unsubKey();
  }

  onResize(width, height) {
    this.fog.resize(width, height);
  }

  update(dt) {
    this.phase += dt;
    this.fog.update(dt);
  }

  render(ctx) {
    const { width, height } = this.game;
    const horizonY = height * 0.62;

    // 1. Coastal twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#040a14');
    sky.addColorStop(0.42, '#0b1c33');
    sky.addColorStop(0.78, '#13314d');
    sky.addColorStop(1, '#2a4d69');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY + 2);

    // 2. Warm atmospheric horizon glow
    const sunX = width * 0.68;
    const horizonGlow = ctx.createRadialGradient(
      sunX,
      horizonY,
      10,
      sunX,
      horizonY,
      width * 0.48
    );
    horizonGlow.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
    horizonGlow.addColorStop(0.35, 'rgba(56, 189, 248, 0.14)');
    horizonGlow.addColorStop(1, 'rgba(11, 28, 51, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, width, horizonY);

    // 3. Subtle twinkling stars
    for (const s of this.stars) {
      const alpha = 0.35 + 0.55 * ((Math.sin(this.phase * s.twinkleSpeed + s.twinkleOffset) + 1) * 0.5);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Lighthouse coordinates on the right coastal headland
    const lhX = width * 0.77;
    const cliffTopY = horizonY - height * 0.08;
    const towerH = Math.min(height * 0.3, 180);
    const lanternY = cliffTopY - towerH + 14;

    // 5. Rotating Fresnel Lighthouse Beam (behind mist & in front of sky)
    const beamSweep = Math.sin(this.phase * 0.65);
    const beamLength = width * 0.92;
    const beamSpread = 0.11;
    const baseAngle = Math.PI + beamSweep * 0.22; // Sweeps left across the ocean horizon
    const beamIntensity = 0.16 + 0.08 * Math.cos(this.phase * 1.3);

    this._renderBeam(ctx, lhX, lanternY, baseAngle, beamLength, beamSpread, beamIntensity);
    this._renderBeam(ctx, lhX, lanternY, 0.06 - beamSweep * 0.1, beamLength * 0.55, 0.09, beamIntensity * 0.55);

    // 6. Distant headland silhouettes
    ctx.fillStyle = '#091522';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.quadraticCurveTo(width * 0.18, horizonY - height * 0.06, width * 0.36, horizonY);
    ctx.closePath();
    ctx.fill();

    // Right cliff supporting the lighthouse
    ctx.fillStyle = '#08111c';
    ctx.beginPath();
    ctx.moveTo(width * 0.61, horizonY + 12);
    ctx.quadraticCurveTo(width * 0.68, cliffTopY - 4, lhX - 18, cliffTopY);
    ctx.lineTo(width, cliffTopY + 18);
    ctx.lineTo(width, horizonY + 16);
    ctx.closePath();
    ctx.fill();

    // 7. Lighthouse tower
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.moveTo(lhX - 18, cliffTopY + 2);
    ctx.lineTo(lhX + 18, cliffTopY + 2);
    ctx.lineTo(lhX + 11, lanternY + 14);
    ctx.lineTo(lhX - 11, lanternY + 14);
    ctx.closePath();
    ctx.fill();

    // Red coastal stripe
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(lhX - 15.5, cliffTopY - towerH * 0.32);
    ctx.lineTo(lhX + 15.5, cliffTopY - towerH * 0.32);
    ctx.lineTo(lhX + 13.8, cliffTopY - towerH * 0.56);
    ctx.lineTo(lhX - 13.8, cliffTopY - towerH * 0.56);
    ctx.closePath();
    ctx.fill();

    // Gallery deck & lantern room
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lhX - 15, lanternY + 10, 30, 5);
    ctx.fillRect(lhX - 10, lanternY - 12, 20, 4);

    // Roof dome
    ctx.beginPath();
    ctx.arc(lhX, lanternY - 12, 10, Math.PI, 0);
    ctx.fillStyle = '#991b1b';
    ctx.fill();

    // Glowing Fresnel lantern core
    const lanternGlow = ctx.createRadialGradient(lhX, lanternY, 2, lhX, lanternY, 44);
    lanternGlow.addColorStop(0, 'rgba(254, 249, 195, 1)');
    lanternGlow.addColorStop(0.28, 'rgba(251, 191, 36, 0.72)');
    lanternGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = lanternGlow;
    ctx.beginPath();
    ctx.arc(lhX, lanternY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(lhX - 7, lanternY - 8, 14, 18);

    // 8. Animated Ocean Layers
    const ocean = ctx.createLinearGradient(0, horizonY, 0, height);
    ocean.addColorStop(0, '#0f2b42');
    ocean.addColorStop(0.35, '#091d2f');
    ocean.addColorStop(1, '#040b13');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Beam shimmer reflection on water
    const reflectX = width * 0.56 + beamSweep * 80;
    const reflectGrad = ctx.createRadialGradient(
      reflectX,
      horizonY + (height - horizonY) * 0.2,
      8,
      reflectX,
      horizonY + (height - horizonY) * 0.28,
      width * 0.34
    );
    reflectGrad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
    reflectGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
    reflectGrad.addColorStop(1, 'rgba(9, 29, 47, 0)');
    ctx.fillStyle = reflectGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Layered animated wave crests
    const layers = [
      { yOffset: 0.08, amp: 4, freq: 0.012, speed: 1.0, color: 'rgba(148, 210, 255, 0.12)' },
      { yOffset: 0.24, amp: 7, freq: 0.009, speed: 1.45, color: 'rgba(56, 189, 248, 0.11)' },
      { yOffset: 0.48, amp: 10, freq: 0.007, speed: 1.9, color: 'rgba(14, 116, 144, 0.18)' },
      { yOffset: 0.74, amp: 12, freq: 0.0055, speed: 2.35, color: 'rgba(6, 20, 34, 0.52)' },
    ];

    layers.forEach((layer, idx) => {
      const baseY = horizonY + (height - horizonY) * layer.yOffset;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 18) {
        const y =
          baseY +
          Math.sin(x * layer.freq + this.phase * layer.speed + idx * 1.3) * layer.amp +
          Math.cos(x * layer.freq * 1.8 - this.phase * layer.speed * 0.7) * (layer.amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.fill();

      // Thin highlight crest
      ctx.beginPath();
      for (let x = 0; x <= width; x += 18) {
        const y =
          baseY +
          Math.sin(x * layer.freq + this.phase * layer.speed + idx * 1.3) * layer.amp +
          Math.cos(x * layer.freq * 1.8 - this.phase * layer.speed * 0.7) * (layer.amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 9. Atmospheric sea mist
    this.fog.render(ctx, [
      { x: lhX, y: lanternY, radius: 220, intensity: 0.12 },
      { x: sunX, y: horizonY, radius: 260, intensity: 0.08 },
    ]);
  }

  _renderBeam(ctx, x, y, angle, length, spread, alpha) {
    const x1 = x + Math.cos(angle - spread) * length;
    const y1 = y + Math.sin(angle - spread) * length;
    const x2 = x + Math.cos(angle + spread) * length;
    const y2 = y + Math.sin(angle + spread) * length;

    const grad = ctx.createRadialGradient(x, y, 8, x, y, length);
    grad.addColorStop(0, `rgba(254, 249, 195, ${(alpha * 2.1).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(251, 191, 36, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.7, `rgba(56, 189, 248, ${(alpha * 0.4).toFixed(3)})`);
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
