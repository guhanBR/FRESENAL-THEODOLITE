import { Beacon } from '../entities/Beacon.js';
import { Theodolite } from '../entities/Theodolite.js';

export class Level {
  constructor(config = {}) {
    this.id = config.id ?? 1;
    this.name = config.name ?? `Sector ${this.id}`;
    this.fogDensity = config.fogDensity ?? 0.3;
    this.playerSpawn = config.playerSpawn ?? { x: 0.14, y: 0.52 }; // normalized 0..1
    this.theodolitePos = config.theodolitePos ?? { x: 0.24, y: 0.5 };
    this.obstacleDefs = config.obstacles ?? [];
    this.beaconDefs = config.beacons ?? [];

    this.obstacles = [];
    this.beacons = [];
    this.theodolite = null;
    this.completed = false;
  }

  build(width, height) {
    this.obstacles = this.obstacleDefs.map((o) => ({
      x: o.x * width,
      y: o.y * height,
      w: o.w * width,
      h: o.h * height,
      label: o.label || '',
    }));

    this.beacons = this.beaconDefs.map(
      (b, idx) =>
        new Beacon({
          id: b.id || `B-0${idx + 1}`,
          x: b.x * width,
          y: b.y * height,
          radius: b.radius ?? 18,
          chargeTime: b.chargeTime ?? 1.0,
          targetElevation: b.targetElevation ?? 0,
          elevationTolerance: b.elevationTolerance ?? 4.0,
        })
    );

    this.theodolite = new Theodolite({
      x: this.theodolitePos.x * width,
      y: this.theodolitePos.y * height,
      maxRange: Math.hypot(width, height),
    });

    this.completed = false;
  }

  getSpawnPoint(width, height) {
    return {
      x: this.playerSpawn.x * width,
      y: this.playerSpawn.y * height,
    };
  }

  getActivatedCount() {
    return this.beacons.filter((b) => b.activated).length;
  }

  isComplete() {
    return this.beacons.length > 0 && this.getActivatedCount() === this.beacons.length;
  }

  resetBeacons() {
    this.completed = false;
    for (const beacon of this.beacons) {
      beacon.reset();
    }
  }

  renderTerrain(ctx, width, height) {
    // Subtle translucent optical grid overlay so the coastal environment shows through
    const gridSize = 40;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Subtle border frame
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    // Obstacles (structures / ridge walls)
    for (const obs of this.obstacles) {
      ctx.fillStyle = '#131f2e';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
      ctx.fill();
      ctx.stroke();

      if (obs.label) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2 + 3);
        ctx.textAlign = 'left';
      }
    }
  }
}

export function createDefaultLevels() {
  return [
    new Level({
      id: 1,
      name: 'Sector 01 — Coastal Fog',
      fogDensity: 0.28,
      playerSpawn: { x: 0.12, y: 0.5 },
      theodolitePos: { x: 0.22, y: 0.5 },
      obstacles: [
        { x: 0.44, y: 0.3, w: 0.05, h: 0.22, label: 'WALL' },
        { x: 0.58, y: 0.62, w: 0.12, h: 0.08, label: 'RIDGE' },
      ],
      beacons: [
        { id: 'B-01', x: 0.72, y: 0.24, targetElevation: 12 },
        { id: 'B-02', x: 0.82, y: 0.52, targetElevation: -6 },
        { id: 'B-03', x: 0.68, y: 0.78, targetElevation: 18 },
      ],
    }),
    new Level({
      id: 2,
      name: 'Sector 02 — Prism Ridge',
      fogDensity: 0.42,
      playerSpawn: { x: 0.1, y: 0.76 },
      theodolitePos: { x: 0.18, y: 0.72 },
      obstacles: [
        { x: 0.36, y: 0.18, w: 0.04, h: 0.34, label: 'PILLAR' },
        { x: 0.52, y: 0.48, w: 0.05, h: 0.3, label: 'TOWER' },
        { x: 0.7, y: 0.22, w: 0.06, h: 0.16, label: 'ROCK' },
      ],
      beacons: [
        { id: 'B-01', x: 0.28, y: 0.24, targetElevation: 22 },
        { id: 'B-02', x: 0.62, y: 0.22, targetElevation: 8 },
        { id: 'B-03', x: 0.84, y: 0.48, targetElevation: -12 },
        { id: 'B-04', x: 0.78, y: 0.78, targetElevation: -20 },
      ],
    }),
  ];
}
