import { clamp } from '../utils/angles.js';

export class Beacon {
  constructor({
    id = 'B-01',
    x = 600,
    y = 220,
    radius = 18,
    chargeTime = 1.1,
    targetElevation = 0,
    elevationTolerance = 4.0,
  } = {}) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.chargeTime = chargeTime;
    this.targetElevation = targetElevation; // degrees (-45..45)
    this.elevationTolerance = elevationTolerance;
    this.charge = 0; // 0..1
    this.activated = false;
    this.illuminated = false;
    this.calibrated = false;
    this.selected = false;
    this.visibility = 1; // 0..1 from rotating lighthouse spotlight
    this.pulsePhase = Math.random() * Math.PI * 2;
  }

  reset() {
    this.charge = 0;
    this.activated = false;
    this.illuminated = false;
    this.calibrated = false;
    this.selected = false;
    this.visibility = 1;
  }

  isElevationCalibrated(currentElevation) {
    return Math.abs(currentElevation - this.targetElevation) <= this.elevationTolerance;
  }

  containsPoint(px, py, padding = 10) {
    const r = this.radius + padding;
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= r * r;
  }

  update(dt, isHitByLaser, elevationCalibrated = true) {
    this.pulsePhase += dt * (this.activated ? 3.2 : 2.0);
    this.illuminated = isHitByLaser;
    this.calibrated = isHitByLaser && elevationCalibrated;

    if (this.activated) return false;

    if (isHitByLaser && elevationCalibrated) {
      this.charge = clamp(this.charge + dt / this.chargeTime, 0, 1);
      if (this.charge >= 1) {
        this.activated = true;
        return true; // Newly activated
      }
    } else {
      this.charge = clamp(this.charge - dt * 0.35, 0, 1);
    }

    return false;
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Activated beacons stay fully visible; unactivated fade with spotlight cone
    const vis = this.activated ? 1 : Math.max(0.14, this.visibility);
    ctx.globalAlpha = vis;

    const pulse = (Math.sin(this.pulsePhase) + 1) * 0.5;
    const baseColor = this.activated
      ? '#22c55e'
      : this.calibrated
      ? '#facc15'
      : this.illuminated
      ? '#38bdf8'
      : '#f97316';
    const glowAlpha = this.activated ? 0.25 + pulse * 0.18 : this.calibrated ? 0.38 : 0.12 + pulse * 0.12;

    // Outer signal ring
    const ringRadius = this.radius + 8 + pulse * 14;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = this._hexWithAlpha(baseColor, glowAlpha);
    ctx.lineWidth = this.activated ? 2 : 1.4;
    ctx.stroke();

    // Soft glow
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 2.2);
    grad.addColorStop(0, this._hexWithAlpha(baseColor, glowAlpha + 0.15));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Beacon body
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = baseColor;
    ctx.stroke();

    // Charge arc
    if (this.charge > 0 && !this.activated) {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Center crystal
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = baseColor;
    ctx.fill();

    // Selected beacon targeting brackets
    if (this.selected) {
      const br = this.radius + 13;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, br, this.pulsePhase * 0.6, this.pulsePhase * 0.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Label with required prism elevation
    const elevSign = this.targetElevation >= 0 ? '+' : '';
    ctx.fillStyle = this.selected ? '#38bdf8' : '#cbd5e1';
    ctx.font = this.selected ? '700 10px Consolas, monospace' : '600 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.selected ? `▸ ${this.id}` : this.id, 0, this.radius + 16);
    if (!this.activated) {
      ctx.fillStyle = this.visibility < 0.25 ? '#64748b' : this.calibrated ? '#facc15' : '#94a3b8';
      ctx.font = '500 9px Consolas, monospace';
      ctx.fillText(
        this.visibility < 0.25 ? 'IN SHADOW' : `EL ${elevSign}${this.targetElevation}°`,
        0,
        this.radius + 27
      );
    }

    ctx.restore();
  }

  _hexWithAlpha(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
}
