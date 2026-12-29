import { EventBus } from './EventBus.js';
import { InputManager } from './InputManager.js';
import { SceneManager } from './SceneManager.js';

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.maxDelta = options.maxDelta ?? 0.05; // Clamp dt to prevent tunneling on tab switch

    this.events = new EventBus();
    this.input = new InputManager(canvas, this.events);
    this.scenes = new SceneManager(this);

    this.width = 960;
    this.height = 560;
    this.dpr = 1;

    this.running = false;
    this.paused = false;
    this._rafId = null;
    this._lastTime = 0;

    // Frame telemetry
    this.elapsed = 0;
    this.dt = 0;
    this.fps = 60;
    this._fpsSamples = [];

    this._loop = this._loop.bind(this);
    this._handleResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._handleResize);
    this._handleResize();
  }

  _handleResize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, Math.floor(rect.width || 960));
    this.height = Math.max(240, Math.floor(rect.height || 560));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.scenes.onResize(this.width, this.height);
    this.events.emit('engine:resize', { width: this.width, height: this.height });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this._lastTime = performance.now();
    this.events.emit('engine:start');
    this._rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this.events.emit('engine:stop');
  }

  togglePause() {
    this.paused = !this.paused;
    this.events.emit('engine:pause', { paused: this.paused });
    return this.paused;
  }

  _loop(now) {
    if (!this.running) return;

    const rawDt = (now - this._lastTime) / 1000;
    this._lastTime = now;
    this.dt = Math.min(Math.max(rawDt, 0), this.maxDelta);

    if (rawDt > 0) {
      this._fpsSamples.push(1 / rawDt);
      if (this._fpsSamples.length > 20) this._fpsSamples.shift();
      this.fps = Math.round(
        this._fpsSamples.reduce((sum, v) => sum + v, 0) / this._fpsSamples.length
      );
    }

    if (!this.paused) {
      this.elapsed += this.dt;
      this.update(this.dt);
    }

    this.render(this.ctx);
    this._rafId = requestAnimationFrame(this._loop);
  }

  update(dt) {
    this.scenes.update(dt);
  }

  render(ctx) {
    ctx.clearRect(0, 0, this.width, this.height);
    this.scenes.render(ctx);
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._handleResize);
    this.input.destroy();
    this.events.clear();
  }
}
