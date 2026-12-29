import { Scene } from '../engine/Scene.js';
import { Fog } from '../entities/Fog.js';
import { CoastalEnvironment } from '../world/CoastalEnvironment.js';

export class TitleScene extends Scene {
  constructor() {
    super('title');
    this.environment = new CoastalEnvironment({ mode: 'menu' });
    this.fog = new Fog({ density: 0.2, wispCount: 8 });
    this._unsubKey = null;
  }

  onEnter() {
    this.environment.resize(this.game.width, this.game.height);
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
    this.environment.resize(width, height);
    this.fog.resize(width, height);
  }

  update(dt) {
    this.environment.update(dt);
    this.fog.update(dt);
  }

  render(ctx) {
    const { width, height } = this.game;
    this.environment.render(ctx);
    this.fog.render(ctx, [
      { x: width * 0.78, y: height * 0.25, radius: 220, intensity: 0.1 },
      { x: width * 0.22, y: height * 0.52, radius: 130, intensity: 0.08 },
    ]);
  }
}
