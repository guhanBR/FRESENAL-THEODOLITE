import { rayToBounds, rayToCircle, rayToRect } from '../engine/Physics.js';

export class Laser {
  constructor({ color = '#38bdf8', coreColor = '#e0f2fe', width = 2.6 } = {}) {
    this.color = color;
    this.coreColor = coreColor;
    this.width = width;
    this.active = true;
    this.state = 'scanning'; // 'standby' | 'scanning' | 'misaligned' | 'blocked' | 'aligned'

    this.start = { x: 0, y: 0 };
    this.end = { x: 0, y: 0 };
    this.direction = { x: 1, y: 0 };
    this.angle = 0;
    this.hitBeaconId = null;
    this.hitObstacle = false;
    this.hitObstacleLabel = null;
    this.missReason = null; // null | 'obstacle' | 'elevation' | 'missed' | 'standby'
    this.length = 0;
    this.pulsePhase = 0;
    this.packetOffset = 0;
    this.particles = [];
    this._spawnCooldown = 0;
  }

  update(dt, origin, angle, maxRange, bounds, obstacles = [], beacons = [], elevationDeg = 0) {
    this.pulsePhase += dt * 9;
    this.packetOffset = (this.packetOffset + dt * 160) % 64;
    this.angle = angle;
    this.start.x = origin.x;
    this.start.y = origin.y;
    this.hitBeaconId = null;
    this.hitObstacle = false;
    this.hitObstacleLabel = null;
    this.missReason = null;

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    this.direction.x = dx;
    this.direction.y = dy;

    if (!this.active) {
      this.state = 'standby';
      this.missReason = 'standby';
      this.length = 0;
      this.end.x = origin.x;
      this.end.y = origin.y;
      return null;
    }

    let closestDist = maxRange;

    // Intersect viewport bounds
    const boundDist = rayToBounds(origin.x, origin.y, dx, dy, bounds);
    if (boundDist < closestDist) {
      closestDist = boundDist;
    }

    // Intersect rectangular obstacles
    for (const obs of obstacles) {
      const hit = rayToRect(origin.x, origin.y, dx, dy, obs);
      if (hit !== null && hit.dist < closestDist) {
        closestDist = hit.dist;
        this.hitObstacle = true;
        this.hitObstacleLabel = obs.label || 'OBSTACLE';
      }
    }

    // Intersect beacons (only closer than obstacle hit)
    let hitBeacon = null;
    for (const beacon of beacons) {
      const hit = rayToCircle(origin.x, origin.y, dx, dy, beacon.x, beacon.y, beacon.radius);
      if (hit !== null && hit.dist < closestDist) {
        closestDist = hit.dist;
        hitBeacon = beacon;
        this.hitObstacle = false;
        this.hitObstacleLabel = null;
      }
    }

    this.length = Math.max(0, closestDist);
    this.end.x = origin.x + dx * this.length;
    this.end.y = origin.y + dy * this.length;

    if (hitBeacon) {
      this.hitBeaconId = hitBeacon.id;
      const elevOk =
        typeof hitBeacon.isElevationCalibrated === 'function'
          ? hitBeacon.isElevationCalibrated(elevationDeg)
          : true;
      if (elevOk || hitBeacon.activated) {
        this.state = 'aligned';
        this.missReason = null;
      } else {
        this.state = 'misaligned';
        this.missReason = 'elevation';
      }
    } else if (this.hitObstacle) {
      this.state = 'blocked';
      this.missReason = 'obstacle';
    } else {
      this.state = 'scanning';
      this.missReason = 'missed';
    }

    // Update glowing laser impact & beam particles
    this._spawnCooldown -= dt;
    if (this._spawnCooldown <= 0 && this.length > 10 && this.particles.length < 28) {
      this._spawnCooldown = this.state === 'blocked' ? 0.04 : this.state === 'aligned' ? 0.06 : 0.14;
      const spreadAngle =
        this.state === 'blocked'
          ? this.angle + Math.PI + (Math.random() - 0.5) * 1.4
          : Math.random() * Math.PI * 2;
      const speed = this.state === 'blocked' ? 40 + Math.random() * 55 : 14 + Math.random() * 26;
      this.particles.push({
        x: this.end.x,
        y: this.end.y,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.3,
        size: this.state === 'aligned' ? 2.8 : 2.0,
        color: this._getPalette().spark,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    return hitBeacon;
  }

  _getPalette() {
    switch (this.state) {
      case 'aligned':
        return { glow: 'rgba(250, 204, 21, 0.34)', beam: '#facc15', core: '#fefce8', spark: '#fde047' };
      case 'misaligned':
        return { glow: 'rgba(249, 115, 22, 0.28)', beam: '#f97316', core: '#ffedd5', spark: '#fb923c' };
      case 'blocked':
        return { glow: 'rgba(239, 68, 68, 0.28)', beam: '#ef4444', core: '#fee2e2', spark: '#f87171' };
      case 'scanning':
      default:
        return { glow: 'rgba(56, 189, 248, 0.26)', beam: this.color, core: this.coreColor, spark: '#38bdf8' };
    }
  }

  render(ctx) {
    if (!this.active || this.state === 'standby' || this.length <= 1) return;

    const palette = this._getPalette();
    const shimmer =
      this.state === 'blocked'
        ? 0.72 + Math.abs(Math.sin(this.pulsePhase * 2.2)) * 0.35
        : 0.85 + Math.sin(this.pulsePhase) * 0.15;

    ctx.save();
    ctx.lineCap = 'round';

    // 1. Outer atmospheric glow
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = this.width * (this.state === 'aligned' ? 5.2 : 4.0) * shimmer;
    ctx.stroke();

    // 2. Main beam body (dashed pulse when misaligned)
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = palette.beam;
    ctx.lineWidth = this.width * (this.state === 'aligned' ? 1.25 : 1.0);
    if (this.state === 'misaligned') {
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.pulsePhase * 8;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Hot inner core
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = palette.core;
    ctx.lineWidth = this.state === 'aligned' ? 1.5 : 0.9;
    ctx.stroke();

    // 4. Traveling energy packets along aligned beams
    if (this.state === 'aligned' && this.length > 24) {
      const step = 64;
      ctx.fillStyle = '#fef9c3';
      for (let d = this.packetOffset; d < this.length; d += step) {
        const px = this.start.x + this.direction.x * d;
        const py = this.start.y + this.direction.y * d;
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Impact flare at intersection point
    const flareR =
      this.state === 'aligned'
        ? 8.5 * shimmer
        : this.state === 'blocked'
        ? 7.0 * shimmer
        : this.state === 'misaligned'
        ? 6.5 * shimmer
        : 4.5 * shimmer;
    ctx.beginPath();
    ctx.arc(this.end.x, this.end.y, flareR, 0, Math.PI * 2);
    ctx.fillStyle = palette.spark;
    ctx.fill();

    // Scatter cross-sparks & label on blocked obstacle hits
    if (this.state === 'blocked') {
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i += 1) {
        const sa = this.angle + Math.PI + (i - 1.5) * 0.6 + Math.sin(this.pulsePhase + i) * 0.2;
        ctx.beginPath();
        ctx.moveTo(this.end.x, this.end.y);
        ctx.lineTo(this.end.x + Math.cos(sa) * 14, this.end.y + Math.sin(sa) * 14);
        ctx.stroke();
      }

      if (this.hitObstacleLabel) {
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`BLOCKED: ${this.hitObstacleLabel}`, this.end.x, this.end.y - 12);
        ctx.textAlign = 'left';
      }
    }

    // 6. Glowing laser particles
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
