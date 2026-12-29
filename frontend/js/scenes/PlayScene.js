import { Scene } from '../engine/Scene.js';
import { Player } from '../entities/Player.js';
import { Laser } from '../entities/Laser.js';
import { Fog } from '../entities/Fog.js';
import { HUD } from '../entities/HUD.js';
import { createDefaultLevels } from '../world/Level.js';

export class PlayScene extends Scene {
  constructor() {
    super('play');
    this.levels = createDefaultLevels();
    this.levelIndex = 0;
    this.level = this.levels[0];

    this.player = new Player();
    this.laser = new Laser();
    this.fog = new Fog();
    this.hud = new HUD();

    this._unsubKey = null;
  }

  onEnter(params = {}) {
    this.levelIndex = params.levelIndex ?? 0;
    this.loadLevel(this.levelIndex);

    this._unsubKey = this.game.events.on('input:keydown', ({ code }) => {
      if (code === 'KeyP') {
        this.game.togglePause();
      } else if (code === 'KeyR') {
        this.resetLevel();
      } else if (code === 'KeyN') {
        this.nextLevel();
      } else if (code === 'Escape') {
        this.game.scenes.switchTo('title');
      }
    });
  }

  onExit() {
    if (this._unsubKey) this._unsubKey();
  }

  loadLevel(index) {
    this.levelIndex = (index + this.levels.length) % this.levels.length;
    this.level = this.levels[this.levelIndex];
    this.level.build(this.game.width, this.game.height);

    const spawn = this.level.getSpawnPoint(this.game.width, this.game.height);
    this.player.setPosition(spawn.x, spawn.y);

    this.fog.density = this.level.fogDensity;
    this.fog.resize(this.game.width, this.game.height);

    this.hud.showBanner(`${this.level.name}`, 2.2);
    this.game.events.emit('level:loaded', {
      index: this.levelIndex,
      name: this.level.name,
      beaconsTotal: this.level.beacons.length,
    });
  }

  resetLevel() {
    this.level.resetBeacons();
    const spawn = this.level.getSpawnPoint(this.game.width, this.game.height);
    this.player.setPosition(spawn.x, spawn.y);
    this.hud.showBanner('Level Reset', 1.4);
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
  }

  onResize(width, height) {
    this.fog.resize(width, height);
    if (this.level) {
      this.level.build(width, height);
      const spawn = this.level.getSpawnPoint(width, height);
      this.player.setPosition(spawn.x, spawn.y);
    }
  }

  update(dt) {
    const bounds = { width: this.game.width, height: this.game.height };
    const { theodolite, obstacles, beacons } = this.level;

    this.player.update(dt, this.game.input, bounds, obstacles);
    theodolite.update(dt, this.game.input);

    const origin = theodolite.getEmitterOrigin();
    const hitBeacon = this.laser.update(
      dt,
      origin,
      theodolite.angle,
      theodolite.maxRange,
      bounds,
      obstacles,
      beacons
    );

    let newlyActivated = false;
    for (const beacon of beacons) {
      const activated = beacon.update(dt, hitBeacon === beacon);
      if (activated) {
        newlyActivated = true;
        this.game.events.emit('beacon:activated', { id: beacon.id });
      }
    }

    if (newlyActivated && this.level.isComplete() && !this.level.completed) {
      this.level.completed = true;
      this.hud.showBanner('All Beacons Aligned! Press N for next sector', 4.0);
      this.game.events.emit('level:complete', { name: this.level.name });
    }

    this.fog.update(dt);
    this.hud.update(dt);
  }

  render(ctx) {
    const { width, height } = this.game;
    const { theodolite, beacons } = this.level;

    this.level.renderTerrain(ctx, width, height);

    for (const beacon of beacons) {
      beacon.render(ctx);
    }

    this.laser.render(ctx);
    theodolite.render(ctx);
    this.player.render(ctx);

    const lightSources = [
      { x: this.player.x, y: this.player.y, radius: 130, intensity: 0.1 },
      { x: theodolite.x, y: theodolite.y, radius: 180, intensity: 0.12 },
      ...beacons.map((b) => ({
        x: b.x,
        y: b.y,
        radius: b.activated ? 160 : 85,
        intensity: b.activated ? 0.14 : 0.06,
      })),
    ];
    this.fog.render(ctx, lightSources);

    this.hud.render(ctx, width, height, {
      fps: this.game.fps,
      dt: this.game.dt,
      levelName: this.level.name,
      azimuthDeg: theodolite.getAzimuthDeg(),
      beaconsActive: this.level.getActivatedCount(),
      beaconsTotal: beacons.length,
      paused: this.game.paused,
      laserLength: this.laser.length,
      laserHit: this.laser.hitBeaconId,
    });
  }
}
