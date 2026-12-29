import { Scene } from '../engine/Scene.js';
import { Fog } from '../entities/Fog.js';

export class TitleScene extends Scene {
  constructor() {
    super('title');
    this.fog = new Fog({ density: 0.35, wispCount: 10 });
    this.phase = 0;
    this._unsubKey = null;
    this._unsubClick = null;
  }

  onEnter() {
    this.phase = 0;
    this._unsubKey = this.game.events.on('input:keydown', ({ code }) => {
      if (code === 'Enter' || code === 'Space') {
        this.game.scenes.switchTo('play', { levelIndex: 0 });
      }
    });
    this._unsubClick = this.game.events.on('input:mousedown', () => {
      this.game.scenes.switchTo('play', { levelIndex: 0 });
    });
  }

  onExit() {
    if (this._unsubKey) this._unsubKey();
    if (this._unsubClick) this._unsubClick();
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
    const cx = width / 2;
    const cy = height / 2;

    // Background
    ctx.fillStyle = '#070c12';
    ctx.fillRect(0, 0, width, height);

    // Animated Fresnel rings preview
    const baseR = Math.min(width, height) * 0.38;
    for (let n = 1; n <= 8; n += 1) {
      const r = baseR * Math.sqrt(n / 8) * (0.96 + Math.sin(this.phase * 0.9 + n * 0.4) * 0.03);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = n % 2 === 0 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = n === 1 ? 2 : 1;
      ctx.stroke();
    }

    // Sweeping optical beam
    const angle = this.phase * 0.55;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * baseR * 1.15, cy + Math.sin(angle) * baseR * 1.15);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    this.fog.render(ctx, [{ x: cx, y: cy, radius: baseR * 0.9, intensity: 0.12 }]);

    // Title text
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('FRESENAL THEODOLITE', cx, cy - 18);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px Consolas, monospace';
    ctx.fillText('2D Optical Alignment Engine  •  Canvas API', cx, cy + 12);

    const blink = 0.55 + Math.sin(this.phase * 3.5) * 0.45;
    ctx.fillStyle = `rgba(56, 189, 248, ${blink.toFixed(2)})`;
    ctx.font = '600 14px Consolas, monospace';
    ctx.fillText('Click canvas or press ENTER / SPACE to start', cx, cy + 58);
    ctx.textAlign = 'left';
  }
}
