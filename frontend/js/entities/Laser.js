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
    this.length = 0;
    this.pulsePhase = 0;
    this.packetOffset = 0;
  }

  update(dt, origin, angle, maxRange, bounds, obstacles = [], beacons = [], elevationDeg = 0) {
    this.pulsePhase += dt * 9;
    this.packetOffset = (this.packetOffset + dt * 160) % 64;
    this.angle = angle;
    this.start.x = origin.x;
    this.start.y = origin.y;
    this.hitBeaconId = null;
    this.hitObstacle = false;

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    this.direction.x = dx;
    this.direction.y = dy;

    if (!this.active) {
      this.state = 'standby';
      this.length = 0;
      this.end.x = origin.x;
      this.end.y = origin.y;
      return null;
    }

    let closestDist = maxRange;

    // Intersect viewport bounds
    const boundDist = this._rayToBounds(origin.x, origin.y, dx, dy, bounds);
    if (boundDist < closestDist) {
      closestDist = boundDist;
    }

    // Intersect rectangular obstacles
    for (const obs of obstacles) {
      const dist = this._rayToRect(origin.x, origin.y, dx, dy, obs);
      if (dist !== null && dist < closestDist) {
        closestDist = dist;
        this.hitObstacle = true;
      }
    }

    // Intersect beacons (only closer than obstacle hit)
    let hitBeacon = null;
    for (const beacon of beacons) {
      const dist = this._rayToCircle(origin.x, origin.y, dx, dy, beacon.x, beacon.y, beacon.radius);
      if (dist !== null && dist < closestDist) {
        closestDist = dist;
        hitBeacon = beacon;
        this.hitObstacle = false;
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
      this.state = elevOk || hitBeacon.activated ? 'aligned' : 'misaligned';
    } else if (this.hitObstacle) {
      this.state = 'blocked';
    } else {
      this.state = 'scanning';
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

    // Scatter cross-sparks on blocked obstacle hits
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
    }

    ctx.restore();
  }

  _rayToBounds(ox, oy, dx, dy, bounds) {
    let minT = Infinity;
    if (dx > 1e-6) minT = Math.min(minT, (bounds.width - ox) / dx);
    if (dx < -1e-6) minT = Math.min(minT, -ox / dx);
    if (dy > 1e-6) minT = Math.min(minT, (bounds.height - oy) / dy);
    if (dy < -1e-6) minT = Math.min(minT, -oy / dy);
    return minT;
  }

  _rayToRect(ox, oy, dx, dy, rect) {
    const invX = Math.abs(dx) > 1e-6 ? 1 / dx : Infinity;
    const invY = Math.abs(dy) > 1e-6 ? 1 / dy : Infinity;

    const t1 = (rect.x - ox) * invX;
    const t2 = (rect.x + rect.w - ox) * invX;
    const t3 = (rect.y - oy) * invY;
    const t4 = (rect.y + rect.h - oy) * invY;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  _rayToCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    const t2 = (-b + sqrtDisc) / 2;
    if (t1 >= 0) return t1;
    if (t2 >= 0) return t2;
    return null;
  }
}
