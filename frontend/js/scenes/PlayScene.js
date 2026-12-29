import { Scene } from '../engine/Scene.js';
import { Player } from '../entities/Player.js';
import { Laser } from '../entities/Laser.js';
import { Fog } from '../entities/Fog.js';
import { HUD } from '../entities/HUD.js';
import { TransitScope } from '../entities/TransitScope.js';
import { Viaduct } from '../entities/Viaduct.js';
import { LighthouseSpotlight } from '../entities/LighthouseSpotlight.js';
import { Tutorial } from '../ui/Tutorial.js';
import { CoastalEnvironment } from '../world/CoastalEnvironment.js';
import { createDefaultLevels } from '../world/Level.js';
import { clamp, normalizeAzimuth, radToDeg } from '../utils/angles.js';
import { lineOfSightClear } from '../engine/Physics.js';

export class PlayScene extends Scene {
  constructor() {
    super('play');
    this.levels = createDefaultLevels();
    this.levelIndex = 0;
    this.level = this.levels[0];

    this.environment = new CoastalEnvironment({ mode: 'play' });
    this.player = new Player();
    this.laser = new Laser();
    this.fog = new Fog();
    this.hud = new HUD();
    this.scope = new TransitScope();
    this.viaduct = new Viaduct();
    this.spotlight = new LighthouseSpotlight();
    this.tutorial = new Tutorial();

    this.selectedBeaconIndex = 0;
    this.feedbackRipples = [];
    this.hasRotated = false;
    this.hasAdjustedElevation = false;
    this.hazardPhase = 0;
    this.fogDanger = 0;
    this.timeRemaining = 0;
    this.failed = false;
    this.gameState = 'playing'; // 'playing' | 'paused' | 'completed' | 'gameover'
    this.score = 0;
    this.precisionBonus = 0;
    this.penalties = 0;
    this.lastScoreDelta = null;
    this._unsubs = [];
  }

  onEnter(params = {}) {
    this.levelIndex = params.levelIndex ?? 0;
    this.loadLevel(this.levelIndex);

    this._unsubs = [
      this.game.events.on('input:keydown', ({ code }) => this._handleKeyDown(code)),
      this.game.events.on('input:mousedown', (e) => this._handleMouseDown(e)),
      this.game.events.on('input:wheel', ({ deltaY }) => this._handleWheel(deltaY)),
    ];
  }

