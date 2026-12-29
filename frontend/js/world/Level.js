import { Beacon } from '../entities/Beacon.js';
import { Theodolite } from '../entities/Theodolite.js';

export class Level {
  constructor(config = {}) {
    this.id = config.id ?? 1;
    this.name = config.name ?? `Sector ${this.id}`;
    this.fogDensity = config.fogDensity ?? 0;
    this.refractionBands = config.refractionBands ?? false;
    this.hazardsEnabled = config.hazardsEnabled ?? false;
    this.timeLimit = config.timeLimit ?? 0; // seconds (0 = unlimited)
    this.isIntro = config.isIntro ?? false;
    this.playerSpawn = config.playerSpawn ?? { x: 0.14, y: 0.52 }; // normalized 0..1
    this.theodolitePos = config.theodolitePos ?? { x: 0.5, y: 0.52 };
    this.chasmDefs = config.chasms ?? [];
    this.obstacleDefs = config.obstacles ?? [];
    this.beaconDefs = config.beacons ?? [];

    this.chasms = [];
    this.obstacles = [];
    this.beacons = [];
    this.theodolite = null;
    this.completed = false;
  }

  build(width, height) {
    this.chasms = this.chasmDefs.map((c) => ({
      x: c.x * width,
      y: c.y * height,
      w: c.w * width,
      h: c.h * height,
      label: c.label || 'DEEP CHASM',
    }));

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
    // Subtle translucent optical grid overlay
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

    // Chasms spanning between beacon cliffs
    for (const chasm of this.chasms) {
      const grad = ctx.createLinearGradient(chasm.x, chasm.y, chasm.x + chasm.w, chasm.y);
      grad.addColorStop(0, 'rgba(3, 8, 16, 0.25)');
      grad.addColorStop(0.25, 'rgba(2, 6, 12, 0.82)');
      grad.addColorStop(0.75, 'rgba(2, 6, 12, 0.82)');
      grad.addColorStop(1, 'rgba(3, 8, 16, 0.25)');
      ctx.fillStyle = grad;
      ctx.fillRect(chasm.x, chasm.y, chasm.w, chasm.h);

      // Jagged chasm edge lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(chasm.x, chasm.y);
      ctx.lineTo(chasm.x, chasm.y + chasm.h);
      ctx.moveTo(chasm.x + chasm.w, chasm.y);
      ctx.lineTo(chasm.x + chasm.w, chasm.y + chasm.h);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.font = '600 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(chasm.label, chasm.x + chasm.w / 2, chasm.y + chasm.h - 24);
      ctx.textAlign = 'left';
    }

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
      name: 'Level 1 — Lighthouse Calibration',
      fogDensity: 0, // No sea fog refraction bands in Level 1
      refractionBands: false,
      isIntro: true,
      playerSpawn: { x: 0.42, y: 0.66 },
      theodolitePos: { x: 0.5, y: 0.5 }, // One central theodolite
      chasms: [
        { x: 0.62, y: 0.14, w: 0.1, h: 0.72, label: 'CHASM' },
      ],
      obstacles: [],
      beacons: [
        { id: 'B-01', x: 0.2, y: 0.5, targetElevation: 8, elevationTolerance: 5.0, chargeTime: 0.9 },
        { id: 'B-02', x: 0.82, y: 0.5, targetElevation: -6, elevationTolerance: 5.0, chargeTime: 0.9 },
      ],
    }),
    new Level({
      id: 2,
      name: 'Level 2 — Prism Ridge',
      fogDensity: 0.44,
      refractionBands: true,
      hazardsEnabled: true,
      timeLimit: 150, // 2:30 countdown timer
      playerSpawn: { x: 0.1, y: 0.72 },
      theodolitePos: { x: 0.16, y: 0.66 },
      chasms: [
        { x: 0.34, y: 0.12, w: 0.08, h: 0.76, label: 'WEST CHASM' },
        { x: 0.64, y: 0.12, w: 0.09, h: 0.76, label: 'EAST CHASM' },
      ],
      obstacles: [
        { x: 0.27, y: 0.36, w: 0.035, h: 0.24, label: 'PILLAR' },
        { x: 0.51, y: 0.5, w: 0.045, h: 0.28, label: 'TOWER' },
        { x: 0.56, y: 0.18, w: 0.04, h: 0.18, label: 'ROCK' },
      ],
      beacons: [
        { id: 'B-01', x: 0.22, y: 0.22, targetElevation: 20, elevationTolerance: 4.0 },
        { id: 'B-02', x: 0.48, y: 0.24, targetElevation: 10, elevationTolerance: 4.0 },
        { id: 'B-03', x: 0.84, y: 0.26, targetElevation: -8, elevationTolerance: 4.0 },
        { id: 'B-04', x: 0.82, y: 0.56, targetElevation: -16, elevationTolerance: 4.0 },
        { id: 'B-05', x: 0.76, y: 0.79, targetElevation: 14, elevationTolerance: 4.0 },
      ],
    }),
  ];
}
