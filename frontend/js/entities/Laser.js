export class Laser {
  constructor({ color = '#38bdf8', coreColor = '#e0f2fe', width = 2.5 } = {}) {
    this.color = color;
    this.coreColor = coreColor;
    this.width = width;
    this.active = true;
    this.start = { x: 0, y: 0 };
    this.end = { x: 0, y: 0 };
    this.hitBeaconId = null;
    this.hitObstacle = false;
    this.length = 0;
    this.pulsePhase = 0;
  }

  update(dt, origin, angle, maxRange, bounds, obstacles = [], beacons = []) {
    this.pulsePhase += dt * 9;
    this.start.x = origin.x;
    this.start.y = origin.y;
    this.hitBeaconId = null;
    this.hitObstacle = false;

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);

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
    }

    return hitBeacon;
  }

  render(ctx) {
    if (!this.active) return;

    const shimmer = 0.85 + Math.sin(this.pulsePhase) * 0.15;

    ctx.save();
    ctx.lineCap = 'round';

    // Outer glow
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.28 * shimmer).toFixed(3)})`;
    ctx.lineWidth = this.width * 4.2;
    ctx.stroke();

    // Inner beam
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = this.hitBeaconId ? '#facc15' : this.color;
    ctx.lineWidth = this.width;
    ctx.stroke();

    // White core
    ctx.beginPath();
    ctx.moveTo(this.start.x, this.start.y);
    ctx.lineTo(this.end.x, this.end.y);
    ctx.strokeStyle = this.coreColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Impact spark
    ctx.beginPath();
    ctx.arc(this.end.x, this.end.y, this.hitBeaconId ? 7 * shimmer : 4.5 * shimmer, 0, Math.PI * 2);
    ctx.fillStyle = this.hitBeaconId ? '#facc15' : '#38bdf8';
    ctx.fill();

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