  onExit() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }

  _handleKeyDown(code) {
    if (code === 'KeyP') {
      this.game.togglePause();
    } else if (code === 'KeyR') {
      this.resetLevel();
    } else if (code === 'KeyN') {
      this.nextLevel();
    } else if (code === 'Escape') {
      this.game.scenes.switchTo('title');
    } else if (code === 'Space') {
      this.toggleLaser();
    } else if (code === 'KeyF') {
      this.toggleCarryTheodolite();
    } else if (code === 'KeyV') {
      this.scope.toggle();
    } else if (code === 'KeyL') {
      const on = this.spotlight.toggle();
      this.hud.showBanner(on ? 'Spotlight Sweep: ON' : 'Spotlight Sweep: FULL LIGHT', 1.2);
    } else if (code === 'KeyH') {
      if (this.tutorial.active) this.tutorial.toggleVisibility();
    } else if (code === 'KeyT') {
      if (this.level.isIntro) {
        this.resetLevel();
        this.tutorial.replay();
        this.hud.showBanner('Tutorial Replayed', 1.4);
      }
    } else if (code === 'KeyC') {
      this.level.theodolite.setElevation(0);
      this.hud.showBanner('Elevation Leveled to 0.0°', 1.0);
    } else if (code === 'Tab') {
      this.selectNextBeacon();
    } else if (code.startsWith('Digit')) {
      const idx = Number.parseInt(code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < this.level.beacons.length) {
        this.selectBeacon(idx);
      }
    }
  }

  _handleMouseDown({ button, x, y }) {
    if (this.game.paused) return;

    // Right-click: reposition theodolite viewing system to unobstructed spot
    if (button === 2) {
      this.repositionTheodolite(x, y);
      return;
    }

    // Left-click: select beacon if clicked on one; otherwise toggle laser connection
    if (button === 0) {
      const clickedIndex = this.level.beacons.findIndex((b) => b.containsPoint(x, y, 12));
      if (clickedIndex !== -1) {
        const clicked = this.level.beacons[clickedIndex];
        if (!clicked.activated && clicked.visibility < 0.25) {
          this._applyScore(-15);
          this.penalties += 15;
          this._addRipple(clicked.x, clicked.y, '#64748b', 30);
          this.hud.showBanner(`${clicked.id} is in shadow (-15 pts)`, 1.4);
          this.game.events.emit('penalty:applied', { reason: 'shadow' });
        } else {
          this.selectBeacon(clickedIndex);
        }
      } else {
        this.toggleLaser();
      }
    }
  }

  _handleWheel(deltaY) {
    if (this.game.paused || !this.level?.theodolite) return;
    const step = deltaY < 0 ? 2 : -2;
    this.level.theodolite.adjustElevation(step);
    this.hasAdjustedElevation = true;
  }

  selectBeacon(index) {
    if (!this.level.beacons.length) return;
    this.selectedBeaconIndex = (index + this.level.beacons.length) % this.level.beacons.length;
    this.level.beacons.forEach((b, i) => {
      b.selected = i === this.selectedBeaconIndex;
    });
    const beacon = this.level.beacons[this.selectedBeaconIndex];
    this.level.theodolite.aimAt(beacon.x, beacon.y);
    this._addRipple(beacon.x, beacon.y, '#38bdf8', 36);
    this.hud.showBanner(`Target Selected: ${beacon.id}`, 1.2);
    this.game.events.emit('beacon:selected', { id: beacon.id, index: this.selectedBeaconIndex });
  }

  selectNextBeacon() {
    this.selectBeacon(this.selectedBeaconIndex + 1);
  }

  toggleLaser() {
    this.laser.active = !this.laser.active;
    this.level.theodolite.active = this.laser.active;
    const origin = this.level.theodolite.getEmitterOrigin();
    this._addRipple(origin.x, origin.y, this.laser.active ? '#22c55e' : '#94a3b8', 28);
    this.hud.showBanner(
      this.laser.active ? 'Laser Connection ACTIVE' : 'Laser Connection STANDBY',
      1.1
    );
    this.game.events.emit('laser:toggled', { active: this.laser.active });
  }

  toggleCarryTheodolite() {
    const scope = this.level.theodolite;
    if (scope.carrying) {
      scope.carrying = false;
      this._addRipple(scope.x, scope.y, '#22c55e', 44);
      this.hud.showBanner('Theodolite Deployed', 1.2);
      this.game.events.emit('theodolite:moved', { x: scope.x, y: scope.y });
      return;
    }

    const dist = Math.hypot(this.player.x - scope.x, this.player.y - scope.y);
    if (dist <= 76) {
      scope.carrying = true;
      this._addRipple(scope.x, scope.y, '#fbbf24', 44);
      this.hud.showBanner('Carrying Theodolite — press F to deploy', 1.6);
    } else {
      this.hud.showBanner('Move closer to theodolite (or Right-Click to relocate)', 1.6);
    }
  }

  repositionTheodolite(targetX, targetY) {
    const scope = this.level.theodolite;
    const pad = scope.radius + 18;
    const x = clamp(targetX, pad, this.game.width - pad);
    const y = clamp(targetY, pad, this.game.height - pad - 24);

    if (this._pointInsideObstacle(x, y, scope.radius + 4)) {
      this._applyScore(-20);
      this.penalties += 20;
      this._addRipple(x, y, '#ef4444', 28);
      this.hud.showBanner('Cannot place instrument inside obstacle (-20 pts)', 1.4);
      this.game.events.emit('penalty:applied', { reason: 'obstacle' });
      return;
    }

    scope.carrying = false;
    scope.setPosition(x, y);
    this._addRipple(x, y, '#22c55e', 46);
    this.hud.showBanner('Viewing System Repositioned', 1.2);
    this.game.events.emit('theodolite:moved', { x, y });
  }

  _pointInsideObstacle(cx, cy, r) {
    for (const obs of this.level.obstacles) {
      const closestX = clamp(cx, obs.x, obs.x + obs.w);
      const closestY = clamp(cy, obs.y, obs.y + obs.h);
      const dx = cx - closestX;
      const dy = cy - closestY;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  _addRipple(x, y, color, maxRadius = 40) {
    this.feedbackRipples.push({ x, y, color, radius: 6, maxRadius, alpha: 0.9 });
  }

  _applyScore(delta) {
    this.score = Math.max(0, this.score + delta);
    this.lastScoreDelta = { value: delta, timer: 1.4 };
  }

  loadLevel(index) {
    this.levelIndex = (index + this.levels.length) % this.levels.length;
    this.level = this.levels[this.levelIndex];
    this.level.build(this.game.width, this.game.height);
    this.environment.resize(this.game.width, this.game.height);

    const spawn = this.level.getSpawnPoint(this.game.width, this.game.height);
    this.player.setPosition(spawn.x, spawn.y);

    this.fog.density = this.level.fogDensity;
    this.fog.setRefractionEnabled(Boolean(this.level.refractionBands));
    this.fog.resize(this.game.width, this.game.height);
    this.currentRefractionDeg = 0;

    this.laser.active = true;
    this.level.theodolite.active = true;
    this.level.theodolite.carrying = false;

    this.selectedBeaconIndex = 0;
    if (this.level.beacons[0]) {
      this.level.beacons[0].selected = true;
    }

    this.feedbackRipples = [];
    this.hasRotated = false;
    this.hasAdjustedElevation = false;
    this.hazardPhase = 0;
    this.fogDanger = 0;
    this.timeRemaining = this.level.timeLimit || 0;
    this.failed = false;
    this.gameState = 'playing';
    this.score = 0;
    this.precisionBonus = 0;
    this.penalties = 0;
    this.lastScoreDelta = null;
    this.viaduct.reset();
    this.spotlight.configure({
      x: this.level.theodolite.x,
      y: this.level.theodolite.y,
      range: Math.hypot(this.game.width, this.game.height) * 0.9,
      coneHalfAngle: this.level.isIntro ? 0.62 : 0.44, // Wider friendly cone in Level 1
      angularSpeed: this.level.isIntro ? 0.42 : 0.56,
    });
    this.tutorial.start(Boolean(this.level.isIntro));
    this.hud.showBanner(`${this.level.name}`, 2.2);
    this.game.events.emit('level:loaded', {
      index: this.levelIndex,
      name: this.level.name,
      beaconsTotal: this.level.beacons.length,
    });
  }

  resetLevel() {
    this.level.resetBeacons();
    this.level.build(this.game.width, this.game.height);
    const spawn = this.level.getSpawnPoint(this.game.width, this.game.height);
    this.player.setPosition(spawn.x, spawn.y);
    this.laser.active = true;
    this.selectedBeaconIndex = 0;
    if (this.level.beacons[0]) this.level.beacons[0].selected = true;
    this.hasRotated = false;
    this.hasAdjustedElevation = false;
    this.hazardPhase = 0;
    this.fogDanger = 0;
    this.timeRemaining = this.level.timeLimit || 0;
    this.failed = false;
    this.gameState = 'playing';
    this.game.paused = false;
    this.score = 0;
    this.precisionBonus = 0;
    this.penalties = 0;
    this.lastScoreDelta = null;
    this.viaduct.reset();
    this.spotlight.configure({
      x: this.level.theodolite.x,
      y: this.level.theodolite.y,
      range: Math.hypot(this.game.width, this.game.height) * 0.9,
      coneHalfAngle: this.level.isIntro ? 0.62 : 0.44, // Wider friendly cone in Level 1
      angularSpeed: this.level.isIntro ? 0.42 : 0.56,
    });
    this.tutorial.start(Boolean(this.level.isIntro));
    this.hud.showBanner('Level Reset', 1.4);
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
  }

  onResize(width, height) {
    this.environment.resize(width, height);
    this.fog.resize(width, height);
    if (this.level) {
      this.level.build(width, height);
      const spawn = this.level.getSpawnPoint(width, height);
      this.player.setPosition(spawn.x, spawn.y);
      if (this.level.beacons[this.selectedBeaconIndex]) {
        this.level.beacons[this.selectedBeaconIndex].selected = true;
      }
    }
  }

  update(dt) {
    const bounds = { width: this.game.width, height: this.game.height };
    const { theodolite, obstacles, beacons } = this.level;

    // Phase 14 dynamic hazards (active only on hazard levels like Level 2)
    let jitterRad = 0;
    if (this.level.hazardsEnabled && !this.level.completed && !this.failed) {
      this.hazardPhase += dt;

      if (this.level.timeLimit > 0) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this.failed = true;
          this.gameState = 'gameover';
          this.hud.showBanner('TIME EXPIRED — Press R to retry sector', 5.0);
          this.game.events.emit('level:failed', { name: this.level.name, score: this.score });
        }
      }

      // Fog surge oscillates intensity smoothly and escalates slightly over time
      const timePressure =
        this.level.timeLimit > 0 ? 1 - this.timeRemaining / this.level.timeLimit : 0;
      const surge = (Math.sin(this.hazardPhase * 0.42) + 1) * 0.5;
      this.fog.density = clamp(0.32 + surge * 0.34 + timePressure * 0.14, 0.25, 0.82);
      this.fogDanger = clamp((this.fog.density - 0.28) / 0.54, 0, 1);

      // Narrow spotlight visibility cone gently during heavy fog surges
      this.spotlight.coneHalfAngle = clamp(0.46 - this.fogDanger * 0.16, 0.26, 0.48);

      // Unstable laser alignment micro-jitter when fog danger is elevated
      jitterRad =
        Math.sin(this.hazardPhase * 4.7) * 0.018 * this.fogDanger +
        Math.cos(this.hazardPhase * 7.3) * 0.01 * this.fogDanger;
    } else if (!this.level.hazardsEnabled) {
      this.fogDanger = 0;
    }

    if (this.failed || this.level.completed) {
      this.environment.update(dt);
      this.fog.update(dt);
      this.viaduct.update(dt);
      this.hud.update(dt);
      if (this.lastScoreDelta && this.lastScoreDelta.timer > 0) {
        this.lastScoreDelta.timer = Math.max(0, this.lastScoreDelta.timer - dt);
      }
      return;
    }

    if (this.lastScoreDelta && this.lastScoreDelta.timer > 0) {
      this.lastScoreDelta.timer = Math.max(0, this.lastScoreDelta.timer - dt);
    }

    this.player.update(dt, this.game.input, bounds, obstacles);

    if (theodolite.carrying) {
      theodolite.setPosition(this.player.x, this.player.y);
    }

    const prevAngle = theodolite.angle;
    const prevElev = theodolite.elevation;
    theodolite.update(dt, this.game.input);
    if (Math.abs(theodolite.angle - prevAngle) > 0.005) this.hasRotated = true;
    if (Math.abs(theodolite.elevation - prevElev) > 0.1) this.hasAdjustedElevation = true;

    const origin = theodolite.getEmitterOrigin();
    let hitBeacon = null;

    if (this.laser.active) {
      const deflectionRad = this.fog.getDeflectionForRay(
        origin.x,
        origin.y,
        theodolite.angle,
        Math.min(this.game.width * 0.65, 520)
      );
      this.currentRefractionDeg = radToDeg(deflectionRad + jitterRad);
      const effectiveAngle = theodolite.angle + deflectionRad + jitterRad;

      hitBeacon = this.laser.update(
        dt,
        origin,
        effectiveAngle,
        theodolite.maxRange,
        bounds,
        obstacles,
        beacons,
        theodolite.elevation
      );
    } else {
      this.currentRefractionDeg = 0;
      this.laser.state = 'standby';
      this.laser.length = 0;
      this.laser.hitBeaconId = null;
    }

    this.spotlight.configure({
      x: theodolite.x,
      y: theodolite.y,
    });
    this.spotlight.update(dt);

    // Update beacon visibility based on rotating spotlight cone
    for (const beacon of beacons) {
      beacon.visibility = beacon.activated
        ? 1
        : this.spotlight.getVisibilityFactor(beacon.x, beacon.y);
    }

    let newlyActivated = false;
    for (const beacon of beacons) {
      const inLight = beacon.activated || beacon.visibility >= 0.25;
      const hit = this.laser.active && hitBeacon === beacon && inLight;
      const elevOk = beacon.isElevationCalibrated(theodolite.elevation);
      const activated = beacon.update(dt, hit, elevOk);
      if (activated) {
        const los = lineOfSightClear(theodolite.x, theodolite.y, beacon.x, beacon.y, obstacles);
        if (los.clear) {
          newlyActivated = true;
          const elevErr = Math.abs(theodolite.elevation - beacon.targetElevation);
          const bonus = elevErr <= 1.5 ? 150 : elevErr <= 2.5 ? 75 : 0;
          this.precisionBonus += bonus;
          this._applyScore(250 + bonus);
          this.viaduct.addSpan(
            { x: theodolite.x, y: theodolite.y },
            { x: beacon.x, y: beacon.y },
            beacon.id
          );
          this._addRipple(beacon.x, beacon.y, '#22c55e', 58);
          this.game.events.emit('beacon:activated', { id: beacon.id, bonus });
        } else {
          this.hud.showBanner(`Connection blocked by ${los.obstacle?.label || 'obstacle'}`, 1.8);
        }
      }
    }

    if (newlyActivated && this.level.isComplete() && !this.level.completed) {
      this.level.completed = true;
      this.gameState = 'completed';
      const timeBonus = this.level.timeLimit > 0 ? Math.round(this.timeRemaining * 5) : 0;
      if (timeBonus > 0) this._applyScore(timeBonus);
      this.hud.showBanner('All Beacons Aligned & Viaduct Complete! Press N', 4.0);
      this.game.events.emit('level:complete', { name: this.level.name, score: this.score });
    }

    // Update feedback ripples
    for (let i = this.feedbackRipples.length - 1; i >= 0; i -= 1) {
      const r = this.feedbackRipples[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8) + 28 * dt;
      r.alpha -= dt * 1.65;
      if (r.alpha <= 0) {
        this.feedbackRipples.splice(i, 1);
      }
    }

    this.viaduct.update(dt);
    this.tutorial.update(dt, {
      hasRotated: this.hasRotated,
      hasAdjustedElevation: this.hasAdjustedElevation,
      beacons,
    });
    this.environment.update(dt);
    this.fog.update(dt);
    this.hud.update(dt);
  }

  render(ctx) {
    const { width, height } = this.game;
    const { theodolite, beacons } = this.level;
    const selectedBeacon = beacons[this.selectedBeaconIndex] || null;

    this.environment.render(ctx);
    this.level.renderTerrain(ctx, width, height);

    // Rotating 360° lighthouse spotlight cone & shadow mask
    this.spotlight.render(ctx, width, height);

    // Subtle sighting guide line from theodolite toward selected beacon
    if (selectedBeacon) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(theodolite.x, theodolite.y);
      ctx.lineTo(selectedBeacon.x, selectedBeacon.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Established stable laser viaducts across chasms
    this.viaduct.render(ctx);

    for (const beacon of beacons) {
      beacon.render(ctx);
    }

    this.laser.render(ctx);
    theodolite.render(ctx);
    this.player.render(ctx);

    // Proximity prompt when player walks near the theodolite
    const nearScope = Math.hypot(this.player.x - theodolite.x, this.player.y - theodolite.y) <= 76;
    if (nearScope && !theodolite.carrying) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(theodolite.x - 66, theodolite.y - 52, 132, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '600 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[F] Move Instrument', theodolite.x, theodolite.y - 37);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // Transient interaction feedback ripples
    for (const r of this.feedbackRipples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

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

    const objectives = this.level.isIntro
      ? [
          { label: 'Rotate instrument (Mouse / Q / E)', done: this.hasRotated },
          { label: 'Adjust elevation (Wheel / [ / ])', done: this.hasAdjustedElevation },
          {
            label: `Connect B-01 (EL +8°)`,
            done: Boolean(beacons[0]?.activated),
          },
          {
            label: `Connect B-02 across chasm (EL -6°)`,
            done: Boolean(beacons[1]?.activated),
          },
        ]
      : [
          { label: `Connect all ${beacons.length} beacon nodes`, done: this.level.isComplete() },
        ];

    // Compute live laser alignment percentage against selected target beacon
    let alignmentPct = 0;
    if (selectedBeacon) {
      const dxA = selectedBeacon.x - theodolite.x;
      const dyA = selectedBeacon.y - theodolite.y;
      const targetAz = normalizeAzimuth(radToDeg(Math.atan2(dyA, dxA)) + 90);
      const azErrAbs = Math.abs(((targetAz - theodolite.getAzimuthDeg() + 540) % 360) - 180);
      const elErrAbs = Math.abs(theodolite.elevation - selectedBeacon.targetElevation);
      const azScore = clamp(1 - azErrAbs / 45, 0, 1);
      const elScore = clamp(1 - elErrAbs / 25, 0, 1);
      alignmentPct = Math.round((azScore * 0.6 + elScore * 0.4) * 100);
    }

    const effectiveState = this.game.paused ? 'paused' : this.gameState;

    this.hud.render(ctx, width, height, {
      fps: this.game.fps,
      dt: this.game.dt,
      levelName: this.level.name,
      azimuthDeg: theodolite.getAzimuthDeg(),
      elevationDeg: theodolite.elevation,
      beaconsActive: this.level.getActivatedCount(),
      beaconsTotal: beacons.length,
      score: this.score,
      precisionBonus: this.precisionBonus,
      penalties: this.penalties,
      alignmentPct,
      fogPct: Math.round(this.fog.density * 100),
      gameState: effectiveState,
      paused: this.game.paused,
      laserActive: this.laser.active,
      laserState: this.laser.state,
      laserLength: this.laser.length,
      laserHit: this.laser.hitBeaconId,
      hitObstacleLabel: this.laser.hitObstacleLabel,
      missReason: this.laser.missReason,
      viaductCount: this.viaduct.getCount(),
      spotlightOn: this.spotlight.enabled,
      refractionDeg: this.currentRefractionDeg || 0,
      refractionActive: Boolean(this.level.refractionBands && this.fog.density > 0.02),
      hazardsEnabled: Boolean(this.level.hazardsEnabled),
      fogDanger: this.fogDanger,
      timeRemaining: this.timeRemaining,
      timeLimit: this.level.timeLimit || 0,
      failed: this.failed,
      lastScoreDelta: this.lastScoreDelta,
      objectives,
      selectedBeaconId: selectedBeacon ? selectedBeacon.id : null,
      carrying: theodolite.carrying,
    });

    // Render optical Transit Scope calibration overlay
    const azDeg = theodolite.getAzimuthDeg();
    let targetAzDeg = null;
    let targetElDeg = null;
    let azError = 0;
    let elError = 0;
    let distance = 0;
    let aligned = false;
    let beaconHit = false;
    let beaconActivated = false;

    if (selectedBeacon) {
      const dx = selectedBeacon.x - theodolite.x;
      const dy = selectedBeacon.y - theodolite.y;
      distance = Math.hypot(dx, dy);
      targetAzDeg = normalizeAzimuth(radToDeg(Math.atan2(dy, dx)) + 90);
      targetElDeg = selectedBeacon.targetElevation;

      // Signed shortest angular difference (-180..180)
      azError = ((targetAzDeg - azDeg + 540) % 360) - 180;
      elError = theodolite.elevation - targetElDeg;
      beaconHit = this.laser.active && this.laser.hitBeaconId === selectedBeacon.id;
      beaconActivated = selectedBeacon.activated;
      aligned = beaconHit && selectedBeacon.isElevationCalibrated(theodolite.elevation);
    }

    this.scope.render(ctx, width, height, {
      azimuthDeg: azDeg,
      elevationDeg: theodolite.elevation,
      targetAzimuthDeg: targetAzDeg,
      targetElevationDeg: targetElDeg,
      azError,
      elError,
      targetId: selectedBeacon ? selectedBeacon.id : null,
      aligned,
      beaconHit,
      beaconActivated,
      distance,
    });

    // Render interactive tutorial overlay & animated guidance on Level 1
    this.tutorial.render(ctx, width, height, {
      theodolite,
      beacons,
      laser: this.laser,
    });
  }
}
