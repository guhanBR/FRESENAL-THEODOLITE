import { clamp } from '../utils/angles.js';

/**
 * Rotating 360-degree Lighthouse Spotlight Cone with smooth volumetric lighting
 * and accurate visibility factor calculation for beacon nodes.
 */
export class LighthouseSpotlight {
  constructor(options = {}) {
    this.x = options.x ?? 480;
    this.y = options.y ?? 280;
    this.angle = options.angle ?? 0; // radians
    this.angularSpeed = options.angularSpeed ?? 0.52; // rad/s (~12s full 360° sweep)
    this.coneHalfAngle = options.coneHalfAngle ?? 0.52; // ~30° half-angle (60° full cone)
    this.featherAngle = options.featherAngle ?? 0.16;
    this.range = options.range ?? 900;
    this.enabled = true;
    this.phase = 0;
  }

  configure({ x, y, range, coneHalfAngle, angularSpeed }) {
    if (typeof x === 'number') this.x = x;
    if (typeof y === 'number') this.y = y;
    if (typeof range === 'number') this.range = range;
    if (typeof coneHalfAngle === 'number') this.coneHalfAngle = coneHalfAngle;
    if (typeof angularSpeed === 'number') this.angularSpeed = angularSpeed;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  update(dt) {
    this.phase += dt;
    this.angle = (this.angle + this.angularSpeed * dt) % (Math.PI * 2);
  }

  /**
   * Shortest signed angle difference from spotlight heading to target point.
   */
  _angleDiffTo(px, py) {
    const target = Math.atan2(py - this.y, px - this.x);
    let diff = ((target - this.angle + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  }

  /**
   * Returns illumination factor in [0, 1] for a given world coordinate.
   * 1 = center of beam, 0 = outside spotlight cone (in shadow).
   */
  getVisibilityFactor(px, py) {
    if (!this.enabled) return 1;
    const dist = Math.hypot(px - this.x, py - this.y);
    if (dist <= 48) return 1; // Always visible right next to the lighthouse core
    if (dist > this.range) return 0;

    const absDiff = this._angleDiffTo(px, py);
    const outer = this.coneHalfAngle + this.featherAngle;
    if (absDiff >= outer) return 0;
    if (absDiff <= this.coneHalfAngle) return 1;

    return clamp(1 - (absDiff - this.coneHalfAngle) / this.featherAngle, 0, 1);
  }

  isPointIlluminated(px, py, threshold = 0.25) {
    return this.getVisibilityFactor(px, py) >= threshold;
  }

  render(ctx, width, height) {
    if (!this.enabled) return;

    const shimmer = 0.92 + Math.sin(this.phase * 3.1) * 0.08;
    const spread = this.coneHalfAngle + this.featherAngle;

    ctx.save();

    // Subtle volumetric cone fill
    const x1 = this.x + Math.cos(this.angle - spread) * this.range;
    const y1 = this.y + Math.sin(this.angle - spread) * this.range;
    const x2 = this.x + Math.cos(this.angle + spread) * this.range;
    const y2 = this.y + Math.sin(this.angle + spread) * this.range;

    const coneGrad = ctx.createRadialGradient(this.x, this.y, 12, this.x, this.y, this.range);
    coneGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.24 * shimmer).toFixed(3)})`);
    coneGrad.addColorStop(0.28, `rgba(251, 191, 36, ${(0.14 * shimmer).toFixed(3)})`);
    coneGrad.addColorStop(0.7, `rgba(56, 189, 248, ${(0.07 * shimmer).toFixed(3)})`);
    coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    // Crisp inner beam edge highlights
    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.18 * shimmer).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + Math.cos(this.angle - this.coneHalfAngle) * this.range, this.y + Math.sin(this.angle - this.coneHalfAngle) * this.range);
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + Math.cos(this.angle + this.coneHalfAngle) * this.range, this.y + Math.sin(this.angle + this.coneHalfAngle) * this.range);
    ctx.stroke();

    // Soft ambient shadow outside the spotlight cone using even-odd clip
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.moveTo(this.x, this.y);
    ctx.arc(this.x, this.y, this.range, this.angle - spread, this.angle + spread, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(2, 6, 14, 0.42)';
    ctx.fill('evenodd');

    ctx.restore();
  }
}
